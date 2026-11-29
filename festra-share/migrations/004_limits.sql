create table if not exists rate_limits (
  bucket text primary key,
  hits integer not null,
  window_start timestamptz not null
);
