-- Run only in an isolated test database with the Poker Universe migrations.
-- All sessions, users and seats are rolled back.
begin;
set local search_path = pokeruniverse,public;
do $$
declare
 u uuid; h text[]:='{}'; a jsonb; b jsonb; x jsonb; v jsonb; w jsonb; i int;
begin
 if exists(select from wheel_seats) then raise exception 'test needs empty wheel'; end if;
 for i in 1..6 loop
 u:=gen_random_uuid(); h[i]:=replace(u::text,'-','')||replace(gen_random_uuid()::text,'-','');
 insert into users(id,username) values(u,'WheelTest'||substr(h[i],1,12));
 insert into user_sessions(id,user_id,token_hash,expires_at) values(gen_random_uuid(),u,h[i],now()+interval '1 day');
 end loop;
 assert wheel('bad','{"action":"list"}')->>'status'='401';
 assert jsonb_array_length(wheel(h[1],'{"action":"list"}')->'cabins')=8;
 a:=wheel(h[1],'{"action":"board","cabin":1}');
 assert a->>'seat'='1';
 assert wheel(h[1],'{"action":"board","cabin":2}')?'error';
 update wheel_seats set started=started-interval '120 seconds';
 b:=wheel(h[2],'{"action":"board","cabin":1}');
 assert (b->>'start')::bigint=(a->>'start')::bigint-120000;
 perform wheel(h[3],'{"action":"board","cabin":1}');
 assert jsonb_array_length(wheel(h[4],'{"action":"board","cabin":1}')->'riders')=4;
 assert wheel(h[5],'{"action":"board","cabin":1}')?'error';
 x:=wheel(h[5],'{"action":"board","cabin":8}');
 assert wheel(h[5],jsonb_build_object('action','sync','ticket',a->'ticket'))?'ended';
 v:=wheel(h[1],jsonb_build_object('action','voice','ticket',a->'ticket','on',true))->'voice';
 w:=wheel(h[5],jsonb_build_object('action','voice','ticket',x->'ticket','on',true))->'voice';
 assert wheel(h[1],jsonb_build_object('action','signal','ticket',a->'ticket','from',v,'to',w,'sdp','{"type":"offer","sdp":"v=0 m=audio test data here"}'::jsonb))?'error';
 w:=wheel(h[2],jsonb_build_object('action','voice','ticket',b->'ticket','on',true))->'voice';
 assert wheel(h[1],jsonb_build_object('action','signal','ticket',a->'ticket','from',v,'to',w,'sdp','{"type":"offer","sdp":"v=0 m=audio test data here"}'::jsonb))?'ok';
 assert jsonb_array_length(wheel(h[2],jsonb_build_object('action','sync','ticket',b->'ticket'))->'signals')=1;
 perform wheel(h[1],jsonb_build_object('action','voice','ticket',a->'ticket','on',false));
 assert not exists(select from wheel_rtc);
 perform wheel(h[2],jsonb_build_object('action','leave','ticket',b->'ticket'));
 assert wheel(h[6],'{"action":"board","cabin":1}')->>'seat'='2';
 update wheel_seats set started=now()-interval '301 seconds' where cabin=1;
 update wheel_seats set seen=now()-interval '33 seconds' where cabin=8;
 assert wheel(h[1],jsonb_build_object('action','sync','ticket',a->'ticket'))?'ended';
 assert not exists(select from wheel_seats);
end $$;
select 'all passed' as tests;
rollback;
