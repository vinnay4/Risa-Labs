import { getWorld, workspaceDay } from "./books";
import { publishedHost } from "./host";
import { sourceTrust } from "./domain/trust";
import type { Filters, World } from "./domain/types";
import { assemble, type View } from "./domain/view";
import { filtersFrom } from "./filters";

export interface Desk {
  world: World;
  view: View;
  filters: Filters;
  workspace: string;
  readOnly: boolean;
  trustPass: boolean;
}

type Bag = Record<string, string | string[] | undefined>;

export async function load(bag: Bag): Promise<Desk> {
  const world = await getWorld();
  const workspace = await workspaceDay();
  const filters = filtersFrom(bag, world.event.historyEnd, world.event.historyStart);
  const view = assemble(world, filters);
  return { world, view, filters, workspace, readOnly: publishedHost() || filters.asOf < workspace, trustPass: sourceTrust(world).pass };
}
