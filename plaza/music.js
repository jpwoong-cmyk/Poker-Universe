// Grand Plaza ambient soundtrack. The user supplies the WAV at this path.
const url=new URL('../assets/audio/plaza-theme.wav?v=1',import.meta.url).href;
const key='poker-universe.plaza-music.v1';
const volume=.23, edgeFade=1.2;
const button=document.getElementById('plazaMusicBtn');
const track=new Audio();
track.preload='none';track.loop=true;track.volume=0;
let enabled=true,inside=false,suppressed=false,blocked=false,failed=false,loading=false;
let context=null,gain=null,frame=0,generation=0,fadeStart=0;
try{enabled=localStorage.getItem(key)!=='off'}catch{}
function render(){
 if(!button)return;
 const on=enabled&&!suppressed;
 button.textContent=failed?'♫ !':on?'♫':'♫ ×';
 button.setAttribute('aria-pressed',String(on));
 button.setAttribute('aria-label',failed?'Plaza music unavailable; retry':blocked?'Start plaza music':on?'Mute plaza music':'Enable plaza music');
 button.title=button.getAttribute('aria-label');
}
function canPlay(){return inside&&enabled&&!suppressed&&!document.hidden&&!failed}
function setLevel(value){
 if(gain)gain.gain.value=value;
 else try{track.volume=value}catch{}
}
function unlock(){
 // Resume only during actual user gestures; gain works on mobile browsers
 // where changing HTMLAudioElement.volume may have no effect.
 try{
  const AC=window.AudioContext||window.webkitAudioContext;
  if(!context&&AC){
   context=new AC();
   const source=context.createMediaElementSource(track);
   gain=context.createGain();gain.gain.value=0;
   source.connect(gain);gain.connect(context.destination);
   track.volume=1;
  }
  if(context?.state==='suspended')context.resume().catch(()=>{});
 }catch{}
}
function animate(now){
 if(!canPlay()||track.paused){frame=0;return}
 const d=track.duration,t=track.currentTime;
 const begin=Math.min(1,t/edgeFade);
 const end=Number.isFinite(d)?Math.min(1,Math.max(0,d-t)/edgeFade):1;
 const fade=Math.min(1,(now-fadeStart)/1000);
 const ascent=Number(document.body.style.getPropertyValue('--ascent'))||0;
 setLevel(volume*(1-.88*ascent)*Math.max(0,Math.min(begin,end,fade)));
 frame=requestAnimationFrame(animate);
}
function stop(){
 ++generation;loading=false;blocked=false;track.pause();
 cancelAnimationFrame(frame);frame=0;setLevel(0);render();
}
async function start(){
 if(!canPlay()||loading||!track.paused)return;
 const id=++generation;loading=true;blocked=false;setLevel(0);render();
 try{
  if(!track.getAttribute('src'))track.src=url;
  await track.play();
  if(id!==generation)return;
  if(!canPlay()){track.pause();return}
  loading=false;blocked=false;fadeStart=performance.now();
  cancelAnimationFrame(frame);frame=requestAnimationFrame(animate);render();
 }catch(err){
  if(id!==generation)return;
  loading=false;
  if(err?.name==='NotAllowedError')blocked=true;
  else if(err?.name!=='AbortError')failed=true;
  render();
 }
}
track.addEventListener('error',()=>{if(!track.getAttribute('src'))return;failed=true;stop()});
function retryOnGesture(event){
 if(!event.isTrusted)return;
 if(event.target===button||button?.contains(event.target))return;
 unlock();
 if(canPlay()&&(blocked||track.paused))start();
}
document.addEventListener('pointerdown',retryOnGesture,true);
document.addEventListener('keydown',retryOnGesture,true);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else start()});
window.addEventListener('pagehide',stop);
window.addEventListener('pageshow',()=>start());
button?.addEventListener('click',()=>{
 unlock();
 if(failed){failed=false;track.removeAttribute('src');track.load();enabled=true;suppressed=false}
 else if(blocked){blocked=false}
 else if(suppressed){suppressed=false;enabled=true}
 else enabled=!enabled;
 try{localStorage.setItem(key,enabled?'on':'off')}catch{}
 if(canPlay())start();else stop();
 render();
});
export function enterPlazaMusic(){inside=true;start();render()}
export function leavePlazaMusic(){inside=false;stop()}
export function silencePlazaMusic(){suppressed=true;stop()}
render();
