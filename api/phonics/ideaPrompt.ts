import type { PhonicsStage, PhonicsStageId } from "./stages.js";

export const IDEA_SYSTEM_PROMPT = `You invent one story idea for Tiny Tales, an app that retells the idea as a 4-page decodable early reader.
The idea is for a parent to type — rich adult language is welcome.
The main character MUST be retellable with the allowed cast.
Return the idea only. No title, no quotes, no extra commentary.`;

export type IdeaSpice = {
  characters: string[];
  setting: string;
  mood: string;
  theme: string;
};

const CAST_BY_STAGE: Record<PhonicsStageId, string[]> = {
  3: ["cat", "dog", "pig", "hen", "bug", "pup", "cub", "fox", "bat", "kid"],
  4: [
    "cat",
    "dog",
    "pig",
    "hen",
    "bug",
    "pup",
    "cub",
    "fox",
    "frog",
    "duck",
    "twin",
  ],
  5: [
    "cat",
    "pup",
    "fox",
    "frog",
    "duck",
    "whale",
    "moth",
    "bunny",
    "puppy",
    "fish",
    "Kim",
  ],
  6: [
    "cat",
    "fox",
    "duck",
    "bunny",
    "puppy",
    "fish",
    "rabbit",
    "kitten",
    "bird",
    "girl",
    "Kim",
  ],
  7: [
    "kitten",
    "rabbit",
    "bird",
    "puppy",
    "mouse",
    "boy",
    "girl",
    "Kim",
    "frog",
    "duck",
  ],
  8: [
    "elephant",
    "firefly",
    "bird",
    "mouse",
    "kitten",
    "rabbit",
    "boy",
    "girl",
    "Kim",
  ],
};

const SETTINGS_BY_STAGE: Record<PhonicsStageId, string[]> = {
  3: ["mat", "bed", "hut", "mud", "box", "van", "sun", "fog"],
  4: ["pond", "nest", "hill", "camp", "sand", "desk", "bed", "hut"],
  5: ["shed", "cave", "path", "river", "gate", "shop", "grass", "home"],
  6: ["garden", "barn", "picnic", "forest", "park", "farm", "boat", "rain"],
  7: ["garden", "window", "house", "picnic", "rainbow", "town", "puddles"],
  8: ["sunshine", "river", "birthday picnic", "forest", "garden", "house"],
};

const THEMES = [
  "lost and found",
  "a sudden storm",
  "saying sorry",
  "a picnic that goes wrong",
  "trying something for the first time",
  "a tiny friend helps a bigger one",
  "sharing a treasure",
  "a scary sound that is actually kind",
  "waiting for a friend",
  "a gift that almost breaks",
  "getting home before dark",
  "making room for someone left out",
];

const MOODS = [
  "shy",
  "curious",
  "worried",
  "giggle-ready",
  "sleepy",
  "brave but not yet",
  "lonely",
  "hopeful",
  "a little stubborn",
  "tender",
];

function pickOne<T>(items: T[]): T {
  if (items.length === 0) {
    throw new Error("Cannot pick from an empty list");
  }
  return items[Math.floor(Math.random() * items.length)] as T;
}

function pickTwo<T>(items: T[]): T[] {
  if (items.length <= 1) return items.slice(0, 1);
  const first = pickOne(items);
  const rest = items.filter((item) => item !== first);
  return [first, pickOne(rest)];
}

export function pickIdeaSpice(stage: PhonicsStage): IdeaSpice {
  const cast = CAST_BY_STAGE[stage.maxLetters];
  const settings = SETTINGS_BY_STAGE[stage.maxLetters];
  const characters = pickTwo(cast);

  if (stage.names.length > 0 && characters.length > 1 && Math.random() < 0.45) {
    characters[1] = pickOne(stage.names);
  }

  return {
    characters,
    setting: pickOne(settings),
    mood: pickOne(MOODS),
    theme: pickOne(THEMES),
  };
}

export function buildIdeaUserPrompt(
  stage: PhonicsStage,
  spice: IdeaSpice,
  recent: string[]
): string {
  const cast = CAST_BY_STAGE[stage.maxLetters].join(", ");
  const names = stage.names.join(", ");
  const avoid =
    recent.length > 0
      ? `\nDo not repeat or closely echo these recent ideas:\n${recent
          .map((idea) => `- ${idea}`)
          .join("\n")}\n`
      : "";

  return `Invent one parent-facing story idea for a ${stage.name} (${stage.maxLetters} letters per word).

Allowed cast: ${cast}
Allowed names: ${names}
Prefer these characters this time: ${spice.characters.join(" and ")}
Suggested setting: ${spice.setting}
Suggested mood: ${spice.mood}
Suggested theme: ${spice.theme}

Rules:
- 1–2 sentences, about 20–40 words
- The hero must be from the allowed cast or names
- Include a concrete place, a small problem, and a hint of a kind ending
- Warm, original, and kid-safe
- No brands, no copyrighted characters, no moral slogan
- Do not write the decodable story itself
- Plot language can be rich and adult
${avoid}
Return the idea only.`;
}

export function cleanIdeaText(raw: string): string {
  const trimmed = raw.trim();
  const withoutFences = trimmed
    .replace(/^```(?:text|markdown)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
  const withoutLabel = withoutFences
    .replace(/^(?:idea|prompt|story idea)\s*[:\-–]\s*/i, "")
    .trim();
  const unquoted = withoutLabel.replace(/^["“']+|["”']+$/g, "").trim();
  return unquoted.replace(/\s+/g, " ");
}
