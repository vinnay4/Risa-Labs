import Link from "next/link";
import { notFound } from "next/navigation";
import { Mix } from "@/components/charts";
import { DealEditor, NoteForm, StageMove, TaskForm } from "@/components/editors";
import { Chip, PageIntro, Panel, PanelHead } from "@/components/ui";
import { sql } from "@/lib/db";
import { formatDateTime, formatISODate, inr, titleCase } from "@/lib/format";
import { load } from "@/lib/load";

export const dynamic = "force-dynamic";

export default async function OpportunityPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  const desk = await load(await searchParams);
  const deal = desk.view.opportunities.find((row) => row.id === id);
  if (!deal) notFound();
  const history = desk.world.history.filter((row) => row.opportunityId === id && row.at <= desk.view.cutoff).sort((a, b) => a.at - b.at);
  const tasks = desk.world.tasks.filter((task) => task.opportunityId === id);
  const notes = await sql<{ body: string; author: string; created_at: string }>(`select body, author, created_at from notes where entity_type = 'opportunity' and entity_id = $1 order by id desc`, [id]);
  const owners = desk.world.team.map((member) => ({ id: member.id, name: member.name }));
  return (
    <div>
      <PageIntro kicker={deal.id} title={deal.brandName} lede={`${deal.name}. ${titleCase(deal.stage)}. ${deal.support === "cash" ? "Cash" : "In-kind"}. Originating campaign ${deal.campaignName ?? "not recorded"}.`} aside={<Link href={`/brands/${deal.brandId}`} className="text-sm underline">Brand</Link>} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Chip tone={deal.historySource === "USER" ? "user" : "source"}>{deal.historySource}</Chip>
        <StageMove id={deal.id} stage={deal.stage} asOf={desk.filters.asOf} readOnly={desk.readOnly} />
        {deal.risks.map((risk) => <Chip key={risk} tone="amber">{risk.replaceAll("_", " ")}</Chip>)}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel className="p-5 lg:col-span-2">
          <p className="text-[11px] uppercase tracking-[0.14em] text-muted">Value</p>
          <p className="num mt-2 text-3xl">{inr(deal.stage === "partner_confirmed" ? deal.confirmed : deal.proposed)}</p>
          <p className="mt-2 text-[13px] leading-5 text-muted">{deal.stage === "partner_confirmed" ? "Confirmed value. In-kind is not cash and is not invoiced." : `Proposed. Weighted cash contribution ${deal.support === "cash" ? inr(deal.weighted) : "none"}. Confirmed value is held at zero until the stage is partner confirmed.`}</p>
          <div className="mt-5"><DealEditor id={deal.id} proposed={deal.proposed} ownerId={deal.ownerId} nextAction={deal.nextAction} nextActionDue={deal.nextActionDue} expectedClose={deal.expectedClose} owners={owners} asOf={desk.filters.asOf} readOnly={desk.readOnly} /></div>
        </Panel>
        <Panel className="p-5">
          <p className="text-[11px] uppercase tracking-[0.14em] text-muted">Cash ledger</p>
          <Mix money rows={[{ name: "Collected", value: deal.cash.collected }, { name: "Outstanding", value: deal.cash.outstanding }, { name: "Overdue", value: deal.cash.overdue }]} />
          <dl className="mt-3 space-y-2 text-sm">
            <Row label="Invoiced" value={inr(deal.cash.invoiced)} />
            <Row label="Collected" value={inr(deal.cash.collected)} />
            <Row label="Outstanding" value={inr(deal.cash.outstanding)} />
            <Row label="Overdue" value={inr(deal.cash.overdue)} />
          </dl>
          <p className="mt-3 text-[12px] leading-5 text-muted">State: {deal.cash.state.replaceAll("_", " ")}. Every invoice on this deal is simulated or entered here. The source workbook has no receipt.</p>
        </Panel>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel>
          <PanelHead title="Stage history" kicker="Versions, not edits" />
          <ol className="divide-y divide-line">
            {history.map((row) => (
              <li key={row.id} className="px-5 py-3 text-sm">
                <div className="flex items-center justify-between gap-3"><span className="capitalize">{row.stage.replaceAll("_", " ")}</span><Chip tone={row.sourceClass === "USER" ? "user" : "source"}>{row.sourceClass}</Chip></div>
                <p className="num mt-1 text-[12px] text-muted">{formatDateTime(row.at)} · proposed {inr(row.proposed)} · confirmed {inr(row.confirmed)}</p>
                {row.note && <p className="mt-1 text-[12px] text-muted">{row.note}</p>}
              </li>
            ))}
          </ol>
        </Panel>
        <Panel className="p-5">
          <p className="text-[11px] uppercase tracking-[0.14em] text-muted">Tasks and notes</p>
          <ul className="mt-3 space-y-2 text-sm">
            {tasks.map((task) => <li key={task.id}>{task.title} · {task.status.replaceAll("_", " ")}{task.due ? ` · due ${formatISODate(task.due)}` : ""}</li>)}
            {tasks.length === 0 && <li className="text-muted">No task on this deal.</li>}
          </ul>
          <div className="mt-4"><TaskForm asOf={desk.filters.asOf} readOnly={desk.readOnly} owners={owners} brandId={deal.brandId} opportunityId={deal.id} campaignId={deal.campaignId ?? undefined} /></div>
          <ul className="mt-4 space-y-2 text-[13px] text-muted">{notes.map((note, index) => <li key={index}>{note.body}</li>)}</ul>
          <div className="mt-3"><NoteForm entityType="opportunity" entityId={deal.id} asOf={desk.filters.asOf} readOnly={desk.readOnly} /></div>
        </Panel>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between"><dt className="text-muted">{label}</dt><dd className="num">{value}</dd></div>;
}
