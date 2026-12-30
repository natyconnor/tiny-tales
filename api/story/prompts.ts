import type { ReadingLevel } from "./levels.js";

export const IMAGE_STYLE_PREFIX =
  "whimsical watercolor children's book illustration, no text, no letters, not photoreal";

type ImageShape = { aspectRatio: "1:1" } | { size: "1216x896" };

/**
 * The picture shape to ask for. Recraft ignores `aspectRatio` and picks its own
 * shape unless it is given a `size`; this is its closest to the app's 4:3 frames.
 */
export function imageShape(modelId: string): ImageShape {
  return modelId.startsWith("recraft/")
    ? { size: "1216x896" }
    : { aspectRatio: "1:1" };
}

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

The illustrator draws each page without seeing the others, so anything you leave out changes from page to page. Characters only stay the same if their descriptions are exact.

CHARACTERS
- Only the people and animals in the story, usually 1 to 3 and never more than 4. Do not add any: if nobody is said to make a noise, show the thing making it. Not objects, places or sounds.
- Name each one by what it really is in the idea, not the short word the pages use, in 2 or 3 plain words, such as "gray rabbit" or "mother unicorn". No proper names. Every name is different.
- Describe only what can be drawn and never changes: the kind of animal or person, size or age, exact fur, skin or hair color, eye color, one special marking, and one plain piece of clothing the story does not mention, with its color. If two are the same kind, give them clearly different colors.
- Choose one definite answer for everything. Never "colorful", "shimmering" or "perhaps".
- Things from the story, such as a hat that gets lost or a gift, go in the scenes and never in a description. A description is drawn on every page, so the lost hat would never look lost.
- Leave out moods, faces, poses, actions and personality. Those belong in the scenes.
- Keep each description under 35 words.
- A group that is always together, such as three cubs, is one character. Say how many there are and that they look alike.

SCENES
- One for each page, in plain English: setting, action, and each character's face. Under 45 words.
- Call each character by its exact name from your list, every time, and do not describe its looks again.
- "characters" lists only the names of those seen on that page.
- Say where it is on every page: the place, season and time of day, in the same words until the story moves. Never write "the same meadow", because the illustrator has not seen the other pages.
- Do not start with a style prefix.

Return JSON:
{"characters":{"name":"what it looks like"},"scenes":[{"characters":["name"],"scene":"where it is and what happens"}]}
"scenes" has exactly 4 entries, in page order.`;
}

/** The character sheets for one page, so nobody is drawn on a page they are not in. */
export function charactersInScene(
  { scene, names }: { scene: string; names?: string[] },
  characters: Record<string, string>
): Record<string, string> {
  const listed = names?.map((name) => name.trim().toLowerCase());
  const text = scene.toLowerCase();
  const seen = Object.entries(characters).filter(([name]) => {
    const key = name.trim().toLowerCase();
    return listed?.includes(key) || text.includes(key);
  });
  // No match when the scene should have some means the names were garbled.
  const everyone = seen.length === 0 && listed?.length !== 0;
  return Object.fromEntries(
    (everyone ? Object.entries(characters) : seen).map(([name, look]) => [
      name,
      `${name}: ${look.trim().replace(/[.;,]+$/, "")}`,
    ])
  );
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
