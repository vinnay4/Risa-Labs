import { getWorld, invalidateWorld } from "../src/lib/books";
import { sourceTrust } from "../src/lib/domain/trust";
import { EMPTY_FILTERS } from "../src/lib/domain/types";
import { assemble } from "../src/lib/domain/view";
import { createTasks, decideProposal, guardDate, resetWorkspace, setStage, updateTask } from "../src/lib/write";
import { sql } from "../src/lib/db";

async function main() {
  const before = sourceTrust(await getWorld());
  if (!before.pass) throw new Error(`trust failed before writes: ${before.checks.filter((c) => !c.ok).map((c) => c.label).join(", ")}`);
  const blocked = await guardDate("2025-03-15");
  if (!blocked || blocked.ok) throw new Error("historical snapshot was writable");
  const created = await createTasks([{ title: "Smoke task", ownerId: "T01", opportunityId: "O028", priority: "high", due: "2025-04-23" }]);
  if (!created.ok || !created.ids?.[0]) throw new Error(created.error || "task was not created");
  const moved = await updateTask({ taskId: created.ids[0], status: "in_progress" });
  if (!moved.ok) throw new Error(moved.error || "task did not move");
  const staged = await setStage({ opportunityId: "O053", stage: "proposal_sent", asOf: "2025-04-20" });
  if (!staged.ok) throw new Error(staged.error || "stage did not change");
  invalidateWorld();
  const after = assemble(await getWorld(), EMPTY_FILTERS("2025-04-20"), { lite: true });
  const deal = after.opportunities.find((row) => row.id === "O053");
  if (deal?.stage !== "proposal_sent") throw new Error(`O053 stage is ${deal?.stage}`);
  if (after.totals.weightedOpenCash === 610_500) throw new Error("weighted cash did not move after the stage change");
  const proposalId = "PR-SMOKE";
  await sql(`insert into ai_conversations (conversation_id, title, owner_sub) values ('CV-SMOKE', 'Smoke', 'smoke')`);
  await sql(
    `insert into ai_action_proposals (proposal_id, conversation_id, kind, title, payload) values ($1,'CV-SMOKE','create_tasks','Smoke proposal',$2::jsonb)`,
    [proposalId, JSON.stringify({ kind: "create_tasks", tasks: [{ title: "Approved smoke task", ownerId: "T02" }] })],
  );
  const stranger = await decideProposal(proposalId, "approve", "someone-else");
  if (stranger.ok) throw new Error("another viewer applied the proposal");
  const approved = await decideProposal(proposalId, "approve", "smoke");
  if (!approved.ok) throw new Error(approved.error || "proposal was not applied");
  const again = await decideProposal(proposalId, "approve", "smoke");
  if (again.ok) throw new Error("a decided proposal was applied twice");
  const reset = await resetWorkspace();
  if (!reset.ok) throw new Error(reset.error || "reset failed");
  invalidateWorld();
  const restored = sourceTrust(await getWorld());
  if (!restored.pass) throw new Error("trust failed after reset");
  const tasks = await sql(`select task_id from tasks where title like 'Smoke%' or title like 'Approved smoke%'`);
  if (tasks.length) throw new Error("reset left smoke tasks behind");
  console.log("write smoke ok", { weightedAfterEdit: after.totals.weightedOpenCash });
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
