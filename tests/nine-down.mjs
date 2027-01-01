import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../Nine Down/round.js';

const {deal,play,refresh}=globalThis.NineRules;
const deck=Array.from({length:52},(_,i)=>i);
test('Nine Down accepts only matching or adjacent ranks for all 52 cards',()=>{
  for(const card of deck)for(let rank=0;rank<13;rank++){
    const round=deal([card],Array(9).fill(rank));
    assert.equal(play(round,-1),true);
    const legal=Math.abs(card%13-rank)<=1;
    assert.equal(play(round,4),legal);
    assert.equal(round.score,Number(legal));
    assert.equal(round.face[4],legal?card:null);
    assert.equal(round.hand,legal?null:card);
  }
});
test('Nine Down keeps placed cards until refresh and preserves the held card',()=>{
  const board=Array.from({length:9},(_,i)=>i);
  const round=deal(deck.slice(),board);
  for(const slot of board){
    assert(play(round,-1));
    assert(play(round,slot));
  }
  assert(play(round,-1));
  assert.equal(play(round,8),false);
  assert.deepEqual(round.face,board);
  assert(play(round,-1));
  assert.equal(round.deck.length,41);
  refresh(round,board);
  assert.equal(round.hand,10);
  assert.equal(round.score,9);
  assert.deepEqual(round.face,Array(9).fill(null));
  assert.deepEqual([...round.deck,round.hand].sort((a,b)=>a-b),deck);
});
