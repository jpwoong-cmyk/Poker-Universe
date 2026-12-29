// Shared deterministic rules. -1 draws (discarding any held card), 0..8 place.
// Only cards from earlier boards can be drawn again. The held card survives.
(function(root){
 function play(state,move){
  if(!Number.isInteger(move)||move< -1||move>8)return false;
  if(move===-1){
   if(!state.deck.length)return false;
   if(state.hand!=null)state.used.push(state.hand);
   state.hand=state.deck.shift();
  }else{
   if(state.hand==null||state.face[move]!=null||Math.abs(state.board[move]-state.hand%13)>1)return false;
   state.face[move]=state.hand;state.hand=null;state.score++;
  }
  return true;
 }
 function refresh(s,board){
  s.deck.push(...s.used,...s.face.filter(x=>x!=null));
  s.used=[];s.face=Array(9).fill(null);s.board=board;
 }
 function deal(deck,board){return {deck,board,hand:null,score:0,used:[],face:Array(9).fill(null)}}
 root.NineRules=Object.freeze({play,refresh,deal});
})(globalThis);
