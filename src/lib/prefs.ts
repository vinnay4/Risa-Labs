import { DEFAULT_MODEL, isChatModel } from "./ai/models";
import { sql } from "./db";

export async function viewerModel(owner: string): Promise<string> {
  const rows = await sql<{ model: string | null }>(`select model from viewer_prefs where owner_sub = $1`, [owner]);
  const model = rows[0]?.model;
  return typeof model === "string" && isChatModel(model) ? model : DEFAULT_MODEL;
}

export async function saveViewerModel(owner: string, model: string): Promise<void> {
  await sql(
    `insert into viewer_prefs (owner_sub, model) values ($1, $2)
     on conflict (owner_sub) do update set model = excluded.model, updated_at = now()`,
    [owner, model],
  );
}
