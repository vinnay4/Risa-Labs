import { actorFrom } from "@/lib/actor";
import { listConversations } from "@/lib/ai/run";
import { viewerModel } from "@/lib/prefs";

export const dynamic = "force-dynamic";

const PRIVATE = { "cache-control": "private, no-store" };

export async function GET(request: Request) {
  const who = await actorFrom(request);
  if (!who.ok) return Response.json({ error: who.error }, { status: who.status, headers: PRIVATE });
  try {
    const model = await viewerModel(who.actor.sub);
    const conversations = await listConversations(who.actor.sub);
    return Response.json({ model, conversations }, { headers: PRIVATE });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not list chats.";
    return Response.json({ error: message.replace(/postgres(?:ql)?:\/\/\S+/gi, "[database]").slice(0, 300) }, { status: 500, headers: PRIVATE });
  }
}
