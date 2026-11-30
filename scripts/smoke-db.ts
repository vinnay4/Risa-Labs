import { getWorld } from "../src/lib/books";
import { sourceTrust } from "../src/lib/domain/trust";
import { sql } from "../src/lib/db";

async function main() {
  const brands = await sql<{ n: number }>("select count(*)::int as n from brands");
  const interactions = await sql<{ n: number }>("select count(*)::int as n from interactions");
  const invoices = await sql<{ n: number }>("select count(*)::int as n from invoices");
  const paid = await sql<{ n: string }>("select coalesce(sum(amount_inr), 0)::text as n from payments where status = 'completed'");
  const meta = await sql("select key, value from meta order by key");
  console.log(JSON.stringify({ brands, interactions, invoices, paid, meta }, null, 2));
  const world = await getWorld();
  const trust = sourceTrust(world);
  console.log(trust.pass ? "trust pass" : "trust FAIL", trust.checks.filter((c) => !c.ok));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
