-- OKFL — pregame projection history, used to measure how accurate each source really is.
-- Safe to run repeatedly. Changes no existing table.

create table if not exists public.forecast_snapshots (
  season integer not null,
  week integer not null check (week between 1 and 18),
  player_id text not null,
  player_name text not null,
  position text,
  nfl_team text,
  franchise_id text not null,
  starter boolean not null default false,
  injury text,
  blended numeric not null,
  sleeper numeric,
  espn numeric,
  sleeper_weight numeric,
  source text not null default '',
  kickoff timestamptz not null,
  captured_at timestamptz not null default now(),
  primary key (season,week,player_id)
);
alter table public.forecast_snapshots enable row level security;
-- Only server routes read or write this table, so it has no public policies.
