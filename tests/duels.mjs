import assert from 'node:assert/strict';
import {start,visible,step,actor,reward,done,infer} from '../supabase/functions/poker-universe-duels/duel.mjs';
import {rank} from '../games/war/war-engine.js';
import {legalActions} from '../games/black-or-red/bor-engine.js';
const connection={token:'a'.repeat(43),capsule:''};
// The last two kings must draw unless a different rank can return.
for(const reserve of [null,'AS']){
  let s=start('war');
  for(const [i,p] of s.players.entries()){
    p.hand=[i?'KH':'KS'];p.deck=[];
  }
  if(reserve)s.players[0].recovering=[{id:reserve,availableOn:3}];
  s.count=1;
  s=step('war',s,0,[{id:'KS',declared:13}]).state;
  s=step('war',s,1,[{id:'KH'}]).state;
  assert.equal(done(s),!reserve);
  if(!reserve){
    assert.equal(s.winner,'draw');
    for(const seat of [0,1])assert.equal(reward('war',s,seat),5);
  }
}
for(const game of ['war','black-or-red']){
 const war=game==='war';
 for(let k=0;k<10;k++){
  let s=start(game);
  assert.throws(()=>step(game,s,1,null));
  assert.throws(()=>step(game,s,0,'invalid'));
  if(war)assert.throws(()=>step(game,s,0,Array(5).fill({id:s.players[0].hand[0],declared:1})));
  let turns=0;
  while(!done(s)){
    assert.ok(++turns<410);
    const i=actor(s),v=visible(s,i);
    assert.equal(actor(v),0);
    assert.deepEqual(v.players[0].hand,s.players[i].hand);
    assert.ok(v.players.every(p=>p.deck.every(x=>x===null)));
    assert.ok(v.players[1].hand.every(x=>x===null));
    if(v.phase==='attack')assert.ok(v.orders[1].every(o=>!o.id));
    let m=war?v.players[0].hand.slice(0,v.count).map(id=>({id,declared:rank(id)})):legalActions(v,0).at(-1).id;
    if(i===1&&k<3){
      if(turns===2){
        await assert.rejects(infer(game,s,null),/Reconnect/);
        await assert.rejects(infer(game,s,connection,async()=>new Response(null,{status:401})),/401/);
        await assert.rejects(infer(game,s,connection,async()=>Response.json({actionId:'illegal'})));
      }
      m=await infer(game,s,connection,async(url,req)=>{
        const body=JSON.parse(req.body);
        assert.equal(body.gameId,game);
        assert.ok(!body.observation.players);
        return Response.json({actionId:body.legalActions[0].id});
      });
    }
    assert.equal(reward(game,s,i),0);
    s=step(game,s,i,m).state;
  }
  for(const i of [0,1]){
    assert.equal(reward(game,s,i),(war?5:10)+(s.winner===i?10:0));
    assert.throws(()=>step(game,s,i,null));
  }
  if(!war)assert.equal(s.move,104);
 }
 console.log(game,'passed');
}
