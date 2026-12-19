import postgres from "npm:postgres@3.4.7";

const dbUrl = Deno.env.get("SUPABASE_DB_URL");
if (!dbUrl) throw new Error("Database connection unavailable");
const sql = postgres(dbUrl, { max: 1, prepare: false, idle_timeout: 10, connect_timeout: 10 });
const origin = "https://jpwoong-cmyk.github.io";
const actions = new Set(["register","login","recover","me","settings","collection","logout","lounge_guest","lounge_sync","lounge_send","lounge_leave","rooms","room_create","room_join","room_sync","room_ready","room_leave","room_invite"]);
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const enc = new TextEncoder();
const hash = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(s))),b=>b.toString(16).padStart(2,"0")).join("");
const token = () => Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,"0")).join("");
function code(n: number) {
  return Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>alphabet[b&31]).join("");
}
const pretty = (s: string) => s.match(/.{1,4}/g)!.join("-");
const normalize = (v: unknown) => typeof v==="string" ? v.toUpperCase().replace(/[\s-]/g,"") : "";
function reply(data: unknown,status=200) {
  return new Response(JSON.stringify(data), {status,headers:{"Content-Type":"application/json","Cache-Control":"no-store","Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"content-type,x-pu-session","Access-Control-Allow-Methods":"POST,GET,OPTIONS","Vary":"Origin","X-Content-Type-Options":"nosniff"}});
}
Deno.serve(async req=>{
  if(req.headers.get("origin") && req.headers.get("origin")!==origin) return reply({error:"Origin not permitted"},403);
  if(req.method==="OPTIONS") return new Response(null,{status:204,headers:{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"content-type,x-pu-session","Access-Control-Allow-Methods":"POST,GET,OPTIONS","Vary":"Origin"}});
  if(req.method==="GET") {
    try { await sql`select 1 from pokeruniverse.games limit 1`; return reply({ok:true,service:"Poker Universe"}); }
    catch { return reply({error:"Service unavailable"},503); }
  }
  if(req.method!=="POST") return reply({error:"Method not allowed"},405);
  try {
    if(Number(req.headers.get("content-length")||0)>8192) return reply({error:"Request too large"},413);
    const raw=await req.text();
    if(raw.length>8192) return reply({error:"Request too large"},413);
    let incoming;
    try { incoming=JSON.parse(raw); } catch { return reply({error:"Invalid JSON"},400); }
    if(!incoming || typeof incoming!=="object" || Array.isArray(incoming)) return reply({error:"Invalid request"},400);
    const action=incoming.action;
    if(typeof action!=="string" || !actions.has(action)) return reply({error:"Unknown action"},400);
    // Public read-only Lounge snapshot. No guest session, message, or account is created.
    if(action==="lounge_guest") {
      const [row]=await sql`WITH active_sessions AS (
  SELECT id,user_id FROM pokeruniverse.user_sessions WHERE expires_at>now()
), active_lounge AS (
  SELECT l.session_id,s.user_id FROM pokeruniverse.lounge_sessions l
  JOIN active_sessions s ON s.id=l.session_id
  WHERE l.heartbeat_at>=now()-interval '2 minutes'
), active_rooms AS (
  SELECT r.id,r.game_id,g.name AS game,r.name,r.capacity,
         count(p.session_id)::int AS players,r.created_at
  FROM pokeruniverse.game_rooms r
  JOIN pokeruniverse.games g ON g.id=r.game_id
  JOIN pokeruniverse.game_room_players p ON p.room_id=r.id
  JOIN active_sessions s ON s.id=p.session_id
  WHERE p.heartbeat_at>=now()-interval '2 minutes'
  GROUP BY r.id,g.name
  HAVING bool_or(p.session_id=r.host_session)
  ORDER BY r.created_at DESC LIMIT 200
), recent_messages AS (
  SELECT m.id,m.body,m.room_id,m.created_at,u.username
  FROM pokeruniverse.lounge_messages m
  JOIN active_lounge l ON l.session_id=m.session_id
  JOIN pokeruniverse.users u ON u.id=l.user_id
  WHERE m.created_at>=date_trunc('day',now() AT TIME ZONE 'Asia/Singapore') AT TIME ZONE 'Asia/Singapore'
  AND (m.room_id IS NULL OR EXISTS(SELECT 1 FROM active_rooms r WHERE r.id=m.room_id))
  ORDER BY m.id DESC LIMIT 150
)
SELECT jsonb_build_object(
  'online',(SELECT count(*)::int FROM active_lounge),
  'rooms',coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC) FROM active_rooms r),'[]'::jsonb),
  'messages',coalesce((SELECT jsonb_agg(to_jsonb(m) ORDER BY m.id) FROM recent_messages m),'[]'::jsonb)
) AS result`;
      return reply(row.result);
    }
    const auth=["register","login","recover"].includes(action);
    const input:Record<string,unknown>={};
    let newToken="",passcode="",recovery="";
    let tokenHash="";
    let ipHash="";
    if(auth) {
      const username=typeof incoming.username==="string"?incoming.username.trim():"";
      if(!/^[A-Za-z0-9_]{3,24}$/.test(username)) return reply({error:"Use 3–24 letters, digits or underscores."},400);
      input.username=username;
      // A short-lived, keyed network identifier is used only for abuse throttling.
      const ip=(req.headers.get("cf-connecting-ip")||req.headers.get("x-real-ip")||req.headers.get("x-forwarded-for")||"unknown").split(",")[0].trim();
      ipHash=await hash("pu-ip:"+dbUrl+":"+ip);
      if(action==="login") {
        const entered=normalize(incoming.passcode);
        if(!/^[A-HJ-NP-Z2-9]{20}$/.test(entered)) return reply({error:"Enter the generated 20-character passcode."},400);
        input.pass_hash=await hash("pu-pass:"+username.toLowerCase()+":"+entered);
      }
      if(action==="recover") {
        const entered=normalize(incoming.recovery);
        if(!/^[A-HJ-NP-Z2-9]{32}$/.test(entered)) return reply({error:"Enter the generated recovery code."},400);
        input.recovery_hash=await hash("pu-recover:"+username.toLowerCase()+":"+entered);
      }
      if(action!=="login") {
        passcode=code(20); recovery=code(32);
        input.new_pass_hash=await hash("pu-pass:"+username.toLowerCase()+":"+passcode);
        input.new_recovery_hash=await hash("pu-recover:"+username.toLowerCase()+":"+recovery);
      }
      newToken=token(); input.new_token_hash=await hash("pu-session:"+newToken);
    } else {
      const session=req.headers.get("x-pu-session")||"";
      if(!/^[a-f0-9]{64}$/.test(session)) return reply({error:"Please sign in."},401);
      tokenHash=await hash("pu-session:"+session);
      if(action==="lounge_send") input.body=typeof incoming.body==="string"?incoming.body:"";
      if(action==="settings") {
        const s=incoming.settings;
        if(!s || !["music","speech","effects"].every(k=>Number.isInteger(s[k])&&s[k]>=0&&s[k]<=100)) return reply({error:"Invalid settings."},400);
        input.settings={music:s.music,speech:s.speech,effects:s.effects};
      }
      if(action==="room_create") {
        input.game_id=typeof incoming.game_id==="string"?incoming.game_id:"";
        input.name=typeof incoming.name==="string"?incoming.name:"";
        if(!Number.isInteger(incoming.capacity)) return reply({error:"Invalid seat count."},400);
        input.capacity=incoming.capacity;
      }
      if(action.startsWith("room_")&&action!=="room_create") {
        const id=incoming.room_id;
        if(typeof id!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return reply({error:"Invalid room ID."},400);
        input.room_id=id;
        if(action==="room_ready") input.ready=incoming.ready===true;
      }
    }
    const [row]=await sql`select pokeruniverse.api(${action}, ${sql.json(input)}::jsonb, ${tokenHash}, ${ipHash}) as result`;
    const result=row.result;
    if(result.error) return reply({error:result.error},result.status||400);
    if(auth) {
      result.token=newToken;
      if(passcode) {result.passcode=pretty(passcode); result.recovery=pretty(recovery);}
    }
    return reply(result);
  } catch(e) {
    // Avoid logging requests, tokens, database connection strings, or chat content.
    console.error("Poker Universe request failed", e instanceof Error ? e.name : "UnknownError");
    return reply({error:"Service temporarily unavailable. Try again."},503);
  }
});
