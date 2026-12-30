begin;
do $$
declare
 u uuid:=gen_random_uuid(); h text:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-',''); r jsonb;
begin
 insert into pokeruniverse.users(id,username) values(u,'DeckTest'||substr(h,1,12));
 insert into pokeruniverse.user_sessions(id,user_id,token_hash,expires_at) values(gen_random_uuid(),u,h,now()+interval '10 minutes');
 assert pokeruniverse.pu_decks('invalid','list','')->>'status'='401';
 assert pokeruniverse.pu_decks(h,'list','')->>'active'='fire';
 assert pokeruniverse.pu_decks(h,'buy','calm')?'error';
 assert pokeruniverse.pu_decks(h,'equip','calm')?'error';
 assert pokeruniverse.pu_decks(h,'buy','invalid')?'error';
 insert into pokeruniverse.credit_ledger(user_id,event_key,delta,reason) values(u,'test',200,'Test');
 r:=pokeruniverse.pu_decks(h,'buy','calm');
 assert r->>'balance'='100' and r->'owned'?'calm';
 assert pokeruniverse.pu_decks(h,'buy','calm')->>'balance'='100';
 assert pokeruniverse.pu_decks(h,'equip','calm')->>'active'='calm';
 assert pokeruniverse.pu_decks(h,'buy','peace')->>'balance'='0';
 assert pokeruniverse.pu_decks(h,'equip','peace')->>'active'='peace';
 assert pokeruniverse.pu_decks(h,'equip','fire')->>'active'='fire';
 assert pokeruniverse.pu_decks(h,'buy','strength')?'error';
 assert (select count(*) from pokeruniverse.deck_unlocks where owner_id=u)=2;
end $$;
select 'passed' as suite;
rollback;
