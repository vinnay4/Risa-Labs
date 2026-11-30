import { notFound } from "next/navigation";
import { CountBars } from "@/components/charts";
import { ExperimentAction, ExperimentForms } from "@/components/editors";
import { PageIntro, Panel } from "@/components/ui";
import { readExperiment } from "@/lib/domain/experiments";
import { pct } from "@/lib/format";
import { load } from "@/lib/load";

export const dynamic = "force-dynamic";

export default async function ExperimentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  const desk = await load(await searchParams);
  const experiment = desk.world.experiments.find((row) => row.id === id);
  if (!experiment) notFound();
  const observations = desk.world.observations.filter((row) => row.experimentId === id);
  const read = readExperiment(experiment, observations);
  const decisions = desk.world.expDecisions.filter((row) => row.experimentId === id);
  return (
    <div>
      <PageIntro kicker={experiment.id} title={experiment.name} lede={experiment.hypothesis} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel className="space-y-3 p-5 text-sm leading-6">
          <p><span className="text-muted">Problem. </span>{experiment.problem}</p>
          <p><span className="text-muted">Audience. </span>{experiment.audience}</p>
          <p><span className="text-muted">Intervention. </span>{experiment.intervention}</p>
          <p><span className="text-muted">Primary metric. </span>{experiment.primaryMetric}</p>
          <p><span className="text-muted">Success. </span>{experiment.successCriteria}</p>
          <p><span className="text-muted">Failure. </span>{experiment.failureCriteria}</p>
          <p><span className="text-muted">Limitation. </span>{experiment.limitations}</p>
        </Panel>
        <Panel className="p-5">
          <p className="text-[11px] uppercase tracking-[0.14em] text-muted">Recommended decision</p>
          <p className="mt-2 text-2xl font-semibold capitalize">{read.recommendation.replaceAll("_", " ")}</p>
          <div className="mt-4">
            <CountBars rows={[
              { name: "Observed", value: read.rate == null ? 0 : Math.round(read.rate * 100) },
              { name: "Success bar", value: Math.round(experiment.successThreshold * 100) },
              { name: "Failure bar", value: Math.round(experiment.failureThreshold * 100) },
            ]} />
          </div>
          <p className="mt-2 text-sm leading-6">{read.reason}</p>
          {read.low != null && read.high != null && <p className="mt-2 text-[12px] text-muted">Wilson interval {pct(read.low)} to {pct(read.high)} at the usual 95% width. This describes the sample. It is not a test against a control.</p>}
          <ul className="mt-3 space-y-1 text-[12px] text-muted">{read.limitations.map((line) => <li key={line}>{line}</li>)}</ul>
          <p className="mt-4 text-[11px] uppercase tracking-[0.14em] text-muted">Observations</p>
          <ul className="mt-2 text-sm">{observations.map((row) => <li key={row.id}>{row.observedOn}: {row.conversions}/{row.exposures}. {row.note}</li>)}{observations.length === 0 && <li className="text-muted">None recorded.</li>}</ul>
          {decisions.length > 0 && <p className="mt-3 text-sm">Human decision: {decisions[decisions.length - 1].decision}. {decisions[decisions.length - 1].rationale}</p>}
          <ExperimentAction recommendation={read.recommendation} campaignId={experiment.campaignId} campaignName={desk.view.campaigns.find((row) => row.id === experiment.campaignId)?.name} budget={desk.view.campaigns.find((row) => row.id === experiment.campaignId)?.budget ?? experiment.budgetInr} experimentName={experiment.name} asOf={desk.filters.asOf} readOnly={desk.readOnly} />
        </Panel>
      </div>
      <Panel className="mt-4 p-5"><ExperimentForms experimentId={experiment.id} asOf={desk.filters.asOf} readOnly={desk.readOnly} /></Panel>
    </div>
  );
}
