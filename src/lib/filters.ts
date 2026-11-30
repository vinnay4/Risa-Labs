import { isIsoDate } from "./domain/time";
import { EMPTY_FILTERS, type Filters } from "./domain/types";

type Bag = Record<string, string | string[] | undefined>;

function one(bag: Bag, key: string): string {
  const value = bag[key];
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export function filtersFrom(bag: Bag, historyEnd = "2025-04-20", historyStart = "2025-01-15"): Filters {
  const requested = one(bag, "asOf");
  let asOf = isIsoDate(requested) ? requested : historyEnd;
  if (asOf < historyStart) asOf = historyStart;
  return {
    ...EMPTY_FILTERS(asOf),
    campaignId: one(bag, "campaign"),
    industry: one(bag, "industry"),
    ownerId: one(bag, "owner"),
    support: one(bag, "support"),
    stage: one(bag, "stage"),
    from: isIsoDate(one(bag, "from")) ? one(bag, "from") : "",
    to: isIsoDate(one(bag, "to")) ? one(bag, "to") : "",
  };
}

export function filtersToQuery(filters: Filters, extra?: Record<string, string>): string {
  const params = new URLSearchParams();
  if (filters.asOf) params.set("asOf", filters.asOf);
  if (filters.campaignId) params.set("campaign", filters.campaignId);
  if (filters.industry) params.set("industry", filters.industry);
  if (filters.ownerId) params.set("owner", filters.ownerId);
  if (filters.support) params.set("support", filters.support);
  if (filters.stage) params.set("stage", filters.stage);
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  for (const [key, value] of Object.entries(extra ?? {})) if (value) params.set(key, value);
  const query = params.toString();
  return query ? `?${query}` : "";
}
