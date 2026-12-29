import {getSession} from './pu-api.js?v=16';
const url='https://fbkftuscwsghpxgeqgqk.supabase.co/functions/v1/poker-universe-duels';
async function post(payload){
  const token=getSession();
  if(!token)throw Error('Sign in for Verified Solo.');
  for(let i=0;i<2;i++){
    try{
      const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json','x-pu-session':token},body:JSON.stringify(payload),signal:AbortSignal.timeout(18000)});
      if(res.status>=500)continue;
      const data=await res.json();
      if(!res.ok)return Promise.reject(Error(data.error||'Move rejected.'));
      return data;
    }catch{if(i)break}
  }
  throw Error('Connection interrupted. Retry your move.');
}
export async function openDuel(game){
  let current=await post({game,action:'start'});
  return {
    initial:current.state,
    async play(move){
      const {id,revision}=current;
      current=await post({game,action:'move',id,revision,move});
      if(current.done){
        current.state.receipt=current.paid?'+'+current.paid+' PU Credits':'No PU · one verified duel payout per minute';
        current.state.log.push(current.state.receipt);
      }
      return current;
    }
  };
}
