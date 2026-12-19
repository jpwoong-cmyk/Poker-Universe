BEGIN;
CREATE TABLE pokeruniverse.users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 username text NOT NULL CHECK (username ~ '^[A-Za-z0-9_]{3,24}$'),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX pu_username_unique ON pokeruniverse.users (lower(username));
CREATE TABLE pokeruniverse.user_credentials (
 user_id uuid PRIMARY KEY REFERENCES pokeruniverse.users(id) ON DELETE CASCADE,
 passcode_hash text NOT NULL CHECK (length(passcode_hash)=64),
 recovery_hash text NOT NULL CHECK (length(recovery_hash)=64)
);
CREATE TABLE pokeruniverse.user_settings (
 user_id uuid PRIMARY KEY REFERENCES pokeruniverse.users(id) ON DELETE CASCADE,
 settings jsonb NOT NULL DEFAULT '{"music":75,"speech":75,"effects":75}'::jsonb
);
CREATE TABLE pokeruniverse.user_sessions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL UNIQUE REFERENCES pokeruniverse.users(id) ON DELETE CASCADE,
 token_hash text NOT NULL UNIQUE CHECK (length(token_hash)=64),
 expires_at timestamptz NOT NULL DEFAULT now()+interval '7 days'
);
CREATE INDEX pu_session_expiry ON pokeruniverse.user_sessions(expires_at);
CREATE TABLE pokeruniverse.games (
 id text PRIMARY KEY, name text NOT NULL, min_seats int NOT NULL, max_seats int NOT NULL,
 default_seats int NOT NULL CHECK(default_seats BETWEEN min_seats AND max_seats),
 CHECK(min_seats>=2 AND max_seats<=8)
);
INSERT INTO pokeruniverse.games VALUES
 ('war','WAR',2,2,2),('black-or-red','BLACK OR RED',2,2,2),
 ('big-two','BIG TWO',4,4,4),('ban-luck','BAN LUCK',3,8,6),('in-between','IN-BETWEEN',3,8,5);
CREATE TABLE pokeruniverse.user_stats (
 user_id uuid REFERENCES pokeruniverse.users(id) ON DELETE CASCADE,
 game_id text REFERENCES pokeruniverse.games(id),
 matches bigint NOT NULL DEFAULT 0 CHECK(matches>=0), wins bigint NOT NULL DEFAULT 0 CHECK(wins>=0),
 losses bigint NOT NULL DEFAULT 0 CHECK(losses>=0), draws bigint NOT NULL DEFAULT 0 CHECK(draws>=0),
 PRIMARY KEY(user_id,game_id)
);
CREATE TABLE pokeruniverse.card_catalog (
 id text PRIMARY KEY, rank text NOT NULL, suit text NOT NULL, name text NOT NULL,
 symbol text NOT NULL, color text NOT NULL, rarity text NOT NULL DEFAULT 'standard',
 attributes jsonb NOT NULL DEFAULT '{}'::jsonb
);
INSERT INTO pokeruniverse.card_catalog(id,rank,suit,name,symbol,color)
SELECT r.rank||s.suffix,r.rank,s.suit,
 CASE r.rank WHEN 'A' THEN 'Ace' WHEN 'J' THEN 'Jack' WHEN 'Q' THEN 'Queen' WHEN 'K' THEN 'King' ELSE r.rank END||' of '||initcap(s.suit),
 s.symbol,s.color
FROM unnest(ARRAY['A','2','3','4','5','6','7','8','9','10','J','Q','K']) r(rank)
CROSS JOIN (VALUES ('S','spades','♠','black'),('H','hearts','♥','red'),('C','clubs','♣','black'),('D','diamonds','♦','red')) s(suffix,suit,symbol,color);
CREATE TABLE pokeruniverse.user_collections (
 user_id uuid REFERENCES pokeruniverse.users(id) ON DELETE CASCADE,
 card_id text REFERENCES pokeruniverse.card_catalog(id),
 quantity int NOT NULL DEFAULT 1 CHECK(quantity>0), unlocked_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,card_id)
);
CREATE TABLE pokeruniverse.user_card_stats (
 user_id uuid REFERENCES pokeruniverse.users(id) ON DELETE CASCADE,
 game_id text REFERENCES pokeruniverse.games(id), card_id text REFERENCES pokeruniverse.card_catalog(id),
 times_played bigint NOT NULL DEFAULT 0 CHECK(times_played>=0),
 wins bigint NOT NULL DEFAULT 0 CHECK(wins>=0), losses bigint NOT NULL DEFAULT 0 CHECK(losses>=0),
 PRIMARY KEY(user_id,game_id,card_id)
);
CREATE TABLE pokeruniverse.lounge_sessions (
 session_id uuid PRIMARY KEY REFERENCES pokeruniverse.user_sessions(id) ON DELETE CASCADE,
 heartbeat_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pu_lounge_heartbeat ON pokeruniverse.lounge_sessions(heartbeat_at);
CREATE TABLE pokeruniverse.game_rooms (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 host_session uuid NOT NULL UNIQUE REFERENCES pokeruniverse.user_sessions(id) ON DELETE CASCADE,
 game_id text NOT NULL REFERENCES pokeruniverse.games(id),
 name text NOT NULL CHECK(length(name) BETWEEN 1 AND 48),
 capacity int NOT NULL CHECK(capacity BETWEEN 2 AND 8),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE pokeruniverse.game_room_players (
 room_id uuid NOT NULL REFERENCES pokeruniverse.game_rooms(id) ON DELETE CASCADE,
 session_id uuid NOT NULL UNIQUE REFERENCES pokeruniverse.user_sessions(id) ON DELETE CASCADE,
 joined_at timestamptz NOT NULL DEFAULT now(), heartbeat_at timestamptz NOT NULL DEFAULT now(),
 ready boolean NOT NULL DEFAULT false,
 PRIMARY KEY(room_id,session_id)
);
CREATE INDEX pu_room_heartbeat ON pokeruniverse.game_room_players(heartbeat_at);
CREATE TABLE pokeruniverse.lounge_messages (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 session_id uuid NOT NULL REFERENCES pokeruniverse.lounge_sessions(session_id) ON DELETE CASCADE,
 body text NOT NULL CHECK(length(body) BETWEEN 1 AND 500),
 room_id uuid REFERENCES pokeruniverse.game_rooms(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pu_message_created ON pokeruniverse.lounge_messages(created_at DESC);
CREATE INDEX pu_message_session ON pokeruniverse.lounge_messages(session_id,created_at DESC);
CREATE TABLE pokeruniverse.api_limits (
 key text PRIMARY KEY, hits int NOT NULL, expires_at timestamptz NOT NULL
);

CREATE FUNCTION pokeruniverse.cleanup() RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(1347767635, 20261219);
 DELETE FROM pokeruniverse.lounge_messages WHERE created_at < (date_trunc('day',now() AT TIME ZONE 'Asia/Singapore') AT TIME ZONE 'Asia/Singapore');
 DELETE FROM pokeruniverse.lounge_sessions WHERE heartbeat_at < now()-interval '2 minutes';
 DELETE FROM pokeruniverse.game_rooms r WHERE NOT EXISTS (
  SELECT 1 FROM pokeruniverse.game_room_players p WHERE p.room_id=r.id AND p.session_id=r.host_session AND p.heartbeat_at>=now()-interval '2 minutes'
 );
 DELETE FROM pokeruniverse.game_room_players WHERE heartbeat_at < now()-interval '2 minutes';
 DELETE FROM pokeruniverse.user_sessions WHERE expires_at <= now();
 DELETE FROM pokeruniverse.api_limits WHERE expires_at<=now();
END $$;

CREATE FUNCTION pokeruniverse.take_limit(k text, max_hits integer, duration interval) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE n int;
BEGIN
 INSERT INTO pokeruniverse.api_limits(key,hits,expires_at) VALUES(k,1,now()+duration)
 ON CONFLICT(key) DO UPDATE SET hits=CASE WHEN pokeruniverse.api_limits.expires_at<=now() THEN 1 ELSE pokeruniverse.api_limits.hits+1 END,
 expires_at=CASE WHEN pokeruniverse.api_limits.expires_at<=now() THEN now()+duration ELSE pokeruniverse.api_limits.expires_at END
 RETURNING hits INTO n;
 RETURN n<=max_hits;
END $$;

CREATE FUNCTION pokeruniverse.room_list() RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.created_at DESC),'[]'::jsonb)
 FROM (SELECT r.id,r.game_id,g.name AS game,r.name,r.capacity,count(p.session_id)::int AS players,r.created_at
 FROM pokeruniverse.game_rooms r JOIN pokeruniverse.games g ON g.id=r.game_id
 JOIN pokeruniverse.game_room_players p ON p.room_id=r.id
 GROUP BY r.id,g.name ORDER BY r.created_at DESC LIMIT 200) q
$$;

CREATE FUNCTION pokeruniverse.room_details(rid uuid, sid uuid) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
 SELECT jsonb_build_object('id',r.id,'name',r.name,'game_id',r.game_id,'game',g.name,'capacity',r.capacity,'is_host',r.host_session=sid,
 'players',coalesce((SELECT jsonb_agg(jsonb_build_object('username',u.username,'ready',p.ready,'host',p.session_id=r.host_session,'me',p.session_id=sid) ORDER BY p.joined_at)
 FROM pokeruniverse.game_room_players p JOIN pokeruniverse.user_sessions s ON s.id=p.session_id JOIN pokeruniverse.users u ON u.id=s.user_id WHERE p.room_id=r.id),'[]'::jsonb))
 FROM pokeruniverse.game_rooms r JOIN pokeruniverse.games g ON g.id=r.game_id WHERE r.id=rid
$$;

CREATE FUNCTION pokeruniverse.api(action text, data jsonb, token_hash_arg text, ip_key text) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE uid uuid; sid uuid; uname text; rid uuid; existing_room uuid; host uuid; seats int; n int;
 game_row pokeruniverse.games%ROWTYPE; credential pokeruniverse.user_credentials%ROWTYPE; body_text text; room_name text; settings_value jsonb; profile_data jsonb;
BEGIN
 PERFORM pokeruniverse.cleanup();
 IF action IN ('register','login','recover') THEN
  uname:=trim(coalesce(data->>'username',''));
  IF uname !~ '^[A-Za-z0-9_]{3,24}$' THEN RETURN jsonb_build_object('status',400,'error','Username must contain 3–24 letters, digits or underscores.'); END IF;
  IF NOT pokeruniverse.take_limit('auth-ip:'||ip_key,30,interval '10 minutes') OR NOT pokeruniverse.take_limit('auth-user:'||lower(uname),8,interval '10 minutes') THEN
   RETURN jsonb_build_object('status',429,'error','Too many attempts. Try again in 10 minutes.');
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
  INSERT INTO pokeruniverse.game_rooms(host_session,game_id,name,capacity) VALUES(sid,game_row.id,room_name,seats) RETURNING id INTO rid;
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
END $$;

-- The schema is accessed ONLY through the server-side Edge Function. No Data API grants.
DO $$ DECLARE t record; BEGIN
 FOR t IN SELECT tablename FROM pg_tables WHERE schemaname='pokeruniverse' LOOP
  EXECUTE format('ALTER TABLE pokeruniverse.%I ENABLE ROW LEVEL SECURITY',t.tablename);
 END LOOP;
END $$;
REVOKE ALL ON ALL TABLES IN SCHEMA pokeruniverse FROM PUBLIC,anon,authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA pokeruniverse FROM PUBLIC,anon,authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA pokeruniverse FROM PUBLIC,anon,authenticated;
COMMIT;
