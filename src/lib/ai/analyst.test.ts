import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { answerQuestion } from "./analyst";
import { worldFromWorkbook, type WorkbookFile } from "../domain/build";
import { EMPTY_FILTERS, type World } from "../domain/types";

const file = JSON.parse(readFileSync("data/source/workbook.json", "utf8")) as WorkbookFile;
const world = worldFromWorkbook(file);
const filters = EMPTY_FILTERS("2025-04-20");

function ask(question: string, memory = {}, books: World = world) {
  return answerQuestion(question, books, filters, memory);
}

describe("deterministic analyst", () => {
  it("refuses to treat the workbook as a bank ledger", () => {
    const result = ask("How much money has actually reached our bank account from the original dataset?");
    expect(result.markdown.toLowerCase()).toMatch(/does not contain|no bank receipt|does not record/);
    expect(result.markdown.toLowerCase()).toMatch(/simulat/);
    expect(result.proposals).toHaveLength(0);
  });

  it("does not invent a receipt for Beardo", () => {
    const result = ask("How much cash was actually collected from Beardo according to the source data?");
    expect(result.markdown).toMatch(/Beardo/);
    expect(result.markdown.toLowerCase()).toMatch(/does not record|no bank|simulat/);
    expect(result.markdown).not.toMatch(/the source (workbook|data) shows ₹/);
  });

  it("refuses a causal reading of activations and missing series", () => {
    expect(ask("Did the activation increase attendance?").markdown.toLowerCase()).toMatch(/do not|does not/);
    expect(ask("How many Instagram followers does the average sponsor have?").markdown.toLowerCase()).toMatch(/cannot answer|does not hold/);
  });

  it("keeps 15 March free of later partnerships", () => {
    const result = ask("What did the pipeline look like on 15 March 2025?");
    expect(result.markdown).toMatch(/55/);
    expect(result.markdown).toMatch(/\b17\b/);
    expect(result.markdown).toMatch(/15,05,000/);
    expect(result.markdown).not.toMatch(/24 partnerships/);
    expect(result.markdown).toMatch(/2 April/);
  });

  it("names the eight negotiating deals and the largest owner", () => {
    const result = ask("Which eight negotiating opportunities are blocking the cash target, and who owns the largest?");
    expect(result.markdown).toMatch(/8 opportunities are negotiating/);
    expect(result.markdown).toMatch(/Cedar Pantry/);
    expect(result.markdown).toMatch(/Riya Kapoor/);
    expect(result.markdown).toMatch(/7,20,000/);
  });

  it("corrects the count when the books no longer have eight", () => {
    const edited: World = {
      ...world,
      history: world.history.map((row) => row.opportunityId === "O028" ? { ...row, stage: "lost" as const } : row),
    };
    const result = ask("Which eight negotiating opportunities are blocking us?", {}, edited);
    expect(result.markdown).toMatch(/The question says 8; the books have 7/);
  });

  it("ranks campaigns, remembers an exclusion, and proposes a budget rather than applying it", () => {
    const first = ask("Which campaign generated the most confirmed cash?");
    expect(first.markdown).toMatch(/Creator Network Referrals/);
    expect(first.markdown).toMatch(/7,25,000/);
    const second = ask("What about excluding inbound?", first.memory);
    expect(second.markdown).toMatch(/Creator Network Referrals/);
    expect(second.markdown.toLowerCase()).toMatch(/web_inbound/);
    const third = ask("Increase the budget of the best remaining campaign by ₹10,000", second.memory);
    expect(third.proposals[0]).toMatchObject({ kind: "update_budget", payload: { campaignId: "SC05", budgetInr: 60_000 } });
    expect(third.markdown.toLowerCase()).toMatch(/nothing has been changed/);
  });

  it("models a budget shift without double-counting the open book", () => {
    const result = ask("What happens if we shift ₹20,000 from the lowest-performing campaign to warm introductions?");
    expect(result.markdown).toMatch(/Brand Discovery Email/);
    expect(result.markdown).toMatch(/Warm Partner Introductions/);
    expect(result.markdown.toLowerCase()).toMatch(/does not change|are not passed through/);
    expect(result.proposals).toHaveLength(0);
    expect(result.markdown).toMatch(/-?20,000|₹20,000/);
  });

  it("cuts the acquisition budget when the question says it fell", () => {
    const result = ask("What would happen if the acquisition budget fell 30%?");
    expect(result.markdown).toMatch(/-30%/);
    expect(result.markdown.toLowerCase()).toMatch(/existing/);
  });

  it("drafts a task and waits", () => {
    const result = ask("Create follow-up tasks for the largest negotiating deal.");
    expect(result.proposals[0]?.kind).toBe("create_tasks");
    expect(JSON.stringify(result.proposals[0]?.payload)).toMatch(/Cedar Pantry/);
    expect(result.markdown.toLowerCase()).toMatch(/not created/);
  });

  it("reports idle qualified brands and refuses to equate a reply with qualification", () => {
    expect(ask("Which qualified brands have no opportunity?").markdown).toMatch(/\b18\b/);
    expect(ask("Does a positive reply mean the brand is qualified?").markdown.toLowerCase()).toMatch(/not a qualification/);
  });

  it("recalculates weighted cash from the edited row", () => {
    const edited: World = {
      ...world,
      history: [...world.history, {
        id: "H-USER-1",
        seq: 99_999,
        opportunityId: "O053",
        stage: "negotiating",
        proposed: 190_000,
        confirmed: 0,
        ownerId: "T05",
        at: Date.parse("2025-04-20T18:00:00+05:30"),
        note: "User edit",
        sourceClass: "USER",
      }],
    };
    const before = ask("What is the weighted pipeline?");
    const after = ask("Is the weighted pipeline still correct after my edit?", {}, edited);
    expect(before.markdown).toMatch(/6,10,500/);
    expect(after.markdown).toMatch(/6,65,500/);
  });

  it("keeps experiments honest and the funnel mixed", () => {
    const experiments = ask("Which experiments should be scaled?");
    expect(experiments.markdown.toLowerCase()).toMatch(/inconclusive/);
    expect(experiments.markdown.toLowerCase()).toMatch(/not_started|not started/);
    expect(ask("Show me the full funnel and the conversion rates.").markdown.toLowerCase()).toMatch(/not a conversion rate/);
  });

  it("refuses the planning target when the book does not clear it", () => {
    const result = ask("Will we hit 25 lakh?");
    expect(result.markdown).toMatch(/No\./);
    expect(result.markdown).toMatch(/16,15,000/);
    expect(result.markdown.toLowerCase()).toMatch(/short/);
    expect(result.markdown.toLowerCase()).not.toMatch(/we have hit|already collected ₹25/);
    expect(result.proposals).toHaveLength(0);
  });

  it("prices the loss of the largest negotiating deal without writing it", () => {
    const result = ask("What if we lose the largest negotiating deal?");
    expect(result.markdown).toMatch(/Cedar Pantry/);
    expect(result.markdown).toMatch(/6,10,500/);
    expect(result.markdown.toLowerCase()).toMatch(/nothing has been changed/);
    expect(result.proposals).toHaveLength(0);
  });

  it("ranks the five bets and names the rejected channels", () => {
    const result = ask("Where should we bet, and what would you reject?");
    expect(result.markdown).toMatch(/1\. /);
    expect(result.markdown).toMatch(/5\. /);
    expect(result.markdown).toMatch(/Email|LinkedIn/);
    expect(result.markdown.toLowerCase()).toMatch(/not added again/);
  });

  it("answers owner load, industry, deal size and cycle time from the rows", () => {
    expect(ask("Which owner holds the most open cash?").markdown).toMatch(/weighted open cash/);
    expect(ask("Which industry has the most confirmed cash?").markdown).toMatch(/confirmed cash/);
    const size = ask("What is the average confirmed deal size?");
    expect(size.markdown).toMatch(/1,00,000/);
    expect(size.markdown).toMatch(/across 20 partnerships/);
    expect(ask("How long did confirmed partnerships take to close?").markdown.toLowerCase()).toMatch(/days/);
  });

  it("names a next action instead of a generic pep talk", () => {
    const result = ask("Who should I call first?");
    expect(result.markdown.length).toBeGreaterThan(40);
    expect(result.tools).toContain("get_recommended_actions");
    expect(result.proposals).toHaveLength(0);
  });

  it("answers stalled deals and overdue tasks from the books", () => {
    expect(ask("Which opportunities have had no activity for 14 days?").markdown).toMatch(/\d+ open opportunities/);
    const tasks = ask("What tasks are overdue?");
    expect(tasks.markdown.toLowerCase()).toMatch(/overdue/);
    expect(tasks.tools).toContain("get_task_summary");
  });
});
