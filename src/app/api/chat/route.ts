import { allowChat, streamTurn } from "@/lib/ai/run";
import { getWorld } from "@/lib/books";
import { filtersFrom } from "@/lib/filters";

export const dynamic = "force-dynamic";

function safe(error: unknown): string {
  const message = error instanceof Error ? error.message : "The analyst failed.";
  return message.replace(/postgres(?:ql)?:\/\/\S+/gi, "[database]").slice(0, 300);
}

export async function POST(request: Request) {
  if (!allowChat()) {
    return Response.json({ error: "Too many questions in the last minute. Wait and try again." }, { status: 429 });
  }
  const body = (await request.json().catch(() => null)) as { message?: string; conversationId?: string; filters?: Record<string, string>; model?: string } | null;
  if (!body?.message) return Response.json({ error: "Write a question first." }, { status: 400 });
  const world = await getWorld();
  const filters = filtersFrom(body.filters ?? {}, world.event.historyEnd, world.event.historyStart);
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: unknown) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      try {
        for await (const event of streamTurn({ conversationId: body.conversationId, message: body.message!, world, filters, model: body.model })) send(event);
      } catch (error) {
        send({ type: "error", text: safe(error) });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: { "content-type": "text/event-stream", "cache-control": "no-cache", connection: "keep-alive" },
  });
}
