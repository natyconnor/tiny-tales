import { SETTINGS_STORAGE_KEY } from "../constants/story";

export type UserSettings = {
  maxLetters: number;
  model: string;
  imageModel: string;
  allCaps: boolean;
};

export const DEFAULT_SETTINGS: UserSettings = {
  maxLetters: 5,
  model: "google/gemini-2.5-flash-lite",
  imageModel: "bfl/flux-kontext-pro",
  allCaps: false,
};

const LEGACY_TEXT_MODEL_MAP: Record<string, string> = {
  "gemini-fast": "google/gemini-2.5-flash-lite",
  openai: "google/gemini-2.5-flash-lite",
  "openai-large": "alibaba/qwen4-35b-a3b",
  "openai/gpt-5.4-mini": "google/gemini-2.5-flash-lite",
  "openai/gpt-5.4": "alibaba/qwen4-35b-a3b",
  "openai/gpt-5.6-luna": "google/gemini-2.5-flash-lite",
  "google/gemini-3.1-flash-lite": "alibaba/qwen4-35b-a3b",
  "alibaba/qwen3.7-flash": "alibaba/qwen4-35b-a3b",
  "xiaomi/mimo-v2.6-flash": "google/gemini-2.5-flash-lite",
};

const LEGACY_IMAGE_MODEL_MAP: Record<string, string> = {
  "grok-imagine": "bfl/flux-kontext-pro",
  klein: "bfl/flux-kontext-pro",
  "qwen-image": "bfl/flux-kontext-pro",
  gptimage: "bfl/flux-kontext-pro",
  "gptimage-large": "bfl/flux-kontext-pro",
  "google/gemini-2.5-flash-image": "bfl/flux-kontext-pro",
  "bfl/flux-2-klein-4b": "bfl/flux-kontext-pro",
  "bfl/flux-2-flex": "bfl/flux-kontext-pro",
  "bytedance/seedream-5.0-lite": "bfl/flux-kontext-pro",
};

export function loadSettings(): UserSettings {
  try {
    const stored = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored) as Partial<UserSettings>;
      const model =
        (parsed.model && LEGACY_TEXT_MODEL_MAP[parsed.model]) ||
        parsed.model ||
        DEFAULT_SETTINGS.model;
      const imageModel =
        (parsed.imageModel && LEGACY_IMAGE_MODEL_MAP[parsed.imageModel]) ||
        parsed.imageModel ||
        DEFAULT_SETTINGS.imageModel;
      return { ...DEFAULT_SETTINGS, ...parsed, model, imageModel };
    }
  } catch {
    console.error("Failed to load settings from localStorage");
  }

  return DEFAULT_SETTINGS;
}
