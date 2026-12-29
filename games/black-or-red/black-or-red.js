import {setupUniverseScreen,setupHandPager,compactUniverse} from '../../core/universe-screen.js?v=first-paint-1';
import {openDuel} from '../../core/verified-duels.js?v=28';
import {mountUniverseAudio} from '../../core/universe-audio.js?v=room-music-1';
import {createCard,destroyCard} from '../../cards/shared/card-core.js';
import {CARD_BY_ID} from '../../cards/shared/deck.js';
import {verifyConnection} from '../../AI/connection.js';
import {llm as sharedAI} from '../../AI/llm.js';
import {mountConnection,openConnection} from '../../AI/ai-selector.js';
import {setupGameModes} from '../../core/game-modes.js';
import {multiplayer} from '../../core/multiplayer.js';
import {newMatch,play,legalActions,placementError,territorySummary,COLORS} from './bor-engine.js';
import {chooseMove} from './bor-ai.js';

const $=id=>document.getElementById(id), board=$('casino-game'),hand=$('sample-hand'),entry=$('take-seat');
const pockets=[...board.querySelectorAll('.pocket')];
let duel=null;
let state=null,client=null,selected=null,drag=null,busy=false,failed=false,errorText='',generation=0,controller=null,inspectId=null;
let aiStage="",lastOpponent=null,flight=null,lastRenderedMove=-1;
const positions=new Map();
const say=text=>{$('table-message').textContent=(duel?(state?.receipt||'Verified Solo')+' · ':'')+text;};
const motion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';
const canPlay=()=>state&&!state.ended&&state.turn===0&&!busy;
const name=id=>CARD_BY_ID.get(id).name;
const spotName=id=>id.startsWith('lease-')?`Lease ${id.split('-')[1]}`:id[0].toUpperCase()+id.slice(1);
const whoName=i=>i===0?'You':i===1?'Opponent':'Uncontrolled';
function node(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;}
function clear(root){root.querySelectorAll('.pu-card').forEach(destroyCard);root.replaceChildren();}
function showCard(root,id){const info=CARD_BY_ID.get(id),f=node('span','sample-fallback'+(info.color==='red'?' red':''),`${info.rank} ${info.symbol}`);root.append(f);createCard(id,{width:'100%'}).then(card=>{if(f.isConnected)f.replaceWith(card);else destroyCard(card);}).catch(()=>{});}
function cancelDrag(){if(drag?.ghost){clear(drag.ghost);drag.ghost.remove();}drag=null;pockets.forEach(p=>p.classList.remove('drop-target'));}
function inspect(){
  if(!state||!inspectId)return;
  const root=$('inspect-content');clear(root);$('inspect-title').textContent=spotName(inspectId)+' · territory details';
  for(const c of COLORS){
    const t=territorySummary(state,inspectId,c),territory=state.spots[inspectId][c],p=node('p');
    const cards=territory.stacks.map(a=>a.map(x=>x.card).join(', ')||'none');
    p.textContent=c.toUpperCase()+': '+whoName(t.holder)+(t.card?' ('+t.card+')':'')+'. '+(t.pot!=null?'Pot '+t.pot+' · your contribution '+t.contributions[0]+' · opponent '+t.contributions[1]:'Effect value '+t.value)+'.';
    if(!compactUniverse)p.textContent+=' Your plays: '+cards[0]+'; opponent: '+cards[1]+'.';
    root.append(p);
    if(compactUniverse){
      for(let owner=0;owner<2;owner++){
        const pile=territory.stacks[owner],section=node('section','bor-inspect-stack');
        section.append(node('h3','',whoName(owner)+' · '+pile.length+' '+(pile.length===1?'card':'cards')));
        const grid=node('div','bor-inspect-grid');
        for(const e of pile){
          const figure=node('figure','bor-inspect-entry'),face=node('div','pu-inspect-face');
          showCard(face,e.card);figure.append(face,node('figcaption','',name(e.card)+' · move '+e.move+(territory.last?.move===e.move?' · latest':'')));grid.append(figure);
        }
        if(!pile.length)section.append(node('p','','No cards placed.'));
        else section.append(grid);
        root.append(section);
      }
    }else if(territory.last){
      const last=territory.last,visual=node('div','pu-inspect-card'),face=node('div','pu-inspect-face');showCard(face,last.card);
      visual.append(face,node('span','',name(last.card)+' · '+whoName(last.owner)+' · latest '+c+' play'));root.append(visual);
    }
  }
}
function compactStack(target,territory,c){
  const pile=territory.stacks.flat().sort((a,b)=>a.move-b.move);
  if(!pile.length)return;
  const row=node('span','bor-stack-row');
  for(const e of pile.slice(-2)){
    const info=CARD_BY_ID.get(e.card),chip=node('span','bor-stack-card '+c);
    chip.classList.toggle('bor-stack-latest',e.move===territory.last.move);
    chip.append(node('span','bor-stack-rank',info.rank+info.symbol),node('span','bor-stack-owner',e.owner===0?'YOU':'OPP'));
    row.append(chip);
  }
  if(pile.length>2)row.append(node('span','bor-stack-more','+'+(pile.length-2)));
  target.append(row);
}
function renderTable(){
  const isNew=lastRenderedMove!==state.move;lastRenderedMove=state.move;
  for(const pocket of pockets){
    const id=pocket.dataset.id,target=pocket.querySelector('.pocket-card');clear(target);
    const layers=COLORS.map(c=>state.spots[id][c].last).filter(Boolean).sort((a,b)=>a.move-b.move);
    pocket.classList.toggle('occupied',layers.length>0);
    pocket.classList.toggle('bor-opponent-landed',lastOpponent?.spot===id);
    if(compactUniverse){
      target.classList.add('bor-compact-stacks');
      for(const c of COLORS)compactStack(target,state.spots[id][c],c);
    }else for(let i=0;i<layers.length;i++){
      const e=layers[i],pos=positions.get(e.move)||{x:layers.length>1?(i?15:-15):0,y:layers.length>1?(i?8:-8):0};
      const layer=node('span','placed-card'+(isNew&&e.move===state.move?' just-played':''));
      layer.style.left=(50+pos.x)+'%';layer.style.top=(50+pos.y)+'%';layer.style.zIndex=String(i+1);layer.dataset.owner=String(e.owner);
      const face=node('span','placed-face');showCard(face,e.card);layer.append(face);
      const info=CARD_BY_ID.get(e.card);layer.append(node('span','placed-rank'+(info.color==='red'?' red':''),info.rank+info.symbol),node('span','placed-owner',e.owner===0?'YOU':'OPP'));target.append(layer);
    }
    pocket.setAttribute('aria-label',spotName(id)+'. '+COLORS.map(c=>{const t=territorySummary(state,id,c);return c+': '+whoName(t.holder)+(t.card?' '+t.card:'')+(t.pot!=null?', pot '+t.pot:'')+', '+(t.counts[0]+t.counts[1])+' cards';}).join('. ')+'. Select to inspect all cards when no hand card is selected.');
  }
}
// The ledger uses the same authoritative lease valuation as payouts.
function renderPots(){
  const totals={black:0,red:0};
  for(const row of $('lease-pot-rows').querySelectorAll('[data-lease]')){
    for(const c of COLORS){const amount=territorySummary(state,row.dataset.lease,c).pot;row.querySelector(`[data-color="${c}"]`).textContent=amount;totals[c]+=amount;}
  }
  for(const c of COLORS)$(`lease-${c}-total`).textContent=totals[c];
}
const ledger=$('lease-ledger'),wideLedger=matchMedia('(min-width: 1000px)');
function syncLedger(){ledger.open=compactUniverse||wideLedger.matches;$('lease-pot-toggle').tabIndex=!compactUniverse&&wideLedger.matches?-1:0;}
ledger.addEventListener('toggle',()=>{if(!compactUniverse&&wideLedger.matches&&!ledger.open)ledger.open=true;});
wideLedger.addEventListener('change',syncLedger);syncLedger();
function render(){if(!state)return;renderPots();for(const [i,seat,counts] of [[0,'.player-seat','your-reserves'],[1,'.opponent-seat','enemy-reserves']]){const p=state.players[i];for(const c of COLORS)board.querySelector(`${seat} .${c}-score b`).textContent=p.score[c];$(counts).textContent=`${p.hand.length} hand · ${p.deck.length} deck`;}
  $('move-count').textContent=`MOVE ${String(state.ended||aiStage==='hold'?state.move:state.move+1).padStart(2,'0')}`;const turn=$('turn-status');turn.textContent=failed?'OPPONENT CONNECTION FAILED':busy?(aiStage==='hold'?'OPPONENT PLAYED':aiStage==='place'?'OPPONENT PLAYING':'OPPONENT THINKING'):state.ended?'FINAL SCORES':state.turn===0?'YOUR TURN':'OPPONENT TURN';turn.dataset.turn=failed?'failed':busy?'opponent':state.ended?'ended':state.turn===0?'you':'opponent';$('retry-ai').hidden=!failed;
  renderTable();const handScroll=hand.scrollLeft;clear(hand);for(const id of state.players[0].hand){const b=node('button','sample-card');b.type='button';b.dataset.card=id;b.disabled=!canPlay();b.setAttribute('aria-label',name(id));b.setAttribute('aria-pressed',String(selected===id));showCard(b,id);hand.append(b);bindCard(b,id);}hand.scrollLeft=handScroll;
  const log=$('table-log');log.replaceChildren(...state.log.slice(-20).map(t=>node('li','',t)));inspect();
  say(busy&&!failed?(aiStage==='hold'&&lastOpponent?'Opponent played '+name(lastOpponent.card)+' on '+spotName(lastOpponent.spot)+'.':aiStage==='place'?'Opponent is placing a card…':'The opponent is considering its move…'):state.ended?(state.winner==='draw'?'The table ends in a draw.':state.winner===0?'You win the table.':'Your opponent wins the table.'):failed?`Opponent failed: ${errorText}. Retry without replaying your move.`:state.turn===1?'The opponent is considering its move…':selected?`${name(selected)} selected. Choose an eligible territory.`:lastOpponent?'Opponent: '+name(lastOpponent.card)+' → '+spotName(lastOpponent.spot)+'. Your turn.':'Your turn. Drag one card onto an eligible territory.');}
async function commit(id,pocket,point){if(!canPlay())return;const action=legalActions(state,0).find(a=>a.card===id&&a.spot===pocket.dataset.id);if(!action){say(placementError(state,id,pocket.dataset.id)||'This move is not available.');return;}const r=pocket.getBoundingClientRect();const pos=point?{x:(point.x-r.left-r.width/2)/r.width*100,y:(point.y-r.top-r.height/2)/r.height*100}:{x:0,y:0};if(duel){
  const g=generation;
  busy=true;selected=null;lastOpponent=null;aiStage='think';render();
  try{
    const result=await duel.play(action.id);
    if(g!==generation)return;
    positions.set(state.move+1,pos);
    const enemy=result.animation[0];
    if(enemy){
      state=play(state,0,action);aiStage='place';render();
      try{await flyOpponent(enemy)}catch{}
      if(g!==generation)return;
      lastOpponent=enemy;
    }
    state=result.state;
    if(enemy){aiStage='hold';render();await pause(1200)}
    if(g===generation){removeFlight();aiStage='';busy=false;render()}
  }catch(e){if(g===generation){busy=false;aiStage='';render();say(e.message)}}
  return;
}
try{state=play(state,0,action);lastOpponent=null;positions.set(state.move,pos);selected=null;render();advanceAI();}catch(e){say(e.message);}}
function targetAt(x,y){return document.elementFromPoint(x,y)?.closest('.pocket')||null;}
function bindCard(b,id){let suppress=false;b.addEventListener('click',()=>{if(suppress||!canPlay())return;selected=selected===id?null:id;for(const el of hand.querySelectorAll('button'))el.setAttribute('aria-pressed',String(el.dataset.card===selected));say(selected?`${name(id)} selected. Choose an eligible territory.`:'Selection cleared.');});b.addEventListener('pointerdown',e=>{if(e.button!==0||drag||!canPlay())return;suppress=false;const r=b.getBoundingClientRect();drag={pointer:e.pointerId,id,x:e.clientX,y:e.clientY,dx:r.left+r.width/2-e.clientX,dy:r.top+r.height/2-e.clientY,ghost:null};b.setPointerCapture?.(e.pointerId);});b.addEventListener('pointermove',e=>{if(drag?.pointer!==e.pointerId)return;if(!drag.ghost&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5){suppress=true;const ghost=node('div','drag-ghost');ghost.style.width=`${b.getBoundingClientRect().width}px`;showCard(ghost,id);document.body.append(ghost);drag.ghost=ghost;}if(!drag.ghost)return;const x=e.clientX+drag.dx,y=e.clientY+drag.dy;drag.ghost.style.left=`${x}px`;drag.ghost.style.top=`${y}px`;const t=targetAt(x,y)||targetAt(e.clientX,e.clientY);pockets.forEach(p=>p.classList.toggle('drop-target',p===t&&!placementError(state,id,p.dataset.id)));});b.addEventListener('pointerup',e=>{if(drag?.pointer!==e.pointerId)return;const point={x:e.clientX+drag.dx,y:e.clientY+drag.dy},target=drag.ghost&&(targetAt(point.x,point.y)||targetAt(e.clientX,e.clientY));cancelDrag();if(target)commit(id,target,point);});b.addEventListener('pointercancel',cancelDrag);b.addEventListener('lostpointercapture',()=>{if(drag?.pointer!=null)cancelDrag();});}
for(const p of pockets)p.addEventListener('click',()=>{if(!state)return;if(selected&&canPlay()){commit(selected,p);return;}inspectId=p.dataset.id;inspect();$('territory-inspector').open=true;if(screen.report('territory-inspector'))say(`${spotName(inspectId)} details opened.`);else say(`${spotName(inspectId)} details are below your hand.`);});
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function removeFlight(){if(flight){flight.animation?.cancel();clear(flight.el);flight.el.remove();flight=null;}}
async function flyOpponent(action){
  const target=pockets.find(p=>p.dataset.id===action.spot);
  if(!target||motion()==='auto')return;
  const source=board.querySelector('.opponent-seat').getBoundingClientRect(),dest=target.getBoundingClientRect();
  const el=node('div','bor-ai-flight');el.setAttribute('aria-hidden','true');showCard(el,action.card);
  el.style.left=(source.left+source.width/2)+'px';el.style.top=(source.top+source.height/2)+'px';
  document.body.append(el);
  const x=dest.left+dest.width/2-source.left-source.width/2,y=dest.top+dest.height/2-source.top-source.height/2;
  const animation=el.animate?.([{transform:'translate(-50%,-50%) scale(.72)',opacity:.9},{transform:'translate(calc(-50% + '+x+'px),calc(-50% + '+y+'px)) scale(1)',opacity:1}],{duration:700,easing:'cubic-bezier(.22,.75,.25,1)',fill:'forwards'});
  flight={el,animation};
  try{if(animation)await animation.finished;else await pause(700);}catch{}finally{if(flight?.el===el)removeFlight();}
}
async function advanceAI(){
  if(!state||state.ended||state.turn!==1||busy)return;
  const g=generation;busy=true;failed=false;aiStage='think';render();
  try{
    while(g===generation&&state&&!state.ended&&state.turn===1){
      const snapshot=state,request=new AbortController();controller=request;
      const timer=setTimeout(()=>request.abort(),45000);let action;
      try{[action]=await Promise.all([chooseMove(snapshot,client,request.signal),pause(500)]);}finally{clearTimeout(timer);}
      if(g!==generation||state!==snapshot)return;
      const next=play(snapshot,1,action);
      aiStage='place';render();await flyOpponent(action);
      if(g!==generation||state!==snapshot)return;
      state=next;lastOpponent={card:action.card,spot:action.spot};aiStage='hold';render();
      await pause(1200);
      if(g!==generation)return;
      if(!state.ended&&state.turn===1){aiStage='think';render();}
    }
  }catch(e){if(g===generation){failed=true;errorText=e.message;}}
  finally{if(g===generation){removeFlight();controller=null;busy=false;aiStage='';render();}}
}
function stop(){duel=null;clear($('inspect-content'));$('inspect-content').textContent='Choose a spot to see its control and contributions.';$('inspect-title').textContent='Territory details';generation++;removeFlight();aiStage="";lastOpponent=null;lastRenderedMove=-1;controller?.abort();controller=null;state=null;client=null;busy=failed=false;selected=null;inspectId=null;positions.clear();cancelDrag();clear(hand);pockets.forEach(p=>{clear(p.querySelector('.pocket-card'));p.classList.remove('occupied','bor-opponent-landed');});$('bor-match').hidden=true;$('bor-connect').hidden=false;$('connect-status').textContent='';}
function start(online=null){duel=online;clear($('inspect-content'));$('inspect-content').textContent='Choose a spot to see its control and contributions.';$('inspect-title').textContent='Territory details';generation++;removeFlight();aiStage="";lastOpponent=null;lastRenderedMove=-1;controller?.abort();controller=null;busy=failed=false;selected=null;inspectId=null;positions.clear();cancelDrag();state=duel?.initial??newMatch();$('bor-connect').hidden=true;$('bor-match').hidden=false;syncLedger();render();}
setupGameModes({dialog:$('bor-mode'),triggers:[entry],onSinglePlayer(){screen.begin();if(!state)beginConnected();},onMultiplayer(){stop();board.hidden=true;location.assign(multiplayer.lobbyUrl('black-or-red'));return 'Opening BLACK OR RED waiting rooms…';}});
$('leave-seat').addEventListener('click',()=>{stop();screen.exit();entry.focus({preventScroll:true});if(!screen.isCompact)entry.scrollIntoView({behavior:motion(),block:'center'});});
$('clear-table').addEventListener('click',async()=>{if(!state||busy)return;if(!state.ended&&!confirm('End this match and start a new deal?'))return;
 if(!duel){start();return}
 const g=generation;busy=true;
 try{const fresh=await openDuel('black-or-red');if(g===generation)start(fresh)}
 catch(e){if(g===generation){busy=false;say(e.message)}}
});$('retry-ai').addEventListener('click',advanceAI);
mountConnection();
document.querySelector('[data-mode="verified"]').addEventListener('click',e=>{
  e.currentTarget.closest('dialog').close();
  screen.begin();
  beginConnected(true);
});
async function beginConnected(verified=false){
  const status=$('connect-status'),btn=$('bor-connect-button');
  if(btn.disabled||state)return;
  const g=++generation;btn.disabled=true;
  const say=message=>{status.textContent=message;screen.setStatus(message);};
  say(verified?'Dealing a verified match…':'Checking AI connection…');
  try{
    if(verified===true){
      const duel=await openDuel('black-or-red');
      if(g!==generation)return;
      say('');client=null;start(duel);screen.enter();$('game-title').focus({preventScroll:true});intro.stop();return;
    }
    let s;try{s=await verifyConnection();}catch(e){if(e.status!==401)throw e;}
    if(g!==generation)return;
    if(!s){await openConnection();s=await verifyConnection();}
    if(g!==generation)return;
    if(!s){say('Connect an AI to deal cards. Choose Take your seat to try again.');return;}
    client=sharedAI;say('');start();screen.enter();$('game-title').focus({preventScroll:true});intro.stop();
  }catch(e){if(g===generation)say(e.message);}finally{btn.disabled=false;}
}
$('bor-connect-button').addEventListener('click',()=>beginConnected(false));

const intro=mountUniverseAudio({header:document.querySelector('.casino-header'),musicSrc:new URL('Black_Or_Red_Room.mp3',import.meta.url),musicVolume:0.35});

const screen=setupUniverseScreen({board,intro:[document.querySelector('.casino-banner'),document.querySelector('.casino-entry')],rules:$('table-rules'),header:document.querySelector('.casino-header'),reports:[{node:$('lease-ledger'),title:'Lease pots'},{node:$('territory-inspector'),title:'Territory'},{node:document.querySelector('.territory-inspector:last-child'),title:'History'}]});
setupHandPager(hand);
syncLedger();

