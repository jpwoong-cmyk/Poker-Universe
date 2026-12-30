-- All records, including PU and gifts, roll back. No real sessions or messages.
do $qa$
declare
 u uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); w uuid:=gen_random_uuid(); x uuid;
 h uuid; rid uuid; req jsonb; inv jsonb; got jsonb; g uuid; rec jsonb; result jsonb; n int;
begin
 begin
  foreach x in array array[u,v,w] loop
   insert into pokeruniverse.users(id,username) values (x,'qatest'||left(replace(x::text,'-',''),12));
   insert into pokeruniverse.player_characters(user_id,appearance) values (x,'{"build":"broad","body":"body-light","hair":"hair-short","top":"top-white","bottom":"bottom-denim","shoes":"shoes-normal"}');
  end loop;
  insert into pokeruniverse.user_sessions(user_id,token_hash) values(u,repeat(replace(gen_random_uuid()::text,'-',''),2)) returning id into h;
  insert into pokeruniverse.game_rooms(host_session,game_id,name,capacity) values(h,'war','qa',2) returning id into rid;
  insert into pokeruniverse.game_room_players(room_id,session_id) values(rid,h);
  req:=jsonb_build_object('peer_id',v,'action','request','request_id',gen_random_uuid());
  inv:=jsonb_build_object('action','phone_invite','room_id',rid,'peer_id',v);
  perform pokeruniverse.pu_cosmetic_action(u,req);
  if (pokeruniverse.pu_cosmetic_action(v,'{"action":"phone_inbox"}')#>>'{counts,requests}')::int<>1 then raise exception 'missing request'; end if;
  begin perform pokeruniverse.pu_cosmetic_action(u,inv);raise exception 'unaccepted';
  exception when raise_exception then if SQLERRM<>'You can only invite accepted friends.' then raise;end if;end;
  perform pokeruniverse.pu_cosmetic_action(v,jsonb_build_object('peer_id',u,'action','accept','request_id',gen_random_uuid()));
  begin perform pokeruniverse.pu_cosmetic_action(u,inv);raise exception 'offline';
  exception when raise_exception then if SQLERRM<>'This friend is offline.' then raise;end if;end;
  got:=pokeruniverse.pu_cosmetic_action(v,'{"action":"presence","x":12.5,"y":12.5,"facing":"sw"}');
  if got->'counts' is null then raise exception 'missing badge'; end if;
  begin perform pokeruniverse.pu_cosmetic_action(w,inv);raise exception 'non-host';
  exception when raise_exception then if SQLERRM<>'Only the host of an open room can invite friends.' then raise;end if;end;
  perform pokeruniverse.pu_cosmetic_action(u,inv);
  got:=pokeruniverse.pu_cosmetic_action(v,'{"action":"phone_inbox"}');
  if got#>>'{invites,0,room_id}' is distinct from rid::text then raise exception 'invite absent';end if;
  perform pokeruniverse.pu_cosmetic_action(v,inv||'{"action":"phone_check_invite"}');
  perform pokeruniverse.pu_cosmetic_action(v,inv||'{"action":"phone_dismiss"}');
  if exists(select from pokeruniverse.visible_invites(v)) then raise exception 'dismiss failed';end if;
  update pokeruniverse.friend_invites set sent_at=now()-interval '3 minutes',dismissed=false where room_id=rid;
  if exists(select from pokeruniverse.visible_invites(v)) then raise exception 'expired invitation';end if;
  perform pokeruniverse.pu_cosmetic_action(u,inv);
  insert into pokeruniverse.user_sessions(user_id,token_hash) values(v,repeat(replace(gen_random_uuid()::text,'-',''),2)) returning id into x;
  got:=pokeruniverse.api('room_join',jsonb_build_object('room_id',rid),(select token_hash from pokeruniverse.user_sessions where id=x),'phone-qa');
  if got->>'id' is distinct from rid::text or exists(select from pokeruniverse.friend_invites where recipient=v) then raise exception 'join failed %',got;end if;
  perform pokeruniverse.api('room_leave',jsonb_build_object('room_id',rid),(select token_hash from pokeruniverse.user_sessions where id=x),'phone-qa');
  perform pokeruniverse.pu_cosmetic_action(u,inv);
  got:=pokeruniverse.pu_cosmetic_action(u,req||jsonb_build_object('action','send','request_id',gen_random_uuid(),'message','Hello'));
  rec:=jsonb_build_object('action','phone_read','ids',jsonb_build_array(got->'message_id'));
  perform pokeruniverse.pu_cosmetic_action(w,rec);
  if pokeruniverse.phone_counts(v)->>'messages' is distinct from '1' then raise exception 'wrong recipient';end if;
  perform pokeruniverse.pu_cosmetic_action(v,rec);
  if pokeruniverse.phone_counts(v)->>'messages' is distinct from '0' then raise exception 'read failed';end if;
  insert into pokeruniverse.player_wallets(user_id) values(u) on conflict do nothing;
  insert into pokeruniverse.credit_ledger(user_id,event_key,delta,reason) values(u,'test:'||u,10,'Temporary QA');
  perform pokeruniverse.pu_cosmetic_action(u,req||jsonb_build_object('action','buy_gift','request_id',gen_random_uuid(),'key','shared/held-flowers','expected_price',10));
  if not exists(select from pokeruniverse.player_inventory where owner_id=v and catalog_key='shared/held-flowers') then raise exception 'gift failed';end if;
  for n in 1..5 loop
   g:=gen_random_uuid();
   result:=jsonb_build_object('finished',true,'players',jsonb_build_array(jsonb_build_object('uid',u),jsonb_build_object('uid',v)),'state','{"winner":0}'::jsonb);
   insert into pokeruniverse.classic_tables values(rid,g,result,now()) on conflict(room_id) do update set match_id=g,state=result;
   update pokeruniverse.classic_tables set state=result where room_id=rid;
  end loop;
  got:=pokeruniverse.pu_cosmetic_action(v,jsonb_build_object('action','phone_profile','peer_id',u));
  if got->>'level' is distinct from '2' or got->>'wins' is distinct from '5' then raise exception 'level or replay';end if;
  if (select matches from pokeruniverse.user_stats where user_id=v and game_id='war') is distinct from 5::bigint then raise exception 'missing loss';end if;
  insert into pokeruniverse.verified_duels(response,user_id,game,match_id,state) values('{}',u,'black-or-red',gen_random_uuid(),jsonb_build_object('finished',true,'players',jsonb_build_array(jsonb_build_object('uid',u)),'state','{"winner":"draw"}'::jsonb));
  if not exists(select from pokeruniverse.user_stats where user_id=u and game_id='black-or-red' and draws=1) then raise exception 'LLM draw';end if;
  update pokeruniverse.game_rooms set game_id='big-two',capacity=4 where id=rid;
  update pokeruniverse.classic_tables set match_id=gen_random_uuid(),state=jsonb_build_object('finished',true,'players',jsonb_build_array(jsonb_build_object('uid',u,'points',100),jsonb_build_object('uid',v,'points',121))) where room_id=rid;
  if not exists(select from pokeruniverse.user_stats where user_id=v and game_id='big-two' and wins=1) then raise exception 'classic result';end if;
  update pokeruniverse.classic_tables set match_id=gen_random_uuid(),state=jsonb_build_object('finished',true,'players',jsonb_build_array(jsonb_build_object('uid',u,'points',100),jsonb_build_object('uid',v,'points',100))) where room_id=rid;
  if not exists(select from pokeruniverse.user_stats where user_id=v and game_id='big-two' and wins=1 and draws=1) then raise exception 'tied result';end if;
  insert into pokeruniverse.nine_down(user_id,round_id,state,stage) values(u,gen_random_uuid(),'{}',12);
  if pokeruniverse.pu_cosmetic_action(u,'{"action":"phone_profile"}')->>'arcade' is distinct from '1' then raise exception 'arcade';end if;
  perform pokeruniverse.pu_cosmetic_action(u,req||jsonb_build_object('action','block','request_id',gen_random_uuid()));
  if exists(select from pokeruniverse.friend_invites where recipient=v) then raise exception 'blocked invite';end if;
  begin perform pokeruniverse.pu_cosmetic_action(w,req||jsonb_build_object('action','send','request_id',gen_random_uuid(),'message','No'));
   raise exception 'nonfriend send';exception when raise_exception then if SQLERRM<>'Accept a friend request before sending messages or gifts.' then raise;end if;end;
  raise exception using errcode='P7777',message='Undo';
 exception when sqlstate 'P7777' then null;
 end;
 if exists(select from pokeruniverse.users where id in(u,v,w)) then raise exception 'Unexpected QA record';end if;
end $qa$;
