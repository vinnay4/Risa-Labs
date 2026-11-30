import { assemble } from "./view";
import { EMPTY_FILTERS, type World } from "./types";

export interface TrustCheck {
  label: string;
  actual: number;
  expected: number;
  ok: boolean;
}

/** Checkpoints of the untouched source pack. User edits and the simulated ledger are not part of this comparison. */
export function sourceTrust(world: World): { asOf: string; checks: TrustCheck[]; pass: boolean } {
  const view = assemble(world, EMPTY_FILTERS("2025-04-20"), { sourceOnly: true, lite: true });
  const stage = (name: string) => view.stages.find((row) => row.stage === name);
  const rows: [string, number, number][] = [
    ["Brands", view.totals.brands, 180],
    ["Qualified", view.totals.qualified, 60],
    ["Engaged", view.totals.engaged, 28],
    ["Dormant", view.totals.dormant, 63],
    ["Unqualified", view.totals.unqualified, 21],
    ["Unreviewed", view.totals.unreviewed, 8],
    ["Partner confirmed", view.totals.partners, 24],
    ["Negotiating", stage("negotiating")?.count ?? 0, 8],
    ["Proposal sent", stage("proposal_sent")?.count ?? 0, 6],
    ["Contacted", stage("contacted")?.count ?? 0, 6],
    ["Prospecting", stage("prospecting")?.count ?? 0, 6],
    ["Lost", stage("lost")?.count ?? 0, 7],
    ["Withdrawn", stage("withdrawn")?.count ?? 0, 1],
    ["Confirmed cash", view.totals.contractedCash, 2_000_000],
    ["Cash deals", view.totals.confirmedCashDeals, 20],
    ["In-kind value", view.totals.contractedInKind, 240_000],
    ["In-kind deals", view.totals.confirmedInKindDeals, 4],
    ["Open cash proposed", view.totals.openProposedCash, 1_440_000],
    ["Source receipts", view.totals.collected, 0],
  ];
  const checks = rows.map(([label, actual, expected]) => ({ label, actual, expected, ok: actual === expected }));
  return { asOf: "2025-04-20", checks, pass: checks.every((check) => check.ok) };
}
