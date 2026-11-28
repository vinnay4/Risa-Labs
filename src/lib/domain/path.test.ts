import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { worldFromWorkbook, type WorkbookFile } from "./build";
import { rankBets } from "./bets";
import { cashPath } from "./path";
import { EMPTY_FILTERS } from "./types";
import { assemble } from "./view";

const file = JSON.parse(readFileSync("data/source/workbook.json", "utf8")) as WorkbookFile;
const world = worldFromWorkbook(file);
const view = assemble(world, EMPTY_FILTERS("2025-04-20"), { lite: true });

describe("cash path", () => {
  it("does not call a projection the same thing as cash collected", () => {
    const path = cashPath(view);
    expect(view.totals.collected).toBe(1_615_000);
    expect(view.totals.attainment).toBeCloseTo(view.totals.collected / view.cashTarget, 8);
    expect(path.bookProjected).toBe(1_615_000 + path.recoverableOutstanding + path.uninvoicedExpected + path.weightedExpected);
    expect(path.bookProjected).toBeLessThan(path.baseTarget);
    expect(path.gapToStretch).toBeGreaterThan(path.gapToBase);
    expect(path.gapToBase).toBe(path.baseTarget - path.bookProjected);
    expect(path.afterGate).toBe(true);
    expect(path.negotiatingExpected).toBeGreaterThan(0);
    expect(path.negotiatingExpected).toBeLessThan(path.bookProjected);
  });
});

describe("five bets", () => {
  it("ranks five actions and refuses the channels that confirmed nothing", () => {
    const board = rankBets(view);
    const invest = board.bets.filter((bet) => bet.stance === "double_down");
    const rejected = board.bets.filter((bet) => bet.stance === "reject");
    expect(invest).toHaveLength(5);
    expect(invest.map((bet) => bet.rank).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5]);
    expect(invest.filter((bet) => bet.inBook)).toHaveLength(2);
    expect(board.bets.filter((bet) => bet.inBook).map((bet) => bet.rank).sort((a, b) => a - b)).toEqual([1, 2]);
    expect(rejected.some((bet) => /email/i.test(bet.name))).toBe(true);
    expect(rejected.some((bet) => /linkedin/i.test(bet.name))).toBe(true);
    expect(rejected.every((bet) => bet.expectedInr === 0)).toBe(true);
    const acquisition = invest.filter((bet) => !bet.inBook).reduce((sum, bet) => sum + bet.expectedInr, 0);
    expect(acquisition).toBeLessThanOrEqual(board.thesisIncremental);
    expect(board.gapToBase).toBeGreaterThan(0);
  });
});
