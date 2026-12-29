create table pokeruniverse.classic_tables (
 room_id uuid primary key references pokeruniverse.game_rooms(id) on delete cascade,
 match_id uuid not null unique,
 state jsonb not null,
 changed_at timestamptz not null default clock_timestamp()
);
alter table pokeruniverse.classic_tables enable row level security;
revoke all on pokeruniverse.classic_tables from public,anon,authenticated;
-- End the match even if a departing player rejoins with the same session.
create function pokeruniverse.classic_departure() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 delete from pokeruniverse.classic_tables where room_id=old.room_id
 and state->>'finished'='false';
 return old;
end $$;
revoke all on function pokeruniverse.classic_departure() from public,anon,authenticated;
create trigger classic_departure after delete on pokeruniverse.game_room_players
for each row execute function pokeruniverse.classic_departure();
