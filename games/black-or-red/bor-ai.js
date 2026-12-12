import {legalActions,observation,play} from './bor-engine.js';
// Offer a diverse legal shortlist within the shared Worker's 100-action limit.
export function candidateActions(s,who){
  const all=legalActions(s,who);if(all.length<=90)return all;
  const utility=(state)=>['black','red'].reduce((n,c)=>n+state.players[who].score[c]-state.players[1-who].score[c],0);
  const ranked=all.map(a=>({a,score:utility(play(s,who,a))})).sort((a,b)=>b.score-a.score);
  const selected=new Map();
  for(const {a} of ranked){if(![...selected.values()].some(x=>x.card===a.card))selected.set(a.id,a);}
  for(const {a} of ranked){if(selected.size>=90)break;selected.set(a.id,a);}
  return [...selected.values()];
}
export async function chooseMove(s,client,signal){const legal=candidateActions(s,1);const input={gameId:'black-or-red',observation:observation(s,1),legalActions:legal,signal};if(new TextEncoder().encode(JSON.stringify({gameId:input.gameId,observation:input.observation,legalActions:legal})).length>16384)throw Error('AI request exceeds Worker limit.');const chosen=await client.chooseAction(input);const action=legal.find(a=>a.id===chosen.id);if(!action)throw Error('AI returned an invalid move.');return action;}
