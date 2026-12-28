/* The custom Poker Universe session is verified at the existing Supabase project. */
window.PUCosmetics=(()=>{
 const endpoint='https://fbkftuscwsghpxgeqgqk.supabase.co/functions/v1/poker-universe-cosmetics';
 const writes=new Set(['buy','draw','equip','unequip','request','accept','remove','block','unblock','send','gift','buy_gift','delete_message']);
 async function request(action,args={}){
  const token=sessionStorage.getItem('poker-universe.session.v1')||'';
  if(!token)throw new Error('Sign in to access your player account.');
  const body=JSON.stringify({...args,action,...(writes.has(action)?{request_id:crypto.randomUUID()}: {})});
  // Reuse the same request ID on retry so a lost response cannot double-charge.
  for(let attempt=0;attempt<2;attempt++){
   let res;
   try{res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','x-pu-session':token},body,cache:'no-store',signal:AbortSignal.timeout(12000)})}
   catch(e){if(attempt===0&&writes.has(action)&&sessionStorage.getItem('poker-universe.session.v1')===token)continue;throw new Error('Connection lost. Refresh your inventory or conversation before retrying.')}
   if(sessionStorage.getItem('poker-universe.session.v1')!==token)throw new Error('Session changed.');
   let data;try{data=await res.json()}catch{throw new Error('Player service unavailable.')}
   if(!res.ok)throw new Error(data.error||'Player service unavailable.');
   return data;
  }
 }
 function leave(){const token=sessionStorage.getItem('poker-universe.session.v1');if(token)fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','x-pu-session':token},body:JSON.stringify({action:'leave'}),keepalive:true}).catch(()=>{})}
 return Object.freeze({request,leave});
})();
