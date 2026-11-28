import { readFileSync } from "node:fs";
import path from "node:path";
import { worldFromWorkbook, type WorkbookFile } from "./domain/build";
import type { World } from "./domain/types";

type Query = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;

export function freshWorld(): World {
  const file = JSON.parse(readFileSync(path.join(process.cwd(), "data/source/workbook.json"), "utf8")) as WorkbookFile;
  return worldFromWorkbook(file);
}

async function put(query: Query, table: string, columns: string[], rows: unknown[][]): Promise<void> {
  if (rows.length === 0) return;
  const width = columns.length;
  const size = Math.max(1, Math.floor(3000 / width));
  for (let index = 0; index < rows.length; index += size) {
    const chunk = rows.slice(index, index + size);
    const params: unknown[] = [];
    const tuples = chunk.map((row) => `(${row.map((value) => `$${params.push(value) && params.length}`).join(",")})`);
    await query(`insert into ${table} (${columns.join(", ")}) values ${tuples.join(", ")}`, params);
  }
}

export async function seedDatabase(query: Query, world: World = freshWorld()): Promise<void> {
  await query("begin");
  try {
    await insertWorld(query, world);
    await query("commit");
  } catch (error) {
    await query("rollback");
    throw error;
  }
}

async function insertWorld(query: Query, world: World): Promise<void> {
  await put(query, "team_members", ["member_id", "name", "role", "source_class"], world.team.map((m) => [m.id, m.name, m.role, "SOURCE"]));
  await query(
    `insert into event (id, event_name, history_start, history_end, event_starts_at, event_ends_at, timezone, currency, fictional, source_class)
     values (1, $1, $2, $3, $4, $5, $6, $7, true, 'SOURCE')`,
    [world.event.name, world.event.historyStart, world.event.historyEnd, new Date(world.event.startsAt).toISOString(), new Date(world.event.endsAt).toISOString(), world.event.timezone, world.event.currency],
  );
  await put(query, "target_versions", ["effective_at", "qualified_brands_goal", "confirmed_partnerships_goal", "target_version", "source_class"], world.targets.map((t) => [new Date(t.at).toISOString(), t.qualified, t.partnerships, t.label, t.sourceClass]));
  await put(query, "brands", ["brand_id", "brand_name", "industry", "owner_id", "created_at", "source_class"], world.brands.map((b) => [b.id, b.name, b.industry, b.ownerId, new Date(b.createdAt).toISOString(), b.sourceClass]));
  await put(query, "contacts", ["contact_id", "contact_name", "job_title", "brand_id", "created_at", "source_class"], world.contacts.map((c) => [c.id, c.name, c.title, c.brandId, new Date(c.createdAt).toISOString(), c.sourceClass]));
  await put(query, "campaigns", ["campaign_id", "campaign_name", "channel", "objective", "audience", "owner_id", "planned_start_at", "planned_end_at", "created_at", "source_class"], world.campaigns.map((c) => [c.id, c.name, c.channel, c.objective, c.audience, c.ownerId, new Date(c.plannedStart).toISOString(), new Date(c.plannedEnd).toISOString(), new Date(c.createdAt).toISOString(), c.sourceClass]));
  await put(query, "campaign_budgets", ["campaign_id", "budget_inr", "target_qualified_brands", "target_opportunities", "target_confirmed_value_inr", "status", "owner_id", "notes", "source_class"], world.budgets.map((b) => [b.campaignId, b.budgetInr, b.targetQualified, b.targetOpportunities, b.targetValue, b.status, b.ownerId, b.notes, b.sourceClass]));
  await put(query, "campaign_spend", ["spend_id", "campaign_id", "spent_on", "amount_inr", "note", "source_class"], world.spends.map((s) => [s.id, s.campaignId, s.spentOn, s.amount, s.note, s.sourceClass]));
  await put(query, "interactions", ["interaction_id", "brand_id", "contact_id", "campaign_id", "owner_id", "channel", "event_type", "outcome", "summary", "occurred_at", "attempt_id", "origin_interaction_id", "source_class"], world.interactions.map((r) => [r.id, r.brandId, r.contactId, r.campaignId, r.ownerId, r.channel, r.eventType, r.outcome, r.summary, new Date(r.at).toISOString(), r.attemptId, r.originId, r.sourceClass]));
  await put(query, "qualification_history", ["history_id", "seq", "brand_id", "qualification_status", "reason", "campaign_id", "effective_at", "source_class"], world.qualifications.map((r) => [r.id, r.seq, r.brandId, r.status, r.reason, r.campaignId, new Date(r.at).toISOString(), r.sourceClass]));
  await put(query, "opportunities", ["opportunity_id", "opportunity_name", "brand_id", "primary_contact_id", "campaign_id", "support_type", "created_at", "source_class", "next_action", "next_action_due", "expected_close_date"], world.opportunities.map((r) => [r.id, r.name, r.brandId, r.contactId, r.campaignId, r.support, new Date(r.createdAt).toISOString(), r.sourceClass, r.nextAction, r.nextActionDue, r.expectedClose]));
  await put(query, "opportunity_history", ["history_id", "seq", "opportunity_id", "stage", "proposed_value_inr", "confirmed_value_inr", "owner_id", "effective_at", "change_note", "source_class"], world.history.map((r) => [r.id, r.seq, r.opportunityId, r.stage, r.proposed, r.confirmed, r.ownerId, new Date(r.at).toISOString(), r.note, r.sourceClass]));
  await put(query, "activations", ["activation_id", "brand_id", "opportunity_id", "attendee_campaign_id", "attendee_campaign_name", "activation_note", "linked_at", "source_class"], world.activations.map((r) => [r.id, r.brandId, r.opportunityId, r.attendeeCampaignId, r.attendeeCampaignName, r.note, new Date(r.at).toISOString(), r.sourceClass]));
  await put(query, "invoices", ["invoice_id", "invoice_number", "opportunity_id", "amount_inr", "issue_date", "due_date", "status", "notes", "source_class"], world.invoices.map((r) => [r.id, r.number, r.opportunityId, r.amount, r.issueDate, r.dueDate, r.status, r.notes, r.sourceClass]));
  await put(query, "payments", ["payment_id", "invoice_id", "amount_inr", "transaction_type", "status", "receipt_date", "method", "reference", "notes", "source_class"], world.payments.map((r) => [r.id, r.invoiceId, r.amount, r.type, r.status, r.receiptDate, r.method, r.reference, r.notes, r.sourceClass]));
  await put(query, "tasks", ["task_id", "title", "description", "owner_id", "brand_id", "opportunity_id", "campaign_id", "priority", "status", "due_date", "created_date", "completed_date", "notes", "origin", "source_class"], world.tasks.map((r) => [r.id, r.title, r.description, r.ownerId, r.brandId, r.opportunityId, r.campaignId, r.priority, r.status, r.due, r.created, r.completed, r.notes, r.origin, r.sourceClass]));
  await put(query, "task_comments", ["task_id", "author", "body", "created_at"], world.comments.map((r) => [r.taskId, r.author, r.body, new Date(r.at).toISOString()]));
  await put(query, "experiments", ["experiment_id", "name", "hypothesis", "problem_statement", "target_audience", "intervention", "primary_metric", "secondary_metrics", "baseline_rate", "target_rate", "success_threshold", "failure_threshold", "min_sample", "budget_inr", "owner_id", "campaign_id", "start_date", "end_date", "status", "success_criteria", "failure_criteria", "results", "decision", "limitations", "source_class"], world.experiments.map((r) => [r.id, r.name, r.hypothesis, r.problem, r.audience, r.intervention, r.primaryMetric, r.secondaryMetrics, r.baselineRate, r.targetRate, r.successThreshold, r.failureThreshold, r.minSample, r.budgetInr, r.ownerId, r.campaignId, r.startDate, r.endDate, r.status, r.successCriteria, r.failureCriteria, r.results, r.decision, r.limitations, r.sourceClass]));
  await put(query, "experiment_observations", ["experiment_id", "observed_on", "exposures", "conversions", "note", "source_class"], world.observations.map((r) => [r.experimentId, r.observedOn, r.exposures, r.conversions, r.note, r.sourceClass]));
  await put(query, "goals", ["key", "label", "target_value", "stretch_value", "deadline", "unit", "source_class"], world.goals.map((g) => [g.key, g.label, g.target, g.stretch, g.deadline, g.unit, g.sourceClass]));
  await query(
    `insert into forecast_assumptions (key, label, value, source_class) values ('active', 'Forecast assumptions', $1::jsonb, 'ASSUMPTION')`,
    [JSON.stringify(world.assumptions)],
  );
  for (const row of world.importAudit) {
    await query(
      `insert into import_audit (table_name, raw_rows, unique_rows, duplicate_ids) values ($1, $2, $3, $4::jsonb)`,
      [row.table, row.raw, row.unique, JSON.stringify(row.duplicateIds)],
    );
  }
  await query(
    `insert into meta (key, value) values ('seeded', '1'), ('data_version', '1'), ('workspace_date', $1)`,
    [world.event.historyEnd],
  );
  await query(
    `insert into settings (key, value) values ('model', $1::jsonb), ('onboarding', 'true'::jsonb)`,
    [JSON.stringify("gemini-3.8-flash")],
  );
  for (const sequence of ["qualification_history", "opportunity_history"]) {
    await query(`select setval(pg_get_serial_sequence('${sequence}', 'seq'), (select coalesce(max(seq), 1) from ${sequence}))`);
  }
}

const TABLES = [
  "ai_messages", "ai_action_proposals", "ai_conversations", "task_comments", "tasks", "notes", "payments", "invoices",
  "experiment_observations", "experiment_decisions", "experiments", "campaign_spend", "campaign_budgets",
  "opportunity_history", "qualification_history", "interactions", "activations", "opportunities", "contacts", "brands",
  "campaigns", "target_versions", "scenario_snapshots", "radar_states", "activity_log", "goals", "forecast_assumptions",
  "settings", "import_audit", "event", "team_members", "meta",
];

export async function resetDatabase(query: Query): Promise<void> {
  await query("begin");
  try {
    await query(`truncate table ${TABLES.join(", ")} restart identity cascade`);
    await insertWorld(query, freshWorld());
    await query("commit");
  } catch (error) {
    await query("rollback");
    throw error;
  }
}
