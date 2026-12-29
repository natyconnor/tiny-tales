import type { ReadingLevel } from "./levels.js";

export const IMAGE_STYLE_PREFIX =
  "whimsical watercolor children's book illustration, no text, no letters, not photoreal";

export const IMAGE_ASPECT_RATIO = "1:1";

export const STORY_SYSTEM_PROMPT = `You write warm, fun picture-book stories for children who are learning to read.
You always tell the story you were asked for. The characters, what they are, and what happens are never swapped for something easier to spell.
Return JSON only.`;

export function buildStoryUserPrompt(
  topic: string,
  level: ReadingLevel
): string {
  const max = level.maxLetters;

  return `Write a 4-page story about this idea:
${topic}

KEEP THE IDEA
- Same characters, same main events, same order. Do not add animals or people the idea does not need.
- If the idea is short, invent a small problem and a happy or cozy ending.
- If the idea gives a character a name, use it when it fits the letter limit.

LETTER LIMIT
- Every word on the pages has ${max} letters or fewer. A checker counts them afterwards, so do not count letter by letter.
- Any everyday word a child knows is fine if it fits.
${
  level.starterWords
    ? `- Words that fit, to get you started. Use any others that fit too: ${level.starterWords.join(", ")}\n`
    : ""
}- When a word from the idea is too long, work around it. Give the character a short name, say "he", "she", "it" or "they", or describe the thing in short words. Never call a character by the name of a different animal.
- Real words only, spelled the way a dictionary spells them. The child is learning to read, so never shorten or misspell a word to make it fit: use a different word, such as "pal" for "friend".
- The pictures show what everyone and everything really is, so the pages do not have to say it.

HOW IT READS
- ${level.name}: ${level.summary}
- ${level.sentenceLength}. ${level.sentenceCount}.
- Natural, correct grammar, with small words like "a" and "the" left in.
- Each page follows from the one before. Read it aloud in your head: it should sound like a story, not a list.

Sentences at this level:
${level.examples.map((line) => `- ${line}`).join("\n")}

"cast" lists every character and important thing on the pages: the word the pages use for it, and what it really is in the idea.
The title is 2-5 words and may use longer words.

Return JSON with this shape:
{"title":"...","cast":{"word used on the pages":"what it really is"},"pages":[{"text":"page 1"},{"text":"page 2"},{"text":"page 3"},{"text":"page 4"}]}`;
}

export function buildRepairUserPrompt(
  topic: string,
  level: ReadingLevel,
  pages: string[],
  longWords: string[]
): string {
  return `This story for a child is almost done, but some words are too long. The limit is ${level.maxLetters} letters per word.

The idea it tells: ${topic}

The story:
${JSON.stringify({ pages: pages.map((text) => ({ text })) })}

Too long: ${longWords.join(", ")}

${
    level.starterWords
      ? `Some words that fit: ${level.starterWords.join(", ")}\n\n`
      : ""
  }Rewrite only the sentences with those words, using everyday words of ${level.maxLetters} letters or fewer. Keep the same characters, names and events. Never turn a character into something else: if the word for it is too long, use a short name, "he", "she" or "it". Keep the grammar natural and leave every other sentence as it is.

Return JSON with all 4 pages:
{"pages":[{"text":"page 1"},{"text":"page 2"},{"text":"page 3"},{"text":"page 4"}]}`;
}

export function buildArtUserPrompt({
  topic,
  title,
  cast,
  pages,
}: {
  topic: string;
  title: string;
  cast: Record<string, string>;
  pages: string[];
}): string {
  const castList = Object.entries(cast)
    .map(([name, what]) => `- ${name}: ${what}`)
    .join("\n");

  return `Plan the pictures for the children's story "${title}": a character sheet for each character and 4 scenes, one per page.

The idea the story comes from:
${topic}

The story:
${numberPages(pages)}
${castList ? `\nWho and what the words on the pages mean:\n${castList}\n` : ""}
The pages use very short words, so they may not say what a character is. The idea does. Draw the characters and things from the idea, never a different animal or person.

Characters may use any descriptive words. Start each description with what the character is, and keep it under 35 words.

Each scene describes one page in plain English (setting, action, faces). The illustrator sees one scene at a time and does not know the names, so say what each character is as well as its name. Keep each scene under 45 words. Do not start with a style prefix.

Return JSON:
{"characters":{"Name":"full visual description"},"imagePrompts":["scene 1","scene 2","scene 3","scene 4"]}`;
}

function numberPages(pages: string[]): string {
  return pages.map((page, index) => `Page ${index + 1}: ${page}`).join("\n");
}

export function injectImagePrompt(
  scene: string,
  characters: Record<string, string>
): string {
  const sheets = Object.values(characters)
    .map((value) => value.trim())
    .filter(Boolean)
    .join("; ");
  const cleaned = scene
    .replace(/^whimsical watercolor[^:]*:\s*/i, "")
    .trim();

  if (sheets) {
    return `${IMAGE_STYLE_PREFIX}: ${sheets}. ${cleaned}`;
  }
  return `${IMAGE_STYLE_PREFIX}: ${cleaned}`;
}
