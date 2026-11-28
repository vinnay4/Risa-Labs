import type { View } from "./view";

/** How the planning targets relate to money already in the book. New logos are not in this figure. */
export interface CashPath {
  collected: number;
  recoverableOutstanding: number;
  uninvoicedExpected: number;
  weightedExpected: number;
  bookProjected: number;
  baseTarget: number;
  stretchTarget: number;
  gapToBase: number;
  gapToStretch: number;
  avgCashDeal: number;
  negotiatingExpected: number;
  overdueExpected: number;
  collectionRate: number;
  recoveryRate: number;
  afterGate: boolean;
}

export function cashPath(view: View): CashPath {
  const totals = view.totals;
  const assumptions = view.assumptions;
  const recoverableOutstanding = Math.round(totals.outstanding * assumptions.outstandingRecovery);
  const uninvoicedExpected = Math.round(totals.uninvoicedContracted * assumptions.collectionRate);
  const weightedExpected = Math.round(totals.weightedOpenCash * assumptions.collectionRate);
  const negotiating = view.opportunities.filter((deal) => deal.stage === "negotiating" && deal.support === "cash");
  const negotiatingExpected = Math.round(negotiating.reduce((sum, deal) => sum + deal.weighted * assumptions.collectionRate, 0));
  return {
    collected: totals.collected,
    recoverableOutstanding,
    uninvoicedExpected,
    weightedExpected,
    bookProjected: totals.collected + recoverableOutstanding + uninvoicedExpected + weightedExpected,
    baseTarget: view.cashTarget,
    stretchTarget: view.stretchTarget,
    gapToBase: view.cashTarget - (totals.collected + recoverableOutstanding + uninvoicedExpected + weightedExpected),
    gapToStretch: view.stretchTarget - (totals.collected + recoverableOutstanding + uninvoicedExpected + weightedExpected),
    avgCashDeal: totals.confirmedCashDeals > 0 ? Math.round(totals.contractedCash / totals.confirmedCashDeals) : 0,
    negotiatingExpected,
    overdueExpected: Math.round(totals.overdue * assumptions.outstandingRecovery),
    collectionRate: assumptions.collectionRate,
    recoveryRate: assumptions.outstandingRecovery,
    afterGate: view.asOf >= "2025-04-12",
  };
}
