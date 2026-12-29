import * as war from '../../../games/war/war-engine.js';
import * as bor from '../../../games/black-or-red/bor-engine.js';
const random=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
export function start(game){
  if(game==='war')return war.newMatch({random});
  if(game==='black-or-red')return bor.newMatch({random});
  throw Error('Invalid game');
}
import {chooseWarOrder} from '../../../games/war/war-ai.js';
import {chooseMove} from '../../../games/black-or-red/bor-ai.js';

export const done=s=>s.phase==='ended'||s.ended===true;
export const actor=s=>done(s)?null:s.phase?war.actor(s):s.turn;
export function reward(game,s,i){
  if(!done(s))return 0;
  return (game==='war'?5:10)+(s.winner===i?10:0);
}
export function visible(state,i){
  const s=structuredClone(state);
  // The two clients both render themselves as seat zero.
  if(i===1){
    s.players.reverse();
    if(typeof s.winner==='number')s.winner=1-s.winner;
    s.log=s.log.map(line=>line.replace(/\b(You|Enemy|Opponent|you|enemy|opponent)\b/g,w=>({
      You:s.phase?'Enemy':'Opponent',Enemy:'You',Opponent:'You',you:s.phase?'enemy':'opponent',enemy:'you',opponent:'you'
    })[w]).replace(/(Turn \d+: )(\d+) wins, (\d+) losses/,(_,a,b,c)=>a+c+' wins, '+b+' losses'));
    if(s.phase){
      s.defender=1-s.defender;s.orders.reverse();
      s.results=s.results.map(r=>({you:r.enemy,enemy:r.you,outcome:-r.outcome}));
    }else{
      s.turn=1-s.turn;
      for(const spot of Object.values(s.spots))for(const t of Object.values(spot)){
        if(t.holder!==null)t.holder=1-t.holder;
        t.initialAce.reverse();t.stacks.reverse();
        for(const [j,stack] of t.stacks.entries())for(const e of stack)e.owner=j;
        if(t.last)t.last=t.stacks.flat().find(e=>e.move===t.last.move);
      }
    }
  }
  for(const p of s.players)p.deck.fill(null);
  s.players[1].hand.fill(null);
  if(s.phase){
    s.players[0].name='You';s.players[1].name='Enemy';
    if(s.phase==='attack'&&s.defender===1)s.orders[1]=s.orders[1].map(({declared})=>({declared}));
  }
  s.log=s.log.slice(-12);
  return s;
}
export function step(game,state,i,move){
  if(actor(state)!==i)throw Error('Out of turn');
  if(game==='war'){
    if(!Array.isArray(move)||move.some(o=>!o||typeof o.id!=='string'))throw Error('Invalid deployment');
    let s=war.submitOrder(state,i,move);
    if(s.phase!=='revealed')return {state:s};
    const battle=war.settleCombat(s,random);
    s=battle;
    do{s=war.nextTurn(s,random)}while(s.phase==='recovery');
    // If every survivor has the same rank, even future recoveries can only tie.
    const survivors=s.players.flatMap(p=>[...p.deck,...p.hand,...p.recovering.map(c=>c.id)]);
    if(!done(s)&&new Set(survivors.map(war.rank)).size===1){
      s.phase='ended';s.winner='draw';s.count=0;
      s.log.push('Draw. All remaining cards have the same rank.');
    }
    s.log=s.log.slice(-16);
    return {state:s,battle};
  }
  const s=bor.play(state,i,{id:move});
  const [card,spot]=move.split(':');
  return {state:s,placement:{card,spot,seat:i}};
}
export async function infer(game,state,connection,fetcher=fetch){
  if(actor(state)!==1)throw Error('Not waiting for AI');
  const {token,capsule}=connection||{};
  if(typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token)||typeof capsule!=='string'||capsule.length>8192)throw Error('Reconnect your AI.');
  const client={async chooseAction({signal,...payload}){
    const r=await fetcher('https://poker-universe-ai.jpwoong.workers.dev/choose-action',{
      method:'POST',redirect:'error',signal,headers:{Origin:'https://jpwoong-cmyk.github.io',
        Authorization:'Bearer '+token,'Content-Type':'application/json',...(capsule?{'X-PU-Capsule':capsule}:{})},
      body:JSON.stringify(payload)
    });
    if(!r.ok)throw Error(String(r.status));
    return {id:(await r.json()).actionId};
  }};
  const signal=AbortSignal.timeout(40000);
  return game==='war'?chooseWarOrder(state,client,signal):(await chooseMove(state,client,signal)).id;
}
