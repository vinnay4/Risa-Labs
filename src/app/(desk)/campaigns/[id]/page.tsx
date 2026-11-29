import Link from "next/link";
import { notFound } from "next/navigation";
import { CountBars, MoneyBars } from "@/components/charts";
import { BudgetBox } from "@/components/editors";
import { Chip, PageIntro, Panel } from "@/components/ui";
import { inr, num, pct } from "@/lib/format";
import { load } from "@/lib/load";

export const dynamic = "force-dynamic";

export default async function CampaignPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  const desk = await load(await searchParams);
  const row = desk.view.campaigns.find((campaign) => campaign.id === id);
  if (!row) notFound();
  const deals = desk.view.opportunities.filter((deal) => deal.campaignId === id);
  return (
    <div>
      <PageIntro kicker={`${row.id} · ${row.channel}`} title={row.name} lede={`${row.objective} Audience: ${row.audience}. Owner ${row.ownerName}. Planned dates are plans, not completed work.`} />
      {row.caveat && <p className="mb-4 rounded-xl border border-amber/40 bg-[#f8efd8] px-4 py-3 text-sm text-amber">{row.caveat}</p>}
      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <Panel className="p-5">
          <CountBars rows={[{ name: "Reached", value: row.brandsReached }, { name: "Responded", value: row.respondingBrands }, { name: "Qualified", value: row.qualifiedBrands }, { name: "Opportunities", value: row.opportunities }]} />
        </Panel>
        <Panel className="p-5">
          <MoneyBars rows={[{ name: "Confirmed cash", value: row.confirmedCash }, { name: "In-kind", value: row.confirmedInKind }, { name: "Spend", value: row.spend }, { name: "Budget", value: row.budget }]} />
        </Panel>
      </div>
      <div className="grid gap-3 md:grid-cols-4">
        <Stat label="Brands reached" value={num(row.brandsReached)} note={`${num(row.interactions)} interaction events. Not the same count.`} />
        <Stat label="Responding brands" value={num(row.respondingBrands)} note={row.brandsReached ? `${pct(row.respondingBrands / row.brandsReached)} of brands reached.` : "No brands reached."} />
        <Stat label="Qualified" value={num(row.qualifiedBrands)} note="Latest qualification attributed to this campaign. A positive reply is not included." />
        <Stat label="Confirmed cash" value={inr(row.confirmedCash)} note={`${inr(row.confirmedInKind)} in-kind is separate. Association, not causation.`} />
      </div>
      <Panel className="mt-4 p-5">
        <div className="mb-3 flex items-center gap-2"><Chip tone="simulated">SIMULATED</Chip><p className="text-sm">Budget {inr(row.budget)} · spend {inr(row.spend)} · cost per qualified brand {row.costPerQualified == null ? "-" : inr(row.costPerQualified)} · cost per confirmed partnership {row.costPerConfirmed == null ? "-" : inr(row.costPerConfirmed)}</p></div>
        <p className="mb-4 text-[12px] leading-5 text-muted">{row.notes || "No budget note."} Target qualified brands: {row.targetQualified ?? "-"}. The source campaign has no cost.</p>
        <BudgetBox campaignId={row.id} budget={row.budget} asOf={desk.filters.asOf} readOnly={desk.readOnly} />
      </Panel>
      <Panel className="mt-4">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line text-[11px] uppercase tracking-[0.12em] text-muted"><tr><th className="px-5 py-3">Opportunity</th><th className="px-3 py-3">Stage</th><th className="px-3 py-3">Value</th></tr></thead>
          <tbody>
            {deals.map((deal) => (
              <tr key={deal.id} className="border-b border-line last:border-0">
                <td className="px-5 py-2.5"><Link href={`/pipeline/${deal.id}`} className="font-medium">{deal.brandName}</Link></td>
                <td className="px-3 py-2.5 capitalize">{deal.stage.replaceAll("_", " ")}</td>
                <td className="num px-3 py-2.5">{inr(deal.stage === "partner_confirmed" ? deal.confirmed : deal.proposed)}</td>
              </tr>
            ))}
            {deals.length === 0 && <tr><td className="px-5 py-6 text-muted" colSpan={3}>No opportunity is attributed to this campaign on this date.</td></tr>}
          </tbody>
        </table>
      </Panel>
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return <div className="rounded-2xl border border-line bg-card px-4 py-3"><p className="text-[11px] uppercase tracking-[0.12em] text-muted">{label}</p><p className="num mt-2 text-2xl">{value}</p><p className="mt-2 text-[12px] leading-5 text-muted">{note}</p></div>;
}
