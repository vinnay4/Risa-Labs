export const STAGES = [
  "prospecting",
  "contacted",
  "proposal_sent",
  "negotiating",
  "partner_confirmed",
  "lost",
  "withdrawn",
] as const;

export type Stage = (typeof STAGES)[number];

export const OPEN_STAGES: Stage[] = ["prospecting", "contacted", "proposal_sent", "negotiating"];

export const STAGE_LABEL: Record<Stage, string> = {
  prospecting: "Prospecting",
  contacted: "Contacted",
  proposal_sent: "Proposal sent",
  negotiating: "Negotiating",
  partner_confirmed: "Partner confirmed",
  lost: "Lost",
  withdrawn: "Withdrawn",
};

export const QUALIFICATIONS = ["unreviewed", "engaged", "qualified", "unqualified", "dormant"] as const;
export type Qualification = (typeof QUALIFICATIONS)[number];

export const QUAL_LABEL: Record<Qualification, string> = {
  unreviewed: "Unreviewed",
  engaged: "Engaged",
  qualified: "Qualified",
  unqualified: "Unqualified",
  dormant: "Dormant",
};

export type SourceClass = "SOURCE" | "SIMULATED" | "USER" | "ASSUMPTION";

export interface Filters {
  asOf: string;
  campaignId: string;
  industry: string;
  ownerId: string;
  support: string;
  stage: string;
  from: string;
  to: string;
}

export interface Member {
  id: string;
  name: string;
  role: string;
}

export interface EventInfo {
  name: string;
  historyStart: string;
  historyEnd: string;
  startsAt: number;
  endsAt: number;
  timezone: string;
  currency: string;
}

export interface TargetVersion {
  at: number;
  qualified: number;
  partnerships: number;
  label: string;
  sourceClass: SourceClass;
}

export interface Brand {
  id: string;
  name: string;
  industry: string;
  ownerId: string;
  createdAt: number;
  sourceClass: SourceClass;
}

export interface Contact {
  id: string;
  name: string;
  title: string;
  brandId: string;
  createdAt: number;
  sourceClass: SourceClass;
}

export interface Campaign {
  id: string;
  name: string;
  channel: string;
  objective: string;
  audience: string;
  ownerId: string;
  plannedStart: number;
  plannedEnd: number;
  createdAt: number;
  sourceClass: SourceClass;
}

export interface Budget {
  campaignId: string;
  budgetInr: number;
  targetQualified: number | null;
  targetOpportunities: number | null;
  targetValue: number | null;
  status: "draft" | "active" | "paused" | "archived";
  ownerId: string | null;
  notes: string;
  sourceClass: SourceClass;
}

export interface Spend {
  id: string;
  campaignId: string;
  spentOn: string;
  amount: number;
  note: string;
  sourceClass: SourceClass;
}

export interface Interaction {
  id: string;
  brandId: string;
  contactId: string | null;
  campaignId: string | null;
  ownerId: string | null;
  channel: string;
  eventType: string;
  outcome: string;
  summary: string;
  at: number;
  attemptId: string | null;
  originId: string | null;
  sourceClass: SourceClass;
}

export interface QualificationRow {
  id: string;
  seq: number;
  brandId: string;
  status: Qualification;
  reason: string;
  campaignId: string | null;
  at: number;
  sourceClass: SourceClass;
}

export interface Opportunity {
  id: string;
  name: string;
  brandId: string;
  contactId: string | null;
  campaignId: string | null;
  support: "cash" | "in_kind";
  createdAt: number;
  sourceClass: SourceClass;
  nextAction: string | null;
  nextActionDue: string | null;
  expectedClose: string | null;
}

export interface HistoryRow {
  id: string;
  seq: number;
  opportunityId: string;
  stage: Stage;
  proposed: number;
  confirmed: number;
  ownerId: string | null;
  at: number;
  note: string | null;
  sourceClass: SourceClass;
}

export interface Activation {
  id: string;
  brandId: string;
  opportunityId: string;
  attendeeCampaignId: string;
  attendeeCampaignName: string;
  note: string;
  at: number;
  sourceClass: SourceClass;
}

export interface Invoice {
  id: string;
  number: string;
  opportunityId: string;
  amount: number;
  issueDate: string;
  dueDate: string;
  status: "draft" | "issued" | "cancelled";
  notes: string;
  sourceClass: SourceClass;
}

export interface Payment {
  id: string;
  invoiceId: string;
  amount: number;
  type: string;
  status: "completed" | "failed" | "pending";
  receiptDate: string;
  method: string;
  reference: string;
  notes: string;
  sourceClass: SourceClass;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  ownerId: string | null;
  brandId: string | null;
  opportunityId: string | null;
  campaignId: string | null;
  priority: "low" | "medium" | "high";
  status: "not_started" | "in_progress" | "blocked" | "completed";
  due: string | null;
  created: string;
  completed: string | null;
  notes: string;
  origin: string;
  sourceClass: SourceClass;
}

export interface TaskComment {
  id: number;
  taskId: string;
  author: string;
  body: string;
  at: number;
}

export interface Experiment {
  id: string;
  name: string;
  hypothesis: string;
  problem: string;
  audience: string;
  intervention: string;
  primaryMetric: string;
  secondaryMetrics: string;
  baselineRate: number | null;
  targetRate: number | null;
  successThreshold: number;
  failureThreshold: number;
  minSample: number;
  budgetInr: number;
  ownerId: string | null;
  campaignId: string | null;
  startDate: string | null;
  endDate: string | null;
  status: "planned" | "running" | "observing" | "decided" | "stopped";
  successCriteria: string;
  failureCriteria: string;
  results: string;
  decision: string | null;
  limitations: string;
  sourceClass: SourceClass;
}

export interface Observation {
  id: number;
  experimentId: string;
  observedOn: string;
  exposures: number;
  conversions: number;
  note: string;
  sourceClass: SourceClass;
}

export interface ExpDecision {
  id: number;
  experimentId: string;
  decision: string;
  rationale: string;
  decidedOn: string;
  decidedBy: string;
}

export interface Assumptions {
  stageProbabilities: Record<Stage, number>;
  collectionRate: number;
  outstandingRecovery: number;
  stallDays: Record<"prospecting" | "contacted" | "proposal_sent" | "negotiating", number>;
  coverageFloor: number;
  scoreWeights: Record<"industry" | "audience" | "seniority" | "engagement" | "capacity" | "maturity", number>;
  industryFit: Record<string, number>;
  weeklyOutreachCapacity: number;
  highValueInr: number;
}

export interface Goal {
  key: string;
  label: string;
  target: number;
  stretch: number | null;
  deadline: string | null;
  unit: string;
  sourceClass: SourceClass;
}

export interface RadarState {
  key: string;
  status: "open" | "resolved" | "dismissed" | "snoozed";
  snoozedUntil: string | null;
  note: string;
}

export interface World {
  event: EventInfo;
  team: Member[];
  targets: TargetVersion[];
  brands: Brand[];
  contacts: Contact[];
  campaigns: Campaign[];
  budgets: Budget[];
  spends: Spend[];
  interactions: Interaction[];
  qualifications: QualificationRow[];
  opportunities: Opportunity[];
  history: HistoryRow[];
  activations: Activation[];
  invoices: Invoice[];
  payments: Payment[];
  tasks: Task[];
  comments: TaskComment[];
  experiments: Experiment[];
  observations: Observation[];
  expDecisions: ExpDecision[];
  assumptions: Assumptions;
  goals: Goal[];
  radar: RadarState[];
  importAudit: { table: string; raw: number; unique: number; duplicateIds: string[] }[];
}

export const EMPTY_FILTERS = (asOf: string): Filters => ({
  asOf,
  campaignId: "",
  industry: "",
  ownerId: "",
  support: "",
  stage: "",
  from: "",
  to: "",
});
