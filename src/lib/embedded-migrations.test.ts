import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { embeddedMigrations } from "./embedded-migrations";

describe("embedded schema", () => {
  it("matches the migration file the build applies", () => {
    const file = readFileSync("migrations/001_schema.sql", "utf8");
    expect(embeddedMigrations.map((row) => row.sql).join("\n")).toBe(file);
  });
});
