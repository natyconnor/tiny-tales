export const STORAGE_KEY = "tiny-tales-stories";
export const SETTINGS_STORAGE_KEY = "tiny-tales-settings";
export const MAX_STORED_STORIES = 50;

export type ModelOption = {
  id: string;
  name: string;
  description: string;
};

// Dynamic models are loaded from /api/models at runtime.
// These are safe fallbacks if the API is unavailable.
export const DEFAULT_AVAILABLE_MODELS: ModelOption[] = [
  {
    id: "google/gemini-2.5-flash-lite",
    name: "Gemini 2.5 Flash Lite",
    description: "Fastest and cheapest",
  },
  {
    id: "alibaba/qwen3.7-flash",
    name: "Qwen 3.7 Flash",
    description: "Stronger writing, still cheap",
  },
  {
    id: "xiaomi/mimo-v2.6-flash",
    name: "MiMo 2.6 Flash",
    description: "Newest free-tier flash model",
  },
];

export const DEFAULT_IMAGE_MODELS: ModelOption[] = [
  {
    id: "bytedance/seedream-5.0-lite",
    name: "Seedream 5.0 Lite",
    description: "Stronger illustration quality",
  },
  {
    id: "bfl/flux-kontext-pro",
    name: "FLUX Kontext Pro",
    description: "Stronger prompt following",
  },
];

export const LETTER_LABELS = [
  "",
  "",
  "",
  "CAT",
  "BIRD",
  "HORSE",
  "RABBIT",
  "DOLPHIN",
  "ELEPHANT",
];

export const PROMPT_PLACEHOLDER =
  "A shy cat named Sam hides from the wind, then helps a lost pup find home...";

export const IDEA_HINT =
  "Simple character, rich plot — that's what works at this reading level.";

/**
 * Fallback prompt ideas organized by reading level.
 * Subjects and names stay stage-friendly (cat, frog, Kim) so the story
 * can be written with simple words. The plot and imagery can use any
 * language — "hides under the bed when the wind howls" is fine even at 3 letters.
 */
export const PROMPT_IDEAS: Record<number, { emoji: string; ideas: string[] }> =
  {
    3: {
      emoji: "🐣",
      ideas: [
        "A shy cat named Sam hides under the bed when the wind howls. He spots a lost pup in the mud and has to creep outside to help him get home.",
        "A sad bug sits on a red rug until a kind hen offers a ride to a sun-warmed hut, and they share a nap.",
        "A pig knocks over a jam pot and feels awful, then finds the cub who dropped it and helps mop up the mess.",
        "A pup will not share his toy box. When a little fox looks left out, the pup slides the box over and they play.",
        "A hen wants to hop onto a van to see the sun, gets scared on the first try, then flaps up with a friend.",
        "A cub snaps at a bug and then feels bad. He finds the bug by the hut and says sorry with a hug.",
      ],
    },
    4: {
      emoji: "🐥",
      ideas: [
        "A frog is scared to jump into the pond. A duck waits on the bank and they try a tiny hop together.",
        "A duck finds a lost baby bird by the nest and walks it home along the hill, even when the wind picks up.",
        "A pup hides extra food under a sock until a hungry frog shows up, and sharing turns into a picnic on the sand.",
        "A duck and a frog bump into each other at the pond, argue over a lily, then become friends after a splash.",
        "A bug gets lost on a camp trail and Kim sets it back on a leaf toward the nest.",
        "A fox and a pup get stuck in the mud by the hill. They tug together and tumble free, laughing.",
      ],
    },
    5: {
      emoji: "🐰",
      ideas: [
        "A bunny freezes at the edge of a dance in the grass, then takes one tiny hop when a puppy smiles.",
        "A puppy stands between a mean cat and a smaller moth, then they all share the sunny path.",
        "A whale finds trash in a wave and carries it to a ship so the sea can shine again.",
        "A fox hides a cake crumb, then tells Kim the truth so they can bake a new one together.",
        "A moth is afraid of the dark shed until a small lamp and a friend make it feel safe.",
        "Kim knocks a cake onto the path, almost hides the mess, then asks for help to bake again.",
      ],
    },
    6: {
      emoji: "🦊",
      ideas: [
        "A kitten starts a tiny garden after seeing hungry friends by the barn, then shares the first greens at a picnic.",
        "A rabbit is afraid of the rain and hides in the barn, then dashes out to help a soaked bird find the garden.",
        "A lonely bird watches a picnic from a tree, then lands to help when the boat of snacks tips over.",
        "A picnic in the park goes wrong when rain hits, so the kitten and rabbit move the feast into the barn.",
        "A boat gets lost on the river in a breeze. A bird follows the yellow coat and guides it back to the farm.",
        "A farm kitten knocks over a flower pot, admits it, and the girl helps replant before sunset.",
      ],
    },
    7: {
      emoji: "🦉",
      ideas: [
        "A curious kitten hears a sound outside the window and is scared, until a mouse friend shows it is only the wind.",
        "A whisper in the garden turns out to be a shy mouse asking for help after a storm soaks the picnic.",
        "A rainbow after a loud storm cheers a boy who lost his toy mouse, and a kitten helps him look by the house.",
        "A boy loses his toy mouse in town and is too shy to ask, then a kind girl helps him look near the puddles.",
        "A picnic spoiled by rain becomes an indoor adventure when a mouse and a kitten turn the house into a fort.",
        "A shy mouse wants to speak up at the picnic. After a friend sits beside him, he points out the rainbow.",
      ],
    },
    8: {
      emoji: "🦋",
      ideas: [
        "An elephant feels too big at a birthday picnic until a tiny firefly sits on his ear and they find treasure by the river.",
        "A bird is afraid of the dark forest until a firefly lights the path home and they laugh at the shadows.",
        "Friends find a treasure by the river and almost argue, then pack a picnic so everyone can share the surprise.",
        "A birthday picnic almost fails when the sunshine fades, but an elephant and a bird turn the house into the best party.",
        "A firefly thinks its light is too small to matter, then guides a lost mouse through the garden after dark.",
        "An elephant and a bird show that size does not matter when they lift a fallen picnic together in the sunshine.",
      ],
    },
  };

export function getFallbackPromptIdea(
  maxLetters: number,
  recent: string[] = []
): string {
  const ideas = PROMPT_IDEAS[maxLetters]?.ideas ?? PROMPT_IDEAS[5]?.ideas ?? [];
  const unused = ideas.filter((idea) => !recent.includes(idea));
  const pool = unused.length > 0 ? unused : ideas;
  return pool[Math.floor(Math.random() * pool.length)] ?? ideas[0] ?? "";
}
