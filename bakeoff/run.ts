import { setTimeout as sleep } from "node:timers/promises";
import { generateImage } from "ai";
import { IMAGE_ASPECT_RATIO } from "../api/phonics/prompts.js";
import { getPhonicsStage } from "../api/phonics/stages.js";
import {
  planIllustrations,
  writeStory,
  type ModelCall,
} from "../api/phonics/_storyPipeline.js";
import type { PricingTable } from "../api/storyBudget.js";
import {
  saveFailure,
  saveResult,
  type ImageResult,
  type Job,
  type TextResult,
} from "./store.js";

const REQUEST_TIMEOUT_MS = 3 * 60 * 1000;
const RATE_LIMIT_WAITS_MS = [20_000, 45_000, 90_000];

// Deliberately generous for text: draft, repair and art calls, with room for
// models that think before answering.
const TEXT_ESTIMATE = { inputTokens: 6_000, outputTokens: 8_000 };

/** Expected cost of a job, or null when the gateway publishes no usable price. */
export function estimateCost(job: Job, pricing: PricingTable): number | null {
  if (job.kind === "image") return pricing.image.get(job.model.id) ?? null;
  const rates = pricing.text.get(job.model.id);
  if (!rates) return null;
  return (
    rates.input * TEXT_ESTIMATE.inputTokens +
    rates.output * TEXT_ESTIMATE.outputTokens
  );
}

function reportedCost(metadata: unknown): number | null {
  const gateway = (metadata as { gateway?: { cost?: unknown } } | undefined)
    ?.gateway;
  if (gateway?.cost === undefined || gateway.cost === null) return null;
  const cost = Number(gateway.cost);
  return Number.isFinite(cost) ? cost : null;
}

function costOfCalls(
  calls: ModelCall[],
  rates: { input: number; output: number }
): Pick<TextResult, "costUsd" | "costSource"> {
  let costUsd = 0;
  let costSource: TextResult["costSource"] = "reported";
  for (const call of calls) {
    const reported = reportedCost(call.providerMetadata);
    if (reported === null) costSource = "estimated";
    costUsd +=
      reported ??
      (call.usage.inputTokens ?? 0) * rates.input +
        (call.usage.outputTokens ?? 0) * rates.output;
  }
  return { costUsd, costSource };
}

async function runText(
  job: Extract<Job, { kind: "text" }>,
  pricing: PricingTable
): Promise<TextResult> {
  const started = Date.now();
  const model = job.model.id;
  const abortSignal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const story = await writeStory({
    model,
    topic: job.storyCase.topic,
    stage: getPhonicsStage(job.storyCase.maxLetters),
    abortSignal,
  });
  // The app shrugs this off and shows the first draft. Here it would make a
  // model look worse than it is, so fail and let a later run try again.
  if (story.repairError) throw story.repairError;
  const art = await planIllustrations({
    model,
    title: story.title,
    pages: story.pages,
    abortSignal,
  });
  const calls = [...story.calls, ...art.calls];

  return {
    kind: "text",
    key: job.key,
    model,
    caseId: job.caseId,
    createdAt: new Date().toISOString(),
    ms: Date.now() - started,
    ...costOfCalls(calls, pricing.text.get(model) ?? { input: 0, output: 0 }),
    title: story.title,
    pages: story.pages,
    raw: story.raw,
    draftIllegalWords: story.draftIllegalWords.map((item) => item.word),
    illegalWords: story.illegalWords.map((item) => item.word),
    repaired: story.repaired,
    imagePrompts: art.imagePrompts,
    sceneCount: art.sceneCount,
    outputTokens: calls.reduce(
      (sum, call) => sum + (call.usage.outputTokens ?? 0),
      0
    ),
  };
}

async function runImage(
  job: Extract<Job, { kind: "image" }>,
  estimate: number
): Promise<{ result: ImageResult; bytes: Uint8Array }> {
  const started = Date.now();
  const output = await generateImage({
    model: job.model.id,
    prompt: job.prompt,
    aspectRatio: IMAGE_ASPECT_RATIO,
    // Retries are handled below, where they count towards the cap.
    maxRetries: 0,
    abortSignal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const { mediaType, uint8Array } = output.image;
  const reported = reportedCost(output.providerMetadata);
  const extension = mediaType.split("/")[1]?.replace(/\W.*/, "") || "png";

  return {
    bytes: uint8Array,
    result: {
      kind: "image",
      key: job.key,
      model: job.model.id,
      caseId: job.caseId,
      createdAt: new Date().toISOString(),
      ms: Date.now() - started,
      costUsd: reported ?? estimate,
      costSource: reported === null ? "estimated" : "reported",
      scene: job.scene,
      prompt: job.prompt,
      file: `${job.key}.${extension}`,
    },
  };
}

function describeError(error: unknown): { status?: number; message: string } {
  // The SDK wraps the real failure when it runs out of its own retries.
  const inner = (error as { lastError?: unknown })?.lastError ?? error;
  const status = (inner as { statusCode?: unknown })?.statusCode;
  const message = inner instanceof Error ? inner.message : String(inner);
  return {
    status: typeof status === "number" ? status : undefined,
    message: message.slice(0, 300),
  };
}

export type RunSummary = { done: number; failed: number; spentUsd: number };

/**
 * Runs jobs with one queue per model, because the gateway limits rates per
 * model. Each result is saved as it lands, so a stopped run resumes for free.
 */
export async function runJobs(
  jobs: Job[],
  pricing: PricingTable,
  options: {
    maxUsd: number;
    stop: AbortSignal;
    log: (message: string) => void;
  }
): Promise<RunSummary> {
  const { maxUsd, log } = options;
  const summary: RunSummary = { done: 0, failed: 0, spentUsd: 0 };
  const halt = new AbortController();
  const stop = AbortSignal.any([options.stop, halt.signal]);
  let reservedUsd = 0;

  async function runQueue(queue: Job[]) {
    for (const job of queue) {
      const label = `${job.model.name} · ${job.caseId}${
        job.kind === "image" ? ` ${job.scene + 1}/4` : ""
      }`;
      const estimate = estimateCost(job, pricing);
      if (estimate === null) return;

      for (let attempt = 0; ; attempt += 1) {
        if (stop.aborted) return;
        if (summary.spentUsd + reservedUsd + estimate > maxUsd) {
          log(`■ ${job.model.name}: stopping, the next job could pass the cap`);
          return;
        }

        reservedUsd += estimate;
        try {
          const { result, bytes } =
            job.kind === "text"
              ? { result: await runText(job, pricing), bytes: undefined }
              : await runImage(job, estimate);
          summary.spentUsd += result.costUsd;
          saveResult(result, bytes);
          summary.done += 1;
          log(
            `✓ ${label} (${(result.ms / 1000).toFixed(1)}s, $${result.costUsd.toFixed(4)})`
          );
          break;
        } catch (error) {
          const { status, message } = describeError(error);
          // A 4xx image request was turned away. Anything else may have been
          // billed, so count it in full.
          const rejected =
            job.kind === "image" &&
            status !== undefined &&
            status >= 400 &&
            status < 500;
          if (!rejected) summary.spentUsd += estimate;

          const wait = RATE_LIMIT_WAITS_MS[attempt];
          if (status === 429 && wait !== undefined) {
            log(`… ${label}: rate limited, waiting ${wait / 1000}s`);
            await sleep(wait, undefined, { signal: stop }).catch(() => {});
            continue;
          }

          summary.failed += 1;
          saveFailure(job.key, message);
          log(`✗ ${label}: ${message}`);

          if (status === 401 || status === 402) {
            log("■ Stopping: check the gateway key and remaining credit");
            halt.abort();
            return;
          }
          if (status === 403 || status === 404 || status === 429) {
            log(`■ ${job.model.name}: skipping its remaining jobs`);
            return;
          }
          break;
        } finally {
          reservedUsd -= estimate;
        }
      }
    }
  }

  const queues = new Map<string, Job[]>();
  for (const job of jobs) {
    queues.set(job.model.id, [...(queues.get(job.model.id) ?? []), job]);
  }
  await Promise.all([...queues.values()].map(runQueue));
  return summary;
}
