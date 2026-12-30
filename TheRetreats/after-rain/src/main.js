import {atmosphere} from './rain'
let fx
import {setup} from './view'
import {Vector3,MathUtils} from 'three'
const $=id=>document.getElementById(id),clamp=MathUtils.clamp
const reduce=$('reduce'),weather=$('weather'),g=weather.getContext('2d'),view=$('view')
reduce.checked=matchMedia('(prefers-reduced-motion: reduce)').matches
let W,H,renderer,cam,inside=false,light=true,slide=0,open=false,sit=false,music=false,muted=false
let yaw,pitch,x,y,z,invalid=true,final=false
function resize(){
 W=innerWidth;H=innerHeight
 cam.aspect=W/H;cam.fov=clamp(62+(1.32-W/H)*20,56,82);cam.updateProjectionMatrix()
 weather.width=W;weather.height=H
 if(!inside)startView()
 invalid=true
}
function startView(){
 x=1.5;y=1.43;z=2.43;yaw=W/H<.85?.514:.438;pitch=-.14;invalid=true
}
function render(moving=false){
 cam.position.set(x,y,z);cam.rotation.set(pitch,yaw,0);cam.updateMatrixWorld()
 const limit=renderer.fast?(moving?1800000:3400000):moving?258000:1640000
 const scale=Math.min(devicePixelRatio||1,Math.sqrt(limit/(W*H)))
 renderer.paint(Math.max(1,Math.floor(W*scale)),Math.max(1,Math.floor(H*scale)),light,slide,moving)
 fx.refresh(W,H,light,slide,clock,moving)
 invalid=false;final=moving
}
async function init(){
 renderer=await setup(view);cam=renderer.cam;fx=atmosphere(renderer,project,$('finish'),g);resize();render();fx.animate(0,true)
 window.addEventListener('resize',resize)
 document.body.classList.add('ready');$('enter').disabled=false;$('load').textContent='Enter apartment';requestAnimationFrame(frame)
}
init().catch(e=>{console.error(e);$('load').textContent='Reload room';$('enter').disabled=false;$('enter').onclick=()=>location.reload()})

// Small spatial mix. The closed window muffles the city, while the record stays in the room.
let audio,tracks=[]
const records=$('records'), files=['track-1.wav','track-2.wav']
let selected=-1,playRequest=0
const missing=new Set()
function startAudio(){
 try{
  if(!audio){
   audio=new AudioContext()
   for(const rain of [true,false]){
    const el=new Audio()
    if(rain){el.loop=true;el.src='rain.mp3'}
    const gain=audio.createGain(),filter=audio.createBiquadFilter(),pan=audio.createStereoPanner()
    gain.gain.value=0;filter.type='lowpass';filter.Q.value=-2
    audio.createMediaElementSource(el).connect(filter).connect(pan).connect(gain).connect(audio.destination)
    tracks.push({el,gain,filter,pan})
   }
   tracks[1].el.onended=()=>{if(music)playRecord(missing.has(1-selected)?selected:1-selected)}
   tracks[1].el.onerror=()=>{if(music&&tracks[1].el.error)skipMissing()}
  }
  audio.resume().catch(()=>tip('Tap the speaker to resume audio'))
  if(tracks[0].el.paused)tracks[0].el.play().catch(()=>tip('Tap the speaker to resume rain'))
  mix()
  return true
 }catch{tip('Audio is unavailable in this browser');return false}
}
function recordStatus(message){
 $('recordStatus').textContent=message
 $('stopRecord').disabled=!music
 for(const b of records.querySelectorAll('[data-record]')){
  b.setAttribute('aria-pressed',String(music&&selected===Number(b.dataset.record)))
 }
 if(!records.open)tip(message,2400)
}
function stopRecord(message){
 ++playRequest
 music=false
 tracks[1]?.el.pause()
 mix();recordStatus(message)
}
function skipMissing(){
 missing.add(selected)
 if(missing.size===files.length)stopRecord('Both tracks are unavailable. Rain will continue.')
 else playRecord(1-selected)
}
function playRecord(i){
 const el=tracks[1].el, request=++playRequest
 music=true;selected=i
 if(el.getAttribute('src')!==files[i]||el.error)el.src=files[i]
 else el.currentTime=0
 mix()
 el.play().then(()=>{
  if(request!==playRequest)return
  recordStatus('Now playing · Track 0'+(i+1)+(missing.size?' · The other track is unavailable.':''))
 }).catch(error=>{
  if(request!==playRequest)return
  if(error.name==='NotSupportedError')skipMissing()
  else stopRecord('Select a track to resume playback.')
 })
}
for(const button of records.querySelectorAll('[data-record]')){
 button.onclick=()=>{
  muted=false;speaker();missing.clear()
  if(!startAudio())return
  playRecord(Number(button.dataset.record))
 }
}
$('stopRecord').onclick=()=>stopRecord('Music stopped. Choose a track to play.')
$('closeRecords').onclick=()=>records.close()
records.onclick=e=>{if(e.target===records&&!(e.offsetX>=0&&e.offsetY>=0&&e.offsetX<records.clientWidth&&e.offsetY<records.clientHeight))records.close()}
function mix(){
 if(tracks.length!==2)return
 const outside=clamp((-z-2.8)/.65,0,1),air=Math.max(outside,slide*(.78-.06*Math.abs(x-1)))
 function set(node,v){node.setTargetAtTime(v,audio.currentTime,.26)}
 for(let i=0;i<2;i++){
  const {filter,pan,gain}=tracks[i],dx=i?3.42-x:1.2-x,dz=i?.4-z:-5-z,d=Math.hypot(dx,dz)
  set(pan.pan,(Math.cos(yaw)*dx-Math.sin(yaw)*dz)/(d+.22)*(i?.52:.18))
  set(filter.frequency,i?17000-13500*outside:2700+13500*air)
  let level=i?(music?+$('musicVolume').value*(1.16-.075*d)*(1-.42*outside):0):+$('rainVolume').value*(.7+.48*air)
  set(gain.gain,muted||!inside||document.hidden?0:level/100)
 }
}
function tip(text,duration=3100){
 clearTimeout(tip.timer);$('tip').textContent=text;$('tip').style.opacity=1
 tip.timer=setTimeout(()=>$('tip').style.opacity=0,duration)
}
const keys=new Set(),stick=$('joy'),dialog=$('settings')
let jx=0,jy=0,look=null,stickId=null,transition=null,current=-1
function cameraTo(dest,ms,fade=false){
 if(fade&&!reduce.checked){
  const shade=$('blackout')
  shade.animate([{opacity:0},{opacity:1,offset:.43},{opacity:1,offset:.5},{opacity:0}],{duration:850})
  transition={src:[x,y,z,yaw,pitch],dest,ms:810,start:performance.now(),fade:true}
  return
 }
 const a=dest[3]-yaw;dest[3]=yaw+Math.atan2(Math.sin(a),Math.cos(a))
 transition={src:[x,y,z,yaw,pitch],dest,ms:reduce.checked?1:ms,start:performance.now()}
}
const actions=[
 {name:()=>sit?'Stand up':'Sit on sofa',position:()=>[-2.61,.78,.46],run(){
  sit=!sit
  if(sit)cameraTo([-2.56,1.17,.83,-.72,-.112],1200,z< -2.8)
  else cameraTo([-.48,1.555,1.42,-.18,-.13],900)
 }},
 {name:()=>light?'Turn lamp off':'Turn lamp on',position:()=>[-2.91,1.54,-1.69],run(){light=!light;invalid=true}},
 {name:()=>open?'Close balcony':'Open balcony',position:()=>[.41+1.62*slide,1.12,-2.88],run(){
  if(open&&Math.abs(z+3.04)<.22){tip('Step clear of the doorway');return}
  open=!open;tip(open?'The balcony is open':'The balcony is closed',1600)
 }},
 {name:()=>'Record player',position:()=>[3.4,.98,.41],run(){
  clearInput();records.showModal()
 }}
]
function activate(i){
 if(i<0||!inside||transition)return
 if(dialog.open)dialog.close()
 actions[i].run();updateLabels()
}
function updateLabels(){
 for(const a of actions){
  a.pin.firstChild.textContent=a.button.textContent=a.name();a.pin.setAttribute('aria-label',a.name())
 }
 current=-1;$('action').hidden=true
}
actions.forEach((a,i)=>{
 a.pin=document.createElement('button');a.pin.className='dot';a.pin.append(document.createElement('span'))
 a.button=document.createElement('button')
 $('pins').append(a.pin);$('options').append(a.button)
 a.pin.onclick=a.button.onclick=()=>activate(i)
})
function shortcut(name,run){
 let b=document.createElement('button');b.textContent=name;b.onclick=()=>{if(transition)return;dialog.close();run();updateLabels()};$('options').append(b)
}
shortcut('Step onto balcony',()=>{sit=false;open=true;cameraTo([1.24,1.56,-4.07,.235,-.07],1700,true)})
shortcut('Return to room',()=>{sit=false;cameraTo([1.45,1.53,2.28,.49,-.14],1300,true)})
$('tools').onclick=()=>{clearInput();dialog.showModal()}
$('close').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog&&!(e.offsetX>=0&&e.offsetY>=0&&e.offsetX<dialog.clientWidth&&e.offsetY<dialog.clientHeight))dialog.close()}
$('action').onclick=()=>activate(current)
function speaker(){
 $('sound').classList.toggle('muted',muted);$('sound').setAttribute('aria-label',muted?'Unmute':'Mute')
}
$('sound').onclick=()=>{muted=!muted;speaker();if(!muted)startAudio();else mix()}
$('rainVolume').oninput=$('musicVolume').oninput=()=>{muted=false;speaker();mix()}
$('enter').onclick=()=>{
 if(!renderer)return
 inside=true;wake();startView();updateLabels()
 $('cover').inert=true;document.body.classList.add('inside');$('play').hidden=false
 cameraTo([x-.12,1.555,z-.25,yaw,pitch],1100)
 tip(stick.offsetWidth?'Drag to look  ·  Use the stick to walk  ·  Tap a dot':'Drag to look  ·  WASD to walk  ·  Click a dot or press E',5200)
 startAudio()
}
// The Plaza owns the outer dialog and retains the avatar at the doorway.
function leaveRetreat(){
 clearInput()
 if(window.parent!==window && location.search==='?plaza'){
  window.parent.postMessage({type:'retreat:leave'},location.origin)
 }else location.assign('../../index.html?plaza=return')
}
$('exit').onclick=leaveRetreat
$('backPlaza').onclick=leaveRetreat
window.addEventListener('keydown',e=>{
 if(!inside && e.key==='Escape')leaveRetreat()
})
if(window.parent!==window && location.search==='?plaza'){
 window.parent.postMessage({type:'retreat:ready'},location.origin)
}
// Let the interface disappear while the listener is resting.
let idle
function wake(){
 if(!inside)return
 $('play').classList.remove('quiet')
 clearTimeout(idle)
 idle=setTimeout(()=>{
  if(dialog.open||records.open||look||keys.size||stickId!==null||document.activeElement?.matches(':focus-visible')){wake();return}
  $('play').classList.add('quiet')
 },8000)
}
for(let ev of ['pointerdown','pointermove','keydown','focusin'])window.addEventListener(ev,wake,{passive:true,capture:true})
function clearInput(){
 keys.clear();look=null;stickId=null;jx=jy=0;stick.firstElementChild.style.transform=''
}
window.addEventListener('blur',clearInput)
document.addEventListener('visibilitychange',()=>{clearInput();mix()})
window.addEventListener('keydown',e=>{
 if(!inside||dialog.open||records.open||e.altKey||e.ctrlKey||e.metaKey)return
 if(e.code==='Escape'||e.code==='KeyR'){e.preventDefault();if(!e.repeat){clearInput();dialog.showModal()}return}
 if(e.code==='KeyE'&&!e.repeat)activate(current)
 if(/^Arrow|^Key[WASD]$/.test(e.code)){e.preventDefault();keys.add(e.code)}
})
window.addEventListener('keyup',e=>keys.delete(e.code))
view.onpointerdown=e=>{
 if(!inside||look||transition)return
 look={id:e.pointerId,a:e.clientX,b:e.clientY,yaw,pitch}
 view.setPointerCapture(e.pointerId)
}
view.onpointermove=e=>{
 if(look?.id!==e.pointerId)return
 const speed=2.65/Math.min(960,Math.max(470,W))
 yaw=look.yaw+(e.clientX-look.a)*speed;pitch=clamp(look.pitch+(e.clientY-look.b)*speed,-1.26,1.26);invalid=true
}
view.onlostpointercapture=()=>look=null
stick.onpointerdown=e=>{
 if(stickId!==null)return
 stickId=e.pointerId;stick.setPointerCapture(e.pointerId);stick.onpointermove(e)
}
stick.onpointermove=e=>{
 if(e.pointerId!==stickId)return
 let b=stick.getBoundingClientRect(),u=e.clientX-b.left-b.width/2,v=e.clientY-b.top-b.height/2
 let d=Math.max(36,Math.hypot(u,v));jx=u/d;jy=v/d
 stick.firstElementChild.style.transform='translate('+jx*34+'px,'+jy*34+'px)'
}
stick.onlostpointercapture=()=>{stickId=null;jx=jy=0;stick.firstElementChild.style.transform=''}
const blocks=[[-3.76,-2.1,-1.28,2.05],[-1.84,-.69,-.66,1.21],[-3.27,-2.55,-2.06,-1.32],[2.91,4,-1.28,2.06],[2.39,3.34,-2.28,-1.4],[2.78,3.68,2.08,2.96],[-4,.03,2.56,3.3],[-4,-2.62,-2.98,-2.41],[2.8,4,-2.98,-2.41]]
function allowed(a,b){
 if(Math.abs(a)>3.74||b>2.91||b< -4.78)return false
 if(Math.abs(b+3.03)<.22&&(!open||slide<.93||a<.56||a>1.846))return false
 return !blocks.some(([l,r,t,f])=>a>l&&a<r&&b>t&&b<f)
}
const key=(a,b)=>+(keys.has('Key'+a)||keys.has('Arrow'+b))
function walk(dt,t){
 if(transition){
  let {src,dest,ms,start}=transition,u=clamp((t-start)/ms,0,1)
  const k=transition.fade?+(u>.47):u*u*(3-2*u)
  ;[x,y,z,yaw,pitch]=src.map((v,i)=>v+(dest[i]-v)*k)
  if(u>=1)transition=null
  invalid=true;return
 }
 if(!inside||dialog.open||records.open)return
 let right=jx+key('D','Right')-key('A','Left'),back=jy+key('S','Down')-key('W','Up')
 if(Math.hypot(right,back)<.08)return
 if(sit){activate(0);return}
 const distance=dt*1.62/Math.max(1,Math.hypot(right,back)),s=Math.sin(yaw),c=Math.cos(yaw)
 const beforeX=x,beforeZ=z
 let nx=x+distance*(right*c+back*s),nz=z+distance*(-right*s+back*c)
 if(allowed(nx,z))x=nx
 if(allowed(x,nz))z=nz
 if(x!==beforeX||z!==beforeZ)invalid=true
}
const point=new Vector3()
function project(a,b,c){
 point.set(a,b,c).project(cam)
 if(point.z>1||point.z< -1)return null
 return [(1+point.x)*W/2,(1-point.y)*H/2]
}
function updatePins(){
 let match=sit?0:-1,best=sit?-1:1.45
 actions.forEach((a,i)=>{
  const pos=a.position(),q=project(...pos),dist=Math.hypot(x-pos[0],z-pos[2])
  const seen=q&&q[0]>20&&q[0]<W-20&&q[1]>76&&q[1]<H-40
  a.pin.hidden=!seen||!$('markers').checked||!!transition||sit&&i===0
  if(!a.pin.hidden){a.pin.style.left=q[0]+'px';a.pin.style.top=q[1]+'px'}
  let cost=seen?Math.hypot(q[0]-W/2,q[1]-H/2)/Math.min(W,H)*2.4+dist*.095:dist+.34
  if(cost<best){match=i;best=cost}
 })
 if(transition)match=-1
 if(current!==match){
  current=match;$('action').hidden=match<0
  if(match>=0)$('action').innerHTML='<kbd>E</kbd>'+actions[match].name()
 }
}

let prev=0,fxTime=0,clock=0
function frame(ms){
 requestAnimationFrame(frame)
 if(document.hidden)return
 let dt=Math.min(.15,(ms-prev)*.001);prev=ms
 if(!reduce.checked)clock+=dt
 // Bounded substeps preserve wall collisions even on slow devices.
 if(transition)walk(dt,ms)
 else for(let remain=dt;remain>0;remain-=.05)walk(Math.min(.05,remain),ms)
 if(slide!==(open?1:0)){
  slide=reduce.checked?+open:clamp(slide+dt*(open?1.28:-1.28),0,1);invalid=true
 }
 let repaint=invalid||final
 if(repaint){
  render(invalid&&inside)
  mix()
 }
 if(repaint||ms-fxTime>36&&!reduce.checked){
  fx.animate(clock,final);fxTime=ms
 }
 if(inside&&(repaint||ms-fxTime<1||current<0))updatePins()
}
$('markers').onchange=()=>{invalid=true}
reduce.onchange=()=>{invalid=true}
