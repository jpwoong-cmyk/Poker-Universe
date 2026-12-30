import * as T from 'three'
import {makeWorld} from './world.js'
import {wildlife} from './life.js'
import {waterDistance,wrap,bench,terrain,path,bearing,ground,stepSize} from './trail.js'
import {advance} from './move.js'
import {forestAudio} from './sound.js'

const $=id=>document.getElementById(id)
const world=$('world'), canvas=$('view'),settings=$('settings'),joy=$('joy')
const embedded=parent!==window&&location.search==='?plaza'
const audio=forestAudio(),keys=new Set()
const state={s:0,offset:0,distance:0,stride:.31}
const cam=new T.PerspectiveCamera(67,1,.041,110),scene=new T.Scene()
let renderer,woods,life,inside=false,auto=false,seated=false,muted=false
let heading=0,pitch=-.09,joystick=null,drag=null,stickX=0,stickY=0,t=0,last=0,motion=0,tipTimer
let density=1,frameAvg=0,measurements=0
const reduced=$('reduce')
reduced.checked=matchMedia('(prefers-reduced-motion: reduce)').matches
function tip(message){
 clearTimeout(tipTimer);$('tip').textContent=message;$('tip').classList.add('visible')
 tipTimer=setTimeout(()=>$('tip').classList.remove('visible'),4700)
}
function leave(){
 audio.volume(0)
 if(embedded)parent.postMessage({type:'retreat:leave'},location.origin)
 else location.assign('../../index.html?plaza=return')
}
$('exit').onclick=$('backPlaza').onclick=leave
function volume(){
 $('sound').classList.toggle('muted',muted)
 $('sound').setAttribute('aria-label',muted?'Unmute':'Mute')
 audio.volume(muted?0:$('volume').value/100)
}
$('sound').onclick=()=>{muted=!muted;if(!muted&&!+$('volume').value)$('volume').value=68;volume()}
$('volume').oninput=()=>{muted=!+$('volume').value;volume()}
function autoWalk(v){
 auto=v;$('walk').textContent=v?'Stop walking':'Auto walk'
 $('walk').setAttribute('aria-pressed',v)
}
function reset(){
 keys.clear();stickX=stickY=0;joystick=drag=null
 joy.firstElementChild.style.transform='none'
}
function pause(){reset();autoWalk(false)}
function near(){return Math.abs(wrap(state.s-bench))<2.35}
function face(){
 heading=seated?-2.76-bearing(bench):0;pitch=seated?-.165:-.09
}
function sit(){
 pause()
 seated=!seated
 if(seated){state.s=bench;state.offset=.64;state.stride=.31}
 face()
 $('seat').textContent=seated?'Stand up':'Sit down'
 $('walk').hidden=joy.hidden=seated
 $('rest').textContent=seated?'Stand up':'Rest beside the stream'
 $('face').textContent=seated?'Face the stream':'Face the path'
}
let changing=false
function transition(fn){
 if(changing)return
 const shade=$('blackout')
 if(reduced.checked||!shade.animate)return fn()
 changing=true
 const a=shade.animate([{opacity:0},{opacity:1}],{duration:270,fill:'forwards'})
 a.onfinish=()=>{changing=false;fn();a.cancel();shade.animate([{opacity:1},{opacity:0}],{duration:490})}
}
$('seat').onclick=()=>transition(sit)
$('walk').onclick=()=>autoWalk(!auto)
$('tools').onclick=()=>{pause();settings.showModal()}
$('close').onclick=()=>settings.close()
$('face').onclick=()=>{settings.close();transition(face)}
$('rest').onclick=()=>{settings.close();transition(sit)}
$('enter').onclick=()=>{
 inside=true;last=0
 world.classList.add('inside');$('cover').inert=true;$('play').hidden=false
 canvas.tabIndex=0;canvas.focus({preventScroll:true})
 audio.start().catch(()=>tip('Sound unavailable. Reload to try again.'))
 tip(!renderer?'Still view · WebGL 2 unavailable. Listen to the forest here.':
  getComputedStyle(joy).display==='none'?'WASD to walk · Drag to look · Space for auto walk':'Use the stick to walk · Drag to look around')
}
window.addEventListener('blur',pause)
document.addEventListener('visibilitychange',()=>{last=0;pause()})
window.addEventListener('keydown',e=>{
 if(settings.open)return
 if(e.key==='Escape'){leave();return}
 if(!inside||!renderer||e.altKey||e.ctrlKey||e.metaKey)return
 if(e.code==='Space'&&e.target.tagName==='BUTTON')return
 if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){
  e.preventDefault();autoWalk(false);keys.add(e.code)
 }else if(!e.repeat&&e.code==='Space'&&!seated){e.preventDefault();autoWalk(!auto)}
 else if(!e.repeat&&e.code==='KeyE'&&near())transition(sit)
 else if(e.code==='KeyR')face()
})
window.addEventListener('keyup',e=>keys.delete(e.code))
function moveStick(e){
 if(e.pointerId!==joystick)return
 const b=joy.getBoundingClientRect(),x=e.clientX-b.x-b.width/2,y=e.clientY-b.y-b.height/2
 const f=Math.max(35,Math.hypot(x,y))
 stickX=x/f;stickY=-y/f
 if(Math.hypot(x,y)<5)stickX=stickY=0
 joy.firstElementChild.style.transform='translate('+stickX*35+'px,'+(-stickY*35)+'px)'
}
joy.onpointerdown=e=>{
 if(joystick!==null)return
 autoWalk(false);joystick=e.pointerId;joy.setPointerCapture(joystick);moveStick(e)
}
joy.onpointermove=moveStick
joy.onlostpointercapture=()=>{joystick=null;stickX=stickY=0;joy.firstElementChild.style.transform='none'}
canvas.onpointerdown=e=>{
 if(!inside||drag||!renderer)return
 drag={id:e.pointerId,x:e.clientX,y:e.clientY}
 canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove=e=>{
 if(drag?.id!==e.pointerId)return
 const speed=3.3/Math.max(430,innerWidth)
 heading-=(e.clientX-drag.x)*speed
 pitch=T.MathUtils.clamp(pitch+(e.clientY-drag.y)*speed,-1.39,1.43)
 drag.x=e.clientX;drag.y=e.clientY
}
canvas.onlostpointercapture=()=>drag=null
const key=(a,b)=>Number(keys.has(a)||keys.has(b))
function resize(){
 if(!renderer)return
 const aspect=innerWidth/innerHeight
 cam.aspect=aspect;cam.fov=aspect<1?79:67;cam.updateProjectionMatrix()
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5,Math.sqrt(1750000/innerWidth/innerHeight))*density)
 renderer.setSize(innerWidth,innerHeight,false)
 if(!inside)last=0
}
function render(time){
 if(document.hidden||!renderer){last=0;return}
 const ms=last?time-last:0
 if(!inside&&last)return
 if(ms&&ms<14)return
 last=time
 const dt=Math.min(ms*.001,.12)
 if(inside&&!settings.open){
  t+=dt
  if(ms>0){
   frameAvg+=ms;measurements++
   if(measurements>=65){
    if(frameAvg/measurements>36&&density>.66){density*=.81;resize()}
    measurements=frameAvg=0
   }
  }
 }
 const forward=auto?.74:key('KeyW','ArrowUp')-key('KeyS','ArrowDown')+stickY
 const lateral=key('KeyD','ArrowRight')-key('KeyA','ArrowLeft')+stickX
 const moving=inside&&!settings.open&&!seated&&dt>0&&advance(state,forward,lateral,dt,audio.step)>0
 const s=state.s,yaw=bearing(s)+heading
 $('seat').hidden=!near()
 motion=T.MathUtils.damp(motion,moving&&!reduced.checked?1:0,13,dt)
 const phase=state.distance*Math.PI/stepSize
 cam.position.set(path(s)+state.offset+.018*Math.sin(phase)*motion,ground(s)+1.53-.017*Math.cos(2*phase)*motion,-s)
 if(seated)cam.position.set(path(bench)+1.96,terrain(path(bench)+2,bench)+1.24,-bench)
 cam.rotation.set(pitch,-yaw,0,'YXZ')
 woods.update(cam,s,reduced.checked?0:t)
 if(inside){
  life(s,t,yaw,reduced.checked)
  audio.update(t,waterDistance(s),yaw)
 }
 renderer.render(scene,cam)
}
function still(){
 renderer?.setAnimationLoop(null);renderer=null
 world.classList.add('fallback','ready')
 $('load').textContent='Listen here';$('enter').disabled=false
}
async function init(){
 if(embedded)parent.postMessage({type:'retreat:ready'},location.origin)
 try{
  renderer=new T.WebGLRenderer({canvas,antialias:devicePixelRatio<1.5,powerPreference:'high-performance'})
  woods=await makeWorld(scene)
  life=wildlife(scene,woods.leaf)
  life(0,0,0,true)
  resize();window.addEventListener('resize',resize)
  render(performance.now())
  renderer.setAnimationLoop(render)
  canvas.addEventListener('webglcontextlost',()=>{pause();still();tip('Graphics interrupted. Reload to walk again.')})
  world.classList.add('ready')
  $('load').textContent='Begin walk';$('enter').disabled=false
 }catch(e){console.warn('Trail rendering unavailable',e);still()}
}
init()
