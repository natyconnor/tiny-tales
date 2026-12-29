// The fixed test set. Changing a case makes its saved outputs stale, so the
// next run pays to generate them again. Prefer adding cases to editing them.

export type StoryCase = { id: string; topic: string; maxLetters: number };

export type ImageCase = {
  id: string;
  title: string;
  characters: Record<string, string>;
  pages: { text: string; scene: string }[];
};

export const STORY_CASES: StoryCase[] = [
  {
    id: "noisy-nap",
    topic: "A cat who wants a nap but the house is too noisy",
    maxLetters: 3,
  },
  {
    // Awkward on purpose: the obvious words are too long. It must stay a dinosaur.
    id: "dinosaur-space",
    topic: "A dinosaur who flies to space in a rocket",
    maxLetters: 3,
  },
  {
    id: "frog-pond",
    topic: "A little frog who is scared to jump in the pond",
    maxLetters: 4,
  },
  {
    // From real use, where the unicorns used to turn into children.
    id: "unicorn-race",
    topic:
      "There is a unicorn flying next to a rainbow. The unicorn's friends are trying to put on a race. Then the mommy unicorn says you can't have a race",
    maxLetters: 4,
  },
  {
    // From real use, where the lion used to turn into a dog.
    id: "lion-cubs",
    topic:
      "There's a big lion that has cubs. The lion said there is a dangerous thing. So the lion took its cubs away from the dangerous forest and they went home",
    maxLetters: 4,
  },
  {
    id: "cake-surprise",
    topic: "A girl and her grandpa bake a surprise birthday cake",
    maxLetters: 5,
  },
  {
    id: "lost-mitten",
    topic: "A rabbit loses a mitten in the snow and a new friend finds it",
    maxLetters: 6,
  },
  {
    // Awkward on purpose: a feeling rather than an event.
    id: "dark-elephant",
    topic: "An elephant who is afraid of the dark learns to be brave",
    maxLetters: 8,
  },
];

// Every image model draws these same frozen scenes. Each case is a complete
// story so you can see whether characters stay the same from page to page.
export const IMAGE_CASES: ImageCase[] = [
  {
    id: "frog-and-duck",
    title: "Frog Can Hop",
    characters: {
      Frog: "Frog, a small round bright-green frog with big gold eyes, a pale yellow belly and a tiny red scarf",
      Duck: "Duck, a plump white duck with an orange bill, orange feet and a blue striped sun hat",
    },
    pages: [
      {
        text: "The frog sat on a log. The pond is big.",
        scene:
          "Frog sits alone on a mossy log at the edge of a wide pond, knees tucked up, looking nervously at the water. Tall reeds and soft morning light.",
      },
      {
        text: "A duck swam up. The duck can help.",
        scene:
          "Duck paddles up to the log and smiles kindly at Frog, holding out one wing. Frog leans forward, curious. Lily pads float around them.",
      },
      {
        text: "Hop, frog, hop! The frog went up.",
        scene:
          "Frog leaps high above the pond with arms and legs stretched wide and scarf flying, while Duck cheers from the water below with both wings raised.",
      },
      {
        text: "Plop! The frog and the duck swim.",
        scene:
          "Frog and Duck splash and laugh side by side in the pond, water drops in the air, warm golden sunset behind the reeds.",
      },
    ],
  },
  {
    id: "mia-and-the-kitten",
    title: "The Lost Kitten",
    characters: {
      Mia: "Mia, a six-year-old girl with brown skin, curly black hair in two puffs, a yellow raincoat and red rain boots",
      Kitten:
        "Kitten, a tiny gray striped kitten with one white front paw and green eyes",
    },
    pages: [
      {
        text: "Mia heard a tiny sound in the garden.",
        scene:
          "Mia stands in a rainy garden, one hand cupped behind her ear, listening. Wet flowers, puddles and a wooden fence around her.",
      },
      {
        text: "A wet kitten hid under the bench.",
        scene:
          "Mia kneels on the grass and peeks under a wooden garden bench, where Kitten crouches, wet and shy. Rain drips from the bench.",
      },
      {
        text: "Mia held out a warm towel.",
        scene:
          "Mia sits on the porch steps gently wrapping Kitten in a fluffy blue towel with both hands. Kitten looks up at her face.",
      },
      {
        text: "The kitten slept by the window all night.",
        scene:
          "Inside a cozy bedroom at night, Kitten sleeps curled on a cushion by the window while Mia, now without her raincoat and in star pajamas, smiles from her bed. Moonlight and a small lamp.",
      },
    ],
  },
];
