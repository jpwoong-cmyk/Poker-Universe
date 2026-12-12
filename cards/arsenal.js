import {DECK,cardURL,createCard,flipCard,setFace} from './shared/card-core.js';
const gallery=document.getElementById('card-gallery'),status=document.getElementById('arsenal-status'),flipAll=document.getElementById('flip-all'),filters=[...document.querySelectorAll('[data-suit]')];
const entries=[];let filter='all',allBack=false,observer;
async function load(entry){
  if(entry.loading||entry.card)return;entry.loading=true;
  try{entry.card=await createCard(entry.info.id,{width:'100%',face:allBack?'back':'front'});setFace(entry.card,allBack?'back':'front');entry.slot.replaceChildren(entry.card);entry.flip.disabled=false;entry.flip.setAttribute('aria-pressed',String(allBack));entry.card.addEventListener('pu:facechange',e=>entry.flip.setAttribute('aria-pressed',String(e.detail.face==='back')));}catch(error){entry.slot.textContent='Preview unavailable';console.error(error);}finally{entry.loading=false;}
}
if('IntersectionObserver' in window)observer=new IntersectionObserver(items=>{for(const item of items)if(item.isIntersecting){observer.unobserve(item.target);load(entries.find(e=>e.slot===item.target));}},{rootMargin:'300px'});
for(const info of DECK){
  const item=document.createElement('article');item.className='gallery-item';const slot=document.createElement('div');slot.className='card-slot';const caption=document.createElement('div');caption.className='card-caption';
  const link=document.createElement('a');link.href=new URL('index.html',cardURL(info.id));link.textContent=`${info.rank} ${info.symbol} ↗`;link.setAttribute('aria-label',`Open ${info.name}`);
  const flip=document.createElement('button');flip.type='button';flip.className='arsenal-button';flip.textContent='Flip';flip.disabled=true;flip.setAttribute('aria-label',`Flip ${info.name}`);flip.setAttribute('aria-pressed','false');
  const entry={info,item,slot,flip,card:null,loading:false};flip.addEventListener('click',()=>{if(entry.card)flipCard(entry.card);});caption.append(link,flip);item.append(slot,caption);gallery.append(item);entries.push(entry);
}
function applyFilter(){let count=0;for(const e of entries){e.item.hidden=filter!=='all'&&e.info.suit!==filter;if(!e.item.hidden){count++;if(!e.card)observer?observer.observe(e.slot):load(e);}else observer?.unobserve(e.slot);}for(const b of filters)b.setAttribute('aria-pressed',String(b.dataset.suit===filter));status.textContent=`${count} standard cards`;}
for(const b of filters)b.addEventListener('click',()=>{filter=b.dataset.suit;applyFilter();});
flipAll.addEventListener('click',()=>{allBack=!allBack;flipAll.setAttribute('aria-pressed',String(allBack));flipAll.textContent=allBack?'Show fronts':'Flip all';for(const e of entries)if(e.card)setFace(e.card,allBack?'back':'front');});applyFilter();
