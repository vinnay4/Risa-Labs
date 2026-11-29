import { actorFrom } from "@/lib/actor";
import { DEFAULT_MODEL, isChatModel } from "@/lib/ai/models";
import { usingPostgres } from "@/lib/db";
import { getSetting, getWorld, workspaceDay } from "@/lib/books";
import { sourceTrust } from "@/lib/domain/trust";

export const dynamic = "force-dynamic";

const PRIVATE = { "cache-control": "private, no-store" };

export async function GET(request: Request) {
  const who = await actorFrom(request);
  if (!who.ok) return Response.json({ error: who.error }, { status: who.status, headers: PRIVATE });
  const world = await getWorld();
  const trust = sourceTrust(world);
  const model = await getSetting<string>("model");
  return Response.json({
    ok: trust.pass,
    database: usingPostgres() ? "postgres" : "pglite",
    workspace: await workspaceDay(),
    model: typeof model === "string" && isChatModel(model) ? model : DEFAULT_MODEL,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    sourceCheckpoints: trust.pass,
  }, { headers: PRIVATE });
}
