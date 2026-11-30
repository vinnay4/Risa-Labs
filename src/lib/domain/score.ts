import type { Assumptions } from "./types";
import { daysBetween, kolkataDate } from "./time";
import type { ResolvedBrand, ResolvedOpp } from "./view";
import { OPEN_STAGES } from "./types";

export interface ScorePart {
  key: string;
  label: string;
  raw: number;
  weight: number;
  contribution: number;
  note: string;
}

export interface BrandScore {
  total: number;
  parts: ScorePart[];
  note: string | null;
}

const MATURITY: Record<string, number> = {
  partner_confirmed: 100,
  negotiating: 78,
  proposal_sent: 60,
  contacted: 42,
  prospecting: 28,
  lost: 8,
  withdrawn: 5,
};

const SENIORITY: Record<string, number> = {
  "Brand Marketing Lead": 78,
  "Partnerships Manager": 62,
};

/** A prioritisation aid. Every input is shown. It is not a probability and not a ranking the data "discovered". */
export function scoreBrand(brand: ResolvedBrand, opps: ResolvedOpp[], assumptions: Assumptions, asOf: string): BrandScore {
  const weights = assumptions.scoreWeights;
  const fit = assumptions.industryFit[brand.industry] ?? 40;
  const titles = brand.contactNames.map((c) => SENIORITY[c.title] ?? 50);
  const seniority = titles.length ? Math.min(100, Math.max(...titles) + (brand.contacts >= 2 ? 8 : 0)) : 35;
  let engagement = 0;
  if (brand.meetings > 0) engagement += 40;
  if (brand.positive) engagement += 30;
  else if (brand.responded) engagement += 12;
  if (brand.lastInteractionAt) {
    const age = daysBetween(kolkataDate(brand.lastInteractionAt), asOf);
    if (age <= 14) engagement += 15;
    else if (age <= 30) engagement += 8;
    else if (age > 60) engagement -= 10;
  }
  engagement = clamp(engagement);
  const audience = clamp(fit * 0.55 + (brand.meetings ? 25 : brand.positive ? 18 : brand.responded ? 8 : 0));
  const capacity = brand.proposed > 0 ? clamp(30 + brand.proposed / 2500) : clamp(fit * 0.45);
  const best = opps.filter((o) => o.brandId === brand.id).sort((a, b) => (MATURITY[b.stage] ?? 0) - (MATURITY[a.stage] ?? 0) || b.proposed - a.proposed)[0];
  const maturity = best ? MATURITY[best.stage] ?? 0 : 0;
  const open = opps.some((o) => o.brandId === brand.id && OPEN_STAGES.includes(o.stage));

  const parts: Omit<ScorePart, "contribution" | "weight">[] = [
    { key: "industry", label: "Industry fit", raw: fit, note: `${brand.industry} is a workspace assumption about festival-sponsor fit, not a measured conversion.` },
    { key: "audience", label: "Audience relevance", raw: Math.round(audience), note: "Industry fit, plus a lift when the brand has actually talked to us." },
    { key: "seniority", label: "Contact seniority", raw: Math.round(seniority), note: titles.length ? `Best title on file: ${brand.contactNames.map((c) => c.title).join(", ")}.` : "No contact on file." },
    { key: "engagement", label: "Historical engagement", raw: Math.round(engagement), note: `${brand.meetings} meetings, ${brand.positive ? "a positive reply" : brand.responded ? "a response" : "no response"} recorded.` },
    { key: "capacity", label: "Estimated capacity", raw: Math.round(capacity), note: brand.proposed > 0 ? `Based on ${brand.proposed.toLocaleString("en-IN")} proposed across this brand's opportunities.` : "No proposed value yet, so this falls back to the industry assumption." },
    { key: "maturity", label: "Opportunity maturity", raw: maturity, note: best ? `Furthest live or closed stage: ${best.stage.replaceAll("_", " ")}${open ? "" : ""}.` : "No opportunity." },
  ];

  const sum = Object.values(weights).reduce((s, w) => s + w, 0) || 1;
  let scored: ScorePart[] = parts.map((part) => {
    const weight = weights[part.key as keyof typeof weights] ?? 0;
    return { ...part, weight, contribution: (part.raw * weight) / sum };
  });
  let total = scored.reduce((s, p) => s + p.contribution, 0);
  let note: string | null = null;
  if (brand.status === "unqualified") {
    total = Math.min(total, 20);
    note = "Unqualified brands are capped at 20. The cap is a rule, not a measurement.";
  } else if (brand.status === "dormant") {
    total *= 0.55;
    note = "Dormant brands are multiplied by 0.55. Silence is being penalised on purpose.";
  }
  total = Math.round(total);
  scored = scored.map((p) => ({ ...p, contribution: Math.round(p.contribution * 10) / 10 }));
  return { total, parts: scored, note };
}

function clamp(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}
