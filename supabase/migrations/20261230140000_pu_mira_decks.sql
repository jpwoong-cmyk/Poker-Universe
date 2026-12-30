-- Fire is implicit, including for accounts predating this collection.
create table pokeruniverse.deck_unlocks (
 owner_id uuid not null references pokeruniverse.users(id) on delete cascade,
 deck text not null check (deck in ('harmony','peace','strength','calm')),
 acquired_at timestamptz not null default now(),
 equipped boolean not null default false,
 primary key(owner_id, deck)
);
create unique index one_active_deck on pokeruniverse.deck_unlocks(owner_id) where equipped;
alter table pokeruniverse.deck_unlocks enable row level security;
revoke all on pokeruniverse.deck_unlocks from public,anon,authenticated;

create function pokeruniverse.pu_decks(session_hash text, op text, choice text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 player uuid;
 cost constant int := 100;
begin
 select user_id into player from pokeruniverse.user_sessions
  where token_hash=session_hash and expires_at>now();
 if not found then return '{"error":"Please sign in again.","status":401}'; end if;
 if op in ('buy','equip') then
  if choice is null or choice not in ('fire','harmony','peace','strength','calm') then
   return '{"error":"Invalid deck."}';
  end if;
  -- Serialize with cosmetic purchases using the same wallet row.
  insert into pokeruniverse.player_wallets(user_id) values(player) on conflict do nothing;
  perform 1 from pokeruniverse.player_wallets where user_id=player for update;
  if choice<>'fire' and not exists(select from pokeruniverse.deck_unlocks where owner_id=player and deck=choice) then
   if op='equip' then return '{"error":"Unlock this deck first."}'; end if;
   if (select coalesce(sum(delta),0) from pokeruniverse.credit_ledger where user_id=player)<cost then
    return '{"error":"You need 100 PU Credits to unlock this deck."}';
   end if;
   insert into pokeruniverse.credit_ledger(user_id,event_key,delta,reason)
    values(player,'deck:'||choice,-cost,'Mira · '||initcap(choice)||' deck');
   insert into pokeruniverse.deck_unlocks(owner_id,deck) values(player,choice);
  end if;
  if op='equip' then
   update pokeruniverse.deck_unlocks set equipped=false where owner_id=player and equipped;
   update pokeruniverse.deck_unlocks set equipped=true where owner_id=player and deck=choice;
  end if;
 elsif op is distinct from 'list' then return '{"error":"Unsupported action."}';
 end if;
 return jsonb_build_object(
  'active',coalesce((select deck from pokeruniverse.deck_unlocks where owner_id=player and equipped),'fire'),
  'owned',array['fire']||array(select deck from pokeruniverse.deck_unlocks where owner_id=player order by acquired_at),
  'balance',(select coalesce(sum(delta),0) from pokeruniverse.credit_ledger where user_id=player),
  'price',cost);
end $$;
revoke all on function pokeruniverse.pu_decks(text,text,text) from public,anon,authenticated;
