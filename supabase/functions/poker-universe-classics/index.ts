import {create,move,view} from "./game.mjs";
import postgres from "npm:postgres@3.4.7";

const url = Deno.env.get("SUPABASE_DB_URL");
if (!url) throw new Error("Database unavailable");
const sql = postgres(url, { max: 1, prepare: false, idle_timeout: 10, connect_timeout: 10 });
const origin = "https://jpwoong-cmyk.github.io";
const headers = {
  "Content-Type": "application/json", "Cache-Control": "no-store",
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers": "content-type,x-pu-session",
  "Access-Control-Allow-Methods": "POST,OPTIONS",
  "Vary": "Origin", "X-Content-Type-Options": "nosniff"
};
const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers });

Deno.serve(async req => {
  if (req.headers.get("origin") && req.headers.get("origin") !== origin) return reply({ error: "Origin not permitted." }, 403);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return reply({ error: "Method not allowed." }, 405);
  const token = req.headers.get("x-pu-session") || "";
  if (!/^[a-f0-9]{64}$/.test(token)) return reply({ error: "Please sign in." }, 401);
  try {
    const raw = await req.text();
    if (raw.length > 768) return reply({ error: "Invalid request." }, 400);
    let input;
    try { input = JSON.parse(raw); } catch { return reply({ error: "Invalid request." }, 400); }

    const room=input?.room;
    if(typeof room!=='string'||!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(room)
       || !['start','sync','hit','stand','skip','draw','pass','play'].includes(input.action))
      return reply({error:'Invalid request.'},400);
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('pu-session:'+token))),b=>b.toString(16).padStart(2,'0')).join('');
    return await sql.begin(async tx=>{
      const [user]=await tx`select id,user_id from pokeruniverse.user_sessions where token_hash=${hash} and expires_at>now()`;
      if(!user)return reply({error:'Please sign in again.'},401);
      const [r]=await tx`select r.* from pokeruniverse.game_rooms r where id=${room}
        and game_id in ('big-two','in-between','ban-luck')
        and exists(select 1 from pokeruniverse.game_room_players where room_id=r.id and session_id=${user.id}) for update`;
      if(!r)return reply({error:'This table is closed.'},403);
      const seats=await tx`select p.session_id as sid,u.id as uid,u.username as name,p.ready
        from pokeruniverse.game_room_players p join pokeruniverse.user_sessions s on s.id=p.session_id
        join pokeruniverse.users u on u.id=s.user_id where room_id=${room} and s.expires_at>now()
        and p.heartbeat_at>now()-interval '2 minutes'
        order by (p.session_id=${r.host_session}) desc,p.joined_at,p.session_id for share of p,s`;
      const i=seats.findIndex(p=>p.sid===user.id);
      if(i<0)return reply({error:'Seat expired.'},403);
      const [row]=await tx`select *,changed_at<now()-interval '2 minutes' as expired
        from pokeruniverse.classic_tables where room_id=${room} for update`;
      let state=row?.state,id=row?.match_id;
      if(state && (seats.length!==state.players.length||seats.some((p,j)=>p.sid!==state.players[j].sid)
         || (!state.finished&&row.expired))){
        await tx`delete from pokeruniverse.classic_tables where room_id=${room}`;
        state=null;
      }
      if(input.action==='start'){
        if(r.host_session!==user.id||seats.length!==r.capacity||!seats.every(p=>p.ready)||state&&!state.finished)
          return reply({error:'The host can start once every seat is filled and ready.'},409);
        if(new Set(seats.map(p=>p.uid)).size!==seats.length)return reply({error:'Each seat needs a different account.'},409);
        state=create(r.game_id,Array.from(seats),r.banker_rounds??1);
        id=crypto.randomUUID();
        await tx`insert into pokeruniverse.classic_tables(room_id,match_id,state)
          values(${room},${id},${tx.json(state)}) on conflict(room_id) do update set
          state=excluded.state,match_id=excluded.match_id,changed_at=clock_timestamp()`;
        await tx`update pokeruniverse.game_room_players set ready=false where room_id=${room}`;
      }else if(input.action!=='sync'){
        if(!state||id!==input.id)return reply({error:'Match ended or changed.'},409);
        try{move(state,i,input)}catch(e){return reply({error:e instanceof Error?e.message:'Invalid move.'},409)}
        if(state.finished){
          // Serialize per wallet in a stable order. A repeated request cannot settle twice.
          for(const p of [...state.players].sort((a,b)=>a.uid.localeCompare(b.uid))){
            const j=state.players.indexOf(p);
            await tx`insert into pokeruniverse.player_wallets(user_id) values(${p.uid}) on conflict do nothing`;
            await tx`select user_id from pokeruniverse.player_wallets where user_id=${p.uid} for update`;
            const [recent]=await tx`select 1 from pokeruniverse.credit_ledger where user_id=${p.uid}
              and event_key like 'classic:%' and created_at>clock_timestamp()-interval '60 seconds' limit 1`;
            if(recent)state.rewards[j]=0;
            if(state.rewards[j])await tx`insert into pokeruniverse.credit_ledger(user_id,event_key,delta,reason)
              values(${p.uid},${'classic:'+id},${state.rewards[j]},${'Classic · '+state.game})`;
          }
        }
        await tx`update pokeruniverse.classic_tables set state=${tx.json(state)},changed_at=clock_timestamp() where room_id=${room}`;
      }
      return reply(state?{id,...view(state,i)}:{waiting:true});
    });
  } catch(e){console.error('Classic transaction', (e as any)?.code||'failed');return reply({error:'Table unavailable. Please retry.'},503)}
});
