import Link from "next/link";
import { CountBars, MoneyBars, StackBars } from "@/components/charts";
import { CampaignForm } from "@/components/editors";
import { PageIntro, Panel } from "@/components/ui";
import { inr, inrCompact, num, pct } from "@/lib/format";
import { load } from "@/lib/load";

export const dynamic = "force-dynamic";

export default async function CampaignsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const desk = await load(await searchParams);
  return (
    <div>
      <PageIntro kicker="Campaigns" title="Channel performance" lede="Reach, response, qualification and confirmed cash are separate series. Campaign attribution is observational. Budgets and spend are simulated management figures." />
      <div className="mb-4 grid gap-4 xl:grid-cols-2">
        <Panel className="p-5">
          <h2 className="mb-3 text-sm font-semibold">Confirmed cash</h2>
          <MoneyBars rows={desk.view.campaigns.map((row) => ({ name: shortCampaign(row.name), value: row.confirmedCash }))} />
        </Panel>
        <Panel className="p-5">
          <h2 className="mb-3 text-sm font-semibold">Cash and in-kind</h2>
          <StackBars
            rows={desk.view.campaigns.map((row) => ({ name: shortCampaign(row.name), cash: row.confirmedCash, kind: row.confirmedInKind }))}
            keys={[{ key: "cash", label: "Confirmed cash", color: "#172033" }, { key: "kind", label: "In-kind", color: "#B7791F" }]}
          />
        </Panel>
        <Panel className="p-5">
          <h2 className="mb-3 text-sm font-semibold">Brands reached</h2>
          <CountBars rows={desk.view.campaigns.map((row) => ({ name: shortCampaign(row.name), value: row.brandsReached }))} />
        </Panel>
        <Panel className="p-5">
          <h2 className="mb-3 text-sm font-semibold">Qualified brands</h2>
          <CountBars rows={desk.view.campaigns.map((row) => ({ name: shortCampaign(row.name), value: row.qualifiedBrands }))} />
        </Panel>
      </div>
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
      <Panel className="mt-4 p-5">
        <h2 className="text-sm font-semibold">New campaign</h2>
        <p className="mb-3 mt-1 text-[12px] leading-5 text-muted">Creates a USER campaign with no source history. Confirmed cash remains zero until a deal is attributed to it.</p>
        <CampaignForm asOf={desk.filters.asOf} readOnly={desk.readOnly} owners={desk.world.team.map((member) => ({ id: member.id, name: member.name }))} />
      </Panel>
    </div>
  );
}

function shortCampaign(name: string) {
  return name.replace("Brand ", "").replace("Network ", "").replace("Partner ", "");
}
