import { Copilot } from "@/components/copilot";
import { PageIntro } from "@/components/ui";
import { currentActor } from "@/lib/actor";
import { DEFAULT_MODEL } from "@/lib/ai/models";
import { load } from "@/lib/load";
import { viewerModel } from "@/lib/prefs";

export const dynamic = "force-dynamic";

export default async function IntelligencePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const bag = await searchParams;
  const desk = await load(bag);
  const ask = typeof bag.ask === "string" ? bag.ask : "";
  const who = await currentActor();
  const model = who.ok ? await viewerModel(who.actor.sub) : DEFAULT_MODEL;
  return (
    <div>
      <PageIntro kicker="FESTRA Intelligence" title="Analyst" lede="The selected model is called first. If that call fails, the API response is shown and the workspace calculation follows from the snapshot on screen." />
      <Copilot page open model={model} asOf={desk.filters.asOf} ask={ask} filters={{ asOf: desk.filters.asOf, campaign: desk.filters.campaignId, industry: desk.filters.industry, owner: desk.filters.ownerId, stage: desk.filters.stage, support: desk.filters.support, from: desk.filters.from, to: desk.filters.to }} />
    </div>
  );
}
