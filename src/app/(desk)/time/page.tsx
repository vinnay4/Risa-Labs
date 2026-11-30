import Link from "next/link";
import { GroupBars } from "@/components/charts";
import { PageIntro, Panel, PanelHead } from "@/components/ui";
import { diffSnapshots } from "@/lib/domain/diff";
import { assemble } from "@/lib/domain/view";
import { filtersToQuery } from "@/lib/filters";
import { inr, titleCase } from "@/lib/format";
import { load } from "@/lib/load";

export const dynamic = "force-dynamic";

const MARKS = ["2025-01-15", "2025-02-15", "2025-02-28", "2025-03-15", "2025-03-31", "2025-04-11", "2025-04-20"];

export default async function TimePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const bag = await searchParams;
  const desk = await load(bag);
  const compare = typeof bag.compare === "string" && /^\d{4}-\d{2}-\d{2}$/.test(bag.compare) ? bag.compare : "2025-03-15";
  const diff = diffSnapshots(desk.world, compare, desk.filters.asOf, desk.filters);
  const prior = assemble(desk.world, { ...desk.filters, asOf: compare }, { lite: true });
  const base = filtersToQuery({ ...desk.filters, asOf: "" });
  return (
    <div>
      <PageIntro kicker="Time machine" title="Historical reconstruction" lede="Each date is the end of that calendar day in Asia/Kolkata. Later versions are not consulted. A change on a later date does not rewrite an earlier snapshot." />
      <div className="mb-4 flex flex-wrap gap-2 text-[12px]">
        {MARKS.map((day) => <Link key={day} href={`/time?asOf=${day}&compare=${compare}`} className={desk.filters.asOf === day ? "rounded-full bg-navy px-3 py-1 text-white" : "rounded-full border border-line px-3 py-1"}>{day}</Link>)}
      </div>
      <p className="mb-4 text-sm text-muted">Compare {compare} with {desk.filters.asOf}. {MARKS.filter((day) => day !== desk.filters.asOf).map((day) => <Link key={day} href={`/time${base}${base ? "&" : "?"}asOf=${desk.filters.asOf}&compare=${day}`} className="mr-3 underline">{day}</Link>)}</p>
      <Panel className="mb-4 p-5">
        <h2 className="mb-3 text-sm font-semibold">Position at both dates</h2>
        <GroupBars
          rows={[
            { name: "Collected", earlier: prior.totals.collected, later: desk.view.totals.collected },
            { name: "Confirmed cash", earlier: prior.totals.contractedCash, later: desk.view.totals.contractedCash },
            { name: "Invoiced", earlier: prior.totals.invoiced, later: desk.view.totals.invoiced },
            { name: "Outstanding", earlier: prior.totals.outstanding, later: desk.view.totals.outstanding },
          ]}
          keys={[{ key: "earlier", label: compare, color: "#3B6EA5" }, { key: "later", label: desk.filters.asOf, color: "#172033" }]}
        />
      </Panel>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel>
          <PanelHead title={`${diff.stages.length} stage or value changes`} kicker={`${diff.opened.length} opened · ${diff.gone.length} not yet in the later book`} />
          <ul className="max-h-96 divide-y divide-line overflow-y-auto">
            {diff.stages.slice(0, 40).map((row) => <li key={row.id} className="px-5 py-2.5 text-sm">{row.name}<p className="text-[12px] text-muted">{titleCase(row.from)} → {titleCase(row.to)} · {inr(row.fromProposed)} → {inr(row.toProposed)}</p></li>)}
          </ul>
        </Panel>
        <Panel>
          <PanelHead title={`${diff.qualifications.length} qualification changes`} kicker="Latest status, not a sum of events" />
          <ul className="max-h-96 divide-y divide-line overflow-y-auto">
            {diff.qualifications.slice(0, 40).map((row) => <li key={row.id} className="px-5 py-2.5 text-sm">{row.name}<p className="text-[12px] text-muted">{row.from} → {row.to}</p></li>)}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
