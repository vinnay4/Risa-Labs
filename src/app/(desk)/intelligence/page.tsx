import { Copilot } from "@/components/copilot";
import { PageIntro } from "@/components/ui";
import { DEFAULT_MODEL } from "@/lib/ai/models";
import { load } from "@/lib/load";

export const dynamic = "force-dynamic";

export default async function IntelligencePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const bag = await searchParams;
  const desk = await load(bag);
  const ask = typeof bag.ask === "string" ? bag.ask : "";
  return (
    <div>
      <PageIntro kicker="FESTRA Intelligence" title="Analyst" lede="Flash 3.5 is the default. The selected model is called first. If that call fails, the API response is shown and the workspace calculation follows from the snapshot on screen." />
      <Copilot page open model={DEFAULT_MODEL} asOf={desk.filters.asOf} ask={ask} filters={{ asOf: desk.filters.asOf, campaign: desk.filters.campaignId, industry: desk.filters.industry, owner: desk.filters.ownerId, stage: desk.filters.stage, support: desk.filters.support, from: desk.filters.from, to: desk.filters.to }} />
    </div>
  );
}
