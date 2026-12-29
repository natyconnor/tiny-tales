import type { IncomingMessage, ServerResponse } from "http";
import {
  resolveImageModelId,
  resolveTextModelId,
} from "./modelCatalog.js";
import { createImageProxyToken } from "./imageProxyToken.js";
import { getStoryBudget, hasGatewayAuth } from "./storyBudget.js";
import { getReadingLevel } from "./story/levels.js";
import {
  planIllustrations,
  writeStory,
  type StoryDraft,
} from "./story/_storyPipeline.js";

interface VercelRequest extends IncomingMessage {
  query: Record<string, string | string[]>;
  cookies: Record<string, string>;
  body: unknown;
}

interface VercelResponse extends ServerResponse {
  status: (statusCode: number) => VercelResponse;
  json: (body: unknown) => void;
}

interface RequestBody {
  topic: string;
  maxLetters: number;
  model?: string;
  imageModel?: string;
  /** Set by the debug panel to get the prompt and raw model output back. */
  debug?: boolean;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const startTime = Date.now();
  const log = (msg: string) =>
    console.log(`[${Date.now() - startTime}ms] ${msg}`);

  log("Handler started");

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!hasGatewayAuth()) {
    return res.status(503).json({
      error:
        "AI Gateway is not configured. Set AI_GATEWAY_API_KEY (or run vercel env pull for OIDC).",
      code: "GATEWAY_NOT_CONFIGURED",
    });
  }

  try {
    const body = req.body as RequestBody;
    const {
      topic,
      maxLetters,
      model: requestedModel,
      imageModel: requestedImageModel,
    } = body;

    log(
      `Request body parsed: topic="${topic}", maxLetters=${maxLetters}, model=${requestedModel}, imageModel=${requestedImageModel}`
    );

    if (!topic || typeof topic !== "string") {
      return res.status(400).json({ error: "Please provide a story topic!" });
    }

    if (!maxLetters || maxLetters < 3 || maxLetters > 8) {
      return res
        .status(400)
        .json({ error: "Maximum letters must be between 3 and 8" });
    }

    const budget = await getStoryBudget(requestedModel, requestedImageModel);
    if (budget.remainingUsd !== null && budget.remainingUsd <= 0) {
      return res.status(402).json({
        error:
          "AI credits are exhausted. Add AI Gateway credits in your Vercel dashboard, or wait for the monthly free credit to refresh.",
        code: "PAYMENT_REQUIRED",
        budget,
      });
    }

    const modelName = resolveTextModelId(requestedModel);
    const imageModelName = resolveImageModelId(requestedImageModel);
    const level = getReadingLevel(maxLetters);
    log(`Using text model: ${modelName}`);
    log(`Using image model: ${imageModelName}`);
    log(`Reading level: ${level.name}`);

    let story: StoryDraft;
    try {
      story = await writeStory({ model: modelName, topic, level, log });
    } catch (error) {
      return handleGatewayError(res, error, log);
    }
    const { title, cast, pages } = story;

    log(`Title: "${title}"`);
    log(`Pages: ${pages.length}`);

    let characters: Record<string, string> = {};
    let imagePrompts: string[] = [];

    try {
      log("Generating illustration prompts...");
      const art = await planIllustrations({
        model: modelName,
        topic,
        title,
        cast,
        pages,
      });
      characters = art.characters;
      imagePrompts = art.imagePrompts;
      log(
        `Art model responded with ${Object.keys(characters).length} characters and ${imagePrompts.length} prompts`
      );
      log(`Characters: ${JSON.stringify(characters)}`);
    } catch (error) {
      log(
        `Art pass skipped: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }

    const imageUrls = imagePrompts.map((imagePrompt) =>
      buildImageProxyUrl(imagePrompt, imageModelName)
    );

    const includeModelOutput =
      body.debug === true ||
      (process.env.NODE_ENV !== "production" && !process.env.VERCEL);

    return res.status(200).json({
      title,
      story: story.text,
      pages,
      characters,
      imagePrompts,
      imageUrls,
      budget,
      debug: {
        time: Date.now() - startTime,
        model: modelName,
        imageModel: imageModelName,
        textApi: "ai-gateway",
        gatewayConfigured: hasGatewayAuth(),
        readingLevel: level.name,
        cast,
        repaired: story.repaired,
        draftLongWords: story.draftLongWords,
        longWords: story.longWords,
        ...(includeModelOutput && {
          fullPrompt: story.prompt,
          rawResponse: story.raw,
        }),
      },
    });
  } catch (error) {
    const elapsed = Date.now() - startTime;
    log(`ERROR after ${elapsed}ms: ${error}`);

    if (error instanceof SyntaxError) {
      return res.status(400).json({ error: "Invalid request format" });
    }

    const errorMessage = error instanceof Error ? error.message : String(error);
    return res.status(500).json({
      error: `Story generation failed after ${elapsed}ms: ${errorMessage.slice(
        0,
        200
      )}`,
    });
  }
}

function buildImageProxyUrl(prompt: string, model: string): string {
  const token = createImageProxyToken(prompt, model);
  const params = new URLSearchParams({ token });
  return `/api/image?${params.toString()}`;
}

function handleGatewayError(
  res: VercelResponse,
  error: unknown,
  log: (msg: string) => void
) {
  const message = error instanceof Error ? error.message : String(error);
  log(`AI Gateway error: ${message}`);

  const lower = message.toLowerCase();
  const isPaymentError =
    lower.includes("402") ||
    lower.includes("payment_required") ||
    lower.includes("payment required") ||
    lower.includes("insufficient credit") ||
    lower.includes("insufficient funds") ||
    lower.includes("insufficient balance") ||
    (lower.includes("credit") &&
      (lower.includes("exhausted") ||
        lower.includes("empty") ||
        lower.includes("out of")));

  if (isPaymentError) {
    return res.status(402).json({
      error:
        "AI credits are exhausted. Add free-tier usage later this month, or top up AI Gateway credits in your Vercel dashboard.",
      code: "PAYMENT_REQUIRED",
    });
  }

  if (
    lower.includes("403") ||
    lower.includes("forbidden") ||
    lower.includes("restricted") ||
    lower.includes("not available") ||
    lower.includes("free tier")
  ) {
    return res.status(403).json({
      error:
        "This story model is not available on the free AI Gateway tier right now. Try Gemini Flash Lite instead.",
      code: "MODEL_UNAVAILABLE",
    });
  }

  if (lower.includes("401") || lower.includes("unauthorized")) {
    return res.status(401).json({
      error: "AI Gateway authentication failed. Check AI_GATEWAY_API_KEY.",
      code: "UNAUTHORIZED",
    });
  }

  if (lower.includes("429") || lower.includes("rate")) {
    return res.status(429).json({
      error: "Too many requests right now. Please wait a moment and try again.",
      code: "RATE_LIMITED",
    });
  }

  return res.status(502).json({
    error: `Story generation failed: ${message.slice(0, 200)}`,
    code: "UPSTREAM_ERROR",
  });
}

export const config = {
  maxDuration: 120,
};
