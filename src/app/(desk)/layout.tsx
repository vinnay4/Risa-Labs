import { Suspense } from "react";
import { Shell } from "@/components/shell";
import { getWorld, workspaceDay } from "@/lib/books";
import { sourceTrust } from "@/lib/domain/trust";

export const dynamic = "force-dynamic";

export default async function DeskLayout({ children }: { children: React.ReactNode }) {
  const world = await getWorld();
  const workspace = await workspaceDay();
  const industries = [...new Set(world.brands.map((brand) => brand.industry))].sort();
  return (
    <Suspense fallback={<div className="p-10 text-sm text-muted">Loading the books…</div>}>
    <Shell
      eventName={world.event.name}
      workspace={workspace}
      historyStart={world.event.historyStart}
      historyEnd={world.event.historyEnd}
      trustPass={sourceTrust(world).pass}
      campaigns={world.campaigns.map((row) => ({ id: row.id, name: row.name }))}
      owners={world.team.map((row) => ({ id: row.id, name: row.name }))}
      industries={industries}
    >
      {children}
    </Shell>
    </Suspense>
  );
}
