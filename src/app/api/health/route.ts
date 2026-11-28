import { actorFrom } from "@/lib/actor";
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
    model: typeof model === "string" ? model : process.env.GEMINI_API_KEY ? "gemini-3.8-flash" : "deterministic",
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    sourceCheckpoints: trust.pass,
  }, { headers: PRIVATE });
}
