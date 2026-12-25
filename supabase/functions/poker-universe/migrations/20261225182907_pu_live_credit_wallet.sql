-- Poker Universe only. Wallet balances derive from the private ledger.
create table pokeruniverse.player_wallets (
  user_id uuid primary key references pokeruniverse.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table pokeruniverse.credit_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references pokeruniverse.player_wallets(user_id) on delete cascade,
  event_key text not null check (char_length(event_key) between 1 and 160),
  delta integer not null check (delta between -1000000 and 1000000 and delta <> 0),
  reason text not null check (char_length(reason) between 1 and 160),
  created_at timestamptz not null default now(),
  unique (user_id, event_key)
);
create index credit_ledger_user_recent_idx on pokeruniverse.credit_ledger(user_id, created_at desc, id);
alter table pokeruniverse.player_wallets enable row level security;
alter table pokeruniverse.credit_ledger enable row level security;
revoke all on pokeruniverse.player_wallets, pokeruniverse.credit_ledger from public, anon, authenticated, service_role;
-- Existing accounts start at zero (no credits imported from the prototype).
insert into pokeruniverse.player_wallets(user_id) select id from pokeruniverse.users on conflict do nothing;
