import { actorFrom } from "@/lib/actor";
import { getWorld, workspaceDay } from "@/lib/books";
import { EMPTY_FILTERS } from "@/lib/domain/types";
import { assemble } from "@/lib/domain/view";

export const dynamic = "force-dynamic";

const PRIVATE = { "cache-control": "private, no-store" };

export async function GET(request: Request) {
  const who = await actorFrom(request);
  if (!who.ok) return Response.json({ error: who.error }, { status: who.status, headers: PRIVATE });
  const q = new URL(request.url).searchParams.get("q")?.trim().toLowerCase() ?? "";
  if (q.length < 2) return Response.json({ brands: [], opportunities: [], campaigns: [], tasks: [] }, { headers: PRIVATE });
  const world = await getWorld();
  const day = await workspaceDay();
  const view = assemble(world, EMPTY_FILTERS(day), { lite: true });
  const has = (value: string | null | undefined) => (value ?? "").toLowerCase().includes(q);
  return Response.json({
    brands: view.brands.filter((row) => has(row.name) || has(row.id) || has(row.industry)).slice(0, 6).map((row) => ({ id: row.id, name: row.name, detail: row.industry, href: `/brands/${row.id}` })),
    opportunities: view.opportunities.filter((row) => has(row.name) || has(row.id) || has(row.brandName)).slice(0, 6).map((row) => ({ id: row.id, name: row.brandName, detail: row.stage.replaceAll("_", " "), href: `/pipeline/${row.id}` })),
    campaigns: view.campaigns.filter((row) => has(row.name) || has(row.id) || has(row.channel)).slice(0, 6).map((row) => ({ id: row.id, name: row.name, detail: row.channel, href: `/campaigns/${row.id}` })),
    tasks: world.tasks.filter((row) => has(row.title) || has(row.id)).slice(0, 6).map((row) => ({ id: row.id, name: row.title, detail: row.status.replaceAll("_", " "), href: "/tasks" })),
  }, { headers: PRIVATE });
}
