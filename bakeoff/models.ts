import {
  DEFAULT_IMAGE_MODELS,
  DEFAULT_TEXT_MODELS,
} from "../api/modelCatalog.js";

export type BakeoffModel = { id: string; name: string; inApp: boolean };

// Models to try out. The app's own models are always included, so a candidate
// is compared with what users get today. Free-tier list:
// https://vercel.com/ai-gateway/models?freeTier=true
const TEXT_CANDIDATES = [
  { id: "mistral/mistral-5-nano", name: "Mistral 5 Nano" },
  { id: "alibaba/qwen4-35b-a3b", name: "Qwen 4 35B" },
  { id: "tencent/hy4-flash", name: "Hy4 Flash" },
];

const IMAGE_CANDIDATES = [
  { id: "recraft/recraft-v4.1-flash-v2", name: "Recraft V4.1 Flash v2" },
];

function withAppModels(
  appModels: { id: string; name: string }[],
  candidates: { id: string; name: string }[]
): BakeoffModel[] {
  const appIds = new Set(appModels.map((model) => model.id));
  return [
    ...appModels.map(({ id, name }) => ({ id, name, inApp: true })),
    ...candidates
      .filter((model) => !appIds.has(model.id))
      .map(({ id, name }) => ({ id, name, inApp: false })),
  ];
}

export const TEXT_MODELS = withAppModels(DEFAULT_TEXT_MODELS, TEXT_CANDIDATES);
export const IMAGE_MODELS = withAppModels(
  DEFAULT_IMAGE_MODELS,
  IMAGE_CANDIDATES
);
