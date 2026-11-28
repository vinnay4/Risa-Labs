import { rankBets } from "../domain/bets";
import { diffSnapshots } from "../domain/diff";
import { cashPath } from "../domain/path";
import { addDays } from "../domain/time";
import { EMPTY_FILTERS, OPEN_STAGES, type Filters, type World } from "../domain/types";
import { assemble } from "../domain/view";
import { inr, pct } from "../format";
import { executeTool, type ProposalDraft, type ToolCtx } from "./tools";

export interface Memory {
  ranking?: { excludedChannels: string[]; rows: { id: string; name: string; channel: string; value: number }[] };
  focusIds?: string[];
  asOf?: string;
}

export interface Answer {
  markdown: string;
  memory: Memory;
  proposals: ProposalDraft[];
  tools: string[];
}

const HEADS = ["Direct answer", "Evidence", "Calculation", "What it means", "Next action", "Confidence", "Sources"] as const;

function say(parts: Partial<Record<(typeof HEADS)[number], string>>): string {
  return HEADS.filter((head) => parts[head]).map((head) => `**${head}**\n${parts[head]}`).join("\n\n");
}

function dateIn(question: string): string | null {
  const months: Record<string, string> = { jan: "01", january: "01", feb: "02", february: "02", mar: "03", march: "03", apr: "04", april: "04" };
  const match = question.toLowerCase().match(/(\d{1,2})(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?)\w*(?:\s+(20\d{2}))?/);
  if (!match) return null;
  return `${match[3] ?? "2025"}-${months[match[2]]}-${match[1].padStart(2, "0")}`;
}

function amountIn(question: string): number | null {
  const lakh = question.match(/(\d+(?:\.\d+)?)\s*l(?:akh)?/i);
  if (lakh) return Math.round(parseFloat(lakh[1]) * 100_000);
  const k = question.match(/(\d+(?:\.\d+)?)\s*k\b/i);
  if (k) return Math.round(parseFloat(k[1]) * 1000);
  const plain = question.match(/₹?\s*(\d{1,3}(?:,\d{2,3})+|\d{4,})/);
  if (plain) return Number(plain[1].replace(/,/g, ""));
  return null;
}

function percentIn(question: string): number | null {
  const match = question.match(/(\d+(?:\.\d+)?)\s*%/);
  return match ? Number(match[1]) / 100 : null;
}

export function answerQuestion(question: string, world: World, filters: Filters, memory: Memory = {}): Answer {
  const q = question.toLowerCase();
  const mentioned = dateIn(question);
  const dated = mentioned && !/task|budget|shift|reallocat/.test(q) ? mentioned : null;
  const ctx: ToolCtx = { world, filters: { ...filters, asOf: dated ?? filters.asOf }, proposals: [] };
  const asOf = ctx.filters.asOf;
  const tools: string[] = [];
  const readTool = (name: string, args: Record<string, unknown> = {}) => {
    tools.push(name);
    return executeTool(name, args, ctx) as Record<string, unknown>;
  };
  const finish = (markdown: string, extra?: Partial<Memory>): Answer => ({ markdown, memory: { ...memory, asOf, ...extra }, proposals: ctx.proposals, tools });

  const bank = /bank|actually (received|reach|collected)|original dataset|source (workbook|data|pack)|cash was actually|money has actually/.test(q);
  if (bank) {
    const cash = readTool("get_cash_collection_summary", { as_of: asOf }) as { cashCollectedInr: number; byOpportunity?: { brand: string; collected: number; id: string }[] };
    const brand = world.brands.find((row) => q.includes(row.name.toLowerCase()));
    const deal = brand ? cash.byOpportunity?.filter((row) => row.brand.toLowerCase() === brand.name.toLowerCase()) : undefined;
    return finish(say({
      "Direct answer": brand
        ? `The source workbook does not record a bank receipt for ${brand.name}. ${deal?.some((row) => row.collected > 0) ? `The simulated ledger shows ${deal.filter((row) => row.collected > 0).map((row) => `${inr(row.collected)} against ${row.id}`).join(", ")}, and that figure is simulated.` : "There is no simulated receipt for that brand either."}`
        : "The source workbook does not contain bank receipts, so it cannot say how much cash reached the account.",
      Evidence: "Partnership value in the workbook is a reported amount. The field guide says it is not proof of bank receipt. Invoices and payments in FESTRA are created by the demo rules or typed in here, and each row is labelled.",
      Calculation: brand ? "Simulated receipts are summed only where payment status is completed. A failed attempt on the Beardo partnership is excluded." : `The simulated ledger currently shows ${inr(cash.cashCollectedInr)} collected. That is not a source fact.`,
      "What it means": "Contracted value, invoiced value and cash collected are three different numbers. Mixing them makes the target look closer than the account is.",
      "Next action": "Treat the simulated outstanding balance as a collection list, not as money already in.",
      Confidence: "High that the source pack has no receipts, because the workbook has no receipt table. The simulated total is arithmetic on labelled rows.",
      Sources: "Source workbook field guide. Tables invoices and payments, source class SIMULATED or USER.",
    }));
  }

  if (/activation|attendance|attendee|uplift|causal/.test(q)) {
    const links = world.activations.filter((row) => row.at <= Date.parse(`${asOf}T23:59:59.999+05:30`));
    return finish(say({
      "Direct answer": "No. The activation links record an association between a confirmed sponsorship and a named attendee campaign. They do not show that the sponsorship increased attendance.",
      Evidence: links.length ? links.map((row) => `${row.brandId} · ${row.attendeeCampaignName}: ${row.note}`).join("\n") : "No activation link is effective on this date.",
      "What it means": "There is no attendee count in this dataset, so an attendance effect cannot be calculated from it.",
      "Next action": "Keep the three links as context on the opportunity. Do not put an incremental-visitor number in a report.",
      Confidence: "High. The source note on every link says the association does not establish incremental visitor impact.",
      Sources: "sponsor_activations, three rows.",
    }));
  }

  if (/instagram|follower|weather|headcount|how many people (came|attended)|nps\b|net promoter/.test(q)) {
    return finish(say({
      "Direct answer": "The books cannot answer that.",
      Evidence: "The workspace holds sponsor brands, contacts, outreach, qualification, opportunities, a simulated cash ledger, tasks and experiments. It does not hold social audience, weather, ticket scans or satisfaction scores.",
      "What it means": "Guessing a number here would be worse than a gap.",
      "Next action": "Bring the missing series in as its own labelled source, or leave the question unanswered.",
      Confidence: "High that the data is absent.",
      Sources: "Schema of the imported workbook.",
    }));
  }

  if (/exclud|without inbound|except inbound|drop inbound|not inbound/.test(q) || (/what about/.test(q) && memory.ranking)) {
    const excluded = /inbound/.test(q) ? ["web_inbound"] : memory.ranking?.excludedChannels ?? [];
    const ranked = rankCampaigns(world, asOf, excluded);
    readTool("get_campaign_performance", { as_of: asOf });
    const top = ranked[0];
    return finish(say({
      "Direct answer": top ? `Without ${excluded.join(", ") || "the previous exclusion"}, ${top.name} has the most confirmed cash: ${inr(top.value)}.` : "No campaign is left after that exclusion.",
      Evidence: ranked.slice(0, 5).map((row, index) => `${index + 1}. ${row.name} (${row.channel}) · ${inr(row.value)} confirmed cash`).join("\n"),
      Calculation: "Confirmed cash is the sum of confirmed value on opportunities whose latest stage is partner confirmed and whose support type is cash, attributed to the originating campaign. In-kind is not included.",
      "What it means": "The order is an association in the source book, not a test of what would happen if spend moved.",
      "Next action": top ? `If you want to change ${top.name}'s budget, say by how much and I will put up an approval.` : "Name the channel to exclude.",
      Confidence: ranked[0] && ranked[0].value === ranked[1]?.value ? "Medium. The top two are tied or very close." : "High on the arithmetic. Low if it is read as a causal ranking.",
      Sources: "opportunities, opportunity_history, campaigns.",
    }), { ranking: { excludedChannels: excluded, rows: ranked } });
  }

  if (/(increase|raise|add|bump).*(budget)|budget.*(increase|raise|by)/.test(q)) {
    const ranked = memory.ranking?.rows ?? rankCampaigns(world, asOf, []);
    const target = ranked[0];
    const delta = amountIn(question) ?? 10_000;
    if (!target) return finish(say({ "Direct answer": "I cannot see a campaign to change." }));
    const view = assemble(world, { ...filters, asOf }, { lite: true });
    const current = view.campaigns.find((row) => row.id === target.id);
    const next = (current?.budget ?? 0) + delta;
    readTool("propose_budget_change", { campaign_id: target.id, budget_inr: next });
    return finish(say({
      "Direct answer": `${target.name} is the campaign in front. Its workspace budget is ${inr(current?.budget ?? 0)}. Adding ${inr(delta)} makes ${inr(next)}. Nothing has been changed.`,
      Evidence: `This uses the latest ranking${memory.ranking?.excludedChannels.length ? ` with ${memory.ranking.excludedChannels.join(", ")} excluded` : ""}. The budget is a simulated management figure, not a source cost.`,
      Calculation: `${inr(current?.budget ?? 0)} + ${inr(delta)} = ${inr(next)}.`,
      "What it means": "Approving it updates the workspace budget and the cost ratios. It does not create confirmed revenue.",
      "Next action": "Approve the proposal if that is the budget you want on the books.",
      Confidence: "High on the identity of the campaign and the arithmetic. The budget itself is not a source fact.",
      Sources: "campaign_budgets, source class SIMULATED until you edit it.",
    }), { ranking: { excludedChannels: memory.ranking?.excludedChannels ?? [], rows: ranked } });
  }

  if (/\blose\b|\blost\b|write off/.test(q) && !/task/.test(q)) {
    const view = assemble(world, { ...filters, asOf }, { lite: true });
    readTool("get_dashboard_metrics", { as_of: asOf });
    const named = view.opportunities.find((deal) => q.includes(deal.brandName.toLowerCase()));
    const negotiating = view.opportunities.filter((deal) => deal.stage === "negotiating" && deal.support === "cash").sort((a, b) => b.proposed - a.proposed);
    const target = named ?? negotiating[0];
    if (!target) return finish(say({ "Direct answer": "There is no deal in that question to remove." }));
    const open = OPEN_STAGES.includes(target.stage) && target.support === "cash";
    const weightedAfter = view.totals.weightedOpenCash - (open ? target.weighted : 0);
    const contractedAfter = view.totals.contractedCash - (target.stage === "partner_confirmed" && target.support === "cash" ? target.confirmed : 0);
    const instruct = /mark|move|set|change/.test(q) && !/what if|what would|if we/.test(q);
    if (instruct) readTool("propose_opportunity_update", { opportunity_id: target.id, stage: "lost" });
    const path = cashPath(view);
    return finish(say({
      "Direct answer": `Removing ${target.brandName} would take weighted open cash from ${inr(view.totals.weightedOpenCash)} to ${inr(weightedAfter)}. Confirmed cash would go from ${inr(view.totals.contractedCash)} to ${inr(contractedAfter)}. Collected stays ${inr(view.totals.collected)}.${instruct ? " A proposal is waiting. Nothing has been changed." : " Nothing has been changed."}`,
      Evidence: `${target.brandName} · ${target.stage.replaceAll("_", " ")} · ${inr(target.stage === "partner_confirmed" ? target.confirmed : target.proposed)} · ${target.ownerName ?? "no owner"} · ${target.daysInStage} days in stage.`,
      Calculation: open
        ? `${target.brandName} contributes ${inr(target.weighted)} of weighted open cash, which is proposed value times the stage probability. Subtracting it does not touch receipts.`
        : target.stage === "partner_confirmed" && target.support === "cash"
          ? `Confirmed value leaves the contracted total. Receipts already recorded stay until someone voids them. This answer does not void them.`
          : "This deal is not inside the open cash weighting, so that total does not move.",
      "What it means": `The book projects ${inr(path.bookProjected)} before any new logo, against a ${inr(path.baseTarget)} base. Dropping one deal is not a reason to buy more generic outreach.`,
      "Next action": instruct ? "Approve the card if you want the stage set to lost." : "If you want it marked lost, say so and I will raise an approval.",
      Confidence: "High on the subtraction. The probability inside the weighting is an assumption.",
      Sources: "opportunity_history and forecast_assumptions.",
    }));
  }

  if (/shift|move ₹|move rs|reallocate|from the lowest/.test(q) || (/budget/.test(q) && /%|percent|cut|decreas|reduc/.test(q)) || /what (happens|if we)|what would happen/.test(q)) {
    const pct = percentIn(question);
    const shift = /shift|reallocate|from the lowest|warm/.test(q) ? amountIn(question) ?? 20_000 : undefined;
    const down = /cut|decreas|reduc|down|fell|fall|drop|lower|less|shrink|slash/.test(q);
    const result = readTool("run_growth_scenario", { as_of: asOf, weeks: 4, budget_change_pct: pct != null ? (down ? -pct * 100 : pct * 100) : undefined, shift_amount_inr: shift, shift_to: /warm/.test(q) ? "warm" : undefined }) as {
      existingBookUnchangedInr: number; incrementalIfNoTimeLeftInr: number; weeksModelled: number; whyTheseWeeks: string; plan: { incrementalCollectedInr: number; totalProjectedInr: number; channels: { name: string; collected: number; spend: number }[] }; warnings: string[];
    };
    return finish(say({
      "Direct answer": `The open book does not change: projected cash already in the pipeline stays ${inr(result.existingBookUnchangedInr)}. Over a ${result.weeksModelled}-week forward model, incremental collected cash is ${inr(result.plan.incrementalCollectedInr)}.`,
      Evidence: [...(result.warnings ?? []), result.whyTheseWeeks].filter(Boolean).join("\n"),
      Calculation: "Incremental brands = budget ÷ observed cost per brand reached, capped by weekly capacity × weeks. They convert at the observed response, qualification and cash-win rates. Existing opportunities are not passed through that funnel again.",
      "What it means": result.incrementalIfNoTimeLeftInr === 0 ? "With no weeks left, the same budget shift collects nothing new. The 4-week figure is a plan, not cash that can still arrive before the gate." : "Time remaining is what turns the budget into brands.",
      "Next action": "If you want this budget on the books, say so and I will raise an approval for the two campaigns. I will not move it silently.",
      Confidence: "High that the arithmetic follows the stated formula. Low as a prediction: several channels are observed on fewer than 20 brands, and the rates are not causal effects.",
      Sources: "Observed rates from interactions, qualification_history and opportunity_history. Budgets from campaign_budgets (simulated).",
    }));
  }

  if (/create (a )?task|follow[- ]?up task|assign a task|make a task/.test(q)) {
    const view = assemble(world, { ...filters, asOf }, { lite: true });
    const negotiating = view.opportunities.filter((row) => row.stage === "negotiating").sort((a, b) => b.proposed - a.proposed);
    const target = negotiating[0];
    if (!target) return finish(say({ "Direct answer": "There is no negotiating opportunity to attach a task to." }));
    const due = addDays(asOf, 3);
    readTool("propose_task_creation", { tasks: [{ title: `Get a decision date from ${target.brandName}`, description: `${target.name} is the largest negotiating opportunity, at ${inr(target.proposed)} proposed. Ask for a yes, a no, or a dated next step.`, ownerId: target.ownerId, brandId: target.brandId, opportunityId: target.id, campaignId: target.campaignId, priority: "high", due, origin: "festra" }] });
    return finish(say({
      "Direct answer": `I have drafted a task for ${target.ownerName ?? "the owner"} on ${target.brandName}, due ${due}. It is not created yet.`,
      Evidence: `${target.name} · ${inr(target.proposed)} proposed · in negotiating for ${target.daysInStage} days · owner ${target.ownerName ?? "unassigned"}.`,
      "What it means": "Approving it writes one task. The opportunity itself stays where it is.",
      "Next action": "Approve the card if you want the task on the board.",
      Confidence: "High that this is the largest negotiating opportunity by proposed value on this date.",
      Sources: "opportunity_history, opportunities.",
    }), { focusIds: [target.id] });
  }

  const when = dateIn(question);
  if (when && /pipeline|position|snapshot|stand|were|was |look like|on the|how many|qualified|partner|confirm|cash/.test(q)) {
    const snap = readTool("get_historical_snapshot", { date: when }) as Record<string, number | string | null>;
    const combined = Number(snap.contractedCashInr) + Number(snap.contractedInKindInr);
    return finish(say({
      "Direct answer": `At the end of ${when}: ${snap.qualifiedBrands} brands qualified, ${snap.confirmedPartnerships} partnerships confirmed, ${inr(Number(snap.contractedCashInr))} of confirmed cash and ${inr(Number(snap.contractedInKindInr))} in-kind. Combined confirmed value is ${inr(combined)}. That combined figure is not cash collected.`,
      Evidence: `The target in force was ${snap.targetLabel ?? "not set"}: ${snap.qualifiedTarget ?? "-"} qualified brands and ${snap.partnershipTarget ?? "-"} partnerships. Open cash proposed was ${inr(Number(snap.openCashProposedInr))}.${when === "2025-03-15" ? " A partnership confirmed on 2 April is not in this day. On 14 March the target in force was still the launch plan, 40 qualified and 20 partnerships." : ""}`,
      Calculation: "Each brand and opportunity uses its latest version with an effective time on or before the end of that day in Asia/Kolkata. Later versions are ignored.",
      "What it means": "A partnership dated after this day is not in these numbers, even if you know how the story ended.",
      "Next action": "Use Time machine if you want the record-level diff against another date.",
      Confidence: "High. This is the same snapshot the dashboard uses.",
      Sources: "qualification_history, opportunity_history, target_versions.",
    }));
  }

  if (/what changed|compare|this week|since last week/.test(q)) {
    const from = addDays(asOf, -7);
    const diff = diffSnapshots(world, from, asOf, filters);
    readTool("compare_snapshots", { date_a: from, date_b: asOf });
    return finish(say({
      "Direct answer": `From ${from} to ${asOf}, ${diff.qualifications.length} brands changed qualification and ${diff.stages.length} opportunities changed stage or value. ${diff.opened.length} opportunities appeared.`,
      Evidence: diff.stages.slice(0, 8).map((row) => `${row.name}: ${row.from.replaceAll("_", " ")} → ${row.to.replaceAll("_", " ")}`).join("\n") || "No opportunity changed stage in this window.",
      "What it means": diff.stages.length === 0 ? "The pipeline did not move. That is the finding." : "Stage changes are the movement that matters. Interaction volume is not.",
      "Next action": "Open any deal that moved backwards, or that has not moved at all, from Growth Radar.",
      Confidence: "High for the counts. The list is capped in the chat when it is long; the Time machine page has the full diff.",
      Sources: "qualification_history, opportunity_history.",
    }));
  }

  if (/no activity|stalled|gone quiet|no touch|14 day|haven't heard|not moved/.test(q)) {
    const days = Number(q.match(/(\d+)\s*day/)?.[1] ?? 14);
    const stalled = readTool("get_stalled_opportunities", { as_of: asOf, threshold_days: days }) as { count: number; opportunities: { id: string; brand: string; stage: string; daysInStage: number; proposedInr: number; owner: string | null }[] };
    return finish(say({
      "Direct answer": `${stalled.count} open opportunities have either had no interaction in ${days} days or have been in their current stage at least that long.`,
      Evidence: stalled.opportunities.slice(0, 10).map((row) => `${row.brand} · ${row.stage.replaceAll("_", " ")} · ${row.daysInStage} days in stage · ${inr(row.proposedInr)} · ${row.owner ?? "no owner"}`).join("\n"),
      Calculation: "Open stages are prospecting, contacted, proposal sent and negotiating. Lost, withdrawn and confirmed are excluded. Days in stage use the date the current stage was entered.",
      "What it means": "A stale negotiating deal is still inside the unweighted pipeline total. It should not be treated as healthy coverage.",
      "Next action": "Ask each owner for a decision date this week, or mark the deal lost.",
      Confidence: "High on the ages. A missing interaction can mean the note was never logged, so this is an upper bound on silence.",
      Sources: "opportunity_history, interactions.",
    }), { focusIds: stalled.opportunities.map((row) => row.id) });
  }

  if (/negotiat/.test(q)) {
    const pipe = readTool("get_pipeline_summary", { as_of: asOf, stage: "negotiating" }) as { opportunities: { id: string; brand: string; proposedInr: number; owner: string | null; daysInStage: number; name: string }[] };
    const rows = pipe.opportunities.slice().sort((a, b) => b.proposedInr - a.proposedInr);
    const words: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
    const asked = q.match(/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/);
    const expected = asked ? (words[asked[1]] ?? Number(asked[1])) : null;
    const countNote = expected != null && expected !== rows.length ? ` The question says ${expected}; the books have ${rows.length}.` : "";
    const top = rows[0];
    return finish(say({
      "Direct answer": `${rows.length} opportunities are negotiating, worth ${inr(rows.reduce((s, row) => s + row.proposedInr, 0))} proposed.${countNote}${/who owns|largest|biggest/.test(q) && top ? ` The largest is ${top.brand} at ${inr(top.proposedInr)}, owned by ${top.owner ?? "nobody"}.` : ""}`,
      Evidence: rows.map((row, index) => `${index + 1}. ${row.brand} · ${inr(row.proposedInr)} · ${row.owner ?? "no owner"} · ${row.daysInStage} days`).join("\n"),
      Calculation: "Latest stage on or before this date is negotiating. Proposed value is that version's proposed value. Confirmed value is zero until the stage is partner confirmed. Lost deals are not in this list.",
      "What it means": `These ${rows.length} deals are the live cash still unsigned. They are also the ones most likely to be older than the stall threshold.`,
      "Next action": top ? `Start with ${top.brand}. I can draft the follow-up task for ${top.owner ?? "an owner"} if you want it.` : "There is nothing in negotiating.",
      Confidence: "High. This is a filter on the latest history version, not a model.",
      Sources: "opportunity_history.",
    }), { focusIds: rows.map((row) => row.id) });
  }

  if (/multiple contact|more than one contact|two contact|several contact/.test(q)) {
    const view = assemble(world, { ...filters, asOf }, { lite: true });
    const multi = view.brands.filter((row) => row.contacts > 1);
    readTool("get_dashboard_metrics", { as_of: asOf });
    return finish(say({
      "Direct answer": `${multi.length} brands have more than one contact. ${view.brands.length - multi.length} have one.`,
      Evidence: "Contacts are people, not brands. Two people can share a display name and still be different contact ids. A second contact is not a second brand, and a reply from one person does not qualify the brand.",
      Calculation: "Count of contacts whose created date is on or before the snapshot, grouped by brand id.",
      "What it means": "Outreach totals that count contacts will run ahead of brand totals. The funnel uses brands.",
      "Next action": "When a reply says the wrong person owns partnerships, the other contact is the next call, not a new brand.",
      Confidence: "High.",
      Sources: "contacts, brands.",
    }));
  }

  if (/no (active )?opportunit|without an opportunit|qualified but/.test(q)) {
    const view = assemble(world, { ...filters, asOf }, { lite: true });
    const rows = view.brands.filter((row) => row.status === "qualified" && row.opportunityIds.length === 0);
    return finish(say({
      "Direct answer": `${rows.length} brands are qualified and have no opportunity.`,
      Evidence: rows.slice(0, 12).map((row) => `${row.name} · ${row.industry} · ${row.ownerName}`).join("\n"),
      "What it means": "The revised partnership target is missed while qualified supply sits unused. More top-of-funnel names will not close that gap.",
      "Next action": "Pick a short list and open opportunities. Leave the rest.",
      Confidence: "High on the count. Nothing here says these brands will sign.",
      Sources: "qualification_history, opportunities.",
    }));
  }

  if (/which campaign|best campaign|highest|most confirmed|top campaign|campaigns? (are|is) producing|compare campaign/.test(q)) {
    const excluded = /exclud\w* inbound|without inbound/.test(q) ? ["web_inbound"] : [];
    const ranked = rankCampaigns(world, asOf, excluded);
    readTool("get_campaign_performance", { as_of: asOf });
    const top = ranked[0];
    return finish(say({
      "Direct answer": top ? `${top.name} has the most confirmed cash: ${inr(top.value)} across ${top.deals} cash partnerships.` : "No campaign has a figure on this date.",
      Evidence: ranked.map((row, index) => `${index + 1}. ${row.name} · ${inr(row.value)} cash · ${inr(row.inKind)} in-kind · ${row.qualified} qualified brands from ${row.reached} reached`).join("\n"),
      Calculation: "Confirmed cash sums the latest confirmed value where stage is partner confirmed and support is cash, grouped by the opportunity's originating campaign. Unique brands reached are not interaction counts. A positive reply is not included in qualified.",
      "What it means": "Warm introductions, creator referrals and the partner form hold all the confirmed cash. The large outbound campaigns confirm none. That is an association. It is not a measured increment from spend.",
      "Next action": "Put the next rupee into a channel that has confirmed cash, or into the vertical outbound test. Do not scale the generic email on volume.",
      Confidence: top && top.reached < 20 ? "Medium. The leader is ahead on rupees, on a small number of brands." : "High on the totals. Low if the ranking is treated as a causal result.",
      Sources: "opportunities, opportunity_history, interactions, qualification_history.",
    }), { ranking: { excludedChannels: excluded, rows: ranked } });
  }

  if (/how many qualified|qualified brands|number of qualified/.test(q)) {
    const dash = readTool("get_dashboard_metrics", { as_of: asOf }) as { qualifiedBrands: number; qualifiedTarget: number | null; targetLabel: string | null };
    return finish(say({
      "Direct answer": `${dash.qualifiedBrands} brands are qualified${dash.qualifiedTarget != null ? `, against ${dash.qualifiedTarget} in the ${dash.targetLabel}` : ""}.`,
      Evidence: "A brand is qualified only when its latest qualification version says so. A positive reply, a meeting or an inbound form does not qualify it by itself.",
      Calculation: "Latest version per brand with effective time at or before the end of the snapshot day. Versions are not summed.",
      "What it means": dash.qualifiedTarget != null && dash.qualifiedBrands >= dash.qualifiedTarget ? "Qualification is ahead of the plan. It is not the constraint." : "Qualification is behind the plan in force on this date.",
      "Next action": "Look at qualified brands with no opportunity before adding more names to the top of the funnel.",
      Confidence: "High.",
      Sources: "qualification_history, target_versions.",
    }));
  }

  if (!/industry|vertical|sector/.test(q) && /confirmed cash|cash deal value|contracted cash|partnership value/.test(q)) {
    const dash = readTool("get_dashboard_metrics", { as_of: asOf }) as { contractedCashInr: number; contractedCashDeals: number; contractedInKindInr: number; contractedInKindDeals: number; cashCollectedInr: number };
    return finish(say({
      "Direct answer": `Confirmed cash deal value is ${inr(dash.contractedCashInr)} across ${dash.contractedCashDeals} partnerships. In-kind is a further ${inr(dash.contractedInKindInr)} across ${dash.contractedInKindDeals}, and it is not cash.`,
      Evidence: `Cash collected in the simulated ledger is ${inr(dash.cashCollectedInr)}. That is a different number, and it is not in the source workbook.`,
      Calculation: "Sum of confirmed value on the latest version where stage is partner confirmed and support type is cash. Confirmed value on any other stage is treated as zero.",
      "What it means": "Reporting the ₹22.4 lakh total as cash collected would count in-kind and would count unsigned money as received.",
      "Next action": "Use confirmed cash for the partnership book and the ledger for what has been marked received.",
      Confidence: "High on the source values. The collected figure is only as good as the simulated payments.",
      Sources: "opportunity_history, opportunities.support_type.",
    }));
  }

  if (/task/.test(q) && /overdue|open|due|blocked|owner/.test(q)) {
    const tasks = readTool("get_task_summary", { as_of: asOf }) as { counts: Record<string, number>; overdue: { title: string; due: string }[] };
    return finish(say({
      "Direct answer": `${tasks.counts.overdue} tasks are overdue. ${tasks.counts.notStarted} have not started, ${tasks.counts.inProgress} are in progress, ${tasks.counts.blocked} are blocked and ${tasks.counts.completed} are done.`,
      Evidence: tasks.overdue.map((row) => `${row.title} · due ${row.due}`).join("\n") || "Nothing is overdue.",
      "Next action": "Close them, move the date, or reassign them. An overdue task that stays red is how a negotiation goes quiet.",
      Confidence: "High.",
      Sources: "tasks.",
    }));
  }

  if (/cash collected|collected so far|money in|outstanding|receivable|overdue invoice|overdue/.test(q) && !/task/.test(q)) {
    const cash = readTool("get_cash_collection_summary", { as_of: asOf }) as { cashCollectedInr: number; outstandingInr: number; overdueInr: number; invoicedInr: number; observedCollectionRate: number | null };
    return finish(say({
      "Direct answer": `The simulated ledger shows ${inr(cash.cashCollectedInr)} collected, ${inr(cash.outstandingInr)} outstanding and ${inr(cash.overdueInr)} of that overdue. Invoiced cash is ${inr(cash.invoicedInr)}.`,
      Evidence: "Failed payments are excluded. Draft and cancelled invoices are excluded. In-kind partnerships have no invoice.",
      Calculation: cash.observedCollectionRate != null ? `Observed collection on the simulated invoices is ${pct(cash.observedCollectionRate)} of invoiced value. The forecast assumption is separate and editable.` : "Nothing has been invoiced, so there is no observed collection rate.",
      "What it means": "This is not the bank balance from the source pack. It is the sum of completed simulated and user-entered receipts.",
      "Next action": "Chase the overdue simulated invoices, or mark them written off so the forecast stops counting on them.",
      Confidence: "High as arithmetic on the ledger. It is not evidence of a bank credit.",
      Sources: "invoices, payments. Source class SIMULATED unless a row was entered here.",
    }));
  }

  if (/(will|can) we (hit|reach|make|clear)|(\d+)\s*lakh|short of|do we (hit|clear|miss)/.test(q)) {
    const view = assemble(world, { ...filters, asOf }, { lite: true });
    readTool("get_dashboard_metrics", { as_of: asOf });
    const path = cashPath(view);
    const asked = amountIn(question) ?? (/stretch/.test(q) ? path.stretchTarget : path.baseTarget);
    const gap = asked - path.bookProjected;
    return finish(say({
      "Direct answer": gap > 0
        ? `No. Cash collected is ${inr(path.collected)}. The book, with no new logos, projects ${inr(path.bookProjected)}, which is ${inr(gap)} short of ${inr(asked)}.`
        : `Collected cash is ${inr(path.collected)}, which is still short of ${inr(asked)}. The book projection of ${inr(path.bookProjected)} does clear that figure, and a projection is not money in.`,
      Evidence: `Collected ${inr(path.collected)} (simulated). Outstanding times the ${pct(path.recoveryRate)} recovery assumption adds ${inr(path.recoverableOutstanding)}. Uninvoiced contracted cash times the collection assumption adds ${inr(path.uninvoicedExpected)}. Weighted open cash times the collection assumption adds ${inr(path.weightedExpected)}.`,
      Calculation: `${inr(path.collected)} + ${inr(path.recoverableOutstanding)} + ${inr(path.uninvoicedExpected)} + ${inr(path.weightedExpected)} = ${inr(path.bookProjected)}. Attainment is collected divided by the planning target, not this projection.`,
      "What it means": path.afterGate
        ? `This date is after the 12 April gate. A four-week acquisition plan is not cash that can still arrive before the gate. The stretch of ${inr(path.stretchTarget)} is ${inr(Math.max(0, path.gapToStretch))} beyond the book projection.`
        : `There is still time before the gate. The stretch of ${inr(path.stretchTarget)} is a further ${inr(Math.max(0, path.gapToStretch))} beyond the book projection.`,
      "Next action": "Collect what is overdue and force a decision on the negotiating deals before buying more names. Both of those amounts are already inside the projection.",
      Confidence: "High on collected and contracted cash. Medium on the projection, because the recovery rate, the collection rate and the stage probabilities are assumptions.",
      Sources: "opportunity_history (SOURCE). Invoices and payments (SIMULATED). Forecast assumptions (ASSUMPTION). Goals (ASSUMPTION).",
    }));
  }

  if (/behind|at risk|missing (our|the)|gap|why are we|cash target|sponsorship target/.test(q)) {
    const dash = readTool("get_dashboard_metrics", { as_of: asOf }) as Record<string, number | string | null>;
    const radar = readTool("get_recommended_actions", { as_of: asOf }) as unknown as { title: string; severity: string }[];
    const ahead = Number(dash.qualifiedBrands) >= Number(dash.qualifiedTarget ?? Infinity);
    return finish(say({
      "Direct answer": ahead
        ? `Qualification is not the problem: ${dash.qualifiedBrands} brands are qualified against a target of ${dash.qualifiedTarget}. Confirmation is ${dash.confirmedPartnerships} against ${dash.partnershipTarget}, and confirmed cash is ${inr(Number(dash.contractedCashInr))} against a ${inr(Number(dash.planningTargetInr))} planning target.`
        : `Qualified brands are ${dash.qualifiedBrands} against ${dash.qualifiedTarget}, and confirmed partnerships are ${dash.confirmedPartnerships} against ${dash.partnershipTarget}.`,
      Evidence: `Weighted open cash is ${inr(Number(dash.weightedOpenCashInr))}, which covers ${dash.coverageOfGap == null ? "the gap" : `${Number(dash.coverageOfGap).toFixed(1)}× the gap`} to the planning target. Simulated cash collected is ${inr(Number(dash.cashCollectedInr))}, with ${inr(Number(dash.overdueInr))} overdue. The channels that confirmed cash are warm introductions, creator referrals and the partner form. Generic outbound confirmed none.`,
      Calculation: `Weighted open cash multiplies proposed value by the stage probability assumption, for open cash deals only. Lost and withdrawn are excluded. The book projects ${inr(cashPath(assemble(world, { ...filters, asOf }, { lite: true })).bookProjected)} before any new logo. Attainment is collected cash divided by the planning target, not that projection. The ₹25 lakh and ₹30 lakh figures are planning assumptions, not source targets.`,
      "What it means": radar.slice(0, 3).map((row) => row.title).join(" ") || "The constraint is conversion of the deals already in negotiation, collection of what is invoiced, and where the next rupee of effort goes.",
      "Next action": "Collect the overdue simulated invoices, force a decision on the quiet negotiations, and stop buying more generic outreach.",
      Confidence: "High on the counts and the contracted values. Medium on the weighted coverage, because the stage probabilities are assumptions. The planning target is a choice, not a fact.",
      Sources: "qualification_history, opportunity_history, target_versions, goals (assumption), invoices and payments (simulated).",
    }));
  }

  if (/funnel|conversion/.test(q)) {
    const view = assemble(world, { ...filters, asOf }, { lite: true });
    readTool("get_dashboard_metrics", { as_of: asOf });
    return finish(say({
      "Direct answer": view.funnel.map((step) => `${step.label}: ${step.count}`).join(". ") + ".",
      Evidence: view.rates.map((row) => `${row.label}: ${row.value == null ? "-" : pct(row.value)} · ${row.note}`).join("\n"),
      "What it means": "The step from brands to opportunities changes the population. It is a ratio, not a conversion rate, and one brand can hold two opportunities.",
      "Next action": "Read a drop inside one population before comparing a brand rate with a deal rate.",
      Confidence: "High on the counts. The definitions are on each step.",
      Sources: "brands, interactions, qualification_history, opportunities, opportunity_history.",
    }));
  }

  if (/experiment/.test(q)) {
    const rows = readTool("get_experiment_results", {}) as unknown as { experiment: { name: string }; read: { recommendation: string; exposures: number; rate: number | null; reason: string } }[];
    return finish(say({
      "Direct answer": rows.map((row) => `${row.experiment.name}: ${row.read.recommendation}${row.read.rate == null ? "" : ` at ${pct(row.read.rate)} on ${row.read.exposures}`}`).join("\n"),
      Evidence: rows.map((row) => row.read.reason).join("\n"),
      "What it means": "A recommendation of inconclusive means the sample has not met the rule you set. It is not a polite way of saying the idea worked.",
      "Next action": "Record a real observation when a test is run. Do not treat the loaded baselines as controlled results.",
      Confidence: "High that the rule was applied. The baselines are observational.",
      Sources: "experiments, experiment_observations.",
    }));
  }

  if (/\btasks?\b|overdue/.test(q)) {
    const tasks = readTool("get_task_summary", { as_of: asOf }) as { counts: Record<string, number>; overdue: { title: string; due: string }[] };
    return finish(say({
      "Direct answer": `${tasks.counts.overdue} tasks are overdue. ${tasks.counts.notStarted} have not started, ${tasks.counts.inProgress} are in progress, ${tasks.counts.blocked} are blocked and ${tasks.counts.completed} are done.`,
      Evidence: tasks.overdue.map((row) => `${row.title} · due ${row.due}`).join("\n") || "Nothing is overdue.",
      "Next action": "Close them, move the date, or reassign them. An overdue task that stays red is how a negotiation goes quiet.",
      Confidence: "High.",
      Sources: "tasks.",
    }));
  }

  if (/weighted|forecast|recalculate|pipeline value|coverage/.test(q)) {
    const dash = readTool("get_dashboard_metrics", { as_of: asOf }) as Record<string, number | null>;
    return finish(say({
      "Direct answer": `Weighted open cash is ${inr(Number(dash.weightedOpenCashInr))} on ${inr(Number(dash.openCashProposedInr))} of open proposals. Projected cash, before any new acquisition, is ${inr(Number(dash.projectedCashInr))}.`,
      Calculation: "Each open cash deal contributes proposed value × its stage probability. Confirmed cash already collected is added at face value. Outstanding simulated invoices are multiplied by the recovery assumption. Uninvoiced contracted cash and the weighted pipeline are multiplied by the collection-rate assumption.",
      "What it means": "Change a proposed value or a stage and this number changes, because it is read from the current rows rather than from a saved answer.",
      "Next action": "Edit the assumption if you disagree with a stage probability. The number will move, and it will say that it moved because of an assumption.",
      Confidence: "High that the formula was applied. The probabilities are assumptions, so the projection is not a commitment.",
      Sources: "opportunity_history and forecast_assumptions.",
    }));
  }

  if (/positive reply|mean.{0,20}qualif|interaction count|unique brand|causal|causation|does .{0,40}campaign prove/.test(q)) {
    return finish(say({
      "Direct answer": "A positive reply is not a qualification. An interaction count is not a brand count. A campaign sitting on an opportunity is an association, not a cause.",
      Evidence: "Qualification is the latest status on qualification history. Response is a different event on the interaction log. Confirmed value is the latest stage version, and only when that stage is partner confirmed.",
      "What it means": "A campaign can look busy and still have confirmed nothing. That is what the generic outbound campaigns show.",
      "Next action": "Use the campaign page, which prints brands, responses, qualified brands and confirmed cash as separate columns.",
      Confidence: "High. These are definitions in the source field guide, not a model.",
      Sources: "Workbook field guide. interactions, qualification_history, opportunity_history.",
    }));
  }

  if (/where (should|do) we (bet|invest)|which (ideas|bets)|deprioriti|what would you reject|double down|five (ideas|bets|strategies)/.test(q)) {
    const view = assemble(world, { ...filters, asOf }, { lite: true });
    readTool("get_dashboard_metrics", { as_of: asOf });
    const board = rankBets(view);
    const invest = board.bets.filter((bet) => bet.stance === "double_down").sort((a, b) => a.rank - b.rank);
    const rejected = board.bets.filter((bet) => bet.stance === "reject");
    return finish(say({
      "Direct answer": invest.map((bet) => `${bet.rank}. ${bet.name}: ${inr(bet.expectedInr)}`).join("\n"),
      Evidence: rejected.length ? `Rejected, because confirmed cash is zero after a large reach: ${rejected.map((bet) => bet.name).join(", ")}.` : "Nothing currently meets the reject rule.",
      Calculation: `The two book actions are already inside the ${inr(board.bookProjected)} projection. The channel figures are shares of one thesis budget of ${inr(board.thesisBudget)}, together worth ${inr(board.thesisIncremental)} of modelled new collection. They are not added again on top of the book, and they are not added to each other as five full budgets.`,
      "What it means": board.gapToBase > 0 ? `Even the book projection is ${inr(board.gapToBase)} short of the base target. The bets say where the next rupee goes. They do not claim the stretch is already won.` : "The book projection clears the base. Collected cash is still the number that counts as attainment.",
      "Next action": invest[0] ? `${invest[0].kill}` : "Open the bets page.",
      Confidence: "High on which channels have confirmed cash. Medium on the expected rupees, because stage probabilities, collection and the scenario rates are assumptions. Low if a channel row is read as a causal lift.",
      Sources: "opportunity_history, campaign_budgets (simulated), forecast_assumptions.",
    }));
  }

  if (/who should|what should (we|i) do next|call first|first call|prioriti[sz]e/.test(q)) {
    const view = assemble(world, { ...filters, asOf }, { lite: true });
    const radar = readTool("get_recommended_actions", { as_of: asOf }) as unknown as { title: string; action: string; owner: string | null; impactInr: number | null }[];
    const top = radar[0];
    const largest = view.opportunities.filter((deal) => deal.stage === "negotiating").sort((a, b) => b.proposed - a.proposed)[0];
    return finish(say({
      "Direct answer": top ? `${top.title} ${top.action}` : "The radar has nothing open on this date.",
      Evidence: [largest ? `Largest negotiating deal: ${largest.brandName} at ${inr(largest.proposed)}, owned by ${largest.ownerName ?? "nobody"}.` : "", ...(radar.slice(0, 3).map((row) => row.title))].filter(Boolean).join("\n"),
      "What it means": "The first call is the deal already in the book. A new campaign does not move a negotiation that has gone quiet.",
      "Next action": largest ? `I can draft a follow-up task for ${largest.ownerName ?? "the owner"} on ${largest.brandName} if you want it. It will not be created until you approve.` : "Open Growth Radar.",
      Confidence: top ? "High that this is the first open radar item. The rupee impact on a grouped item is modelled." : "High that the radar is empty.",
      Sources: "Growth Radar, computed from opportunity_history, tasks and qualification_history.",
    }));
  }

  if (/(which|who) owner|workload|open cash by owner|busiest/.test(q)) {
    const view = assemble(world, { ...filters, asOf }, { lite: true });
    readTool("get_pipeline_summary", { as_of: asOf });
    const loads = new Map<string, { proposed: number; weighted: number; count: number }>();
    for (const deal of view.opportunities) {
      if (!OPEN_STAGES.includes(deal.stage) || deal.support !== "cash") continue;
      const name = deal.ownerName ?? "Unassigned";
      const row = loads.get(name) ?? { proposed: 0, weighted: 0, count: 0 };
      row.proposed += deal.proposed;
      row.weighted += deal.weighted;
      row.count += 1;
      loads.set(name, row);
    }
    const ranked = [...loads.entries()].sort((a, b) => b[1].weighted - a[1].weighted);
    const top = ranked[0];
    return finish(say({
      "Direct answer": top ? `${top[0]} holds the most weighted open cash: ${inr(top[1].weighted)} across ${top[1].count} open cash deals.` : "No open cash deal has an owner on this date.",
      Evidence: ranked.map(([name, row]) => `${name} · ${row.count} deals · ${inr(row.proposed)} proposed · ${inr(row.weighted)} weighted`).join("\n"),
      Calculation: "Open cash deals only. In-kind, lost, withdrawn and confirmed are not in this load. Weighted value uses the stage probability assumption.",
      "What it means": "A heavy owner is a bottleneck only if their deals are the ones that are stale. Volume of proposed value is not the same as silence.",
      "Next action": top ? `Ask ${top[0]} which of those deals has no decision date.` : "Assign the unowned deals first.",
      Confidence: "High on the grouping. Medium on the weighted rupees.",
      Sources: "opportunity_history.",
    }));
  }

  if (/which industry|what industry|by industry|which vertical|which sector|sector/.test(q)) {
    const view = assemble(world, { ...filters, asOf }, { lite: true });
    readTool("get_dashboard_metrics", { as_of: asOf });
    const loads = new Map<string, { cash: number; deals: number }>();
    for (const deal of view.opportunities) {
      if (deal.stage !== "partner_confirmed" || deal.support !== "cash") continue;
      const name = deal.industry || "Unspecified";
      const row = loads.get(name) ?? { cash: 0, deals: 0 };
      row.cash += deal.confirmed;
      row.deals += 1;
      loads.set(name, row);
    }
    const ranked = [...loads.entries()].sort((a, b) => b[1].cash - a[1].cash);
    const top = ranked[0];
    return finish(say({
      "Direct answer": top ? `${top[0]} has the most confirmed cash: ${inr(top[1].cash)} across ${top[1].deals} partnerships.` : "No confirmed cash deal is on the books for this date.",
      Evidence: ranked.map(([name, row]) => `${name} · ${inr(row.cash)} · ${row.deals} deals`).join("\n"),
      Calculation: "Sum of confirmed value where the latest stage is partner confirmed and support is cash, grouped by the brand's industry. In-kind is excluded.",
      "What it means": "This is where the signed cash sits. It is not a ranking of which industry will sign next, and industry fit in the score is a separate assumption.",
      "Next action": "Use it to choose the audience for the vertical test. Do not treat it as a conversion rate.",
      Confidence: ranked.length > 1 && ranked[0][1].cash === ranked[1][1].cash ? "Medium. The top two are tied." : "High on the totals.",
      Sources: "opportunity_history, brands.industry.",
    }));
  }

  if (/average deal|deal size|typical (deal|sponsorship)|mean deal/.test(q)) {
    const view = assemble(world, { ...filters, asOf }, { lite: true });
    readTool("get_dashboard_metrics", { as_of: asOf });
    const deals = view.totals.confirmedCashDeals;
    const avg = deals > 0 ? Math.round(view.totals.contractedCash / deals) : 0;
    const open = view.opportunities.filter((deal) => OPEN_STAGES.includes(deal.stage) && deal.support === "cash");
    const openAvg = open.length ? Math.round(open.reduce((sum, deal) => sum + deal.proposed, 0) / open.length) : 0;
    return finish(say({
      "Direct answer": deals ? `The average confirmed cash deal is ${inr(avg)}, across ${deals} partnerships.` : "There is no confirmed cash deal on this date, so there is no average.",
      Evidence: `Confirmed cash ${inr(view.totals.contractedCash)} divided by ${deals} cash partnerships. In-kind is excluded. The average open cash proposal is ${inr(openAvg)} across ${open.length} deals, and a proposal is not a signed deal.`,
      Calculation: `${inr(view.totals.contractedCash)} / ${deals} = ${inr(avg)}.`,
      "What it means": "Using the open-proposal average as if it were signed cash inflates the book.",
      "Next action": "Quote the confirmed average when you talk about deal size. Quote the open average only as a proposal.",
      Confidence: "High. This is a division, not a forecast.",
      Sources: "opportunity_history.",
    }));
  }

  if (/how long|cycle time|days to (close|confirm)|time to (close|confirm)|how many days/.test(q)) {
    const view = assemble(world, { ...filters, asOf }, { lite: true });
    readTool("get_pipeline_summary", { as_of: asOf });
    const spans: number[] = [];
    for (const deal of view.opportunities) {
      if (deal.stage !== "partner_confirmed") continue;
      const rows = world.history.filter((row) => row.opportunityId === deal.id && row.at <= view.cutoff).sort((a, b) => a.at - b.at);
      const closed = rows.filter((row) => row.stage === "partner_confirmed").at(-1);
      if (!rows[0] || !closed) continue;
      spans.push(Math.max(0, Math.round((closed.at - rows[0].at) / 86_400_000)));
    }
    const avg = spans.length ? Math.round(spans.reduce((sum, days) => sum + days, 0) / spans.length) : null;
    return finish(say({
      "Direct answer": avg == null ? "No partnership has a history span on this date." : `Confirmed partnerships took ${avg} days on average from the first history row to the confirmation, across ${spans.length} deals.`,
      Evidence: "The clock starts at the first opportunity history row, not at the first time a brand was researched. A planned date is not included.",
      Calculation: "Mean of (confirmation timestamp minus first history timestamp), in days, for deals whose latest stage is partner confirmed.",
      "What it means": "A deal that has already sat longer than this average is late relative to the ones that signed. It is not a promise that the open deals will sign on the same schedule.",
      "Next action": "Compare each negotiating deal's days in stage with this average before calling the pipeline healthy.",
      Confidence: "High on the arithmetic for the deals that signed. It says nothing about the deals that did not.",
      Sources: "opportunity_history.",
    }));
  }

  const dash = readTool("get_dashboard_metrics", { as_of: asOf }) as { brief: string[] };
  return finish(say({
    "Direct answer": "I don't have a grounded answer to that exact question. Here is the position I can actually support.",
    Evidence: (dash.brief ?? []).join("\n"),
    "What it means": "If the question needs a figure this workspace does not store, I will not invent one.",
    "Next action": "Ask about the pipeline, a campaign, a date, the cash ledger, a stalled deal, or a scenario. Or tell me which record to open.",
    Confidence: "High that this is a limit of the data or of the question, not a hidden number.",
    Sources: "The same snapshot as the command centre.",
  }));
}

function rankCampaigns(world: World, asOf: string, excludedChannels: string[]) {
  const view = assemble(world, { ...EMPTY_FILTERS(asOf) }, { lite: true });
  return view.campaigns
    .filter((row) => !excludedChannels.includes(row.channel))
    .map((row) => ({ id: row.id, name: row.name, channel: row.channel, value: row.confirmedCash, inKind: row.confirmedInKind, qualified: row.qualifiedBrands, reached: row.brandsReached, deals: row.confirmedCashDeals }))
    .sort((a, b) => b.value - a.value || b.qualified - a.qualified);
}
