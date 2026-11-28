"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addTaskComment, addTasks, changeBudget, changeQualification, changeTask, checkModel, chooseModel, createCampaign, editOpportunity, logDecision, logObservation, moveStage, radarState, removeInvoice, removeTask, restoreDemo, saveForecast, saveGoals, writeInvoice, writeNote, writePayment } from "@/lib/actions";
import { CHAT_MODELS } from "@/lib/ai/models";

function useRefresh() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  function run(work: () => Promise<{ ok: boolean; error?: string; note?: string }>) {
    setError("");
    setNote("");
    start(async () => {
      const result = await work();
      if (!result.ok) setError(result.error || "That change was not saved.");
      else {
        if (result.note) setNote(result.note);
        router.refresh();
      }
    });
  }
  return { pending, error, note, run };
}

export function Notice({ pending, error, note }: { pending: boolean; error: string; note?: string }) {
  if (!error && !pending && !note) return null;
  return <p className={`mt-2 text-[12px] ${error ? "text-bad" : note && !pending ? "text-good" : "text-muted"}`}>{error || (pending ? "Saving." : note)}</p>;
}

export function StageMove({ id, stage, asOf, readOnly }: { id: string; stage: string; asOf: string; readOnly: boolean }) {
  const { pending, error, note, run } = useRefresh();
  return (
    <label className="text-[12px] text-muted">Stage
      <select disabled={readOnly || pending} defaultValue={stage} onChange={(event) => run(() => moveStage(id, event.target.value, asOf))} className="ml-2 h-8 rounded-md border border-line bg-card px-2 text-ink">
        {["prospecting", "contacted", "proposal_sent", "negotiating", "partner_confirmed", "lost", "withdrawn"].map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}
      </select>
      <Notice pending={pending} error={error} note={note} />
    </label>
  );
}

export function DealEditor({ id, proposed, ownerId, nextAction, nextActionDue, expectedClose, owners, asOf, readOnly }: { id: string; proposed: number; ownerId: string | null; nextAction: string | null; nextActionDue: string | null; expectedClose: string | null; owners: { id: string; name: string }[]; asOf: string; readOnly: boolean }) {
  const { pending, error, note, run } = useRefresh();
  return (
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={(event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      run(() => editOpportunity({ opportunityId: id, proposed: Number(data.get("proposed")), ownerId: String(data.get("owner") || "") || null, nextAction: String(data.get("next") || ""), nextActionDue: String(data.get("due") || "") || null, expectedClose: String(data.get("close") || "") || null, asOf }));
    }}>
      <Field name="proposed" label="Proposed value (₹)" defaultValue={String(proposed)} />
      <label className="text-[12px] text-muted">Owner
        <select name="owner" defaultValue={ownerId ?? ""} className="mt-1 h-9 w-full rounded-lg border border-line bg-card px-2 text-sm text-ink">
          <option value="">Unassigned</option>
          {owners.map((owner) => <option key={owner.id} value={owner.id}>{owner.name}</option>)}
        </select>
      </label>
      <Field name="next" label="Next action" defaultValue={nextAction ?? ""} />
      <Field name="due" label="Next action due" type="date" defaultValue={nextActionDue ?? ""} />
      <Field name="close" label="Expected close" type="date" defaultValue={expectedClose ?? ""} />
      <div className="flex items-end"><button disabled={readOnly || pending} className="h-9 rounded-lg bg-navy px-3 text-sm text-white">Save deal</button></div>
      <Notice pending={pending} error={error} note={note} />
    </form>
  );
}

export function QualificationForm({ brandId, status, asOf, readOnly }: { brandId: string; status: string; asOf: string; readOnly: boolean }) {
  const { pending, error, run } = useRefresh();
  return (
    <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      run(() => changeQualification(brandId, String(data.get("status")), String(data.get("reason")), asOf));
    }}>
      <label className="text-[12px] text-muted">Status
        <select name="status" defaultValue={status} className="mt-1 block h-9 rounded-lg border border-line bg-card px-2 text-sm text-ink">
          {["unreviewed", "engaged", "qualified", "unqualified", "dormant"].map((item) => <option key={item}>{item}</option>)}
        </select>
      </label>
      <Field name="reason" label="Why" />
      <button disabled={readOnly || pending} className="h-9 rounded-lg bg-navy px-3 text-sm text-white">Append version</button>
      <Notice pending={pending} error={error} />
    </form>
  );
}

export function NoteForm({ entityType, entityId, asOf, readOnly }: { entityType: string; entityId: string; asOf: string; readOnly: boolean }) {
  const { pending, error, run } = useRefresh();
  return (
    <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); run(() => writeNote(entityType, entityId, String(data.get("body")), asOf)); event.currentTarget.reset(); }}>
      <input name="body" placeholder="Add a note" className="h-9 flex-1 rounded-lg border border-line bg-card px-3 text-sm" />
      <button disabled={readOnly || pending} className="h-9 rounded-lg border border-line px-3 text-sm">Save</button>
      <Notice pending={pending} error={error} />
    </form>
  );
}

export function TaskForm({ asOf, readOnly, owners, brandId, opportunityId, campaignId }: { asOf: string; readOnly: boolean; owners: { id: string; name: string }[]; brandId?: string; opportunityId?: string; campaignId?: string }) {
  const { pending, error, run } = useRefresh();
  return (
    <form className="grid gap-2 sm:grid-cols-2" onSubmit={(event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      run(() => addTasks([{ title: String(data.get("title")), description: String(data.get("description") || ""), ownerId: String(data.get("owner") || "") || null, due: String(data.get("due") || "") || null, priority: String(data.get("priority") || "medium"), brandId, opportunityId, campaignId }], asOf));
      event.currentTarget.reset();
    }}>
      <Field name="title" label="Task" />
      <Field name="description" label="Detail" />
      <label className="text-[12px] text-muted">Owner<select name="owner" className="mt-1 h-9 w-full rounded-lg border border-line bg-card px-2 text-sm text-ink"><option value="">Unassigned</option>{owners.map((owner) => <option key={owner.id} value={owner.id}>{owner.name}</option>)}</select></label>
      <Field name="due" label="Due" type="date" />
      <button disabled={readOnly || pending} className="h-9 rounded-lg bg-navy px-3 text-sm text-white sm:col-span-2 sm:w-fit">Create task</button>
      <Notice pending={pending} error={error} />
    </form>
  );
}

export function TaskStatus({ id, status, asOf, readOnly }: { id: string; status: string; asOf: string; readOnly: boolean }) {
  const { pending, error, run } = useRefresh();
  return (
    <div>
      <select disabled={readOnly || pending} defaultValue={status} onChange={(event) => run(() => changeTask({ taskId: id, status: event.target.value, asOf }))} className="h-8 rounded-md border border-line bg-card px-2 text-[12px]">
        {["not_started", "in_progress", "blocked", "completed"].map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}
      </select>
      <button disabled={readOnly || pending} onClick={() => run(() => removeTask(id, asOf))} className="ml-2 text-[12px] text-bad">Delete</button>
      <Notice pending={pending} error={error} />
    </div>
  );
}

export function CommentBox({ taskId, asOf, readOnly }: { taskId: string; asOf: string; readOnly: boolean }) {
  const { pending, error, run } = useRefresh();
  return (
    <form className="mt-2 flex gap-2" onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); run(() => addTaskComment(taskId, String(data.get("body")), asOf)); event.currentTarget.reset(); }}>
      <input name="body" placeholder="Comment" className="h-8 flex-1 rounded-md border border-line px-2 text-[12px]" />
      <button disabled={readOnly || pending} className="text-[12px]">Add</button>
      <Notice pending={pending} error={error} />
    </form>
  );
}

export function BudgetBox({ campaignId, budget, asOf, readOnly }: { campaignId: string; budget: number; asOf: string; readOnly: boolean }) {
  const { pending, error, note, run } = useRefresh();
  return (
    <form className="flex items-end gap-2" onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); run(() => changeBudget(campaignId, Number(data.get("budget")), asOf)); }}>
      <Field name="budget" label="Workspace budget (₹)" defaultValue={String(budget)} />
      <button disabled={readOnly || pending} className="h-9 rounded-lg bg-navy px-3 text-sm text-white">Update</button>
      <Notice pending={pending} error={error} note={note} />
    </form>
  );
}

export function InvoiceForm({ opportunities, asOf, readOnly }: { opportunities: { id: string; name: string }[]; asOf: string; readOnly: boolean }) {
  const { pending, error, run } = useRefresh();
  return (
    <form className="grid gap-2 sm:grid-cols-2" onSubmit={(event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      run(() => writeInvoice({ opportunityId: String(data.get("opportunity")), amount: Number(data.get("amount")), issueDate: String(data.get("issue")), dueDate: String(data.get("due")), notes: String(data.get("notes") || ""), asOf }));
    }}>
      <label className="text-[12px] text-muted sm:col-span-2">Confirmed cash deal
        <select name="opportunity" className="mt-1 h-9 w-full rounded-lg border border-line bg-card px-2 text-sm text-ink">{opportunities.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select>
      </label>
      <Field name="amount" label="Amount (₹)" />
      <Field name="issue" label="Issue" type="date" defaultValue={asOf} />
      <Field name="due" label="Due" type="date" />
      <Field name="notes" label="Note" defaultValue="Entered in the workspace. Not a source receipt." />
      <button disabled={readOnly || pending} className="h-9 rounded-lg bg-navy px-3 text-sm text-white">Create invoice</button>
      <Notice pending={pending} error={error} />
    </form>
  );
}

export function PaymentForm({ invoiceId, asOf, readOnly }: { invoiceId: string; asOf: string; readOnly: boolean }) {
  const { pending, error, run } = useRefresh();
  return (
    <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); run(() => writePayment({ invoiceId, amount: Number(data.get("amount")), receiptDate: String(data.get("receipt")), notes: "Entered in the workspace.", asOf })); }}>
      <Field name="amount" label="Receipt (₹)" />
      <Field name="receipt" label="Date" type="date" defaultValue={asOf} />
      <button disabled={readOnly || pending} className="h-9 rounded-lg bg-navy px-3 text-sm text-white">Record receipt</button>
      <Notice pending={pending} error={error} />
    </form>
  );
}

export function DeleteInvoice({ id, asOf, readOnly }: { id: string; asOf: string; readOnly: boolean }) {
  const { pending, error, run } = useRefresh();
  return <div><button disabled={readOnly || pending} onClick={() => run(() => removeInvoice(id, asOf))} className="text-[12px] text-bad">Remove</button><Notice pending={pending} error={error} /></div>;
}

export function RadarActions({ alertKey, asOf, readOnly }: { alertKey: string; asOf: string; readOnly: boolean }) {
  const { pending, error, run } = useRefresh();
  return (
    <div className="flex flex-wrap gap-2 text-[12px]">
      <button disabled={readOnly || pending} onClick={() => run(() => radarState(alertKey, "resolved", asOf))} className="rounded-md border border-line px-2 py-1">Resolve</button>
      <button disabled={readOnly || pending} onClick={() => run(() => radarState(alertKey, "dismissed", asOf))} className="rounded-md border border-line px-2 py-1">Dismiss</button>
      <button disabled={readOnly || pending} onClick={() => run(() => radarState(alertKey, "snoozed", asOf, addDays(asOf, 7)))} className="rounded-md border border-line px-2 py-1">Snooze 7 days</button>
      <Notice pending={pending} error={error} />
    </div>
  );
}

export function ForecastForm({ values, asOf, readOnly }: { values: { collectionRate: number; outstandingRecovery: number; coverageFloor: number; weeklyOutreachCapacity: number; negotiating: number; proposal: number; contacted: number; prospecting: number; target: number; stretch: number }; asOf: string; readOnly: boolean }) {
  const forecast = useRefresh();
  const goals = useRefresh();
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form className="grid gap-2" onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); forecast.run(() => saveForecast({ collectionRate: Number(data.get("collection")), outstandingRecovery: Number(data.get("recovery")), coverageFloor: Number(data.get("coverage")), weeklyOutreachCapacity: Number(data.get("capacity")), negotiating: Number(data.get("negotiating")), proposal: Number(data.get("proposal")), contacted: Number(data.get("contacted")), prospecting: Number(data.get("prospecting")), asOf })); }}>
        <Field name="collection" label="Collection rate (0-1)" defaultValue={String(values.collectionRate)} />
        <Field name="recovery" label="Outstanding recovery (0-1)" defaultValue={String(values.outstandingRecovery)} />
        <Field name="coverage" label="Coverage floor" defaultValue={String(values.coverageFloor)} />
        <Field name="capacity" label="Weekly outreach capacity" defaultValue={String(values.weeklyOutreachCapacity)} />
        <Field name="negotiating" label="Negotiating probability" defaultValue={String(values.negotiating)} />
        <Field name="proposal" label="Proposal probability" defaultValue={String(values.proposal)} />
        <Field name="contacted" label="Contacted probability" defaultValue={String(values.contacted)} />
        <Field name="prospecting" label="Prospecting probability" defaultValue={String(values.prospecting)} />
        <button disabled={readOnly || forecast.pending} className="h-9 w-fit rounded-lg bg-navy px-3 text-sm text-white">Save assumptions</button>
        <Notice pending={forecast.pending} error={forecast.error} />
      </form>
      <form className="grid content-start gap-2" onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); goals.run(() => saveGoals(Number(data.get("target")), Number(data.get("stretch")), asOf)); }}>
        <Field name="target" label="Cash planning target (₹)" defaultValue={String(values.target)} />
        <Field name="stretch" label="Stretch (₹)" defaultValue={String(values.stretch)} />
        <p className="text-[12px] leading-5 text-muted">These are planning choices. They are not targets from the source workbook.</p>
        <button disabled={readOnly || goals.pending} className="h-9 w-fit rounded-lg bg-navy px-3 text-sm text-white">Save targets</button>
        <Notice pending={goals.pending} error={goals.error} />
      </form>
    </div>
  );
}

export function ModelForm({ current, readOnly = false }: { current: string; readOnly?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [message, setMessage] = useState("");
  return (
    <div className="space-y-3">
      <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); start(async () => { const result = await chooseModel(String(data.get("model"))); setMessage(result.ok ? "Model saved." : result.error || "Could not save."); if (result.ok) router.refresh(); }); }}>
        <label className="text-[12px] text-muted">Model
          <select name="model" defaultValue={current} disabled={readOnly || pending} className="mt-1 block h-9 rounded-lg border border-line bg-card px-2 text-sm text-ink">
            {CHAT_MODELS.map((model) => <option key={model.id} value={model.id}>{model.label}</option>)}
          </select>
        </label>
        <button disabled={readOnly || pending} className="h-9 rounded-lg bg-navy px-3 text-sm text-white">Save</button>
      </form>
      <button disabled={readOnly || pending} onClick={() => start(async () => { const result = await checkModel(current === "deterministic" ? "gemini-3.5-flash-lite" : current); setMessage(result.detail); })} className="text-[12px] underline">Test the live connection</button>
      {message && <p className="text-[12px] leading-5 text-muted">{message}</p>}
    </div>
  );
}

export function ResetDemo({ readOnly = false }: { readOnly?: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <div>
      <button disabled={readOnly || pending} onClick={() => { if (readOnly || !confirm("This restores the source book and the simulated ledger. Workspace edits will be removed.")) return; start(async () => { const result = await restoreDemo(); if (!result.ok) setError(result.error || "Reset failed."); else router.refresh(); }); }} className="rounded-lg border border-bad px-3 py-2 text-sm text-bad">Reset demo data</button>
      {error && <p className="mt-2 text-[12px] text-bad">{error}</p>}
    </div>
  );
}

export function ExperimentForms({ experimentId, asOf, readOnly }: { experimentId: string; asOf: string; readOnly: boolean }) {
  const observation = useRefresh();
  const decision = useRefresh();
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form className="grid gap-2" onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); observation.run(() => logObservation({ experimentId, observedOn: String(data.get("on")), exposures: Number(data.get("exposures")), conversions: Number(data.get("conversions")), note: String(data.get("note") || ""), asOf })); }}>
        <Field name="on" label="Observed on" type="date" defaultValue={asOf} />
        <Field name="exposures" label="Exposures" />
        <Field name="conversions" label="Conversions" />
        <Field name="note" label="What was actually done" />
        <button disabled={readOnly || observation.pending} className="h-9 w-fit rounded-lg bg-navy px-3 text-sm text-white">Record observation</button>
        <Notice pending={observation.pending} error={observation.error} />
      </form>
      <form className="grid content-start gap-2" onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); decision.run(() => logDecision({ experimentId, decision: String(data.get("decision")), rationale: String(data.get("rationale")), asOf })); }}>
        <label className="text-[12px] text-muted">Human decision
          <select name="decision" className="mt-1 h-9 w-full rounded-lg border border-line bg-card px-2 text-sm text-ink">
            {["scale", "iterate", "stop", "inconclusive"].map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <Field name="rationale" label="Why, in your words" />
        <button disabled={readOnly || decision.pending} className="h-9 w-fit rounded-lg bg-navy px-3 text-sm text-white">Record decision</button>
        <p className="text-[12px] text-muted">This is stored separately from the recommended decision.</p>
        <Notice pending={decision.pending} error={decision.error} />
      </form>
    </div>
  );
}

function Field({ name, label, defaultValue, type = "text" }: { name: string; label: string; defaultValue?: string; type?: string }) {
  return (
    <label className="text-[12px] text-muted">{label}
      <input name={name} type={type} defaultValue={defaultValue} className="mt-1 h-9 w-full rounded-lg border border-line bg-card px-2 text-sm text-ink" />
    </label>
  );
}

export function CampaignForm({ asOf, readOnly, owners }: { asOf: string; readOnly: boolean; owners: { id: string; name: string }[] }) {
  const { pending, error, note, run } = useRefresh();
  return (
    <form className="grid gap-2 sm:grid-cols-2" onSubmit={(event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const data = new FormData(form);
      run(async () => {
        const result = await createCampaign({ name: String(data.get("name") || ""), channel: String(data.get("channel") || "other"), ownerId: String(data.get("owner") || ""), budgetInr: Number(data.get("budget") || 0), objective: String(data.get("objective") || ""), asOf });
        if (result.ok) form.reset();
        return result;
      });
    }}>
      <Field name="name" label="Campaign name" />
      <label className="text-[12px] text-muted">Channel
        <select name="channel" className="mt-1 h-9 w-full rounded-lg border border-line bg-card px-2 text-sm text-ink">
          {["email", "introduction", "linkedin", "web_inbound", "other"].map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}
        </select>
      </label>
      <label className="text-[12px] text-muted">Owner
        <select name="owner" className="mt-1 h-9 w-full rounded-lg border border-line bg-card px-2 text-sm text-ink">
          <option value="">Unassigned</option>
          {owners.map((owner) => <option key={owner.id} value={owner.id}>{owner.name}</option>)}
        </select>
      </label>
      <Field name="budget" label="Budget (₹)" defaultValue="0" />
      <Field name="objective" label="What this motion is for" />
      <button disabled={readOnly || pending} className="h-9 rounded-lg bg-navy px-3 text-sm text-white sm:w-fit">Create campaign</button>
      <Notice pending={pending} error={error} note={note || undefined} />
    </form>
  );
}

export function ExperimentAction({ recommendation, campaignId, campaignName, budget, experimentName, asOf, readOnly }: { recommendation: string; campaignId: string | null; campaignName?: string; budget: number; experimentName: string; asOf: string; readOnly: boolean }) {
  const { pending, error, note, run } = useRefresh();
  if (recommendation === "inconclusive" || recommendation === "not_started") {
    return <p className="mt-4 text-sm leading-6 text-muted">{recommendation === "not_started" ? "No observation yet, so there is no budget to move." : "The sample is below the minimum. Moving the budget now would pretend the test had finished."}</p>;
  }
  const label = recommendation === "stop" ? `Set ${campaignName ?? "this campaign"} budget to zero` : recommendation === "scale" ? `Add ₹20,000 to ${campaignName ?? "this campaign"}` : `Create a rewrite task for ${experimentName}`;
  return (
    <div className="mt-4">
      <button disabled={readOnly || pending || (recommendation !== "iterate" && !campaignId)} onClick={() => {
        if (readOnly) return;
        if (recommendation === "iterate") {
          run(() => addTasks([{ title: `Rewrite the offer: ${experimentName}`, description: "The experiment landed between the failure and success thresholds. Change the offer before spending more.", priority: "high", due: asOf, campaignId }], asOf));
          return;
        }
        if (!campaignId) return;
        const next = recommendation === "stop" ? 0 : budget + 20_000;
        if (!confirm(`${label}? Confirmed cash will not change.`)) return;
        run(() => changeBudget(campaignId, next, asOf));
      }} className="h-9 rounded-lg bg-navy px-3 text-sm text-white">{label}</button>
      {!campaignId && recommendation !== "iterate" && <p className="mt-2 text-[12px] text-muted">This experiment is not tied to a campaign, so the budget cannot move from here.</p>}
      <Notice pending={pending} error={error} note={note} />
    </div>
  );
}

function addDays(iso: string, days: number) {
  const date = new Date(`${iso}T00:00:00+05:30`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
