import type { Experiment, Observation } from "./types";

export interface ExperimentRead {
  exposures: number;
  conversions: number;
  rate: number | null;
  low: number | null;
  high: number | null;
  recommendation: "not_started" | "inconclusive" | "scale" | "iterate" | "stop";
  reason: string;
  limitations: string[];
}

/** Wilson score interval. The right interval for a rate on a small sample; a normal approximation is not. */
export function wilson(successes: number, total: number, z = 1.96): [number, number] {
  if (total <= 0) return [0, 1];
  const p = successes / total;
  const z2 = z * z;
  const denom = 1 + z2 / total;
  const centre = (p + z2 / (2 * total)) / denom;
  const margin = (z * Math.sqrt((p * (1 - p) + z2 / (4 * total)) / total)) / denom;
  return [Math.max(0, centre - margin), Math.min(1, centre + margin)];
}

export function readExperiment(experiment: Experiment, observations: Observation[]): ExperimentRead {
  const exposures = observations.reduce((s, o) => s + o.exposures, 0);
  const conversions = observations.reduce((s, o) => s + Math.min(o.conversions, o.exposures), 0);
  const limitations = [experiment.limitations].filter(Boolean);
  if (exposures === 0) {
    return {
      exposures: 0,
      conversions: 0,
      rate: null,
      low: null,
      high: null,
      recommendation: "not_started",
      reason: "No observations have been recorded, so there is nothing to judge.",
      limitations,
    };
  }
  const rate = conversions / exposures;
  const [low, high] = wilson(conversions, exposures);
  limitations.push("This interval is a description of the sample, not a test against a control group.");
  if (high - low > 0.25) limitations.push("The interval is wider than 25 points. A point estimate would overstate how much we know.");
  if (exposures < experiment.minSample) {
    return {
      exposures,
      conversions,
      rate,
      low,
      high,
      recommendation: "inconclusive",
      reason: `${exposures} exposures are below the minimum of ${experiment.minSample}. The rate is ${pct(rate)}, and the interval is ${pct(low)} to ${pct(high)}. That is not enough to scale, change, or stop.`,
      limitations,
    };
  }
  if (rate >= experiment.successThreshold) {
    return {
      exposures,
      conversions,
      rate,
      low,
      high,
      recommendation: "scale",
      reason: `The rate ${pct(rate)} is at or above the success threshold of ${pct(experiment.successThreshold)}, and the sample meets the minimum of ${experiment.minSample}.`,
      limitations,
    };
  }
  if (rate <= experiment.failureThreshold) {
    return {
      exposures,
      conversions,
      rate,
      low,
      high,
      recommendation: "stop",
      reason: `The rate ${pct(rate)} is at or below the failure threshold of ${pct(experiment.failureThreshold)} after ${exposures} exposures.`,
      limitations,
    };
  }
  return {
    exposures,
    conversions,
    rate,
    low,
    high,
    recommendation: "iterate",
    reason: `The rate ${pct(rate)} sits between the failure threshold (${pct(experiment.failureThreshold)}) and the success threshold (${pct(experiment.successThreshold)}).`,
    limitations,
  };
}

function pct(value: number): string {
  return `${Math.round(value * 100)}%`;
}
