import type { ReadingLevel } from "./levels.js";

export const IDEA_SYSTEM_PROMPT = `You invent one story idea for Tiny Tales, an app that retells the idea as a 4-page early reader with short words.
The idea is for a parent to type — rich adult language is welcome.
Return the idea only. No title, no quotes, no extra commentary.`;

export type IdeaSpice = {
  characters: string[];
  setting: string;
  mood: string;
  theme: string;
};

const CAST = [
  "bear",
  "bunny",
  "cat",
  "cloud",
  "dinosaur",
  "dragon",
  "duck",
  "elephant",
  "firefly",
  "fox",
  "frog",
  "kitten",
  "knight",
  "lion",
  "little girl",
  "little boy",
  "mouse",
  "owl",
  "penguin",
  "pig",
  "pirate",
  "puppy",
  "robot",
  "snail",
  "unicorn",
  "whale",
];

const SETTINGS = [
  "barn",
  "beach",
  "birthday picnic",
  "camp",
  "castle",
  "cave",
  "forest",
  "garden",
  "moon",
  "muddy hill",
  "pond",
  "river",
  "school",
  "shop",
  "snowy town",
  "treehouse",
];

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

export function pickIdeaSpice(): IdeaSpice {
  return {
    characters: pickTwo(CAST),
    setting: pickOne(SETTINGS),
    mood: pickOne(MOODS),
    theme: pickOne(THEMES),
  };
}

export function buildIdeaUserPrompt(
  level: ReadingLevel,
  spice: IdeaSpice,
  recent: string[]
): string {
  const avoid =
    recent.length > 0
      ? `\nDo not repeat or closely echo these recent ideas:\n${recent
          .map((idea) => `- ${idea}`)
          .join("\n")}\n`
      : "";

  return `Invent one parent-facing story idea for a ${level.name} (at most ${level.maxLetters} letters per word).

Suggested characters: ${spice.characters.join(" and ")}
Suggested setting: ${spice.setting}
Suggested mood: ${spice.mood}
Suggested theme: ${spice.theme}

Rules:
- 1–2 sentences, about 20–40 words
- Any names have ${level.maxLetters} letters or fewer
- Include a concrete place, a small problem, and a hint of a kind ending
- Warm, original, and kid-safe
- No brands, no copyrighted characters, no moral slogan
- Do not write the story itself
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
