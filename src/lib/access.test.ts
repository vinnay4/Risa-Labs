import { afterEach, describe, expect, it } from "vitest";
import { getIdentity } from "../../cursor/identity";
import { allowChat } from "./ai/run";

const saved = { app: process.env.CURSOR_APP_ID, vercel: process.env.VERCEL };

afterEach(() => {
  if (saved.app === undefined) delete process.env.CURSOR_APP_ID;
  else process.env.CURSOR_APP_ID = saved.app;
  if (saved.vercel === undefined) delete process.env.VERCEL;
  else process.env.VERCEL = saved.vercel;
});

describe("desk access", () => {
  it("refuses a request with no Cursor identity once the app is published", async () => {
    process.env.CURSOR_APP_ID = "app_test";
    delete process.env.VERCEL;
    const identity = await getIdentity({ get: () => null });
    expect(identity.verified).toBe(false);
  });

  it("uses the local simulated viewer only when no app id is set", async () => {
    delete process.env.CURSOR_APP_ID;
    delete process.env.VERCEL;
    const identity = await getIdentity({ get: () => null });
    expect(identity.verified).toBe(true);
    if (identity.verified) expect(identity.simulated).toBe(true);
  });

  it("stops one viewer after eight questions in a minute", () => {
    const owner = `limit-${Date.now()}`;
    for (let i = 0; i < 8; i += 1) expect(allowChat(owner)).toBe(true);
    expect(allowChat(owner)).toBe(false);
  });
});
