import Link from "next/link";
import { CountBars, MoneyBars } from "@/components/charts";
import { STAGE_LABEL } from "@/lib/domain/types";
import { PipelineBoard } from "@/components/pipeline-board";
import { PageIntro, Panel } from "@/components/ui";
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
      <PageIntro kicker="Pipeline" title="Opportunity book" lede="Lost and withdrawn records remain visible and sit outside the open pipeline. Confirmed value is shown only at partner confirmed. Stage changes require confirmation before they are written." aside={<div className="flex gap-2 text-sm"><Link href={`/pipeline${query}`} className={mode === "table" ? "font-semibold" : "text-muted"}>Table</Link><Link href={`/pipeline${query}${query ? "&" : "?"}view=kanban`} className={mode === "kanban" ? "font-semibold" : "text-muted"}>Board</Link></div>} />
      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <Panel className="p-5">
          <h2 className="mb-3 text-sm font-semibold">Proposed value by stage</h2>
          <MoneyBars rows={desk.view.stages.map((row) => ({ name: STAGE_LABEL[row.stage], value: row.proposed }))} />
        </Panel>
        <Panel className="p-5">
          <h2 className="mb-3 text-sm font-semibold">Deal count by stage</h2>
          <CountBars rows={desk.view.stages.map((row) => ({ name: STAGE_LABEL[row.stage], value: row.count }))} />
        </Panel>
      </div>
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
