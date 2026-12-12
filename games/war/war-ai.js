import {RULES,actor,rank,declarations,observation,validateOrder,shuffle} from './war-engine.js';
const score=(x,y)=>x===y?.15:x===1&&y===13?1:x===13&&y===1?-1:x>y?1:-1;
const expected=(id,d)=>{const possible=[d-1,d,d+1].map(n=>RULES.wrapDeclarations?(n+12)%13+1:n).filter(n=>n>=1&&n<=13);return possible.reduce((v,n)=>v+score(rank(id),n),0)/possible.length;};
// Generate compact complete legal plans, then let the LLM choose a plan in one call.
export function plans(s,who=1,random=Math.random){
  if(actor(s)!==who)throw Error('AI is not the active player.');
  const hand=s.players[who].hand, count=s.count, defend=s.phase==='defend', result=[], seen=new Set();
  function add(order){validateOrder(s,who,order);const key=JSON.stringify(order);if(!seen.has(key)){seen.add(key);result.push({id:`plan-${result.length+1}`,order});}}
  const sorted=[...hand].sort((a,b)=>rank(b)-rank(a));
  if(defend){
    for(const h of [sorted,shuffle(hand,random),[...sorted].reverse(),shuffle(hand,random)]){
      for(const style of ['truth','high','low','mixed']) add(h.slice(0,count).map(id=>{const ds=declarations(id);return {id,declared:style==='truth'?rank(id):style==='high'?ds.at(-1):style==='low'?ds[0]:ds[Math.floor(random()*ds.length)]};}));
    }
  }else{
    const ds=s.orders[s.defender].map(o=>o.declared);
    function greedy(slots,preferWeak){const available=[...hand],order=Array(count);for(const i of slots){available.sort((a,b)=>expected(b,ds[i])-expected(a,ds[i])||(preferWeak?rank(a)-rank(b):rank(b)-rank(a)));order[i]={id:available.shift()};}return order;}
    const indexes=ds.map((_,i)=>i);for(const slots of [indexes,[...indexes].sort((a,b)=>ds[b]-ds[a]),[...indexes].sort((a,b)=>ds[a]-ds[b]),shuffle(indexes,random)])for(const weak of [true,false])add(greedy(slots,weak));
    for(let i=0;i<8;i++)add(shuffle(hand,random).slice(0,count).map(id=>({id})));
    result.sort((a,b)=>b.order.reduce((n,o,i)=>n+expected(o.id,ds[i]),0)-a.order.reduce((n,o,i)=>n+expected(o.id,ds[i]),0));
  }
  return result;
}
export async function chooseWarOrder(s,client,signal){const legalActions=plans(s);const selected=await client.chooseAction({gameId:'war',observation:observation(s,1),legalActions,signal});const chosen=legalActions.find(p=>p.id===selected.id);if(!chosen)throw Error('Unknown plan.');validateOrder(s,1,chosen.order);return chosen.order;}
