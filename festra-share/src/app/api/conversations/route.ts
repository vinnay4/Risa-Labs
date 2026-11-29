import { DEFAULT_MODEL } from "@/lib/ai/models";

export const dynamic = "force-dynamic";

const PRIVATE = { "cache-control": "private, no-store" };

export async function GET() {
  return Response.json({ model: DEFAULT_MODEL, conversations: [] }, { headers: PRIVATE });
}
