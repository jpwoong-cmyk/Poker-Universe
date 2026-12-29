import {getSession} from './pu-api.js?v=16';
import {getConnection} from '../AI/connection.js';
import {openConnection} from '../AI/ai-selector.js';
const endpoint='https://fbkftuscwsghpxgeqgqk.supabase.co/functions/v1/poker-universe-duels';
const params=new URLSearchParams(location.search);
export const roomId=params.get('duelRoom')||undefined;
const matchId=params.get('duelId')||undefined;
export function returnToRoom(){
  if(parent===window)location.assign('../../rooms/index.html?room='+encodeURIComponent(roomId));
  else parent.postMessage('pu-duel-return',location.origin);
}
export async function duelRequest(payload,signal){
  const token=getSession();
  if(!token)throw Error('Sign in to play.');
  const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','x-pu-session':token},
    body:JSON.stringify({...payload,version:29}),signal:signal||AbortSignal.timeout(15000)});
  const data=await res.json();
  if(!res.ok)throw Error(data.error||'Connection interrupted. Try again.');
  return data;
}
export async function openDuel(game){
  let current=await duelRequest({game,room:roomId,id:matchId,action:roomId?'sync':'start'});
  if(current.waiting)throw Error('Match ended. Return to your room.');
  if(current.done&&roomId)parent.postMessage("pu-duel-ended",location.origin);
  const control=new AbortController();
  async function request(action,move){
    const {id,revision}=current;
    const payload={game,room:roomId,id,revision,action,move};
    if(action==='think'){
      let ai=getConnection();
      if(!ai){await openConnection();ai=getConnection()}
      if(!ai)throw Error('Connect your LLM to continue.');
      payload.connection={token:ai.token,capsule:ai.capsule};
    }
    const result=await duelRequest(payload,AbortSignal.any([control.signal,AbortSignal.timeout(action==='think'?50000:18000)]));
    if(result.done&&roomId)parent.postMessage('pu-duel-ended',location.origin);
    current=result;return result;
  }
  return {
    initial:current.state,opponent:current.opponent,
    close(){control.abort()},
    play:move=>request('move',move),
    async wait(){
      if(!roomId){
        try{return await request('think')}
        catch(e){if(e.message.includes('Reconnect'))await openConnection();throw e}
      }
      const revision=current.revision;
      while(!control.signal.aborted){
        await new Promise(r=>setTimeout(r,document.hidden?5000:1600));
        const result=await request('sync');
        if(result.revision!==revision)return result;
      }
      throw Error('Closed');
    }
  };
}
