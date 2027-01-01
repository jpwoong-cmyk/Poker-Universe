import {getSession,element as el,button,byId as $} from './pu-api.js?v=16';
const endpoint='https://fbkftuscwsghpxgeqgqk.supabase.co/functions/v1/poker-universe-classics';
export const rules={
 'big-two':'3 deals · 8 / 5 / 3 / 2 PU by final rank. Ties split places, rounded down. Open with 3♦. Play singles, pairs, triples or five cards. Beat the same size or pass. Three passes reset the lead. 3 low, 2 high. ♦ ♣ ♥ ♠. Straight (no wrap), flush, full house, four plus one, straight flush. Compare top card, or group rank for houses and quads. First out takes one point per remaining card from each opponent.',
 'ban-luck':'5 rounds · 5 PU each for finishing. Get close to 21. Faces count 10, aces 1 or 11. Stand or draw up to five cards. Banker acts last. Beat the banker for 10 points, lose 10 on defeat. Player bust loses even if both bust. Ties are even.',
 'in-between':'5 rounds · 3 PU each for finishing. Ace low, king high. Draw strictly between the two ranks for +10 points. Outside costs 10 and matching an end costs 20. Skip to keep your score.'
};
const terms='Free entry · 100 table points each. Points expire at match end and never convert to PU. Zero ends the match early. Leaving or two minutes without a move cancels the match for everyone. One Classics payout per account per minute.';
const face=c=>'3456789TJQKA2'[Math.floor(c/4)].replace('T','10')+'♦♣♥♠'[c%4];
let room=null,match=null,timer,request=null,selection=new Set(),last='',generation=0;
const section=$('classic-match'),start=$('classic-start'),error=$('classic-error');
export const playing=()=>!!match&&!match.finished;
export function disconnect(){
  generation++;clearTimeout(timer);request?.abort();request=null;room=null;match=null;last='';selection.clear();
  section.hidden=start.hidden=true;error.textContent='';$('waiting').classList.remove('playing');
}
function controls(){
  $('waiting').classList.toggle('playing',playing());
  start.hidden=!room?.is_host||playing();
  start.disabled=(!!request&&!request.polling)||room.players.length!==room.capacity||room.players.some(p=>!p.ready);
  if(!playing()){
    $('seat-count').textContent=room.players.length+'/'+room.capacity+' players · '+room.players.filter(p=>p.ready).length+' ready';
    $('room-description').textContent='Gather your players and mark yourself ready.';
  }
  $('waiting-label').textContent=playing()?'MATCH IN PROGRESS':'WAITING ROOM';
  if(playing()){
    $('room-description').textContent='Free entry · Leave ends this match for everyone.';
    $('seat-count').textContent='Round '+match.round+' / '+match.limit;
  }
}
export function attach(r){
  if(!rules[r.game_id])return;
  const fresh=room?.id!==r.id;
  if(fresh)disconnect();
  room=r;
  $('engine-note').textContent=rules[r.game_id]+' '+terms;
  controls();
  if(fresh)send('sync');
}
start.onclick=()=>send('start');
async function send(action){
  if(!room)return;
  // Give a player action priority over a background poll.
  if(request && request.polling && action!=='sync'){
    generation++;request.abort();request=null;
  }
  if(request)return;
  const gen=generation,controller=request=new AbortController();
  controller.polling=action==="sync";
  clearTimeout(timer);controls();
  const timeout=setTimeout(()=>controller.abort(),10000);
  try{
    const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','x-pu-session':getSession()},
      body:JSON.stringify({room:room.id,action,id:match?.id,revision:match?.revision,cards:[...selection]}),signal:controller.signal});
    const data=await res.json();
    if(gen!==generation)return;
    if(!res.ok)throw Error(data.error||'Please retry.');
    const key=data.waiting?'waiting':data.id+'/'+data.revision;
    if(action!=='sync'||key!==last||error.dataset.connection==='yes')error.textContent='';
    error.dataset.connection='no';
    if(key!==last){
      const cancelled=playing()&&data.waiting;
      last=key;match=data.waiting?null:data;selection.clear();
      if(cancelled)error.textContent='Match cancelled. No credits changed hands.';
      render();
    }
  }catch(e){if(gen===generation)error.dataset.connection=action==='sync'?'yes':'no';if(gen===generation)error.textContent=e.name==='AbortError'?'Connection timed out. Retrying…':e.message}
  finally{
    clearTimeout(timeout);
    if(gen===generation){
      request=null;controls();
      timer=setTimeout(()=>send('sync'),document.hidden?10000:playing()?1800:4500);
    }
  }
}
function render(){
  section.replaceChildren();section.hidden=!match;
  if(!match)return;
  const {game,turn,me,players,hand,table,finished,banker,points,log}=match;
  const mine=turn===me, big=game==='big-two',ban=game==='ban-luck';
  const heading=el('h3',finished?'Final scores · '+players[me].pu+' PU earned':mine?'Your turn':players[turn].name+' is playing');
  heading.setAttribute('role','status');
  const scores=el('div',undefined,'cm-scores');
  players.forEach((p,i)=>scores.append(el('span',(i===me?'You':p.name)+(ban&&banker===i?' · Banker':'')+' · '+p.points+' pts'+(finished?' · +'+p.pu+' PU':big?' · '+p.count+' cards':''),i===turn?'cm-current':'')));
  section.append(heading,scores);
  function card(c,selectable){
    const b=el(selectable?'button':'span',face(c),'cm-card'+([0,2].includes(c%4)?' cm-red':''));
    if(selectable){
      b.type='button';b.setAttribute('aria-pressed','false');
      b.onclick=()=>{
        if(selection.has(c))selection.delete(c);else if(selection.size<5)selection.add(c);
        b.setAttribute('aria-pressed',String(selection.has(c)));
      };
    }
    return b;
  }
  if(!finished){
    if(table.length){
      const row=el('div',undefined,'cm-hand');row.append(...table.map(c=>card(c,false)));section.append(row);
    }else if(big)section.append(el('p',hand.includes(0)?'Open with 3♦':'New lead'));
    if(hand.length){
      section.append(el('p',ban?'Your hand · '+points:'Your hand'));
      const row=el('div',undefined,'cm-hand');row.append(...hand.map(c=>card(c,big)));section.append(row);
    }
    if(mine){
      const actions=el('div',undefined,'cm-hand');
      for(const a of big?['Play','Pass']:ban?['Hit','Stand']:['Draw','Skip']){
        const b=button(a,()=>send(a.toLowerCase()));
        b.disabled=(a==='Pass'&&!table.length)||(a==='Hit'&&points>=21);
        actions.append(b);
      }
      section.append(actions);
    }
  }else{
    section.append(el('p','Ready up again for another free match. Table points reset to 100.' ));
    if(!players[me].pu)section.append(el('p','No reward this time. Check participation and the one-minute payout cooldown.'));
    window.parent.postMessage('pu-classic-finished',location.origin);
  }
  for(const msg of log.slice(0,3))section.append(el('div',msg,'pu-muted'));
}
