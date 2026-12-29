import assert from 'node:assert/strict';
import {start,step,visible} from '../supabase/functions/poker-universe-duels/duel.mjs';
import {rank} from '../games/war/war-engine.js';
import {legalActions} from '../games/black-or-red/bor-engine.js';
for(const game of ['war','black-or-red']){
 const war=game==='war';
 for(let k=0;k<(war?30:4);k++){
  let s=start(game);
  assert.throws(()=>step(game,s,'invented:rent'));
  if(war)assert.throws(()=>step(game,s,Array(5).fill({id:s.players[0].hand[0],declared:1})));
  for(let i=0;i<=200;i++){
    const v=visible(s);
    assert.ok(v.players.every(p=>p.deck.every(x=>x===null)));
    assert.ok(v.players[1].hand.every(x=>x===null));
    if(v.phase==='attack')assert.ok(v.orders[1].every(o=>!o.id));
    const choices=war?[]:legalActions(s,0);
    const move=war?v.players[0].hand.slice(0,v.count).map(id=>({id,declared:rank(id)})):choices[Math.floor(Math.random()*choices.length)].id;
    const result=step(game,s,move);s=result.state;
    if(s.ended||s.phase==='ended'){
      assert.equal(result.award,s.winner===0?(war?15:20):(war?5:10));
      assert.throws(()=>step(game,s,move));
      if(!war)assert.equal(s.move,104);
      break;
    }
    assert.equal(result.award,0);
    assert.ok(i<200);
  }
 }
 console.log(game,'passed');
}
// Force legal final positions for both victory paths independently of bot strength.
const war=start('war');
for(const [i,p] of war.players.entries()){p.deck=[];p.hand=[i?'KS':'AS']}
war.count=1;
assert.equal(step('war',war,[{id:'AS',declared:13}]).award,15);
const bor=start('black-or-red');
for(const [i,p] of bor.players.entries()){p.deck=[];p.hand=i?[]:['AS']}
bor.move=103;
assert.equal(step('black-or-red',bor,'AS:lease-1').award,20);
assert.equal(step('black-or-red',bor,'AS:draw').award,10);
console.log('Winner and draw payouts passed');
