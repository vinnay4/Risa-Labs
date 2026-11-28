"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { assignOwners, moveStage } from "@/lib/actions";
import { inr } from "@/lib/format";

const STAGES = ["prospecting", "contacted", "proposal_sent", "negotiating", "partner_confirmed", "lost", "withdrawn"] as const;
const COLUMNS = ["brand", "stage", "proposed", "confirmed", "weighted", "owner", "campaign", "days", "next"] as const;

export interface DealCard {
  id: string;
  name: string;
  brand: string;
  brandId: string;
  stage: string;
  support: string;
  proposed: number;
  confirmed: number;
  weighted: number;
  owner: string | null;
  ownerId: string | null;
  campaign: string | null;
  days: number;
  next: string | null;
  risks: string[];
}

export function PipelineBoard({ deals, owners, asOf, readOnly, mode }: { deals: DealCard[]; owners: { id: string; name: string }[]; asOf: string; readOnly: boolean; mode: "table" | "kanban" }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<typeof COLUMNS[number]>("proposed");
  const [dir, setDir] = useState<-1 | 1>(-1);
  const [page, setPage] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [pending, setPending] = useState<{ id: string; stage: string; name: string } | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [columns, setColumns] = useState<string[]>([...COLUMNS]);
  useEffect(() => {
    const stored = window.localStorage.getItem("festra-columns");
    if (stored) setColumns(JSON.parse(stored) as string[]);
  }, []);

  const rows = useMemo(() => {
    const needle = q.toLowerCase();
    const filtered = deals.filter((deal) => `${deal.brand} ${deal.id} ${deal.owner ?? ""} ${deal.campaign ?? ""}`.toLowerCase().includes(needle));
    const value = (deal: DealCard) => {
      if (sort === "brand") return deal.brand;
      if (sort === "stage") return deal.stage;
      if (sort === "owner") return deal.owner ?? "";
      if (sort === "campaign") return deal.campaign ?? "";
      if (sort === "next") return deal.next ?? "";
      if (sort === "days") return deal.days;
      if (sort === "confirmed") return deal.confirmed;
      if (sort === "weighted") return deal.weighted;
      return deal.proposed;
    };
    return filtered.sort((a, b) => {
      const left = value(a);
      const right = value(b);
      return (left < right ? -1 : left > right ? 1 : 0) * dir;
    });
  }, [deals, q, sort, dir]);

  function toggleColumn(column: string) {
    const next = columns.includes(column) ? columns.filter((item) => item !== column) : [...columns, column];
    setColumns(next);
    window.localStorage.setItem("festra-columns", JSON.stringify(next));
  }

  function download() {
    const header = ["id", "brand", "stage", "support", "proposed", "confirmed", "weighted", "owner", "campaign", "days", "next"];
    const lines = rows.map((deal) => [deal.id, deal.brand, deal.stage, deal.support, deal.proposed, deal.confirmed, deal.weighted, deal.owner ?? "", deal.campaign ?? "", deal.days, deal.next ?? ""].map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(","));
    const blob = new Blob([[header.join(","), ...lines].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `festra-pipeline-${asOf}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function confirmMove() {
    if (!pending) return;
    const result = await moveStage(pending.id, pending.stage, asOf);
    if (!result.ok) setError(result.error || "The stage was not changed.");
    else {
      setError("");
      setNote(result.note || "Saved.");
      router.refresh();
    }
    setPending(null);
  }

  if (mode === "kanban") {
    return (
      <div>
        {error && <p className="mb-3 text-sm text-bad">{error}</p>}
        {note && <p className="mb-3 text-sm text-good">{note}</p>}
        <div className="flex gap-3 overflow-x-auto pb-2">
          {STAGES.map((stage) => {
            const column = deals.filter((deal) => deal.stage === stage);
            return (
              <div key={stage} className="w-64 shrink-0 rounded-2xl border border-line bg-paper p-2" onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
                if (readOnly) return;
                const id = event.dataTransfer.getData("text/plain");
                const deal = deals.find((row) => row.id === id);
                if (!deal || deal.stage === stage) return;
                setPending({ id, stage, name: deal.brand });
              }}>
                <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{stage.replaceAll("_", " ")} · {column.length}</p>
                <div className="space-y-2">
                  {column.map((deal) => (
                    <article key={deal.id} draggable={!readOnly} onDragStart={(event) => event.dataTransfer.setData("text/plain", deal.id)} className="rounded-xl border border-line bg-card p-3">
                      <Link href={`/pipeline/${deal.id}`} className="text-sm font-semibold">{deal.brand}</Link>
                      <p className="num mt-1 text-[13px]">{inr(deal.support === "cash" ? deal.proposed : deal.confirmed)}</p>
                      <p className="mt-1 text-[11px] text-muted">{deal.owner ?? "No owner"} · {deal.days}d {deal.risks.includes("stale") ? "· stale" : ""}</p>
                    </article>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        {pending && <Confirm name={pending.name} stage={pending.stage} onCancel={() => setPending(null)} onConfirm={confirmMove} />}
      </div>
    );
  }

  const pageRows = rows.slice(page * 12, page * 12 + 12);
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input value={q} onChange={(event) => { setQ(event.target.value); setPage(0); }} placeholder="Search brand, owner, id" className="h-9 w-64 rounded-lg border border-line bg-card px-3 text-sm" />
        <button onClick={download} className="h-9 rounded-lg border border-line px-3 text-sm">CSV</button>
        <details className="text-sm">
          <summary className="cursor-pointer list-none rounded-lg border border-line px-3 py-2">Columns</summary>
          <div className="mt-2 rounded-xl border border-line bg-card p-3">{COLUMNS.map((column) => <label key={column} className="mr-3 inline-flex items-center gap-1 text-[12px]"><input type="checkbox" checked={columns.includes(column)} onChange={() => toggleColumn(column)} />{column}</label>)}</div>
        </details>
        {picked.length > 0 && !readOnly && (
          <select defaultValue="" onChange={async (event) => { if (!event.target.value) return; const result = await assignOwners(picked, event.target.value, asOf); if (!result.ok) setError(result.error || "Could not assign."); else { setPicked([]); router.refresh(); } }} className="h-9 rounded-lg border border-line bg-card px-2 text-sm">
            <option value="">Assign {picked.length} to...</option>
            {owners.map((owner) => <option key={owner.id} value={owner.id}>{owner.name}</option>)}
          </select>
        )}
      </div>
      {error && <p className="mb-2 text-sm text-bad">{error}</p>}
      {note && <p className="mb-2 text-sm text-good">{note}</p>}
      <div className="overflow-x-auto rounded-2xl border border-line bg-card">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-line text-[11px] uppercase tracking-[0.12em] text-muted">
            <tr>
              <th className="px-3 py-2" />
              {COLUMNS.filter((column) => columns.includes(column)).map((column) => <th key={column} className="px-3 py-2"><button onClick={() => { setDir(sort === column ? (dir === 1 ? -1 : 1) : -1); setSort(column); }}>{column}</button></th>)}
            </tr>
          </thead>
          <tbody>
            {pageRows.map((deal) => (
              <tr key={deal.id} className="border-b border-line last:border-0">
                <td className="px-3 py-2"><input type="checkbox" checked={picked.includes(deal.id)} onChange={() => setPicked((current) => current.includes(deal.id) ? current.filter((id) => id !== deal.id) : [...current, deal.id])} /></td>
                {columns.includes("brand") && <td className="px-3 py-2"><Link href={`/pipeline/${deal.id}`} className="font-medium">{deal.brand}</Link><p className="text-[11px] text-muted">{deal.id} · {deal.support.replace("_", "-")}</p></td>}
                {columns.includes("stage") && <td className="px-3 py-2 capitalize">{deal.stage.replaceAll("_", " ")}</td>}
                {columns.includes("proposed") && <td className="num px-3 py-2">{inr(deal.proposed)}</td>}
                {columns.includes("confirmed") && <td className="num px-3 py-2">{deal.stage === "partner_confirmed" ? inr(deal.confirmed) : "-"}</td>}
                {columns.includes("weighted") && <td className="num px-3 py-2">{deal.support === "cash" ? inr(deal.weighted) : "-"}</td>}
                {columns.includes("owner") && <td className="px-3 py-2">{deal.owner ?? "-"}</td>}
                {columns.includes("campaign") && <td className="px-3 py-2">{deal.campaign ?? "-"}</td>}
                {columns.includes("days") && <td className="num px-3 py-2">{deal.days}</td>}
                {columns.includes("next") && <td className="px-3 py-2 text-[12px] text-muted">{deal.next ?? "No next step"}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex items-center justify-between text-[12px] text-muted">
        <span>{rows.length} opportunities</span>
        <span className="flex gap-2">
          <button disabled={page === 0} onClick={() => setPage((value) => value - 1)}>Previous</button>
          <button disabled={(page + 1) * 12 >= rows.length} onClick={() => setPage((value) => value + 1)}>Next</button>
        </span>
      </div>
    </div>
  );
}

function Confirm({ name, stage, onCancel, onConfirm }: { name: string; stage: string; onCancel: () => void; onConfirm: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/40 p-6">
      <div className="max-w-sm rounded-2xl bg-card p-5 shadow-xl">
        <p className="text-sm font-semibold">Move {name} to {stage.replaceAll("_", " ")}?</p>
        <p className="mt-2 text-[12px] leading-5 text-muted">This appends a new stage version. The source row stays where it is.</p>
        <div className="mt-4 flex gap-2">
          <button onClick={onConfirm} className="rounded-lg bg-navy px-3 py-1.5 text-sm text-white">Move</button>
          <button onClick={onCancel} className="rounded-lg border border-line px-3 py-1.5 text-sm">Cancel</button>
        </div>
      </div>
    </div>
  );
}
