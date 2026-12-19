-- Poker Universe only: host-selected Ban Luck rotation.
-- 0 = fixed banker for match; 1–10 = completed rounds per banker.
ALTER TABLE pokeruniverse.game_rooms ADD COLUMN banker_rounds smallint;
UPDATE pokeruniverse.game_rooms SET banker_rounds=1 WHERE game_id='ban-luck' AND banker_rounds IS NULL;
ALTER TABLE pokeruniverse.game_rooms ADD CONSTRAINT ban_luck_banker_rounds_check CHECK (
 (game_id='ban-luck' AND banker_rounds IS NOT NULL AND banker_rounds BETWEEN 0 AND 10)
 OR (game_id<>'ban-luck' AND banker_rounds IS NULL)
);
CREATE OR REPLACE FUNCTION pokeruniverse.room_details(rid uuid, sid uuid)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$
 SELECT jsonb_build_object('id',r.id,'name',r.name,'game_id',r.game_id,'game',g.name,'capacity',r.capacity,'banker_rounds',r.banker_rounds,'is_host',r.host_session=sid,
 'players',coalesce((SELECT jsonb_agg(jsonb_build_object('username',u.username,'ready',p.ready,'host',p.session_id=r.host_session,'me',p.session_id=sid) ORDER BY p.joined_at)
 FROM pokeruniverse.game_room_players p JOIN pokeruniverse.user_sessions s ON s.id=p.session_id JOIN pokeruniverse.users u ON u.id=s.user_id WHERE p.room_id=r.id),'[]'::jsonb))
 FROM pokeruniverse.game_rooms r JOIN pokeruniverse.games g ON g.id=r.game_id WHERE r.id=rid
$function$
;
CREATE OR REPLACE FUNCTION pokeruniverse.room_list()
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO ''
AS $function$
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.created_at DESC),'[]'::jsonb)
 FROM (SELECT r.id,r.game_id,g.name AS game,r.name,r.capacity,r.banker_rounds,count(p.session_id)::int AS players,r.created_at
 FROM pokeruniverse.game_rooms r JOIN pokeruniverse.games g ON g.id=r.game_id
 JOIN pokeruniverse.game_room_players p ON p.room_id=r.id
 GROUP BY r.id,g.name ORDER BY r.created_at DESC LIMIT 200) q
$function$
;
CREATE OR REPLACE FUNCTION pokeruniverse.api(action text, data jsonb, token_hash_arg text, ip_key text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE uid uuid; sid uuid; uname text; rid uuid; existing_room uuid; host uuid; seats int; n int;
 game_row pokeruniverse.games%ROWTYPE; credential pokeruniverse.user_credentials%ROWTYPE; body_text text; room_name text; settings_value jsonb; profile_data jsonb;
BEGIN
 PERFORM pokeruniverse.cleanup();
 IF action IN ('register','login','recover') THEN
  uname:=trim(coalesce(data->>'username',''));
  IF uname !~ '^[A-Za-z0-9_]{3,24}$' THEN RETURN jsonb_build_object('status',400,'error','Username must contain 3–24 letters, digits or underscores.'); END IF;
  IF NOT pokeruniverse.take_limit('auth-ip:'||ip_key,20,interval '15 minutes') OR NOT pokeruniverse.take_limit('auth-user:'||lower(uname),5,interval '15 minutes') THEN
   RETURN jsonb_build_object('status',429,'error','Too many attempts. Try again in 15 minutes.');
  END IF;
  IF action='register' THEN
   IF NOT pokeruniverse.take_limit('signup:'||ip_key,5,interval '1 hour') THEN RETURN jsonb_build_object('status',429,'error','Registration limit reached. Try again later.'); END IF;
   IF EXISTS(SELECT 1 FROM pokeruniverse.users WHERE lower(username)=lower(uname)) THEN RETURN jsonb_build_object('status',409,'error','This username is unavailable.'); END IF;
   INSERT INTO pokeruniverse.users(username) VALUES(uname) RETURNING id INTO uid;
   INSERT INTO pokeruniverse.user_credentials VALUES(uid,data->>'new_pass_hash',data->>'new_recovery_hash');
   INSERT INTO pokeruniverse.user_settings(user_id) VALUES(uid);
   INSERT INTO pokeruniverse.user_collections(user_id,card_id) SELECT uid,id FROM pokeruniverse.card_catalog WHERE rarity='standard';
  ELSE
   SELECT u.id, u.username INTO uid,uname FROM pokeruniverse.users u WHERE lower(u.username)=lower(uname);
   SELECT * INTO credential FROM pokeruniverse.user_credentials WHERE user_id=uid;
   IF uid IS NULL OR (action='login' AND credential.passcode_hash IS DISTINCT FROM data->>'pass_hash') OR (action='recover' AND credential.recovery_hash IS DISTINCT FROM data->>'recovery_hash') THEN
    RETURN jsonb_build_object('status',401,'error','Username or code is incorrect.');
   END IF;
   IF action='recover' THEN UPDATE pokeruniverse.user_credentials SET passcode_hash=data->>'new_pass_hash',recovery_hash=data->>'new_recovery_hash' WHERE user_id=uid; END IF;
  END IF;
  DELETE FROM pokeruniverse.user_sessions WHERE user_id=uid;
  INSERT INTO pokeruniverse.user_sessions(user_id,token_hash) VALUES(uid,data->>'new_token_hash');
  RETURN jsonb_build_object('username',uname,'user_id',uid);
 END IF;
 SELECT s.id,s.user_id,u.username INTO sid,uid,uname
 FROM pokeruniverse.user_sessions s JOIN pokeruniverse.users u ON u.id=s.user_id
 WHERE s.token_hash=token_hash_arg AND s.expires_at>now();
 IF sid IS NULL THEN RETURN jsonb_build_object('status',401,'error','Please sign in.'); END IF;

 IF action='logout' THEN
  DELETE FROM pokeruniverse.user_sessions WHERE id=sid; RETURN '{"ok":true}'::jsonb;
 ELSIF action='change_passcode' THEN
  IF lower(coalesce(data->>'username',''))<>lower(uname) THEN RETURN jsonb_build_object('status',403,'error','Account does not match the signed-in player.'); END IF;
  IF NOT pokeruniverse.take_limit('change-pass:'||lower(uname),5,interval '15 minutes') THEN RETURN jsonb_build_object('status',429,'error','Too many attempts. Try again in 15 minutes.'); END IF;
  IF coalesce(data->>'new_pass_hash','') !~ '^[a-f0-9]{64}$' OR coalesce(data->>'new_token_hash','') !~ '^[a-f0-9]{64}$' THEN RETURN jsonb_build_object('status',400,'error','Invalid passcode change.'); END IF;
  SELECT * INTO credential FROM pokeruniverse.user_credentials WHERE user_id=uid FOR UPDATE;
  IF credential.passcode_hash IS DISTINCT FROM data->>'pass_hash' THEN RETURN jsonb_build_object('status',400,'error','Current passcode is incorrect.'); END IF;
  IF NOT EXISTS(SELECT 1 FROM pokeruniverse.user_sessions WHERE id=sid AND token_hash=token_hash_arg AND expires_at>now()) THEN RETURN jsonb_build_object('status',401,'error','Please sign in.'); END IF;
  UPDATE pokeruniverse.user_credentials SET passcode_hash=data->>'new_pass_hash' WHERE user_id=uid;
  UPDATE pokeruniverse.user_sessions SET token_hash=data->>'new_token_hash',expires_at=now()+interval '7 days' WHERE id=sid;
  RETURN '{"ok":true}'::jsonb;
 ELSIF action='me' THEN
  SELECT settings INTO settings_value FROM pokeruniverse.user_settings WHERE user_id=uid;
  RETURN jsonb_build_object('username',uname,'user_id',uid,'settings',settings_value,
   'collection_count',(SELECT count(*) FROM pokeruniverse.user_collections WHERE user_id=uid),
   'stats',coalesce((SELECT jsonb_agg(to_jsonb(us)-'user_id') FROM pokeruniverse.user_stats us WHERE user_id=uid),'[]'::jsonb));
 ELSIF action='settings' THEN
  IF jsonb_typeof(data->'settings') IS DISTINCT FROM 'object' OR NOT (data->'settings' ?& ARRAY['music','speech','effects']) THEN RETURN jsonb_build_object('status',400,'error','Invalid settings.'); END IF;
  settings_value:=jsonb_build_object('music',(data->'settings'->>'music')::int,'speech',(data->'settings'->>'speech')::int,'effects',(data->'settings'->>'effects')::int);
  IF EXISTS(SELECT 1 FROM jsonb_each_text(settings_value) WHERE value IS NULL OR value::int NOT BETWEEN 0 AND 100) THEN RETURN jsonb_build_object('status',400,'error','Settings must be between 0 and 100.'); END IF;
  UPDATE pokeruniverse.user_settings SET settings=settings_value WHERE user_id=uid;
  RETURN jsonb_build_object('settings',settings_value);
 ELSIF action='collection' THEN
  RETURN jsonb_build_object('cards',coalesce((SELECT jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'symbol',c.symbol,'rank',c.rank,'color',c.color,'rarity',c.rarity,'quantity',coalesce(uc.quantity,0)) ORDER BY c.suit,c.rank)
  FROM pokeruniverse.card_catalog c LEFT JOIN pokeruniverse.user_collections uc ON uc.card_id=c.id AND uc.user_id=uid),'[]'::jsonb),
  'card_stats',coalesce((SELECT jsonb_agg(to_jsonb(cs)-'user_id') FROM pokeruniverse.user_card_stats cs WHERE user_id=uid),'[]'::jsonb));
 ELSIF action='lounge_leave' THEN
  DELETE FROM pokeruniverse.lounge_sessions WHERE session_id=sid;
  RETURN '{"ok":true}'::jsonb;
 ELSIF action IN ('lounge_sync','lounge_send') THEN
  INSERT INTO pokeruniverse.lounge_sessions(session_id,heartbeat_at) VALUES(sid,now()) ON CONFLICT(session_id) DO UPDATE SET heartbeat_at=now();
  IF action='lounge_send' THEN
   body_text:=trim(coalesce(data->>'body',''));
   IF length(body_text) NOT BETWEEN 1 AND 500 THEN RETURN jsonb_build_object('status',400,'error','Enter a message of 1–500 characters.'); END IF;
   IF EXISTS(SELECT 1 FROM pokeruniverse.lounge_messages WHERE session_id=sid AND created_at>now()-interval '2 seconds') THEN RETURN jsonb_build_object('status',429,'error','Please wait before sending another message.'); END IF;
   INSERT INTO pokeruniverse.lounge_messages(session_id,body) VALUES(sid,body_text);
  END IF;
  RETURN jsonb_build_object('username',uname,'online',(SELECT count(*) FROM pokeruniverse.lounge_sessions),
   'rooms',pokeruniverse.room_list(),
   'messages',coalesce((SELECT jsonb_agg(to_jsonb(q) ORDER BY q.id) FROM (
   SELECT m.id,m.body,m.room_id,m.created_at,u.username FROM pokeruniverse.lounge_messages m
   JOIN pokeruniverse.user_sessions s ON s.id=m.session_id JOIN pokeruniverse.users u ON u.id=s.user_id ORDER BY m.id DESC LIMIT 150) q),'[]'::jsonb));
 ELSIF action='rooms' THEN RETURN jsonb_build_object('rooms',pokeruniverse.room_list(),'games',(SELECT jsonb_agg(to_jsonb(g) ORDER BY name) FROM pokeruniverse.games g));
 ELSIF action='room_create' THEN
  SELECT * INTO game_row FROM pokeruniverse.games WHERE id=data->>'game_id';
  room_name:=trim(coalesce(data->>'name','')); seats:=coalesce((data->>'capacity')::int,game_row.default_seats);
  IF game_row.id IS NULL OR seats NOT BETWEEN game_row.min_seats AND game_row.max_seats OR length(room_name) NOT BETWEEN 1 AND 48 THEN RETURN jsonb_build_object('status',400,'error','Choose a supported game, room name and seat count.'); END IF;
  IF EXISTS(SELECT 1 FROM pokeruniverse.game_room_players WHERE session_id=sid) THEN RETURN jsonb_build_object('status',409,'error','Leave your existing room first.'); END IF;
  IF game_row.id='ban-luck' THEN
   IF data ? 'banker_rounds' AND (jsonb_typeof(data->'banker_rounds') IS DISTINCT FROM 'number' OR coalesce(data->>'banker_rounds','') !~ '^(0|[1-9]|10)$') THEN
    RETURN jsonb_build_object('status',400,'error','Banker rotation must be fixed or 1–10 rounds.');
   END IF;
  ELSIF data ? 'banker_rounds' THEN
   RETURN jsonb_build_object('status',400,'error','Banker rotation is only available for Ban Luck.');
  END IF;
  INSERT INTO pokeruniverse.game_rooms(host_session,game_id,name,capacity,banker_rounds)
  VALUES(sid,game_row.id,room_name,seats,CASE WHEN game_row.id='ban-luck' THEN coalesce((data->>'banker_rounds')::smallint,1) ELSE NULL END) RETURNING id INTO rid;
  INSERT INTO pokeruniverse.game_room_players(room_id,session_id) VALUES(rid,sid);
  DELETE FROM pokeruniverse.lounge_sessions WHERE session_id=sid;
  RETURN pokeruniverse.room_details(rid,sid);
 ELSIF action IN ('room_join','room_sync','room_ready','room_leave','room_invite') THEN
  IF coalesce(data->>'room_id','') !~ '^[0-9a-fA-F-]{36}$' THEN RETURN jsonb_build_object('status',400,'error','Invalid room ID.'); END IF;
  rid:=(data->>'room_id')::uuid;
  SELECT host_session,capacity INTO host,seats FROM pokeruniverse.game_rooms WHERE id=rid;
  SELECT room_id INTO existing_room FROM pokeruniverse.game_room_players WHERE session_id=sid;
  IF action='room_leave' THEN
   IF existing_room=rid THEN
    IF host=sid THEN DELETE FROM pokeruniverse.game_rooms WHERE id=rid;
    ELSE DELETE FROM pokeruniverse.game_room_players WHERE room_id=rid AND session_id=sid; END IF;
   END IF;
   RETURN '{"ok":true}'::jsonb;
  END IF;
  IF host IS NULL THEN RETURN jsonb_build_object('status',404,'error','This room has closed.'); END IF;
  IF action='room_join' THEN
   IF existing_room IS NOT NULL AND existing_room<>rid THEN RETURN jsonb_build_object('status',409,'error','Leave your existing room first.'); END IF;
   IF existing_room IS NULL THEN
    SELECT count(*) INTO n FROM pokeruniverse.game_room_players WHERE room_id=rid;
    IF n>=seats THEN RETURN jsonb_build_object('status',409,'error','That room is full.'); END IF;
    INSERT INTO pokeruniverse.game_room_players(room_id,session_id) VALUES(rid,sid);
   END IF;
   DELETE FROM pokeruniverse.lounge_sessions WHERE session_id=sid;
  ELSIF existing_room IS DISTINCT FROM rid THEN RETURN jsonb_build_object('status',403,'error','Join this room first.'); END IF;
  UPDATE pokeruniverse.game_room_players SET heartbeat_at=now() WHERE room_id=rid AND session_id=sid;
  IF action='room_ready' THEN UPDATE pokeruniverse.game_room_players SET ready=coalesce((data->>'ready')::boolean,false) WHERE room_id=rid AND session_id=sid; END IF;
  IF action='room_invite' THEN
   -- Host shares a temporary invitation, not a persistent transcript. Invitation is tied to host's active Lounge presence.
   IF host<>sid THEN RETURN jsonb_build_object('status',403,'error','Only the host can share this invitation.'); END IF;
   IF NOT pokeruniverse.take_limit('invite:'||sid::text,5,interval '1 minute') THEN RETURN jsonb_build_object('status',429,'error','Please wait before sharing again.'); END IF;
   INSERT INTO pokeruniverse.lounge_sessions(session_id,heartbeat_at) VALUES(sid,now()) ON CONFLICT(session_id) DO UPDATE SET heartbeat_at=now();
   INSERT INTO pokeruniverse.lounge_messages(session_id,body,room_id) VALUES(sid,'Game invitation',rid);
  END IF;
  RETURN pokeruniverse.room_details(rid,sid);
 END IF;
 RETURN jsonb_build_object('status',400,'error','Unknown action.');
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN
 RETURN jsonb_build_object('status',400,'error','Invalid request.');
END $function$
;
