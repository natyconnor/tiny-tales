// The model calls behind a story, shared by /api/generate and the bake-off tool.
// The leading underscore stops Vercel deploying this file as its own function.
import { generateText } from "ai";
import { z } from "zod";
import type { PhonicsStage } from "./stages.js";
import {
  buildRepairHint,
  findIllegalWords,
  type IllegalWord,
} from "./validate.js";
import {
  buildArtUserPrompt,
  buildStoryUserPrompt,
  injectImagePrompt,
  STORY_SYSTEM_PROMPT,
} from "./prompts.js";

export const STORY_TEMPERATURES = { draft: 0.5, repair: 0.3, art: 0.6 };

export type ModelCall = Pick<
  Awaited<ReturnType<typeof generateText>>,
  "usage" | "providerMetadata"
>;

export type StoryDraft = {
  title: string;
  pages: string[];
  text: string;
  prompt: string;
  raw: string;
  /** Off-level words in the first draft, before the repair pass. */
  draftIllegalWords: IllegalWord[];
  /** Off-level words left in the returned story. */
  illegalWords: IllegalWord[];
  repaired: boolean;
  /** Set when the repair call failed and the first draft was kept. */
  repairError?: unknown;
  calls: ModelCall[];
};

export type IllustrationPlan = {
  characters: Record<string, string>;
  imagePrompts: string[];
  /** Scenes the model wrote; missing ones fall back to the page text. */
  sceneCount: number;
  calls: ModelCall[];
};

const storyResponseSchema = z.object({
  title: z.string().optional(),
  story: z.string().optional(),
  pages: z
    .array(z.union([z.string(), z.object({ text: z.string() })]))
    .optional(),
});

const artResponseSchema = z.object({
  characters: z.record(z.string(), z.string()).optional(),
  imagePrompts: z.array(z.string()).optional(),
});

export async function writeStory({
  model,
  topic,
  stage,
  log = () => {},
  abortSignal,
}: {
  model: string;
  topic: string;
  stage: PhonicsStage;
  log?: (msg: string) => void;
  abortSignal?: AbortSignal;
}): Promise<StoryDraft> {
  const calls: ModelCall[] = [];
  const prompt = buildStoryUserPrompt(topic, stage);

  log("Generating story pages...");
  const result = await generateText({
    model,
    system: STORY_SYSTEM_PROMPT,
    prompt,
    temperature: STORY_TEMPERATURES.draft,
    abortSignal,
  });
  calls.push(result);
  const raw = result.text.trim();
  log(`Story model responded (${result.usage?.totalTokens ?? "?"} tokens)`);

  const draft = normalizeStory(raw, topic);
  const draftText = joinPages(draft.pages);
  const draftIllegalWords = findIllegalWords(draftText, stage);
  const firstDraft: StoryDraft = {
    ...draft,
    text: draftText,
    prompt,
    raw,
    draftIllegalWords,
    illegalWords: draftIllegalWords,
    repaired: false,
    calls,
  };
  if (draftIllegalWords.length === 0) return firstDraft;

  log(
    `Illegal words: ${draftIllegalWords.map((item) => item.word).join(", ")}`
  );

  try {
    const repairResult = await generateText({
      model,
      system: STORY_SYSTEM_PROMPT,
      prompt: buildStoryUserPrompt(
        topic,
        stage,
        buildRepairHint(draftIllegalWords)
      ),
      temperature: STORY_TEMPERATURES.repair,
      abortSignal,
    });
    calls.push(repairResult);
    const repaired = normalizeStory(repairResult.text.trim(), topic);
    const repairedText = joinPages(repaired.pages);
    const stillIllegal = findIllegalWords(repairedText, stage);

    if (stillIllegal.length >= draftIllegalWords.length) {
      log("Repair pass did not improve the story; keeping first draft");
      return firstDraft;
    }

    log(
      stillIllegal.length === 0
        ? "Repair pass cleared illegal words"
        : `Repair pass reduced illegal words to: ${stillIllegal
            .map((item) => item.word)
            .join(", ")}`
    );
    return {
      ...firstDraft,
      ...repaired,
      text: repairedText,
      illegalWords: stillIllegal,
      repaired: true,
    };
  } catch (error) {
    log(
      `Repair pass skipped: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
    return { ...firstDraft, repairError: error };
  }
}

export async function planIllustrations({
  model,
  title,
  pages,
  abortSignal,
}: {
  model: string;
  title: string;
  pages: string[];
  abortSignal?: AbortSignal;
}): Promise<IllustrationPlan> {
  const result = await generateText({
    model,
    prompt: buildArtUserPrompt(title, pages),
    temperature: STORY_TEMPERATURES.art,
    abortSignal,
  });
  const art = normalizeArt(result.text.trim());
  return {
    characters: art.characters,
    imagePrompts: pages.map((page, index) =>
      injectImagePrompt(art.imagePrompts[index] || page, art.characters)
    ),
    sceneCount: art.imagePrompts.length,
    calls: [result],
  };
}

function parseJsonObject(text: string): unknown | null {
  try {
    return JSON.parse(text);
  } catch {
    const stripped = text
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    try {
      return JSON.parse(stripped);
    } catch {
      const start = stripped.indexOf("{");
      const end = stripped.lastIndexOf("}");
      if (start >= 0 && end > start) {
        try {
          return JSON.parse(stripped.slice(start, end + 1));
        } catch {
          return null;
        }
      }
      return null;
    }
  }
}

function normalizeStory(
  raw: string,
  fallbackTitle: string
): { title: string; pages: string[] } {
  const parsed = parseJsonObject(raw);
  const result = storyResponseSchema.safeParse(parsed);

  let title = fallbackTitle;
  let pages: string[] = [];

  if (result.success) {
    if (result.data.title?.trim()) {
      title = result.data.title.trim();
    }
    if (result.data.pages && result.data.pages.length > 0) {
      pages = result.data.pages
        .map((page) => (typeof page === "string" ? page : page.text).trim())
        .filter(Boolean);
    } else if (result.data.story?.trim()) {
      pages = splitIntoPages(result.data.story.trim(), 4);
    }
  }

  if (pages.length === 0) {
    pages = splitIntoPages(raw, 4);
  }

  while (pages.length < 4) {
    pages.push(pages[pages.length - 1] || "");
  }

  return { title, pages: pages.slice(0, 4) };
}

function normalizeArt(raw: string): {
  characters: Record<string, string>;
  imagePrompts: string[];
} {
  const parsed = parseJsonObject(raw);
  const result = artResponseSchema.safeParse(parsed);
  if (!result.success) {
    return { characters: {}, imagePrompts: [] };
  }

  return {
    characters: result.data.characters ?? {},
    imagePrompts: (result.data.imagePrompts ?? [])
      .map((prompt) => prompt.trim())
      .filter(Boolean)
      .slice(0, 4),
  };
}

function joinPages(pages: string[]): string {
  return pages.map((page) => page.trim()).filter(Boolean).join("\n\n");
}

function splitIntoPages(text: string, count: number): string[] {
  const paragraphs = text
    .split(/\n\n+/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (paragraphs.length >= 2) {
    return paragraphs.slice(0, count);
  }

  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (sentences.length === 0) return [text.trim()].filter(Boolean);

  const pages: string[] = [];
  const base = Math.max(1, Math.floor(sentences.length / count));
  let index = 0;
  for (let i = 0; i < count && index < sentences.length; i += 1) {
    const remainingPages = count - i;
    const remainingSentences = sentences.length - index;
    const take = i === count - 1
      ? remainingSentences
      : Math.max(1, Math.min(base, remainingSentences - remainingPages + 1));
    pages.push(sentences.slice(index, index + take).join(" "));
    index += take;
  }
  return pages;
}
