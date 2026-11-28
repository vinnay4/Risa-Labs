import { DEFAULT_MODEL, isChatModel } from "@/lib/ai/models";
import { listConversations } from "@/lib/ai/run";
import { getSetting } from "@/lib/books";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const stored = await getSetting<string>("model");
    const model = typeof stored === "string" && isChatModel(stored) ? stored : DEFAULT_MODEL;
    const conversations = await listConversations();
    return Response.json({ model, conversations });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not list chats.";
    return Response.json({ error: message }, { status: 500 });
  }
}
