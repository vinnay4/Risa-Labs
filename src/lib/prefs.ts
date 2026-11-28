import { isChatModel } from "./ai/models";
import { sql } from "./db";

export async function viewerPrefs(owner: string): Promise<{ model: string; geminiConsent: boolean }> {
  const rows = await sql<{ model: string | null; gemini_consent: boolean }>(
    `select model, gemini_consent from viewer_prefs where owner_sub = $1`,
    [owner],
  );
  const model = rows[0]?.model;
  const fallback = process.env.GEMINI_API_KEY?.trim() ? "gemini-3.8-flash" : "deterministic";
  return {
    model: typeof model === "string" && isChatModel(model) ? model : fallback,
    geminiConsent: rows[0]?.gemini_consent === true,
  };
}

export async function saveViewerModel(owner: string, model: string): Promise<void> {
  await sql(
    `insert into viewer_prefs (owner_sub, model) values ($1, $2)
     on conflict (owner_sub) do update set model = excluded.model, updated_at = now()`,
    [owner, model],
  );
}

export async function saveGeminiConsent(owner: string, consent: boolean): Promise<void> {
  await sql(
    `insert into viewer_prefs (owner_sub, gemini_consent) values ($1, $2)
     on conflict (owner_sub) do update set gemini_consent = excluded.gemini_consent, updated_at = now()`,
    [owner, consent],
  );
}
