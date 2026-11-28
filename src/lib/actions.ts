"use server";

import { revalidatePath } from "next/cache";
import { getWorld } from "./books";
import { probeGemini } from "./ai/gemini";
import { decideProposal, addNote, addObservation, commentOnTask, createTasks, deleteInvoice, deleteTask, guardDate, patchOpportunity, recordDecision, resetWorkspace, saveAssumptions, saveCashGoal, saveInvoice, savePayment, setBudget, setModel, setQualification, setRadar, setStage, updateTask } from "./write";

async function openFor(asOf: string) {
  return guardDate(asOf);
}

function refresh() {
  revalidatePath("/", "layout");
}

export async function moveStage(opportunityId: string, stage: string, asOf: string) {
  const result = await setStage({ opportunityId, stage, asOf });
  if (result.ok) refresh();
  return result;
}

export async function editOpportunity(input: { opportunityId: string; ownerId?: string | null; proposed?: number; nextAction?: string | null; nextActionDue?: string | null; expectedClose?: string | null; asOf?: string }) {
  const result = await patchOpportunity(input);
  if (result.ok) refresh();
  return result;
}

export async function assignOwners(ids: string[], ownerId: string, asOf: string) {
  for (const opportunityId of ids) {
    const result = await patchOpportunity({ opportunityId, ownerId, asOf });
    if (!result.ok) return result;
  }
  refresh();
  return { ok: true };
}

export async function changeQualification(brandId: string, status: string, reason: string, asOf: string) {
  const result = await setQualification({ brandId, status, reason, asOf });
  if (result.ok) refresh();
  return result;
}

export async function addTasks(tasks: { title: string; description?: string; ownerId?: string | null; brandId?: string | null; opportunityId?: string | null; campaignId?: string | null; priority?: string; due?: string | null }[], asOf: string) {
  const blocked = await openFor(asOf);
  if (blocked) return blocked;
  const result = await createTasks(tasks);
  if (result.ok) refresh();
  return result;
}

export async function changeTask(input: { taskId: string; title?: string; status?: string; ownerId?: string | null; priority?: string; due?: string | null; notes?: string; asOf: string }) {
  const blocked = await openFor(input.asOf);
  if (blocked) return blocked;
  const result = await updateTask(input);
  if (result.ok) refresh();
  return result;
}

export async function removeTask(taskId: string, asOf: string) {
  const blocked = await openFor(asOf);
  if (blocked) return blocked;
  const result = await deleteTask(taskId);
  if (result.ok) refresh();
  return result;
}

export async function addTaskComment(taskId: string, body: string, asOf: string) {
  const blocked = await openFor(asOf);
  if (blocked) return blocked;
  const result = await commentOnTask(taskId, "Workspace", body);
  if (result.ok) refresh();
  return result;
}

export async function changeBudget(campaignId: string, budgetInr: number, asOf: string) {
  const blocked = await openFor(asOf);
  if (blocked) return blocked;
  const result = await setBudget(campaignId, budgetInr);
  if (result.ok) refresh();
  return result;
}

export async function writeInvoice(input: { opportunityId: string; amount: number; issueDate: string; dueDate: string; notes?: string; asOf?: string }) {
  const result = await saveInvoice(input);
  if (result.ok) refresh();
  return result;
}

export async function writePayment(input: { invoiceId: string; amount: number; receiptDate: string; notes?: string; asOf?: string }) {
  const result = await savePayment(input);
  if (result.ok) refresh();
  return result;
}

export async function removeInvoice(invoiceId: string, asOf: string) {
  const blocked = await openFor(asOf);
  if (blocked) return blocked;
  const result = await deleteInvoice(invoiceId);
  if (result.ok) refresh();
  return result;
}

export async function writeNote(entityType: string, entityId: string, body: string, asOf: string) {
  const blocked = await openFor(asOf);
  if (blocked) return blocked;
  const result = await addNote(entityType, entityId, body, "Workspace");
  if (result.ok) refresh();
  return result;
}

export async function radarState(key: string, status: string, asOf: string, snoozedUntil?: string) {
  const blocked = await openFor(asOf);
  if (blocked) return blocked;
  const result = await setRadar(key, status, snoozedUntil);
  if (result.ok) refresh();
  return result;
}

export async function saveForecast(input: { collectionRate: number; outstandingRecovery: number; coverageFloor: number; weeklyOutreachCapacity: number; negotiating: number; proposal: number; contacted: number; prospecting: number; asOf: string }) {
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
  const blocked = await openFor(asOf);
  if (blocked) return blocked;
  const result = await saveCashGoal(target, stretch);
  if (result.ok) refresh();
  return result;
}

export async function chooseModel(model: string) {
  const result = await setModel(model);
  if (result.ok) refresh();
  return result;
}

export async function checkModel(model: string) {
  return probeGemini(model);
}

export async function restoreDemo() {
  const result = await resetWorkspace();
  if (result.ok) refresh();
  return result;
}

export async function resolveProposal(proposalId: string, decision: "approve" | "reject", asOf: string) {
  const blocked = await openFor(asOf);
  if (blocked) return blocked;
  const result = await decideProposal(proposalId, decision);
  if (result.ok) refresh();
  return result;
}

export async function logObservation(input: { experimentId: string; observedOn: string; exposures: number; conversions: number; note?: string; asOf: string }) {
  const blocked = await openFor(input.asOf);
  if (blocked) return blocked;
  const result = await addObservation(input);
  if (result.ok) refresh();
  return result;
}

export async function logDecision(input: { experimentId: string; decision: string; rationale: string; asOf: string }) {
  const blocked = await openFor(input.asOf);
  if (blocked) return blocked;
  const result = await recordDecision({ ...input, decidedBy: "Workspace" });
  if (result.ok) refresh();
  return result;
}
