import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { worldFromWorkbook, type WorkbookFile } from "./build";
import { readExperiment, wilson } from "./experiments";
import { buildRadar } from "./radar";
import { observedChannels, paramsFrom, runScenario, statusQuoAllocation } from "./scenario";
import { scoreBrand } from "./score";
import { EMPTY_FILTERS } from "./types";
import { assemble, settle } from "./view";

const file = JSON.parse(readFileSync("data/source/workbook.json", "utf8")) as WorkbookFile;

function books(asOf = "2025-04-20") {
  const world = worldFromWorkbook(file);
  return { world, view: assemble(world, EMPTY_FILTERS(asOf)) };
}

describe("source pack", () => {
  const world = worldFromWorkbook(file);
  const audit = Object.fromEntries(world.importAudit.map((row) => [row.table, row]));

  it("keeps every sheet and drops only identical retries", () => {
    expect(audit.brands).toMatchObject({ raw: 180, unique: 180 });
    expect(audit.contacts).toMatchObject({ raw: 270, unique: 270 });
    expect(audit.interactions).toMatchObject({ raw: 953, unique: 950 });
    expect(audit.qualification_history).toMatchObject({ raw: 434, unique: 433 });
    expect(audit.opportunities).toMatchObject({ raw: 58, unique: 58 });
    expect(audit.opportunity_history).toMatchObject({ raw: 230, unique: 228 });
    expect(audit.campaigns.unique).toBe(6);
    expect(audit.activations.unique).toBe(3);
    expect(world.activations.every((a) => /does not establish/i.test(a.note))).toBe(true);
  });

  it("matches the 20 April source checkpoints and keeps receipts out of the source view", () => {
    const source = assemble(world, EMPTY_FILTERS("2025-04-20"), { sourceOnly: true });
    expect(source.totals.qualified).toBe(60);
    expect(source.totals.engaged).toBe(28);
    expect(source.totals.dormant).toBe(63);
    expect(source.totals.unqualified).toBe(21);
    expect(source.totals.unreviewed).toBe(8);
    expect(source.totals.partners).toBe(24);
    expect(source.stages.find((s) => s.stage === "negotiating")?.count).toBe(8);
    expect(source.stages.find((s) => s.stage === "proposal_sent")?.count).toBe(6);
    expect(source.stages.find((s) => s.stage === "contacted")?.count).toBe(6);
    expect(source.stages.find((s) => s.stage === "prospecting")?.count).toBe(6);
    expect(source.stages.find((s) => s.stage === "lost")?.count).toBe(7);
    expect(source.stages.find((s) => s.stage === "withdrawn")?.count).toBe(1);
    expect(source.totals.contractedCash).toBe(2_000_000);
    expect(source.totals.confirmedCashDeals).toBe(20);
    expect(source.totals.contractedInKind).toBe(240_000);
    expect(source.totals.confirmedInKindDeals).toBe(4);
    expect(source.stages.find((s) => s.stage === "prospecting")?.proposed).toBe(150_000);
    expect(source.stages.find((s) => s.stage === "contacted")?.proposed).toBe(240_000);
    expect(source.stages.find((s) => s.stage === "proposal_sent")?.proposed).toBe(330_000);
    expect(source.stages.find((s) => s.stage === "negotiating")?.proposed).toBe(720_000);
    expect(source.stages.find((s) => s.stage === "lost")?.proposed).toBe(780_000);
    expect(source.stages.find((s) => s.stage === "withdrawn")?.proposed).toBe(80_000);
    expect(source.totals.openProposedCash).toBe(1_440_000);
    expect(source.totals.collected).toBe(0);
    expect(source.totals.invoiced).toBe(0);
    expect(source.target).toMatchObject({ qualified: 55, partnerships: 28 });
  });
});

describe("history", () => {
  const { world } = books();

  it("does not leak a later confirmation into an earlier day", () => {
    const march = assemble(world, EMPTY_FILTERS("2025-03-15"));
    expect(march.totals.qualified).toBe(55);
    expect(march.totals.partners).toBe(17);
    expect(march.totals.contractedCash + march.totals.contractedInKind).toBe(1_505_000);
    expect(march.opportunities.some((o) => o.id === "O004")).toBe(false);
    expect(march.target).toMatchObject({ qualified: 55, partnerships: 28, label: "Sponsor revised plan" });
    expect(assemble(world, EMPTY_FILTERS("2025-03-14")).target).toMatchObject({ qualified: 40, partnerships: 20 });
    expect(march.historical).toBe(true);
  });

  it("reconstructs Beardo stage by stage", () => {
    const on = (day: string) => assemble(world, EMPTY_FILTERS(day));
    const brand = (day: string) => on(day).brands.find((b) => b.id === "A001");
    const deal = (day: string) => on(day).opportunities.find((o) => o.id === "O001");
    expect(brand("2025-03-03")?.status).toBe("unreviewed");
    expect(deal("2025-03-03")?.stage).toBe("prospecting");
    expect(deal("2025-03-03")?.confirmed).toBe(0);
    expect(brand("2025-03-04")?.status).toBe("qualified");
    expect(deal("2025-03-05")?.stage).toBe("proposal_sent");
    expect(deal("2025-03-05")?.confirmed).toBe(0);
    expect(deal("2025-03-08")?.stage).toBe("partner_confirmed");
    expect(deal("2025-03-08")?.confirmed).toBe(200_000);
    expect(on("2025-03-15").opportunities.find((o) => o.id === "O001")?.stage).toBe("partner_confirmed");
  });
});

describe("money", () => {
  const { world, view } = books();

  it("separates contracted cash, in-kind, collected and outstanding", () => {
    expect(view.totals.collected).toBe(1_615_000);
    expect(view.totals.invoiced).toBe(2_000_000);
    expect(view.totals.outstanding).toBe(385_000);
    expect(view.totals.overdue).toBe(385_000);
    expect(world.invoices).toHaveLength(20);
    expect(world.invoices.every((i) => i.sourceClass === "SIMULATED")).toBe(true);
    const beardo = view.opportunities.find((o) => o.id === "O001")!;
    expect(beardo.cash.collected).toBe(200_000);
    expect(world.payments.filter((p) => p.status === "failed").reduce((s, p) => s + p.amount, 0)).toBe(200_000);
    expect(view.opportunities.filter((o) => o.support === "in_kind" && o.cash.invoiced > 0)).toHaveLength(0);
  });

  it("does not treat a future receipt as collected, and does not call a not-yet-due invoice overdue", () => {
    const eve = assemble(world, EMPTY_FILTERS("2025-04-11"));
    expect(eve.totals.collected).toBe(1_615_000);
    expect(eve.totals.outstanding).toBe(385_000);
    expect(eve.totals.overdue).toBe(94_000);
  });

  it("ignores drafts, cancellations and failed payments", () => {
    const invoice = { id: "X", number: "X", opportunityId: "O", amount: 100, issueDate: "2025-04-01", dueDate: "2025-04-10", status: "draft" as const, notes: "", sourceClass: "SIMULATED" as const };
    expect(settle(invoice, [], "2025-04-20").active).toBe(false);
    expect(settle({ ...invoice, status: "cancelled" }, [], "2025-04-20").active).toBe(false);
    const issued = { ...invoice, status: "issued" as const };
    const failed = { id: "P", invoiceId: "X", amount: 100, type: "receipt", status: "failed" as const, receiptDate: "2025-04-05", method: "", reference: "", notes: "", sourceClass: "SIMULATED" as const };
    expect(settle(issued, [failed], "2025-04-20")).toMatchObject({ collected: 0, outstanding: 100, overdue: 100 });
    const part = { ...failed, id: "P2", status: "completed" as const, amount: 40 };
    expect(settle(issued, [failed, part], "2025-04-20")).toMatchObject({ collected: 40, outstanding: 60, overdue: 60 });
  });

  it("weights only open cash and follows an edited value", () => {
    expect(view.totals.weightedOpenCash).toBe(610_500);
    const edited = structuredClone(world);
    edited.history.push({
      id: "OHU-TEST",
      seq: 99_999,
      opportunityId: "O053",
      stage: "negotiating",
      proposed: 190_000,
      confirmed: 0,
      ownerId: "T05",
      at: Date.parse("2025-04-20T19:00:00+05:30"),
      note: "edited during the test",
      sourceClass: "USER",
    });
    const next = assemble(edited, EMPTY_FILTERS("2025-04-20"));
    expect(next.totals.weightedOpenCash).toBe(610_500 - Math.round(90_000 * 0.55) + Math.round(190_000 * 0.55));
    expect(assemble(edited, EMPTY_FILTERS("2025-04-20"), { sourceOnly: true }).totals.weightedOpenCash).toBe(610_500);
  });
});

describe("campaigns are counted as brands, not events", () => {
  const { view } = books();
  const byId = Object.fromEntries(view.campaigns.map((c) => [c.id, c]));

  it("matches the source campaign outcomes", () => {
    expect(byId.SC01.brandsReached).toBe(91);
    expect(byId.SC02.brandsReached).toBe(8);
    expect(byId.SC03.brandsReached).toBe(37);
    expect(byId.SC04.brandsReached).toBe(17);
    expect(byId.SC05.brandsReached).toBe(19);
    expect(byId.SC06.brandsReached).toBe(20);
    expect(byId.SC01.interactions).toBeGreaterThan(byId.SC01.brandsReached);
    expect(byId.SC01.qualifiedBrands).toBe(7);
    expect(byId.SC02.qualifiedBrands).toBe(8);
    expect(byId.SC03.qualifiedBrands).toBe(10);
    expect(byId.SC04.qualifiedBrands).toBe(13);
    expect(byId.SC05.qualifiedBrands).toBe(15);
    expect(byId.SC06.qualifiedBrands).toBe(7);
    expect(byId.SC02.confirmedCash).toBe(640_000);
    expect(byId.SC05.confirmedCash).toBe(725_000);
    expect(byId.SC04.confirmedCash).toBe(635_000);
    expect(byId.SC01.confirmedCash + byId.SC03.confirmedCash + byId.SC06.confirmedCash).toBe(0);
    expect(byId.SC01.positiveBrands).not.toBe(byId.SC01.qualifiedBrands);
    expect(byId.SC02.confirmedInKind).toBe(145_000);
  });
});

describe("decisions", () => {
  const { world, view } = books();

  it("flags the quiet negotiations and the qualified brands with no deal", () => {
    const alerts = buildRadar(world, view, world.tasks);
    expect(alerts.filter((a) => a.type === "stale_negotiation").length).toBe(8);
    expect(alerts.some((a) => a.key === "qualified-without-opportunity" && a.title.startsWith("18 "))).toBe(true);
    expect(view.weekly.at(-1)?.confirmedCumulative).toBe(view.totals.contractedCash);
    expect(view.weekly.reduce((s, w) => s + w.collected, 0)).toBe(view.totals.collected);
  });

  it("does not count the open book twice when the budget changes", () => {
    const channels = observedChannels(view);
    const base = paramsFrom(view, channels, statusQuoAllocation(view, channels), 0);
    const stopped = runScenario(view, channels, base, view.cashTarget);
    expect(stopped.incrementalCollected).toBe(0);
    const grown = runScenario(view, channels, { ...base, budgetInr: base.budgetInr * 2 }, view.cashTarget);
    expect(grown.existingProjected).toBe(stopped.existingProjected);
    expect(grown.incrementalCollected).toBe(0);
    const planned = runScenario(view, channels, { ...base, weeks: 4, budgetInr: 100_000 }, view.cashTarget);
    expect(planned.incrementalCollected).toBeGreaterThan(0);
    expect(planned.existingProjected).toBe(stopped.existingProjected);
    expect(planned.totalProjected).toBe(planned.existingProjected + planned.incrementalCollected);
  });

  it("refuses to call a small sample a win", () => {
    const [low, high] = wilson(15, 19);
    expect(low).toBeLessThan(15 / 19);
    expect(high).toBeGreaterThan(15 / 19);
    const creator = world.experiments.find((e) => e.id === "EXP-02")!;
    const read = readExperiment(creator, world.observations.filter((o) => o.experimentId === "EXP-02"));
    expect(read.exposures).toBe(19);
    expect(read.recommendation).toBe("inconclusive");
    const planned = world.experiments.find((e) => e.id === "EXP-03")!;
    expect(readExperiment(planned, []).recommendation).toBe("not_started");
  });

  it("shows its working on a brand score and caps unqualified brands", () => {
    const brand = view.brands.find((b) => b.id === "A001")!;
    const score = scoreBrand(brand, view.opportunities, world.assumptions, view.asOf);
    expect(score.total).toBeGreaterThan(0);
    expect(score.total).toBeLessThanOrEqual(100);
    expect(score.parts).toHaveLength(6);
    const unqualified = view.brands.find((b) => b.status === "unqualified")!;
    expect(scoreBrand(unqualified, view.opportunities, world.assumptions, view.asOf).total).toBeLessThanOrEqual(20);
  });
});
