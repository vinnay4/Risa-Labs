import type { Metadata } from "next";
import Link from "next/link";
import { getWorld } from "@/lib/books";
import { EMPTY_FILTERS } from "@/lib/domain/types";
import { assemble } from "@/lib/domain/view";
import { rankBets } from "@/lib/domain/bets";
import { cashPath } from "@/lib/domain/path";
import { inr, num } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "FESTRA strategy slides",
  robots: { index: false, follow: false },
};

export default async function SlidesPage() {
  let world: Awaited<ReturnType<typeof getWorld>>;
  try {
    world = await getWorld();
  } catch (error) {
    const message = error instanceof Error ? error.message : "The books did not open.";
    return <main className="p-10 text-sm">{message.replace(/postgres(?:ql)?:\/\/\S+/gi, "[database]").slice(0, 360)}</main>;
  }
  const view = assemble(world, EMPTY_FILTERS(world.event.historyEnd));
  const t = view.totals;
  const byId = Object.fromEntries(view.campaigns.map((row) => [row.id, row]));
  const idle = view.brands.filter((brand) => brand.status === "qualified" && brand.opportunityIds.length === 0).length;
  const negotiating = view.opportunities.filter((deal) => deal.stage === "negotiating");
  const gap = view.cashTarget - t.contractedCash;
  const path = cashPath(view);
  const board = rankBets(view);
  const invest = board.bets.filter((bet) => bet.stance === "double_down").sort((a, b) => a.rank - b.rank);
  const rejected = board.bets.filter((bet) => bet.stance === "reject");
  return (
    <main className="min-h-screen bg-navy px-6 py-8 text-[#e7ebf2] print:bg-[#101827] print:p-0">
      <style>{`@page { size: 13.333in 7.5in; margin: 0; } @media print { html, body { background: #101827 !important; } .print-sheet { width: 13.333in; height: 7.5in; min-height: 7.5in; margin: 0 !important; border-radius: 0 !important; box-shadow: none !important; overflow: hidden; } .print-break { break-after: page; page-break-after: always; } .no-print { display: none !important; } }`}</style>
      <div className="no-print mx-auto mb-6 flex max-w-[1100px] items-center justify-between text-sm text-[#9aabbf]">
        <Link href="/" className="hover:text-white">Operating desk</Link>
        <p>Print source for the strategy PDF. Not linked from the desk.</p>
      </div>
      <Slide last={false} kicker="Vinnay Gupta · Challenge B · Bengaluru · CampusFest 2025">
        <h1 className="max-w-[16ch] text-[42px] font-semibold leading-[0.95] tracking-[-0.04em] text-white">₹30 LAKH BEFORE THE FIRST GATE OPENS.</h1>
        <p className="mt-5 max-w-3xl text-[15px] leading-6 text-[#c5d0de]">The ₹25 lakh base and ₹30 lakh stretch are planning choices for cash collected before the 12 April gate. They are not results, and they are not in the source workbook. The book underneath is a fictional operating history. The market around it is Bengaluru.</p>
        <div className="mt-8 grid grid-cols-4 gap-3">
          <Fact label="Qualified" value={`${num(t.qualified)} / ${view.target?.qualified ?? "-"}`} note="Ahead of the revised plan." />
          <Fact label="Partnerships" value={`${num(t.partners)} / ${view.target?.partnerships ?? "-"}`} note="Behind. This is the miss." />
          <Fact label="Confirmed cash" value={inr(t.contractedCash)} note={`${inr(t.contractedInKind)} in-kind sits beside it and is not cash.`} />
          <Fact label="Collected, simulated" value={inr(t.collected)} note={`${inr(t.overdue)} overdue. No source receipt exists.`} />
        </div>
        <p className="mt-6 max-w-3xl text-[13px] leading-5 text-[#9aabbf]">The model, with no new logos: {inr(path.collected)} collected, plus {inr(path.recoverableOutstanding)} if outstanding recovers at the stated rate, plus {inr(path.weightedExpected)} if the weighted pipeline collects at the stated rate. That projects {inr(path.bookProjected)}, which is {inr(Math.max(0, path.gapToBase))} short of the ₹25 lakh base and {inr(Math.max(0, path.gapToStretch))} short of the stretch. Coverage of the contracted gap is {t.coverage == null ? "-" : `${t.coverage.toFixed(1)}×`} against a 2× floor, on a remaining gap of {inr(gap)}. {num(idle)} qualified brands have no opportunity at all. Attainment is collected cash over the plan, not this projection.</p>
        <p className="mt-4 max-w-3xl text-[12px] leading-5 text-[#8ea0b5]">Bengaluru Urban had 1,107 colleges in AISHE 2022-23. Census 2011 put the district at 96.2 lakh people, 90.9% urban. Tracxn, via the New Indian Express, counted 52 of the 124 Indian unicorns in this city in 2025, and 32% of India tech funding against 18% in Mumbai. Inc42 ranks D2C funding here second, not first. The Tracxn count for November 2026 is 1,354 internet-first brands, 224 of them funded. The buyer exists. A logo on a flex does not make them pay.</p>
      </Slide>
      <Slide last={false} kicker="The constraint">
        <h1 className="max-w-[18ch] text-[38px] font-semibold leading-[0.95] tracking-[-0.04em] text-white">STOP BUYING ATTENTION. START BUYING CONVERSION.</h1>
        <p className="mt-5 max-w-3xl text-[15px] leading-6 text-[#c5d0de]">Every rupee of the {inr(t.contractedCash)} confirmed cash is associated with three motions: warm introductions {inr(byId.SC02?.confirmedCash ?? 0)}, creator referrals {inr(byId.SC05?.confirmedCash ?? 0)} and the partner form {inr(byId.SC04?.confirmedCash ?? 0)}. Generic email reached {num(byId.SC01?.brandsReached ?? 0)} brands and confirmed {inr(byId.SC01?.confirmedCash ?? 0)}. LinkedIn reached {num(byId.SC03?.brandsReached ?? 0)} and confirmed {inr(byId.SC03?.confirmedCash ?? 0)}. Revival confirmed nothing. That is an association in this book. It is not a law of warm versus cold.</p>
        <ol className="mt-6 space-y-2 text-[13px] leading-5 text-[#c5d0de]">
          {invest.map((bet) => <li key={bet.id}>{bet.rank}. {bet.name}: {inr(bet.expectedInr)}. {bet.inBook ? "Already inside the projection." : "One share of a single budget."} {bet.kill}</li>)}
        </ol>
        <p className="mt-4 text-[13px] leading-5 text-[#9aabbf]">Rejected: {rejected.map((bet) => bet.name).join(", ") || "none"}. Confirmed cash is zero after a large reach, and keeping their budget models {inr(rejected.reduce((sum, bet) => sum + bet.expectedInr, 0))}. {negotiating.length} negotiating deals, {inr(negotiating.reduce((sum, deal) => sum + deal.proposed, 0))} proposed, are the first call. Not a new list.</p>
        <p className="mt-6 text-[12px] leading-5 text-[#8ea0b5]">Belkins put the 2025 cold-email reply rate at 0.45% across 7.5 million emails. Gong counts 344 cold emails for one meeting. Neither number is this festival. Both say that more undifferentiated outbound is an expensive way to stand still. Collection has the same shape: Atradius found 63% of Indian B2B credit sales overdue in 2025. Our simulated ledger is not their study, and it already shows cash sitting past due.</p>
      </Slide>
      <Slide last kicker="The rule for the next rupee">
        <h1 className="max-w-[16ch] text-[38px] font-semibold leading-[0.95] tracking-[-0.04em] text-white">EVERY BET EARNS ITS NEXT RUPEE.</h1>
        <div className="mt-6 grid grid-cols-2 gap-6">
          <div>
            <p className="text-[15px] leading-6 text-[#c5d0de]">Five hypotheses are on the books. A result is scale, iterate, stop or inconclusive. Inconclusive is the honest outcome when the sample is below the minimum we set. The interval is a Wilson interval. A normal approximation on nineteen brands would pretend to a precision the sample does not have.</p>
            <ul className="mt-4 space-y-2 text-[13px] leading-5 text-[#c5d0de]">
              {invest.map((bet) => <li key={bet.id}>{bet.name}. Watch: {bet.kpi} Stop: {bet.kill}</li>)}
            </ul>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#172235] p-5">
            <p className="text-[11px] uppercase tracking-[0.16em] text-brass">What this desk will not say</p>
            <ul className="mt-3 space-y-2 text-[13px] leading-5 text-[#c5d0de]">
              <li>That ₹30 lakh was collected. It was not.</li>
              <li>That a simulated receipt is a bank credit. The workbook has no ledger.</li>
              <li>That an activation link raised attendance. The source says it does not establish that.</li>
              <li>That a positive reply qualified a brand, or that an email sent is a brand reached.</li>
              <li>That festival rate cards from other campuses, in other years, are the price in Bengaluru.</li>
            </ul>
            <p className="mt-4 text-[12px] leading-5 text-[#8ea0b5]">FICCI-EY put organised live events at ₹14,500 crore in 2025, heading toward ₹19,600 crore by 2028. The WPP sporting-nation figure, ₹7,943 crore with cricket at 81%, is a proxy for attention, not a college-fest rate card. The operating system is what makes the next rupee accountable. The market only says the room is worth walking into.</p>
          </div>
        </div>
      </Slide>
    </main>
  );
}

function Slide({ kicker, children, last = false }: { kicker: string; children: React.ReactNode; last?: boolean }) {
  return (
    <section className={`print-sheet mx-auto mb-8 flex h-[7.5in] min-h-[640px] max-w-[1100px] flex-col justify-between overflow-hidden rounded-3xl bg-[#101827] px-10 py-8 shadow-2xl print:mb-0 print:h-[7.5in] print:max-w-none print:rounded-none print:shadow-none ${last ? "" : "print-break"}`}>
      <div>{children}</div>
      <p className="mt-8 text-[12px] tracking-[0.04em] text-[#c5d0de]">{kicker}</p>
    </section>
  );
}

function Fact({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#172235] p-4">
      <p className="text-[10px] uppercase tracking-[0.14em] text-[#8ea0b5]">{label}</p>
      <p className="num mt-2 text-[22px] text-white">{value}</p>
      <p className="mt-2 text-[12px] leading-5 text-[#b7c3d4]">{note}</p>
    </div>
  );
}
