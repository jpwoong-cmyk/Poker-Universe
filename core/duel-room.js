import {duelRequest} from './verified-duels.js?v=29';
const start=document.getElementById('duel-start'),error=document.getElementById('duel-error');
const modal=document.getElementById('duel-screen');
let room,match,timer,busy=false,ended=false,last=null;
export const playing=()=>!!match&&!ended;
function hide(){
  modal.close();modal.replaceChildren();match=null;ended=false;
}
export function disconnect(){
  room=null;last=null;clearTimeout(timer);hide();start.hidden=true;error.textContent='';
}
function controls(){
  start.hidden=!room?.is_host||!!match;
  start.disabled=busy||room?.players.length!==2||!room.players.every(p=>p.ready);
}
export function attach(r){
  if(!['war','black-or-red'].includes(r.game_id))return;
  const fresh=r.id!==room?.id;
  room=r;
  controls();
  if(fresh)sync();
  if(match&&r.players.length!==2&&!ended){hide();controls();sync();error.textContent='Opponent left. Match cancelled.'}
}
async function sync(action='sync'){
  if(!room||busy||match)return;
  const {id,game_id:game}=room;
  busy=true;controls();clearTimeout(timer);
  try{
    const result=await duelRequest({game,action,room:id});
    if(id!==room?.id)return;
    if(result.waiting||result.id===last)return;
    if(result.done){
      error.textContent=result.state.receipt;last=result.id;return;
    }
    match=result.id;error.textContent='';
    const frame=document.createElement('iframe');
    frame.title=room.name;
    frame.src='../games/'+game+'/index.html?'+new URLSearchParams({duelRoom:id,duelId:match});
    modal.replaceChildren(frame);modal.showModal();
  }catch(e){if(id===room?.id)error.textContent=e.message}
  finally{
    busy=false;controls();
    if(room&&!match)timer=setTimeout(()=>sync(),3500);
  }
}
start.onclick=()=>sync('start');
function exit(){
  if(!ended){
    if(confirm('Leave the match? Neither player earns PU for an unfinished game.'))document.getElementById('leave').click();
    return;
  }
  last=match;hide();controls();sync();
}
modal.addEventListener('cancel',e=>{e.preventDefault();exit()});
window.addEventListener('message',e=>{
  if(!match||e.origin!==location.origin||e.source!==modal.firstChild?.contentWindow)return;
  if(e.data==='pu-duel-ended'){ended=true;window.parent.postMessage('pu-classic-finished',location.origin)}
  if(e.data==='pu-duel-return')exit();
});
