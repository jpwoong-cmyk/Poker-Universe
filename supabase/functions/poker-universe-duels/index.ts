import {start,step,done,actor,reward,visible,infer} from "./duel.mjs";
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
    if (raw.length > 11000) return reply({ error: "Invalid request." }, 400);
    let input;
    try { input = JSON.parse(raw); } catch { return reply({ error: "Invalid request." }, 400); }

    const {game,action,id,revision,move,room}=input??{};
    const human=typeof room==='string';
    if(input?.version!==29)return reply({error:'Refresh the game for the new opponent modes.'},409);
    if(!['war','black-or-red'].includes(game)||!['start','move','think','sync'].includes(action)
        ||(human&&(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(room)||action==='think')))
      return reply({error:'Invalid operation.'},400);
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('pu-session:'+token))),b=>b.toString(16).padStart(2,'0')).join('');
    // Never keep a database transaction open while waiting for inference.
    const transact=async(decision?:any)=>sql.begin(async tx=>{
      const [user]=await tx`select id,user_id as uid from pokeruniverse.user_sessions where token_hash=${hash} and expires_at>now() for share`;
      if(!user)return reply({error:'Sign in again to play.'},401);
      let seats:any[]=[user],i=0,row:any;
      if(human){
        const [r]=await tx`select host_session from pokeruniverse.game_rooms r where id=${room} and game_id=${game}
          and capacity=2 and exists(select 1 from pokeruniverse.game_room_players where room_id=r.id and session_id=${user.id}) for update`;
        if(!r)return reply({error:'Room closed.'},403);
        seats=await tx`select p.session_id as sid,u.id as uid,u.username as name,p.ready
          from pokeruniverse.game_room_players p join pokeruniverse.user_sessions s on s.id=p.session_id
          join pokeruniverse.users u on u.id=s.user_id where p.room_id=${room} and s.expires_at>now()
          and p.heartbeat_at>now()-interval '2 minutes' order by (p.session_id=${r.host_session}) desc for share of p,s`;
        i=seats.findIndex(p=>p.sid===user.id);
        if(i<0)return reply({error:'Seat expired.'},403);
        const [pair]=await tx`select match_id,state,changed_at<now()-interval '5 minutes' as stale
          from pokeruniverse.classic_tables where room_id=${room} for update`;
        if(pair&&seats.length===2&&seats.every((p,j)=>p.sid===pair.state.players[j].sid)&&(!pair.stale||pair.state.finished))
          row={match_id:pair.match_id,...pair.state};
        if(action==='start'&&(r.host_session!==user.id||seats.length!==2||seats[0].uid===seats[1].uid||
            !seats.every(p=>p.ready)||(row&&!row.finished)))return reply({error:'Both players must be ready. Only the host can start.'},409);
      }else{
        await tx`select pg_advisory_xact_lock(hashtextextended(${user.uid}::text,2701))`;
        const [solo]=await tx`select * from pokeruniverse.verified_duels where user_id=${user.uid} and game=${game}
          and updated_at>now()-interval '2 hours' for update`;
        if(solo?.state?.version===29)row={match_id:solo.match_id,...solo.state};
      }
      const packet=()=>{
        const s=row.state;
        const state=visible(s,i);
        const paid=row.paid?.[i]||0;
        if(row.finished)state.receipt=paid?'+'+paid+' PU Credits':'No PU · one duel payout per minute';
        return reply({id:row.match_id,revision:row.revision,done:row.finished,paid,state,
          opponent:human?seats[1-i].name:'LLM',battle:row.battle?visible(row.battle,i):null,
          placement:row.placement?.seat===1-i?{card:row.placement.card,spot:row.placement.spot}:null});
      };
      if(action==='start'){
        row={match_id:crypto.randomUUID(),version:29,players:seats.map(p=>({sid:p.sid,uid:p.uid})),
          state:start(game),revision:0,finished:false};
        if(human)await tx`update pokeruniverse.game_room_players set ready=false where room_id=${room}`;
      }else{
        if(!row||id&&row.match_id!==id)return action==='sync'&&!id?reply({waiting:true}):reply({error:'Match closed or expired. Return to the room.'},409);
        if(action==='sync'||(Number.isInteger(revision)&&revision>=0&&revision<row.revision))return packet();
        if(row.match_id!==id||revision!==row.revision||row.finished)return reply({error:'This turn has ended.'},409);
        const who=action==='think'?1:i;
        if(actor(row.state)!==who)return reply({error:'Wait for your turn.'},409);
        if(action==='think'&&!decision){
          if(row.lease>Date.now())return reply({error:'AI is still deciding. Retry shortly.'},409);
          row.lease=Date.now()+45000;
          await tx`update pokeruniverse.verified_duels set state=${tx.json(row)} where match_id=${id}`;
          return {snapshot:row.state,lease:row.lease};
        }
        if(decision&&row.lease!==decision.lease)return reply({error:'Decision expired. Retry.'},409);
        delete row.lease;
        let result;
        try{result=step(game,row.state,who,decision?decision.move:move)}
        catch{return reply({error:'Illegal move. Check your cards.'},400)}
        row.state=result.state;
        if(result.battle)row.battle=result.battle;
        if(result.placement)row.placement=result.placement;
        row.revision++;
        row.finished=done(row.state);
        if(row.finished){
          row.paid=[];
          for(const p of [...seats].sort((a,b)=>a.uid.localeCompare(b.uid))){
            const j=seats.indexOf(p);
            await tx`insert into pokeruniverse.player_wallets(user_id) values(${p.uid}) on conflict do nothing`;
            await tx`select user_id from pokeruniverse.player_wallets where user_id=${p.uid} for update`;
            const [recent]=await tx`select 1 from pokeruniverse.credit_ledger where user_id=${p.uid}
              and event_key like 'duel:%' and created_at>clock_timestamp()-interval '60 seconds' limit 1`;
            row.paid[j]=recent?0:reward(game,row.state,j);
            if(row.paid[j])await tx`insert into pokeruniverse.credit_ledger(user_id,event_key,delta,reason)
              values(${p.uid},${'duel:'+id},${row.paid[j]},${(game==='war'?'WAR':'Black or Red')+(human?' · PvP':' · LLM')+(row.state.winner===j?' · Victory':' · Completed')})`;
          }
        }
      }
      if(human)await tx`insert into pokeruniverse.classic_tables(room_id,match_id,state) values(${room},${row.match_id},${tx.json(row)})
        on conflict(room_id) do update set match_id=excluded.match_id,state=excluded.state,changed_at=clock_timestamp()`;
      else await tx`insert into pokeruniverse.verified_duels(user_id,game,match_id,revision,state,response)
        values(${user.uid},${game},${row.match_id},${row.revision},${tx.json(row)},'{}'::jsonb)
        on conflict(user_id,game) do update set match_id=excluded.match_id,revision=excluded.revision,state=excluded.state,response='{}'::jsonb,updated_at=clock_timestamp()`;
      return packet();
    });
    const first=await transact();
    if(first instanceof Response)return first;
    let choice;
    try{choice=await infer(game,first.snapshot,input.connection)}
    catch(e){
      await sql`update pokeruniverse.verified_duels set state=state-'lease' where match_id=${id} and revision=${revision}
        and (state->>'lease')::bigint=${first.lease}`;
      const code=e instanceof Error?e.message:'';
      return reply({error:['401','403'].includes(code)?'Reconnect your AI and retry.':'LLM unavailable. Retry this turn.'},422);
    }
    return await transact({lease:first.lease,move:choice});
  }catch(e){console.error('Duel transaction',(e as any)?.code||'failed');return reply({error:'Verification unavailable. Retry your move.'},503)}
});
