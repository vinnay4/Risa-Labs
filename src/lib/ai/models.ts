export const GEMINI_MODELS = ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-4-hydrogen"] as const;

export type GeminiModelId = (typeof GEMINI_MODELS)[number];

export const CHAT_MODELS = [
  { id: "gemini-3.8-flash", label: "Flash 3.8" },
  { id: "gemini-3.6-flash", label: "Flash 3.6" },
  { id: "gemini-3.5-flash-lite", label: "Flash 3.5" },
  { id: "gemini-4-hydrogen", label: "Hydrogen 4" },
  { id: "deterministic", label: "Workspace calculation" },
] as const;

export type ChatModelId = (typeof CHAT_MODELS)[number]["id"];

export const DEFAULT_MODEL: ChatModelId = "gemini-3.5-flash-lite";

export function isChatModel(value: string): value is ChatModelId {
  return CHAT_MODELS.some((model) => model.id === value);
}

export function modelLabel(id: string): string {
  return CHAT_MODELS.find((model) => model.id === id)?.label ?? id;
}
