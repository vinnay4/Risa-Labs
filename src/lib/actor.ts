import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getIdentity, type IdentityRequest } from "../../cursor/identity";

export interface Actor {
  sub: string;
  name: string;
  stage: "production" | "preview";
  kind: "person" | "key";
}

const writes: Map<string, number[]> = new Map();

export async function actorFrom(request: IdentityRequest): Promise<{ ok: true; actor: Actor } | { ok: false; status: number; error: string }> {
  const identity = await getIdentity(request);
  if (!identity.verified) return { ok: false, status: 401, error: "Sign in with Cursor to use this desk." };
  const name = identity.name || (identity.kind === "key" ? "API key" : "Signed-in viewer");
  return { ok: true, actor: { sub: identity.sub, name, stage: identity.stage, kind: identity.kind } };
}

export async function currentActor() {
  return actorFrom(await headers());
}

/** A page may read the book only after Cursor has named the viewer. */
export async function requireDesk(): Promise<Actor> {
  const result = await currentActor();
  if (!result.ok) redirect("/sign-in");
  return result.actor;
}

function allowUserWrite(sub: string): boolean {
  const now = Date.now();
  const recent = (writes.get(sub) ?? []).filter((at) => now - at <= 60_000);
  if (recent.length >= 20) {
    writes.set(sub, recent);
    return false;
  }
  recent.push(now);
  writes.set(sub, recent);
  return true;
}

/** A signed-in viewer may change the published book. A preview may only read it. */
export async function requireWriter(): Promise<{ ok: true; actor: Actor } | { ok: false; error: string }> {
  const result = await currentActor();
  if (!result.ok) return { ok: false, error: result.error };
  if (result.actor.stage === "preview") return { ok: false, error: "This preview can read the book. Changes are saved only on the published desk." };
  if (!allowUserWrite(result.actor.sub)) return { ok: false, error: "Too many changes in the last minute. Wait and try again." };
  return result;
}
