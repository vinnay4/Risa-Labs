import { Mix, MoneyBars } from "@/components/charts";
import { PageIntro, Panel } from "@/components/ui";
import { rankBets, type Bet } from "@/lib/domain/bets";
import { inr } from "@/lib/format";
import { load } from "@/lib/load";

export const dynamic = "force-dynamic";

export default async function StrategyPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const desk = await load(await searchParams);
  const board = rankBets(desk.view);
  const invest = board.bets.filter((bet) => bet.stance === "double_down").sort((a, b) => a.rank - b.rank);
  const rejected = board.bets.filter((bet) => bet.stance === "reject");
  const held = board.bets.filter((bet) => bet.stance === "hold");
  return (
    <div>
      <PageIntro kicker="Allocation" title="Where the next rupee is placed" lede="Five actions, ranked by supported rupees on the current book. The first two sit inside the operating projection. The remaining three share one budget and are not added on top of that projection." aside={<a href="/FESTRA-slides.pdf" className="rounded-xl bg-navy px-4 py-2 text-sm text-white">Strategy PDF</a>} />
      <Panel className="mb-4 p-5">
        <p className="text-sm leading-6">The operating projection is {inr(board.bookProjected)} with no new acquisition: {board.gapToBase > 0 ? `${inr(board.gapToBase)} below` : `${inr(Math.abs(board.gapToBase))} above`} the base and {board.gapToStretch > 0 ? `${inr(board.gapToStretch)} below` : `${inr(Math.abs(board.gapToStretch))} above`} the stretch. Reallocating the {inr(board.thesisBudget)} workspace budget on the thesis mix models {inr(board.thesisIncremental)} of new collection over four weeks.{board.afterGate ? " The 12 April gate has passed, so that collection is not cash before the gate." : ""}</p>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <MoneyBars rows={invest.map((bet) => ({ name: bet.name, value: bet.expectedInr }))} />
          <Mix money rows={board.bets.map((bet) => ({ name: bet.name, value: bet.expectedInr }))} />
        </div>
      </Panel>
      <div className="space-y-3">
        {invest.map((bet) => <BetCard key={bet.id} bet={bet} />)}
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Panel className="p-5">
          <h2 className="text-base font-semibold">Rejected</h2>
          <p className="mt-1 text-[12px] leading-5 text-muted">A channel with no confirmed cash after 30 or more brands does not get the next rupee. The expected figure is what its own budget produces at the observed win rate.</p>
          <ul className="mt-3 space-y-3">{rejected.map((bet) => <li key={bet.id}><p className="text-sm font-medium">{bet.name}</p><p className="text-[12px] leading-5 text-muted">{bet.why} Budget {inr(bet.budgetInr)}. Modelled collection if it keeps that budget: {inr(bet.expectedInr)}.</p></li>)}</ul>
        </Panel>
        <Panel className="p-5">
          <h2 className="text-base font-semibold">Held, not scaled</h2>
          <ul className="mt-3 space-y-3">{held.map((bet) => <li key={bet.id}><p className="text-sm font-medium">{bet.name}</p><p className="text-[12px] leading-5 text-muted">{bet.note} Modelled {inr(bet.expectedInr)} on a budget of {inr(bet.budgetInr)}.</p></li>)}</ul>
        </Panel>
      </div>
    </div>
  );
}

function BetCard({ bet }: { bet: Bet }) {
  return (
    <Panel className="p-5">
      <p className="text-[11px] uppercase tracking-[0.14em] text-muted">{bet.rank}. {bet.inBook ? "Already in the book" : "Share of one new budget"} · {bet.confidence} confidence · {bet.weeks} {bet.weeks === 1 ? "week" : "weeks"} · budget {inr(bet.budgetInr)}</p>
      <h2 className="mt-1 text-lg font-semibold">{bet.name}</h2>
      <p className="num mt-2 text-2xl">{inr(bet.expectedInr)}</p>
      <p className="mt-2 text-sm leading-6">{bet.concept} {bet.why}</p>
      <p className="mt-2 text-[13px] leading-5 text-muted">Owner {bet.owner}. KPI: {bet.kpi}</p>
      <p className="mt-1 text-[13px] leading-5">Stop rule: {bet.kill}</p>
      <p className="mt-2 text-[12px] leading-5 text-muted">{bet.note}</p>
    </Panel>
  );
}
