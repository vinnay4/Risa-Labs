import Link from "next/link";
import { PipelineBoard } from "@/components/pipeline-board";
import { PageIntro } from "@/components/ui";
import { filtersToQuery } from "@/lib/filters";
import { load } from "@/lib/load";

export const dynamic = "force-dynamic";

export default async function PipelinePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const bag = await searchParams;
  const desk = await load(bag);
  const mode = bag.view === "kanban" ? "kanban" : "table";
  const query = filtersToQuery(desk.filters);
  return (
    <div>
      <PageIntro kicker="Pipeline" title="Every opportunity, one stage" lede="Lost and withdrawn stay visible and stay out of the open pipeline. Confirmed value is shown only when the latest stage is partner confirmed. Dragging a card asks before it writes." aside={<div className="flex gap-2 text-sm"><Link href={`/pipeline${query}`} className={mode === "table" ? "font-semibold" : "text-muted"}>Table</Link><Link href={`/pipeline${query}${query ? "&" : "?"}view=kanban`} className={mode === "kanban" ? "font-semibold" : "text-muted"}>Board</Link></div>} />
      <PipelineBoard
        mode={mode}
        asOf={desk.filters.asOf}
        readOnly={desk.readOnly}
        owners={desk.world.team.map((member) => ({ id: member.id, name: member.name }))}
        deals={desk.view.opportunities.map((deal) => ({ id: deal.id, name: deal.name, brand: deal.brandName, brandId: deal.brandId, stage: deal.stage, support: deal.support, proposed: deal.proposed, confirmed: deal.confirmed, weighted: deal.weighted, owner: deal.ownerName, ownerId: deal.ownerId, campaign: deal.campaignName, days: deal.daysInStage, next: deal.nextAction, risks: deal.risks }))}
      />
    </div>
  );
}
