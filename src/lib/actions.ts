"use server";

import { revalidatePath } from "next/cache";
import { requireWriter } from "./actor";
import { getWorld } from "./books";
import { probeGemini } from "./ai/gemini";
import { isChatModel } from "./ai/models";
import { saveGeminiConsent, saveViewerModel } from "./prefs";
import { EMPTY_FILTERS } from "./domain/types";
import { assemble } from "./domain/view";
import { inr } from "./format";
import { decideProposal, addNote, addObservation, commentOnTask, createTasks, deleteInvoice, deleteTask, guardDate, patchOpportunity, recordDecision, resetWorkspace, saveAssumptions, saveCampaign, saveCashGoal, saveInvoice, savePayment, setBudget, setQualification, setRadar, setStage, updateTask, type Result } from "./write";

async function bookNow(asOf: string) {
  const world = await getWorld();
  const totals = assemble(world, EMPTY_FILTERS(asOf || world.event.historyEnd), { lite: true }).totals;
  return { weighted: totals.weightedOpenCash, contracted: totals.contractedCash, collected: totals.collected };
}

async function signed(): Promise<{ ok: true; sub: string } | { ok: false; error: string }> {
  const writer = await requireWriter();
  if (!writer.ok) return writer;
  return { ok: true, sub: writer.actor.sub };
}

function moved(before: { weighted: number; contracted: number; collected: number }, after: { weighted: number; contracted: number; collected: number }) {
  const verb = (delta: number) => (delta === 0 ? "is unchanged" : delta > 0 ? `is up ${inr(delta)}` : `is down ${inr(Math.abs(delta))}`);
  return `Saved. Weighted open cash ${verb(after.weighted - before.weighted)} at ${inr(after.weighted)}. Confirmed cash ${verb(after.contracted - before.contracted)} at ${inr(after.contracted)}. Collected stays ${inr(after.collected)} until a receipt is recorded.`;
}

async function openFor(asOf: string) {
  return guardDate(asOf);
}

function refresh() {
  revalidatePath("/", "layout");
}

export async function moveStage(opportunityId: string, stage: string, asOf: string): Promise<Result & { note?: string }> {
  const who = await signed();
  if (!who.ok) return who;
  const before = await bookNow(asOf);
  const result = await setStage({ opportunityId, stage, asOf });
  if (!result.ok) return result;
  refresh();
  return { ok: true, note: moved(before, await bookNow(asOf)) };
}

export async function editOpportunity(input: { opportunityId: string; ownerId?: string | null; proposed?: number; nextAction?: string | null; nextActionDue?: string | null; expectedClose?: string | null; asOf?: string }): Promise<Result & { note?: string }> {
  const who = await signed();
  if (!who.ok) return who;
  const before = await bookNow(input.asOf ?? "");
  const result = await patchOpportunity(input);
  if (!result.ok) return result;
  refresh();
  return { ok: true, note: moved(before, await bookNow(input.asOf ?? "")) };
}

export async function assignOwners(ids: string[], ownerId: string, asOf: string) {
  const who = await signed();
  if (!who.ok) return who;
  for (const opportunityId of ids) {
    const result = await patchOpportunity({ opportunityId, ownerId, asOf });
    if (!result.ok) return result;
  }
  refresh();
  return { ok: true };
}

export async function changeQualification(brandId: string, status: string, reason: string, asOf: string) {
  const who = await signed();
  if (!who.ok) return who;
  const result = await setQualification({ brandId, status, reason, asOf });
  if (result.ok) refresh();
  return result;
}

export async function addTasks(tasks: { title: string; description?: string; ownerId?: string | null; brandId?: string | null; opportunityId?: string | null; campaignId?: string | null; priority?: string; due?: string | null }[], asOf: string) {
  const who = await signed();
  if (!who.ok) return who;
  const blocked = await openFor(asOf);
  if (blocked) return blocked;
  const result = await createTasks(tasks);
  if (result.ok) refresh();
  return result;
}

export async function changeTask(input: { taskId: string; title?: string; status?: string; ownerId?: string | null; priority?: string; due?: string | null; notes?: string; asOf: string }) {
  const who = await signed();
  if (!who.ok) return who;
  const blocked = await openFor(input.asOf);
  if (blocked) return blocked;
  const result = await updateTask(input);
  if (result.ok) refresh();
  return result;
}

export async function removeTask(taskId: string, asOf: string) {
  const who = await signed();
  if (!who.ok) return who;
  const blocked = await openFor(asOf);
  if (blocked) return blocked;
  const result = await deleteTask(taskId);
  if (result.ok) refresh();
  return result;
}

export async function addTaskComment(taskId: string, body: string, asOf: string) {
  const who = await signed();
  if (!who.ok) return who;
  const blocked = await openFor(asOf);
  if (blocked) return blocked;
  const result = await commentOnTask(taskId, "Workspace", body);
  if (result.ok) refresh();
  return result;
}

export async function changeBudget(campaignId: string, budgetInr: number, asOf: string) {
  const who = await signed();
  if (!who.ok) return who;
  const blocked = await openFor(asOf);
  if (blocked) return blocked;
  const result = await setBudget(campaignId, budgetInr);
  if (!result.ok) return result;
  refresh();
  return { ok: true, note: "Saved. This budget is a workspace figure. Confirmed cash does not move, because a budget is not revenue." };
}

export async function createCampaign(input: { name: string; channel: string; ownerId?: string; budgetInr: number; objective: string; asOf: string }) {
  const who = await signed();
  if (!who.ok) return who;
  const blocked = await openFor(input.asOf);
  if (blocked) return blocked;
  const result = await saveCampaign({
    name: input.name,
    channel: input.channel,
    ownerId: input.ownerId,
    budgetInr: input.budgetInr,
    objective: input.objective,
    audience: "Entered in the workspace.",
    notes: "Created in Campaign Studio. Not in the source workbook.",
    status: "active",
    asOf: input.asOf,
  });
  if (!result.ok) return result;
  refresh();
  return { ok: true, id: result.id, note: `Saved ${result.id}. It is marked USER and now sits in the campaign table. It has no source history, so confirmed cash stays where it was.` };
}

export async function writeInvoice(input: { opportunityId: string; amount: number; issueDate: string; dueDate: string; notes?: string; asOf?: string }) {
  const who = await signed();
  if (!who.ok) return who;
  const result = await saveInvoice(input);
  if (result.ok) refresh();
  return result;
}

export async function writePayment(input: { invoiceId: string; amount: number; receiptDate: string; notes?: string; asOf?: string }) {
  const who = await signed();
  if (!who.ok) return who;
  const result = await savePayment(input);
  if (result.ok) refresh();
  return result;
}

export async function removeInvoice(invoiceId: string, asOf: string) {
  const who = await signed();
  if (!who.ok) return who;
  const blocked = await openFor(asOf);
  if (blocked) return blocked;
  const result = await deleteInvoice(invoiceId);
  if (result.ok) refresh();
  return result;
}

export async function writeNote(entityType: string, entityId: string, body: string, asOf: string) {
  const who = await signed();
  if (!who.ok) return who;
  const blocked = await openFor(asOf);
  if (blocked) return blocked;
  const result = await addNote(entityType, entityId, body, "Workspace");
  if (result.ok) refresh();
  return result;
}

export async function radarState(key: string, status: string, asOf: string, snoozedUntil?: string) {
  const who = await signed();
  if (!who.ok) return who;
  const blocked = await openFor(asOf);
  if (blocked) return blocked;
  const result = await setRadar(key, status, snoozedUntil);
  if (result.ok) refresh();
  return result;
}

export async function saveForecast(input: { collectionRate: number; outstandingRecovery: number; coverageFloor: number; weeklyOutreachCapacity: number; negotiating: number; proposal: number; contacted: number; prospecting: number; asOf: string }) {
  const who = await signed();
  if (!who.ok) return who;
  const blocked = await openFor(input.asOf);
  if (blocked) return blocked;
  const world = await getWorld();
  const next = {
    ...world.assumptions,
    collectionRate: input.collectionRate,
    outstandingRecovery: input.outstandingRecovery,
    coverageFloor: input.coverageFloor,
    weeklyOutreachCapacity: input.weeklyOutreachCapacity,
    stageProbabilities: {
      ...world.assumptions.stageProbabilities,
      negotiating: input.negotiating,
      proposal_sent: input.proposal,
      contacted: input.contacted,
      prospecting: input.prospecting,
    },
  };
  const result = await saveAssumptions(next);
  if (result.ok) refresh();
  return result;
}

export async function saveGoals(target: number, stretch: number, asOf: string) {
  const who = await signed();
  if (!who.ok) return who;
  const blocked = await openFor(asOf);
  if (blocked) return blocked;
  const result = await saveCashGoal(target, stretch);
  if (result.ok) refresh();
  return result;
}

export async function chooseModel(model: string) {
  const who = await signed();
  if (!who.ok) return who;
  if (!isChatModel(model)) return { ok: false, error: "That model is not available." };
  await saveViewerModel(who.sub, model);
  refresh();
  return { ok: true };
}

export async function setGeminiConsent(consent: boolean) {
  const who = await signed();
  if (!who.ok) return who;
  await saveGeminiConsent(who.sub, consent === true);
  return { ok: true };
}

export async function checkModel(model: string) {
  const who = await signed();
  if (!who.ok) return { ok: false, detail: who.error };
  return probeGemini(model);
}

export async function restoreDemo() {
  const who = await signed();
  if (!who.ok) return who;
  const result = await resetWorkspace();
  if (result.ok) refresh();
  return result;
}

export async function resolveProposal(proposalId: string, decision: "approve" | "reject", asOf: string) {
  const who = await signed();
  if (!who.ok) return who;
  const blocked = await openFor(asOf);
  if (blocked) return blocked;
  const result = await decideProposal(proposalId, decision, who.sub);
  if (result.ok) refresh();
  return result;
}

export async function logObservation(input: { experimentId: string; observedOn: string; exposures: number; conversions: number; note?: string; asOf: string }) {
  const who = await signed();
  if (!who.ok) return who;
  const blocked = await openFor(input.asOf);
  if (blocked) return blocked;
  const result = await addObservation(input);
  if (result.ok) refresh();
  return result;
}

export async function logDecision(input: { experimentId: string; decision: string; rationale: string; asOf: string }) {
  const who = await signed();
  if (!who.ok) return who;
  const blocked = await openFor(input.asOf);
  if (blocked) return blocked;
  const result = await recordDecision({ ...input, decidedBy: "Workspace" });
  if (result.ok) refresh();
  return result;
}
