// The model calls behind a story, shared by /api/generate and the bake-off tool.
// The leading underscore stops Vercel deploying this file as its own function.
import { generateText } from "ai";
import { z } from "zod";
import { textReasoning } from "../modelCatalog.js";
import type { ReadingLevel } from "./levels.js";
import { findLongWords } from "./validate.js";
import {
  buildArtUserPrompt,
  buildRepairUserPrompt,
  buildStoryUserPrompt,
  charactersInScene,
  injectImagePrompt,
  STORY_SYSTEM_PROMPT,
} from "./prompts.js";

export const STORY_TEMPERATURES = { draft: 0.7, repair: 0.3, art: 0.6 };

// Past this, a first draft with a few long words beats a longer wait.
const REPAIR_TIMEOUT_MS = 45_000;

export type ModelCall = Pick<
  Awaited<ReturnType<typeof generateText>>,
  "usage" | "providerMetadata"
>;

export type StoryDraft = {
  title: string;
  pages: string[];
  /** What each name or stand-in word on the pages really is. */
  cast: Record<string, string>;
  text: string;
  prompt: string;
  raw: string;
  /** Words over the letter limit in the first draft, before the repair pass. */
  draftLongWords: string[];
  /** Words over the letter limit left in the returned story. */
  longWords: string[];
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
  // Only helps the pictures, so a malformed one must not cost us the story.
  cast: z.record(z.string(), z.string()).optional().catch(undefined),
  pages: z
    .array(z.union([z.string(), z.object({ text: z.string() })]))
    .optional(),
});

const artResponseSchema = z.object({
  characters: z.record(z.string(), z.string()).optional(),
  scenes: z
    .array(
      z.union([
        z.string().transform((scene) => ({ scene, characters: undefined })),
        z.object({
          scene: z.string(),
          characters: z.array(z.string()).optional().catch(undefined),
        }),
      ])
    )
    .optional(),
});

export async function writeStory({
  model,
  topic,
  level,
  log = () => {},
  abortSignal,
}: {
  model: string;
  topic: string;
  level: ReadingLevel;
  log?: (msg: string) => void;
  abortSignal?: AbortSignal;
}): Promise<StoryDraft> {
  const calls: ModelCall[] = [];
  const prompt = buildStoryUserPrompt(topic, level);

  log("Generating story pages...");
  const writeDraft = async () => {
    const result = await generateText({
      model,
      system: STORY_SYSTEM_PROMPT,
      prompt,
      temperature: STORY_TEMPERATURES.draft,
      reasoning: textReasoning(model).draft,
      abortSignal,
    });
    calls.push(result);
    log(`Story model responded (${result.usage?.totalTokens ?? "?"} tokens)`);
    const raw = result.text.trim();
    return { raw, draft: normalizeStory(raw, topic) };
  };

  let { raw, draft } = await writeDraft();
  if (!draft) {
    log(`Unreadable story, trying again: ${raw.slice(0, 500)}`);
    ({ raw, draft } = await writeDraft());
  }
  if (!draft) throw new Error("The story came back in an unreadable format");

  const draftLongWords = findLongWords(draft.pages.join(" "), level.maxLetters);
  log(`Draft: ${JSON.stringify(draft)}`);
  const firstDraft: StoryDraft = {
    ...draft,
    text: joinPages(draft.pages),
    prompt,
    raw,
    draftLongWords,
    longWords: draftLongWords,
    repaired: false,
    calls,
  };
  if (draftLongWords.length === 0) return firstDraft;

  log(
    `Words over ${level.maxLetters} letters: ${draftLongWords.join(", ")}`
  );

  try {
    const repairResult = await generateText({
      model,
      system: STORY_SYSTEM_PROMPT,
      prompt: buildRepairUserPrompt(topic, level, draft.pages, draftLongWords),
      temperature: STORY_TEMPERATURES.repair,
      reasoning: textReasoning(model).repair,
      abortSignal: AbortSignal.any([
        AbortSignal.timeout(REPAIR_TIMEOUT_MS),
        ...(abortSignal ? [abortSignal] : []),
      ]),
    });
    calls.push(repairResult);
    const pages = normalizeStory(repairResult.text.trim(), topic)?.pages;
    if (!pages) {
      log("Repair pass was unreadable; keeping first draft");
      return firstDraft;
    }
    const longWords = findLongWords(pages.join(" "), level.maxLetters);
    log(`Repair: ${JSON.stringify(pages)}`);

    if (longWords.length >= draftLongWords.length) {
      log("Repair pass did not improve the story; keeping first draft");
      return firstDraft;
    }

    log(
      longWords.length === 0
        ? "Repair pass cleared the long words"
        : `Repair pass left long words: ${longWords.join(", ")}`
    );
    return {
      ...firstDraft,
      pages,
      text: joinPages(pages),
      longWords,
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
  topic,
  title,
  cast,
  pages,
  abortSignal,
}: {
  model: string;
  topic: string;
  title: string;
  cast: Record<string, string>;
  pages: string[];
  abortSignal?: AbortSignal;
}): Promise<IllustrationPlan> {
  const result = await generateText({
    model,
    prompt: buildArtUserPrompt({ topic, title, cast, pages }),
    temperature: STORY_TEMPERATURES.art,
    reasoning: textReasoning(model).art,
    abortSignal,
  });
  const art = normalizeArt(result.text.trim());
  return {
    characters: art.characters,
    imagePrompts: pages.map((page, index) => {
      const scene = art.scenes[index] ?? { scene: page };
      return injectImagePrompt(
        scene.scene,
        charactersInScene(scene, art.characters)
      );
    }),
    sceneCount: art.scenes.length,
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

// Some models copy the page label into the text.
const stripPageLabel = (text: string) =>
  text.replace(/^\s*page \d+\s*:\s*/i, "").trim();

/** Null when the model tried to send JSON but it cannot be read. */
function normalizeStory(
  raw: string,
  fallbackTitle: string
): { title: string; cast: Record<string, string>; pages: string[] } | null {
  const parsed = parseJsonObject(raw);
  const result = storyResponseSchema.safeParse(parsed);

  let title = fallbackTitle;
  let pages: string[] = [];
  let cast: Record<string, string> = {};

  if (result.success) {
    cast = result.data.cast ?? {};
    if (result.data.title?.trim()) {
      title = result.data.title.trim();
    }
    if (result.data.pages && result.data.pages.length > 0) {
      pages = result.data.pages
        .map((page) =>
          stripPageLabel(typeof page === "string" ? page : page.text)
        )
        .filter(Boolean);
    } else if (result.data.story?.trim()) {
      pages = splitIntoPages(result.data.story.trim(), 4);
    }
  }

  if (pages.length === 0) {
    if (raw.includes("{")) return null;
    pages = splitIntoPages(raw, 4);
  }

  while (pages.length < 4) {
    pages.push(pages[pages.length - 1] || "");
  }

  return { title, cast, pages: pages.slice(0, 4) };
}

function normalizeArt(raw: string): {
  characters: Record<string, string>;
  scenes: { scene: string; names?: string[] }[];
} {
  const parsed = parseJsonObject(raw);
  const result = artResponseSchema.safeParse(parsed);
  if (!result.success) {
    return { characters: {}, scenes: [] };
  }

  return {
    characters: result.data.characters ?? {},
    scenes: (result.data.scenes ?? [])
      .map(({ scene, characters }) => ({
        scene: stripPageLabel(scene),
        names: characters,
      }))
      .filter(({ scene }) => scene)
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
