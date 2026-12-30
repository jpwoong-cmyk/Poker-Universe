-- Transient ride roster and WebRTC handshake only. No audio passes through Postgres.
create unlogged table pokeruniverse.wheel_seats (
 ticket uuid primary key default gen_random_uuid(),
 sid uuid not null references pokeruniverse.user_sessions(id) on delete cascade,
 rider uuid not null unique references pokeruniverse.users(id) on delete cascade,
 cabin smallint not null check (cabin between 1 and 8),
 seat smallint not null check (seat between 1 and 4),
 started timestamptz not null, seen timestamptz not null,
 voice uuid unique, unique(cabin,seat)
);
create unlogged table pokeruniverse.wheel_rtc (
 src uuid references pokeruniverse.wheel_seats(voice) on delete cascade,
 dst uuid references pokeruniverse.wheel_seats(voice) on delete cascade,
 sent timestamptz not null, description jsonb not null, primary key(src,dst)
);
alter table pokeruniverse.wheel_seats enable row level security;
alter table pokeruniverse.wheel_rtc enable row level security;
revoke all on pokeruniverse.wheel_seats,pokeruniverse.wheel_rtc from public,anon,authenticated;

create function pokeruniverse.wheel_prune() returns void language plpgsql set search_path = pokeruniverse,pg_temp as $$
begin
 delete from wheel_rtc where sent < clock_timestamp()-interval '25 seconds';
 delete from wheel_seats w where started+interval '5 minutes' <= clock_timestamp()
  or seen < clock_timestamp()-interval '32 seconds'
  or not exists(select 1 from user_sessions s where s.id=w.sid and s.user_id=w.rider and s.expires_at>clock_timestamp());
end $$;
revoke all on function pokeruniverse.wheel_prune() from public,anon,authenticated;

create function pokeruniverse.wheel(h text, p jsonb) returns jsonb language plpgsql
 set search_path = pokeruniverse,pg_temp as $$
declare
 act text:=p->>'action'; u uuid; sess uuid; t timestamptz; cab int; spot int;
 m wheel_seats; dest wheel_seats; start_at timestamptz; crew jsonb; signals jsonb;
begin
 select id,user_id into sess,u from user_sessions where token_hash=h and expires_at>clock_timestamp();
 if not found then return '{"error":"Please sign in again.","status":401}'; end if;
 -- At most 32 occupants. Serialize assignment, opt-out and delivery across all tabs.
 perform pg_advisory_xact_lock(721609301);
 perform wheel_prune();
 t:=clock_timestamp();
 if act='list' then
  return jsonb_build_object('now',floor(extract(epoch from t)*1000),'cabins',(
   select jsonb_agg(jsonb_build_object('id',i,'count',n,'start',floor(extract(epoch from d)*1000)) order by i)
   from (select i,count(w.ticket) n,min(w.started) d from generate_series(1,8) i
    left join wheel_seats w on w.cabin=i group by i) q));
 end if;
 if act='board' then
  cab:=(p->>'cabin')::int;
  if cab is null or cab not between 1 and 8 then return '{"error":"Choose a cabin."}'; end if;
  if exists(select from wheel_seats where rider=u) then return '{"error":"You already have a seat. Close the previous ride or wait 32 seconds."}'; end if;
  if exists(select from wheel_seats w join player_blocks b on
     (b.blocker_id=u and b.blocked_id=w.rider) or (b.blocked_id=u and b.blocker_id=w.rider)
     where w.cabin=cab) then return '{"error":"Please choose another cabin."}'; end if;
  select i into spot from generate_series(1,4) i where not exists(select from wheel_seats where cabin=cab and seat=i) order by i limit 1;
  if spot is null then return '{"error":"Cabin full. Choose another."}'; end if;
  select coalesce(min(started),t) into start_at from wheel_seats where cabin=cab;
  insert into wheel_seats(sid,rider,cabin,seat,started,seen) values(sess,u,cab,spot,start_at,t) returning * into m;
 else
  select * into m from wheel_seats where rider=u and sid=sess and ticket::text=p->>'ticket';
  if not found then return '{"ended":true}'; end if;
  if act='leave' then
   delete from wheel_seats where ticket=m.ticket;
   return '{"ended":true}';
  elsif act='voice' then
   delete from wheel_rtc where src=m.voice or dst=m.voice;
   update wheel_seats set voice=case when p->'on'='true'::jsonb then gen_random_uuid() end,seen=t
    where ticket=m.ticket returning * into m;
   return jsonb_build_object('voice',m.voice);
  elsif act='signal' then
   select * into dest from wheel_seats where cabin=m.cabin and rider<>u and voice::text=p->>'to';
   if not found or m.voice is null or m.voice::text is distinct from p->>'from'
    or (p->'sdp'->>'type') is distinct from (case when m.seat<dest.seat then 'offer' else 'answer' end)
    or coalesce(length(p->'sdp'->>'sdp'),0) not between 20 and 12288
    or exists(select from player_blocks where (blocker_id=u and blocked_id=dest.rider) or (blocked_id=u and blocker_id=dest.rider))
    then return '{"error":"Voice link unavailable."}'; end if;
   insert into wheel_rtc values(m.voice,dest.voice,t,p->'sdp')
    on conflict(src,dst) do nothing;
   return '{"ok":true}';
  elsif act='sync' then
   update wheel_seats set seen=t where ticket=m.ticket;
  else return '{"error":"Invalid request."}'; end if;
 end if;
 select jsonb_agg(jsonb_build_object('seat',w.seat,'name',a.username,'appearance',pu_cosmetic_look(w.rider),'voice',w.voice) order by w.seat),
        coalesce(jsonb_agg(jsonb_build_object('from',w.voice,'sdp',s.description)) filter(where s.src is not null),'[]')
 into crew,signals from wheel_seats w join users a on a.id=w.rider
 left join wheel_rtc s on s.src=w.voice and s.dst=m.voice
 where w.cabin=m.cabin and not exists(select from player_blocks where (blocker_id=u and blocked_id=w.rider) or (blocked_id=u and blocker_id=w.rider));
 return jsonb_build_object('now',floor(extract(epoch from t)*1000),'start',floor(extract(epoch from m.started)*1000),
   'ticket',m.ticket,'seat',m.seat,'cabin',m.cabin,'riders',crew,'signals',signals);
end $$;
revoke all on function pokeruniverse.wheel(text,jsonb) from public,anon,authenticated;
-- Also expire abandoned handshakes when the Plaza is empty.
select cron.schedule('pu_merry_go_round_cleanup','* * * * *','select pg_advisory_xact_lock(721609301); select pokeruniverse.wheel_prune();');
