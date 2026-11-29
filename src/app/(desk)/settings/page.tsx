import { CountBars } from "@/components/charts";
import { ForecastForm, ModelForm, ResetDemo } from "@/components/editors";
import { PageIntro, Panel, PanelHead } from "@/components/ui";
import { currentActor } from "@/lib/actor";
import { DEFAULT_MODEL } from "@/lib/ai/models";
import { sourceTrust } from "@/lib/domain/trust";
import { load } from "@/lib/load";
import { viewerModel } from "@/lib/prefs";

export const dynamic = "force-dynamic";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const desk = await load(await searchParams);
  const trust = sourceTrust(desk.world);
  const who = await currentActor();
  const current = who.ok ? await viewerModel(who.actor.sub) : DEFAULT_MODEL;
  const a = desk.view.assumptions;
  return (
    <div>
      <PageIntro kicker="Settings" title="Planning assumptions" lede="Stage probabilities, collection rates and cash targets are workspace choices. Changing them updates the forecast and records that an assumption moved. Source rows are not rewritten." />
      <Panel className="mb-4 p-5">
        <h2 className="mb-3 text-sm font-semibold">Stage probabilities, percentage points</h2>
        <CountBars rows={[
          { name: "Prospecting", value: Math.round(a.stageProbabilities.prospecting * 100) },
          { name: "Contacted", value: Math.round(a.stageProbabilities.contacted * 100) },
          { name: "Proposal sent", value: Math.round(a.stageProbabilities.proposal_sent * 100) },
          { name: "Negotiating", value: Math.round(a.stageProbabilities.negotiating * 100) },
        ]} />
      </Panel>
      <Panel className="p-5">
        <ForecastForm asOf={desk.filters.asOf} readOnly={desk.readOnly} values={{ collectionRate: a.collectionRate, outstandingRecovery: a.outstandingRecovery, coverageFloor: a.coverageFloor, weeklyOutreachCapacity: a.weeklyOutreachCapacity, negotiating: a.stageProbabilities.negotiating, proposal: a.stageProbabilities.proposal_sent, contacted: a.stageProbabilities.contacted, prospecting: a.stageProbabilities.prospecting, target: desk.view.cashTarget, stretch: desk.view.stretchTarget }} />
        <p className="mt-3 text-[12px] text-muted">Observed collection on the simulated invoices is {desk.view.totals.observedCollection == null ? "not available" : `${Math.round(desk.view.totals.observedCollection * 100)}%`}. The planning rate is not overwritten by that ratio.</p>
      </Panel>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel className="p-5">
          <PanelHead title="Model" kicker="Server side only" />
          <div className="p-5 pt-0"><ModelForm current={current} readOnly={false} /><p className="mt-3 text-[12px] leading-5 text-muted">The same choice sits in the conversation menu. The selected model is called first. Flash 3.5 is the default. If the call fails, the API response is shown and the workspace calculation follows. The key stays on the server.</p></div>
        </Panel>
        <Panel className="p-5">
          <p className="text-sm font-semibold">Source checkpoints {trust.pass ? "hold" : "have drifted"}</p>
          <ul className="mt-3 max-h-48 space-y-1 overflow-y-auto text-[12px]">{trust.checks.map((check) => <li key={check.label} className={check.ok ? "text-muted" : "text-bad"}>{check.label}: {check.actual} {check.ok ? "" : `(expected ${check.expected})`}</li>)}</ul>
          <div className="mt-4"><ResetDemo readOnly={desk.readOnly} /></div>
        </Panel>
      </div>
    </div>
  );
}
