import { isChatModel } from "./ai/models";
import { invalidateWorld, workspaceDay } from "./books";
import { STAGES, type Stage } from "./domain/types";
import { isIsoDate } from "./domain/time";
import { resetDemoDb, sql, transaction, type Query } from "./db";

export interface Result {
  ok: boolean;
  error?: string;
}

function fail(error: string): Result {
  return { ok: false, error };
}

export function nid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 7)}${Date.now().toString(36).slice(-3)}`.toUpperCase();
}

async function touch(query: Query, entry: { action: string; entityType: string; entityId?: string | null; summary: string; detail?: unknown; actor?: string; actorType?: string }) {
  await query(
    `insert into activity_log (actor, actor_type, action, entity_type, entity_id, summary, detail) values ($1,$2,$3,$4,$5,$6,$7::jsonb)`,
    [entry.actor ?? "Workspace", entry.actorType ?? "user", entry.action, entry.entityType, entry.entityId ?? null, entry.summary, JSON.stringify(entry.detail ?? null)],
  );
  await query(`update meta set value = (value::int + 1)::text where key = 'data_version'`);
}

const recentWrites: number[] = [];

function allowWrite(): boolean {
  const now = Date.now();
  while (recentWrites.length && now - recentWrites[0] > 60_000) recentWrites.shift();
  if (recentWrites.length >= 40) return false;
  recentWrites.push(now);
  return true;
}

async function change<T>(work: (query: Query, day: string) => Promise<T>): Promise<T> {
  if (!allowWrite()) throw new Error("Too many changes in the last minute. Wait and try again.");
  const day = await workspaceDay();
  const result = await transaction((query) => work(query, day));
  invalidateWorld();
  return result;
}

function money(value: unknown): number | null {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 50_000_000) return null;
  return n;
}

export async function guardDate(asOf: string | undefined): Promise<Result | null> {
  if (!asOf) return null;
  const rows = await sql<{ value: string }>("select value from meta where key = 'workspace_date'");
  const latest = rows[0]?.value ?? "2025-04-20";
  if (asOf < latest) return fail(`The books are showing ${asOf}, which is a historical snapshot. Switch back to ${latest} before changing anything.`);
  return null;
}

export async function setStage(input: { opportunityId: string; stage: string; proposed?: number; asOf?: string; actor?: string }): Promise<Result> {
  const blocked = await guardDate(input.asOf);
  if (blocked) return blocked;
  if (!STAGES.includes(input.stage as Stage)) return fail("That is not a pipeline stage.");
  const stage = input.stage as Stage;
  try {
    await change(async (query, day) => {
      const current = await query<Record<string, unknown>>(
        `select stage, proposed_value_inr, owner_id from opportunity_history where opportunity_id = $1 order by effective_at desc, seq desc limit 1`,
        [input.opportunityId],
      );
      if (!current.length) throw new Error("That opportunity is not in the books.");
      const opp = await query<{ support_type: string; opportunity_name: string }>(`select support_type, opportunity_name from opportunities where opportunity_id = $1`, [input.opportunityId]);
      const proposed = input.proposed == null ? Number(current[0].proposed_value_inr) : money(input.proposed);
      if (proposed == null) throw new Error("Proposed value has to be a whole number of rupees.");
      const confirmed = stage === "partner_confirmed" ? proposed : 0;
      if (opp[0]?.support_type === "in_kind" && stage === "partner_confirmed") {
        // confirmed in-kind is still recorded, and it is not invoiced.
      }
      await query(
        `insert into opportunity_history (history_id, opportunity_id, stage, proposed_value_inr, confirmed_value_inr, owner_id, effective_at, change_note, source_class)
         values ($1,$2,$3,$4,$5,$6,$7,$8,'USER')`,
        [nid("OHU"), input.opportunityId, stage, proposed, confirmed, current[0].owner_id, `${day}T18:30:00+05:30`, `Stage set to ${stage.replaceAll("_", " ")}.`],
      );
      await touch(query, { action: "stage", entityType: "opportunity", entityId: input.opportunityId, summary: `${opp[0]?.opportunity_name ?? input.opportunityId} moved to ${stage.replaceAll("_", " ")}.`, actor: input.actor, detail: { stage, proposed, confirmed } });
    });
    return { ok: true };
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not update the stage.");
  }
}

export async function patchOpportunity(input: { opportunityId: string; ownerId?: string | null; proposed?: number; nextAction?: string | null; nextActionDue?: string | null; expectedClose?: string | null; asOf?: string }): Promise<Result> {
  const blocked = await guardDate(input.asOf);
  if (blocked) return blocked;
  if (input.nextActionDue && !isIsoDate(input.nextActionDue)) return fail("Next action needs a real date.");
  if (input.expectedClose && !isIsoDate(input.expectedClose)) return fail("Expected close needs a real date.");
  try {
    await change(async (query, day) => {
      const current = await query<Record<string, unknown>>(
        `select stage, proposed_value_inr, owner_id from opportunity_history where opportunity_id = $1 order by effective_at desc, seq desc limit 1`,
        [input.opportunityId],
      );
      if (!current.length) throw new Error("That opportunity is not in the books.");
      const stage = String(current[0].stage);
      const proposed = input.proposed == null ? Number(current[0].proposed_value_inr) : money(input.proposed);
      if (proposed == null) throw new Error("Proposed value has to be a whole number of rupees.");
      const owner = input.ownerId === undefined ? current[0].owner_id : input.ownerId || null;
      if (owner) {
        const known = await query(`select 1 from team_members where member_id = $1`, [owner]);
        if (!known.length) throw new Error("That owner is not on the team.");
      }
      const valueChanged = proposed !== Number(current[0].proposed_value_inr) || String(owner ?? "") !== String(current[0].owner_id ?? "");
      if (valueChanged) {
        const confirmed = stage === "partner_confirmed" ? proposed : 0;
        await query(
          `insert into opportunity_history (history_id, opportunity_id, stage, proposed_value_inr, confirmed_value_inr, owner_id, effective_at, change_note, source_class)
           values ($1,$2,$3,$4,$5,$6,$7,$8,'USER')`,
          [nid("OHU"), input.opportunityId, stage, proposed, confirmed, owner, `${day}T18:30:00+05:30`, "Value or owner updated in the workspace."],
        );
      }
      if (input.nextAction !== undefined || input.nextActionDue !== undefined || input.expectedClose !== undefined) {
        await query(
          `update opportunities set next_action = coalesce($2, next_action), next_action_due = coalesce($3, next_action_due), expected_close_date = coalesce($4, expected_close_date), updated_at = now() where opportunity_id = $1`,
          [input.opportunityId, input.nextAction === undefined ? null : input.nextAction, input.nextActionDue === undefined ? null : input.nextActionDue, input.expectedClose === undefined ? null : input.expectedClose],
        );
      }
      await touch(query, { action: "edit", entityType: "opportunity", entityId: input.opportunityId, summary: `Updated ${input.opportunityId}.`, detail: input });
    });
    return { ok: true };
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not update the opportunity.");
  }
}

export async function setQualification(input: { brandId: string; status: string; reason: string; asOf?: string }): Promise<Result> {
  const blocked = await guardDate(input.asOf);
  if (blocked) return blocked;
  const allowed = ["unreviewed", "engaged", "qualified", "unqualified", "dormant"];
  if (!allowed.includes(input.status)) return fail("That is not a qualification status.");
  if (!input.reason.trim()) return fail("Say why the status is changing.");
  try {
    await change(async (query, day) => {
      const brand = await query<{ brand_name: string }>(`select brand_name from brands where brand_id = $1`, [input.brandId]);
      if (!brand.length) throw new Error("That brand is not in the book.");
      const prior = await query<{ campaign_id: string | null }>(`select campaign_id from qualification_history where brand_id = $1 order by effective_at desc, seq desc limit 1`, [input.brandId]);
      await query(
        `insert into qualification_history (history_id, brand_id, qualification_status, reason, campaign_id, effective_at, source_class) values ($1,$2,$3,$4,$5,$6,'USER')`,
        [nid("BQU"), input.brandId, input.status, input.reason.trim(), prior[0]?.campaign_id ?? null, `${day}T18:30:00+05:30`],
      );
      await touch(query, { action: "qualification", entityType: "brand", entityId: input.brandId, summary: `${brand[0].brand_name} marked ${input.status}.` });
    });
    return { ok: true };
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not update qualification.");
  }
}

export interface TaskInput {
  title: string;
  description?: string;
  ownerId?: string | null;
  brandId?: string | null;
  opportunityId?: string | null;
  campaignId?: string | null;
  priority?: string;
  due?: string | null;
  origin?: string;
}

export async function createTasks(tasks: TaskInput[], actor = "Workspace"): Promise<Result & { ids?: string[] }> {
  if (!tasks.length || tasks.length > 12) return fail("Create between one and twelve tasks.");
  for (const task of tasks) {
    if (!task.title.trim()) return fail("Every task needs a title.");
    if (task.due && !isIsoDate(task.due)) return fail("A task has a due date that is not a date.");
  }
  try {
    const ids = await change(async (query, day) => {
      const created: string[] = [];
      for (const task of tasks) {
        const id = nid("TSK");
        created.push(id);
        await query(
          `insert into tasks (task_id, title, description, owner_id, brand_id, opportunity_id, campaign_id, priority, status, due_date, created_date, origin, source_class)
           values ($1,$2,$3,$4,$5,$6,$7,$8,'not_started',$9,$10,$11,'USER')`,
          [id, task.title.trim(), task.description?.trim() || "", task.ownerId || null, task.brandId || null, task.opportunityId || null, task.campaignId || null, task.priority || "medium", task.due || null, day, task.origin || "manual"],
        );
      }
      await touch(query, { action: "tasks", entityType: "task", summary: `Created ${created.length} task${created.length === 1 ? "" : "s"}.`, actor, detail: { ids: created } });
      return created;
    });
    return { ok: true, ids };
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not create the tasks.");
  }
}

export async function updateTask(input: { taskId: string; title?: string; description?: string; ownerId?: string | null; priority?: string; status?: string; due?: string | null; notes?: string }): Promise<Result> {
  const statuses = ["not_started", "in_progress", "blocked", "completed"];
  if (input.status && !statuses.includes(input.status)) return fail("That is not a task status.");
  if (input.priority && !["low", "medium", "high"].includes(input.priority)) return fail("That is not a priority.");
  if (input.due && !isIsoDate(input.due)) return fail("Due date is not a date.");
  try {
    await change(async (query, day) => {
      const existing = await query(`select task_id from tasks where task_id = $1`, [input.taskId]);
      if (!existing.length) throw new Error("That task no longer exists.");
      const completed = input.status === "completed" ? day : input.status ? null : undefined;
      await query(
        `update tasks set
           title = coalesce($2, title),
           description = coalesce($3, description),
           owner_id = case when $4::text = '__keep__' then owner_id else $4 end,
           priority = coalesce($5, priority),
           status = coalesce($6, status),
           due_date = case when $7::text = '__keep__' then due_date else nullif($7::text, '')::date end,
           notes = coalesce($8, notes),
           completed_date = case when $6 = 'completed' then $9::date when $6 is null then completed_date else null end,
           updated_at = now()
         where task_id = $1`,
        [input.taskId, input.title ?? null, input.description ?? null, input.ownerId === undefined ? "__keep__" : input.ownerId, input.priority ?? null, input.status ?? null, input.due === undefined ? "__keep__" : input.due, input.notes ?? null, completed ?? day],
      );
      await touch(query, { action: "task", entityType: "task", entityId: input.taskId, summary: `Updated task ${input.taskId}.` });
    });
    return { ok: true };
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not update the task.");
  }
}

export async function deleteTask(taskId: string): Promise<Result> {
  try {
    await change(async (query) => {
      const gone = await query(`delete from tasks where task_id = $1 returning task_id`, [taskId]);
      if (!gone.length) throw new Error("That task no longer exists.");
      await touch(query, { action: "delete", entityType: "task", entityId: taskId, summary: `Deleted task ${taskId}.` });
    });
    return { ok: true };
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not delete the task.");
  }
}

export async function commentOnTask(taskId: string, author: string, body: string): Promise<Result> {
  if (!body.trim()) return fail("Write a comment first.");
  try {
    await change(async (query) => {
      await query(`insert into task_comments (task_id, author, body) values ($1,$2,$3)`, [taskId, author || "Workspace", body.trim()]);
      await touch(query, { action: "comment", entityType: "task", entityId: taskId, summary: `Comment on ${taskId}.` });
    });
    return { ok: true };
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not save the comment.");
  }
}

export async function saveCampaign(input: { campaignId?: string; name: string; channel: string; objective?: string; audience?: string; ownerId?: string; budgetInr?: number; targetQualified?: number | null; targetOpportunities?: number | null; targetValue?: number | null; status?: string; notes?: string; asOf?: string }): Promise<Result & { id?: string }> {
  const blocked = await guardDate(input.asOf);
  if (blocked) return blocked;
  if (!input.name.trim()) return fail("A campaign needs a name.");
  const budget = input.budgetInr == null ? null : money(input.budgetInr);
  if (input.budgetInr != null && budget == null) return fail("Budget has to be a whole number of rupees.");
  const status = input.status || "active";
  if (!["draft", "active", "paused", "archived"].includes(status)) return fail("That is not a campaign status.");
  try {
    const id = await change(async (query, day) => {
      let campaignId = input.campaignId;
      if (!campaignId) {
        campaignId = nid("SCU");
        await query(
          `insert into campaigns (campaign_id, campaign_name, channel, objective, audience, owner_id, planned_start_at, planned_end_at, created_at, source_class)
           values ($1,$2,$3,$4,$5,$6,$7,$7,$7,'USER')`,
          [campaignId, input.name.trim(), input.channel || "other", input.objective || "", input.audience || "", input.ownerId || null, `${day}T09:00:00+05:30`],
        );
        await query(
          `insert into campaign_budgets (campaign_id, budget_inr, target_qualified_brands, target_opportunities, target_confirmed_value_inr, status, owner_id, notes, source_class)
           values ($1,$2,$3,$4,$5,$6,$7,$8,'USER')`,
          [campaignId, budget ?? 0, input.targetQualified ?? null, input.targetOpportunities ?? null, input.targetValue ?? null, status, input.ownerId || null, input.notes || ""],
        );
      } else {
        await query(`update campaigns set campaign_name=$2, channel=coalesce(nullif($3,''), channel), objective=coalesce($4, objective), audience=coalesce($5, audience), owner_id=coalesce($6, owner_id), updated_at=now() where campaign_id=$1`, [campaignId, input.name.trim(), input.channel || "", input.objective ?? null, input.audience ?? null, input.ownerId || null]);
        await query(
          `insert into campaign_budgets (campaign_id, budget_inr, target_qualified_brands, target_opportunities, target_confirmed_value_inr, status, owner_id, notes, source_class)
           values ($1,$2,$3,$4,$5,$6,$7,$8,'USER')
           on conflict (campaign_id) do update set budget_inr = excluded.budget_inr, target_qualified_brands = excluded.target_qualified_brands, target_opportunities = excluded.target_opportunities, target_confirmed_value_inr = excluded.target_confirmed_value_inr, status = excluded.status, owner_id = excluded.owner_id, notes = excluded.notes, updated_at = now()`,
          [campaignId, budget ?? 0, input.targetQualified ?? null, input.targetOpportunities ?? null, input.targetValue ?? null, status, input.ownerId || null, input.notes || ""],
        );
      }
      await touch(query, { action: "campaign", entityType: "campaign", entityId: campaignId, summary: `Saved campaign ${input.name.trim()}.`, detail: { budget, status } });
      return campaignId;
    });
    return { ok: true, id };
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not save the campaign.");
  }
}

export async function setBudget(campaignId: string, budgetInr: number, actor = "Workspace"): Promise<Result> {
  const budget = money(budgetInr);
  if (budget == null) return fail("Budget has to be a whole number of rupees.");
  try {
    await change(async (query) => {
      const known = await query(`select campaign_id from campaigns where campaign_id = $1`, [campaignId]);
      if (!known.length) throw new Error("That campaign is not in the books.");
      await query(
        `insert into campaign_budgets (campaign_id, budget_inr, source_class) values ($1,$2,'USER')
         on conflict (campaign_id) do update set budget_inr = excluded.budget_inr, source_class = 'USER', updated_at = now()`,
        [campaignId, budget],
      );
      await touch(query, { action: "budget", entityType: "campaign", entityId: campaignId, summary: `Budget for ${campaignId} set to ₹${budget.toLocaleString("en-IN")}.`, actor, actorType: actor === "FESTRA" ? "ai" : "user", detail: { budgetInr: budget } });
    });
    return { ok: true };
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not update the budget.");
  }
}

export async function saveInvoice(input: { invoiceId?: string; opportunityId: string; number?: string; amount: number; issueDate: string; dueDate: string; status?: string; notes?: string; asOf?: string }): Promise<Result> {
  const blocked = await guardDate(input.asOf);
  if (blocked) return blocked;
  const amount = money(input.amount);
  if (!amount) return fail("Invoice amount has to be a positive whole number of rupees.");
  if (!isIsoDate(input.issueDate) || !isIsoDate(input.dueDate)) return fail("Issue date and due date are required.");
  if (input.dueDate < input.issueDate) return fail("The due date cannot be before the issue date.");
  const status = input.status || "issued";
  if (!["draft", "issued", "cancelled"].includes(status)) return fail("That is not an invoice status.");
  try {
    await change(async (query) => {
      const opp = await query<{ support_type: string }>(`select support_type from opportunities where opportunity_id = $1`, [input.opportunityId]);
      if (!opp.length) throw new Error("That opportunity is not in the books.");
      if (opp[0].support_type === "in_kind") throw new Error("In-kind partnerships are not invoiced. Cash collected never includes them.");
      if (input.invoiceId) {
        const row = await query<{ source_class: string }>(`select source_class from invoices where invoice_id = $1`, [input.invoiceId]);
        if (!row.length) throw new Error("That invoice is not in the ledger.");
        await query(`update invoices set invoice_number=$2, amount_inr=$3, issue_date=$4, due_date=$5, status=$6, notes=$7, updated_at=now() where invoice_id=$1`, [input.invoiceId, input.number || input.invoiceId, amount, input.issueDate, input.dueDate, status, input.notes || ""]);
      } else {
        const id = nid("INV");
        await query(
          `insert into invoices (invoice_id, invoice_number, opportunity_id, amount_inr, issue_date, due_date, status, notes, source_class) values ($1,$2,$3,$4,$5,$6,$7,$8,'USER')`,
          [id, input.number || id, input.opportunityId, amount, input.issueDate, input.dueDate, status, input.notes || "Entered in the workspace. Not a source-workbook receipt."],
        );
      }
      await touch(query, { action: "invoice", entityType: "invoice", entityId: input.invoiceId ?? input.opportunityId, summary: `Saved an invoice for ${input.opportunityId}.`, detail: { amount, status } });
    });
    return { ok: true };
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not save the invoice.");
  }
}

export async function savePayment(input: { paymentId?: string; invoiceId: string; amount: number; status?: string; receiptDate: string; method?: string; reference?: string; notes?: string; asOf?: string }): Promise<Result> {
  const blocked = await guardDate(input.asOf);
  if (blocked) return blocked;
  const amount = money(input.amount);
  if (!amount) return fail("Payment amount has to be a positive whole number of rupees.");
  if (!isIsoDate(input.receiptDate)) return fail("Receipt date is required.");
  const status = input.status || "completed";
  if (!["completed", "failed", "pending"].includes(status)) return fail("That is not a payment status.");
  try {
    await change(async (query) => {
      const invoice = await query<{ amount_inr: number; status: string; issue_date: string }>(`select amount_inr, status, issue_date::text from invoices where invoice_id = $1`, [input.invoiceId]);
      if (!invoice.length) throw new Error("That invoice is not in the ledger.");
      if (invoice[0].status === "cancelled" || invoice[0].status === "draft") throw new Error("Draft and cancelled invoices cannot take payments.");
      if (input.receiptDate < String(invoice[0].issue_date).slice(0, 10)) throw new Error("A receipt cannot be dated before the invoice.");
      const others = await query<{ total: number }>(
        `select coalesce(sum(amount_inr), 0)::int as total from payments where invoice_id = $1 and status = 'completed' and payment_id <> $2`,
        [input.invoiceId, input.paymentId ?? ""],
      );
      if (status === "completed" && Number(others[0]?.total ?? 0) + amount > Number(invoice[0].amount_inr)) {
        throw new Error("Completed payments would exceed the invoice. Record a partial amount or raise the invoice.");
      }
      if (input.paymentId) {
        await query(`update payments set amount_inr=$2, status=$3, receipt_date=$4, method=$5, reference=$6, notes=$7, updated_at=now() where payment_id=$1`, [input.paymentId, amount, status, input.receiptDate, input.method || "", input.reference || "", input.notes || ""]);
      } else {
        await query(
          `insert into payments (payment_id, invoice_id, amount_inr, transaction_type, status, receipt_date, method, reference, notes, source_class) values ($1,$2,$3,'receipt',$4,$5,$6,$7,$8,'USER')`,
          [nid("PAY"), input.invoiceId, amount, status, input.receiptDate, input.method || "", input.reference || "", input.notes || "Entered in the workspace. Not a source-workbook bank receipt."],
        );
      }
      await touch(query, { action: "payment", entityType: "payment", entityId: input.invoiceId, summary: `Recorded a ${status} payment of ₹${amount.toLocaleString("en-IN")}.`, detail: { amount, status } });
    });
    return { ok: true };
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not save the payment.");
  }
}

export async function deleteInvoice(invoiceId: string): Promise<Result> {
  try {
    await change(async (query) => {
      const row = await query<{ source_class: string }>(`select source_class from invoices where invoice_id = $1`, [invoiceId]);
      if (!row.length) throw new Error("That invoice is not in the ledger.");
      if (row[0].source_class === "SOURCE") throw new Error("Source records are not deleted.");
      await query(`delete from invoices where invoice_id = $1`, [invoiceId]);
      await touch(query, { action: "delete", entityType: "invoice", entityId: invoiceId, summary: `Deleted invoice ${invoiceId}.` });
    });
    return { ok: true };
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not delete the invoice.");
  }
}

export async function addNote(entityType: string, entityId: string, body: string, author: string): Promise<Result> {
  if (!body.trim()) return fail("Write a note first.");
  if (!["brand", "opportunity", "campaign", "experiment"].includes(entityType)) return fail("Notes attach to a brand, opportunity, campaign or experiment.");
  try {
    await change(async (query) => {
      await query(`insert into notes (entity_type, entity_id, body, author) values ($1,$2,$3,$4)`, [entityType, entityId, body.trim(), author || "Workspace"]);
      await touch(query, { action: "note", entityType, entityId, summary: `Note added on ${entityId}.` });
    });
    return { ok: true };
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not save the note.");
  }
}

export async function setRadar(key: string, status: string, snoozedUntil?: string | null, note?: string): Promise<Result> {
  if (!["open", "resolved", "dismissed", "snoozed"].includes(status)) return fail("That is not a radar status.");
  if (status === "snoozed" && !isIsoDate(snoozedUntil)) return fail("Snooze needs a date.");
  try {
    await change(async (query) => {
      await query(
        `insert into radar_states (alert_key, status, snoozed_until, note) values ($1,$2,$3,$4)
         on conflict (alert_key) do update set status = excluded.status, snoozed_until = excluded.snoozed_until, note = excluded.note, updated_at = now()`,
        [key, status, status === "snoozed" ? snoozedUntil : null, note || ""],
      );
      await touch(query, { action: "radar", entityType: "radar", entityId: key, summary: `Radar item ${status}.` });
    });
    return { ok: true };
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not update the radar.");
  }
}

export async function saveAssumptions(value: unknown): Promise<Result> {
  try {
    await change(async (query) => {
      await query(`update forecast_assumptions set value = $1::jsonb, updated_at = now() where key = 'active'`, [JSON.stringify(value)]);
      await touch(query, { action: "assumptions", entityType: "assumptions", summary: "Forecast assumptions updated." });
    });
    return { ok: true };
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not save assumptions.");
  }
}

export async function saveCashGoal(target: number, stretch: number): Promise<Result> {
  if (money(target) == null || money(stretch) == null) return fail("Targets have to be whole rupees.");
  try {
    await change(async (query) => {
      await query(`update goals set target_value=$1, stretch_value=$2, updated_at=now() where key='cash_collected'`, [target, stretch]);
      await touch(query, { action: "goal", entityType: "goal", summary: "Cash planning target updated.", detail: { target, stretch } });
    });
    return { ok: true };
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not save the target.");
  }
}

export async function saveScenario(input: { scenarioId?: string; name: string; kind?: string; params: unknown; results: unknown; asOf: string; notes?: string }): Promise<Result> {
  if (!input.name.trim()) return fail("Name the scenario.");
  try {
    await change(async (query) => {
      const id = input.scenarioId || nid("SCN");
      await query(
        `insert into scenario_snapshots (scenario_id, name, kind, params, results, as_of, notes, source_class) values ($1,$2,$3,$4::jsonb,$5::jsonb,$6,$7,'USER')
         on conflict (scenario_id) do update set name=excluded.name, params=excluded.params, results=excluded.results, notes=excluded.notes, updated_at=now()`,
        [id, input.name.trim(), input.kind || "custom", JSON.stringify(input.params), JSON.stringify(input.results), input.asOf, input.notes || ""],
      );
      await touch(query, { action: "scenario", entityType: "scenario", entityId: id, summary: `Saved scenario ${input.name.trim()}.` });
    });
    return { ok: true };
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not save the scenario.");
  }
}

export async function saveExperiment(input: Record<string, unknown> & { experimentId?: string; name: string; hypothesis: string }): Promise<Result & { id?: string }> {
  if (!input.name.trim() || !input.hypothesis.trim()) return fail("An experiment needs a name and a hypothesis.");
  try {
    const id = await change(async (query) => {
      const experimentId = input.experimentId || nid("EXP");
      if (!input.experimentId) {
        await query(
          `insert into experiments (experiment_id, name, hypothesis, problem_statement, target_audience, intervention, primary_metric, secondary_metrics, success_threshold, failure_threshold, min_sample, budget_inr, owner_id, campaign_id, start_date, end_date, status, success_criteria, failure_criteria, limitations, source_class)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,'USER')`,
          [experimentId, input.name.trim(), input.hypothesis.trim(), input.problem || "", input.audience || "", input.intervention || "", input.primaryMetric || "Conversion rate", input.secondaryMetrics || "", Number(input.successThreshold ?? 0.3), Number(input.failureThreshold ?? 0.1), Number(input.minSample ?? 20), Number(input.budgetInr ?? 0), input.ownerId || null, input.campaignId || null, input.startDate || null, input.endDate || null, input.status || "planned", input.successCriteria || "", input.failureCriteria || "", input.limitations || ""],
        );
      } else {
        await query(
          `update experiments set name=$2, hypothesis=$3, problem_statement=$4, intervention=$5, success_threshold=$6, failure_threshold=$7, min_sample=$8, budget_inr=$9, status=$10, results=$11, decision=$12, updated_at=now() where experiment_id=$1`,
          [experimentId, input.name.trim(), input.hypothesis.trim(), input.problem || "", input.intervention || "", Number(input.successThreshold ?? 0.3), Number(input.failureThreshold ?? 0.1), Number(input.minSample ?? 20), Number(input.budgetInr ?? 0), input.status || "planned", input.results || "", input.decision || null],
        );
      }
      await touch(query, { action: "experiment", entityType: "experiment", entityId: experimentId, summary: `Saved experiment ${input.name.trim()}.` });
      return experimentId;
    });
    return { ok: true, id };
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not save the experiment.");
  }
}

export async function addObservation(input: { experimentId: string; observedOn: string; exposures: number; conversions: number; note?: string }): Promise<Result> {
  if (!isIsoDate(input.observedOn)) return fail("Observation date is required.");
  if (!Number.isInteger(input.exposures) || input.exposures < 0 || !Number.isInteger(input.conversions) || input.conversions < 0) return fail("Exposures and conversions have to be whole numbers.");
  if (input.conversions > input.exposures) return fail("Conversions cannot exceed exposures.");
  try {
    await change(async (query) => {
      await query(`insert into experiment_observations (experiment_id, observed_on, exposures, conversions, note, source_class) values ($1,$2,$3,$4,$5,'USER')`, [input.experimentId, input.observedOn, input.exposures, input.conversions, input.note || ""]);
      await touch(query, { action: "observation", entityType: "experiment", entityId: input.experimentId, summary: `Recorded an observation on ${input.experimentId}.` });
    });
    return { ok: true };
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not record the observation.");
  }
}

export async function recordDecision(input: { experimentId: string; decision: string; rationale: string; decidedBy: string }): Promise<Result> {
  if (!input.decision.trim() || !input.rationale.trim()) return fail("A decision needs a choice and a reason.");
  try {
    await change(async (query, day) => {
      await query(`insert into experiment_decisions (experiment_id, decision, rationale, decided_on, decided_by) values ($1,$2,$3,$4,$5)`, [input.experimentId, input.decision.trim(), input.rationale.trim(), day, input.decidedBy || "Workspace"]);
      await query(`update experiments set decision=$2, status='decided', updated_at=now() where experiment_id=$1`, [input.experimentId, input.decision.trim()]);
      await touch(query, { action: "decision", entityType: "experiment", entityId: input.experimentId, summary: `Decision recorded on ${input.experimentId}: ${input.decision}.` });
    });
    return { ok: true };
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not record the decision.");
  }
}

export async function setModel(model: string): Promise<Result> {
  if (!isChatModel(model)) return fail("That model is not available in this workspace.");
  if (!allowWrite()) return fail("Too many changes in the last minute. Wait and try again.");
  await sql(`insert into settings (key, value) values ('model', $1::jsonb) on conflict (key) do update set value = excluded.value, updated_at = now()`, [JSON.stringify(model)]);
  return { ok: true };
}

export async function dismissOnboarding(): Promise<void> {
  await sql(`insert into settings (key, value) values ('onboarding', 'false'::jsonb) on conflict (key) do update set value = 'false'::jsonb, updated_at = now()`);
}

const resets: number[] = [];

function allowReset(): boolean {
  const now = Date.now();
  while (resets.length && now - resets[0] > 60_000) resets.shift();
  if (resets.length >= 2) return false;
  resets.push(now);
  return true;
}

export async function resetWorkspace(): Promise<Result> {
  if (process.env.CURSOR_APP_ID?.trim() || process.env.VERCEL?.trim()) return fail("This published desk cannot be reset from the browser.");
  if (!allowReset()) return fail("The demo was just reset. Wait a minute before resetting it again.");
  try {
    await resetDemoDb();
    invalidateWorld();
    return { ok: true };
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Reset failed.");
  }
}

export async function applyProposal(payload: Record<string, unknown>, actor = "FESTRA"): Promise<Result> {
  if (payload.kind === "create_tasks" && Array.isArray(payload.tasks)) {
    return createTasks(payload.tasks as TaskInput[], actor);
  }
  if (payload.kind === "update_budget") {
    return setBudget(String(payload.campaignId ?? ""), Number(payload.budgetInr), actor);
  }
  if (payload.kind === "update_opportunity") {
    if (payload.stage) {
      const staged = await setStage({ opportunityId: String(payload.opportunityId), stage: String(payload.stage), proposed: payload.proposed == null ? undefined : Number(payload.proposed), actor });
      if (!staged.ok) return staged;
    }
    return patchOpportunity({
      opportunityId: String(payload.opportunityId),
      proposed: payload.stage ? undefined : payload.proposed == null ? undefined : Number(payload.proposed),
      ownerId: payload.ownerId === undefined ? undefined : (payload.ownerId as string | null),
      nextAction: payload.nextAction === undefined ? undefined : String(payload.nextAction),
      nextActionDue: payload.nextActionDue === undefined ? undefined : String(payload.nextActionDue),
    });
  }
  return fail("This proposal type cannot be applied.");
}

export async function decideProposal(proposalId: string, decision: "approve" | "reject", ownerSub: string): Promise<Result> {
  if (!ownerSub) return fail("Sign in to decide a proposal.");
  if (!allowWrite()) return fail("Too many changes in the last minute. Wait and try again.");
  const next = decision === "approve" ? "applying" : "rejected";
  const rows = await sql<{ payload: unknown }>(
    `update ai_action_proposals p set status = $2
     from ai_conversations c
     where p.proposal_id = $1 and p.status = 'pending' and p.conversation_id = c.conversation_id and c.owner_sub = $3
     returning p.payload`,
    [proposalId, next, ownerSub],
  );
  if (!rows.length) return fail("That proposal is not pending in your chat.");
  if (decision === "reject") {
    await sql(`update ai_action_proposals set decided_at = now() where proposal_id = $1`, [proposalId]);
    return { ok: true };
  }
  const raw = rows[0].payload;
  const payload = (typeof raw === "string" ? JSON.parse(raw) : raw) as Record<string, unknown>;
  const applied = await applyProposal(payload, "FESTRA");
  await sql(
    `update ai_action_proposals set status = $2, result = $3::jsonb, decided_at = now() where proposal_id = $1`,
    [proposalId, applied.ok ? "applied" : "failed", JSON.stringify(applied)],
  );
  return applied;
}
