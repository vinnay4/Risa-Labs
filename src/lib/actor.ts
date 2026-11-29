import { headers } from "next/headers";
import { getIdentity, type IdentityRequest } from "../../cursor/identity";
import { publishedHost } from "./host";
import { takeSlot } from "./limits";

export interface Actor {
  sub: string;
  name: string;
  stage: "production" | "preview";
  kind: "person" | "key";
}

export async function actorFrom(request: IdentityRequest): Promise<{ ok: true; actor: Actor } | { ok: false; status: number; error: string }> {
  const identity = await getIdentity(request);
  if (!identity.verified) return { ok: false, status: 401, error: "Sign in with Cursor to change the book or use a live model." };
  const name = identity.name || (identity.kind === "key" ? "API key" : "Signed-in viewer");
  return { ok: true, actor: { sub: identity.sub, name, stage: identity.stage, kind: identity.kind } };
}

export async function currentActor() {
  return actorFrom(await headers());
}

/** Locally, a signed-in viewer may change the book. The published desk is read-only for every visitor. */
export async function requireWriter(): Promise<{ ok: true; actor: Actor } | { ok: false; error: string }> {
  if (publishedHost()) return { ok: false, error: "This published desk is read-only." };
  const result = await currentActor();
  if (!result.ok) return { ok: false, error: result.error };
  if (result.actor.stage === "preview") return { ok: false, error: "This preview can read the book. Changes are saved only on the published desk." };
  const mine = await takeSlot(`write:${result.actor.sub}`, 20);
  const all = mine && await takeSlot("write:all", 40);
  if (!mine || !all) return { ok: false, error: "Too many changes in the last minute. Wait and try again." };
  return result;
}
