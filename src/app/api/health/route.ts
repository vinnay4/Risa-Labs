import { usingPostgres } from "@/lib/db";
import { getSetting, workspaceDay } from "@/lib/books";
import { getWorld } from "@/lib/books";
import { sourceTrust } from "@/lib/domain/trust";

export const dynamic = "force-dynamic";

export async function GET() {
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
  });
}
