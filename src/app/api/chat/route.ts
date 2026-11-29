import { actorFrom } from "@/lib/actor";
import { allowChat, streamTurn } from "@/lib/ai/run";
import { getWorld } from "@/lib/books";
import { filtersFrom } from "@/lib/filters";

export const dynamic = "force-dynamic";

const PRIVATE = { "cache-control": "private, no-store" };

function safe(error: unknown): string {
  const message = error instanceof Error ? error.message : "The analyst failed.";
  return message.replace(/postgres(?:ql)?:\/\/\S+/gi, "[database]").slice(0, 300);
}

export async function POST(request: Request) {
  const who = await actorFrom(request);
  const body = (await request.json().catch(() => null)) as { message?: string; conversationId?: string; filters?: Record<string, string>; model?: string } | null;
  const message = body?.message?.trim() ?? "";
  if (!message) return Response.json({ error: "Write a question first." }, { status: 400, headers: PRIVATE });
  if (message.length > 2000) return Response.json({ error: "Keep the question under 2,000 characters." }, { status: 400, headers: PRIVATE });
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
