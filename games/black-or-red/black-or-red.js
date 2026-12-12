import {createCard,destroyCard} from '../../cards/shared/card-core.js';
import {CARD_BY_ID} from '../../cards/shared/deck.js';

// Interactive layout preview only. No scoring, ownership or AI decisions here.
const $=id=>document.getElementById(id);
const board=$('casino-game'), hand=$('sample-hand'), entry=$('take-seat');
const pockets=[...board.querySelectorAll('.pocket')];
const sampleIds=['AS','JH','8D','KC'];
const placements=new Map();
const descriptions={earning:'Earning generates recurring points for the controlling colour.',rent:'Rent reduces your rival’s points in the controlling colour.',draw:'Draw territories provide additional card flow.',lease:'Lease territories build a pot and pay out on successful capture or upgrade.'};
let selected=null, drag=null;
const say=text=>{$('table-message').textContent=text;};
const motion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';
function name(id){return CARD_BY_ID.get(id).name;}
function showCard(root,id){
  root.querySelectorAll('.pu-card').forEach(destroyCard);root.replaceChildren();
  const info=CARD_BY_ID.get(id),fallback=document.createElement('span');
  fallback.className='sample-fallback'+(info.color==='red'?' red':'');fallback.textContent=`${info.rank} ${info.symbol}`;root.append(fallback);
  createCard(id,{width:'100%'}).then(card=>{if(fallback.isConnected)fallback.replaceWith(card);else destroyCard(card);}).catch(()=>{/* Text fallback stays readable. */});
}
function render(){
  for(const pocket of pockets){
    const placement=placements.get(pocket.dataset.id), id=placement?.id, target=pocket.querySelector('.pocket-card');
    pocket.classList.toggle('occupied',Boolean(id));
    target.style.setProperty('--drop-x',`${placement?.x??0}%`);
    target.style.setProperty('--drop-y',`${placement?.y??0}%`);
    if(id&&target.dataset.card!==id){target.dataset.card=id;showCard(target,id);}
    if(!id&&target.dataset.card){target.querySelectorAll('.pu-card').forEach(destroyCard);target.replaceChildren();delete target.dataset.card;}
    const title=pocket.dataset.type==='lease'?`Lease ${Number(pocket.dataset.id.split('-')[1])}`:pocket.dataset.type;
    pocket.setAttribute('aria-label',`${title}${id?`, ${name(id)} placed, activate to return card`:''}`);
  }
  for(const button of hand.querySelectorAll('.sample-card')){
    const used=[...placements.values()].some(p=>p.id===button.dataset.card);
    button.hidden=used;button.setAttribute('aria-pressed',String(selected===button.dataset.card&&!used));
  }
}
function place(id,pocket,point=null){
  if(!sampleIds.includes(id))return;
  for(const [key,value] of placements)if(value.id===id)placements.delete(key);
  const rect=pocket.getBoundingClientRect();
  // Preserve the actual dropped centre relative to the spot; keyboard placement is centred.
  const x=point?(point.x-rect.left-rect.width/2)/rect.width*100:0;
  const y=point?(point.y-rect.top-rect.height/2)/rect.height*100:0;
  placements.set(pocket.dataset.id,{id,x,y});selected=null;render();say(`${name(id)} placed. ${descriptions[pocket.dataset.type]} (Layout preview only.)`);
}
function reset(){cancelDrag();placements.clear();selected=null;render();say('Select any spot to inspect it, or drag a sample card onto the table.');}
function choose(id){selected=selected===id?null:id;render();say(selected?`${name(selected)} selected. Choose a spot.`:'Selection cleared.');}
function dropTarget(e){
  const center=document.elementFromPoint(e.clientX+drag.dx,e.clientY+drag.dy)?.closest('.pocket');
  return center || document.elementFromPoint(e.clientX,e.clientY)?.closest('.pocket');
}
function cancelDrag(){if(drag?.ghost)drag.ghost.remove();drag=null;pockets.forEach(p=>p.classList.remove('drop-target'));}
for(const id of sampleIds){
  const button=document.createElement('button');button.type='button';button.className='sample-card';button.dataset.card=id;button.setAttribute('aria-label',name(id));button.setAttribute('aria-pressed','false');hand.append(button);showCard(button,id);
  // Click/keyboard is an accessible alternative; pointer dragging starts after a movement threshold.
  let suppressClick=false;
  button.addEventListener('click',()=>{if(!suppressClick)choose(id);suppressClick=false;});
  button.addEventListener('pointerdown',e=>{if(e.button!==0||drag)return;suppressClick=false;const rect=button.getBoundingClientRect();drag={pointer:e.pointerId,id,source:button,x:e.clientX,y:e.clientY,dx:rect.left+rect.width/2-e.clientX,dy:rect.top+rect.height/2-e.clientY,ghost:null};button.setPointerCapture?.(e.pointerId);});
  button.addEventListener('pointermove',e=>{
    if(!drag||drag.pointer!==e.pointerId)return;
    if(!drag.ghost&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6){
      const ghost=document.createElement('div');ghost.className='drag-ghost';ghost.setAttribute('aria-hidden','true');ghost.style.width=`${button.getBoundingClientRect().width}px`;ghost.append(...[...button.children].map(n=>n.cloneNode(true)));document.body.append(ghost);drag.ghost=ghost;
    }
    if(!drag.ghost)return;
    drag.ghost.style.left=`${e.clientX+drag.dx}px`;drag.ghost.style.top=`${e.clientY+drag.dy}px`;
    const target=dropTarget(e);pockets.forEach(p=>p.classList.toggle('drop-target',p===target));
  });
  button.addEventListener('pointerup',e=>{
    if(!drag||drag.pointer!==e.pointerId)return;
    const moved=Boolean(drag.ghost),target=moved?dropTarget(e):null,point={x:e.clientX+drag.dx,y:e.clientY+drag.dy};
    cancelDrag();if(moved){suppressClick=true;if(target&&pockets.includes(target))place(id,target,point);}
  });
  button.addEventListener('pointercancel',cancelDrag);button.addEventListener('lostpointercapture',cancelDrag);
}
for(const pocket of pockets)pocket.addEventListener('click',()=>{
  const existing=placements.get(pocket.dataset.id)?.id;
  if(selected){place(selected,pocket);return;}
  if(existing){placements.delete(pocket.dataset.id);render();say(`${name(existing)} returned to your sample hand.`);return;}
  say(descriptions[pocket.dataset.type]+' Both colours can contest this single spot.');
});
entry.addEventListener('click',()=>{board.hidden=false;entry.setAttribute('aria-expanded','true');$('game-title').focus({preventScroll:true});board.scrollIntoView({behavior:motion(),block:'start'});});
$('leave-seat').addEventListener('click',()=>{reset();board.hidden=true;entry.setAttribute('aria-expanded','false');entry.focus({preventScroll:true});entry.scrollIntoView({behavior:motion(),block:'center'});});
$('clear-table').addEventListener('click',reset);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!board.hidden){cancelDrag();selected=null;render();say('Selection cleared.');}});
render();
