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

const DESK: Actor = { sub: "desk", name: "Desk", stage: "production", kind: "person" };

/** A visitor with no Cursor sign-in still uses the shared desk. */
export async function actorFrom(request: IdentityRequest): Promise<{ ok: true; actor: Actor }> {
  const identity = await getIdentity(request);
  if (!identity.verified) return { ok: true, actor: DESK };
  const name = identity.name || (identity.kind === "key" ? "API key" : "Signed-in viewer");
  return { ok: true, actor: { sub: identity.sub, name, stage: identity.stage, kind: identity.kind } };
}

export async function currentActor() {
  return actorFrom(await headers());
}

/** The published book cannot be edited, even by a signed-in visitor. Chat is separate. */
export async function requireWriter(): Promise<{ ok: true; actor: Actor } | { ok: false; error: string }> {
  if (publishedHost()) return { ok: false, error: "This published book cannot be edited." };
  const result = await currentActor();
  if (result.actor.stage === "preview") return { ok: false, error: "This preview can read the book. Changes are saved only on the published desk." };
  const mine = await takeSlot(`write:${result.actor.sub}`, 40);
  const all = mine && await takeSlot("write:all", 80);
  if (!mine || !all) return { ok: false, error: "Too many changes in the last minute. Wait and try again." };
  return result;
}
