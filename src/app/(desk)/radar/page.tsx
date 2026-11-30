import Link from "next/link";
import { CountBars, MoneyBars } from "@/components/charts";
import { RadarActions } from "@/components/editors";
import { Chip, PageIntro, Panel } from "@/components/ui";
import { buildRadar } from "@/lib/domain/radar";
import { inr } from "@/lib/format";
import { load } from "@/lib/load";

export const dynamic = "force-dynamic";

export default async function RadarPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const desk = await load(await searchParams);
  const alerts = buildRadar(desk.world, desk.view, desk.world.tasks);
  return (
    <div>
      <PageIntro kicker="Growth Radar" title="Operating exceptions" lede="Each item is computed from the current snapshot. Modelled impact is labelled. Dismissal hides the item; it does not change the underlying deal." />
      {alerts.length > 0 && (
        <div className="mb-4 grid gap-4 lg:grid-cols-2">
          <Panel className="p-5">
            <h2 className="mb-3 text-sm font-semibold">Severity</h2>
            <CountBars rows={["high", "medium", "low"].map((severity) => ({ name: severity, value: alerts.filter((alert) => alert.severity === severity).length }))} />
          </Panel>
          <Panel className="p-5">
            <h2 className="mb-3 text-sm font-semibold">Modelled impact</h2>
            <MoneyBars rows={alerts.filter((alert) => alert.impactInr != null).map((alert) => ({ name: alert.title.replace(/^\d+\s/, "").slice(0, 28), value: alert.impactInr ?? 0 }))} />
          </Panel>
        </div>
      )}
      <div className="space-y-3">
        {alerts.length === 0 && <Panel className="px-5 py-8 text-sm text-muted">Nothing on the radar for this snapshot.</Panel>}
        {alerts.map((alert) => (
          <Panel key={alert.key} className="px-5 py-4">
            <div className="flex flex-wrap items-center gap-2">
              <Chip tone={alert.severity === "high" ? "bad" : alert.severity === "medium" ? "amber" : "neutral"}>{alert.severity}</Chip>
              <Chip tone={alert.confidence === "high" ? "good" : "amber"}>{alert.confidence} confidence</Chip>
              {alert.impactInr != null && <Chip>{inr(alert.impactInr)}</Chip>}
            </div>
            <h2 className="mt-2 text-base font-semibold">{alert.title}</h2>
            <p className="mt-1 text-sm leading-6">{alert.what}</p>
            <p className="mt-1 text-[13px] leading-5 text-muted">{alert.why}</p>
            <p className="mt-2 text-sm">{alert.action}</p>
            {alert.impactNote && <p className="mt-1 text-[12px] text-muted">{alert.impactNote}</p>}
            <p className="mt-1 text-[12px] text-muted">{alert.confidenceReason}</p>
            <ul className="mt-2 flex flex-wrap gap-2 text-[12px]">
              {alert.evidence.map((item) => <li key={`${item.type}-${item.id}`}><Link href={item.type === "opportunity" ? `/pipeline/${item.id}` : item.type === "campaign" ? `/campaigns/${item.id}` : item.type === "brand" ? `/brands/${item.id}` : item.type === "invoice" ? "/cash" : "/tasks"} className="underline decoration-line">{item.label}</Link></li>)}
            </ul>
            <div className="mt-3"><RadarActions alertKey={alert.key} asOf={desk.filters.asOf} readOnly={desk.readOnly} /></div>
          </Panel>
        ))}
      </div>
    </div>
  );
}
