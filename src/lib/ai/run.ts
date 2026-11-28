import { sql } from "../db";
import type { Filters, World } from "../domain/types";
import { viewerPrefs } from "../prefs";
import { answerQuestion, type Memory } from "./analyst";
import { geminiTurn } from "./gemini";
import { isChatModel, modelLabel } from "./models";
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

const chats = new Map<string, number[]>();
let chatGlobal: number[] = [];

export function allowChat(owner: string): boolean {
  const now = Date.now();
  const mine = (chats.get(owner) ?? []).filter((at) => now - at <= 60_000);
  chatGlobal = chatGlobal.filter((at) => now - at <= 60_000);
  if (mine.length >= 8 || chatGlobal.length >= 30) {
    chats.set(owner, mine);
    return false;
  }
  mine.push(now);
  chatGlobal.push(now);
  chats.set(owner, mine);
  return true;
}

export async function* streamTurn(input: { owner: string; conversationId?: string; message: string; world: World; filters: Filters; model?: string }): AsyncGenerator<TurnEvent> {
  const message = input.message.trim();
  if (!message) {
    yield { type: "error", text: "Write a question first." };
    return;
  }
  if (message.length > 2000) {
    yield { type: "error", text: "Keep the question under 2,000 characters." };
    return;
  }
  const conversationId = await ensureConversation(input.owner, input.conversationId, message);
  const prior = await sql<{ role: string; content: string }>(
    `select role, content from ai_messages where conversation_id = $1 order by id`,
    [conversationId],
  );
  const memoryRow = await sql<{ memory: Memory }>(`select memory from ai_conversations where conversation_id = $1`, [conversationId]);
  const memory = (typeof memoryRow[0]?.memory === "string" ? JSON.parse(memoryRow[0].memory) : memoryRow[0]?.memory) ?? {};
  const prefs = await viewerPrefs(input.owner);
  const requested = input.model && isChatModel(input.model) ? input.model : "";
  let chosen = requested || prefs.model;
  let markdown = "";
  let proposals: ProposalDraft[] = [];
  let engine: "gemini" | "deterministic" = "deterministic";
  let note = "";
  let model = chosen;

  if (chosen !== "deterministic" && !prefs.geminiConsent) {
    note = "A live model sends this question, the chat and the book to Google. That is off until you allow it in the chat. This answer was computed in the workspace. It is not a live model response.";
    chosen = "deterministic";
    model = "deterministic";
  } else if (chosen !== "deterministic") {
    try {
      const live = await geminiTurn({ model: chosen, question: message, history: prior, world: input.world, filters: input.filters });
      markdown = live.text;
      proposals = live.proposals;
      engine = "gemini";
      model = chosen;
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Gemini did not answer.";
      note = `${reason} This answer was computed in the workspace instead. It is not a live model response. Choose another model and ask again.`;
      yield { type: "status", text: "The model did not answer. Computing from the books." };
    }
  } else {
    note = "The workspace model is set to the deterministic analyst. No live model was called.";
  }

  yield { type: "status", text: chosen === "deterministic" ? "Computing from the books." : `Asking ${modelLabel(chosen)}.` };

  if (engine === "deterministic") {
    const local = answerQuestion(message, input.world, input.filters, memory);
    markdown = local.markdown;
    proposals = local.proposals;
    await sql(`update ai_conversations set memory = $2::jsonb, model = $3, updated_at = now() where conversation_id = $1`, [conversationId, JSON.stringify(local.memory), model]);
  } else {
    await sql(`update ai_conversations set model = $2, updated_at = now() where conversation_id = $1`, [conversationId, model]);
  }

  await sql(`insert into ai_messages (conversation_id, role, content, meta) values ($1,'user',$2,$3::jsonb)`, [conversationId, message, JSON.stringify({ asOf: input.filters.asOf })]);
  const stored: StoredProposal[] = [];
  for (const draft of proposals) {
    const id = nid("PR");
    await sql(
      `insert into ai_action_proposals (proposal_id, conversation_id, kind, title, rationale, payload, preview) values ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb)`,
      [id, conversationId, draft.kind, draft.title, draft.rationale, JSON.stringify(draft.payload), JSON.stringify(draft.preview)],
    );
    stored.push({ id, title: draft.title, rationale: draft.rationale, preview: draft.preview });
  }

  await sql(
    `insert into ai_messages (conversation_id, role, content, meta) values ($1,'assistant',$2,$3::jsonb)`,
    [conversationId, markdown, JSON.stringify({ engine, model, note: note || null, proposalIds: stored.map((row) => row.id) })],
  );

  yield { type: "text", text: markdown };
  yield { type: "done", conversationId, proposals: stored, engine, model, note: note || undefined };
}

async function ensureConversation(owner: string, id: string | undefined, message: string): Promise<string> {
  if (id) {
    const existing = await sql<{ owner_sub: string }>(`select owner_sub from ai_conversations where conversation_id = $1`, [id]);
    if (existing.length && existing[0].owner_sub === owner) return id;
    if (existing.length) throw new Error("That chat is not yours.");
  }
  const created = nid("CV");
  await sql(`insert into ai_conversations (conversation_id, title, owner_sub) values ($1,$2,$3)`, [created, message.slice(0, 80), owner]);
  return created;
}

export async function listConversations(owner: string) {
  const rows = await sql<{ conversation_id: string; title: string; model: string | null; updated_at: string | Date }>(
    `select conversation_id, title, model, updated_at from ai_conversations where owner_sub = $1 order by updated_at desc limit 40`,
    [owner],
  );
  return rows.map((row) => ({
    id: row.conversation_id,
    title: row.title,
    model: row.model,
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at),
  }));
}

export async function readConversation(conversationId: string, owner: string) {
  const header = await sql<{ conversation_id: string; title: string }>(
    `select conversation_id, title from ai_conversations where conversation_id = $1 and owner_sub = $2`,
    [conversationId, owner],
  );
  if (!header.length) return null;
  const messages = await sql<{ id: number; role: string; content: string; meta: unknown; created_at: string | Date }>(
    `select id, role, content, meta, created_at from ai_messages where conversation_id = $1 order by id`,
    [conversationId],
  );
  const proposals = await sql<{ proposal_id: string; title: string; rationale: string; preview: unknown; status: string; created_at: string | Date }>(
    `select proposal_id, title, rationale, preview, status, created_at from ai_action_proposals where conversation_id = $1 order by created_at`,
    [conversationId],
  );
  const cards = proposals.map((row) => ({
    id: row.proposal_id,
    title: row.title,
    rationale: row.rationale,
    preview: asPreview(row.preview),
    status: row.status,
    at: stamp(row.created_at),
  }));
  const claimed = new Set<string>();
  const mapped = messages.map((row) => {
    const meta = asMeta(row.meta);
    const ids = meta.proposalIds ?? [];
    ids.forEach((id) => claimed.add(id));
    return {
      role: row.role === "assistant" ? "assistant" as const : "user" as const,
      content: row.content,
      engine: meta.engine,
      model: meta.model,
      note: meta.note || undefined,
      at: stamp(row.created_at),
      proposals: cards.filter((card) => ids.includes(card.id)).map(publicCard),
    };
  });
  const leftover = cards.filter((card) => !claimed.has(card.id));
  if (leftover.length) {
    const last = [...mapped].reverse().find((row) => row.role === "assistant");
    if (last) last.proposals = [...(last.proposals ?? []), ...leftover.map(publicCard)];
  }
  return { id: header[0].conversation_id, title: header[0].title, messages: mapped };
}

function publicCard(card: { id: string; title: string; rationale: string; preview: { label: string; value: string }[]; status: string }) {
  return { id: card.id, title: card.title, rationale: card.rationale, preview: card.preview, status: card.status };
}

function stamp(value: string | Date): number {
  const ms = value instanceof Date ? value.getTime() : Date.parse(String(value));
  return Number.isNaN(ms) ? 0 : ms;
}

function asMeta(value: unknown): { engine?: string; model?: string; note?: string; proposalIds?: string[] } {
  const raw = typeof value === "string" ? safeParse(value) : value;
  if (!raw || typeof raw !== "object") return {};
  const row = raw as { engine?: unknown; model?: unknown; note?: unknown; proposalIds?: unknown };
  return {
    engine: typeof row.engine === "string" ? row.engine : undefined,
    model: typeof row.model === "string" ? row.model : undefined,
    note: typeof row.note === "string" ? row.note : undefined,
    proposalIds: Array.isArray(row.proposalIds) ? row.proposalIds.filter((id): id is string => typeof id === "string") : undefined,
  };
}

function asPreview(value: unknown): { label: string; value: string }[] {
  const raw = typeof value === "string" ? safeParse(value) : value;
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as { label?: unknown; value?: unknown };
    if (typeof row.label !== "string") return [];
    return [{ label: row.label, value: row.value == null ? "" : String(row.value) }];
  });
}

function safeParse(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

export async function listMessages(conversationId: string) {
  return sql<{ id: number; role: string; content: string; meta: { engine?: string; note?: string } | null }>(
    `select id, role, content, meta from ai_messages where conversation_id = $1 order by id`,
    [conversationId],
  );
}
