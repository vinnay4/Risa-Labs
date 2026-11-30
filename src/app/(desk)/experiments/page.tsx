import Link from "next/link";
import { CountBars } from "@/components/charts";
import { PageIntro, Panel } from "@/components/ui";
import { readExperiment } from "@/lib/domain/experiments";
import { pct } from "@/lib/format";
import { load } from "@/lib/load";

export const dynamic = "force-dynamic";

export default async function ExperimentsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const desk = await load(await searchParams);
  return (
    <div>
      <PageIntro kicker="Experiments" title="Test design and decisions" lede="Each test states a hypothesis, a minimum sample, and a rule to scale, iterate or stop. Intervals use Wilson's method. An observational baseline is not treated as a controlled result. The recommended decision and any recorded human decision are stored separately." />
      <Panel className="mb-4 p-5">
        <h2 className="mb-3 text-sm font-semibold">Observed rate, percentage points</h2>
        <CountBars rows={desk.world.experiments.map((experiment) => {
          const read = readExperiment(experiment, desk.world.observations.filter((row) => row.experimentId === experiment.id));
          return { name: experiment.name, value: read.rate == null ? 0 : Math.round(read.rate * 100) };
        })} />
      </Panel>
      <div className="grid gap-3 lg:grid-cols-2">
        {desk.world.experiments.map((experiment) => {
          const read = readExperiment(experiment, desk.world.observations.filter((row) => row.experimentId === experiment.id));
          return (
            <Panel key={experiment.id} className="p-5">
              <p className="text-[11px] uppercase tracking-[0.14em] text-muted">{experiment.id} · {experiment.status}</p>
              <h2 className="mt-1 text-lg font-semibold"><Link href={`/experiments/${experiment.id}`}>{experiment.name}</Link></h2>
              <p className="mt-2 text-sm leading-6">{experiment.hypothesis}</p>
              <p className="mt-3 text-sm"><span className="font-semibold capitalize">{read.recommendation.replaceAll("_", " ")}</span>{read.rate == null ? "" : ` · ${pct(read.rate)} on ${read.exposures}`}{read.low != null && read.high != null ? ` · interval ${pct(read.low)} to ${pct(read.high)}` : ""}</p>
              <p className="mt-1 text-[12px] leading-5 text-muted">{read.reason}</p>
            </Panel>
          );
        })}
      </div>
    </div>
  );
}
