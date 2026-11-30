import Link from "next/link";
import { CountBars, Mix } from "@/components/charts";
import { PageIntro, Panel } from "@/components/ui";
import { QUAL_LABEL } from "@/lib/domain/types";
import { scoreBrand } from "@/lib/domain/score";
import { num, titleCase } from "@/lib/format";
import { load } from "@/lib/load";

export const dynamic = "force-dynamic";

export default async function BrandsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const desk = await load(await searchParams);
  const rows = desk.view.brands.map((brand) => ({ brand, score: scoreBrand(brand, desk.view.opportunities, desk.view.assumptions, desk.view.asOf) })).sort((a, b) => b.score.total - a.score.total);
  return (
    <div>
      <PageIntro kicker="Brands" title="Prioritisation model" lede="The score is a weighted model with published inputs. It is not a probability. Unqualified brands are capped at 20. Dormant brands are scaled by 0.55. Industry fit is an assumption." />
      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <Panel className="p-5">
          <h2 className="mb-3 text-sm font-semibold">Qualification mix</h2>
          <Mix rows={desk.view.qualificationMix.map((row) => ({ name: QUAL_LABEL[row.status], value: row.count }))} />
        </Panel>
        <Panel className="p-5">
          <h2 className="mb-3 text-sm font-semibold">Industry mix</h2>
          <CountBars rows={industryCounts(desk.view.brands)} />
        </Panel>
      </div>
      <Panel>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-line text-[11px] uppercase tracking-[0.12em] text-muted"><tr><th className="px-5 py-3">Brand</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Score</th><th className="px-3 py-3">Contacts</th><th className="px-3 py-3">Opportunities</th><th className="px-3 py-3">Owner</th></tr></thead>
            <tbody>
              {rows.slice(0, 80).map(({ brand, score }) => (
                <tr key={brand.id} className="border-b border-line last:border-0">
                  <td className="px-5 py-2.5"><Link href={`/brands/${brand.id}`} className="font-medium">{brand.name}</Link><p className="text-[11px] text-muted">{brand.id} · {brand.industry}</p></td>
                  <td className="px-3 py-2.5">{titleCase(brand.status)}</td>
                  <td className="num px-3 py-2.5">{score.total}{score.note && <p className="max-w-48 text-[11px] text-muted">{score.note}</p>}</td>
                  <td className="num px-3 py-2.5">{num(brand.contacts)}</td>
                  <td className="num px-3 py-2.5">{num(brand.opportunityIds.length)}</td>
                  <td className="px-3 py-2.5">{brand.ownerName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length > 80 && <p className="px-5 py-3 text-[12px] text-muted">Showing the first 80 of {rows.length} by score. Search finds the rest.</p>}
      </Panel>
    </div>
  );
}

function industryCounts(brands: { industry: string }[]) {
  const counts = new Map<string, number>();
  for (const brand of brands) counts.set(brand.industry, (counts.get(brand.industry) ?? 0) + 1);
  return [...counts.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
}
