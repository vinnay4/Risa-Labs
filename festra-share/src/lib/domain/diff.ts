import { assemble, type ResolvedBrand } from "./view";
import type { Filters, World } from "./types";

export interface SnapshotDiff {
  from: string;
  to: string;
  qualifications: { id: string; name: string; from: string; to: string }[];
  stages: { id: string; name: string; from: string; to: string; fromProposed: number; toProposed: number }[];
  opened: { id: string; name: string }[];
  gone: { id: string; name: string }[];
}

export function diffSnapshots(world: World, from: string, to: string, filters: Filters): SnapshotDiff {
  const left = assemble(world, { ...filters, asOf: from, from: "", to: "" }, { lite: true });
  const right = assemble(world, { ...filters, asOf: to, from: "", to: "" }, { lite: true });
  const qualifications = changed(left.brands, right.brands, (b) => b.status);
  const leftOpp = new Map(left.opportunities.map((o) => [o.id, o]));
  const rightOpp = new Map(right.opportunities.map((o) => [o.id, o]));
  const stages: SnapshotDiff["stages"] = [];
  const opened: SnapshotDiff["opened"] = [];
  const gone: SnapshotDiff["gone"] = [];
  for (const opp of right.opportunities) {
    const prev = leftOpp.get(opp.id);
    if (!prev) opened.push({ id: opp.id, name: opp.name });
    else if (prev.stage !== opp.stage || prev.proposed !== opp.proposed || prev.confirmed !== opp.confirmed) {
      stages.push({ id: opp.id, name: opp.name, from: prev.stage, to: opp.stage, fromProposed: prev.proposed, toProposed: opp.proposed });
    }
  }
  for (const opp of left.opportunities) if (!rightOpp.has(opp.id)) gone.push({ id: opp.id, name: opp.name });
  return { from, to, qualifications, stages, opened, gone };
}

function changed(left: ResolvedBrand[], right: ResolvedBrand[], pick: (b: ResolvedBrand) => string) {
  const before = new Map(left.map((b) => [b.id, b]));
  const rows: { id: string; name: string; from: string; to: string }[] = [];
  for (const brand of right) {
    const prev = before.get(brand.id);
    const from = prev ? pick(prev) : "not in the book";
    const to = pick(brand);
    if (from !== to) rows.push({ id: brand.id, name: brand.name, from, to });
  }
  return rows;
}
