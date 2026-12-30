-- Poker Universe only. Invoked through the existing session-checked cosmetics endpoint.
-- No new public RPC or access to base tables.
alter table pokeruniverse.private_messages add column read_at timestamptz;
create index pu_unread_by_recipient on pokeruniverse.private_messages(recipient_id,sender_id)
 where read_at is null and not hidden_recipient;
create table pokeruniverse.friend_invites (
 room_id uuid references pokeruniverse.game_rooms(id) on delete cascade,
 recipient uuid references pokeruniverse.users(id) on delete cascade,
 sender uuid not null references pokeruniverse.users(id) on delete cascade,
 sent_at timestamptz not null default now(), dismissed boolean not null default false,
 primary key(room_id,recipient), check(sender<>recipient)
);
create index pu_invite_inbox on pokeruniverse.friend_invites(recipient,sent_at);
alter table pokeruniverse.friend_invites enable row level security;
revoke all on pokeruniverse.friend_invites from public,anon,authenticated;

-- Track verified completions independently of PU payout cooldowns. Only the
-- existing engines can write these match states. A retry never re-counts a finish.
create table pokeruniverse.profile_results(
 player uuid references pokeruniverse.users(id) on delete cascade,
 game text not null, match_id uuid not null,
 outcome text not null check(outcome in ('won','lost','draw','completed')),
 primary key(player,game,match_id)
);
alter table pokeruniverse.profile_results enable row level security;
revoke all on pokeruniverse.profile_results from public,anon,authenticated;

create function pokeruniverse.record_finished_game() returns trigger
 language plpgsql set search_path='' as $$
declare
 g text; best numeric; top_count int; victory text; result text; seat record;
begin
 if tg_table_name='nine_down' then
  if new.stage=12 then
   insert into pokeruniverse.profile_results values(new.user_id,'nine-down',new.round_id,'completed') on conflict do nothing;
  end if;
  return new;
 end if;
 if new.state->>'finished' is distinct from 'true' or new.state->>'aborted'='true' then return new; end if;
 if tg_table_name='verified_duels' then g:=new.game;
 else select game_id into g from pokeruniverse.game_rooms where id=new.room_id; end if;
 if g in ('war','black-or-red') then
  victory:=new.state#>>'{state,winner}';
 else
  select max((j->>'points')::numeric) into best from jsonb_array_elements(new.state->'players') j;
  select count(*) into top_count from jsonb_array_elements(new.state->'players') j where (j->>'points')::numeric=best;
 end if;
 for seat in select (j->>'uid')::uuid uid,(j->>'points')::numeric points,ord-1 pos
   from jsonb_array_elements(new.state->'players') with ordinality p(j,ord) order by uid
 loop
  result:=case when g in ('war','black-or-red') then
    case when victory=seat.pos::text then 'won' when victory in ('0','1') then 'lost' else 'draw' end
   when seat.points<best then 'lost' when top_count=1 then 'won' else 'draw' end;
  insert into pokeruniverse.profile_results values(seat.uid,g,new.match_id,result) on conflict do nothing;
  if found then
   insert into pokeruniverse.user_stats as st(user_id,game_id,matches,wins,losses,draws)
    values(seat.uid,g,1,(result='won')::int,(result='lost')::int,(result='draw')::int)
    on conflict(user_id,game_id) do update set matches=st.matches+1,wins=st.wins+excluded.wins,
     losses=st.losses+excluded.losses,draws=st.draws+excluded.draws;
  end if;
 end loop;
 return new;
end $$;
revoke all on function pokeruniverse.record_finished_game() from public,anon,authenticated;
create trigger pu_track_classic after insert or update of state on pokeruniverse.classic_tables
 for each row when (new.state->>'finished'='true') execute function pokeruniverse.record_finished_game();
create trigger pu_track_duel after insert or update of state on pokeruniverse.verified_duels
 for each row when (new.state->>'finished'='true') execute function pokeruniverse.record_finished_game();
create trigger pu_track_arcade after insert or update of stage on pokeruniverse.nine_down
 for each row when (new.stage=12) execute function pokeruniverse.record_finished_game();
-- An earlier Nine Down round is recoverable if it paid credits or is the last finished round.
insert into pokeruniverse.profile_results
 select user_id,'nine-down',split_part(event_key,':',2)::uuid,'completed' from pokeruniverse.credit_ledger
 where event_key ~ '^nine-down:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' and delta>0
 union select user_id,'nine-down',round_id,'completed' from pokeruniverse.nine_down where stage=12
 on conflict do nothing;

-- Invites have the same two-minute lifetime as Lounge shares. Drop them when
-- friendship ends or the invited account takes a seat, including via a room link.
create function pokeruniverse.clear_friend_invites() returns trigger
 language plpgsql set search_path='' as $$
begin
 if tg_table_name='player_friends' then
  delete from pokeruniverse.friend_invites where (sender=old.low_id and recipient=old.high_id)
    or (sender=old.high_id and recipient=old.low_id);
  return old;
 end if;
 delete from pokeruniverse.friend_invites where recipient=(select user_id from pokeruniverse.user_sessions where id=new.session_id);
 return new;
end $$;
revoke all on function pokeruniverse.clear_friend_invites() from public,anon,authenticated;
create trigger pu_clear_unfriended after delete on pokeruniverse.player_friends for each row execute function pokeruniverse.clear_friend_invites();
create trigger pu_clear_seated after insert on pokeruniverse.game_room_players for each row execute function pokeruniverse.clear_friend_invites();

create function pokeruniverse.visible_invites(viewer uuid) returns table(room_id uuid, name text,game_id text,username text, sent_at timestamptz)
 language sql stable set search_path='' as $$
 select r.id,r.name,r.game_id,u.username,i.sent_at from pokeruniverse.friend_invites i
 join pokeruniverse.game_rooms r on r.id=i.room_id
 join pokeruniverse.user_sessions s on s.id=r.host_session and s.user_id=i.sender and s.expires_at>now()
 join pokeruniverse.users u on u.id=i.sender
 join pokeruniverse.game_room_players h on h.room_id=r.id and h.session_id=r.host_session
 join pokeruniverse.player_friends f on f.low_id=least(viewer,i.sender) and f.high_id=greatest(viewer,i.sender) and f.accepted
 where i.recipient=viewer and not i.dismissed and i.sent_at>now()-interval '2 minutes'
 and h.heartbeat_at>now()-interval '2 minutes'
 and (select count(*) from pokeruniverse.game_room_players m where m.room_id=r.id)<r.capacity
 and not exists(select from pokeruniverse.classic_tables t where t.room_id=r.id and t.state->>'finished'='false')
 order by i.sent_at desc
$$;
revoke all on function pokeruniverse.visible_invites(uuid) from public,anon,authenticated;

create function pokeruniverse.phone_counts(viewer uuid) returns jsonb
 language sql stable set search_path='' as $$
 select jsonb_build_object(
  'requests',(select count(*) from pokeruniverse.player_friends f where viewer in(f.low_id,f.high_id) and not f.accepted and f.requested_by<>viewer),
  'messages',(select count(*) from pokeruniverse.private_messages where recipient_id=viewer and not hidden_recipient and read_at is null),
  'invites',(select count(*) from pokeruniverse.visible_invites(viewer)),
  'wins',(select coalesce(sum(wins),0) from pokeruniverse.user_stats where user_id=viewer))
$$;
revoke all on function pokeruniverse.phone_counts(uuid) from public,anon,authenticated;

create function pokeruniverse.phone_action(viewer uuid, payload jsonb) returns jsonb
 language plpgsql set search_path='' as $$
declare
 a text:=payload->>'action'; other_id uuid; rid uuid; name_arg text; info jsonb; won bigint;
 room pokeruniverse.game_rooms%rowtype;
begin
 if a='phone_profile' then
  name_arg:=payload->>'username';
  if name_arg is not null then
   select id into other_id from pokeruniverse.users where lower(username)=lower(name_arg);
  else other_id:=coalesce((payload->>'peer_id')::uuid,viewer); end if;
  if not exists(select from pokeruniverse.player_characters where user_id=other_id) or
   exists(select from pokeruniverse.player_blocks where (blocker_id,blocked_id) in ((viewer,other_id),(other_id,viewer))) then
    raise exception 'Player unavailable. Check the username.'; end if;
  select coalesce(sum(wins),0) into won from pokeruniverse.user_stats where user_id=other_id;
  return jsonb_build_object('id',other_id,'self',viewer=other_id,'username',(select username from pokeruniverse.users where id=other_id),
   'level',1+won/5,'wins',won,'look',pokeruniverse.pu_cosmetic_look(other_id),
   'online',exists(select from pokeruniverse.plaza_presence where user_id=other_id and seen_at>now()-interval '22 seconds'),
   'relationship',coalesce((select case when accepted then 'friends' when requested_by=viewer then 'sent' else 'received' end
     from pokeruniverse.player_friends where low_id=least(viewer,other_id) and high_id=greatest(viewer,other_id)),'none'),
   'stats',(select jsonb_agg(jsonb_build_object('game',g.id,'played',coalesce(t.matches,0),'won',coalesce(t.wins,0)) order by g.name)
       from pokeruniverse.games g left join pokeruniverse.user_stats t on t.game_id=g.id and t.user_id=other_id),
   'arcade',(select count(*) from pokeruniverse.profile_results where game='nine-down' and player=other_id));
 elsif a='phone_inbox' then
  return jsonb_build_object('me',viewer,'counts',pokeruniverse.phone_counts(viewer),
   'invites',coalesce((select jsonb_agg(to_jsonb(v) order by v.sent_at desc) from pokeruniverse.visible_invites(viewer) v),'[]'::jsonb),
   'requests',coalesce((select jsonb_agg(jsonb_build_object('id',u.id,'username',u.username) order by f.created_at desc)
    from pokeruniverse.player_friends f join pokeruniverse.users u on u.id=f.requested_by
    where viewer in(f.low_id,f.high_id) and not f.accepted and f.requested_by<>viewer),'[]'::jsonb),
   'chats',coalesce((select jsonb_agg(to_jsonb(k) order by k.created_at desc) from (
    select distinct on(t.peer) t.peer id,u.username,t.body,t.gift_name,t.created_at,t.unread,t.sender_id=viewer as mine from
    (select m.*,case when m.sender_id=viewer then m.recipient_id else m.sender_id end peer,
     count(*) filter(where m.recipient_id=viewer and m.read_at is null)
       over(partition by case when m.sender_id=viewer then m.recipient_id else m.sender_id end) unread
     from pokeruniverse.private_messages m where m.sender_id=viewer or (m.recipient_id=viewer and not m.hidden_recipient)) t
     join pokeruniverse.users u on u.id=t.peer order by t.peer,t.created_at desc,t.id desc
    ) k),'[]'::jsonb));
 elsif a='phone_read' then
  -- Only rendered messages addressed to this user can be marked read.
  update pokeruniverse.private_messages set read_at=now() where recipient_id=viewer and not hidden_recipient and read_at is null
   and id in (select value::uuid from jsonb_array_elements_text(payload->'ids') limit 50);
  return pokeruniverse.phone_counts(viewer);
 elsif a='phone_dismiss' then
  update pokeruniverse.friend_invites set dismissed=true where recipient=viewer and room_id=(payload->>'room_id')::uuid;
  return jsonb_build_object('ok',true);
 elsif a='phone_check_invite' then
  select to_jsonb(v) into info from pokeruniverse.visible_invites(viewer) v where v.room_id=(payload->>'room_id')::uuid;
  if info is null then raise exception 'This invite expired or the room is no longer available.'; end if;
  return info;
 elsif a='phone_invite' then
  rid:=(payload->>'room_id')::uuid;
  other_id:=(payload->>'peer_id')::uuid;
  select r.* into room from pokeruniverse.game_rooms r
   join pokeruniverse.user_sessions s on s.id=r.host_session and s.expires_at>now()
   join pokeruniverse.game_room_players h on h.room_id=r.id and h.session_id=r.host_session
   where r.id=rid and s.user_id=viewer and h.heartbeat_at>now()-interval '2 minutes' for update of r;
  if not found then raise exception 'Only the host of an open room can invite friends.'; end if;
  if (select count(*) from pokeruniverse.game_room_players where room_id=rid)>=room.capacity
    or exists(select from pokeruniverse.classic_tables t where t.room_id=rid and t.state->>'finished'='false')
    then raise exception 'This table is full or already playing.'; end if;
  perform 1 from pokeruniverse.player_friends where low_id=least(viewer,other_id) and high_id=greatest(viewer,other_id) and accepted for share;
  if not found or exists(select from pokeruniverse.player_blocks where (blocker_id,blocked_id) in ((viewer,other_id),(other_id,viewer)))
    then raise exception 'You can only invite accepted friends.'; end if;
  if not exists(select from pokeruniverse.plaza_presence where user_id=other_id and seen_at>now()-interval '22 seconds')
   then raise exception 'This friend is offline.'; end if;
  if exists(select from pokeruniverse.game_room_players p join pokeruniverse.user_sessions s on s.id=p.session_id where s.user_id=other_id)
   then raise exception 'This friend is already in a room.'; end if;
  insert into pokeruniverse.friend_invites as i(room_id,recipient,sender) values(rid,other_id,viewer)
   on conflict(room_id,recipient) do update set sent_at=now(),dismissed=false
    where i.sent_at<=now()-interval '2 minutes';
  if not found then raise exception 'Already invited. Please wait two minutes.'; end if;
  return jsonb_build_object('ok',true);
 end if;
 raise exception 'Unsupported phone action.';
end $$;
revoke all on function pokeruniverse.phone_action(uuid,jsonb) from public,anon,authenticated;

-- Preserve the deployed session, inventory, idempotency and rate checks.
do $patch$
declare
 src text:=pg_get_functiondef('pokeruniverse.pu_cosmetic_action(uuid,jsonb)'::regprocedure);
 marker text:=' if act in (''buy'',''draw'',''equip''';
 pos text:='return jsonb_build_object(''players'',';
 room_src text:=pg_get_functiondef('pokeruniverse.api(text,jsonb,text,text)'::regprocedure);
 host_read text:='SELECT host_session,capacity INTO host,seats FROM pokeruniverse.game_rooms WHERE id=rid;';
begin
 if strpos(src,marker)=0 or strpos(src,pos)=0 or strpos(room_src,host_read)=0 then raise exception 'Review updated Poker Universe API before installation';end if;
 src:=replace(src,marker,$insert$ if left(act,6)='phone_' then return pokeruniverse.phone_action(p_user,p_input); end if;
$insert$||marker);
 src:=replace(src,pos,'return jsonb_build_object(''counts'',pokeruniverse.phone_counts(p_user),''players'',');
 execute src;
 -- Serialize competing invitations for the last seat with existing join requests.
 execute replace(room_src,host_read,replace(host_read,'WHERE id=rid;','WHERE id=rid FOR UPDATE;'));
end $patch$;
