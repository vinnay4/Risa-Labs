import { answerQuestion } from "@/lib/ai/analyst";
import { getWorld } from "@/lib/books";
import { filtersFrom } from "@/lib/filters";

export const dynamic = "force-dynamic";

const PRIVATE = { "cache-control": "private, no-store" };
const hits: number[] = [];

function allowPublicQuestion(): boolean {
  const now = Date.now();
  while (hits.length > 0 && hits[0] < now - 60_000) hits.shift();
  if (hits.length >= 40) return false;
  hits.push(now);
  return true;
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { message?: string; filters?: Record<string, string> } | null;
  const message = body?.message?.trim() ?? "";
  if (!message) return Response.json({ error: "Write a question first." }, { status: 400, headers: PRIVATE });
  if (message.length > 2000) return Response.json({ error: "Keep the question under 2,000 characters." }, { status: 400, headers: PRIVATE });
  if (!allowPublicQuestion()) return Response.json({ error: "Too many questions in the last minute. Wait and try again." }, { status: 429, headers: PRIVATE });

  const world = await getWorld();
  const filters = filtersFrom(body?.filters ?? {}, world.event.historyEnd, world.event.historyStart);
  const local = answerQuestion(message, world, filters, {});
  const encoder = new TextEncoder();
  const events = [
    { type: "status", text: "Computing from the books." },
    { type: "text", text: local.markdown },
    { type: "done", proposals: [], engine: "deterministic", model: "deterministic", note: "This shared copy answers from the books. It does not call a live model or save the question." },
  ];
  return new Response(new ReadableStream({
    start(controller) {
      for (const event of events) controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      controller.close();
    },
  }), { headers: { "content-type": "text/event-stream", "cache-control": "private, no-store", connection: "keep-alive" } });
}
