import * as war from '../../../games/war/war-engine.js';
import * as bor from '../../../games/black-or-red/bor-engine.js';
const random=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
export function start(game){
  if(game==='war')return war.newMatch({random});
  if(game==='black-or-red')return bor.newMatch({random});
  throw Error('Invalid game');
}
export function visible(state){
  const s=structuredClone(state);
  for(const [i,p] of s.players.entries()){
    p.deck.fill(null);
    if(i===1)p.hand.fill(null);
  }
  if(s.phase==='attack')s.orders[1]=s.orders[1].map(({declared})=>({declared}));
  s.log=s.log.slice(-12);
  return s;
}
function commander(s){
  // Only use the commander's own hand, public declarations and prior reveals.
  const cards=war.shuffle(s.players[1].hand,random);
  if(s.phase==='defend')return cards.slice(0,s.count).map(id=>{
    const choices=war.declarations(id);
    return {id,declared:random()<0.52?war.rank(id):choices[random()<0.5?0:2]};
  });
  const {under,truth,over}=s.humanDeclarations;
  return s.orders[0].map(({declared})=>{
    const roll=random()*(under+truth+over+6);
    const target=(declared+12+(roll<under+1?1:roll<under+over+2?-1:0))%13+1;
    const cost=id=>{
      const r=war.rank(id);
      const beats=r===1&&target===13||r>target&&!(r===13&&target===1);
      return (beats?0:r===target?20:40)+r;
    };
    cards.sort((a,b)=>cost(a)-cost(b));
    return {id:cards.shift()};
  });
}
function dealer(s){
  const utility=t=>bor.COLORS.reduce((sum,c)=>{
    const gap=t.players[1].score[c]-t.players[0].score[c];
    const weight=1+1/(1+Math.abs(gap)/50);
    return sum+weight*(gap+['earning','rent'].reduce((v,key)=>{
      const spot=t.spots[key][c];
      return v+(spot.holder===null?0:(spot.holder===1?1:-1)*bor.value(spot.card)*Math.min(6,(104-t.move)/2));
    },0));
  },0);
  let best=null,score=-Infinity;
  for(const a of bor.legalActions(s,1)){
    const t=bor.play(s,1,a),u=utility(t)+random()*3;
    if(u>score){best={action:a,state:t};score=u}
  }
  return best;
}
export function step(game,state,move){
  let s=state,animation;
  if(game==='war'){
    if(war.actor(s)!==0||!Array.isArray(move)||move.some(o=>!o||typeof o.id!=='string'))throw Error('Invalid deployment');
    s=war.submitOrder(s,0,move);
    if(war.actor(s)===1)s=war.submitOrder(s,1,commander(s));
    s=war.settleCombat(s,random);
    animation=visible(s);
    do{s=war.nextTurn(s,random)}while(s.phase==='recovery');
    if(war.actor(s)===1)s=war.submitOrder(s,1,commander(s));
    s.log=s.log.slice(-16);
  }else if(game==='black-or-red'){
    s=bor.play(s,0,{id:move});
    animation=[];
    while(!s.ended&&s.turn===1){
      const result=dealer(s);
      animation.push(result.action);s=result.state;
    }
  }else throw Error('Invalid game');
  const done=s.phase==='ended'||s.ended===true;
  const award=done?(game==='war'?(s.winner===0?15:5):(s.winner===0?20:10)):0;
  return {state:s,animation,award};
}
