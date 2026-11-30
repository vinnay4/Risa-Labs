import {
  CONTACT_EVENTS,
  DEFAULT_ASSUMPTIONS,
  NEGOTIATION_OR_LATER,
  POSITIVE_OUTCOMES,
  PROPOSAL_OR_LATER,
  RESPONSE_EVENTS,
} from "./defaults";
import { daysBetween, endOfDayMs, kolkataDate } from "./time";
import type {
  Assumptions,
  Filters,
  HistoryRow,
  Invoice,
  Payment,
  Qualification,
  QualificationRow,
  SourceClass,
  Stage,
  World,
} from "./types";
import { OPEN_STAGES } from "./types";

export interface AssembleOpts {
  sourceOnly?: boolean;
  /** Skip the week series and the prior-week comparison. Nested calls set this so snapshots cannot recurse. */
  lite?: boolean;
}

export interface MoneyState {
  invoiced: number;
  collected: number;
  outstanding: number;
  overdue: number;
  state: "none" | "draft" | "issued" | "partial" | "paid" | "overdue" | "cancelled" | "in_kind" | "unbilled";
}

export interface ResolvedOpp {
  id: string;
  name: string;
  brandId: string;
  brandName: string;
  industry: string;
  contactId: string | null;
  contactName: string | null;
  campaignId: string | null;
  campaignName: string | null;
  channel: string | null;
  support: "cash" | "in_kind";
  createdAt: number;
  stage: Stage;
  proposed: number;
  confirmed: number;
  ownerId: string | null;
  ownerName: string | null;
  stageSince: number;
  daysInStage: number;
  nextAction: string | null;
  nextActionDue: string | null;
  expectedClose: string | null;
  weighted: number;
  lastInteractionAt: number | null;
  reachedProposal: boolean;
  reachedNegotiation: boolean;
  everConfirmed: boolean;
  sourceClass: SourceClass;
  historySource: SourceClass;
  cash: MoneyState;
  risks: string[];
}

export interface ResolvedBrand {
  id: string;
  name: string;
  industry: string;
  ownerId: string;
  ownerName: string;
  createdAt: number;
  status: Qualification;
  statusSince: number | null;
  reason: string;
  campaignId: string | null;
  campaignName: string | null;
  sourceClass: SourceClass;
  contacts: number;
  contactNames: { id: string; name: string; title: string }[];
  attempts: number;
  contacted: boolean;
  responded: boolean;
  positive: boolean;
  meetings: number;
  lastInteractionAt: number | null;
  lastResponseAt: number | null;
  lastOutcome: string | null;
  opportunityIds: string[];
  proposed: number;
  confirmedCash: number;
  confirmedKind: number;
}

export interface CampaignStat {
  id: string;
  name: string;
  channel: string;
  objective: string;
  audience: string;
  ownerId: string;
  ownerName: string;
  status: string;
  budget: number;
  spend: number;
  targetQualified: number | null;
  targetOpportunities: number | null;
  targetValue: number | null;
  notes: string;
  budgetSource: SourceClass | null;
  plannedStart: number;
  plannedEnd: number;
  brandsReached: number;
  contactsReached: number;
  interactions: number;
  attempts: number;
  respondingBrands: number;
  positiveBrands: number;
  qualifiedBrands: number;
  opportunities: number;
  proposals: number;
  confirmed: number;
  confirmedCashDeals: number;
  lost: number;
  confirmedCash: number;
  confirmedInKind: number;
  collected: number;
  outstanding: number;
  costPerQualified: number | null;
  costPerConfirmed: number | null;
  cashPerRupee: number | null;
  caveat: string | null;
}

export interface FunnelStep {
  key: string;
  label: string;
  count: number;
  population: string;
  definition: string;
}

export interface WeeklyPoint {
  week: string;
  confirmedCash: number;
  confirmedCumulative: number;
  invoiced: number;
  collected: number;
  outstanding: number;
  qualified: number;
  partners: number;
}

export interface View {
  asOf: string;
  cutoff: number;
  sourceOnly: boolean;
  filters: Filters;
  historical: boolean;
  target: { qualified: number; partnerships: number; label: string; at: number } | null;
  cashTarget: number;
  stretchTarget: number;
  cashDeadline: string | null;
  brands: ResolvedBrand[];
  opportunities: ResolvedOpp[];
  campaigns: CampaignStat[];
  funnel: FunnelStep[];
  rates: { label: string; value: number | null; note: string }[];
  stages: { stage: Stage; count: number; proposed: number; confirmed: number; weighted: number }[];
  qualificationMix: { status: Qualification; count: number }[];
  totals: Totals;
  previous: Totals | null;
  weekly: WeeklyPoint[];
  waterfall: { key: string; label: string; value: number; kind: "add" | "sub" | "total"; tag: string }[];
  assumptions: Assumptions;
}

export interface Totals {
  brands: number;
  qualified: number;
  engaged: number;
  dormant: number;
  unqualified: number;
  unreviewed: number;
  partners: number;
  contractedCash: number;
  contractedInKind: number;
  confirmedCashDeals: number;
  confirmedInKindDeals: number;
  openCount: number;
  openProposedCash: number;
  weightedOpenCash: number;
  invoiced: number;
  collected: number;
  outstanding: number;
  overdue: number;
  uninvoicedContracted: number;
  projectedCash: number;
  projectedWithoutIncremental: number;
  attainment: number | null;
  observedCollection: number | null;
  coverage: number | null;
  gapToContract: number;
}

export function settle(invoice: Invoice, payments: Payment[], asOf: string): { collected: number; outstanding: number; overdue: number; active: boolean } {
  if (invoice.status === "draft" || invoice.status === "cancelled" || invoice.issueDate > asOf) {
    return { collected: 0, outstanding: 0, overdue: 0, active: false };
  }
  const collected = payments
    .filter((p) => p.invoiceId === invoice.id && p.status === "completed" && p.receiptDate <= asOf)
    .reduce((sum, p) => sum + p.amount, 0);
  const outstanding = Math.max(0, invoice.amount - collected);
  const overdue = outstanding > 0 && invoice.dueDate < asOf ? outstanding : 0;
  return { collected, outstanding, overdue, active: true };
}

function moneyFor(oppId: string, support: "cash" | "in_kind", stage: Stage, world: World, asOf: string, sourceOnly: boolean): MoneyState {
  if (support === "in_kind" || stage !== "partner_confirmed") {
    return { invoiced: 0, collected: 0, outstanding: 0, overdue: 0, state: support === "in_kind" && stage === "partner_confirmed" ? "in_kind" : "none" };
  }
  if (sourceOnly) return { invoiced: 0, collected: 0, outstanding: 0, overdue: 0, state: "unbilled" };
  const invoices = world.invoices.filter((i) => i.opportunityId === oppId);
  let invoiced = 0, collected = 0, outstanding = 0, overdue = 0, drafts = 0, cancelled = 0;
  for (const invoice of invoices) {
    if (invoice.status === "draft") { drafts += 1; continue; }
    if (invoice.status === "cancelled") { cancelled += 1; continue; }
    const settled = settle(invoice, world.payments, asOf);
    if (!settled.active) continue;
    invoiced += invoice.amount;
    collected += settled.collected;
    outstanding += settled.outstanding;
    overdue += settled.overdue;
  }
  let state: MoneyState["state"] = "unbilled";
  if (invoiced === 0 && drafts > 0) state = "draft";
  else if (invoiced === 0 && cancelled > 0) state = "cancelled";
  else if (invoiced === 0) state = "unbilled";
  else if (outstanding === 0) state = "paid";
  else if (overdue > 0) state = collected > 0 ? "overdue" : "overdue";
  else if (collected > 0) state = "partial";
  else state = "issued";
  return { invoiced, collected, outstanding, overdue, state };
}

function latestBy<T extends { at: number; seq: number }>(rows: T[]): T | undefined {
  let best: T | undefined;
  for (const row of rows) {
    if (!best || row.at > best.at || (row.at === best.at && row.seq > best.seq)) best = row;
  }
  return best;
}

function stageEntered(rows: HistoryRow[], stage: Stage): number {
  const sorted = rows.slice().sort((a, b) => a.at - b.at || a.seq - b.seq);
  let at = sorted[sorted.length - 1]?.at ?? 0;
  for (let i = sorted.length - 1; i >= 0; i--) {
    if (sorted[i].stage !== stage) break;
    at = sorted[i].at;
  }
  return at;
}

export function assemble(world: World, filters: Filters, opts: AssembleOpts = {}): View {
  const sourceOnly = opts.sourceOnly === true;
  const cutoff = endOfDayMs(filters.asOf);
  const assumptions = world.assumptions ?? DEFAULT_ASSUMPTIONS;
  const team = new Map(world.team.map((m) => [m.id, m.name]));
  const campaignName = new Map(world.campaigns.map((c) => [c.id, c]));

  const quals = new Map<string, QualificationRow[]>();
  for (const row of world.qualifications) {
    if (row.at > cutoff) continue;
    if (sourceOnly && row.sourceClass !== "SOURCE") continue;
    const list = quals.get(row.brandId) ?? [];
    list.push(row);
    quals.set(row.brandId, list);
  }
  const history = new Map<string, HistoryRow[]>();
  for (const row of world.history) {
    if (row.at > cutoff) continue;
    if (sourceOnly && row.sourceClass !== "SOURCE") continue;
    const list = history.get(row.opportunityId) ?? [];
    list.push(row);
    history.set(row.opportunityId, list);
  }

  const interactions = world.interactions.filter((row) => row.at <= cutoff && (!sourceOnly || row.sourceClass === "SOURCE"));
  const inWindow = (at: number) => {
    const day = kolkataDate(at);
    if (filters.from && day < filters.from) return false;
    if (filters.to && day > filters.to) return false;
    return true;
  };
  const windowed = interactions.filter((row) => inWindow(row.at));

  const brandInteractions = new Map<string, typeof interactions>();
  for (const row of interactions) {
    const list = brandInteractions.get(row.brandId) ?? [];
    list.push(row);
    brandInteractions.set(row.brandId, list);
  }

  const brands: ResolvedBrand[] = [];
  for (const brand of world.brands) {
    if (brand.createdAt > cutoff) continue;
    if (sourceOnly && brand.sourceClass !== "SOURCE") continue;
    const versions = quals.get(brand.id) ?? [];
    const latest = latestBy(versions);
    const status = latest?.status ?? "unreviewed";
    const touches = brandInteractions.get(brand.id) ?? [];
    const contacts = world.contacts.filter((c) => c.brandId === brand.id && c.createdAt <= cutoff);
    const attempts = new Set(touches.map((t) => t.attemptId).filter(Boolean));
    const responses = touches.filter((t) => RESPONSE_EVENTS.has(t.eventType));
    const last = touches.reduce<(typeof touches)[number] | null>((best, row) => (!best || row.at > best.at ? row : best), null);
    const lastResponse = responses.reduce<(typeof responses)[number] | null>((best, row) => (!best || row.at > best.at ? row : best), null);
    brands.push({
      id: brand.id,
      name: brand.name,
      industry: brand.industry,
      ownerId: brand.ownerId,
      ownerName: team.get(brand.ownerId) ?? brand.ownerId,
      createdAt: brand.createdAt,
      status,
      statusSince: latest?.at ?? null,
      reason: latest?.reason ?? "No qualification version on or before this date.",
      campaignId: latest?.campaignId ?? null,
      campaignName: latest?.campaignId ? campaignName.get(latest.campaignId)?.name ?? latest.campaignId : null,
      sourceClass: latest?.sourceClass ?? brand.sourceClass,
      contacts: contacts.length,
      contactNames: contacts.map((c) => ({ id: c.id, name: c.name, title: c.title })),
      attempts: attempts.size,
      contacted: touches.some((t) => CONTACT_EVENTS.has(t.eventType)),
      responded: responses.length > 0,
      positive: touches.some((t) => POSITIVE_OUTCOMES.has(t.outcome)),
      meetings: touches.filter((t) => t.eventType === "meeting_held").length,
      lastInteractionAt: last?.at ?? null,
      lastResponseAt: lastResponse?.at ?? null,
      lastOutcome: lastResponse?.outcome ?? null,
      opportunityIds: [],
      proposed: 0,
      confirmedCash: 0,
      confirmedKind: 0,
    });
  }
  const brandById = new Map(brands.map((b) => [b.id, b]));

  const opportunities: ResolvedOpp[] = [];
  for (const opp of world.opportunities) {
    if (opp.createdAt > cutoff) continue;
    if (sourceOnly && opp.sourceClass !== "SOURCE") continue;
    const versions = history.get(opp.id) ?? [];
    const latest = latestBy(versions);
    if (!latest) continue;
    const brand = brandById.get(opp.brandId);
    const stage = latest.stage;
    const confirmed = stage === "partner_confirmed" ? latest.confirmed : 0;
    const proposed = latest.proposed;
    const open = OPEN_STAGES.includes(stage);
    const probability = assumptions.stageProbabilities[stage] ?? 0;
    const weighted = open ? Math.round(proposed * probability) : 0;
    const entered = stageEntered(versions, stage);
    const days = Math.max(0, daysBetween(kolkataDate(entered), filters.asOf));
    const contact = world.contacts.find((c) => c.id === opp.contactId);
    const camp = opp.campaignId ? campaignName.get(opp.campaignId) : undefined;
    const cash = moneyFor(opp.id, opp.support, stage, world, filters.asOf, sourceOnly);
    const stall = open ? assumptions.stallDays[stage as keyof Assumptions["stallDays"]] : undefined;
    const risks: string[] = [];
    if (stall != null && days >= stall) risks.push("stale");
    if (open && !opp.nextAction) risks.push("no_next_step");
    if (open && !latest.ownerId) risks.push("no_owner");
    if (stage === "negotiating" && proposed >= assumptions.highValueInr && risks.includes("stale")) risks.push("high_value");
    if (cash.overdue > 0) risks.push("overdue_cash");
    const resolved: ResolvedOpp = {
      id: opp.id,
      name: opp.name,
      brandId: opp.brandId,
      brandName: brand?.name ?? opp.brandId,
      industry: brand?.industry ?? "",
      contactId: opp.contactId,
      contactName: contact?.name ?? null,
      campaignId: opp.campaignId,
      campaignName: camp?.name ?? null,
      channel: camp?.channel ?? null,
      support: opp.support,
      createdAt: opp.createdAt,
      stage,
      proposed,
      confirmed,
      ownerId: latest.ownerId,
      ownerName: latest.ownerId ? team.get(latest.ownerId) ?? latest.ownerId : null,
      stageSince: entered,
      daysInStage: days,
      nextAction: opp.nextAction,
      nextActionDue: opp.nextActionDue,
      expectedClose: opp.expectedClose,
      weighted,
      lastInteractionAt: brand?.lastInteractionAt ?? null,
      reachedProposal: versions.some((v) => PROPOSAL_OR_LATER.has(v.stage)),
      reachedNegotiation: versions.some((v) => NEGOTIATION_OR_LATER.has(v.stage)),
      everConfirmed: versions.some((v) => v.stage === "partner_confirmed"),
      sourceClass: opp.sourceClass,
      historySource: latest.sourceClass,
      cash,
      risks,
    };
    opportunities.push(resolved);
    if (brand) {
      brand.opportunityIds.push(opp.id);
      brand.proposed += proposed;
      if (stage === "partner_confirmed" && opp.support === "cash") brand.confirmedCash += confirmed;
      if (stage === "partner_confirmed" && opp.support === "in_kind") brand.confirmedKind += confirmed;
    }
  }

  const oppInScope = (opp: ResolvedOpp, ignoreStage = false) => {
    if (filters.campaignId && opp.campaignId !== filters.campaignId) return false;
    if (filters.industry && opp.industry !== filters.industry) return false;
    if (filters.ownerId && opp.ownerId !== filters.ownerId) return false;
    if (filters.support && opp.support !== filters.support) return false;
    if (!ignoreStage && filters.stage && opp.stage !== filters.stage) return false;
    return true;
  };
  const brandInScope = (brand: ResolvedBrand) => {
    if (filters.industry && brand.industry !== filters.industry) return false;
    if (filters.ownerId && brand.ownerId !== filters.ownerId) return false;
    if (filters.campaignId) {
      const touched = (brandInteractions.get(brand.id) ?? []).some((row) => row.campaignId === filters.campaignId);
      const sourced = brand.campaignId === filters.campaignId;
      const owns = opportunities.some((opp) => opp.brandId === brand.id && opp.campaignId === filters.campaignId);
      if (!touched && !sourced && !owns) return false;
    }
    return true;
  };

  const scopedBrands = brands.filter(brandInScope);
  const scopedOpps = opportunities.filter((opp) => oppInScope(opp));
  const funnelOpps = opportunities.filter((opp) => oppInScope(opp, true));

  const activityBrands = new Set<string>();
  const responding = new Set<string>();
  for (const row of windowed) {
    const brand = brandById.get(row.brandId);
    if (!brand || !brandInScope(brand)) continue;
    if (filters.campaignId && row.campaignId !== filters.campaignId) continue;
    if (CONTACT_EVENTS.has(row.eventType)) activityBrands.add(row.brandId);
    if (RESPONSE_EVENTS.has(row.eventType)) responding.add(row.brandId);
  }
  // Stocks use the full as-of book. The date range is reported separately and does not shrink these counts.
  void activityBrands;
  void responding;

  const happened = (brand: ResolvedBrand, events: Set<string>) =>
    (brandInteractions.get(brand.id) ?? []).some(
      (row) => events.has(row.eventType) && (!filters.campaignId || row.campaignId === filters.campaignId),
    );
  const contactedBrands = scopedBrands.filter((b) => happened(b, CONTACT_EVENTS));
  const respondedBrands = scopedBrands.filter((b) => happened(b, RESPONSE_EVENTS));
  const qualifiedBrands = scopedBrands.filter(
    (b) => b.status === "qualified" && (!filters.campaignId || b.campaignId === filters.campaignId),
  );

  const funnel: FunnelStep[] = [
    { key: "researched", label: "Brands researched", count: scopedBrands.length, population: "brands", definition: "Brands that existed on the snapshot date, inside the brand filters." },
    { key: "contacted", label: "Contacted brands", count: contactedBrands.length, population: "brands", definition: "Distinct brands with an outreach, an introduction, or an inbound submission. Deliveries are not a second brand." },
    { key: "responded", label: "Brands that responded", count: respondedBrands.length, population: "brands", definition: "Distinct brands with a reply, a held meeting, an introduction, or an inbound submission. This is not the qualification status Engaged." },
    { key: "qualified", label: "Qualified brands", count: qualifiedBrands.length, population: "brands", definition: "Brands whose latest qualification version on this date is qualified. A positive reply is not enough." },
    { key: "opportunities", label: "Opportunities created", count: funnelOpps.length, population: "opportunities", definition: "Partner opportunities that existed on this date. One brand can hold more than one." },
    { key: "proposals", label: "Proposals reached", count: funnelOpps.filter((o) => o.reachedProposal).length, population: "opportunities", definition: "Opportunities whose history reached proposal sent or any later stage, including those later lost or withdrawn." },
    { key: "negotiating", label: "Reached negotiation", count: funnelOpps.filter((o) => o.reachedNegotiation).length, population: "opportunities", definition: "Opportunities whose history reached negotiating, confirmed, lost or withdrawn." },
    { key: "confirmed", label: "Confirmed now", count: funnelOpps.filter((o) => o.stage === "partner_confirmed").length, population: "opportunities", definition: "Opportunities whose latest stage is partner confirmed. A partnership that was later withdrawn is not counted." },
    { key: "collected", label: "Deals with cash in", count: funnelOpps.filter((o) => o.cash.collected > 0).length, population: "simulated receipts", definition: "Confirmed cash deals with at least one completed payment on or before this date. In-kind and failed payments are excluded. Receipts are simulated." },
  ];

  const ratio = (num: number, den: number) => (den > 0 ? num / den : null);
  const rates = [
    { label: "Contacted / researched", value: ratio(funnel[1].count, funnel[0].count), note: "Both counts are brands." },
    { label: "Responded / contacted", value: ratio(funnel[2].count, funnel[1].count), note: "Both counts are brands. A response is not a qualification." },
    { label: "Qualified / responded", value: ratio(funnel[3].count, funnel[2].count), note: "Both counts are brands." },
    { label: "Opportunities / qualified brand", value: ratio(funnel[4].count, funnel[3].count), note: "Crosses from brands to opportunities, so this is a ratio, not a conversion rate. One brand can have two opportunities." },
    { label: "Proposal / opportunity", value: ratio(funnel[5].count, funnel[4].count), note: "Both counts are opportunities. Cumulative reach, not the current stage." },
    { label: "Confirmed now / opportunities", value: ratio(funnel[7].count, funnel[4].count), note: "Current confirmed partnerships divided by opportunities created. Lost and withdrawn stay in the denominator." },
  ];

  const stages = (["prospecting", "contacted", "proposal_sent", "negotiating", "partner_confirmed", "lost", "withdrawn"] as Stage[]).map((stage) => {
    const rows = scopedOpps.filter((o) => o.stage === stage);
    return {
      stage,
      count: rows.length,
      proposed: rows.reduce((s, o) => s + o.proposed, 0),
      confirmed: rows.reduce((s, o) => s + o.confirmed, 0),
      weighted: rows.reduce((s, o) => s + (o.support === "cash" ? o.weighted : 0), 0),
    };
  });

  const qualificationMix = (["qualified", "engaged", "unreviewed", "dormant", "unqualified"] as Qualification[]).map((status) => ({
    status,
    count: scopedBrands.filter((b) => b.status === status).length,
  }));

  const campaigns = campaignStats(world, filters, scopedBrands, funnelOpps, brandInteractions, windowed, team, sourceOnly);
  const totals = totalsOf(scopedBrands, scopedOpps, assumptions, goalOf(world));
  const previousAsOf = previousDate(filters.asOf, world.event.historyStart);
  const previous = !opts.lite && previousAsOf
    ? assemble(world, { ...filters, asOf: previousAsOf }, { ...opts, lite: true }).totals
    : null;
  const weekly = opts.lite ? [] : weeklySeries(world, filters, opts, scopedOpps);
  const waterfall = waterfallOf(totals);

  const target = targetAt(world, cutoff);
  return {
    asOf: filters.asOf,
    cutoff,
    sourceOnly,
    filters,
    historical: filters.asOf < world.event.historyEnd,
    target,
    cashTarget: goalOf(world).target,
    stretchTarget: goalOf(world).stretch ?? goalOf(world).target,
    cashDeadline: goalOf(world).deadline,
    brands: scopedBrands.sort((a, b) => a.name.localeCompare(b.name)),
    opportunities: scopedOpps.sort((a, b) => b.proposed - a.proposed || a.name.localeCompare(b.name)),
    campaigns,
    funnel,
    rates,
    stages,
    qualificationMix,
    totals,
    previous,
    weekly,
    waterfall,
    assumptions,
  };
}

function goalOf(world: World): { target: number; stretch: number | null; deadline: string | null } {
  const goal = world.goals.find((g) => g.key === "cash_collected");
  return { target: goal?.target ?? 0, stretch: goal?.stretch ?? null, deadline: goal?.deadline ?? null };
}

function targetAt(world: World, cutoff: number): View["target"] {
  const rows = world.targets.filter((t) => t.at <= cutoff).sort((a, b) => a.at - b.at);
  const latest = rows[rows.length - 1];
  return latest ? { qualified: latest.qualified, partnerships: latest.partnerships, label: latest.label, at: latest.at } : null;
}

function totalsOf(brands: ResolvedBrand[], opps: ResolvedOpp[], assumptions: Assumptions, goal: { target: number }): Totals {
  const countStatus = (status: Qualification) => brands.filter((b) => b.status === status).length;
  const confirmed = opps.filter((o) => o.stage === "partner_confirmed");
  const cashDeals = confirmed.filter((o) => o.support === "cash");
  const kindDeals = confirmed.filter((o) => o.support === "in_kind");
  const open = opps.filter((o) => OPEN_STAGES.includes(o.stage) && o.support === "cash");
  const contractedCash = cashDeals.reduce((s, o) => s + o.confirmed, 0);
  const contractedInKind = kindDeals.reduce((s, o) => s + o.confirmed, 0);
  const invoiced = opps.reduce((s, o) => s + o.cash.invoiced, 0);
  const collected = opps.reduce((s, o) => s + o.cash.collected, 0);
  const outstanding = opps.reduce((s, o) => s + o.cash.outstanding, 0);
  const overdue = opps.reduce((s, o) => s + o.cash.overdue, 0);
  const weightedOpenCash = open.reduce((s, o) => s + o.weighted, 0);
  const uninvoiced = Math.max(0, contractedCash - invoiced);
  const projected =
    collected +
    outstanding * assumptions.outstandingRecovery +
    uninvoiced * assumptions.collectionRate +
    weightedOpenCash * assumptions.collectionRate;
  const gap = Math.max(0, goal.target - contractedCash);
  return {
    brands: brands.length,
    qualified: countStatus("qualified"),
    engaged: countStatus("engaged"),
    dormant: countStatus("dormant"),
    unqualified: countStatus("unqualified"),
    unreviewed: countStatus("unreviewed"),
    partners: confirmed.length,
    contractedCash,
    contractedInKind,
    confirmedCashDeals: cashDeals.length,
    confirmedInKindDeals: kindDeals.length,
    openCount: open.length,
    openProposedCash: open.reduce((s, o) => s + o.proposed, 0),
    weightedOpenCash,
    invoiced,
    collected,
    outstanding,
    overdue,
    uninvoicedContracted: uninvoiced,
    projectedCash: Math.round(projected),
    projectedWithoutIncremental: Math.round(projected),
    attainment: goal.target > 0 ? collected / goal.target : null,
    observedCollection: invoiced > 0 ? collected / invoiced : null,
    coverage: gap > 0 ? weightedOpenCash / gap : null,
    gapToContract: gap,
  };
}

function campaignStats(
  world: World,
  filters: Filters,
  brands: ResolvedBrand[],
  opps: ResolvedOpp[],
  brandInteractions: Map<string, World["interactions"]>,
  windowed: World["interactions"],
  team: Map<string, string>,
  sourceOnly: boolean,
): CampaignStat[] {
  const brandSet = new Set(brands.map((b) => b.id));
  return world.campaigns
    .filter((c) => !filters.campaignId || c.id === filters.campaignId)
    .filter((c) => c.createdAt <= endOfDayMs(filters.asOf))
    .map((c) => {
      const budget = world.budgets.find((b) => b.campaignId === c.id);
      const spend = sourceOnly
        ? 0
        : world.spends.filter((s) => s.campaignId === c.id && s.spentOn <= filters.asOf).reduce((sum, s) => sum + s.amount, 0);
      const touches = windowed.filter((row) => row.campaignId === c.id && brandSet.has(row.brandId));
      const reached = new Set(touches.map((t) => t.brandId));
      const contacts = new Set(touches.map((t) => t.contactId).filter(Boolean));
      const attempts = new Set(touches.map((t) => t.attemptId).filter(Boolean));
      const responding = new Set(touches.filter((t) => RESPONSE_EVENTS.has(t.eventType)).map((t) => t.brandId));
      const positive = new Set(touches.filter((t) => POSITIVE_OUTCOMES.has(t.outcome)).map((t) => t.brandId));
      const qualified = brands.filter((b) => b.status === "qualified" && b.campaignId === c.id).length;
      const mine = opps.filter((o) => o.campaignId === c.id);
      const confirmed = mine.filter((o) => o.stage === "partner_confirmed");
      const confirmedCash = confirmed.filter((o) => o.support === "cash").reduce((s, o) => s + o.confirmed, 0);
      const confirmedKind = confirmed.filter((o) => o.support === "in_kind").reduce((s, o) => s + o.confirmed, 0);
      const collected = mine.reduce((s, o) => s + o.cash.collected, 0);
      const outstanding = mine.reduce((s, o) => s + o.cash.outstanding, 0);
      let caveat: string | null = null;
      if (reached.size < 15) caveat = `${reached.size} brands reached. Rates on a base this small are directional, not a stable conversion.`;
      else if (confirmed.length < 3) caveat = "Few confirmed partnerships. Do not read the cash per rupee as a cost curve.";
      void brandInteractions;
      return {
        id: c.id,
        name: c.name,
        channel: c.channel,
        objective: c.objective,
        audience: c.audience,
        ownerId: budget?.ownerId || c.ownerId,
        ownerName: team.get(budget?.ownerId || c.ownerId) ?? c.ownerId,
        status: budget?.status ?? "active",
        budget: sourceOnly ? 0 : budget?.budgetInr ?? 0,
        spend,
        targetQualified: budget?.targetQualified ?? null,
        targetOpportunities: budget?.targetOpportunities ?? null,
        targetValue: budget?.targetValue ?? null,
        notes: budget?.notes ?? "",
        budgetSource: budget?.sourceClass ?? null,
        plannedStart: c.plannedStart,
        plannedEnd: c.plannedEnd,
        brandsReached: reached.size,
        contactsReached: contacts.size,
        interactions: touches.length,
        attempts: attempts.size,
        respondingBrands: responding.size,
        positiveBrands: positive.size,
        qualifiedBrands: qualified,
        opportunities: mine.length,
        proposals: mine.filter((o) => o.reachedProposal).length,
        confirmed: confirmed.length,
        confirmedCashDeals: confirmed.filter((o) => o.support === "cash").length,
        lost: mine.filter((o) => o.stage === "lost" || o.stage === "withdrawn").length,
        confirmedCash,
        confirmedInKind: confirmedKind,
        collected,
        outstanding,
        costPerQualified: qualified > 0 && spend > 0 ? Math.round(spend / qualified) : null,
        costPerConfirmed: confirmed.length > 0 && spend > 0 ? Math.round(spend / confirmed.length) : null,
        cashPerRupee: spend > 0 ? confirmedCash / spend : null,
        caveat,
      };
    })
    .sort((a, b) => b.confirmedCash - a.confirmedCash || b.qualifiedBrands - a.qualifiedBrands);
}

function previousDate(asOf: string, historyStart: string): string | null {
  const [y, m, d] = asOf.split("-").map(Number);
  const prior = new Date(Date.UTC(y, m - 1, d - 7)).toISOString().slice(0, 10);
  return prior < historyStart ? null : prior;
}

function waterfallOf(totals: Totals): View["waterfall"] {
  const weighted = totals.weightedOpenCash;
  const eligible = totals.contractedCash + weighted;
  const gap = Math.max(0, eligible - totals.projectedWithoutIncremental);
  return [
    { key: "contracted", label: "Confirmed cash value", value: totals.contractedCash, kind: "total", tag: "Source value, not a receipt" },
    { key: "weighted", label: "Weighted open cash pipeline", value: weighted, kind: "add", tag: "Modelled" },
    { key: "eligible", label: "Expected cash-eligible", value: eligible, kind: "total", tag: "Modelled" },
    { key: "haircut", label: "Not expected to be collected", value: gap, kind: "sub", tag: "Assumption" },
    { key: "expected", label: "Expected cash collected", value: totals.projectedWithoutIncremental, kind: "total", tag: "Modelled" },
  ];
}

function weeklySeries(world: World, filters: Filters, opts: AssembleOpts, scopedNow: ResolvedOpp[]): WeeklyPoint[] {
  const points: WeeklyPoint[] = [];
  let cursor = world.event.historyStart;
  let prev = "0000-01-01";
  let priorCash = 0;
  const scopedIds = () => new Set(scopedNow.map((o) => o.id));
  while (cursor <= filters.asOf) {
    const snap = assemble(world, { ...filters, asOf: cursor, from: "", to: "" }, { ...opts, lite: true });
    const ids = filters.stage || filters.support || filters.ownerId || filters.campaignId || filters.industry ? new Set(snap.opportunities.map((o) => o.id)) : scopedIds();
    const end = cursor;
    const invoiced = world.invoices
      .filter((i) => i.status === "issued" && ids.has(i.opportunityId) && i.issueDate > prev && i.issueDate <= end)
      .reduce((s, i) => s + i.amount, 0);
    const invoiceIds = new Set(world.invoices.filter((i) => ids.has(i.opportunityId)).map((i) => i.id));
    const collected = world.payments
      .filter((p) => p.status === "completed" && invoiceIds.has(p.invoiceId) && p.receiptDate > prev && p.receiptDate <= end)
      .reduce((s, p) => s + p.amount, 0);
    points.push({
      week: end,
      confirmedCash: snap.totals.contractedCash - priorCash,
      confirmedCumulative: snap.totals.contractedCash,
      invoiced,
      collected,
      outstanding: snap.totals.outstanding,
      qualified: snap.totals.qualified,
      partners: snap.totals.partners,
    });
    priorCash = snap.totals.contractedCash;
    prev = end;
    const next = nextWeek(end);
    if (next <= end) break;
    cursor = next > filters.asOf && end < filters.asOf ? filters.asOf : next;
    if (end === filters.asOf) break;
    if (points.length > 40) break;
  }
  return points;
}

function nextWeek(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + 7)).toISOString().slice(0, 10);
}

export function positionBrief(view: View): string[] {
  const t = view.totals;
  const target = view.target;
  const lines = [
    `${view.sourceOnly ? "Source pack" : "Books"} as of ${view.asOf}: ${t.qualified} brands are qualified${target ? ` against a ${target.label.toLowerCase()} of ${target.qualified}` : ""}, and ${t.partners} partnerships are confirmed${target ? ` against ${target.partnerships}` : ""}.`,
    `Confirmed cash value is ${rupee(t.contractedCash)} across ${t.confirmedCashDeals} deals. In-kind partnerships add ${rupee(t.contractedInKind)} and are not cash.`,
  ];
  if (!view.sourceOnly) {
    lines.push(
      `The simulated ledger has collected ${rupee(t.collected)}. ${rupee(t.outstanding)} is still outstanding${t.overdue ? `, of which ${rupee(t.overdue)} is overdue` : ""}. None of those receipts are in the source workbook.`,
    );
  } else {
    lines.push("The source workbook has no bank receipts, so cash collected cannot be read from it.");
  }
  lines.push(
    `Open cash proposals total ${rupee(t.openProposedCash)}. Weighted by the stage assumptions they are ${rupee(t.weightedOpenCash)}. ${
      t.coverage == null ? "There is no remaining gap to the cash planning target on contracted value." : `That is ${t.coverage.toFixed(1)}× coverage of the ${rupee(t.gapToContract)} gap between contracted cash and the ${rupee(view.cashTarget)} planning target.`
    }`,
  );
  return lines;
}

function rupee(value: number): string {
  return `₹${Math.round(value).toLocaleString("en-IN")}`;
}

export function delta(current: number, previous: number | null | undefined): number | null {
  if (previous == null) return null;
  return current - previous;
}
