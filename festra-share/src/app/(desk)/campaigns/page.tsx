import Link from "next/link";
import { CampaignForm } from "@/components/editors";
import { PageIntro, Panel } from "@/components/ui";
import { inr, inrCompact, num, pct } from "@/lib/format";
import { load } from "@/lib/load";

export const dynamic = "force-dynamic";

export default async function CampaignsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const desk = await load(await searchParams);
  return (
    <div>
      <PageIntro kicker="Campaign studio" title="What each motion is associated with" lede="Brands reached, responding brands, qualified brands and confirmed cash are different counts. A campaign on a deal is an observation, not a cause. Budgets and spend are simulated management figures. A campaign you create is marked USER and appears in this table immediately. It does not inherit source history." />
      <Panel className="mb-4 p-5">
        <h2 className="text-sm font-semibold">New campaign</h2>
        <p className="mb-3 mt-1 text-[12px] leading-5 text-muted">Use this when the five bets are not enough and you want a motion the source workbook never had. Confirmed cash stays at zero until a deal is attributed to it.</p>
        <CampaignForm asOf={desk.filters.asOf} readOnly={desk.readOnly} owners={desk.world.team.map((member) => ({ id: member.id, name: member.name }))} />
      </Panel>
      <Panel>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-sm">
            <thead className="border-b border-line text-[11px] uppercase tracking-[0.12em] text-muted">
              <tr>
                {["Campaign", "Reached", "Responded", "Qualified", "Opps", "Cash", "In-kind", "Spend", "₹ per qualified"].map((head) => <th key={head} className="px-4 py-3">{head}</th>)}
              </tr>
            </thead>
            <tbody>
              {desk.view.campaigns.map((row) => (
                <tr key={row.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3"><Link href={`/campaigns/${row.id}`} className="font-medium">{row.name}</Link><p className="text-[11px] text-muted">{row.channel} · {row.ownerName}</p></td>
                  <td className="num px-4 py-3">{num(row.brandsReached)}<p className="text-[11px] text-muted">{num(row.interactions)} events</p></td>
                  <td className="num px-4 py-3">{num(row.respondingBrands)}<p className="text-[11px] text-muted">{row.brandsReached ? pct(row.respondingBrands / row.brandsReached) : "-"}</p></td>
                  <td className="num px-4 py-3">{num(row.qualifiedBrands)}</td>
                  <td className="num px-4 py-3">{num(row.opportunities)}</td>
                  <td className="num px-4 py-3">{inrCompact(row.confirmedCash)}</td>
                  <td className="num px-4 py-3">{inrCompact(row.confirmedInKind)}</td>
                  <td className="num px-4 py-3">{inr(row.spend)}</td>
                  <td className="num px-4 py-3">{row.costPerQualified == null ? "-" : inr(row.costPerQualified)}{row.caveat && <p className="max-w-40 text-[11px] text-amber">{row.caveat}</p>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
