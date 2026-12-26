import { DECK, CARD_BY_ID } from '../../cards/shared/deck.js';
export const RULES = Object.freeze({initial:5, maxDeploy:5, reinforcement:5, wrapDeclarations:true, roundLimit:200});
export const rank = id => {const c=CARD_BY_ID.get(id); if(!c)throw Error('Unknown card: '+id);return ({A:1,J:11,Q:12,K:13})[c.rank]??Number(c.rank);};
export const label = n => ({1:'A',11:'J',12:'Q',13:'K'})[n]??String(n);
export function declarations(id,wrap=RULES.wrapDeclarations){const n=rank(id);return [n-1,n,n+1].map(v=>wrap?(v+12)%13+1:v).filter(v=>v>=1&&v<=13);}
// Signed declaration step along the circular rank sequence, not combat strength.
export function declarationDelta(actual,declared,wrap=RULES.wrapDeclarations){
  if(wrap&&actual===1&&declared===13)return -1;
  if(wrap&&actual===13&&declared===1)return 1;
  return declared-actual;
}
export function compare(a,b){const x=rank(a),y=rank(b);return x===y?0:x===1&&y===13?1:x===13&&y===1?-1:Math.sign(x-y);}
export function shuffle(items,random=Math.random){const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
const clone=s=>structuredClone(s);
function draw(p,n){const added=p.deck.splice(0,n);p.hand.push(...added);return added.length;}
const total=p=>p.deck.length+p.hand.length+p.recovering.length;
function prepare(s,random){
  s.settled=false; s.orders=[null,null]; s.results=[]; s.count=0;
  for(const p of s.players){const due=p.recovering.filter(c=>c.availableOn<=s.round);p.recovering=p.recovering.filter(c=>c.availableOn>s.round);if(due.length){p.deck=shuffle([...p.deck,...due.map(c=>c.id)],random);s.log.push(`${p.name}: ${due.length} recovered to deck.`);}}
  const alive=s.players.map(total);if(alive.some(n=>n===0)){s.phase='ended';s.winner=alive[0]===alive[1]?'draw':alive[0]===0?1:0;return;}
  if(s.round>RULES.roundLimit){s.phase='ended';s.winner='draw';s.log.push('Prototype turn limit reached.');return;}
  if(s.players.some(p=>p.hand.length===0)){const added=s.players.map(p=>draw(p,RULES.reinforcement));s.log.push(`Reinforcements: you +${added[0]}, enemy +${added[1]}.`);}
  s.count=Math.min(RULES.maxDeploy,...s.players.map(p=>p.hand.length));s.orders=[null,null];s.results=[];
  // If no available force can deploy but recovering cards remain, skip combat for this turn.
  s.phase=s.count?'defend':'recovery';if(!s.count)s.log.push('No engagement this turn. Await recovery.');
}
export function newMatch({random=Math.random,decks=[DECK.map(c=>c.id),DECK.map(c=>c.id)],defender=0}={}){
  const players=decks.map((d,i)=>({name:i?'Enemy':'You',deck:shuffle(d,random),hand:[],recovering:[],eliminated:[]}));players.forEach(p=>draw(p,RULES.initial));
  const s={players,round:1,defender,count:0,phase:'defend',orders:[null,null],results:[],winner:null,log:[],humanDeclarations:{under:0,truth:0,over:0}};prepare(s,random);return s;
}
export function actor(s){return s.phase==='defend'?s.defender:s.phase==='attack'?1-s.defender:null;}
export function validateOrder(s,who,order){if(actor(s)!==who)throw Error('Not this player’s turn.');if(!Array.isArray(order)||order.length!==s.count)throw Error(`Deploy exactly ${s.count} cards.`);const ids=order.map(o=>o.id);if(new Set(ids).size!==ids.length||ids.some(id=>!s.players[who].hand.includes(id)))throw Error('Cards must be unique and in your hand.');if(s.phase==='defend'&&order.some(o=>!declarations(o.id).includes(o.declared)))throw Error('Invalid declared rank.');}
export function submitOrder(state,who,order){validateOrder(state,who,order);const s=clone(state);s.orders[who]=order.map(o=>({id:o.id,...(s.phase==='defend'?{declared:o.declared}:{})}));if(s.phase==='defend'){s.phase='attack';return s;}
  s.phase='revealed';s.settled=false;s.results=s.orders[0].map((o,i)=>({you:o.id,enemy:s.orders[1][i].id,outcome:compare(o.id,s.orders[1][i].id)}));return s;}
// Apply each engagement exactly once, preserving orders/results for the battle report.
export function settleCombat(state,random=Math.random){
  if(state.phase!=='revealed')throw Error('No revealed engagement to settle.');
  if(state.settled)return state;
  const s=clone(state);
  // Learn only from the human defender's publicly revealed cards, once per engagement.
  // Aggregate counts live in this match object, never in persistent storage.
  if(s.defender===0){
    const counts=s.humanDeclarations??={under:0,truth:0,over:0};
    for(const o of s.orders[0]){
      const delta=declarationDelta(rank(o.id),o.declared);
      counts[delta<0?'under':delta>0?'over':'truth']++;
    }
  }
  for(let who=0;who<2;who++){
    const p=s.players[who],used=new Set(s.orders[who].map(o=>o.id)),wins=[];
    p.hand=p.hand.filter(id=>!used.has(id));
    s.results.forEach((r,i)=>{
      const id=s.orders[who][i].id,result=who===0?r.outcome:-r.outcome;
      if(result>0)wins.push(id);
      else if(result===0)p.recovering.push({id,availableOn:s.round+2});
      else p.eliminated.push(id);
    });
    // Winning cards return to the deck. No replacement draws here.
    if(wins.length)p.deck=shuffle([...p.deck,...wins],random);
  }
  const w=s.results.filter(r=>r.outcome>0).length,l=s.results.filter(r=>r.outcome<0).length,t=s.count-w-l;
  s.log.push(`Turn ${s.round}: ${w} wins, ${l} losses, ${t} ties.`);
  s.settled=true;
  return s;
}
export function nextTurn(state,random=Math.random){
  if(!['revealed','recovery'].includes(state.phase))throw Error('Finish the engagement first.');
  const s=clone(state.phase==='revealed'?settleCombat(state,random):state);
  s.round++;s.defender=1-s.defender;prepare(s,random);return s;
}
// Only information the AI is entitled to know. Never include the opponent's hidden IDs or deck order.
export function observation(s,who){return {round:s.round,phase:s.phase,ownHand:s.players[who].hand.map(id=>({id,rank:rank(id)})),deployCount:s.count,enemyHandCount:s.players[1-who].hand.length,enemyDeclaredRanks:s.phase==='attack'?s.orders[s.defender].map(o=>o.declared):[],rules:`A=1 beats K=13; otherwise higher wins; winning cards return to deck without replacement draws; losing cards are permanently eliminated; tied cards recover for the entire next turn, then return to deck; both players draw up to five only if either hand is empty; defender may declare true rank or +/-1 ${RULES.wrapDeclarations?'with wrapping (A may declare K/A/2; K may declare Q/K/A)':'without wrapping'}. Maximize survivors.`,recentReports:s.log.slice(-4)};}

