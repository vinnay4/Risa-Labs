import { OPEN_STAGES } from "./types";
import type { Task, World } from "./types";
import { addDays, daysBetween, kolkataDate } from "./time";
import type { ResolvedOpp, View } from "./view";

export interface Evidence {
  type: string;
  id: string;
  label: string;
}

export interface Alert {
  key: string;
  type: string;
  severity: "high" | "medium" | "low";
  title: string;
  what: string;
  why: string;
  evidence: Evidence[];
  impactInr: number | null;
  impactNote: string | null;
  action: string;
  ownerId: string | null;
  ownerName: string | null;
  deadline: string | null;
  confidence: "high" | "medium" | "low";
  confidenceReason: string;
}

const SEVERITY = { high: 0, medium: 1, low: 2 };

export function buildRadar(world: World, view: View, tasks: Task[]): Alert[] {
  const alerts: Alert[] = [];
  const hidden = new Map(world.radar.map((r) => [r.key, r]));
  const visible = (key: string) => {
    const state = hidden.get(key);
    if (!state || state.status === "open") return true;
    if (state.status === "snoozed" && state.snoozedUntil && state.snoozedUntil < view.asOf) return true;
    return false;
  };

  const negotiating = view.opportunities.filter((o) => o.stage === "negotiating" && o.risks.includes("stale"));
  for (const deal of negotiating) alerts.push(staleDeal(view, deal));

  const proposals = view.opportunities.filter((o) => o.stage === "proposal_sent" && o.risks.includes("stale"));
  if (proposals.length) alerts.push(groupStage(view, "proposal_sent", proposals));

  const early = view.opportunities.filter((o) => (o.stage === "contacted" || o.stage === "prospecting") && o.risks.includes("stale"));
  if (early.length) alerts.push(groupStage(view, "early", early));

  const noNext = view.opportunities.filter((o) => OPEN_STAGES.includes(o.stage) && o.risks.includes("no_next_step") && !o.risks.includes("stale"));
  if (noNext.length) {
    alerts.push({
      key: "no-next-step",
      type: "no_next_step",
      severity: "medium",
      title: `${noNext.length} open deals have no next step`,
      what: "These opportunities are still open and nobody has written the next action.",
      why: "A deal without a next step waits on memory. The ones already flagged as stale are listed separately.",
      evidence: noNext.slice(0, 8).map(evidenceOpp),
      impactInr: Math.round(noNext.reduce((s, o) => s + (o.support === "cash" ? o.weighted : 0), 0) * view.assumptions.collectionRate),
      impactNote: "Modelled. Weighted cash value of these deals, times the collection-rate assumption. Not money lost.",
      action: "Write one next action and a date on each, or close it.",
      ownerId: null,
      ownerName: null,
      deadline: addDays(view.asOf, 3),
      confidence: "high",
      confidenceReason: "The absence of a next action is read from the opportunity record, not inferred.",
    });
  }

  const unowned = view.opportunities.filter((o) => o.risks.includes("no_owner"));
  if (unowned.length) {
    alerts.push({
      key: "no-owner",
      type: "missing_owner",
      severity: "high",
      title: `${unowned.length} open deals have no owner`,
      what: "The latest stage version has no owner.",
      why: "Unowned deals do not get followed up, and the radar cannot assign the work.",
      evidence: unowned.slice(0, 8).map(evidenceOpp),
      impactInr: unowned.reduce((s, o) => s + o.proposed, 0),
      impactNote: "Proposed value of unowned open deals. Not a forecast.",
      action: "Assign each one to a person before the next standup.",
      ownerId: null,
      ownerName: null,
      deadline: addDays(view.asOf, 1),
      confidence: "high",
      confidenceReason: "Owner is a field on the latest opportunity version.",
    });
  }

  const overdueTasks = tasks.filter((t) => t.status !== "completed" && t.due && t.due < view.asOf && t.created <= view.asOf);
  if (overdueTasks.length) {
    alerts.push({
      key: "tasks-overdue",
      type: "overdue_task",
      severity: "high",
      title: `${overdueTasks.length} tasks are past their due date`,
      what: `As of ${view.asOf}, ${overdueTasks.length} tasks are still open after the date they were due.`,
      why: "Overdue follow-ups are how negotiations go quiet.",
      evidence: overdueTasks.slice(0, 8).map((t) => ({ type: "task", id: t.id, label: t.title })),
      impactInr: null,
      impactNote: null,
      action: "Close, reassign, or move the date. Do not leave them red.",
      ownerId: null,
      ownerName: null,
      deadline: view.asOf,
      confidence: "high",
      confidenceReason: "Due date and status are on the task.",
    });
  }

  for (const invoice of world.invoices) {
    if (invoice.status !== "issued" || invoice.issueDate > view.asOf || invoice.dueDate >= view.asOf) continue;
    const opp = view.opportunities.find((o) => o.id === invoice.opportunityId);
    if (!opp || opp.cash.outstanding <= 0) continue;
    alerts.push({
      key: `invoice:${invoice.id}`,
      type: "overdue_invoice",
      severity: "high",
      title: `${invoice.number} is overdue`,
      what: `${rupee(opp.cash.outstanding)} of ${opp.brandName} was due on ${invoice.dueDate}. ${rupee(opp.cash.collected)} has been marked received.`,
      why: "This is simulated receivable, not a bank feed. It still has to be chased or written off, or the cash target is a fiction.",
      evidence: [
        { type: "invoice", id: invoice.id, label: invoice.number },
        { type: "opportunity", id: opp.id, label: opp.name },
      ],
      impactInr: opp.cash.outstanding,
      impactNote: "Outstanding on this simulated invoice. The source workbook has no receipt to compare it with.",
      action: `Ask ${opp.ownerName ?? "the owner"} for a collection date, or record the payment if it has arrived.`,
      ownerId: opp.ownerId,
      ownerName: opp.ownerName,
      deadline: addDays(view.asOf, 2),
      confidence: "medium",
      confidenceReason: "The amount is calculated from simulated invoice and payment rows. It is not a bank balance.",
    });
  }

  for (const campaign of view.campaigns) {
    if (campaign.targetQualified == null || campaign.status === "archived") continue;
    const elapsed = campaignElapsed(campaign, view.asOf);
    if (elapsed < 0.5) continue;
    const pace = campaign.targetQualified * elapsed;
    if (campaign.qualifiedBrands >= pace * 0.7) continue;
    alerts.push({
      key: `campaign:${campaign.id}`,
      type: "campaign_behind",
      severity: campaign.confirmedCash === 0 && elapsed > 0.8 ? "high" : "medium",
      title: `${campaign.name} is behind its qualified-brand target`,
      what: `${campaign.qualifiedBrands} brands are qualified against a target of ${campaign.targetQualified}. About ${Math.round(elapsed * 100)}% of the planned window has passed.`,
      why: campaign.confirmedCash === 0
        ? "This campaign has not confirmed any cash. More activity here does not, on the current book, become revenue."
        : "The qualification pace is below the target the workspace set. The target itself is a management input, not a source figure.",
      evidence: [{ type: "campaign", id: campaign.id, label: campaign.name }],
      impactInr: null,
      impactNote: null,
      action: elapsed > 0.8 && campaign.confirmedCash === 0
        ? "Stop adding generic volume. Move the remaining budget toward a channel that has confirmed cash, or run the vertical test."
        : "Check whether the remaining weeks can close the gap. If not, cut the target or the spend.",
      ownerId: campaign.ownerId,
      ownerName: campaign.ownerName,
      deadline: addDays(view.asOf, 5),
      confidence: "medium",
      confidenceReason: "Qualification counts come from the source history. The target and the pace rule are workspace settings.",
    });
  }

  const decline = channelDecline(world, view);
  if (decline) alerts.push(decline);

  const uncovered = view.brands.filter((b) => b.status === "qualified" && b.opportunityIds.length === 0);
  if (uncovered.length) {
    const won = view.opportunities.filter((o) => o.stage === "partner_confirmed" && o.support === "cash");
    const avg = won.length ? view.totals.contractedCash / won.length : 0;
    alerts.push({
      key: "qualified-without-opportunity",
      type: "qualified_idle",
      severity: "medium",
      title: `${uncovered.length} qualified brands have no opportunity`,
      what: "These brands are qualified on the latest version and none of them has a partner opportunity.",
      why: "The revised plan is short of confirmed partnerships, not short of qualified brands. This is unused supply.",
      evidence: uncovered.slice(0, 8).map((b) => ({ type: "brand", id: b.id, label: b.name })),
      impactInr: avg ? Math.round(uncovered.length * avg * 0.15) : null,
      impactNote: avg
        ? "Illustrative only: count times 15% times the average confirmed cash deal. There is no evidence these brands would close at that rate."
        : null,
      action: "Pick a short list and open opportunities. Leave the rest unqualified in practice rather than on a slide.",
      ownerId: "T01",
      ownerName: "Riya Kapoor",
      deadline: addDays(view.asOf, 7),
      confidence: "low",
      confidenceReason: "The count is a fact. The rupee figure is a scenario, not a forecast of these brands.",
    });
  }

  if (view.totals.coverage != null && view.totals.coverage < view.assumptions.coverageFloor) {
    alerts.push({
      key: "coverage",
      type: "coverage",
      severity: "high",
      title: `Pipeline covers ${view.totals.coverage.toFixed(1)}× the gap to the cash target`,
      what: `Contracted cash is ${rupee(view.totals.contractedCash)}. The planning target is ${rupee(view.cashTarget)}. Weighted open cash is ${rupee(view.totals.weightedOpenCash)}.`,
      why: `A coverage floor of ${view.assumptions.coverageFloor.toFixed(1)}× is the workspace rule of thumb. Below it, the open book cannot be relied on to close the gap even before a collection haircut.`,
      evidence: [],
      impactInr: Math.max(0, Math.round(view.totals.gapToContract - view.totals.weightedOpenCash)),
      impactNote: "Modelled shortfall: planning gap minus weighted open cash. Stage probabilities are assumptions.",
      action: "Do not fill this with more unqualified outreach. Convert the negotiations, collect what is invoiced, and put new effort into channels that have confirmed cash.",
      ownerId: "T01",
      ownerName: "Riya Kapoor",
      deadline: view.cashDeadline,
      confidence: "medium",
      confidenceReason: "The contracted and proposed values are source figures. The weights and the ₹25 lakh target are assumptions.",
    });
  }

  return alerts
    .filter((a) => visible(a.key))
    .sort((a, b) => SEVERITY[a.severity] - SEVERITY[b.severity] || (b.impactInr ?? 0) - (a.impactInr ?? 0));
}

function staleDeal(view: View, deal: ResolvedOpp): Alert {
  const modelled = deal.support === "cash" ? Math.round(deal.weighted * view.assumptions.collectionRate) : 0;
  return {
    key: `stale:${deal.id}`,
    type: "stale_negotiation",
    severity: deal.risks.includes("high_value") ? "high" : "medium",
    title: `${deal.brandName} has been negotiating for ${deal.daysInStage} days`,
    what: `${deal.name} moved to negotiating on ${kolkataDate(deal.stageSince)} and has not changed since. Proposed value ${rupee(deal.proposed)}.`,
    why: "The event window does not leave room for a deal that has already gone quiet. Leaving it in negotiating overstates the pipeline.",
    evidence: [{ type: "opportunity", id: deal.id, label: deal.name }],
    impactInr: modelled || null,
    impactNote: modelled ? "Modelled: proposed value × negotiating probability × collection-rate assumption." : "In-kind value is not treated as cash at risk.",
    action: `Ask for a decision date this week. If there isn't one, mark it lost.`,
    ownerId: deal.ownerId,
    ownerName: deal.ownerName,
    deadline: addDays(view.asOf, 3),
    confidence: "high",
    confidenceReason: "Days in stage come from the opportunity history. The rupee impact uses the stage-probability assumption.",
  };
}

function groupStage(view: View, kind: string, deals: ResolvedOpp[]): Alert {
  const label = kind === "proposal_sent" ? "proposal" : "early-stage";
  const value = deals.reduce((s, o) => s + (o.support === "cash" ? o.proposed : 0), 0);
  return {
    key: `stale-group:${kind}`,
    type: "stale_stage",
    severity: "medium",
    title: `${deals.length} ${label} deals have gone quiet`,
    what: `Each has been in stage longer than the stall threshold (${thresholdText(view, deals)}).`,
    why: "Quiet proposals rarely wake up on their own, and they still sit in the unweighted total if nobody looks past the headline.",
    evidence: deals.slice(0, 8).map(evidenceOpp),
    impactInr: value,
    impactNote: "Sum of proposed cash value. Not weighted, and not a forecast of what will be signed.",
    action: "Send one follow-up with a date, or move the deal back or out.",
    ownerId: null,
    ownerName: null,
    deadline: addDays(view.asOf, 4),
    confidence: "high",
    confidenceReason: "Stage age is calculated from history versions. No claim is made that the deal is about to be lost.",
  };
}

function thresholdText(view: View, deals: ResolvedOpp[]): string {
  const stages = [...new Set(deals.map((d) => d.stage))];
  return stages
    .map((stage) => {
      const days = view.assumptions.stallDays[stage as keyof View["assumptions"]["stallDays"]];
      return days ? `${stage.replaceAll("_", " ")} ${days}d` : stage;
    })
    .join(", ");
}

function channelDecline(world: World, view: View): Alert | null {
  let worst: { alert: Alert; drop: number } | null = null;
  for (const campaign of view.campaigns) {
    const rows = world.interactions
      .filter((r) => r.campaignId === campaign.id && r.at <= view.cutoff)
      .sort((a, b) => a.at - b.at);
    if (rows.length < 20) continue;
    const mid = rows[Math.floor(rows.length / 2)].at;
    const rate = (subset: typeof rows) => {
      const brands = new Set(subset.map((r) => r.brandId));
      const responded = new Set(subset.filter((r) => ["replied", "meeting_held", "introduction_received", "web_inbound"].includes(r.eventType)).map((r) => r.brandId));
      return { brands: brands.size, responded: responded.size, rate: brands.size ? responded.size / brands.size : 0 };
    };
    const early = rate(rows.filter((r) => r.at <= mid));
    const late = rate(rows.filter((r) => r.at > mid));
    if (early.brands < 10 || late.brands < 10) continue;
    if (late.rate > early.rate - 0.15) continue;
    const alert: Alert = {
      key: `decline:${campaign.id}`,
      type: "channel_decline",
      severity: "medium",
      title: `${campaign.name} is converting fewer of the brands it reaches`,
      what: `Earlier in the campaign, ${early.responded} of ${early.brands} brands responded (${pct(early.rate)}). Later, ${late.responded} of ${late.brands} did (${pct(late.rate)}).`,
      why: "A falling response rate means more of the remaining budget buys silence. It does not, by itself, prove the message caused the drop.",
      evidence: [{ type: "campaign", id: campaign.id, label: campaign.name }],
      impactInr: null,
      impactNote: null,
      action: "Do not scale this campaign on volume. Read the later replies before spending the next rupee.",
      ownerId: campaign.ownerId,
      ownerName: campaign.ownerName,
      deadline: addDays(view.asOf, 5),
      confidence: late.brands < 20 ? "low" : "medium",
      confidenceReason: "The split is the midpoint of recorded interactions, not a designed experiment. Small halves move around.",
    };
    const drop = early.rate - late.rate;
    if (!worst || drop > worst.drop) worst = { alert, drop };
  }
  return worst?.alert ?? null;
}

function campaignElapsed(campaign: View["campaigns"][number], asOf: string): number {
  const start = kolkataDate(campaign.plannedStart);
  const end = kolkataDate(campaign.plannedEnd);
  if (asOf <= start) return 0;
  const span = daysBetween(start, end);
  if (span <= 0 || asOf >= end) return 1;
  return daysBetween(start, asOf) / span;
}

function evidenceOpp(opp: ResolvedOpp): Evidence {
  return { type: "opportunity", id: opp.id, label: `${opp.brandName} · ${rupee(opp.proposed)}` };
}

function rupee(value: number): string {
  return `₹${Math.round(value).toLocaleString("en-IN")}`;
}

function pct(value: number): string {
  return `${Math.round(value * 100)}%`;
}

export const RADAR_TYPES: { id: string; label: string }[] = [
  { id: "stale_negotiation", label: "Quiet negotiations" },
  { id: "stale_stage", label: "Quiet proposals" },
  { id: "overdue_invoice", label: "Overdue invoices" },
  { id: "overdue_task", label: "Overdue tasks" },
  { id: "campaign_behind", label: "Campaigns off pace" },
  { id: "coverage", label: "Thin coverage" },
  { id: "qualified_idle", label: "Qualified, no deal" },
  { id: "channel_decline", label: "Falling response" },
  { id: "no_next_step", label: "No next step" },
  { id: "missing_owner", label: "No owner" },
];
