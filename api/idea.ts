import type { IncomingMessage, ServerResponse } from "http";
import { generateText } from "ai";
import { IDEA_TEXT_MODEL_ID } from "./modelCatalog.js";
import { fetchRemainingCredits, hasGatewayAuth } from "./storyBudget.js";
import { getPhonicsStage } from "./phonics/stages.js";
import {
  buildIdeaUserPrompt,
  cleanIdeaText,
  IDEA_SYSTEM_PROMPT,
  pickIdeaSpice,
} from "./phonics/ideaPrompt.js";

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
  maxLetters?: number;
  recent?: string[];
}

function parseRecent(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(-8);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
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
    const body = (req.body ?? {}) as RequestBody;
    const maxLetters = Number(body.maxLetters);

    if (!Number.isInteger(maxLetters) || maxLetters < 3 || maxLetters > 8) {
      return res.status(400).json({
        error: "Maximum letters must be between 3 and 8",
      });
    }

    const credits = await fetchRemainingCredits();
    if (credits.remainingUsd !== null && credits.remainingUsd <= 0) {
      return res.status(402).json({
        error:
          "AI credits are exhausted. Add AI Gateway credits in your Vercel dashboard, or wait for the monthly free credit to refresh.",
        code: "PAYMENT_REQUIRED",
      });
    }

    const stage = getPhonicsStage(maxLetters);
    const spice = pickIdeaSpice(stage);
    const recent = parseRecent(body.recent);

    const result = await generateText({
      model: IDEA_TEXT_MODEL_ID,
      system: IDEA_SYSTEM_PROMPT,
      prompt: buildIdeaUserPrompt(stage, spice, recent),
      temperature: 1,
    });

    const idea = cleanIdeaText(result.text);
    if (!idea) {
      return res.status(502).json({
        error: "The idea came back empty. Please try again.",
        code: "UPSTREAM_ERROR",
      });
    }

    return res.status(200).json({ idea });
  } catch (error) {
    return handleGatewayError(res, error);
  }
}

function handleGatewayError(res: VercelResponse, error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  const lower = message.toLowerCase();

  if (
    lower.includes("402") ||
    lower.includes("payment_required") ||
    lower.includes("payment required") ||
    lower.includes("insufficient credit") ||
    lower.includes("insufficient funds") ||
    lower.includes("insufficient balance")
  ) {
    return res.status(402).json({
      error:
        "AI credits are exhausted. Add free-tier usage later this month, or top up AI Gateway credits in your Vercel dashboard.",
      code: "PAYMENT_REQUIRED",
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

  console.error("Idea generation failed:", message);
  return res.status(502).json({
    error: `Idea generation failed: ${message.slice(0, 200)}`,
    code: "UPSTREAM_ERROR",
  });
}

export const config = {
  maxDuration: 15,
};
