create table pokeruniverse.verified_duels (
 user_id uuid references pokeruniverse.users(id) on delete cascade,
 game text not null check(game in ('war','black-or-red')),
 match_id uuid not null unique,
 revision int not null default 0,
 state jsonb not null,
 response jsonb not null,
 updated_at timestamptz not null default clock_timestamp(),
 primary key(user_id,game)
);
alter table pokeruniverse.verified_duels enable row level security;
revoke all on pokeruniverse.verified_duels from public,anon,authenticated;
