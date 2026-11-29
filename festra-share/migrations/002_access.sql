alter table ai_conversations add column if not exists owner_sub text not null default '';
create index if not exists ai_conversations_owner_idx on ai_conversations (owner_sub);

create table if not exists viewer_prefs (
  owner_sub text primary key,
  model text,
  gemini_consent boolean not null default false,
  updated_at timestamptz not null default now()
);
