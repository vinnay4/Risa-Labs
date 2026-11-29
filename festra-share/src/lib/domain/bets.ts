import { observedChannels, paramsFrom, runScenario, THESIS_ALLOCATION } from "./scenario";
import type { CampaignStat, View } from "./view";
import { cashPath } from "./path";

export interface Bet {
  id: string;
  name: string;
  stance: "double_down" | "hold" | "reject";
  inBook: boolean;
  rank: number;
  concept: string;
  why: string;
  expectedInr: number;
  budgetInr: number;
  weeks: number;
  owner: string;
  kpi: string;
  kill: string;
  confidence: "high" | "medium" | "low";
  note: string;
}

export interface BetBoard {
  bets: Bet[];
  thesisIncremental: number;
  thesisBudget: number;
  bookProjected: number;
  gapToBase: number;
  gapToStretch: number;
  afterGate: boolean;
}

const CORE = new Set(["SC02", "SC04", "SC05"]);

/** Five bets the desk would fund, plus the motions it would refuse. Figures come from the current book. */
export function rankBets(view: View): BetBoard {
  const path = cashPath(view);
  const channels = observedChannels(view);
  const thesisBudget = view.campaigns.reduce((sum, row) => sum + row.budget, 0);
  const thesis = runScenario(view, channels, paramsFrom(view, channels, THESIS_ALLOCATION, 4, { budgetInr: thesisBudget }), view.cashTarget);
  const thesisById = new Map(thesis.channels.map((row) => [row.id, row]));
  const gateNote = path.afterGate ? " This date is after 12 April, so the figure is not cash that can still arrive before the gate." : "";
  const negotiating = view.opportunities.filter((deal) => deal.stage === "negotiating" && deal.support === "cash");
  const lead = negotiating.slice().sort((a, b) => b.proposed - a.proposed)[0];

  const bets: Bet[] = [
    {
      id: "close-negotiations",
      name: "Force a decision on the negotiating book",
      stance: "double_down",
      inBook: true,
      rank: 0,
      concept: "The unsigned cash is already in negotiation. The work is a decision date, not another list.",
      why: `${negotiating.length} cash deals are negotiating${lead ? `, the largest being ${lead.brandName}` : ""}. Their expected collection is already inside the book projection.`,
      expectedInr: path.negotiatingExpected,
      budgetInr: 0,
      weeks: 1,
      owner: lead?.ownerName ?? "The deal owners",
      kpi: "A yes, a no, or a dated next step on every negotiating deal.",
      kill: "If a deal has no decision date within 7 days, mark it lost so it leaves the weighted number.",
      confidence: "medium",
      note: "Already inside the book projection. Adding it on top of that projection would count the same deals twice. The stage probability and the collection rate are assumptions.",
    },
    {
      id: "collect-overdue",
      name: "Collect the overdue invoices",
      stance: "double_down",
      inBook: true,
      rank: 0,
      concept: "Cash collected is the target. A confirmed logo that has not paid is not the target.",
      why: "The ledger is simulated, and it is labelled as simulated. The recovery rate is an assumption, not a promise from the brand.",
      expectedInr: path.overdueExpected,
      budgetInr: 0,
      weeks: 2,
      owner: "The owner of each invoiced deal",
      kpi: "Completed receipts against issued invoices. Failed payments do not count.",
      kill: "If an invoice is 30 days past due and the brand has gone quiet, stop applying the recovery assumption to it.",
      confidence: "medium",
      note: "Already inside the book projection, as outstanding times the recovery assumption. It is not a second pile of money, and it is not a source receipt.",
    },
  ];

  for (const row of view.campaigns) {
    const share = thesisById.get(row.id);
    const reachedGate = row.confirmedCash === 0 && row.brandsReached >= 30;
    const stance: Bet["stance"] = reachedGate ? "reject" : CORE.has(row.id) ? "double_down" : "hold";
    const solo = stance === "reject" ? soloCollected(view, row) : share?.collected ?? 0;
    bets.push(channelBet(row, stance, stance === "reject" ? solo : (share?.collected ?? solo), share?.spend ?? row.budget, gateNote));
  }

  const vertical = thesisById.get("SC-VERTICAL");
  bets.push({
    id: "SC-VERTICAL",
    name: "Vertical outbound test",
    stance: "hold",
    inBook: false,
    rank: 0,
    concept: "A narrow outbound motion that has not been sent. It is a test budget, not a scale-up.",
    why: "No vertical sends exist in the source book. Every rate in this row is an assumption.",
    expectedInr: vertical?.collected ?? 0,
    budgetInr: vertical?.spend ?? 0,
    weeks: 4,
    owner: "Unassigned until the test is designed",
    kpi: "Qualified brands from the first 30 sends, against the experiment minimum.",
    kill: "Stop at 30 sends if the qualification rate is at or below the failure threshold. Do not scale it on a story.",
    confidence: "low",
    note: `Assumed rates. Not a result.${gateNote}`,
  });

  const ranked = bets
    .filter((bet) => bet.stance === "double_down")
    .slice()
    .sort((a, b) => {
      if (path.afterGate && a.inBook !== b.inBook) return a.inBook ? -1 : 1;
      return b.expectedInr - a.expectedInr || a.name.localeCompare(b.name);
    });
  ranked.forEach((bet, index) => {
    bet.rank = index + 1;
  });

  return {
    bets,
    thesisIncremental: thesis.incrementalCollected,
    thesisBudget,
    bookProjected: path.bookProjected,
    gapToBase: path.gapToBase,
    gapToStretch: path.gapToStretch,
    afterGate: path.afterGate,
  };
}

function channelBet(row: CampaignStat, stance: Bet["stance"], expectedInr: number, budgetInr: number, gateNote: string): Bet {
  const thin = row.brandsReached < 20;
  if (stance === "reject") {
    return {
      id: row.id,
      name: row.name,
      stance,
      inBook: false,
      rank: 0,
      concept: `${row.name} keeps buying reach. Confirmed cash on it is zero after ${row.brandsReached} brands.`,
      why: "A channel with no confirmed cash after 30 or more brands does not get the next rupee. The association is not a law, and it is enough to stop scaling this one.",
      expectedInr,
      budgetInr: row.budget,
      weeks: 4,
      owner: row.ownerName,
      kpi: "Confirmed cash. Brands reached is not the KPI.",
      kill: "Budget stays at zero unless a partner-confirmed cash deal is actually attributed to it.",
      confidence: "high",
      note: "The expected figure is what the observed win rate produces if this channel keeps its own budget for four weeks. A zero win rate produces zero.",
    };
  }
  const core = CORE.has(row.id);
  return {
    id: row.id,
    name: row.name,
    stance,
    inBook: false,
    rank: 0,
    concept: core
      ? "This motion is associated with confirmed cash. The next rupee goes here, inside one shared budget, not as a second plan."
      : "This motion stays small. It is not one of the five bets, and it is not rejected outright.",
    why: row.confirmedCash > 0
      ? `${row.confirmedCashDeals} cash partnerships are associated with it. That is an observation, not a measured lift.`
      : "It has no confirmed cash. The sample is also too small, or the audience is not the one the hypothesis describes, so it is a hold rather than a rejection.",
    expectedInr,
    budgetInr,
    weeks: 4,
    owner: row.ownerName,
    kpi: "Qualified brands and confirmed cash. Cost per qualified brand is shown only when the sample is large enough.",
    kill: "Stop adding budget if the next cohort falls to the failure threshold after the minimum sample, or if confirmed cash is still zero.",
    confidence: thin ? "low" : "medium",
    note: core
      ? `This is ${row.name}'s share of one thesis budget, not a claim on the whole budget.${thin ? " Observed on fewer than 20 brands." : ""}${gateNote}`
      : `Held out of the five. It is not added on top of the thesis.${gateNote}`,
  };
}

function soloCollected(view: View, row: CampaignStat): number {
  if (row.budget <= 0) return 0;
  const channels = observedChannels(view);
  const allocation = Object.fromEntries(channels.map((channel) => [channel.id, channel.id === row.id ? 1 : 0]));
  const result = runScenario(view, channels, paramsFrom(view, channels, allocation, 4, { budgetInr: row.budget }), view.cashTarget);
  return result.incrementalCollected;
}
