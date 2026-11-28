import { Copilot } from "@/components/copilot";
import { PageIntro } from "@/components/ui";
import { load } from "@/lib/load";

export const dynamic = "force-dynamic";

export default async function IntelligencePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const bag = await searchParams;
  const desk = await load(bag);
  const ask = typeof bag.ask === "string" ? bag.ask : "";
  return (
    <div>
      <PageIntro kicker="FESTRA Intelligence" title="Ask the book, then approve the change" lede="A live model is used only when a key is configured and the call succeeds. Otherwise the workspace analyst answers, and it says so. Nothing is written until you approve a card." />
      <Copilot page open asOf={desk.filters.asOf} ask={ask} filters={{ asOf: desk.filters.asOf, campaign: desk.filters.campaignId, industry: desk.filters.industry, owner: desk.filters.ownerId, stage: desk.filters.stage, support: desk.filters.support, from: desk.filters.from, to: desk.filters.to }} />
    </div>
  );
}
