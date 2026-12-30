import {enterPlazaMusic,leavePlazaMusic} from '../plaza/music.js?v=stairs1';

const room=document.getElementById('retreat');
const cancel=room.querySelector('button'),status=room.querySelector('[role=status]');

const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let frame,timeout,closing=false;
function close(){
 if(!room.open||closing)return;
 closing=true;
 clearTimeout(timeout);
 room.classList.add('leaving');
 setTimeout(()=>{
  frame.remove();
  frame=null;
  room.close();
  room.classList.remove('leaving','ready');
  closing=false;
  if(!document.body.classList.contains('pu-entry-active')){
   enterPlazaMusic();
   document.getElementById('scene').focus({preventScroll:true});
  }
 },reduced.matches?0:320);
}
cancel.onclick=close;
room.oncancel=e=>{
 e.preventDefault();
 if(frame?.dataset.wheel && room.classList.contains('ready'))frame.contentWindow.postMessage({type:'wheel:back'},location.origin);
 else close();
};
window.addEventListener('message',e=>{
 if(!frame||e.origin!==location.origin||e.source!==frame.contentWindow||closing)return;
 if(e.data?.type==='retreat:leave')close();
 if(e.data?.type==='retreat:ready'){
  clearTimeout(timeout);
  room.classList.add('ready');
  frame.focus();
 }
});
window.PURetreat={
 open(id='after-rain'){
  if(room.open||document.querySelector('dialog[open]')||document.body.classList.contains('pu-entry-active'))return;
  leavePlazaMusic();
  const forest=id==='forest-walk',wheel=id==='merry-go-round';
  const url=new URL(wheel?'./merry-go-round/index.html?plaza':forest?'./forest-walk/index.html?plaza':'./after-rain/index.html?plaza',import.meta.url);
  status.textContent=wheel?'Opening MerryGo@Round…':forest?'Opening Forest Walk…':'Opening After Rain…';
  room.showModal();
  frame=document.createElement('iframe');
  if(wheel){frame.allow='microphone';frame.dataset.wheel='true'}
  frame.title=wheel?'MerryGo@Round · Night waterfront':forest?'Forest Walk · Maple trail':'After Rain · Tokyo apartment';
  frame.src=url.href;
  room.append(frame);
  timeout=setTimeout(()=>{status.textContent='This retreat is taking longer to load. You can wait or return to the Plaza.'},18000);
 }
};
