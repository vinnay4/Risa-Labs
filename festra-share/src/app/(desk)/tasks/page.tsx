import Link from "next/link";
import { CommentBox, TaskForm, TaskStatus } from "@/components/editors";
import { TaskBoard } from "@/components/task-board";
import { PageIntro, Panel } from "@/components/ui";
import { filtersToQuery } from "@/lib/filters";
import { load } from "@/lib/load";

export const dynamic = "force-dynamic";

export default async function TasksPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const bag = await searchParams;
  const desk = await load(bag);
  const mode = bag.view === "table" ? "table" : bag.view === "calendar" ? "calendar" : "kanban";
  const query = filtersToQuery(desk.filters);
  const owners = desk.world.team;
  const name = (id: string | null) => owners.find((owner) => owner.id === id)?.name ?? null;
  const tasks = desk.world.tasks.filter((task) => !desk.filters.ownerId || task.ownerId === desk.filters.ownerId);
  return (
    <div>
      <PageIntro kicker="Work" title="The next action has an owner" lede="A task is not a stage change. Completing it does not collect cash. Overdue means the due date is before the snapshot and the task is still open." aside={<div className="flex gap-3 text-sm">{(["kanban", "table", "calendar"] as const).map((item) => <Link key={item} href={`/tasks${query}${query ? "&" : "?"}view=${item}`} className={mode === item ? "font-semibold capitalize" : "capitalize text-muted"}>{item}</Link>)}</div>} />
      <TaskBoard mode={mode} asOf={desk.filters.asOf} readOnly={desk.readOnly} tasks={tasks.map((task) => ({ id: task.id, title: task.title, owner: name(task.ownerId), status: task.status, due: task.due, priority: task.priority, opportunityId: task.opportunityId }))} />
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Panel className="p-5">
          <p className="mb-3 text-sm font-semibold">New task</p>
          <TaskForm asOf={desk.filters.asOf} readOnly={desk.readOnly} owners={owners.map((owner) => ({ id: owner.id, name: owner.name }))} />
        </Panel>
        <Panel className="max-h-[420px] overflow-y-auto p-5">
          <p className="mb-3 text-sm font-semibold">Status, comments, history</p>
          <ul className="space-y-4">
            {tasks.map((task) => {
              const comments = desk.world.comments.filter((comment) => comment.taskId === task.id);
              return (
                <li key={task.id} className="border-b border-line pb-3">
                  <p className="text-sm">{task.title}</p>
                  <p className="text-[12px] text-muted">{task.origin} · {task.sourceClass}</p>
                  <div className="mt-2"><TaskStatus id={task.id} status={task.status} asOf={desk.filters.asOf} readOnly={desk.readOnly} /></div>
                  <ul className="mt-2 text-[12px] text-muted">{comments.map((comment) => <li key={comment.id}>{comment.author}: {comment.body}</li>)}</ul>
                  <CommentBox taskId={task.id} asOf={desk.filters.asOf} readOnly={desk.readOnly} />
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
