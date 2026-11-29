import { CASH_BASE, CASH_DEADLINE, CASH_STRETCH, DEFAULT_ASSUMPTIONS, TEAM_ROLES } from "./defaults";
import { addDays, kolkataDate, toMs } from "./time";
import type {
  Assumptions,
  Budget,
  Campaign,
  Experiment,
  HistoryRow,
  Interaction,
  Invoice,
  Member,
  Observation,
  Opportunity,
  Payment,
  Qualification,
  QualificationRow,
  SourceClass,
  Stage,
  Task,
  World,
} from "./types";

export interface WorkbookFile {
  sheets: Record<string, Record<string, unknown>[]>;
}

export interface DedupeResult<T> {
  rows: T[];
  duplicateIds: string[];
  conflicts: string[];
}

/** Identical stable ids are import retries. A repeated id with a different payload is a conflict; the first row is kept and the id is reported. */
export function dedupe<T>(rows: T[], idOf: (row: T) => string, payloadOf: (row: T) => string): DedupeResult<T> {
  const seen = new Map<string, string>();
  const out: T[] = [];
  const duplicateIds: string[] = [];
  const conflicts: string[] = [];
  for (const row of rows) {
    const id = idOf(row);
    const payload = payloadOf(row);
    const prev = seen.get(id);
    if (prev == null) {
      seen.set(id, payload);
      out.push(row);
    } else {
      duplicateIds.push(id);
      if (prev !== payload) conflicts.push(id);
    }
  }
  return { rows: out, duplicateIds, conflicts };
}

function str(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  return value == null ? "" : String(value);
}

function num(row: Record<string, unknown>, key: string): number {
  const value = row[key];
  if (value == null || value === "") return 0;
  return Math.round(Number(value));
}

function stable(row: Record<string, unknown>): string {
  return JSON.stringify(row);
}

export function worldFromWorkbook(file: WorkbookFile, assumptions: Assumptions = DEFAULT_ASSUMPTIONS): World {
  const sheets = file.sheets;
  const audit: World["importAudit"] = [];
  const take = <T>(table: string, rows: T[], idOf: (row: T) => string): T[] => {
    const result = dedupe(rows, idOf, (row) => stable(row as unknown as Record<string, unknown>));
    audit.push({ table, raw: rows.length, unique: result.rows.length, duplicateIds: result.duplicateIds });
    if (result.conflicts.length) {
      throw new Error(`${table} has conflicting duplicate ids: ${result.conflicts.join(", ")}`);
    }
    return result.rows;
  };

  const eventRow = sheets.event[0];
  const teamIds = new Map<string, string>();
  const remember = (id: string, name: string) => {
    if (id && name && !teamIds.has(id)) teamIds.set(id, name);
  };
  for (const row of sheets.brands) remember(str(row, "owner_id"), str(row, "owner_name"));
  for (const row of sheets.campaigns) remember(str(row, "owner_id"), str(row, "owner_name"));
  for (const row of sheets.opportunity_history) remember(str(row, "owner_id"), str(row, "owner_name"));

  const team: Member[] = [...teamIds.entries()]
    .map(([id, name]) => ({ id, name, role: TEAM_ROLES[id] ?? "Festival partnerships" }))
    .sort((a, b) => a.id.localeCompare(b.id));

  const brands = take("brands", sheets.brands, (r) => str(r, "brand_id")).map((row) => ({
    id: str(row, "brand_id"),
    name: str(row, "brand_name"),
    industry: str(row, "industry"),
    ownerId: str(row, "owner_id"),
    createdAt: toMs(row.created_at),
    sourceClass: "SOURCE" as const,
  }));

  const contacts = take("contacts", sheets.contacts, (r) => str(r, "contact_id")).map((row) => ({
    id: str(row, "contact_id"),
    name: str(row, "contact_name"),
    title: str(row, "job_title"),
    brandId: str(row, "brand_id"),
    createdAt: toMs(row.created_at),
    sourceClass: "SOURCE" as const,
  }));

  const campaigns: Campaign[] = take("campaigns", sheets.campaigns, (r) => str(r, "sponsor_campaign_id")).map((row) => ({
    id: str(row, "sponsor_campaign_id"),
    name: str(row, "campaign_name"),
    channel: str(row, "channel"),
    objective: str(row, "objective"),
    audience: str(row, "audience"),
    ownerId: str(row, "owner_id"),
    plannedStart: toMs(row.planned_start_at),
    plannedEnd: toMs(row.planned_end_at),
    createdAt: toMs(row.created_at),
    sourceClass: "SOURCE" as const,
  }));

  const interactions: Interaction[] = take("interactions", sheets.interactions, (r) => str(r, "interaction_id")).map((row) => ({
    id: str(row, "interaction_id"),
    brandId: str(row, "brand_id"),
    contactId: str(row, "contact_id") || null,
    campaignId: str(row, "sponsor_campaign_id") || null,
    ownerId: str(row, "owner_id") || null,
    channel: str(row, "channel"),
    eventType: str(row, "event_type"),
    outcome: str(row, "outcome"),
    summary: str(row, "summary"),
    at: toMs(row.occurred_at),
    attemptId: str(row, "attempt_id") || null,
    originId: str(row, "origin_interaction_id") || null,
    sourceClass: "SOURCE" as const,
  }));

  const qualifications: QualificationRow[] = take("qualification_history", sheets.qualification_history, (r) => str(r, "history_id")).map(
    (row, index) => ({
      id: str(row, "history_id"),
      seq: index + 1,
      brandId: str(row, "brand_id"),
      status: str(row, "qualification_status") as Qualification,
      reason: str(row, "reason"),
      campaignId: str(row, "sponsor_campaign_id") || null,
      at: toMs(row.effective_at),
      sourceClass: "SOURCE" as const,
    }),
  );

  const opportunities: Opportunity[] = take("opportunities", sheets.opportunities, (r) => str(r, "opportunity_id")).map((row) => ({
    id: str(row, "opportunity_id"),
    name: str(row, "opportunity_name"),
    brandId: str(row, "brand_id"),
    contactId: str(row, "primary_contact_id") || null,
    campaignId: str(row, "sponsor_campaign_id") || null,
    support: str(row, "support_type") === "in_kind" ? "in_kind" : "cash",
    createdAt: toMs(row.created_at),
    sourceClass: "SOURCE" as const,
    nextAction: null,
    nextActionDue: null,
    expectedClose: null,
  }));

  const history: HistoryRow[] = take("opportunity_history", sheets.opportunity_history, (r) => str(r, "history_id")).map(
    (row, index) => ({
      id: str(row, "history_id"),
      seq: index + 1,
      opportunityId: str(row, "opportunity_id"),
      stage: str(row, "stage") as Stage,
      proposed: num(row, "proposed_value_inr"),
      confirmed: num(row, "confirmed_value_inr"),
      ownerId: str(row, "owner_id") || null,
      at: toMs(row.effective_at),
      note: null,
      sourceClass: "SOURCE" as const,
    }),
  );

  const activations = take("activations", sheets.activations, (r) => str(r, "activation_id")).map((row) => ({
    id: str(row, "activation_id"),
    brandId: str(row, "brand_id"),
    opportunityId: str(row, "opportunity_id"),
    attendeeCampaignId: str(row, "attendee_campaign_id"),
    attendeeCampaignName: str(row, "attendee_campaign_name"),
    note: str(row, "activation_note"),
    at: toMs(row.linked_at),
    sourceClass: "SOURCE" as const,
  }));

  const targets = sheets.targets.map((row) => ({
    at: toMs(row.effective_at),
    qualified: num(row, "qualified_brands_goal"),
    partnerships: num(row, "confirmed_partnerships_goal"),
    label: str(row, "target_version"),
    sourceClass: "SOURCE" as const,
  }));

  const world: World = {
    event: {
      name: str(eventRow, "event_name"),
      historyStart: String(eventRow.history_start).slice(0, 10),
      historyEnd: String(eventRow.history_end).slice(0, 10),
      startsAt: toMs(eventRow.event_starts_at),
      endsAt: toMs(eventRow.event_ends_at),
      timezone: str(eventRow, "timezone"),
      currency: str(eventRow, "currency"),
    },
    team,
    targets,
    brands,
    contacts,
    campaigns,
    budgets: [],
    spends: [],
    interactions,
    qualifications,
    opportunities,
    history,
    activations,
    invoices: [],
    payments: [],
    tasks: [],
    comments: [],
    experiments: [],
    observations: [],
    expDecisions: [],
    assumptions,
    goals: [
      {
        key: "cash_collected",
        label: "Cash collected before the gate",
        target: CASH_BASE,
        stretch: CASH_STRETCH,
        deadline: CASH_DEADLINE,
        unit: "inr",
        sourceClass: "ASSUMPTION",
      },
    ],
    radar: [],
    importAudit: audit,
  };
  applySimulation(world);
  return world;
}

const BUDGETS: Record<string, Omit<Budget, "campaignId" | "sourceClass">> = {
  SC01: { budgetInr: 60_000, targetQualified: 20, targetOpportunities: 12, targetValue: 400_000, status: "active", ownerId: "T02", notes: "Simulated management budget. The source campaign has no spend figure." },
  SC02: { budgetInr: 40_000, targetQualified: 8, targetOpportunities: 8, targetValue: 700_000, status: "active", ownerId: "T01", notes: "Simulated management budget for relationship time and partner gifting." },
  SC03: { budgetInr: 45_000, targetQualified: 12, targetOpportunities: 8, targetValue: 300_000, status: "active", ownerId: "T01", notes: "Simulated management budget. The source campaign has no spend figure." },
  SC04: { budgetInr: 20_000, targetQualified: 10, targetOpportunities: 8, targetValue: 500_000, status: "active", ownerId: "T02", notes: "Simulated management budget for the partner form and follow-up." },
  SC05: { budgetInr: 50_000, targetQualified: 12, targetOpportunities: 10, targetValue: 700_000, status: "active", ownerId: "T05", notes: "Simulated management budget for creator referral fees and time." },
  SC06: { budgetInr: 20_000, targetQualified: 8, targetOpportunities: 6, targetValue: 250_000, status: "active", ownerId: "T02", notes: "Simulated management budget. Revival has not confirmed a partnership in the source book." },
};

const SPEND: { campaignId: string; spentOn: string; amount: number }[] = [
  { campaignId: "SC01", spentOn: "2025-01-31", amount: 15_000 },
  { campaignId: "SC01", spentOn: "2025-02-28", amount: 15_000 },
  { campaignId: "SC01", spentOn: "2025-03-31", amount: 15_000 },
  { campaignId: "SC02", spentOn: "2025-02-15", amount: 8_000 },
  { campaignId: "SC02", spentOn: "2025-03-15", amount: 10_000 },
  { campaignId: "SC03", spentOn: "2025-01-31", amount: 10_000 },
  { campaignId: "SC03", spentOn: "2025-02-28", amount: 10_000 },
  { campaignId: "SC03", spentOn: "2025-03-31", amount: 10_000 },
  { campaignId: "SC04", spentOn: "2025-02-01", amount: 8_000 },
  { campaignId: "SC05", spentOn: "2025-02-15", amount: 10_000 },
  { campaignId: "SC05", spentOn: "2025-03-20", amount: 15_000 },
  { campaignId: "SC06", spentOn: "2025-02-10", amount: 6_000 },
  { campaignId: "SC06", spentOn: "2025-03-20", amount: 6_000 },
];

/**
 * The workbook has no bank ledger. Cash rows are a labelled simulation:
 * one invoice per confirmed cash partnership, issued the next day, due in 15 days.
 * Confirmed before 20 Mar: paid in full 10 days after issue.
 * Confirmed 20-28 Mar: 60% paid 12 days after issue, remainder open.
 * Confirmed on or after 29 Mar: invoiced, nothing received.
 * Beardo's partnership also has a failed attempt, which must not count as collected.
 */
export function simulateLedger(deals: { id: string; confirmedOn: string; amount: number }[]): { invoices: Invoice[]; payments: Payment[] } {
  const invoices: Invoice[] = [];
  const payments: Payment[] = [];
  const ordered = deals.slice().sort((a, b) => a.confirmedOn.localeCompare(b.confirmedOn) || a.id.localeCompare(b.id));
  ordered.forEach((deal, index) => {
    const issue = addDays(deal.confirmedOn, 1);
    const due = addDays(issue, 15);
    const invoiceId = `INV-SIM-${deal.id}`;
    invoices.push({
      id: invoiceId,
      number: `CF25-${String(index + 1).padStart(3, "0")}`,
      opportunityId: deal.id,
      amount: deal.amount,
      issueDate: issue,
      dueDate: due,
      status: "issued",
      notes: "SIMULATED. Generated from the confirmed cash value. The source workbook contains no invoice or bank receipt.",
      sourceClass: "SIMULATED",
    });
    if (deal.id === "O001") {
      payments.push({
        id: `PAY-SIM-${deal.id}-FAIL`,
        invoiceId,
        amount: deal.amount,
        type: "receipt",
        status: "failed",
        receiptDate: addDays(issue, 3),
        method: "NEFT",
        reference: `SIM-FAIL-${deal.id}`,
        notes: "SIMULATED failed collection attempt. Failed payments are excluded from cash collected.",
        sourceClass: "SIMULATED",
      });
    }
    let share = 0;
    let lag = 0;
    if (deal.confirmedOn < "2025-03-20") {
      share = 1;
      lag = 10;
    } else if (deal.confirmedOn < "2025-03-29") {
      share = 0.6;
      lag = 12;
    }
    if (share > 0) {
      payments.push({
        id: `PAY-SIM-${deal.id}`,
        invoiceId,
        amount: Math.round(deal.amount * share),
        type: "receipt",
        status: "completed",
        receiptDate: addDays(issue, lag),
        method: "NEFT",
        reference: `SIM-NEFT-${deal.id}`,
        notes: share === 1
          ? "SIMULATED full receipt under the demo collection rule. Not a historical bank record."
          : "SIMULATED partial receipt (60%) under the demo collection rule. The remainder is still outstanding.",
        sourceClass: "SIMULATED",
      });
    }
  });
  return { invoices, payments };
}

function applySimulation(world: World): void {
  world.budgets = world.campaigns.filter((c) => BUDGETS[c.id]).map((c) => ({
    campaignId: c.id,
    ...BUDGETS[c.id],
    sourceClass: "SIMULATED" as const,
  }));
  world.spends = SPEND.map((row, index) => ({
    id: `SPEND-${String(index + 1).padStart(3, "0")}`,
    campaignId: row.campaignId,
    spentOn: row.spentOn,
    amount: row.amount,
    note: "SIMULATED acquisition spend. The source workbook does not record campaign cost.",
    sourceClass: "SIMULATED" as const,
  }));

  const confirmed = confirmedCashDeals(world, "2025-04-20");
  const ledger = simulateLedger(confirmed);
  world.invoices = ledger.invoices;
  world.payments = ledger.payments;

  const names = new Map(world.brands.map((b) => [b.id, b.name]));
  const opps = new Map(world.opportunities.map((o) => [o.id, o]));
  const negotiating = openDeals(world, "2025-04-20").filter((d) => d.stage === "negotiating").sort((a, b) => b.days - a.days || b.proposed - a.proposed);
  const tasks: Task[] = negotiating.map((deal, index) => {
    const overdue = index < 4;
    const inProgress = index >= 4 && index < 6;
    return {
      id: `TSK-${String(index + 1).padStart(4, "0")}`,
      title: `Restart the ${names.get(opps.get(deal.id)!.brandId)} negotiation`,
      description: `${deal.name} has sat in negotiating for ${deal.days} days with ${deal.proposed.toLocaleString("en-IN")} proposed and nothing confirmed. Agree a close date or mark it lost.`,
      ownerId: deal.ownerId,
      brandId: opps.get(deal.id)!.brandId,
      opportunityId: deal.id,
      campaignId: opps.get(deal.id)!.campaignId,
      priority: deal.proposed >= 100_000 || overdue ? "high" : "medium",
      status: overdue ? "not_started" : inProgress ? "in_progress" : "not_started",
      due: overdue ? "2025-04-05" : inProgress ? "2025-04-18" : "2025-04-22",
      created: "2025-04-01",
      completed: null,
      notes: "",
      origin: "seed",
      sourceClass: "SIMULATED",
    };
  });
  for (const deal of negotiating) {
    const opp = opps.get(deal.id)!;
    opp.nextAction = `Follow up with a dated close plan`;
    opp.nextActionDue = tasks.find((t) => t.opportunityId === deal.id)?.due ?? "2025-04-22";
  }

  const overdueInvoices = world.invoices.filter((inv) => inv.dueDate < "2025-04-20" && outstandingOf(inv, world.payments, "2025-04-20") > 0);
  overdueInvoices.slice(0, 3).forEach((inv, index) => {
    const opp = opps.get(inv.opportunityId)!;
    tasks.push({
      id: `TSK-${String(tasks.length + 1).padStart(4, "0")}`,
      title: `Collect invoice ${inv.number}`,
      description: `${inrPlain(outstandingOf(inv, world.payments, "2025-04-20"))} is still open on ${names.get(opp.brandId)}. Due ${inv.dueDate}. This invoice is simulated.`,
      ownerId: ownerOf(world, opp.id, "2025-04-20"),
      brandId: opp.brandId,
      opportunityId: opp.id,
      campaignId: opp.campaignId,
      priority: "high",
      status: index === 2 ? "blocked" : "not_started",
      due: "2025-04-15",
      created: "2025-04-08",
      completed: null,
      notes: index === 2 ? "Accounts asked for the purchase order before releasing the balance." : "",
      origin: "seed",
      sourceClass: "SIMULATED",
    });
  });

  const qualifiedOpen = countQualifiedWithoutOpportunity(world, "2025-04-20");
  tasks.push({
    id: `TSK-${String(tasks.length + 1).padStart(4, "0")}`,
    title: "Review qualified brands with no opportunity",
    description: `${qualifiedOpen} qualified brands have no partner opportunity. Pick the ones worth a proposal this week and leave the rest.`,
    ownerId: "T01",
    brandId: null,
    opportunityId: null,
    campaignId: null,
    priority: "medium",
    status: "completed",
    due: "2025-04-04",
    created: "2025-03-28",
    completed: "2025-04-03",
    notes: "Shortlist prepared. Tasks for the chosen brands still need owners.",
    origin: "seed",
    sourceClass: "SIMULATED",
  });
  world.tasks = tasks;
  world.comments = [
    {
      id: 1,
      taskId: tasks[0]?.id ?? "TSK-0001",
      author: "Riya Kapoor",
      body: "They asked for a smaller cash package. Send two options, not a new discount by default.",
      at: toMs("2025-04-02T11:00:00+05:30"),
    },
  ];

  world.experiments = experimentSeed();
  world.observations = observationSeed(world);
}

function inrPlain(value: number): string {
  return `₹${value.toLocaleString("en-IN")}`;
}

function outstandingOf(invoice: Invoice, payments: Payment[], asOf: string): number {
  const paid = payments
    .filter((p) => p.invoiceId === invoice.id && p.status === "completed" && p.receiptDate <= asOf)
    .reduce((sum, p) => sum + p.amount, 0);
  return Math.max(0, invoice.amount - paid);
}

interface DealSnap {
  id: string;
  name: string;
  stage: Stage;
  proposed: number;
  confirmed: number;
  ownerId: string | null;
  at: number;
  days: number;
  support: "cash" | "in_kind";
}

function versionsAt(world: World, asOf: string): Map<string, HistoryRow> {
  const cutoff = toMs(`${asOf}T23:59:59.999+05:30`);
  const best = new Map<string, HistoryRow>();
  for (const row of world.history) {
    if (row.at > cutoff) continue;
    const cur = best.get(row.opportunityId);
    if (!cur || row.at > cur.at || (row.at === cur.at && row.seq > cur.seq)) best.set(row.opportunityId, row);
  }
  return best;
}

function confirmedCashDeals(world: World, asOf: string): { id: string; confirmedOn: string; amount: number }[] {
  const cutoff = toMs(`${asOf}T23:59:59.999+05:30`);
  const opps = new Map(world.opportunities.map((o) => [o.id, o]));
  const out: { id: string; confirmedOn: string; amount: number }[] = [];
  for (const [id, opp] of opps) {
    if (opp.support !== "cash" || opp.createdAt > cutoff) continue;
    const rows = world.history.filter((h) => h.opportunityId === id && h.at <= cutoff).sort((a, b) => a.at - b.at || a.seq - b.seq);
    const confirmed = rows.find((h) => h.stage === "partner_confirmed");
    const latest = rows[rows.length - 1];
    if (confirmed && latest?.stage === "partner_confirmed") {
      out.push({ id, confirmedOn: kolkataDate(confirmed.at), amount: latest.confirmed });
    }
  }
  return out;
}

function openDeals(world: World, asOf: string): DealSnap[] {
  const cutoff = toMs(`${asOf}T23:59:59.999+05:30`);
  const opps = new Map(world.opportunities.map((o) => [o.id, o]));
  const latest = versionsAt(world, asOf);
  const deals: DealSnap[] = [];
  for (const [id, version] of latest) {
    const opp = opps.get(id);
    if (!opp || opp.createdAt > cutoff) continue;
    deals.push({
      id,
      name: opp.name,
      stage: version.stage,
      proposed: version.proposed,
      confirmed: version.stage === "partner_confirmed" ? version.confirmed : 0,
      ownerId: version.ownerId,
      at: version.at,
      days: Math.max(0, Math.round((cutoff - version.at) / 86_400_000)),
      support: opp.support,
    });
  }
  return deals;
}

function countQualifiedWithoutOpportunity(world: World, asOf: string): number {
  const cutoff = toMs(`${asOf}T23:59:59.999+05:30`);
  const latest = new Map<string, QualificationRow>();
  for (const row of world.qualifications) {
    if (row.at > cutoff) continue;
    const cur = latest.get(row.brandId);
    if (!cur || row.at > cur.at || (row.at === cur.at && row.seq > cur.seq)) latest.set(row.brandId, row);
  }
  const withOpp = new Set(world.opportunities.filter((o) => o.createdAt <= cutoff).map((o) => o.brandId));
  let count = 0;
  for (const row of latest.values()) if (row.status === "qualified" && !withOpp.has(row.brandId)) count += 1;
  return count;
}

function ownerOf(world: World, opportunityId: string, asOf: string): string | null {
  return versionsAt(world, asOf).get(opportunityId)?.ownerId ?? null;
}

function experimentSeed(): Experiment[] {
  const common = {
    sourceClass: "USER" as SourceClass,
    status: "observing" as const,
    results: "",
    decision: null,
    startDate: "2025-01-20",
    endDate: "2025-04-10",
  };
  return [
    {
      ...common,
      id: "EXP-01",
      name: "Warm introduction engine",
      hypothesis: "Relevant introductions from existing partners improve the proportion of brands that become qualified opportunities.",
      problem: "Cold outreach creates conversations that do not become partnerships. Warm introductions are few, and the team has not decided whether to spend more time asking for them.",
      audience: "Brands introduced by alumni and existing partners.",
      intervention: "Ask every confirmed partner and five alumni for one named introduction, with a forwarded note, instead of adding another cold sequence.",
      primaryMetric: "Qualification rate: qualified brands divided by brands reached.",
      secondaryMetrics: "Confirmed cash value per brand reached. Share of introductions that book a meeting.",
      baselineRate: null,
      targetRate: 0.5,
      successThreshold: 0.4,
      failureThreshold: 0.15,
      minSample: 20,
      budgetInr: 15_000,
      ownerId: "T01",
      campaignId: "SC02",
      successCriteria: "Qualification rate stays at or above 40% once at least 20 brands have been introduced.",
      failureCriteria: "Qualification rate falls to 15% or below after 20 introductions, or partners stop making introductions.",
      limitations: "The current figures are an observational baseline from the source book, not a controlled test. Eight introductions cannot establish a causal lift.",
    },
    {
      ...common,
      id: "EXP-02",
      name: "Creator network referrals",
      hypothesis: "Creator relationships provide access to brands with a stronger festival-audience fit than a generic purchased list.",
      problem: "The team cannot tell whether creator referrals are a repeatable source or a lucky cluster of brands.",
      audience: "Brands referred by creators and community partners.",
      intervention: "Brief ten creators with a one-page audience fit note and a single package, and compare qualification rate with cold email.",
      primaryMetric: "Qualification rate: qualified brands divided by brands reached.",
      secondaryMetrics: "Confirmed cash value. Share of referred brands in personal care, food and consumer products.",
      baselineRate: null,
      targetRate: 0.45,
      successThreshold: 0.4,
      failureThreshold: 0.15,
      minSample: 20,
      budgetInr: 20_000,
      ownerId: "T05",
      campaignId: "SC05",
      successCriteria: "Qualification rate at or above 40% after 20 referred brands, with cash partnerships continuing to appear.",
      failureCriteria: "Qualification rate at or below 15% after 20 referred brands.",
      limitations: "Nineteen referred brands sit just under the sample rule. Association with confirmed value is not proof the creator caused the partnership.",
    },
    {
      ...common,
      id: "EXP-03",
      name: "Verticalised outbound",
      hypothesis: "Industry-specific outreach and a tailored sponsorship package convert to proposals more often than the generic discovery email.",
      problem: "Brand Discovery Email reached the most brands and confirmed no cash. The team does not yet know whether a narrower brief would change that, or whether outbound is the wrong motion entirely.",
      audience: "Uncontacted marketing leads at food, personal-care and consumer brands only.",
      intervention: "Pause the generic sequence. Send one vertical brief and one package to a fresh list of 40 brands. Do not mix the result with the old generic sends.",
      primaryMetric: "Proposal rate: brands that receive a proposal divided by brands reached.",
      secondaryMetrics: "Positive reply rate. Cost per proposal.",
      baselineRate: null,
      targetRate: 0.2,
      successThreshold: 0.2,
      failureThreshold: 0.05,
      minSample: 30,
      budgetInr: 15_000,
      ownerId: "T02",
      campaignId: "SC01",
      status: "planned",
      startDate: null,
      endDate: null,
      successCriteria: "At least 20% of a 30-brand vertical list reach a proposal.",
      failureCriteria: "Proposal rate at or below 5% after 30 brands, matching the generic programme's inability to confirm cash.",
      limitations: "No verticalised sends exist in the source book. Until the list is worked, this experiment has no result.",
    },
    {
      ...common,
      id: "EXP-04",
      name: "Partner interest form",
      hypothesis: "Less friction and a clearer statement of sponsorship outcomes increase the share of inbound submissions that qualify.",
      problem: "The form already qualifies well, on a small base. The team has not tested whether a clearer offer would bring more of the same quality, or more of the wrong brands.",
      audience: "Brands that find the festival partner form.",
      intervention: "Rewrite the form to ask for budget range, audience fit and a decision date, and show two outcome examples. Keep the old form's baseline separate from the new submissions.",
      primaryMetric: "Qualification rate of brands that submit the form.",
      secondaryMetrics: "Submissions per week. Confirmed cash value per submission.",
      baselineRate: null,
      targetRate: 0.6,
      successThreshold: 0.55,
      failureThreshold: 0.3,
      minSample: 20,
      budgetInr: 8_000,
      ownerId: "T02",
      campaignId: "SC04",
      successCriteria: "Qualification rate at or above 55% after 20 submissions on the rewritten form.",
      failureCriteria: "Qualification rate at or below 30% after 20 submissions, or volume collapses.",
      limitations: "What is loaded today is the baseline form, not the rewritten one. Seventeen submissions are short of the sample rule.",
    },
    {
      ...common,
      id: "EXP-05",
      name: "Dormant opportunity revival",
      hypothesis: "A personal revival note can reopen selected dormant relationships at a lower cost than acquiring a new prospect.",
      problem: "Past Conversation Revival qualified a handful of brands and confirmed none. Blanket revival may be cheaper than cold email and still be a poor use of the week.",
      audience: "Qualified brands with no live opportunity, not every brand that went quiet.",
      intervention: "Send one personal note, from the owner, only to qualified brands that never received a proposal. Stop the generic revival sequence.",
      primaryMetric: "Proposal rate: brands reached that then receive a proposal.",
      secondaryMetrics: "Confirmed cash. Cost per proposal.",
      baselineRate: null,
      targetRate: 0.35,
      successThreshold: 0.35,
      failureThreshold: 0.1,
      minSample: 20,
      budgetInr: 8_000,
      ownerId: "T02",
      campaignId: "SC06",
      successCriteria: "At least 35% of a 20-brand qualified-only revival list receive a proposal.",
      failureCriteria: "Proposal rate at or below 10% after 20 brands.",
      limitations: "The observation below is the old blanket revival, which is a different audience from the one this hypothesis now targets. It is not a test of the narrower list.",
    },
  ];
}

function observationSeed(world: World): Observation[] {
  const asOf = "2025-04-20";
  const counts = campaignObservation(world, asOf);
  const rows: { experimentId: string; exposures: number; conversions: number; note: string }[] = [
    { experimentId: "EXP-01", exposures: counts.SC02.reached, conversions: counts.SC02.qualified, note: "Observational baseline from source records: brands reached and brands whose latest qualification source is this campaign and whose status is qualified. Not a randomised test." },
    { experimentId: "EXP-02", exposures: counts.SC05.reached, conversions: counts.SC05.qualified, note: "Observational baseline from source records. One brand short of the 20-brand sample rule if the book is unchanged." },
    { experimentId: "EXP-04", exposures: counts.SC04.reached, conversions: counts.SC04.qualified, note: "Baseline of the current form, before any rewrite. Observational, and short of the sample rule." },
    { experimentId: "EXP-05", exposures: counts.SC06.reached, conversions: counts.SC06.proposals, note: "Blanket revival, not the qualified-only list in the hypothesis. Conversions count brands reached whose opportunity reached a proposal. Observational." },
  ];
  return rows.map((row, index) => ({
    id: index + 1,
    experimentId: row.experimentId,
    observedOn: asOf,
    exposures: row.exposures,
    conversions: row.conversions,
    note: row.note,
    sourceClass: "SIMULATED" as const,
  }));
}

function campaignObservation(world: World, asOf: string): Record<string, { reached: number; qualified: number; proposals: number }> {
  const cutoff = toMs(`${asOf}T23:59:59.999+05:30`);
  const reached = new Map<string, Set<string>>();
  for (const row of world.interactions) {
    if (row.at > cutoff || !row.campaignId) continue;
    const set = reached.get(row.campaignId) ?? new Set<string>();
    set.add(row.brandId);
    reached.set(row.campaignId, set);
  }
  const qual = new Map<string, QualificationRow>();
  for (const row of world.qualifications) {
    if (row.at > cutoff) continue;
    const cur = qual.get(row.brandId);
    if (!cur || row.at > cur.at || (row.at === cur.at && row.seq > cur.seq)) qual.set(row.brandId, row);
  }
  const qualifiedByCampaign = new Map<string, number>();
  for (const row of qual.values()) {
    if (row.status === "qualified" && row.campaignId) {
      qualifiedByCampaign.set(row.campaignId, (qualifiedByCampaign.get(row.campaignId) ?? 0) + 1);
    }
  }
  const proposalBrands = new Map<string, Set<string>>();
  const opps = new Map(world.opportunities.map((o) => [o.id, o]));
  const seen = new Set<string>();
  for (const row of world.history) {
    if (row.at > cutoff) continue;
    if (!PROPOSAL_STAGES.has(row.stage)) continue;
    const opp = opps.get(row.opportunityId);
    if (!opp?.campaignId) continue;
    const key = `${opp.campaignId}:${opp.brandId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const set = proposalBrands.get(opp.campaignId) ?? new Set<string>();
    set.add(opp.brandId);
    proposalBrands.set(opp.campaignId, set);
  }
  const out: Record<string, { reached: number; qualified: number; proposals: number }> = {};
  for (const campaign of world.campaigns) {
    out[campaign.id] = {
      reached: reached.get(campaign.id)?.size ?? 0,
      qualified: qualifiedByCampaign.get(campaign.id) ?? 0,
      proposals: proposalBrands.get(campaign.id)?.size ?? 0,
    };
  }
  return out;
}

const PROPOSAL_STAGES = new Set(["proposal_sent", "negotiating", "partner_confirmed", "lost", "withdrawn"]);

export function cloneAssumptions(value: Assumptions = DEFAULT_ASSUMPTIONS): Assumptions {
  return JSON.parse(JSON.stringify(value)) as Assumptions;
}
