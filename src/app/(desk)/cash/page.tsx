import { Mix, MoneyBars } from "@/components/charts";
import { DeleteInvoice, InvoiceForm, PaymentForm } from "@/components/editors";
import { Chip, Kpi, PageIntro, Panel, PanelHead } from "@/components/ui";
import { settle } from "@/lib/domain/view";
import { inr, num } from "@/lib/format";
import { load } from "@/lib/load";

export const dynamic = "force-dynamic";

export default async function CashPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const desk = await load(await searchParams);
  const t = desk.view.totals;
  const rows = desk.world.invoices.map((invoice) => {
    const deal = desk.view.opportunities.find((row) => row.id === invoice.opportunityId);
    const money = settle(invoice, desk.world.payments, desk.view.asOf);
    return { invoice, deal, money };
  }).filter((row) => row.invoice.issueDate <= desk.view.asOf || row.invoice.status === "draft");
  const cashDeals = desk.view.opportunities.filter((deal) => deal.stage === "partner_confirmed" && deal.support === "cash");
  return (
    <div>
      <PageIntro kicker="Cash control" title="Contract, invoice and collection" lede="Contracted cash is a source figure. In-kind is recorded separately and is not cash. Invoiced, collected, outstanding and overdue are taken from the simulated ledger. The source workbook contains no bank receipts." />
      <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi label="Contracted cash" value={inr(t.contractedCash)} tag="SOURCE" note={`${num(t.confirmedCashDeals)} deals.`} />
        <Kpi label="Contracted in-kind" value={inr(t.contractedInKind)} tag="SOURCE" note={`${num(t.confirmedInKindDeals)} deals. Not invoiced.`} />
        <Kpi label="Invoiced" value={inr(t.invoiced)} tag="SIMULATED" note="Issued invoices. Drafts and cancellations are out." />
        <Kpi label="Collected" value={inr(t.collected)} tag="SIMULATED" note="Completed payments only. Failed attempts are excluded." />
        <Kpi label="Outstanding" value={inr(t.outstanding)} tag="SIMULATED" note="Invoiced minus valid payments." />
        <Kpi label="Overdue" value={inr(t.overdue)} tag="SIMULATED" tone={t.overdue ? "bad" : "good"} note="Outstanding past the due date, on this snapshot." />
      </div>
      <Panel className="mt-4 p-5">
        <PanelHead kicker="Composition" title="Cash stocks" />
        <div className="grid gap-4 lg:grid-cols-2">
          <MoneyBars rows={[{ name: "Contracted", value: t.contractedCash }, { name: "Invoiced", value: t.invoiced }, { name: "Collected", value: t.collected }, { name: "Outstanding", value: t.outstanding }, { name: "Overdue", value: t.overdue }, { name: "In-kind", value: t.contractedInKind }]} />
          <Mix money rows={[{ name: "Collected", value: t.collected }, { name: "Outstanding", value: t.outstanding }, { name: "In-kind", value: t.contractedInKind }]} />
        </div>
      </Panel>
      <Panel className="mt-4">
        <PanelHead kicker="Ledger" title="Invoices" action={<Chip tone="simulated">Not a bank export</Chip>} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="text-[11px] uppercase tracking-[0.12em] text-muted"><tr><th className="px-5 py-2">Invoice</th><th className="px-3 py-2">Deal</th><th className="px-3 py-2">Amount</th><th className="px-3 py-2">Collected</th><th className="px-3 py-2">Outstanding</th><th className="px-3 py-2">Class</th><th className="px-3 py-2" /></tr></thead>
            <tbody>
              {rows.map(({ invoice, deal, money }) => (
                <tr key={invoice.id} className="border-t border-line align-top">
                  <td className="px-5 py-3">{invoice.number}<p className="text-[11px] text-muted">{invoice.status} · due {invoice.dueDate}</p></td>
                  <td className="px-3 py-3">{deal?.brandName ?? invoice.opportunityId}</td>
                  <td className="num px-3 py-3">{inr(invoice.amount)}</td>
                  <td className="num px-3 py-3">{inr(money.collected)}</td>
                  <td className="num px-3 py-3">{inr(money.outstanding)}{money.overdue > 0 && <p className="text-[11px] text-bad">overdue</p>}</td>
                  <td className="px-3 py-3"><Chip tone={invoice.sourceClass === "USER" ? "user" : "simulated"}>{invoice.sourceClass}</Chip></td>
                  <td className="px-3 py-3">
                    {invoice.status === "issued" && money.outstanding > 0 && <PaymentForm invoiceId={invoice.id} asOf={desk.filters.asOf} readOnly={desk.readOnly} />}
                    {invoice.sourceClass !== "SOURCE" && <DeleteInvoice id={invoice.id} asOf={desk.filters.asOf} readOnly={desk.readOnly} />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel className="mt-4 p-5">
        <p className="text-sm font-semibold">Add an invoice</p>
        <p className="mb-3 mt-1 text-[12px] leading-5 text-muted">Only a confirmed cash partnership can be invoiced. In-kind is rejected. The row is marked USER.</p>
        <InvoiceForm opportunities={cashDeals.map((deal) => ({ id: deal.id, name: `${deal.brandName} · ${inr(deal.confirmed)}` }))} asOf={desk.filters.asOf} readOnly={desk.readOnly} />
      </Panel>
    </div>
  );
}
