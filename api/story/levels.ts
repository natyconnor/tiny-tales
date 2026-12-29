export type ReadingLevelId = 3 | 4 | 5 | 6 | 7 | 8;

export type ReadingLevel = {
  maxLetters: ReadingLevelId;
  name: string;
  summary: string;
  sentenceLength: string;
  sentenceCount: string;
  /** Sentences that show the tone. The letter limit applies to these too. */
  examples: string[];
  /**
   * Words to get the model started where few words fit. Suggestions, not a
   * limit, and no animals or people, so they cannot steer who a story is about.
   */
  starterWords?: string[];
};

const LEVELS: Record<ReadingLevelId, Omit<ReadingLevel, "maxLetters" | "name">> = {
  3: {
    summary: "Beginner. One simple action or thing to notice per sentence.",
    sentenceLength: "3-5 words per sentence",
    sentenceCount: "1-2 short sentences per page",
    examples: ["A cat ran.", "The dog is big.", "It was fun!", "I see it now."],
    starterWords: (
      "a the and but so to in on up at by of off out for he she it we they his her " +
      "is was are has had did can got ran sat hid hit dug fed led let saw see say ask " +
      "sit run hop hug nap get go put pat tap tug dip rub fix try cry fly eat win pop " +
      "big red hot wet sad mad bad shy fun new old odd dim far low all one two ten " +
      "not now yes no oh wow yum bam zip hum sun sky sea fog mud bed box bag cup hat " +
      "rug mat hut den jet van bus car map net pot pan jam bun egg pie toy day way end"
    ).split(" ").filter((word) => word.length <= 3),
  },
  4: {
    summary: "Early reader. Short, complete sentences that tell a simple story.",
    sentenceLength: "3-6 words per sentence",
    sentenceCount: "1-2 short sentences per page",
    examples: [
      "They play in the rain.",
      "He ran up the hill.",
      "Can you help me?",
      "It was a warm day.",
    ],
  },
  5: {
    summary: "Developing reader. More describing words and a clear story arc.",
    sentenceLength: "4-7 words per sentence",
    sentenceCount: "1-2 sentences per page",
    examples: [
      "The happy bunny found a shiny shell.",
      "She ran fast and won the race.",
      "The small bird sang a sweet song.",
    ],
  },
  6: {
    summary: "Confident reader. Fuller sentences, feelings and some dialogue.",
    sentenceLength: "5-9 words per sentence",
    sentenceCount: "2 sentences per page",
    examples: [
      "The gentle rabbit ran across the garden.",
      "She smiled and waved to her friend.",
      "The purple flower danced in the breeze.",
    ],
  },
  7: {
    summary: "Advanced early reader. Varied sentences, dialogue and feelings.",
    sentenceLength: "6-10 words per sentence",
    sentenceCount: "2-3 sentences per page",
    examples: [
      "The curious kitten peeked out of the window.",
      "She whispered a secret and started her journey.",
    ],
  },
  8: {
    summary: "Fluent early reader. A full story with rich but kid-friendly words.",
    sentenceLength: "6-12 words per sentence",
    sentenceCount: "2-3 sentences per page",
    examples: [
      "The friendly elephant splashed in the sunshine.",
      "They followed the map to discover a surprise.",
    ],
  },
};

export function getReadingLevel(maxLetters: number): ReadingLevel {
  const id = Math.min(8, Math.max(3, Math.round(maxLetters))) as ReadingLevelId;
  return { maxLetters: id, name: `${id}-letter early reader`, ...LEVELS[id] };
}
