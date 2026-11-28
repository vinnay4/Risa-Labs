import Link from "next/link";
import { Trend } from "@/components/charts";
import { Chip, Kpi, PageIntro, Panel, PanelHead } from "@/components/ui";
import { load } from "@/lib/load";
import { rankBets } from "@/lib/domain/bets";
import { cashPath } from "@/lib/domain/path";
import { buildRadar } from "@/lib/domain/radar";
import { EMPTY_FILTERS } from "@/lib/domain/types";
import { assemble, delta, positionBrief } from "@/lib/domain/view";
import { sourceTrust } from "@/lib/domain/trust";
import { inr, inrCompact, num, pct } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Overview({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const desk = await load(await searchParams);
  const { view } = desk;
  const t = view.totals;
  const trust = sourceTrust(desk.world);
  const brief = positionBrief(view);
  const qualifiedAhead = view.target ? t.qualified >= view.target.qualified : false;
  const partnersBehind = view.target ? t.partners < view.target.partnerships : false;
  const path = cashPath(view);
  const board = rankBets(view);
  const topBet = board.bets.find((bet) => bet.rank === 1);
  const gate = view.asOf > "2025-04-11" ? cashPath(assemble(desk.world, EMPTY_FILTERS("2025-04-11"), { lite: true })) : null;
  const alerts = buildRadar(desk.world, view, desk.world.tasks).slice(0, 3);
  const rateAt: Record<string, number> = { contacted: 0, responded: 1, qualified: 2, opportunities: 3, proposals: 4, confirmed: 5 };
  const move = (current: number, previous: number | null | undefined) => {
    const gap = delta(current, previous);
    return gap == null ? null : `${gap > 0 ? "+" : ""}${inr(gap)} vs prior week`;
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-[13px]">
        <p className="text-muted">Vinnay Gupta · Challenge B · Bengaluru · cash collected before the gate</p>
        <div className="flex gap-2">
          <Link href="/slides" className="rounded-lg border border-line bg-card px-3 py-1.5">Three slides</Link>
          <Link href="/strategy" className="rounded-lg border border-line bg-card px-3 py-1.5">Five bets</Link>
          <Link href="/guide" className="rounded-lg border border-line bg-card px-3 py-1.5">Demo</Link>
        </div>
      </div>
      <PageIntro kicker={view.historical ? "Historical books" : "Command centre"} title="Where the book stands" lede={brief[0]} aside={<Link href={`/intelligence?ask=${encodeURIComponent("Why are we at risk of missing our sponsorship cash target, and what should we do about it?")}`} className="rounded-xl bg-navy px-4 py-2 text-sm text-white">Ask why</Link>} />
      {qualifiedAhead && partnersBehind && (
        <Panel className="mb-5 border-amber/40 bg-[#f8efd8] px-5 py-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-amber">Diagnosis</p>
          <p className="mt-1 text-sm leading-6">Qualification is ahead of the plan in force. Confirmation is not. The constraint is conversion of deals already in the book, and collection of what has been invoiced. Buying more names does not close a gap that sits in negotiation.</p>
        </Panel>
      )}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Cash collected" value={inr(t.collected)} tag="SIMULATED" tone="good" note="Completed receipts on issued invoices. Not in the source workbook." delta={move(t.collected, view.previous?.collected)} />
        <Kpi label="Confirmed cash" value={inr(t.contractedCash)} tag="SOURCE" note={`${num(t.confirmedCashDeals)} cash partnerships. In-kind ${inr(t.contractedInKind)} is excluded.`} delta={move(t.contractedCash, view.previous?.contractedCash)} />
        <Kpi label="Weighted open cash" value={inr(t.weightedOpenCash)} tag="ASSUMPTION" note={`On ${inr(t.openProposedCash)} of open cash proposals, using stage probabilities.`} />
        <Kpi label="Cash planning target" value={inr(view.cashTarget)} tag="ASSUMPTION" note={`Stretch ${inr(view.stretchTarget)}. A workspace choice, not a source target.`} />
        <Kpi label="Attainment" value={t.attainment == null ? "-" : pct(t.attainment)} tag="SIMULATED" tone={t.attainment != null && t.attainment < 1 ? "amber" : "good"} note="Completed receipts divided by the planning target. The projection below is a different number." />
        <Kpi label="Partnerships" value={`${num(t.partners)} / ${view.target?.partnerships ?? "-"}`} tag="SOURCE" tone={partnersBehind ? "bad" : "good"} note={view.target ? view.target.label : "No target in force."} delta={view.previous ? `${delta(t.partners, view.previous.partners) ?? 0} vs prior week` : null} />
        <Kpi label="Qualified brands" value={`${num(t.qualified)} / ${view.target?.qualified ?? "-"}`} tag="SOURCE" tone={qualifiedAhead ? "good" : "amber"} note="Latest qualification status. A positive reply is not included." />
        <Kpi label="Receivables" value={inr(t.outstanding)} tag="SIMULATED" tone={t.overdue > 0 ? "bad" : "neutral"} note={`${inr(t.overdue)} of that is overdue on this date.`} />
      </div>

      <Panel className="mt-5 p-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Why the number is or is not believable</p>
        <p className="mt-2 max-w-4xl text-sm leading-6">Collected cash is {inr(path.collected)}. If outstanding comes in at the {pct(path.recoveryRate)} recovery assumption, that adds {inr(path.recoverableOutstanding)}. Uninvoiced contracted cash at the collection assumption adds {inr(path.uninvoicedExpected)}. Weighted open cash at the same rate adds {inr(path.weightedExpected)}. The book, with no new logos, projects {inr(path.bookProjected)}. That is {path.gapToBase > 0 ? `${inr(path.gapToBase)} short of` : `${inr(Math.abs(path.gapToBase))} past`} the {inr(path.baseTarget)} base, and {path.gapToStretch > 0 ? `${inr(path.gapToStretch)} short of` : `${inr(Math.abs(path.gapToStretch))} past`} the {inr(path.stretchTarget)} stretch. {path.afterGate ? "This date is after the 12 April gate, so a new-acquisition plan is not cash that can still arrive before it." : "There is still time before the 12 April gate."}</p>
        <p className="mt-2 text-[12px] leading-5 text-muted">{topBet ? (topBet.inBook ? `The first bet, ${topBet.name}, is worth ${inr(topBet.expectedInr)} and is already inside that projection. Adding it again would count the same deals twice. ` : `The first bet, ${topBet.name}, models ${inr(topBet.expectedInr)} of new collection. That figure is not inside the projection above. `) : null}<Link href="/strategy" className="underline">The five bets</Link> keep the book and the new budget apart.</p>
      </Panel>
      {gate && (
        <Panel className="mt-4 px-5 py-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-amber">Last day the gate was still shut</p>
          <p className="mt-1 text-sm leading-6">On 11 April the book projected {inr(gate.bookProjected)}, with {inr(gate.collected)} collected. Today it projects {inr(path.bookProjected)}, with {inr(path.collected)} collected. The miss was already in the book before the gate. <Link href="/?asOf=2025-04-11" className="underline">Open the desk on 11 April</Link></p>
        </Panel>
      )}
      {alerts.length > 0 && (
        <div className="mt-4 grid gap-3 lg:grid-cols-3">
          {alerts.map((alert) => (
            <Panel key={alert.key} className="p-4">
              <p className="text-[11px] uppercase tracking-[0.14em] text-muted">{alert.severity} · {alert.ownerName ?? "Unassigned"}</p>
              <h2 className="mt-1 text-sm font-semibold"><Link href="/radar">{alert.title}</Link></h2>
              <p className="mt-2 text-[12px] leading-5 text-muted">{alert.action}{alert.impactInr != null ? ` Modelled impact ${inr(alert.impactInr)}.` : ""}</p>
            </Panel>
          ))}
        </div>
      )}

      <div className="mt-5 grid gap-4 xl:grid-cols-5">
        <Panel className="xl:col-span-3">
          <PanelHead kicker="Movement" title="Confirmed, invoiced, collected" />
          <div className="px-3 py-4"><Trend rows={view.weekly} /></div>
          <p className="px-5 pb-4 text-[12px] leading-5 text-muted">Collected and invoiced are simulated. Confirmed cash is the source book. The lines are not three names for the same money.</p>
        </Panel>
        <Panel className="xl:col-span-2">
          <PanelHead kicker="Bridge" title="From contract to collection" />
          <ul className="divide-y divide-line">
            {view.waterfall.map((row) => (
              <li key={row.key} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                <span>{row.label}<span className="ml-2 text-[10px] uppercase tracking-[0.12em] text-muted">{row.tag}</span></span>
                <span className="num">{inr(row.value)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-5">
        <Panel className="xl:col-span-2">
          <PanelHead kicker="Mixed populations" title="The funnel, labelled" />
          <ol className="divide-y divide-line">
            {view.funnel.map((step) => (
              <li key={step.key} className="px-5 py-3">
                <div className="flex items-baseline justify-between"><span className="text-sm">{step.label}</span><span className="num text-sm">{num(step.count)}</span></div>
                <p className="mt-1 text-[12px] leading-5 text-muted">{step.definition}</p>
                {view.rates[rateAt[step.key]] && <p className="mt-1 text-[12px] leading-5">{view.rates[rateAt[step.key]].label}: {view.rates[rateAt[step.key]].value == null ? "-" : pct(view.rates[rateAt[step.key]].value)} · {view.rates[rateAt[step.key]].note}</p>}
              </li>
            ))}
          </ol>
        </Panel>
        <Panel className="xl:col-span-3">
          <PanelHead kicker="Association, not cause" title="Where confirmed cash came from" action={<Link href="/campaigns" className="text-[12px] text-muted">All campaigns</Link>} />
          <table className="w-full text-left text-sm">
            <thead className="text-[11px] uppercase tracking-[0.12em] text-muted"><tr><th className="px-5 py-2">Campaign</th><th className="px-3 py-2">Reached</th><th className="px-3 py-2">Qualified</th><th className="px-3 py-2">Cash</th></tr></thead>
            <tbody>
              {view.campaigns.map((row) => (
                <tr key={row.id} className="border-t border-line">
                  <td className="px-5 py-2.5"><Link href={`/campaigns/${row.id}`} className="font-medium">{row.name}</Link><p className="text-[11px] text-muted">{row.channel}</p></td>
                  <td className="num px-3 py-2.5">{num(row.brandsReached)}</td>
                  <td className="num px-3 py-2.5">{num(row.qualifiedBrands)}</td>
                  <td className="num px-3 py-2.5">{inrCompact(row.confirmedCash)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel>
          <PanelHead kicker="Open cash" title="Stage distribution" />
          <ul className="divide-y divide-line">
            {view.stages.map((row) => (
              <li key={row.stage} className="flex items-center justify-between px-5 py-2.5 text-sm">
                <span className="capitalize">{row.stage.replaceAll("_", " ")}</span>
                <span className="num text-muted">{num(row.count)} · {inrCompact(row.proposed)}</span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel>
          <PanelHead kicker="Can the source still be trusted" title="Checkpoints" action={<Chip tone={trust.pass ? "good" : "bad"}>{trust.pass ? "Holding" : "Drift"}</Chip>} />
          <p className="px-5 pt-4 text-[12px] leading-5 text-muted">These compare the untouched source rows with the 20 April checkpoints. User edits and the simulated ledger are not in this test. The books you are looking at can move without turning this red.</p>
          <ul className="mt-2 divide-y divide-line">
            {trust.checks.slice(0, 8).map((check) => (
              <li key={check.label} className="flex items-center justify-between px-5 py-2 text-[13px]">
                <span>{check.label}</span>
                <span className={check.ok ? "text-good" : "text-bad"}>{check.ok ? "Matches" : `${check.actual} vs ${check.expected}`}</span>
              </li>
            ))}
          </ul>
          <p className="px-5 py-3 text-[12px] text-muted">Books now: collected {inr(t.collected)}, outstanding {inr(t.outstanding)}. Coverage of the planning gap is {t.coverage == null ? "not applicable" : `${t.coverage.toFixed(1)}×`} against a {view.assumptions.coverageFloor}× floor, which is an assumption.</p>
        </Panel>
      </div>
      <div className="mt-4 space-y-2 text-[13px] leading-6 text-muted">
        {brief.slice(1).map((line) => <p key={line}>{line}</p>)}
      </div>
    </div>
  );
}
