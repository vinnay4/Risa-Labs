import { Suspense } from "react";
import { Shell } from "@/components/shell";
import { currentActor } from "@/lib/actor";
import { getWorld, workspaceDay } from "@/lib/books";
import { sourceTrust } from "@/lib/domain/trust";
import { publishedHost } from "@/lib/host";
import { searchCatalog } from "@/lib/search-index";

export const dynamic = "force-dynamic";

export default async function DeskLayout({ children }: { children: React.ReactNode }) {
  const who = await currentActor();
  const notice = publishedHost()
    ? "You can read this desk without signing in. This published copy does not save changes or call a live model."
    : !who.ok
      ? "You can read this desk without signing in. Changes and a live model need a Cursor sign-in."
      : who.actor.stage === "preview"
        ? "This preview can read the book. Changes are saved only on the published desk."
        : null;
  let world: Awaited<ReturnType<typeof getWorld>>;
  try {
    world = await getWorld();
  } catch (error) {
    const message = error instanceof Error ? error.message : "The books did not open.";
    const safe = message.replace(/postgres(?:ql)?:\/\/\S+/gi, "[database]").slice(0, 360);
    return (
      <main className="mx-auto max-w-xl px-6 py-16">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">FESTRA</p>
        <h1 className="mt-2 text-2xl font-semibold">The books did not open</h1>
        <p className="mt-3 text-sm leading-6 text-muted">{safe}</p>
      </main>
    );
  }
  const workspace = await workspaceDay();
  const industries = [...new Set(world.brands.map((brand) => brand.industry))].sort();
  return (
    <Suspense fallback={<div className="p-10 text-sm text-muted">Loading the books...</div>}>
    <Shell
      eventName={world.event.name}
      workspace={workspace}
      historyStart={world.event.historyStart}
      historyEnd={world.event.historyEnd}
      trustPass={sourceTrust(world).pass}
      campaigns={world.campaigns.map((row) => ({ id: row.id, name: row.name }))}
      owners={world.team.map((row) => ({ id: row.id, name: row.name }))}
      industries={industries}
      catalog={searchCatalog(world, workspace)}
      notice={notice}
    >
      {children}
    </Shell>
    </Suspense>
  );
}
