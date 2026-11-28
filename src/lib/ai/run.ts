import { getSetting } from "../books";
import { sql } from "../db";
import type { Filters, World } from "../domain/types";
import { answerQuestion, type Memory } from "./analyst";
import { isGeminiModel, geminiTurn } from "./gemini";
import { nid } from "../write";
import type { ProposalDraft } from "./tools";

export interface StoredProposal {
  id: string;
  title: string;
  rationale: string;
  preview: { label: string; value: string }[];
}

export interface TurnEvent {
  type: "status" | "text" | "done" | "error";
  text?: string;
  conversationId?: string;
  proposals?: StoredProposal[];
  engine?: "gemini" | "deterministic";
  model?: string;
  note?: string;
}

const recent: number[] = [];

export function withinRateLimit(): boolean {
  const now = Date.now();
  while (recent.length && now - recent[0] > 60_000) recent.shift();
  if (recent.length >= 24) return false;
  recent.push(now);
  return true;
}

export async function* streamTurn(input: { conversationId?: string; message: string; world: World; filters: Filters }): AsyncGenerator<TurnEvent> {
  const message = input.message.trim();
  if (!message) {
    yield { type: "error", text: "Write a question first." };
    return;
  }
  if (message.length > 2000) {
    yield { type: "error", text: "Keep the question under 2,000 characters." };
    return;
  }
  const conversationId = await ensureConversation(input.conversationId, message);
  const prior = await sql<{ role: string; content: string }>(
    `select role, content from ai_messages where conversation_id = $1 order by id`,
    [conversationId],
  );
  const memoryRow = await sql<{ memory: Memory }>(`select memory from ai_conversations where conversation_id = $1`, [conversationId]);
  const memory = (typeof memoryRow[0]?.memory === "string" ? JSON.parse(memoryRow[0].memory) : memoryRow[0]?.memory) ?? {};
  const chosen = await chosenModel();

  yield { type: "status", text: chosen === "deterministic" ? "Computing from the books." : `Asking ${chosen} to read the books.` };

  let markdown = "";
  let proposals: ProposalDraft[] = [];
  let engine: "gemini" | "deterministic" = "deterministic";
  let note = "";
  let model = chosen;

  if (chosen !== "deterministic") {
    try {
      const live = await geminiTurn({ model: chosen, question: message, history: prior, world: input.world, filters: input.filters });
      markdown = live.text;
      proposals = live.proposals;
      engine = "gemini";
      model = chosen;
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Gemini did not answer.";
      note = `${reason} This answer was computed in the workspace instead. It is not a live model response.`;
      yield { type: "status", text: "The model did not answer. Computing from the books." };
    }
  } else {
    note = "The workspace model is set to the deterministic analyst. No live model was called.";
  }

  if (engine === "deterministic") {
    const local = answerQuestion(message, input.world, input.filters, memory);
    markdown = local.markdown;
    proposals = local.proposals;
    await sql(`update ai_conversations set memory = $2::jsonb, model = $3, updated_at = now() where conversation_id = $1`, [conversationId, JSON.stringify(local.memory), model]);
  } else {
    await sql(`update ai_conversations set model = $2, updated_at = now() where conversation_id = $1`, [conversationId, model]);
  }

  await sql(`insert into ai_messages (conversation_id, role, content, meta) values ($1,'user',$2,$3::jsonb)`, [conversationId, message, JSON.stringify({ asOf: input.filters.asOf })]);
  await sql(
    `insert into ai_messages (conversation_id, role, content, meta) values ($1,'assistant',$2,$3::jsonb)`,
    [conversationId, markdown, JSON.stringify({ engine, model, note: note || null })],
  );

  const stored: StoredProposal[] = [];
  for (const draft of proposals) {
    const id = nid("PR");
    await sql(
      `insert into ai_action_proposals (proposal_id, conversation_id, kind, title, rationale, payload, preview) values ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb)`,
      [id, conversationId, draft.kind, draft.title, draft.rationale, JSON.stringify(draft.payload), JSON.stringify(draft.preview)],
    );
    stored.push({ id, title: draft.title, rationale: draft.rationale, preview: draft.preview });
  }

  yield { type: "text", text: markdown };
  yield { type: "done", conversationId, proposals: stored, engine, model, note: note || undefined };
}

async function ensureConversation(id: string | undefined, message: string): Promise<string> {
  if (id) {
    const existing = await sql(`select conversation_id from ai_conversations where conversation_id = $1`, [id]);
    if (existing.length) return id;
  }
  const created = nid("CV");
  await sql(`insert into ai_conversations (conversation_id, title) values ($1,$2)`, [created, message.slice(0, 80)]);
  return created;
}

async function chosenModel(): Promise<string> {
  const stored = await getSetting<string>("model");
  if (typeof stored === "string" && (stored === "deterministic" || isGeminiModel(stored))) return stored;
  return process.env.GEMINI_API_KEY?.trim() ? "gemini-3.8-flash" : "deterministic";
}

export async function listMessages(conversationId: string) {
  return sql<{ id: number; role: string; content: string; meta: { engine?: string; note?: string } | null }>(
    `select id, role, content, meta from ai_messages where conversation_id = $1 order by id`,
    [conversationId],
  );
}
