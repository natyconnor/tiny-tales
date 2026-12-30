import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildArtUserPrompt,
  buildRepairUserPrompt,
  buildStoryUserPrompt,
  injectImagePrompt,
  squareImage,
  STORY_SYSTEM_PROMPT,
} from "../api/story/prompts.js";
import { textReasoning } from "../api/modelCatalog.js";
import { getReadingLevel } from "../api/story/levels.js";
import { STORY_TEMPERATURES } from "../api/story/_storyPipeline.js";
import {
  IMAGE_CASES,
  STORY_CASES,
  type ImageCase,
  type StoryCase,
} from "./cases.js";
import { IMAGE_MODELS, TEXT_MODELS, type BakeoffModel } from "./models.js";

export const BAKEOFF_DIR = dirname(fileURLToPath(import.meta.url));
export const RESULTS_DIR = join(BAKEOFF_DIR, "results");
const VERDICTS_FILE = join(BAKEOFF_DIR, "verdicts.json");

export type Job = { key: string; model: BakeoffModel; caseId: string } & (
  | { kind: "text"; storyCase: StoryCase }
  | { kind: "image"; scene: number; prompt: string }
);

type ResultBase = {
  key: string;
  model: string;
  caseId: string;
  createdAt: string;
  ms: number;
  costUsd: number;
  /** "reported" by the gateway, or "estimated" from list prices. */
  costSource: "reported" | "estimated";
};

export type TextResult = ResultBase & {
  kind: "text";
  title: string;
  pages: string[];
  raw: string;
  draftLongWords: string[];
  longWords: string[];
  repaired: boolean;
  imagePrompts: string[];
  sceneCount: number;
  outputTokens: number;
};

export type ImageResult = ResultBase & {
  kind: "image";
  scene: number;
  prompt: string;
  file: string;
};

export type Result = TextResult | ImageResult;
export type Failure = { key: string; message: string; at: string };

export type Verdict = {
  choice: "keep" | "maybe" | "no" | null;
  note: string;
  updatedAt: string;
  /** Results the verdict was based on, to spot when they have changed. */
  basedOn: string[];
};

// A result is identified by everything that shapes it. Change a prompt, case or
// setting and the key changes, so stale outputs are never shown as current.
function keyOf(input: unknown): string {
  return createHash("sha256")
    .update(JSON.stringify(input))
    .digest("hex")
    .slice(0, 20);
}

function textKey(model: string, storyCase: StoryCase): string {
  const { topic } = storyCase;
  const level = getReadingLevel(storyCase.maxLetters);
  return keyOf([
    "text",
    model,
    STORY_TEMPERATURES,
    textReasoning(model),
    STORY_SYSTEM_PROMPT,
    buildStoryUserPrompt(topic, level),
    buildRepairUserPrompt(topic, level, ["page"], ["sample"]),
    buildArtUserPrompt({
      topic,
      title: "title",
      cast: { name: "what it is" },
      pages: ["page"],
    }),
  ]);
}

export function imagePrompts(imageCase: ImageCase): string[] {
  return imageCase.pages.map((page) =>
    injectImagePrompt(page.scene, imageCase.characters)
  );
}

/** Every job in the test set, case by case so early results span all models. */
export function allJobs(): Job[] {
  const text = STORY_CASES.flatMap((storyCase) =>
    TEXT_MODELS.map(
      (model): Job => ({
        kind: "text",
        key: textKey(model.id, storyCase),
        model,
        caseId: storyCase.id,
        storyCase,
      })
    )
  );
  const image = IMAGE_CASES.flatMap((imageCase) =>
    IMAGE_MODELS.flatMap((model) =>
      imagePrompts(imageCase).map(
        (prompt, scene): Job => ({
          kind: "image",
          key: keyOf([
            "image",
            model.id,
            prompt,
            ...Object.values(squareImage(model.id)),
          ]),
          model,
          caseId: imageCase.id,
          scene,
          prompt,
        })
      )
    )
  );
  return [...text, ...image];
}

function readJson<T>(file: string): T | null {
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T) : null;
}

// Write then rename, so an interrupted run never leaves a half-written file.
function writeAtomic(file: string, data: string | Uint8Array) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(`${file}.tmp`, data);
  renameSync(`${file}.tmp`, file);
}

const writeJson = (file: string, value: unknown) =>
  writeAtomic(file, `${JSON.stringify(value, null, 2)}\n`);

const resultFile = (key: string) => join(RESULTS_DIR, `${key}.json`);
const failureFile = (key: string) => join(RESULTS_DIR, `${key}.failed.json`);

export const readResult = (key: string) => readJson<Result>(resultFile(key));
export const readFailure = (key: string) =>
  readJson<Failure>(failureFile(key));

export function saveResult(result: Result, image?: Uint8Array) {
  if (result.kind === "image" && image) {
    writeAtomic(join(RESULTS_DIR, result.file), image);
  }
  writeJson(resultFile(result.key), result);
  rmSync(failureFile(result.key), { force: true });
}

export function saveFailure(key: string, message: string) {
  writeJson(failureFile(key), { key, message, at: new Date().toISOString() });
}

export const readVerdicts = () =>
  readJson<Record<string, Verdict>>(VERDICTS_FILE) ?? {};

export function saveVerdict(modelId: string, verdict: Verdict) {
  const verdicts = { ...readVerdicts(), [modelId]: verdict };
  writeJson(
    VERDICTS_FILE,
    Object.fromEntries(
      Object.entries(verdicts).sort(([a], [b]) => a.localeCompare(b))
    )
  );
}
