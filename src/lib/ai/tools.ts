import { diffSnapshots } from "../domain/diff";
import { readExperiment } from "../domain/experiments";
import { buildRadar } from "../domain/radar";
import { observedChannels, paramsFrom, runScenario, type ScenarioResult } from "../domain/scenario";
import { EMPTY_FILTERS, OPEN_STAGES, type Filters, type World } from "../domain/types";
import { assemble, positionBrief, type View } from "../domain/view";
import { inr } from "../format";

export interface ProposalDraft {
  kind: "create_tasks" | "update_budget" | "update_opportunity";
  title: string;
  rationale: string;
  payload: Record<string, unknown>;
  preview: { label: string; value: string }[];
}

export interface ToolCtx {
  world: World;
  filters: Filters;
  proposals: ProposalDraft[];
}

export interface ToolSpec {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

const DATE = { type: "string", description: "Calendar date YYYY-MM-DD in Asia/Kolkata. Omit to use the date the user is looking at." };

export const TOOL_SPECS: ToolSpec[] = [
  { name: "get_dashboard_metrics", description: "Current commercial position: qualified brands, partnerships, contracted cash, simulated collections, weighted pipeline, targets and the planning gap. Use this before stating any headline number.", parameters: { type: "object", properties: { as_of: DATE } } },
  { name: "get_campaign_performance", description: "Per-campaign unique brands, responses, qualified brands, opportunities, confirmed cash and in-kind, spend and cost ratios. Counts are brands, not interaction events. Association is not causation.", parameters: { type: "object", properties: { as_of: DATE, campaign_id: { type: "string" } } } },
  { name: "get_pipeline_summary", description: "Opportunity counts and proposed value by current stage. Lost and withdrawn are excluded from the open pipeline.", parameters: { type: "object", properties: { as_of: DATE, stage: { type: "string" } } } },
  { name: "get_opportunity_details", description: "One opportunity: stage history, value, owner, cash ledger and tasks.", parameters: { type: "object", properties: { opportunity_id: { type: "string" } }, required: ["opportunity_id"] } },
  { name: "get_brand_history", description: "One brand: qualification history, contacts, interactions and opportunities.", parameters: { type: "object", properties: { brand_id: { type: "string" }, brand_name: { type: "string" } } } },
  { name: "get_cash_collection_summary", description: "Separates contracted cash, in-kind, invoiced, collected and outstanding. Says clearly what is simulated.", parameters: { type: "object", properties: { as_of: DATE } } },
  { name: "get_receivables", description: "Open invoices and outstanding amounts.", parameters: { type: "object", properties: { as_of: DATE } } },
  { name: "get_overdue_invoices", description: "Invoices with an outstanding balance past the due date, as of the snapshot.", parameters: { type: "object", properties: { as_of: DATE } } },
  { name: "get_stalled_opportunities", description: "Open opportunities with no recorded interaction in the last N days, or sitting in stage longer than N days.", parameters: { type: "object", properties: { as_of: DATE, threshold_days: { type: "number" } } } },
  { name: "get_task_summary", description: "Task counts by status and the overdue list.", parameters: { type: "object", properties: { as_of: DATE } } },
  { name: "get_historical_snapshot", description: "Rebuild the books at the end of a date. Does not use records from later days.", parameters: { type: "object", properties: { date: DATE }, required: ["date"] } },
  { name: "compare_snapshots", description: "What changed in qualification and pipeline stage between two dates.", parameters: { type: "object", properties: { date_a: DATE, date_b: DATE }, required: ["date_a", "date_b"] } },
  { name: "run_growth_scenario", description: "Deterministic scenario. Existing open deals are not counted again as new volume. Rates come from the books unless an override is passed.", parameters: { type: "object", properties: { as_of: DATE, weeks: { type: "number" }, budget_change_pct: { type: "number", description: "For example -30 to cut the acquisition budget by 30 percent." }, shift_amount_inr: { type: "number" }, shift_to: { type: "string", description: "Campaign id or 'warm'." } } } },
  { name: "get_experiment_results", description: "Experiment definition, sample, Wilson interval and the scale / iterate / stop / inconclusive recommendation.", parameters: { type: "object", properties: { experiment_id: { type: "string" } } } },
  { name: "get_recommended_actions", description: "Growth Radar items grounded in the current books, with confidence.", parameters: { type: "object", properties: { as_of: DATE } } },
  { name: "propose_task_creation", description: "Propose tasks. Does not create them. The user must approve.", parameters: { type: "object", properties: { tasks: { type: "array", items: { type: "object" } } }, required: ["tasks"] } },
  { name: "propose_opportunity_update", description: "Propose a stage, value or next-action change. Does not apply it.", parameters: { type: "object", properties: { opportunity_id: { type: "string" }, stage: { type: "string" }, proposed: { type: "number" }, next_action: { type: "string" } }, required: ["opportunity_id"] } },
  { name: "propose_budget_change", description: "Propose a new absolute campaign budget in rupees. Does not apply it.", parameters: { type: "object", properties: { campaign_id: { type: "string" }, budget_inr: { type: "number" } }, required: ["campaign_id", "budget_inr"] } },
];

function viewAt(ctx: ToolCtx, asOf?: string, extra?: Partial<Filters>): View {
  return assemble(ctx.world, { ...ctx.filters, ...(asOf ? { asOf } : {}), from: "", to: "", ...extra }, { lite: true });
}

function metrics(view: View) {
  const t = view.totals;
  return {
    asOf: view.asOf,
    basis: "Latest eligible record on or before the end of this date in Asia/Kolkata.",
    qualifiedBrands: t.qualified,
    qualifiedTarget: view.target?.qualified ?? null,
    targetLabel: view.target?.label ?? null,
    confirmedPartnerships: t.partners,
    partnershipTarget: view.target?.partnerships ?? null,
    contractedCashInr: t.contractedCash,
    contractedCashDeals: t.confirmedCashDeals,
    contractedInKindInr: t.contractedInKind,
    contractedInKindDeals: t.confirmedInKindDeals,
    openCashProposedInr: t.openProposedCash,
    weightedOpenCashInr: t.weightedOpenCash,
    stageProbabilities: view.assumptions.stageProbabilities,
    invoicedInr: t.invoiced,
    cashCollectedInr: t.collected,
    outstandingInr: t.outstanding,
    overdueInr: t.overdue,
    cashCollectedIs: "Sum of completed payments on issued invoices. The source workbook has no bank receipts. Every invoice and payment in this workspace is labelled SIMULATED or entered by the user.",
    projectedCashInr: t.projectedCash,
    planningTargetInr: view.cashTarget,
    stretchTargetInr: view.stretchTarget,
    planningTargetIs: "A workspace assumption, not a figure from the source workbook.",
    attainment: t.attainment,
    coverageOfGap: t.coverage,
    gapToPlanningTargetInr: t.gapToContract,
    observedCollectionRate: t.observedCollection,
    brief: positionBrief(view),
  };
}

function campaignRow(row: View["campaigns"][number]) {
  return {
    id: row.id,
    name: row.name,
    channel: row.channel,
    status: row.status,
    brandsReached: row.brandsReached,
    contactsReached: row.contactsReached,
    interactions: row.interactions,
    respondingBrands: row.respondingBrands,
    positiveReplyBrands: row.positiveBrands,
    qualifiedBrands: row.qualifiedBrands,
    opportunities: row.opportunities,
    proposalsReached: row.proposals,
    confirmedPartnerships: row.confirmed,
    confirmedCashInr: row.confirmedCash,
    confirmedInKindInr: row.confirmedInKind,
    cashCollectedInr: row.collected,
    budgetInr: row.budget,
    spendInr: row.spend,
    budgetAndSpendAre: "SIMULATED management figures. The source workbook has no campaign cost.",
    costPerQualifiedBrandInr: row.costPerQualified,
    costPerConfirmedPartnershipInr: row.costPerConfirmed,
    reportedCashPerRupeeSpent: row.cashPerRupee,
    caveat: row.caveat,
  };
}

export function executeTool(name: string, args: Record<string, unknown>, ctx: ToolCtx): unknown {
  const asOf = typeof args.as_of === "string" ? args.as_of : typeof args.date === "string" ? args.date : ctx.filters.asOf;
  try {
    switch (name) {
      case "get_dashboard_metrics":
        return metrics(viewAt(ctx, asOf));
      case "get_campaign_performance": {
        const view = viewAt(ctx, asOf, { campaignId: typeof args.campaign_id === "string" ? args.campaign_id : "" });
        return {
          asOf,
          population: "Unique brands, except the interactions field, which counts events. A positive reply is not a qualified brand. Campaign association is observational.",
          campaigns: view.campaigns.map(campaignRow),
        };
      }
      case "get_pipeline_summary": {
        const stage = typeof args.stage === "string" ? args.stage : "";
        const view = viewAt(ctx, asOf, { stage });
        return {
          asOf,
          stages: view.stages,
          excludedFromOpenPipeline: ["lost", "withdrawn", "partner_confirmed"],
          opportunities: view.opportunities.slice(0, 40).map(compactOpp),
          truncated: view.opportunities.length > 40,
        };
      }
      case "get_opportunity_details": {
        const view = viewAt(ctx, ctx.filters.asOf);
        const id = String(args.opportunity_id ?? "");
        const opp = view.opportunities.find((row) => row.id === id) ?? ctx.world.opportunities.find((row) => row.id === id);
        if (!opp || !("stage" in opp)) return { error: `No opportunity ${id} is visible on ${view.asOf}.` };
        const history = ctx.world.history.filter((row) => row.opportunityId === id && row.at <= view.cutoff).sort((a, b) => a.at - b.at);
        const tasks = ctx.world.tasks.filter((row) => row.opportunityId === id);
        return { opportunity: compactOpp(opp as View["opportunities"][number]), history: history.map((row) => ({ stage: row.stage, proposed: row.proposed, confirmed: row.confirmed, at: row.at, source: row.sourceClass })), tasks, cashNote: "Invoice and payment rows, if any, are simulated or user-entered." };
      }
      case "get_brand_history": {
        const view = viewAt(ctx, asOf);
        const needle = String(args.brand_id ?? args.brand_name ?? "").toLowerCase();
        const brand = view.brands.find((row) => row.id.toLowerCase() === needle || row.name.toLowerCase() === needle);
        if (!brand) return { error: `No brand matching “${needle}” is in the books on ${asOf}.` };
        const history = ctx.world.qualifications.filter((row) => row.brandId === brand.id && row.at <= view.cutoff);
        const interactions = ctx.world.interactions.filter((row) => row.brandId === brand.id && row.at <= view.cutoff).length;
        return { brand, qualificationHistory: history.map((row) => ({ status: row.status, reason: row.reason, at: row.at, campaignId: row.campaignId })), interactions, opportunities: view.opportunities.filter((row) => row.brandId === brand.id).map(compactOpp) };
      }
      case "get_cash_collection_summary": {
        const view = viewAt(ctx, asOf);
        return { ...metrics(view), byOpportunity: view.opportunities.filter((row) => row.cash.invoiced > 0 || row.stage === "partner_confirmed").map((row) => ({ id: row.id, brand: row.brandName, support: row.support, contracted: row.confirmed, ...row.cash })) };
      }
      case "get_receivables":
      case "get_overdue_invoices": {
        const view = viewAt(ctx, asOf);
        const rows = view.opportunities.filter((row) => row.cash.outstanding > 0 && (name === "get_receivables" || row.cash.overdue > 0));
        return { asOf, simulated: true, totalOutstandingInr: rows.reduce((s, r) => s + r.cash.outstanding, 0), invoices: rows.map((row) => ({ opportunityId: row.id, brand: row.brandName, outstanding: row.cash.outstanding, overdue: row.cash.overdue, collected: row.cash.collected })) };
      }
      case "get_stalled_opportunities": {
        const days = Number(args.threshold_days ?? 14);
        const view = viewAt(ctx, asOf);
        const stalled = view.opportunities.filter((row) => {
          if (!OPEN_STAGES.includes(row.stage)) return false;
          const quiet = row.lastInteractionAt == null || (view.cutoff - row.lastInteractionAt) / 86_400_000 >= days;
          return quiet || row.daysInStage >= days;
        });
        return { asOf, thresholdDays: days, count: stalled.length, opportunities: stalled.map(compactOpp) };
      }
      case "get_task_summary": {
        const tasks = ctx.world.tasks.filter((task) => !task.created || task.created <= asOf);
        return {
          asOf,
          counts: {
            notStarted: tasks.filter((t) => t.status === "not_started").length,
            inProgress: tasks.filter((t) => t.status === "in_progress").length,
            blocked: tasks.filter((t) => t.status === "blocked").length,
            completed: tasks.filter((t) => t.status === "completed").length,
            overdue: tasks.filter((t) => t.status !== "completed" && t.due && t.due < asOf).length,
          },
          overdue: tasks.filter((t) => t.status !== "completed" && t.due && t.due < asOf).map((t) => ({ id: t.id, title: t.title, ownerId: t.ownerId, due: t.due })),
        };
      }
      case "get_historical_snapshot":
        return metrics(viewAt(ctx, String(args.date ?? asOf)));
      case "compare_snapshots": {
        const diff = diffSnapshots(ctx.world, String(args.date_a), String(args.date_b), { ...ctx.filters, from: "", to: "" });
        return { ...diff, qualificationChanges: diff.qualifications.length, stageChanges: diff.stages.length, qualifications: diff.qualifications.slice(0, 20), stages: diff.stages.slice(0, 20), note: diff.qualifications.length > 20 ? "Qualification list truncated at 20." : undefined };
      }
      case "run_growth_scenario":
        return scenario(ctx, args, asOf);
      case "get_experiment_results": {
        const id = typeof args.experiment_id === "string" ? args.experiment_id : "";
        const experiments = ctx.world.experiments.filter((row) => !id || row.id === id || row.name.toLowerCase().includes(id.toLowerCase()));
        return experiments.map((experiment) => ({ experiment, read: readExperiment(experiment, ctx.world.observations.filter((row) => row.experimentId === experiment.id)) }));
      }
      case "get_recommended_actions": {
        const view = viewAt(ctx, asOf);
        return buildRadar(ctx.world, view, ctx.world.tasks).slice(0, 12).map((alert) => ({ key: alert.key, severity: alert.severity, title: alert.title, what: alert.what, why: alert.why, action: alert.action, impactInr: alert.impactInr, impactNote: alert.impactNote, confidence: alert.confidence, confidenceReason: alert.confidenceReason, evidence: alert.evidence }));
      }
      case "propose_task_creation":
        return propose(ctx, { kind: "create_tasks", title: "Create follow-up tasks", rationale: "Proposed from the current books. Nothing is created until you approve.", payload: { kind: "create_tasks", tasks: Array.isArray(args.tasks) ? args.tasks : [] }, preview: [{ label: "Tasks", value: String(Array.isArray(args.tasks) ? args.tasks.length : 0) }] });
      case "propose_opportunity_update":
        return propose(ctx, { kind: "update_opportunity", title: `Update ${String(args.opportunity_id)}`, rationale: "A stage or value change is appended as a new history version. The source row is not overwritten.", payload: { kind: "update_opportunity", opportunityId: args.opportunity_id, stage: args.stage, proposed: args.proposed, nextAction: args.next_action }, preview: [{ label: "Opportunity", value: String(args.opportunity_id) }, { label: "Stage", value: String(args.stage ?? "unchanged") }] });
      case "propose_budget_change":
        return propose(ctx, { kind: "update_budget", title: `Set budget for ${String(args.campaign_id)}`, rationale: "Budgets are workspace figures. This does not alter the source workbook.", payload: { kind: "update_budget", campaignId: args.campaign_id, budgetInr: Number(args.budget_inr) }, preview: [{ label: "New budget", value: inr(Number(args.budget_inr)) }] });
      default:
        return { error: `No tool named ${name}.` };
    }
  } catch (error) {
    return { error: error instanceof Error ? error.message : "The tool failed." };
  }
}

function compactOpp(row: View["opportunities"][number]) {
  return { id: row.id, name: row.name, brand: row.brandName, brandId: row.brandId, industry: row.industry, campaign: row.campaignName, campaignId: row.campaignId, owner: row.ownerName, ownerId: row.ownerId, stage: row.stage, support: row.support, proposedInr: row.proposed, confirmedInr: row.confirmed, weightedInr: row.support === "cash" ? row.weighted : 0, daysInStage: row.daysInStage, lastInteractionAt: row.lastInteractionAt, nextAction: row.nextAction, risks: row.risks, cash: row.cash };
}

function propose(ctx: ToolCtx, draft: ProposalDraft) {
  ctx.proposals.push(draft);
  return { status: "awaiting_approval", proposal: draft, note: "Not applied. The user has to approve it." };
}

function scenario(ctx: ToolCtx, args: Record<string, unknown>, asOf: string) {
  const view = viewAt(ctx, asOf);
  const channels = observedChannels(view);
  const weeks = Number.isFinite(Number(args.weeks)) ? Number(args.weeks) : view.asOf >= "2025-04-12" ? 4 : Math.max(1, (Date.parse("2025-04-12T00:00:00+05:30") - Date.parse(`${view.asOf}T00:00:00+05:30`)) / 604_800_000);
  const budgets = Object.fromEntries(view.campaigns.map((row) => [row.id, row.budget]));
  const notes: string[] = [];
  let pct = Number(args.budget_change_pct);
  if (Number.isFinite(pct)) {
    if (Math.abs(pct) > 1) pct = pct / 100;
    for (const id of Object.keys(budgets)) budgets[id] = Math.max(0, Math.round(budgets[id] * (1 + pct)));
    notes.push(`Acquisition budgets were scaled by ${Math.round(pct * 100)}%. Existing contracted deals were not scaled.`);
  }
  const shift = Number(args.shift_amount_inr);
  if (Number.isFinite(shift) && shift > 0) {
    const from = [...view.campaigns].sort((a, b) => a.confirmedCash - b.confirmedCash || b.spend - a.spend)[0];
    const to = /warm/i.test(String(args.shift_to ?? "warm")) ? view.campaigns.find((row) => row.id === "SC02") : view.campaigns.find((row) => row.id === args.shift_to || row.name.toLowerCase() === String(args.shift_to).toLowerCase());
    if (from && to && from.id !== to.id) {
      const moved = Math.min(shift, budgets[from.id] ?? 0);
      budgets[from.id] -= moved;
      budgets[to.id] = (budgets[to.id] ?? 0) + moved;
      notes.push(`Shifted ${inr(moved)} of simulated budget from ${from.name} to ${to.name}. Lowest-performing means least confirmed cash, then highest spend.`);
    }
  }
  const total = Object.values(budgets).reduce((s, n) => s + n, 0) || 1;
  const allocation = Object.fromEntries(channels.map((channel) => [channel.id, (budgets[channel.id] ?? 0) / total]));
  const params = paramsFrom(view, channels, allocation, weeks, { budgetInr: total });
  const planned = runScenario(view, channels, params, view.cashTarget);
  const stopped = runScenario(view, channels, { ...params, weeks: 0 }, view.cashTarget);
  return {
    asOf: view.asOf,
    method: "Deterministic. New volume is computed from budget, observed rates and capacity. Deals already in the book are added once, in existingProjected, and are not inside the incremental figure.",
    weeksModelled: weeks,
    whyTheseWeeks: view.asOf >= "2025-04-12" ? "The festival gate has opened on this snapshot, so a 4-week plan is a forward model, not a claim about cash that can still arrive before 12 April." : "Weeks run to the gate on 12 April unless overridden.",
    existingBookUnchangedInr: stopped.existingProjected,
    incrementalIfNoTimeLeftInr: stopped.incrementalCollected,
    plan: summarise(planned),
    warnings: [...notes, ...planned.warnings],
    ratesAre: "Observed brand-level rates from the source book, except a planned channel with no history, which is labelled as an assumption.",
  };
}

function summarise(result: ScenarioResult) {
  return {
    incrementalEligibleInr: result.incrementalEligible,
    incrementalCollectedInr: result.incrementalCollected,
    existingProjectedInr: result.existingProjected,
    totalProjectedInr: result.totalProjected,
    gapToTargetInr: result.gapToTarget,
    channels: result.channels,
  };
}

export function unfiltered(world: World, asOf: string): View {
  return assemble(world, EMPTY_FILTERS(asOf), { lite: true });
}
