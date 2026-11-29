import { actorFrom } from "@/lib/actor";
import { readConversation } from "@/lib/ai/run";

export const dynamic = "force-dynamic";

const PRIVATE = { "cache-control": "private, no-store" };

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const who = await actorFrom(request);
  if (!who.ok) return Response.json({ error: who.error }, { status: who.status, headers: PRIVATE });
  const { id } = await context.params;
  try {
    const conversation = await readConversation(id, who.actor.sub);
    if (!conversation) return Response.json({ error: "That chat is not in the books." }, { status: 404, headers: PRIVATE });
    return Response.json(conversation, { headers: PRIVATE });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not open that chat.";
    return Response.json({ error: message.replace(/postgres(?:ql)?:\/\/\S+/gi, "[database]").slice(0, 300) }, { status: 500, headers: PRIVATE });
  }
}
