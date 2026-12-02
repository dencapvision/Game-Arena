-- Game Arena Schema: 500-player live lobby, leaderboard, and response tracking
-- Supports anonymous/guest join via room_pin and Supabase Realtime subscriptions.

-- 1. game_rooms
create table if not exists public.game_rooms (
  id uuid primary key default gen_random_uuid(),
  room_pin text not null unique,
  status text not null default 'waiting'
    check (status in ('waiting', 'active', 'paused', 'finished')),
  host_id text not null,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_game_rooms_pin_length check (char_length(room_pin) = 6)
);

-- Keep updated_at current on every room update
create or replace function public.set_game_rooms_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_game_rooms_updated_at on public.game_rooms;
create trigger trg_game_rooms_updated_at
  before update on public.game_rooms
  for each row
  execute function public.set_game_rooms_updated_at();

-- 2. room_players
create table if not exists public.room_players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.game_rooms(id) on delete cascade,
  nickname text not null,
  team_color text not null,
  avatar text not null,
  score integer not null default 0,
  joined_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  constraint uq_room_players_room_nickname unique (room_id, nickname)
);

-- Fast 500-player leaderboard & room lookup indexes
create index if not exists idx_room_players_room_score
  on public.room_players (room_id, score desc);

create index if not exists idx_room_players_room_id
  on public.room_players (room_id);

-- 3. game_responses
create table if not exists public.game_responses (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.game_rooms(id) on delete cascade,
  player_id uuid not null references public.room_players(id) on delete cascade,
  question_index integer not null default 0,
  answer_payload jsonb not null default '{}'::jsonb,
  points_awarded integer not null default 0,
  response_time_ms integer,
  created_at timestamptz not null default now()
);

create index if not exists idx_game_responses_room_question
  on public.game_responses (room_id, question_index);

create index if not exists idx_game_responses_player_id
  on public.game_responses (player_id);

-- 4. Row Level Security (RLS)
alter table public.game_rooms enable row level security;
alter table public.room_players enable row level security;
alter table public.game_responses enable row level security;

-- Ensure anon and authenticated roles have table privileges
grant select, insert, update, delete on public.game_rooms to anon, authenticated;
grant select, insert, update, delete on public.room_players to anon, authenticated;
grant select, insert, update, delete on public.game_responses to anon, authenticated;

-- game_rooms policies (guests can look up by room_pin, hosts can create/manage)
drop policy if exists "game_rooms_select_all" on public.game_rooms;
create policy "game_rooms_select_all"
  on public.game_rooms
  for select
  to anon, authenticated
  using (true);

drop policy if exists "game_rooms_insert_anon_auth" on public.game_rooms;
create policy "game_rooms_insert_anon_auth"
  on public.game_rooms
  for insert
  to anon, authenticated
  with check (
    char_length(room_pin) = 6
    and char_length(trim(host_id)) > 0
  );

drop policy if exists "game_rooms_update_anon_auth" on public.game_rooms;
create policy "game_rooms_update_anon_auth"
  on public.game_rooms
  for update
  to anon, authenticated
  using (true)
  with check (status in ('waiting', 'active', 'paused', 'finished'));

-- room_players policies (anonymous/guest join into non-finished rooms, score & heartbeat updates)
drop policy if exists "room_players_select_all" on public.room_players;
create policy "room_players_select_all"
  on public.room_players
  for select
  to anon, authenticated
  using (true);

drop policy if exists "room_players_insert_joinable_room" on public.room_players;
create policy "room_players_insert_joinable_room"
  on public.room_players
  for insert
  to anon, authenticated
  with check (
    char_length(trim(nickname)) > 0
    and exists (
      select 1
      from public.game_rooms r
      where r.id = room_id
        and r.status in ('waiting', 'active', 'paused')
    )
  );

drop policy if exists "room_players_update_anon_auth" on public.room_players;
create policy "room_players_update_anon_auth"
  on public.room_players
  for update
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "room_players_delete_anon_auth" on public.room_players;
create policy "room_players_delete_anon_auth"
  on public.room_players
  for delete
  to anon, authenticated
  using (true);

-- game_responses policies (players submit responses in active/waiting rooms)
drop policy if exists "game_responses_select_all" on public.game_responses;
create policy "game_responses_select_all"
  on public.game_responses
  for select
  to anon, authenticated
  using (true);

drop policy if exists "game_responses_insert_valid_player" on public.game_responses;
create policy "game_responses_insert_valid_player"
  on public.game_responses
  for insert
  to anon, authenticated
  with check (
    exists (
      select 1
      from public.room_players p
      join public.game_rooms r on r.id = p.room_id
      where p.id = player_id
        and p.room_id = room_id
        and r.status in ('waiting', 'active')
    )
  );

drop policy if exists "game_responses_update_anon_auth" on public.game_responses;
create policy "game_responses_update_anon_auth"
  on public.game_responses
  for update
  to anon, authenticated
  using (true)
  with check (true);

-- 5. Enable Supabase Realtime publication
alter table public.game_rooms replica identity full;
alter table public.room_players replica identity full;
alter table public.game_responses replica identity full;

alter publication supabase_realtime add table public.game_rooms, public.room_players, public.game_responses;
