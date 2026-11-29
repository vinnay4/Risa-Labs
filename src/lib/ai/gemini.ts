import type { Filters, World } from "../domain/types";
import { takeSlot } from "../limits";
import { GEMINI_MODELS, modelLabel, type GeminiModelId } from "./models";
import { executeTool, TOOL_SPECS, type ProposalDraft, type ToolCtx } from "./tools";

export type GeminiModel = GeminiModelId;

export function isGeminiModel(value: string): value is GeminiModel {
  return (GEMINI_MODELS as readonly string[]).includes(value);
}

type Part = Record<string, unknown>;
type Content = { role: "user" | "model"; parts: Part[] };

const SYSTEM = `You are FESTRA Intelligence, the analyst inside a sponsorship operating system for a fictional college festival desk. The market context of the assignment is Bengaluru. The operating book is the supplied CampusFest 2025 pack.

Rules you cannot break:
- Call a tool before you state any number, count, rupee amount, rate, date or name of a deal. If you did not get it from a tool in this turn, do not say it.
- The source workbook has no bank receipts. Invoices and payments are SIMULATED or typed in by a user. Never call them historical receipts.
- A positive reply is not a qualification. An interaction count is not a brand count. A campaign on an opportunity is an association, not a cause. An activation link does not prove an attendance change.
- Lost and withdrawn deals are outside the open pipeline. Confirmed value is zero unless the latest stage is partner confirmed. In-kind is not cash.
- The ₹25 lakh and ₹30 lakh figures are planning assumptions, not source targets. Source targets are qualified brands and confirmed partnerships, and they change by version.
- Attainment is cash collected divided by the planning target. The book projection is a different number: collected, plus outstanding times the recovery assumption, plus uninvoiced contracted cash times the collection assumption, plus weighted open cash times the collection assumption. Do not say the desk has hit a target unless collected cash is at or above it. New outreach after 12 April 2025 is not cash before the gate.
- Proposal tools do not change the books. Tell the user the card is waiting for approval.
- If a question names a count ("the eight negotiating deals") and the books have a different count, say the actual count.
- If the books cannot answer, say that. Do not estimate a missing series.
- Use this structure: direct answer, evidence, calculation, what it means, next action, confidence, sources.
- Distinguish SOURCE, SIMULATED, USER and ASSUMPTION in the sources line.`;

export interface GeminiTurn {
  text: string;
  proposals: ProposalDraft[];
  tools: string[];
}

export async function geminiTurn(input: {
  model: string;
  question: string;
  history: { role: string; content: string }[];
  world: World;
  filters: Filters;
}): Promise<GeminiTurn> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) throw new Error("No Gemini API key is configured on this server.");
  if (!isGeminiModel(input.model)) throw new Error("That model is not one of the four configured models.");
  if (!(await takeSlot("gemini:all", 40))) throw new Error("Too many live model calls in the last minute. Wait and try again.");

  const ctx: ToolCtx = { world: input.world, filters: input.filters, proposals: [] };
  const tools: string[] = [];
  const contents: Content[] = [];
  for (const message of input.history.slice(-10)) {
    if (!message.content.trim()) continue;
    contents.push({ role: message.role === "assistant" ? "model" : "user", parts: [{ text: message.content }] });
  }
  contents.push({
    role: "user",
    parts: [{ text: `The user is looking at ${input.filters.asOf}. Filters: campaign ${input.filters.campaignId || "all"}, industry ${input.filters.industry || "all"}, owner ${input.filters.ownerId || "all"}, stage ${input.filters.stage || "all"}.\n\n${input.question}` }],
  });

  let text = "";
  for (let round = 0; round < 5; round += 1) {
    const response = await generate(input.model, key, contents);
    const parts = response.parts;
    contents.push({ role: "model", parts });
    const calls = parts.flatMap((part) => {
      const call = part.functionCall as { name?: string; args?: unknown } | undefined;
      return call?.name ? [call] : [];
    });
    text = parts.filter((part) => typeof part.text === "string" && part.thought !== true).map((part) => String(part.text)).join("").trim();
    if (!calls.length) break;
    const responses: Part[] = [];
    for (const call of calls) {
      const args = typeof call.args === "string" ? safeJson(call.args) : (call.args as Record<string, unknown> | undefined) ?? {};
      tools.push(call.name!);
      const result = executeTool(call.name!, args, ctx);
      responses.push({ functionResponse: { name: call.name, response: { result } } });
    }
    contents.push({ role: "user", parts: responses });
  }

  if (!text) throw new Error("The model returned no answer.");
  return { text, proposals: ctx.proposals, tools };
}

async function generate(model: string, key: string, contents: Content[]): Promise<{ parts: Part[] }> {
  let response: Response;
  try {
    response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents,
        tools: [{ functionDeclarations: TOOL_SPECS.map((tool) => ({ name: tool.name, description: tool.description, parameters: tool.parameters })) }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 2048 },
      }),
      signal: AbortSignal.timeout(25_000),
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    if (name === "TimeoutError" || name === "AbortError") throw new Error(`${modelLabel(model)} timed out after 25 seconds.`);
    throw new Error(scrub(key, error instanceof Error ? error.message : "The connection to Gemini failed."));
  }
  const body = await response.text();
  if (!response.ok) throw new Error(scrub(key, describeFailure(model, response.status, body)));
  const parsed = JSON.parse(body) as { candidates?: { content?: { parts?: Part[] } }[]; error?: { message?: string } };
  const parts = parsed.candidates?.[0]?.content?.parts;
  if (!parts?.length) throw new Error(scrub(key, parsed.error?.message || describeFailure(model, response.status, body) || "Gemini returned an empty candidate."));
  return { parts };
}

const probes: number[] = [];

function allowProbe(): boolean {
  const now = Date.now();
  while (probes.length && now - probes[0] > 60_000) probes.shift();
  if (probes.length >= 6) return false;
  probes.push(now);
  return true;
}

export async function probeGemini(model: string): Promise<{ ok: boolean; detail: string }> {
  if (!isGeminiModel(model)) return { ok: false, detail: "That model is not one of the four configured models." };
  if (!allowProbe()) return { ok: false, detail: "Too many model checks in the last minute. Wait and try again." };
  if (!(await takeSlot("probe:all", 6))) return { ok: false, detail: "Too many model checks in the last minute. Wait and try again." };
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return { ok: false, detail: "No Gemini API key is configured on this server." };
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Reply with the single word ready." }] }], generationConfig: { maxOutputTokens: 16, temperature: 0 } }),
      signal: AbortSignal.timeout(12_000),
    });
    const body = await response.text();
    if (!response.ok) return { ok: false, detail: scrub(key, describeFailure(model, response.status, body)) };
    return { ok: true, detail: `${model} answered. The key stayed on the server.` };
  } catch (error) {
    return { ok: false, detail: scrub(key, error instanceof Error ? error.message : "The connection failed.") };
  }
}

function safeJson(value: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(value) as unknown;
    return parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

function describeFailure(model: string, status: number, body: string): string {
  let message = "";
  let statusName = "";
  try {
    const parsed = JSON.parse(body) as { error?: { message?: string; status?: string; code?: number } };
    message = parsed.error?.message?.replace(/\s+/g, " ").trim() ?? "";
    statusName = parsed.error?.status ? String(parsed.error.status) : "";
  } catch {
    message = "";
  }
  const raw = clip(body);
  const name = modelLabel(model);
  const code = statusName ? `HTTP ${status}, ${statusName}` : `HTTP ${status}`;
  if (status === 429) return `${name} rate-limited the request (${code}). ${message || raw}`.trim();
  if (status === 503) return `${name} is unavailable (${code}). ${message || raw || "The model did not return a candidate."}`;
  const bits = [`${name} returned ${code}.`];
  if (message) bits.push(message);
  else if (raw) bits.push(raw);
  if (message && raw && !raw.toLowerCase().includes(message.slice(0, 24).toLowerCase())) bits.push(raw);
  return bits.join(" ");
}

function clip(value: string): string {
  return value.replace(/\s+/g, " ").slice(0, 280);
}

function scrub(key: string, value: string): string {
  return key ? value.split(key).join("[redacted]") : value;
}
