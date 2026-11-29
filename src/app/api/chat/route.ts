import { actorFrom } from "@/lib/actor";
import { answerQuestion } from "@/lib/ai/analyst";
import { allowChat, streamTurn } from "@/lib/ai/run";
import { getWorld } from "@/lib/books";
import { filtersFrom } from "@/lib/filters";
import { publishedHost } from "@/lib/host";

export const dynamic = "force-dynamic";

const PRIVATE = { "cache-control": "private, no-store" };
const asks: number[] = [];

function safe(error: unknown): string {
  const message = error instanceof Error ? error.message : "The analyst failed.";
  return message.replace(/postgres(?:ql)?:\/\/\S+/gi, "[database]").slice(0, 300);
}

function allowPublicAsk(): boolean {
  const now = Date.now();
  while (asks.length && now - asks[0] > 60_000) asks.shift();
  if (asks.length >= 30) return false;
  asks.push(now);
  return true;
}

function stream(events: unknown[]) {
  const encoder = new TextEncoder();
  return new Response(new ReadableStream({
    start(controller) {
      for (const event of events) controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      controller.close();
    },
  }), { headers: { "content-type": "text/event-stream", "cache-control": "private, no-store", connection: "keep-alive" } });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { message?: string; conversationId?: string; filters?: Record<string, string>; model?: string } | null;
  const message = body?.message?.trim() ?? "";
  if (!message) return Response.json({ error: "Write a question first." }, { status: 400, headers: PRIVATE });
  if (message.length > 2000) return Response.json({ error: "Keep the question under 2,000 characters." }, { status: 400, headers: PRIVATE });

  if (publishedHost()) {
    if (!allowPublicAsk()) return Response.json({ error: "Too many questions in the last minute. Wait and try again." }, { status: 429, headers: PRIVATE });
    const world = await getWorld();
    const filters = filtersFrom(body?.filters ?? {}, world.event.historyEnd, world.event.historyStart);
    const local = answerQuestion(message, world, filters, {});
    return stream([
      { type: "status", text: "Computing from the books." },
      { type: "text", text: local.markdown },
      { type: "done", proposals: [], engine: "deterministic", model: "deterministic", note: "This published desk answers from the books. It does not call a live model or save the question." },
    ]);
  }

  const who = await actorFrom(request);
  if (!who.ok) return Response.json({ error: who.error }, { status: who.status, headers: PRIVATE });
  if (who.actor.stage === "preview") {
    return Response.json({ error: "This preview can read the book. Questions are saved only on the published desk." }, { status: 403, headers: PRIVATE });
  }
  if (!(await allowChat(who.actor.sub))) {
    return Response.json({ error: "Too many questions in the last minute. Wait and try again." }, { status: 429, headers: PRIVATE });
  }
  const world = await getWorld();
  const filters = filtersFrom(body?.filters ?? {}, world.event.historyEnd, world.event.historyStart);
  const encoder = new TextEncoder();
  const live = new ReadableStream({
    async start(controller) {
      const send = (event: unknown) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      try {
        for await (const event of streamTurn({ owner: who.actor.sub, conversationId: body?.conversationId, message, world, filters, model: body?.model })) send(event);
      } catch (error) {
        send({ type: "error", text: safe(error) });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(live, {
    headers: { "content-type": "text/event-stream", "cache-control": "private, no-store", connection: "keep-alive" },
  });
}
