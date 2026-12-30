create or replace function pokeruniverse.pu_decks(session_hash text, op text, choice text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 player uuid;
 prices constant jsonb := '{"fire":0,"harmony":100,"peace":100,"strength":100,"calm":150}';
 labels constant jsonb := '{"fire":"Heart Rush","harmony":"In Sync","peace":"Easy Breeze","strength":"Steady Nerve","calm":"Midnight Hush"}';
 cost int;
begin
 select user_id into player from pokeruniverse.user_sessions
  where token_hash=session_hash and expires_at>now();
 if not found then return '{"error":"Please sign in again.","status":401}'; end if;
 if op in ('buy','equip') then
  -- A cached shop offering Calm for 100 must never charge 150.
  if op='buy' and choice='calm' then
   return '{"error":"Midnight Hush now costs 150 PU. Reload the page before purchasing."}';
  end if;
  if op='buy' and choice='calm:150' then choice:='calm'; end if;
  cost:=(prices->>choice)::int;
  if choice is null or choice not in ('fire','harmony','peace','strength','calm') then
   return '{"error":"Invalid deck."}';
  end if;
  -- Serialize with cosmetic purchases using the same wallet row.
  insert into pokeruniverse.player_wallets(user_id) values(player) on conflict do nothing;
  perform 1 from pokeruniverse.player_wallets where user_id=player for update;
  if choice<>'fire' and not exists(select from pokeruniverse.deck_unlocks where owner_id=player and deck=choice) then
   if op='equip' then return '{"error":"Unlock this deck first."}'; end if;
   if (select coalesce(sum(delta),0) from pokeruniverse.credit_ledger where user_id=player)<cost then
    return jsonb_build_object('error','You need '||cost||' PU Credits to unlock this deck.');
   end if;
   insert into pokeruniverse.credit_ledger(user_id,event_key,delta,reason)
    values(player,'deck:'||choice,-cost,'Mira · '||(labels->>choice)||' deck');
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
  'prices',prices,'price',100);
end $$;
revoke all on function pokeruniverse.pu_decks(text,text,text) from public,anon,authenticated;
