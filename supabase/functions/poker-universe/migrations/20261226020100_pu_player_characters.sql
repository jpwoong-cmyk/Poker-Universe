-- Isolated Poker Universe character identity; no shared project settings.
create table if not exists pokeruniverse.player_characters (
 user_id uuid primary key references pokeruniverse.users(id) on delete cascade,
 appearance jsonb not null check (jsonb_typeof(appearance) = 'object'),
 created_at timestamptz not null default now()
);
alter table pokeruniverse.player_characters enable row level security;
revoke all on pokeruniverse.player_characters from public, anon, authenticated, service_role;
