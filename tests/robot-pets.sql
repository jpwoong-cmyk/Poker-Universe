-- Self-contained smoke test, rolls back the temporary account and every draw.
do $test$
declare
 u uuid:=gen_random_uuid(); payload jsonb; res jsonb; state jsonb; n int;
begin
 begin
  insert into pokeruniverse.users(id,username) values (u,'qatest'||left(replace(u::text,'-',''),12));
  insert into pokeruniverse.player_characters(user_id,appearance) values (u,'{"build":"broad","body":"body-light","hair":"hair-short","top":"top-white","bottom":"bottom-denim","shoes":"shoes-normal"}');
  payload:=jsonb_build_object('action','draw','pool','robot','pool_version','7','expected_price',1000,'request_id',gen_random_uuid());
  begin
   perform pokeruniverse.pu_cosmetic_action(u,payload);
   raise exception 'Empty wallet accepted';
  exception when raise_exception then if SQLERRM <> 'Not enough PU Credits.' then raise; end if; end;
  insert into pokeruniverse.player_wallets(user_id) values(u) on conflict do nothing;
  insert into pokeruniverse.credit_ledger(user_id,event_key,delta,reason) values(u,'test:'||u,10000,'Transient QA fixture');
  begin
   perform pokeruniverse.pu_cosmetic_action(u,payload||'{"expected_price":1}');
   raise exception 'Wrong price accepted';
  exception when raise_exception then if SQLERRM <> 'Price changed. Reopen the shop.' then raise; end if; end;
  begin
   perform pokeruniverse.pu_cosmetic_action(u,payload-'pool_version');
   raise exception 'Stale draw accepted';
  exception when raise_exception then if SQLERRM not like 'PETS odds changed%' then raise; end if; end;
  for n in 1..8 loop
   payload:=payload||jsonb_build_object('request_id',gen_random_uuid());
   res:=pokeruniverse.pu_cosmetic_action(u,payload);
   if pokeruniverse.pu_cosmetic_action(u,payload) is distinct from res then raise exception 'Replay mismatch'; end if;
   if n=1 and (res->>'expires_at')::timestamptz is distinct from now()+interval '720 hours' then raise exception 'Wrong expiry';end if;
  end loop;
  if (select sum(expires_at-now()) from pokeruniverse.player_inventory where owner_id=u) is distinct from interval '5760 hours'
    or (select count(*) from pokeruniverse.player_inventory where owner_id=u and expires_at is not null)>7
    or (select sum(delta) from pokeruniverse.credit_ledger where user_id=u)<>2000 then raise exception 'Stack or balance mismatch';end if;
  payload:=jsonb_build_object('action','equip','instance_id',res->>'instance_id','request_id',gen_random_uuid());
  perform pokeruniverse.pu_cosmetic_action(u,payload);
  state:=pokeruniverse.pu_cosmetic_action(u,'{"action":"get"}');
  if state#>>'{look,pet}' is distinct from split_part(res->>'key','/',2) then raise exception 'Missing companion';end if;
  update pokeruniverse.player_inventory set expires_at=now()-interval '1 minute' where owner_id=u and expires_at is not null;
  state:=pokeruniverse.pu_cosmetic_action(u,'{"action":"get"}');
  if state->'look' ? 'pet' or exists(select 1 from jsonb_array_elements(state->'inventory') j where j->>'key' like 'shared/robot-%') then raise exception 'Expired pet visible';end if;
  begin
   perform pokeruniverse.pu_cosmetic_action(u,payload||jsonb_build_object('request_id',gen_random_uuid()));
   raise exception 'Expired pet equipped';
  exception when raise_exception then if SQLERRM <> 'Item not owned or expired.' then raise; end if; end;
  perform pokeruniverse.pu_cosmetic_action(u,jsonb_build_object('action','draw','pool','aura','pool_version',30,'expected_price',500,'request_id',gen_random_uuid()));
  perform pokeruniverse.pu_cosmetic_action(u,jsonb_build_object('action','draw','pool','eyewear','expected_price',300,'request_id',gen_random_uuid()));
  if (select sum(delta) from pokeruniverse.credit_ledger where user_id=u)<>1200 then raise exception 'Legacy pool failure';end if;
  raise exception using errcode='P7777',message='Undo fixture';
 exception when sqlstate 'P7777' then null;
 end;
 if exists(select from pokeruniverse.users where id=u) then raise exception 'Fixture leaked';end if;
end $test$;