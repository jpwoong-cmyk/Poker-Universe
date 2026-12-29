import {start,visible,step} from "./duel.mjs";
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
    if (raw.length > 1200) return reply({ error: "Invalid request." }, 400);
    let input;
    try { input = JSON.parse(raw); } catch { return reply({ error: "Invalid request." }, 400); }

    const {game,action,id,revision,move}=input??{};
    if(!['war','black-or-red'].includes(game)||!['start','move'].includes(action))return reply({error:'Invalid operation.'},400);
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('pu-session:'+token))),b=>b.toString(16).padStart(2,'0')).join('');
    return await sql.begin(async tx=>{
      const [user]=await tx`select user_id as uid from pokeruniverse.user_sessions where token_hash=${hash} and expires_at>now() for share`;
      if(!user)return reply({error:'Sign in again to play verified matches.'},401);
      const uid=user.uid;
      await tx`select pg_advisory_xact_lock(hashtextextended(${uid}::text, 2701))`;
      const [row]=await tx`select *,clock_timestamp()-updated_at>interval '2 hours' as stale from pokeruniverse.verified_duels where user_id=${uid} and game=${game} for update`;
      if(action==='start'){
        const state=start(game),match=crypto.randomUUID();
        const response={id:match,revision:0,state:visible(state)};
        await tx`insert into pokeruniverse.verified_duels(user_id,game,match_id,state,response)
           values(${uid},${game},${match},${tx.json(state)},${tx.json(response)})
           on conflict(user_id,game) do update set match_id=excluded.match_id,revision=0,state=excluded.state,response=excluded.response,updated_at=clock_timestamp()`;
        return reply(response);
      }
      if(!row||row.stale||row.match_id!==id)return reply({error:'Match expired or replaced. Start a new match.'},409);
      // If a response was lost, replay only the previously committed response.
      if(revision===row.revision-1&&row.revision>0)return reply(row.response);
      if(revision!==row.revision||row.response.done)return reply({error:'Turn expired. Start a new match.'},409);
      let result;
      try{result=step(game,row.state,move)}catch{return reply({error:'Illegal move. Check your cards and try again.'},400)}
      const {state,animation,award}=result;
      let paid=0;
      if(award){
        await tx`insert into pokeruniverse.player_wallets(user_id) values(${uid}) on conflict do nothing`;
        await tx`select user_id from pokeruniverse.player_wallets where user_id=${uid} for update`;
        const [recent]=await tx`select 1 from pokeruniverse.credit_ledger where user_id=${uid}
          and event_key like 'duel:%' and created_at>clock_timestamp()-interval '60 seconds' limit 1`;
        if(!recent){
          await tx`insert into pokeruniverse.credit_ledger(user_id,event_key,delta,reason)
            values(${uid},${'duel:'+id},${award},${(game==='war'?'WAR':'Black or Red')+(state.winner===0?' · Victory':' · Completed')})`;
          paid=award;
        }
      }
      const response={id,revision:revision+1,state:visible(state),animation,done:!!award,paid};
      await tx`update pokeruniverse.verified_duels set revision=revision+1,state=${tx.json(award?{}:state)},response=${tx.json(response)},updated_at=clock_timestamp() where match_id=${id}`;
      return reply(response);
    });
  }catch(e){console.error('Duel transaction',(e as any)?.code||'failed');return reply({error:'Verification unavailable. Retry your move.'},503)}
});
