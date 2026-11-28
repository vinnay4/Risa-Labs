import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { embeddedMigrations } from "./embedded-migrations";

describe("embedded schema", () => {
  it("matches every migration file the build applies", () => {
    const names = readdirSync("migrations").filter((name) => name.endsWith(".sql")).sort();
    expect(embeddedMigrations.map((row) => row.name)).toEqual(names);
    for (const row of embeddedMigrations) {
      expect(row.sql).toBe(readFileSync(`migrations/${row.name}`, "utf8"));
    }
  });
});
