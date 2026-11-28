import { Copilot } from "@/components/copilot";
import { currentActor } from "@/lib/actor";
import { load } from "@/lib/load";
import { viewerPrefs } from "@/lib/prefs";

export const dynamic = "force-dynamic";

export default async function IntelligencePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const bag = await searchParams;
  const desk = await load(bag);
  const ask = typeof bag.ask === "string" ? bag.ask : "";
  const who = await currentActor();
  const prefs = who.ok ? await viewerPrefs(who.actor.sub) : { model: "deterministic", geminiConsent: false };
  return (
    <Copilot page open model={prefs.model} geminiConsent={prefs.geminiConsent} asOf={desk.filters.asOf} ask={ask} filters={{ asOf: desk.filters.asOf, campaign: desk.filters.campaignId, industry: desk.filters.industry, owner: desk.filters.ownerId, stage: desk.filters.stage, support: desk.filters.support, from: desk.filters.from, to: desk.filters.to }} />
  );
}
