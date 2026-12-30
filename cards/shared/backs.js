window.PUDecks=(()=>{
 const names=['fire','harmony','peace','strength','calm'];
 const labels={fire:'Heart Rush',harmony:'In Sync',peace:'Easy Breeze',strength:'Steady Nerve',calm:'Midnight Hush'};
 const title=id=>labels[id];
 const token=()=>sessionStorage.getItem('poker-universe.session.v1');
 let version=0;
 function apply(id){
  document.documentElement.dataset.puDeck=names.includes(id)?id:'fire';
 }
 function reset(){version++;apply('fire')}
 async function request(action='list',deck){
  const session=token(),serial=++version;
  if(!session){reset();throw Error('Sign in to view your decks.')}
  let response,data;
  try{
   response=await fetch('https://fbkftuscwsghpxgeqgqk.supabase.co/functions/v1/poker-universe-decks',{
    method:'POST',headers:{'Content-Type':'application/json','x-pu-session':session},
    body:JSON.stringify({action,deck:action==='buy'&&deck==='calm'?'calm:150':deck}),cache:'no-store',signal:AbortSignal.timeout(12000)
   });
   data=await response.json();
  }catch{throw Error('Could not confirm your decks. Refresh to check your collection.')}
  if(session!==token()||serial!==version)throw Error('Collection changed. Refresh to check your decks.');
  if(!response.ok||!data.owned)throw Error(data.error||'Deck service unavailable.');
  apply(data.active);
  if(action==='equip'&&window.parent!==window)parent.postMessage({type:'pu-deck-changed'},location.origin);
  return data;
 }
 function sync(){if(token())request().catch(()=>{});else reset()}
 addEventListener('pageshow',e=>{if(e.persisted)sync()});
 addEventListener('message',e=>{if(e.origin===location.origin&&e.data?.type==='pu-deck-changed')sync()});
 if(!document.querySelector('#scene,#deck-collection'))sync();
 return Object.freeze({names:Object.freeze(names),title,request,reset,sync});
})();
