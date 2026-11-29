import type { Stage } from "./types";
import { OPEN_STAGES } from "./types";
import type { View } from "./view";

export interface ChannelInput {
  id: string;
  name: string;
  observed: boolean;
  reached: number;
  responseRate: number;
  qualRate: number;
  winRate: number;
  costPerBrand: number;
  avgDeal: number;
  note: string;
}

export interface ScenarioParams {
  budgetInr: number;
  weeks: number;
  capacity: number;
  allocation: Record<string, number>;
  responseRate: Record<string, number>;
  qualRate: Record<string, number>;
  winRate: Record<string, number>;
  costPerBrand: Record<string, number>;
  avgDeal: Record<string, number>;
  collectionRate: number;
  outstandingRecovery: number;
  stageProbabilities: Record<Stage, number>;
  weeklyCapacity: number;
}

export interface ScenarioResult {
  channels: {
    id: string;
    name: string;
    observed: boolean;
    brands: number;
    qualified: number;
    wins: number;
    eligible: number;
    collected: number;
    spend: number;
  }[];
  incrementalEligible: number;
  incrementalCollected: number;
  existingProjected: number;
  totalProjected: number;
  gapToTarget: number;
  touchesCapped: boolean;
  warnings: string[];
}

export function observedChannels(view: View): ChannelInput[] {
  const avg = view.totals.confirmedCashDeals > 0 ? view.totals.contractedCash / view.totals.confirmedCashDeals : 100_000;
  const channels = view.campaigns.map((c) => {
    const responseRate = c.brandsReached > 0 ? c.respondingBrands / c.brandsReached : 0;
    const qualRate = c.respondingBrands > 0 ? c.qualifiedBrands / c.respondingBrands : 0;
    const winRate = c.opportunities > 0 ? c.confirmedCashDeals / c.opportunities : 0;
    const costPerBrand = c.brandsReached > 0 && c.spend > 0 ? c.spend / c.brandsReached : 800;
    const deal = c.confirmedCashDeals > 0 ? c.confirmedCash / c.confirmedCashDeals : avg;
    return {
      id: c.id,
      name: c.name,
      observed: true,
      reached: c.brandsReached,
      responseRate: clamp01(responseRate),
      qualRate: clamp01(qualRate),
      winRate: clamp01(winRate),
      costPerBrand: Math.round(costPerBrand),
      avgDeal: Math.round(deal),
      note: c.confirmedCashDeals === 0
        ? "No confirmed cash in the source book, so the average deal below is the book-wide average, not this channel's."
        : c.caveat ?? "Rates are brand-level counts from the source book. They are associations, not incremental effects.",
    };
  });
  channels.push({
    id: "SC-VERTICAL",
    name: "Verticalised outbound (planned)",
    observed: false,
    reached: 0,
    responseRate: 0.2,
    qualRate: 0.35,
    winRate: 0.25,
    costPerBrand: 800,
    avgDeal: Math.round(avg),
    note: "No verticalised sends exist in the source book. Every rate here is an assumption for a test that has not been run.",
  });
  return channels;
}

export function paramsFrom(view: View, channels: ChannelInput[], allocation: Record<string, number>, weeks: number, extra?: Partial<ScenarioParams>): ScenarioParams {
  const map = (pick: (c: ChannelInput) => number) => Object.fromEntries(channels.map((c) => [c.id, pick(c)]));
  return {
    budgetInr: extra?.budgetInr ?? view.campaigns.reduce((s, c) => s + c.budget, 0),
    weeks,
    capacity: extra?.capacity ?? 16,
    allocation,
    responseRate: map((c) => c.responseRate),
    qualRate: map((c) => c.qualRate),
    winRate: map((c) => c.winRate),
    costPerBrand: map((c) => c.costPerBrand),
    avgDeal: map((c) => c.avgDeal),
    collectionRate: extra?.collectionRate ?? view.assumptions.collectionRate,
    outstandingRecovery: extra?.outstandingRecovery ?? view.assumptions.outstandingRecovery,
    stageProbabilities: extra?.stageProbabilities ?? { ...view.assumptions.stageProbabilities },
    weeklyCapacity: extra?.weeklyCapacity ?? view.assumptions.weeklyOutreachCapacity,
  };
}

export function statusQuoAllocation(view: View, channels: ChannelInput[]): Record<string, number> {
  const budget = view.campaigns.reduce((s, c) => s + c.budget, 0);
  const alloc: Record<string, number> = {};
  for (const channel of channels) {
    const row = view.campaigns.find((c) => c.id === channel.id);
    alloc[channel.id] = budget > 0 && row ? row.budget / budget : 0;
  }
  return alloc;
}

export const THESIS_ALLOCATION: Record<string, number> = {
  SC02: 0.35,
  SC05: 0.3,
  SC04: 0.15,
  SC06: 0.1,
  "SC-VERTICAL": 0.1,
  SC01: 0,
  SC03: 0,
};

/** Existing open deals and new outreach are added once each. A deal already in the book is never also counted as incremental volume. */
export function runScenario(view: View, channels: ChannelInput[], params: ScenarioParams, cashTarget: number): ScenarioResult {
  const warnings: string[] = [];
  const names = new Map(channels.map((c) => [c.id, c]));
  let allocation = { ...params.allocation };
  const allocSum = Object.values(allocation).reduce((s, n) => s + (Number.isFinite(n) ? n : 0), 0);
  if (allocSum <= 0) {
    warnings.push("Allocation is empty, so the incremental plan spends nothing.");
  } else if (Math.abs(allocSum - 1) > 0.02) {
    allocation = Object.fromEntries(Object.entries(allocation).map(([k, v]) => [k, v / allocSum]));
    warnings.push("Allocation was normalised to 100%.");
  }

  const wanted = Object.entries(allocation).map(([id, share]) => {
    const cost = Math.max(1, params.costPerBrand[id] ?? 800);
    const brands = (params.budgetInr * share) / cost;
    return { id, brands, spend: params.budgetInr * share };
  });
  const cap = Math.max(0, params.weeks) * Math.max(0, params.weeklyCapacity);
  const wantedBrands = wanted.reduce((s, row) => s + row.brands, 0);
  const scale = wantedBrands > cap ? cap / wantedBrands : 1;
  if (params.weeks <= 0) warnings.push("No weeks left in the plan. Incremental brands are zero. Cash already in the book is unchanged.");
  else if (scale < 1) warnings.push(`Outreach is capped at ${Math.round(cap)} brands by sales capacity (${params.weeklyCapacity} a week × ${params.weeks} weeks). Budget alone would have reached more.`);

  let qualifiedPool = 0;
  const draft = wanted.map((row) => {
    const brands = row.brands * scale;
    const qualified = brands * clamp01(params.responseRate[row.id] ?? 0) * clamp01(params.qualRate[row.id] ?? 0);
    qualifiedPool += qualified;
    return { ...row, brands, qualified };
  });
  const capScale = qualifiedPool > params.capacity && params.capacity >= 0 ? params.capacity / qualifiedPool : 1;
  if (capScale < 1) warnings.push(`Qualified brands are capped at ${params.capacity} new opportunities, the stated sales capacity.`);

  const resultChannels = draft.map((row) => {
    const qualified = row.qualified * capScale;
    const wins = qualified * clamp01(params.winRate[row.id] ?? 0);
    const eligible = wins * Math.max(0, params.avgDeal[row.id] ?? 0);
    const collected = eligible * clamp01(params.collectionRate);
    const meta = names.get(row.id);
    if (row.brands > 0 || row.spend > 0) {
      if (meta && !meta.observed) warnings.push(`${meta.name} uses assumed rates. Nothing in the source book measures this channel.`);
      if (meta && meta.observed && meta.reached < 20) warnings.push(`${meta.name} is observed on only ${meta.reached} brands. The rate is directional.`);
    }
    return {
      id: row.id,
      name: meta?.name ?? row.id,
      observed: meta?.observed ?? false,
      brands: round1(row.brands),
      qualified: round1(qualified),
      wins: round1(wins),
      eligible: Math.round(eligible),
      collected: Math.round(collected),
      spend: Math.round(row.spend),
    };
  }).filter((row) => row.spend > 0 || row.brands > 0);

  const incrementalEligible = resultChannels.reduce((s, r) => s + r.eligible, 0);
  const incrementalCollected = resultChannels.reduce((s, r) => s + r.collected, 0);
  let weighted = 0;
  for (const opp of view.opportunities) {
    if (opp.support !== "cash" || !OPEN_STAGES.includes(opp.stage)) continue;
    weighted += opp.proposed * clamp01(params.stageProbabilities[opp.stage] ?? 0);
  }
  const existingProjected = Math.round(
    view.totals.collected +
      view.totals.outstanding * clamp01(params.outstandingRecovery) +
      view.totals.uninvoicedContracted * clamp01(params.collectionRate) +
      weighted * clamp01(params.collectionRate),
  );
  const totalProjected = existingProjected + incrementalCollected;
  return {
    channels: resultChannels,
    incrementalEligible,
    incrementalCollected,
    existingProjected,
    totalProjected,
    gapToTarget: cashTarget - totalProjected,
    touchesCapped: scale < 1,
    warnings: [...new Set(warnings)],
  };
}

export interface SensitivityRow {
  lever: string;
  low: number;
  base: number;
  high: number;
  swing: number;
}

export function sensitivity(view: View, channels: ChannelInput[], params: ScenarioParams, cashTarget: number): SensitivityRow[] {
  const base = runScenario(view, channels, params, cashTarget).totalProjected;
  const levers: { lever: string; apply: (factor: number) => ScenarioParams }[] = [
    { lever: "Acquisition budget", apply: (f) => ({ ...params, budgetInr: params.budgetInr * f }) },
    { lever: "Weeks remaining", apply: (f) => ({ ...params, weeks: params.weeks * f }) },
    { lever: "Response rate", apply: (f) => ({ ...params, responseRate: scaleMap(params.responseRate, f) }) },
    { lever: "Qualification rate", apply: (f) => ({ ...params, qualRate: scaleMap(params.qualRate, f) }) },
    { lever: "Win rate", apply: (f) => ({ ...params, winRate: scaleMap(params.winRate, f) }) },
    { lever: "Average deal size", apply: (f) => ({ ...params, avgDeal: scaleMap(params.avgDeal, f) }) },
    { lever: "Collection rate", apply: (f) => ({ ...params, collectionRate: params.collectionRate * f }) },
    { lever: "Sales capacity", apply: (f) => ({ ...params, capacity: params.capacity * f }) },
  ];
  return levers
    .map((lever) => {
      const low = runScenario(view, channels, lever.apply(0.8), cashTarget).totalProjected;
      const high = runScenario(view, channels, lever.apply(1.2), cashTarget).totalProjected;
      return { lever: lever.lever, low, base, high, swing: Math.abs(high - low) };
    })
    .sort((a, b) => b.swing - a.swing);
}

function scaleMap(map: Record<string, number>, factor: number): Record<string, number> {
  return Object.fromEntries(Object.entries(map).map(([k, v]) => [k, v * factor]));
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}
