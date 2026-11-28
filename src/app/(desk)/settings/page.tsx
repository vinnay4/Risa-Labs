import { ForecastForm, ModelForm, ResetDemo } from "@/components/editors";
import { PageIntro, Panel, PanelHead } from "@/components/ui";
import { currentActor } from "@/lib/actor";
import { sourceTrust } from "@/lib/domain/trust";
import { load } from "@/lib/load";
import { viewerPrefs } from "@/lib/prefs";

export const dynamic = "force-dynamic";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const desk = await load(await searchParams);
  const trust = sourceTrust(desk.world);
  const who = await currentActor();
  const prefs = who.ok ? await viewerPrefs(who.actor.sub) : { model: "deterministic", geminiConsent: false };
  const current = prefs.model;
  const a = desk.view.assumptions;
  return (
    <div>
      <PageIntro kicker="Settings" title="The assumptions are visible" lede="Stage probabilities, collection and the cash targets are choices. Changing them moves the forecast and says that an assumption moved. It does not rewrite the source book." />
      <Panel className="p-5">
        <ForecastForm asOf={desk.filters.asOf} readOnly={desk.readOnly} values={{ collectionRate: a.collectionRate, outstandingRecovery: a.outstandingRecovery, coverageFloor: a.coverageFloor, weeklyOutreachCapacity: a.weeklyOutreachCapacity, negotiating: a.stageProbabilities.negotiating, proposal: a.stageProbabilities.proposal_sent, contacted: a.stageProbabilities.contacted, prospecting: a.stageProbabilities.prospecting, target: desk.view.cashTarget, stretch: desk.view.stretchTarget }} />
        <p className="mt-3 text-[12px] text-muted">Observed collection on the simulated invoices is {desk.view.totals.observedCollection == null ? "not available" : `${Math.round(desk.view.totals.observedCollection * 100)}%`}. The planning rate is not overwritten by that ratio.</p>
      </Panel>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel className="p-5">
          <PanelHead title="Model" kicker="Server side only" />
          <div className="p-5 pt-0"><ModelForm current={current} readOnly={desk.readOnly} /><p className="mt-3 text-[12px] leading-5 text-muted">The same choice sits in the chat menu. A live model sends the question and the book to Google only after you allow it there. The key stays on the server. If the call fails, the answer is labelled as a workspace calculation.</p></div>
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
