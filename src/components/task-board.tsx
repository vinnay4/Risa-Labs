"use client";

import { useMemo, useState } from "react";
import { changeTask } from "@/lib/actions";
import { useRouter } from "next/navigation";

export interface TaskCard {
  id: string;
  title: string;
  owner: string | null;
  status: string;
  due: string | null;
  priority: string;
  opportunityId: string | null;
}

const STATUSES = ["not_started", "in_progress", "blocked", "completed"] as const;

export function TaskBoard({ tasks, asOf, readOnly, mode }: { tasks: TaskCard[]; asOf: string; readOnly: boolean; mode: "kanban" | "table" | "calendar" }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState<{ id: string; status: string; title: string } | null>(null);
  const days = useMemo(() => monthDays(asOf.slice(0, 7)), [asOf]);

  async function confirm() {
    if (!pending) return;
    const result = await changeTask({ taskId: pending.id, status: pending.status, asOf });
    if (!result.ok) setError(result.error || "The task was not moved.");
    else router.refresh();
    setPending(null);
  }

  if (mode === "calendar") {
    return (
      <div className="grid grid-cols-7 gap-2">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <p key={day} className="text-[11px] uppercase tracking-[0.12em] text-muted">{day}</p>)}
        {days.map((day) => (
          <div key={day.key} className={`min-h-24 rounded-xl border border-line p-2 ${day.date ? "bg-card" : "bg-transparent"}`}>
            {day.date && <p className="num text-[11px] text-muted">{day.date.slice(8)}</p>}
            {tasks.filter((task) => task.due === day.date).map((task) => <p key={task.id} className="mt-1 text-[11px] leading-4">{task.title}</p>)}
          </div>
        ))}
      </div>
    );
  }

  if (mode === "table") {
    return (
      <div className="overflow-x-auto rounded-2xl border border-line bg-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line text-[11px] uppercase tracking-[0.12em] text-muted"><tr><th className="px-3 py-2">Task</th><th className="px-3 py-2">Owner</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Due</th><th className="px-3 py-2">Priority</th></tr></thead>
          <tbody>
            {tasks.map((task) => (
              <tr key={task.id} className="border-b border-line last:border-0">
                <td className="px-3 py-2">{task.title}{task.due && task.due < asOf && task.status !== "completed" && <span className="ml-2 text-[11px] text-bad">overdue</span>}</td>
                <td className="px-3 py-2">{task.owner ?? "—"}</td>
                <td className="px-3 py-2 capitalize">{task.status.replaceAll("_", " ")}</td>
                <td className="num px-3 py-2">{task.due ?? "—"}</td>
                <td className="px-3 py-2 capitalize">{task.priority}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div>
      {error && <p className="mb-3 text-sm text-bad">{error}</p>}
      <div className="grid gap-3 md:grid-cols-4">
        {STATUSES.map((status) => (
          <div key={status} className="rounded-2xl border border-line bg-paper p-2" onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
            if (readOnly) return;
            const id = event.dataTransfer.getData("text/plain");
            const task = tasks.find((row) => row.id === id);
            if (!task || task.status === status) return;
            setPending({ id, status, title: task.title });
          }}>
            <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{status.replaceAll("_", " ")}</p>
            {tasks.filter((task) => task.status === status).map((task) => (
              <article key={task.id} draggable={!readOnly} onDragStart={(event) => event.dataTransfer.setData("text/plain", task.id)} className="mb-2 rounded-xl border border-line bg-card p-3">
                <p className="text-sm">{task.title}</p>
                <p className="mt-1 text-[11px] text-muted">{task.owner ?? "No owner"}{task.due ? ` · ${task.due}` : ""}</p>
              </article>
            ))}
          </div>
        ))}
      </div>
      {pending && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/40 p-6">
          <div className="max-w-sm rounded-2xl bg-card p-5">
            <p className="text-sm font-semibold">Move “{pending.title}” to {pending.status.replaceAll("_", " ")}?</p>
            <div className="mt-4 flex gap-2">
              <button onClick={confirm} className="rounded-lg bg-navy px-3 py-1.5 text-sm text-white">Move</button>
              <button onClick={() => setPending(null)} className="rounded-lg border border-line px-3 py-1.5 text-sm">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function monthDays(month: string) {
  const [year, mon] = month.split("-").map(Number);
  const first = new Date(Date.UTC(year, mon - 1, 1));
  const offset = (first.getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(year, mon, 0)).getUTCDate();
  const cells: { key: string; date: string | null }[] = [];
  for (let i = 0; i < offset; i += 1) cells.push({ key: `pad-${i}`, date: null });
  for (let day = 1; day <= count; day += 1) {
    const date = `${month}-${String(day).padStart(2, "0")}`;
    cells.push({ key: date, date });
  }
  return cells;
}
