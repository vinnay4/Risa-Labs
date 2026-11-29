import { visitor } from "@/lib/actor";
import { answerQuestion } from "@/lib/ai/analyst";
import { allowChat, streamTurn } from "@/lib/ai/run";
import { getWorld } from "@/lib/books";
import { filtersFrom } from "@/lib/filters";

export const dynamic = "force-dynamic";

const PRIVATE = { "cache-control": "private, no-store" };

function safe(error: unknown): string {
  const message = error instanceof Error ? error.message : "The analyst failed.";
  return message.replace(/postgres(?:ql)?:\/\/\S+/gi, "[database]").slice(0, 300);
}

function sse(events: unknown[]) {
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

  const who = await visitor(request);
  const world = await getWorld();
  const filters = filtersFrom(body?.filters ?? {}, world.event.historyEnd, world.event.historyStart);

  if (!who) {
    const local = answerQuestion(message, world, filters, {});
    return sse([
      { type: "status", text: "Computing from the books." },
      { type: "text", text: local.markdown },
      { type: "done", proposals: [], engine: "deterministic", model: "deterministic", note: "This shared copy answers from the books. It does not call a live model or save the question." },
    ]);
  }

  if (!(await allowChat(who.sub))) {
    return Response.json({ error: "Too many questions in the last minute. Wait and try again." }, { status: 429, headers: PRIVATE });
  }
  const encoder = new TextEncoder();
  const live = new ReadableStream({
    async start(controller) {
      const send = (event: unknown) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      try {
        for await (const event of streamTurn({ owner: who.sub, conversationId: body?.conversationId, message, world, filters, model: body?.model })) send(event);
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
