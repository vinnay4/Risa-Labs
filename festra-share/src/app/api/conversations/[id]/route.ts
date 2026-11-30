export const dynamic = "force-dynamic";

const PRIVATE = { "cache-control": "private, no-store" };

export async function GET() {
  return Response.json({ error: "That chat is not in the books." }, { status: 404, headers: PRIVATE });
}
