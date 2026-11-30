import { EMPTY_FILTERS, type World } from "./domain/types";
import { assemble } from "./domain/view";

export interface SearchHit {
  id: string;
  name: string;
  detail: string;
  href: string;
}

export interface SearchCatalog {
  brands: SearchHit[];
  opportunities: SearchHit[];
  campaigns: SearchHit[];
  tasks: SearchHit[];
}

/** Names already shown on the desk. The browser filters this list, so search does not query the database. */
export function searchCatalog(world: World, day: string): SearchCatalog {
  const view = assemble(world, EMPTY_FILTERS(day), { lite: true });
  return {
    brands: view.brands.map((row) => ({ id: row.id, name: row.name, detail: row.industry, href: `/brands/${row.id}` })),
    opportunities: view.opportunities.map((row) => ({ id: row.id, name: row.brandName, detail: row.stage.replaceAll("_", " "), href: `/pipeline/${row.id}` })),
    campaigns: view.campaigns.map((row) => ({ id: row.id, name: row.name, detail: row.channel, href: `/campaigns/${row.id}` })),
    tasks: world.tasks.map((row) => ({ id: row.id, name: row.title, detail: row.status.replaceAll("_", " "), href: "/tasks" })),
  };
}
