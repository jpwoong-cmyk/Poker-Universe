import assert from 'node:assert/strict';
import {create,move,view,combo,total} from '../supabase/functions/poker-universe-classics/game.mjs';
assert.equal(total([44,45,28]),12);
assert.equal(total([44,28]),21);
assert.ok(combo([0,4,8,12,16])>combo([0,1,2,3,5]));
assert.equal(combo([0,1,5]),-1);
for(const game of ['big-two','ban-luck','in-between']){
  for(let k=0;k<100;k++){
    const n=game==='big-two'?4:3+k%6;
    const roster=Array.from({length:n},(_,uid)=>({uid,name:'p'+uid,sid:'secret'+uid}));
    const s=create(game,roster,k%4);
    assert.throws(()=>create(game,roster.map(p=>({...p,uid:1}))));
    assert.equal(new Set([...s.deck,...s.table,...s.players.flatMap(p=>p.hand)]).size,52);
    assert.ok(!/secret|deck|uid/.test(JSON.stringify(view(s,0))));
    assert.throws(()=>move(s,(s.turn+1)%n,{revision:0,action:'skip'}));
    assert.throws(()=>move(s,s.turn,{revision:0,action:'play',cards:[80]}));
    while(!s.finished){
      const i=s.turn,hand=s.players[i].hand;
      const c=hand.find(x=>!s.table.length||x>s.table[0]);
      if(game==='ban-luck')assert.equal(s.banker,k%4?Math.floor((s.round-1)/(k%4))%n:0);
      const input={revision:s.revision,action:game==='big-two'?c===undefined?'pass':'play':game==='ban-luck'?total(hand)<17?'hit':'stand':'draw',cards:[c]};
      move(s,i,input);
      assert.throws(()=>move(s,i,input));
      assert.ok(s.revision<600);
    }
    assert.ok(s.round===s.limit||s.players.some(p=>!p.points));
    assert.ok(s.rewards.every(r=>game==='big-two'?r>=2&&r<=8:r===(game==='ban-luck'?5:3)));
    assert.equal(s.deck.length,0);
  }
}
console.log('300 full games passed');
