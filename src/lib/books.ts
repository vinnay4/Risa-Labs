import { DEFAULT_ASSUMPTIONS } from "./domain/defaults";
import { toMs } from "./domain/time";
import type {
  Activation,
  Assumptions,
  Brand,
  Budget,
  Campaign,
  Contact,
  EventInfo,
  Experiment,
  ExpDecision,
  Goal,
  HistoryRow,
  Interaction,
  Invoice,
  Member,
  Observation,
  Opportunity,
  Payment,
  Qualification,
  QualificationRow,
  RadarState,
  SourceClass,
  Spend,
  Stage,
  TargetVersion,
  Task,
  TaskComment,
  World,
} from "./domain/types";
import { sql } from "./db";

let memo: { version: string; world: World } | null = null;

export function invalidateWorld(): void {
  memo = null;
}

function num(value: unknown): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}
function int(value: unknown): number {
  return Math.round(num(value));
}
function text(value: unknown): string {
  return value == null ? "" : String(value);
}
function ms(value: unknown): number {
  return toMs(value);
}
function day(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value.slice(0, 10);
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}
function klass(value: unknown): SourceClass {
  const name = text(value);
  if (name === "SIMULATED" || name === "USER" || name === "ASSUMPTION" || name === "SOURCE") return name;
  return "SOURCE";
}

export async function getWorld(): Promise<World> {
  const versionRow = await sql<{ value: string }>("select value from meta where key = 'data_version'");
  const version = versionRow[0]?.value ?? "0";
  if (memo?.version === version) return memo.world;
  const world = await readWorld();
  memo = { version, world };
  return world;
}

async function readWorld(): Promise<World> {
  const [eventRows, team, targets, brands, contacts, campaigns, budgets, spends, interactions, qualifications, opportunities, history, activations, invoices, payments, tasks, comments, experiments, observations, decisions, goals, assumptionRows, radar] = await Promise.all([
    sql<Record<string, unknown>>("select * from event limit 1"),
    sql<Record<string, unknown>>("select * from team_members order by member_id"),
    sql<Record<string, unknown>>("select * from target_versions order by effective_at"),
    sql<Record<string, unknown>>("select * from brands"),
    sql<Record<string, unknown>>("select * from contacts"),
    sql<Record<string, unknown>>("select * from campaigns"),
    sql<Record<string, unknown>>("select * from campaign_budgets"),
    sql<Record<string, unknown>>("select * from campaign_spend"),
    sql<Record<string, unknown>>("select * from interactions"),
    sql<Record<string, unknown>>("select * from qualification_history"),
    sql<Record<string, unknown>>("select * from opportunities"),
    sql<Record<string, unknown>>("select * from opportunity_history"),
    sql<Record<string, unknown>>("select * from activations"),
    sql<Record<string, unknown>>("select * from invoices"),
    sql<Record<string, unknown>>("select * from payments"),
    sql<Record<string, unknown>>("select * from tasks"),
    sql<Record<string, unknown>>("select * from task_comments order by id"),
    sql<Record<string, unknown>>("select * from experiments"),
    sql<Record<string, unknown>>("select * from experiment_observations order by id"),
    sql<Record<string, unknown>>("select * from experiment_decisions order by id"),
    sql<Record<string, unknown>>("select * from goals"),
    sql<Record<string, unknown>>("select value from forecast_assumptions where key = 'active'"),
    sql<Record<string, unknown>>("select * from radar_states"),
  ]);
  const event = eventRows[0];
  const assumptions = mergeAssumptions(assumptionRows[0]?.value);
  const world: World = {
    event: event ? mapEvent(event) : { name: "CampusFest 2025", historyStart: "2025-01-15", historyEnd: "2025-04-20", startsAt: ms("2025-04-12T10:00:00+05:30"), endsAt: ms("2025-04-13T20:00:00+05:30"), timezone: "Asia/Kolkata", currency: "INR" },
    team: team.map(mapMember),
    targets: targets.map(mapTarget),
    brands: brands.map(mapBrand),
    contacts: contacts.map(mapContact),
    campaigns: campaigns.map(mapCampaign),
    budgets: budgets.map(mapBudget),
    spends: spends.map(mapSpend),
    interactions: interactions.map(mapInteraction),
    qualifications: qualifications.map(mapQualification),
    opportunities: opportunities.map(mapOpportunity),
    history: history.map(mapHistory),
    activations: activations.map(mapActivation),
    invoices: invoices.map(mapInvoice),
    payments: payments.map(mapPayment),
    tasks: tasks.map(mapTask),
    comments: comments.map(mapComment),
    experiments: experiments.map(mapExperiment),
    observations: observations.map(mapObservation),
    expDecisions: decisions.map(mapDecision),
    assumptions,
    goals: goals.map(mapGoal),
    radar: radar.map(mapRadar),
    importAudit: [],
  };
  return world;
}

function mergeAssumptions(value: unknown): Assumptions {
  const parsed = (typeof value === "string" ? JSON.parse(value) : value ?? {}) as Partial<Assumptions>;
  return {
    ...DEFAULT_ASSUMPTIONS,
    ...parsed,
    stageProbabilities: { ...DEFAULT_ASSUMPTIONS.stageProbabilities, ...parsed.stageProbabilities },
    stallDays: { ...DEFAULT_ASSUMPTIONS.stallDays, ...parsed.stallDays },
    scoreWeights: { ...DEFAULT_ASSUMPTIONS.scoreWeights, ...parsed.scoreWeights },
    industryFit: { ...DEFAULT_ASSUMPTIONS.industryFit, ...parsed.industryFit },
  };
}

function mapEvent(row: Record<string, unknown>): EventInfo {
  return { name: text(row.event_name), historyStart: day(row.history_start), historyEnd: day(row.history_end), startsAt: ms(row.event_starts_at), endsAt: ms(row.event_ends_at), timezone: text(row.timezone), currency: text(row.currency) };
}
function mapMember(row: Record<string, unknown>): Member {
  return { id: text(row.member_id), name: text(row.name), role: text(row.role) };
}
function mapTarget(row: Record<string, unknown>): TargetVersion {
  return { at: ms(row.effective_at), qualified: int(row.qualified_brands_goal), partnerships: int(row.confirmed_partnerships_goal), label: text(row.target_version), sourceClass: klass(row.source_class) };
}
function mapBrand(row: Record<string, unknown>): Brand {
  return { id: text(row.brand_id), name: text(row.brand_name), industry: text(row.industry), ownerId: text(row.owner_id), createdAt: ms(row.created_at), sourceClass: klass(row.source_class) };
}
function mapContact(row: Record<string, unknown>): Contact {
  return { id: text(row.contact_id), name: text(row.contact_name), title: text(row.job_title), brandId: text(row.brand_id), createdAt: ms(row.created_at), sourceClass: klass(row.source_class) };
}
function mapCampaign(row: Record<string, unknown>): Campaign {
  return { id: text(row.campaign_id), name: text(row.campaign_name), channel: text(row.channel), objective: text(row.objective), audience: text(row.audience), ownerId: text(row.owner_id), plannedStart: ms(row.planned_start_at), plannedEnd: ms(row.planned_end_at), createdAt: ms(row.created_at), sourceClass: klass(row.source_class) };
}
function mapBudget(row: Record<string, unknown>): Budget {
  return { campaignId: text(row.campaign_id), budgetInr: int(row.budget_inr), targetQualified: row.target_qualified_brands == null ? null : int(row.target_qualified_brands), targetOpportunities: row.target_opportunities == null ? null : int(row.target_opportunities), targetValue: row.target_confirmed_value_inr == null ? null : int(row.target_confirmed_value_inr), status: text(row.status) as Budget["status"], ownerId: row.owner_id == null ? null : text(row.owner_id), notes: text(row.notes), sourceClass: klass(row.source_class) };
}
function mapSpend(row: Record<string, unknown>): Spend {
  return { id: text(row.spend_id), campaignId: text(row.campaign_id), spentOn: day(row.spent_on), amount: int(row.amount_inr), note: text(row.note), sourceClass: klass(row.source_class) };
}
function mapInteraction(row: Record<string, unknown>): Interaction {
  return { id: text(row.interaction_id), brandId: text(row.brand_id), contactId: row.contact_id == null ? null : text(row.contact_id), campaignId: row.campaign_id == null ? null : text(row.campaign_id), ownerId: row.owner_id == null ? null : text(row.owner_id), channel: text(row.channel), eventType: text(row.event_type), outcome: text(row.outcome), summary: text(row.summary), at: ms(row.occurred_at), attemptId: row.attempt_id == null ? null : text(row.attempt_id), originId: row.origin_interaction_id == null ? null : text(row.origin_interaction_id), sourceClass: klass(row.source_class) };
}
function mapQualification(row: Record<string, unknown>): QualificationRow {
  return { id: text(row.history_id), seq: int(row.seq), brandId: text(row.brand_id), status: text(row.qualification_status) as Qualification, reason: text(row.reason), campaignId: row.campaign_id == null ? null : text(row.campaign_id), at: ms(row.effective_at), sourceClass: klass(row.source_class) };
}
function mapOpportunity(row: Record<string, unknown>): Opportunity {
  return { id: text(row.opportunity_id), name: text(row.opportunity_name), brandId: text(row.brand_id), contactId: row.primary_contact_id == null ? null : text(row.primary_contact_id), campaignId: row.campaign_id == null ? null : text(row.campaign_id), support: text(row.support_type) === "in_kind" ? "in_kind" : "cash", createdAt: ms(row.created_at), sourceClass: klass(row.source_class), nextAction: row.next_action == null ? null : text(row.next_action), nextActionDue: row.next_action_due == null ? null : day(row.next_action_due), expectedClose: row.expected_close_date == null ? null : day(row.expected_close_date) };
}
function mapHistory(row: Record<string, unknown>): HistoryRow {
  return { id: text(row.history_id), seq: int(row.seq), opportunityId: text(row.opportunity_id), stage: text(row.stage) as Stage, proposed: int(row.proposed_value_inr), confirmed: int(row.confirmed_value_inr), ownerId: row.owner_id == null ? null : text(row.owner_id), at: ms(row.effective_at), note: row.change_note == null ? null : text(row.change_note), sourceClass: klass(row.source_class) };
}
function mapActivation(row: Record<string, unknown>): Activation {
  return { id: text(row.activation_id), brandId: text(row.brand_id), opportunityId: text(row.opportunity_id), attendeeCampaignId: text(row.attendee_campaign_id), attendeeCampaignName: text(row.attendee_campaign_name), note: text(row.activation_note), at: ms(row.linked_at), sourceClass: klass(row.source_class) };
}
function mapInvoice(row: Record<string, unknown>): Invoice {
  return { id: text(row.invoice_id), number: text(row.invoice_number), opportunityId: text(row.opportunity_id), amount: int(row.amount_inr), issueDate: day(row.issue_date), dueDate: day(row.due_date), status: text(row.status) as Invoice["status"], notes: text(row.notes), sourceClass: klass(row.source_class) };
}
function mapPayment(row: Record<string, unknown>): Payment {
  return { id: text(row.payment_id), invoiceId: text(row.invoice_id), amount: int(row.amount_inr), type: text(row.transaction_type), status: text(row.status) as Payment["status"], receiptDate: day(row.receipt_date), method: text(row.method), reference: text(row.reference), notes: text(row.notes), sourceClass: klass(row.source_class) };
}
function mapTask(row: Record<string, unknown>): Task {
  return { id: text(row.task_id), title: text(row.title), description: text(row.description), ownerId: row.owner_id == null ? null : text(row.owner_id), brandId: row.brand_id == null ? null : text(row.brand_id), opportunityId: row.opportunity_id == null ? null : text(row.opportunity_id), campaignId: row.campaign_id == null ? null : text(row.campaign_id), priority: text(row.priority) as Task["priority"], status: text(row.status) as Task["status"], due: row.due_date == null ? null : day(row.due_date), created: day(row.created_date), completed: row.completed_date == null ? null : day(row.completed_date), notes: text(row.notes), origin: text(row.origin), sourceClass: klass(row.source_class) };
}
function mapComment(row: Record<string, unknown>): TaskComment {
  return { id: int(row.id), taskId: text(row.task_id), author: text(row.author), body: text(row.body), at: ms(row.created_at) };
}
function mapExperiment(row: Record<string, unknown>): Experiment {
  return { id: text(row.experiment_id), name: text(row.name), hypothesis: text(row.hypothesis), problem: text(row.problem_statement), audience: text(row.target_audience), intervention: text(row.intervention), primaryMetric: text(row.primary_metric), secondaryMetrics: text(row.secondary_metrics), baselineRate: row.baseline_rate == null ? null : num(row.baseline_rate), targetRate: row.target_rate == null ? null : num(row.target_rate), successThreshold: num(row.success_threshold), failureThreshold: num(row.failure_threshold), minSample: int(row.min_sample), budgetInr: int(row.budget_inr), ownerId: row.owner_id == null ? null : text(row.owner_id), campaignId: row.campaign_id == null ? null : text(row.campaign_id), startDate: row.start_date == null ? null : day(row.start_date), endDate: row.end_date == null ? null : day(row.end_date), status: text(row.status) as Experiment["status"], successCriteria: text(row.success_criteria), failureCriteria: text(row.failure_criteria), results: text(row.results), decision: row.decision == null ? null : text(row.decision), limitations: text(row.limitations), sourceClass: klass(row.source_class) };
}
function mapObservation(row: Record<string, unknown>): Observation {
  return { id: int(row.id), experimentId: text(row.experiment_id), observedOn: day(row.observed_on), exposures: int(row.exposures), conversions: int(row.conversions), note: text(row.note), sourceClass: klass(row.source_class) };
}
function mapDecision(row: Record<string, unknown>): ExpDecision {
  return { id: int(row.id), experimentId: text(row.experiment_id), decision: text(row.decision), rationale: text(row.rationale), decidedOn: day(row.decided_on), decidedBy: text(row.decided_by) };
}
function mapGoal(row: Record<string, unknown>): Goal {
  return { key: text(row.key), label: text(row.label), target: num(row.target_value), stretch: row.stretch_value == null ? null : num(row.stretch_value), deadline: row.deadline == null ? null : day(row.deadline), unit: text(row.unit), sourceClass: klass(row.source_class) };
}
function mapRadar(row: Record<string, unknown>): RadarState {
  return { key: text(row.alert_key), status: text(row.status) as RadarState["status"], snoozedUntil: row.snoozed_until == null ? null : day(row.snoozed_until), note: text(row.note) };
}

export async function workspaceDay(): Promise<string> {
  const rows = await sql<{ value: string }>("select value from meta where key = 'workspace_date'");
  return rows[0]?.value ?? "2025-04-20";
}

export async function getSetting<T = unknown>(key: string): Promise<T | null> {
  const rows = await sql<{ value: T }>("select value from settings where key = $1", [key]);
  return rows[0]?.value ?? null;
}
