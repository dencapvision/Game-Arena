-- Additive migration: Hybrid DISC & Behavioral Telemetry persistence
-- Adds JSONB columns to room_players and game_responses without altering existing RLS policies or queries.

alter table public.room_players
  add column if not exists telemetry jsonb not null default '{}'::jsonb,
  add column if not exists hybrid_profile jsonb not null default '{}'::jsonb,
  add column if not exists disc_test_scores jsonb not null default '{"D":0,"I":0,"S":0,"C":0}'::jsonb;

alter table public.game_responses
  add column if not exists telemetry_snapshot jsonb not null default '{}'::jsonb;
