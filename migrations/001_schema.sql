-- FESTRA schema.
-- Layering rule: rows with source_class = 'SOURCE' are the imported workbook and are never
-- updated or deleted. Everything the workspace adds is 'SIMULATED' (seeded demo layer),
-- 'USER' (entered in the app) or 'ASSUMPTION' (model inputs). Demo Reset removes the
-- non-SOURCE layers and re-seeds the simulation; it never touches SOURCE rows.

create table if not exists meta (
  key text primary key,
  value text not null
);

create table if not exists import_audit (
  id serial primary key,
  table_name text not null,
  raw_rows int not null,
  unique_rows int not null,
  duplicate_ids jsonb not null default '[]',
  conflicting_ids jsonb not null default '[]',
  imported_at timestamptz not null default now()
);

create table if not exists team_members (
  member_id text primary key,
  name text not null,
  role text,
  source_class text not null default 'SOURCE',
  created_at timestamptz not null default now()
);

create table if not exists event (
  id int primary key default 1,
  event_name text not null,
  history_start date not null,
  history_end date not null,
  event_starts_at timestamptz not null,
  event_ends_at timestamptz not null,
  timezone text not null,
  currency text not null,
  fictional boolean not null,
  source_class text not null default 'SOURCE'
);

create table if not exists target_versions (
  id serial primary key,
  effective_at timestamptz not null,
  qualified_brands_goal int not null,
  confirmed_partnerships_goal int not null,
  target_version text not null,
  source_class text not null default 'SOURCE'
);

create table if not exists brands (
  brand_id text primary key,
  brand_name text not null,
  industry text not null,
  owner_id text references team_members(member_id),
  created_at timestamptz not null,
  source_class text not null default 'SOURCE',
  recorded_at timestamptz not null default now()
);

create table if not exists contacts (
  contact_id text primary key,
  contact_name text not null,
  job_title text,
  brand_id text not null references brands(brand_id),
  created_at timestamptz not null,
  source_class text not null default 'SOURCE',
  recorded_at timestamptz not null default now()
);
create index if not exists contacts_brand_idx on contacts(brand_id);

create table if not exists campaigns (
  campaign_id text primary key,
  campaign_name text not null,
  channel text not null,
  objective text,
  audience text,
  owner_id text references team_members(member_id),
  planned_start_at timestamptz,
  planned_end_at timestamptz,
  created_at timestamptz not null,
  source_class text not null default 'SOURCE',
  recorded_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Management overlay for every campaign (budget, targets, status, notes). The source
-- workbook carries no sponsor-campaign budgets, so seeded rows are SIMULATED.
create table if not exists campaign_budgets (
  campaign_id text primary key references campaigns(campaign_id) on delete cascade,
  budget_inr int not null default 0,
  target_qualified_brands int,
  target_opportunities int,
  target_confirmed_value_inr int,
  status text not null default 'active',
  owner_id text references team_members(member_id),
  notes text,
  source_class text not null default 'SIMULATED',
  updated_at timestamptz not null default now()
);

create table if not exists campaign_spend (
  spend_id text primary key,
  campaign_id text not null references campaigns(campaign_id) on delete cascade,
  spent_on date not null,
  amount_inr int not null,
  note text,
  source_class text not null default 'SIMULATED',
  created_at timestamptz not null default now()
);
create index if not exists campaign_spend_campaign_idx on campaign_spend(campaign_id, spent_on);

create table if not exists interactions (
  interaction_id text primary key,
  brand_id text not null references brands(brand_id),
  contact_id text references contacts(contact_id),
  campaign_id text references campaigns(campaign_id),
  owner_id text references team_members(member_id),
  channel text,
  event_type text not null,
  outcome text,
  summary text,
  occurred_at timestamptz not null,
  attempt_id text,
  origin_interaction_id text,
  source_class text not null default 'SOURCE',
  recorded_at timestamptz not null default now()
);
create index if not exists interactions_brand_idx on interactions(brand_id, occurred_at);
create index if not exists interactions_campaign_idx on interactions(campaign_id, occurred_at);

create table if not exists qualification_history (
  history_id text primary key,
  seq bigserial,
  brand_id text not null references brands(brand_id),
  qualification_status text not null,
  reason text,
  campaign_id text references campaigns(campaign_id),
  effective_at timestamptz not null,
  source_class text not null default 'SOURCE',
  recorded_at timestamptz not null default now()
);
create index if not exists qualification_history_brand_idx on qualification_history(brand_id, effective_at);

create table if not exists opportunities (
  opportunity_id text primary key,
  opportunity_name text not null,
  brand_id text not null references brands(brand_id),
  primary_contact_id text references contacts(contact_id),
  campaign_id text references campaigns(campaign_id),
  support_type text not null,
  created_at timestamptz not null,
  source_class text not null default 'SOURCE',
  -- workspace overlay (never part of the source record)
  next_action text,
  next_action_due date,
  expected_close_date date,
  recorded_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists opportunities_brand_idx on opportunities(brand_id);

-- Full-state versions. User edits append a new version; nothing is rewritten.
create table if not exists opportunity_history (
  history_id text primary key,
  seq bigserial,
  opportunity_id text not null references opportunities(opportunity_id) on delete cascade,
  stage text not null,
  proposed_value_inr int not null default 0,
  confirmed_value_inr int not null default 0,
  owner_id text references team_members(member_id),
  effective_at timestamptz not null,
  change_note text,
  source_class text not null default 'SOURCE',
  recorded_at timestamptz not null default now()
);
create index if not exists opportunity_history_opp_idx on opportunity_history(opportunity_id, effective_at);

create table if not exists activations (
  activation_id text primary key,
  brand_id text not null references brands(brand_id),
  opportunity_id text not null references opportunities(opportunity_id),
  attendee_campaign_id text not null,
  attendee_campaign_name text,
  activation_note text,
  linked_at timestamptz not null,
  source_class text not null default 'SOURCE'
);

create table if not exists invoices (
  invoice_id text primary key,
  invoice_number text not null,
  opportunity_id text not null references opportunities(opportunity_id) on delete cascade,
  amount_inr int not null check (amount_inr > 0),
  issue_date date not null,
  due_date date not null,
  status text not null default 'issued',
  notes text,
  source_class text not null default 'SIMULATED',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists invoices_opp_idx on invoices(opportunity_id);

create table if not exists payments (
  payment_id text primary key,
  invoice_id text not null references invoices(invoice_id) on delete cascade,
  amount_inr int not null check (amount_inr > 0),
  transaction_type text not null default 'receipt',
  status text not null default 'completed',
  receipt_date date not null,
  method text,
  reference text,
  notes text,
  source_class text not null default 'SIMULATED',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists payments_invoice_idx on payments(invoice_id);

create table if not exists tasks (
  task_id text primary key,
  title text not null,
  description text,
  owner_id text references team_members(member_id),
  brand_id text references brands(brand_id),
  opportunity_id text references opportunities(opportunity_id) on delete set null,
  campaign_id text references campaigns(campaign_id) on delete set null,
  priority text not null default 'medium',
  status text not null default 'not_started',
  due_date date,
  created_date date not null,
  completed_date date,
  notes text,
  origin text not null default 'manual',
  origin_ref text,
  source_class text not null default 'USER',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tasks_owner_idx on tasks(owner_id, status);
create index if not exists tasks_opp_idx on tasks(opportunity_id);

create table if not exists task_comments (
  id bigserial primary key,
  task_id text not null references tasks(task_id) on delete cascade,
  author text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists notes (
  id bigserial primary key,
  entity_type text not null,
  entity_id text not null,
  body text not null,
  author text not null,
  created_at timestamptz not null default now()
);
create index if not exists notes_entity_idx on notes(entity_type, entity_id);

create table if not exists experiments (
  experiment_id text primary key,
  name text not null,
  hypothesis text not null,
  problem_statement text,
  target_audience text,
  intervention text,
  primary_metric text not null,
  secondary_metrics text,
  baseline_rate double precision,
  target_rate double precision,
  success_threshold double precision not null,
  failure_threshold double precision not null,
  min_sample int not null default 20,
  budget_inr int not null default 0,
  owner_id text references team_members(member_id),
  campaign_id text references campaigns(campaign_id) on delete set null,
  start_date date,
  end_date date,
  status text not null default 'planned',
  success_criteria text,
  failure_criteria text,
  results text,
  decision text,
  limitations text,
  source_class text not null default 'USER',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists experiment_observations (
  id bigserial primary key,
  experiment_id text not null references experiments(experiment_id) on delete cascade,
  observed_on date not null,
  exposures int not null check (exposures >= 0),
  conversions int not null check (conversions >= 0),
  note text,
  source_class text not null default 'USER',
  created_at timestamptz not null default now()
);
create index if not exists experiment_observations_exp_idx on experiment_observations(experiment_id, observed_on);

create table if not exists experiment_decisions (
  id bigserial primary key,
  experiment_id text not null references experiments(experiment_id) on delete cascade,
  decision text not null,
  rationale text,
  decided_on date not null,
  evidence jsonb,
  decided_by text not null,
  created_at timestamptz not null default now()
);

create table if not exists goals (
  key text primary key,
  label text not null,
  target_value double precision not null,
  stretch_value double precision,
  deadline date,
  unit text not null default 'inr',
  source_class text not null default 'ASSUMPTION',
  updated_at timestamptz not null default now()
);

create table if not exists forecast_assumptions (
  key text primary key,
  label text not null,
  value jsonb not null,
  source_class text not null default 'ASSUMPTION',
  updated_at timestamptz not null default now()
);

create table if not exists scenario_snapshots (
  scenario_id text primary key,
  name text not null,
  kind text not null default 'custom',
  params jsonb not null,
  results jsonb,
  as_of date,
  notes text,
  source_class text not null default 'USER',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists radar_states (
  alert_key text primary key,
  status text not null,
  snoozed_until date,
  note text,
  updated_at timestamptz not null default now()
);

create table if not exists activity_log (
  id bigserial primary key,
  actor text not null,
  actor_type text not null default 'user',
  action text not null,
  entity_type text not null,
  entity_id text,
  summary text not null,
  detail jsonb,
  created_at timestamptz not null default now()
);
create index if not exists activity_log_entity_idx on activity_log(entity_type, entity_id);
create index if not exists activity_log_created_idx on activity_log(created_at desc);

create table if not exists ai_conversations (
  conversation_id text primary key,
  title text not null,
  model text,
  memory jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists ai_messages (
  id bigserial primary key,
  conversation_id text not null references ai_conversations(conversation_id) on delete cascade,
  role text not null,
  content text not null,
  meta jsonb,
  created_at timestamptz not null default now()
);
create index if not exists ai_messages_conv_idx on ai_messages(conversation_id, id);

create table if not exists ai_action_proposals (
  proposal_id text primary key,
  conversation_id text references ai_conversations(conversation_id) on delete cascade,
  kind text not null,
  title text not null,
  rationale text,
  payload jsonb not null,
  preview jsonb,
  status text not null default 'pending',
  result jsonb,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index if not exists ai_action_proposals_conv_idx on ai_action_proposals(conversation_id);

create table if not exists settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
