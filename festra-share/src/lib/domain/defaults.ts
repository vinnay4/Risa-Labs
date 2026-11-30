import type { Assumptions, Stage } from "./types";

export const DEFAULT_ASSUMPTIONS: Assumptions = {
  stageProbabilities: {
    prospecting: 0.15,
    contacted: 0.25,
    proposal_sent: 0.4,
    negotiating: 0.55,
    partner_confirmed: 1,
    lost: 0,
    withdrawn: 0,
  },
  // Round planning rate. The ledger's observed collection ratio is shown beside it and is not overwritten by this.
  collectionRate: 0.8,
  outstandingRecovery: 0.7,
  stallDays: { prospecting: 45, contacted: 30, proposal_sent: 21, negotiating: 14 },
  coverageFloor: 2,
  scoreWeights: { industry: 20, audience: 15, seniority: 10, engagement: 20, capacity: 15, maturity: 20 },
  industryFit: {
    "Personal care": 90,
    "Food and beverage": 85,
    "Consumer products": 80,
    Media: 70,
    Mobility: 45,
    Education: 35,
  },
  weeklyOutreachCapacity: 80,
  highValueInr: 100_000,
};

export const STAGE_ORDER: Stage[] = [
  "prospecting",
  "contacted",
  "proposal_sent",
  "negotiating",
  "partner_confirmed",
  "lost",
  "withdrawn",
];

export const RESPONSE_EVENTS = new Set(["replied", "meeting_held", "introduction_received", "web_inbound"]);
export const CONTACT_EVENTS = new Set(["outreach_sent", "introduction_received", "web_inbound"]);
export const POSITIVE_OUTCOMES = new Set(["positive", "interest_submitted"]);
export const PROPOSAL_OR_LATER = new Set(["proposal_sent", "negotiating", "partner_confirmed", "lost", "withdrawn"]);
export const NEGOTIATION_OR_LATER = new Set(["negotiating", "partner_confirmed", "lost", "withdrawn"]);

export const TEAM_ROLES: Record<string, string> = {
  T01: "Partnerships lead",
  T02: "Outbound and inbound",
  T03: "Partnerships",
  T05: "Creator partnerships",
};

/** Planning objectives. They are not figures from the source workbook. */
export const CASH_BASE = 2_500_000;
export const CASH_STRETCH = 3_000_000;
export const CASH_DEADLINE = "2025-04-12";
