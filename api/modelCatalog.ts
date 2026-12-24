export type CuratedModelOption = {
  id: string;
  name: string;
  description: string;
};

export type CuratedModelCatalog = {
  textModels: CuratedModelOption[];
  imageModels: CuratedModelOption[];
};

/** Curated defaults tuned for kids' stories + free-tier cost. */
export const DEFAULT_TEXT_MODELS: CuratedModelOption[] = [
  {
    id: "google/gemini-2.5-flash-lite",
    name: "Gemini 2.5 Flash Lite",
    description: "Fastest and cheapest",
  },
  {
    id: "alibaba/qwen4-35b-a3b",
    name: "Qwen 4 35B",
    description: "Takes longer, sticks to the word list",
  },
];

export const IDEA_TEXT_MODEL_ID = DEFAULT_TEXT_MODELS[0].id;

export const DEFAULT_IMAGE_MODELS: CuratedModelOption[] = [
  {
    id: "bfl/flux-kontext-pro",
    name: "FLUX Kontext Pro",
    description: "Best-looking pictures",
  },
  {
    id: "recraft/recraft-v4.1-flash-v2",
    name: "Recraft V4.1 Flash v2",
    description: "Fastest and cheapest",
  },
];

export async function getCuratedModelCatalog(): Promise<CuratedModelCatalog> {
  return {
    textModels: DEFAULT_TEXT_MODELS,
    imageModels: DEFAULT_IMAGE_MODELS,
  };
}

export function resolveTextModelId(requested: string | undefined): string {
  const allowed = DEFAULT_TEXT_MODELS.map((m) => m.id);
  if (requested && allowed.includes(requested)) return requested;
  return DEFAULT_TEXT_MODELS[0].id;
}

export function resolveImageModelId(requested: string | undefined): string {
  const allowed = DEFAULT_IMAGE_MODELS.map((m) => m.id);
  if (requested && allowed.includes(requested)) return requested;
  return DEFAULT_IMAGE_MODELS[0].id;
}
