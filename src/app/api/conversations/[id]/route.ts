import { readConversation } from "@/lib/ai/run";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    const conversation = await readConversation(id);
    if (!conversation) return Response.json({ error: "That chat is not in the books." }, { status: 404 });
    return Response.json(conversation);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not open that chat.";
    return Response.json({ error: message }, { status: 500 });
  }
}
