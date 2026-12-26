import {actor,rank,declarations,declarationDelta,RULES,observation,validateOrder,shuffle} from './war-engine.js?v=rank-wrap-1';
const score=(x,y)=>x===y?.15:x===1&&y===13?1:x===13&&y===1?-1:x>y?1:-1;
const rounded=n=>Math.round(n*100)/100;
// Posterior heuristic: weight legal actual ranks by revealed human declaration tendencies.
// Pseudocounts avoid assuming a small sample is a certainty. No hidden cards are read.
function weights(s,who,d){
  const h=who===1?s.humanDeclarations:null;
  const options=[d-1,d,d+1].map(n=>RULES.wrapDeclarations?(n+12)%13+1:n).filter(n=>n>=1&&n<=13).map(n=>{const delta=declarationDelta(n,d);return {rank:n,weight:2+(h?.[delta<0?'under':delta>0?'over':'truth']??0)};});
  const total=options.reduce((n,o)=>n+o.weight,0);
  return options.map(o=>({rank:o.rank,probability:o.weight/total}));
}
const expected=(id,options)=>options.reduce((v,o)=>v+score(rank(id),o.rank)*o.probability,0);
const strategies={
  truth:'Truthful declarations: credible signals; useful when the attacker anticipates deception.',
  high:'Intimidation: overstate strength where legal to invite unnecessarily strong counters or discourage investment.',
  low:'Bait: understate strength where legal to invite weaker counters.',
  trap:'Selective bait: understate stronger cards, overstate weaker ones; keep other declarations credible.',
  reverse:'Reverse trap: overstate strong cards, understate weak ones to vary the apparent pattern.',
  mixed:'Mixed signals: combine truth, understatement and exaggeration.'
};
// Complete legal plans, not individual actions; still only one inference per engagement.
export function plans(s,who=1,random=Math.random){
  if(actor(s)!==who)throw Error('AI is not the active player.');
  const hand=s.players[who].hand,count=s.count,defend=s.phase==='defend',result=[],seen=new Set();
  const ds=defend?[]:s.orders[s.defender].map(o=>o.declared);
  const probabilities=ds.map(d=>weights(s,who,d));
  function add(order,strategy){
    validateOrder(s,who,order);
    const key=JSON.stringify(order);if(seen.has(key))return;seen.add(key);
    const details=defend?{bluffs:order.filter(o=>o.declared!==rank(o.id)).length}:{estimatedNetOutcome:rounded(order.reduce((n,o,i)=>n+expected(o.id,probabilities[i]),0))};
    result.push({order,strategy,...details});
  }
  const sorted=[...hand].sort((a,b)=>rank(b)-rank(a));
  if(defend){
    const strong=sorted.slice(0,count);
    const arrangements=[strong,shuffle(strong,random),[...sorted].reverse().slice(0,count),shuffle(hand,random).slice(0,count)];
    for(const cards of arrangements){
      for(const [style,description] of Object.entries(strategies)){
        const order=cards.map(id=>{
          const n=rank(id),legal=declarations(id),low=legal[0],high=legal.at(-1);
          let declared=n;
          if(style==='high')declared=high;
          else if(style==='low')declared=low;
          else if(style==='trap')declared=n>=8?low:n<=5?high:n;
          else if(style==='reverse')declared=n>=8?high:n<=5?low:n;
          else if(style==='mixed')declared=legal[Math.floor(random()*legal.length)];
          return {id,declared};
        });
        add(order,description);
      }
    }
  }else{
    function greedy(slots,preferWeak){
      const available=[...hand],order=Array(count);
      for(const i of slots){available.sort((a,b)=>expected(b,probabilities[i])-expected(a,probabilities[i])||(preferWeak?rank(a)-rank(b):rank(b)-rank(a)));order[i]={id:available.shift()};}
      return order;
    }
    const indexes=ds.map((_,i)=>i);
    for(const slots of [indexes,[...indexes].sort((a,b)=>ds[b]-ds[a]),[...indexes].sort((a,b)=>ds[a]-ds[b]),shuffle(indexes,random)])for(const weak of [true,false])add(greedy(slots,weak),'Counter deployment using estimated declaration probabilities.');
    // Globally optimize expected combat outcome over unique cards and at most five slots.
    const dp=Array(1<<count).fill(null);dp[0]={score:0,order:Array(count).fill(null)};
    for(const id of hand){for(let mask=dp.length-1;mask>=0;mask--){const prev=dp[mask];if(!prev)continue;for(let i=0;i<count;i++){if(mask&(1<<i))continue;const next=mask|(1<<i),v=prev.score+expected(id,probabilities[i]);if(!dp[next]||v>dp[next].score){const order=[...prev.order];order[i]={id};dp[next]={score:v,order};}}}}
    if(dp.at(-1))add(dp.at(-1).order,'Best estimated combined outcome under the probability heuristic.');
    for(let i=0;i<8;i++)add(shuffle(hand,random).slice(0,count).map(id=>({id})),'Alternative deployment; may preserve valuable reserves or exploit uncertainty.');
  }
  // Remove systematic first-position preference, while preserving the LLM's free choice.
  return shuffle(result,random).map((p,i)=>({id:`plan-${i+1}`,...p}));
}
export async function chooseWarOrder(s,client,signal){
  const legalActions=plans(s),view=observation(s,1);
  const h=s.humanDeclarations??{under:0,truth:0,over:0};
  view.humanDeclarationPattern={...h,sampleSize:h.under+h.truth+h.over,scope:'Revealed human defender declarations from this match only; small samples are uncertain.'};
  view.strategyObjective=s.phase==='defend'?'Legal deception is a core WAR tactic, not dishonesty outside the game. Select the plan that maximizes survival by misleading the attacker when beneficial. Understatements can bait weaker counters; exaggeration may draw costly counters away from stronger positions; truth may be a double bluff. Mix these strategically, not by a fixed bluff quota. Rank adjacency wraps: Ace can declare King/Ace/2 and King can declare Queen/King/Ace. This is a bluffing rule only; combat strength is unchanged. Consider Ace beating King and preserving reserves. A truthful plan is valid, but never prefer it merely for honesty. The attacker does not see the actual card.':'Use the public declared ranks and the human declaration pattern to infer possible actual ranks. The estimates are heuristics, not hidden-card knowledge or guarantees. Balance survival, Ace vs King and reserves.';
  if(s.phase==='attack')view.estimatedActualRanks=view.enemyDeclaredRanks.map(d=>weights(s,1,d).map(o=>({rank:o.rank,probability:rounded(o.probability)})));
  const input={gameId:'war',observation:view,legalActions};
  if(new TextEncoder().encode(JSON.stringify(input)).length>16384)throw Error('WAR AI request exceeds Worker limit.');
  const selected=await client.chooseAction({...input,signal});
  const chosen=legalActions.find(p=>p.id===selected.id);if(!chosen)throw Error('Unknown plan.');validateOrder(s,1,chosen.order);return chosen.order;
}

