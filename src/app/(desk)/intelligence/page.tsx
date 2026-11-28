import { Copilot } from "@/components/copilot";
import { DEFAULT_MODEL, isChatModel } from "@/lib/ai/models";
import { getSetting } from "@/lib/books";
import { load } from "@/lib/load";

export const dynamic = "force-dynamic";

export default async function IntelligencePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const bag = await searchParams;
  const desk = await load(bag);
  const ask = typeof bag.ask === "string" ? bag.ask : "";
  const stored = await getSetting<string>("model");
  const model = typeof stored === "string" && isChatModel(stored) ? stored : DEFAULT_MODEL;
  return (
    <Copilot page open model={model} asOf={desk.filters.asOf} ask={ask} filters={{ asOf: desk.filters.asOf, campaign: desk.filters.campaignId, industry: desk.filters.industry, owner: desk.filters.ownerId, stage: desk.filters.stage, support: desk.filters.support, from: desk.filters.from, to: desk.filters.to }} />
  );
}
