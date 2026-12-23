import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import * as dotenv from "dotenv";
import {
  fetchRemainingCredits,
  hasGatewayAuth,
  loadPricing,
} from "../api/storyBudget.js";
import { startReview } from "./review.js";
import { estimateCost, runJobs } from "./run.js";
import { allJobs, readResult, type Job } from "./store.js";

dotenv.config({ path: [".env.local", ".env"], quiet: true });

const HELP = `Compare models on a fixed set of stories and illustrations.

  pnpm bakeoff plan      Show what is missing and what it should cost (free)
  pnpm bakeoff run       Generate what is missing, after asking you
  pnpm bakeoff review    Open the side-by-side review page (free)

Options for plan and run:
  --only text|image      Just stories, or just illustrations
  --models a,b           Only models whose id contains one of these
  --cases a,b            Only these test cases
  --max-usd 1            Stop before spending more than this (default 1)
  --yes                  Do not ask before spending

Options for review:
  --port 3002`;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    only: { type: "string" },
    models: { type: "string" },
    cases: { type: "string" },
    "max-usd": { type: "string", default: "1" },
    port: { type: "string", default: "3002" },
    yes: { type: "boolean", default: false },
    help: { type: "boolean", default: false },
  },
});

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const list = (value: string | undefined) =>
  value
    ?.split(",")
    .map((item) => item.trim())
    .filter(Boolean);

function selectJobs(): Job[] {
  const { only } = values;
  if (only && only !== "text" && only !== "image") {
    fail("--only must be text or image");
  }
  const jobs = allJobs();
  const models = list(values.models);
  const cases = list(values.cases);
  for (const item of models ?? []) {
    if (!jobs.some((job) => job.model.id.includes(item))) {
      fail(`No model matches "${item}". Add it to bakeoff/models.ts first.`);
    }
  }
  for (const item of cases ?? []) {
    if (!jobs.some((job) => job.caseId === item)) {
      const known = [...new Set(jobs.map((job) => job.caseId))].join(", ");
      fail(`No test case "${item}". Choose from: ${known}`);
    }
  }
  return jobs.filter(
    (job) =>
      (!only || job.kind === only) &&
      (!models || models.some((item) => job.model.id.includes(item))) &&
      (!cases || cases.includes(job.caseId))
  );
}

async function plan() {
  const pricing = await loadPricing();
  if (pricing.text.size === 0) {
    fail("Could not load prices from AI Gateway. Try again in a moment.");
  }
  const selected = selectJobs();
  const pending: Job[] = [];
  const rows = new Map<
    string,
    { model: string; kind: string; saved: number; toRun: number; cost: number | null }
  >();

  for (const job of selected) {
    const cost = estimateCost(job, pricing);
    const row = rows.get(job.model.id) ?? {
      model: job.model.name,
      kind: job.kind,
      saved: 0,
      toRun: 0,
      cost: cost === null ? null : 0,
    };
    rows.set(job.model.id, row);
    if (readResult(job.key)) {
      row.saved += 1;
    } else if (cost !== null) {
      row.toRun += 1;
      row.cost = (row.cost ?? 0) + cost;
      pending.push(job);
    }
  }

  console.table(
    [...rows.values()].map((row) => ({
      Model: row.model,
      Type: row.kind,
      Saved: row.saved,
      "To run": row.toRun,
      "Est. cost":
        row.cost === null ? "no price, skipped" : `$${row.cost.toFixed(3)}`,
    }))
  );
  const totalUsd = [...rows.values()].reduce(
    (sum, row) => sum + (row.cost ?? 0),
    0
  );
  console.log(
    `${pending.length} to run, about $${totalUsd.toFixed(2)}. ` +
      `${selected.length - pending.length} already saved or skipped.`
  );
  return { pending, pricing, totalUsd };
}

async function run() {
  const maxUsd = Number(values["max-usd"]);
  if (!(maxUsd > 0)) fail("--max-usd must be a number above 0");
  if (!hasGatewayAuth()) fail("Set AI_GATEWAY_API_KEY in .env.local first.");

  const { pending, pricing } = await plan();
  if (pending.length === 0) return;
  const { remainingUsd } = await fetchRemainingCredits();
  const credit =
    remainingUsd === null
      ? "Remaining credit unknown."
      : `You have $${remainingUsd.toFixed(2)} of credit left.`;
  console.log(`${credit} This run stops at $${maxUsd.toFixed(2)}.`);

  if (!values.yes) {
    if (!process.stdin.isTTY) fail("Pass --yes to run without being asked.");
    const prompt = createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    const answer = await prompt.question("Start? [y/N] ");
    prompt.close();
    if (!/^y(es)?$/i.test(answer.trim())) return;
  }

  const stop = new AbortController();
  process.once("SIGINT", () => {
    console.log("\nFinishing requests already sent. Ctrl+C again to quit now.");
    stop.abort();
  });

  const summary = await runJobs(pending, pricing, {
    maxUsd,
    stop: stop.signal,
    log: console.log,
  });
  const left = pending.length - summary.done;
  console.log(
    `\n${summary.done} done, ${summary.failed} failed, about $${summary.spentUsd.toFixed(3)} spent.` +
      (left > 0 ? ` ${left} left: run again to continue.` : "") +
      "\nReview them with: pnpm bakeoff review"
  );
}

const command = positionals[0];
if (values.help || !command) {
  console.log(HELP);
} else if (command === "plan") {
  await plan();
} else if (command === "run") {
  await run();
} else if (command === "review") {
  const port = Number(values.port);
  if (!Number.isInteger(port) || port < 1) fail("--port must be a port number");
  startReview(port);
} else {
  fail(`Unknown command "${command}".\n\n${HELP}`);
}
