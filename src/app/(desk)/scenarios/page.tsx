import Link from "next/link";
import { MoneyBars } from "@/components/charts";
import { PageIntro, Panel, PanelHead } from "@/components/ui";
import { observedChannels, paramsFrom, runScenario, sensitivity, statusQuoAllocation, THESIS_ALLOCATION } from "@/lib/domain/scenario";
import { EMPTY_FILTERS } from "@/lib/domain/types";
import { assemble } from "@/lib/domain/view";
import { filtersToQuery } from "@/lib/filters";
import { inr, num } from "@/lib/format";
import { load } from "@/lib/load";

export const dynamic = "force-dynamic";

const PRESETS = [
  { id: "base", label: "Base" },
  { id: "conservative", label: "Conservative" },
  { id: "thesis", label: "Thesis" },
  { id: "stretch", label: "Stretch" },
];

export default async function ScenariosPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const bag = await searchParams;
  const desk = await load(bag);
  const view = assemble(desk.world, EMPTY_FILTERS(desk.filters.asOf));
  const preset = PRESETS.some((item) => item.id === bag.preset) ? String(bag.preset) : "base";
  const requested = Number(Array.isArray(bag.weeks) ? bag.weeks[0] : bag.weeks);
  const weeks = Number.isFinite(requested) ? Math.max(0, Math.min(16, requested)) : 4;
  const channels = observedChannels(view);
  let allocation = statusQuoAllocation(view, channels);
  let budget = view.campaigns.reduce((sum, row) => sum + row.budget, 0);
  if (preset === "conservative") budget = Math.round(budget * 0.7);
  if (preset === "thesis" || preset === "stretch") allocation = { ...THESIS_ALLOCATION };
  if (preset === "stretch") budget = Math.round(budget * 1.2);
  const params = paramsFrom(view, channels, allocation, weeks, { budgetInr: budget });
  const result = runScenario(view, channels, params, view.cashTarget);
  const stopped = runScenario(view, channels, { ...params, weeks: 0 }, view.cashTarget);
  const swings = sensitivity(view, channels, params, view.cashTarget);
  const query = filtersToQuery(desk.filters);
  return (
    <div>
      <PageIntro kicker="Scenarios" title="Forward model" lede="Open deals are counted once in the operating book. Incremental brands come from budget, observed rates and capacity. This page uses the selected date and ignores other filters, so a campaign filter cannot shrink the plan." />
      {view.asOf >= "2025-04-12" && <p className="mb-4 text-sm text-amber">The gate on 12 April has opened on this snapshot. A {weeks}-week plan is a forward model. It is not cash that can still arrive before the gate.</p>}
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        {PRESETS.map((item) => <Link key={item.id} href={`/scenarios${query}${query ? "&" : "?"}preset=${item.id}&weeks=${weeks}`} className={preset === item.id ? "rounded-full bg-navy px-3 py-1 text-white" : "rounded-full border border-line px-3 py-1"}>{item.label}</Link>)}
        {[0, 2, 4, 8].map((item) => <Link key={item} href={`/scenarios${query}${query ? "&" : "?"}preset=${preset}&weeks=${item}`} className={weeks === item ? "rounded-full bg-ink px-3 py-1 text-white" : "rounded-full border border-line px-3 py-1"}>{item} weeks</Link>)}
      </div>
      <div className="grid gap-3 md:grid-cols-4">
        <Figure label="Book, unchanged" value={inr(result.existingProjected)} note={`With zero weeks the incremental is ${inr(stopped.incrementalCollected)}. The book does not get counted again.`} />
        <Figure label="Incremental collected" value={inr(result.incrementalCollected)} note="New volume × observed win × collection assumption." />
        <Figure label="Total projected" value={inr(result.totalProjected)} note={`Gap to the ${inr(view.cashTarget)} planning target: ${inr(result.gapToTarget)}.`} />
        <Figure label="Budget in the plan" value={inr(budget)} note={preset === "base" ? "Status-quo allocation of the simulated budgets." : preset === "conservative" ? "Same mix, 30% less budget." : "Thesis mix. Email and LinkedIn are set to zero."} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel className="p-5">
          <h2 className="mb-3 text-sm font-semibold">Modelled collection by channel</h2>
          <MoneyBars rows={result.channels.map((row) => ({ name: row.name, value: row.collected }))} />
        </Panel>
        <Panel className="p-5">
          <h2 className="mb-3 text-sm font-semibold">Sensitivity of the total</h2>
          <MoneyBars rows={swings.slice(0, 6).map((row) => ({ name: row.lever, value: row.swing }))} />
        </Panel>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Panel className="lg:col-span-3">
          <PanelHead title="By channel" kicker="Rates are associations" />
          <table className="w-full text-left text-sm">
            <thead className="text-[11px] uppercase tracking-[0.12em] text-muted"><tr><th className="px-5 py-2">Channel</th><th className="px-3 py-2">Brands</th><th className="px-3 py-2">Wins</th><th className="px-3 py-2">Collected</th></tr></thead>
            <tbody>
              {result.channels.map((row) => (
                <tr key={row.id} className="border-t border-line">
                  <td className="px-5 py-2.5">{row.name}{!row.observed && <p className="text-[11px] text-amber">Assumed rates. No history.</p>}</td>
                  <td className="num px-3 py-2.5">{num(row.brands)}</td>
                  <td className="num px-3 py-2.5">{num(row.wins)}</td>
                  <td className="num px-3 py-2.5">{inr(row.collected)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
        <Panel className="lg:col-span-2">
          <PanelHead title="What the answer is sensitive to" kicker="±20%" />
          <ul className="divide-y divide-line">
            {swings.slice(0, 6).map((row) => (
              <li key={row.lever} className="px-5 py-2.5 text-sm">
                <div className="flex justify-between"><span>{row.lever}</span><span className="num">{inr(row.swing)}</span></div>
                <p className="text-[11px] text-muted">{inr(row.low)} to {inr(row.high)}</p>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <ul className="mt-4 space-y-1 text-[13px] leading-5 text-muted">{result.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
    </div>
  );
}

function Figure({ label, value, note }: { label: string; value: string; note: string }) {
  return <div className="rounded-2xl border border-line bg-card px-4 py-3"><p className="text-[11px] uppercase tracking-[0.12em] text-muted">{label}</p><p className="num mt-2 text-xl">{value}</p><p className="mt-2 text-[12px] leading-5 text-muted">{note}</p></div>;
}
