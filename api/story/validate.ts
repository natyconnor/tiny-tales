// Letters only: apostrophes join a word, everything else splits it.
const WORD = /\p{L}+(?:['’]\p{L}+)*/gu;

export function letterCount(word: string): number {
  return word.replace(/[^\p{L}]/gu, "").length;
}

/** Each distinct word with more letters than the reader asked for. */
export function findLongWords(text: string, maxLetters: number): string[] {
  const words = (text.match(WORD) ?? []).map((word) =>
    word.toLowerCase().replace(/’/g, "'")
  );
  return [...new Set(words)].filter((word) => letterCount(word) > maxLetters);
}
