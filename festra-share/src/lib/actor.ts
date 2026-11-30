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

function named(identity: { name: string; kind: "person" | "key"; sub: string; stage: "production" | "preview" }): Actor {
  const name = identity.name || (identity.kind === "key" ? "API key" : "Signed-in viewer");
  return { sub: identity.sub, name, stage: identity.stage, kind: identity.kind };
}

/** A verified viewer, or null when the request has no Cursor sign-in. */
export async function visitor(request: IdentityRequest): Promise<Actor | null> {
  const identity = await getIdentity(request);
  if (!identity.verified) return null;
  return named(identity);
}

/** Pages can render for a visitor who is not signed in. Chat does not use this fallback. */
export async function actorFrom(request: IdentityRequest): Promise<{ ok: true; actor: Actor }> {
  return { ok: true, actor: (await visitor(request)) ?? DESK };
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
