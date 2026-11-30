import Link from "next/link";
import { notFound } from "next/navigation";
import { CountBars } from "@/components/charts";
import { NoteForm, QualificationForm } from "@/components/editors";
import { Chip, PageIntro, Panel } from "@/components/ui";
import { scoreBrand } from "@/lib/domain/score";
import { formatDateTime, inr, titleCase } from "@/lib/format";
import { load } from "@/lib/load";

export const dynamic = "force-dynamic";

export default async function BrandPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  const desk = await load(await searchParams);
  const brand = desk.view.brands.find((row) => row.id === id);
  if (!brand) notFound();
  const score = scoreBrand(brand, desk.view.opportunities, desk.view.assumptions, desk.view.asOf);
  const history = desk.world.qualifications.filter((row) => row.brandId === id && row.at <= desk.view.cutoff).sort((a, b) => a.at - b.at);
  const deals = desk.view.opportunities.filter((deal) => deal.brandId === id);
  const touches = desk.world.interactions.filter((row) => row.brandId === id && row.at <= desk.view.cutoff).sort((a, b) => b.at - a.at).slice(0, 12);
  return (
    <div>
      <PageIntro kicker={`${brand.id} · ${brand.industry}`} title={brand.name} lede={`Owner ${brand.ownerName}. ${brand.contacts} contact${brand.contacts === 1 ? "" : "s"}. Latest status ${titleCase(brand.status)}. A second contact is not a second brand.`} />
      <div className="grid gap-4 lg:grid-cols-5">
        <Panel className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between"><p className="text-[11px] uppercase tracking-[0.14em] text-muted">Score</p><Chip tone="assumption">Model</Chip></div>
          <p className="num mt-2 text-4xl">{score.total}</p>
          {score.note && <p className="mt-2 text-[13px] leading-5 text-muted">{score.note}</p>}
          <div className="mt-4"><CountBars rows={score.parts.map((part) => ({ name: part.label, value: part.raw }))} /></div>
          <ul className="mt-4 space-y-3">
            {score.parts.map((part) => (
              <li key={part.key}>
                <div className="flex justify-between text-sm"><span>{part.label}</span><span className="num">{part.raw} × {part.weight}</span></div>
                <p className="text-[12px] leading-5 text-muted">{part.note}</p>
              </li>
            ))}
          </ul>
        </Panel>
        <div className="space-y-4 lg:col-span-3">
          <Panel className="p-5">
            <p className="text-[11px] uppercase tracking-[0.14em] text-muted">Qualification</p>
            <ol className="mt-3 space-y-2 text-sm">
              {history.map((row) => <li key={row.id} className="flex items-start justify-between gap-3"><span><span className="capitalize">{row.status}</span> · {row.reason}<span className="block text-[12px] text-muted">{formatDateTime(row.at)} · {row.sourceClass}</span></span></li>)}
            </ol>
            <div className="mt-4"><QualificationForm brandId={brand.id} status={brand.status} asOf={desk.filters.asOf} readOnly={desk.readOnly} /></div>
          </Panel>
          <Panel className="p-5">
            <p className="text-[11px] uppercase tracking-[0.14em] text-muted">Contacts</p>
            <ul className="mt-2 text-sm">{brand.contactNames.map((contact) => <li key={contact.id}>{contact.name} · {contact.title} · {contact.id}</li>)}</ul>
            <p className="mt-4 text-[11px] uppercase tracking-[0.14em] text-muted">Recent interactions</p>
            <ul className="mt-2 space-y-1 text-[13px] text-muted">{touches.map((row) => <li key={row.id}>{formatDateTime(row.at)} · {row.eventType.replaceAll("_", " ")} · {row.outcome || "no outcome"}</li>)}</ul>
            <p className="mt-4 text-[11px] uppercase tracking-[0.14em] text-muted">Opportunities</p>
            <ul className="mt-2 text-sm">{deals.map((deal) => <li key={deal.id}><Link href={`/pipeline/${deal.id}`} className="underline">{deal.name}</Link> · {deal.stage.replaceAll("_", " ")} · {inr(deal.stage === "partner_confirmed" ? deal.confirmed : deal.proposed)}</li>)}{deals.length === 0 && <li className="text-muted">No opportunity.</li>}</ul>
            <div className="mt-4"><NoteForm entityType="brand" entityId={brand.id} asOf={desk.filters.asOf} readOnly={desk.readOnly} /></div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
