import { visitor } from "@/lib/actor";
import { DEFAULT_MODEL } from "@/lib/ai/models";
import { listConversations } from "@/lib/ai/run";
import { viewerModel } from "@/lib/prefs";

export const dynamic = "force-dynamic";

const PRIVATE = { "cache-control": "private, no-store" };

export async function GET(request: Request) {
  const who = await visitor(request);
  if (!who) return Response.json({ model: DEFAULT_MODEL, conversations: [] }, { headers: PRIVATE });
  try {
    const model = await viewerModel(who.sub);
    const conversations = await listConversations(who.sub);
    return Response.json({ model, conversations }, { headers: PRIVATE });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not list chats.";
    return Response.json({ error: message.replace(/postgres(?:ql)?:\/\/\S+/gi, "[database]").slice(0, 300) }, { status: 500, headers: PRIVATE });
  }
}
