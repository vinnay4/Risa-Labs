import type { Filters, World } from "../domain/types";
import { GEMINI_MODELS, type GeminiModelId } from "./models";
import type { ProposalDraft } from "./tools";

export type GeminiModel = GeminiModelId;

export function isGeminiModel(value: string): value is GeminiModel {
  return (GEMINI_MODELS as readonly string[]).includes(value);
}

export interface GeminiTurn {
  text: string;
  proposals: ProposalDraft[];
  tools: string[];
}

/** This copy never calls a live model. The original desk does that. */
export async function geminiTurn(input: {
  model: string;
  question: string;
  history: { role: string; content: string }[];
  world: World;
  filters: Filters;
}): Promise<GeminiTurn> {
  void input;
  throw new Error("This shared copy answers from the books.");
}

export async function probeGemini(model: string): Promise<{ ok: boolean; detail: string }> {
  void model;
  return { ok: false, detail: "This shared copy answers from the books." };
}
