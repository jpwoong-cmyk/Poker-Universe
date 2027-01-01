import {getSession} from '../../../core/pu-api.js?v=16'
import {waterfront} from './view.js'
import {voiceRoom} from './voice.js'
const $=id=>document.getElementById(id), modal=$('modal')
let scene,ride=null,finish=0,syncTimer,listTimer,lastSeen=0,joining=false,pending=false,listing=[],sample=Date.now(),listVersion=0
const session=getSession(),guest=!session
const clock=ms=>{let s=Math.ceil(Math.max(0,ms)/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
const notify=message=>$('status').textContent=message
const voice=voiceRoom((action,options)=>request(action,{ticket:ride.ticket,...options}),notify,renderCrew)
function button(label,action,primary=false){
 const b=document.createElement('button');b.textContent=label;b.onclick=action
 if(primary)b.className='primary'
 return b
}
function dialog(title,detail,actions,credits=false){
 $('heading').textContent=title;$('detail').textContent=detail;$('credits').hidden=!credits
 $('actions').replaceChildren(...actions.map(([name,fn],i)=>button(name,()=>{modal.close();fn?.()},i===0)))
 if(!modal.open)modal.showModal()
}
async function request(action,extra={},keepalive=false){
 const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),9000)
 try{
  const res=await fetch('https://fbkftuscwsghpxgeqgqk.supabase.co/functions/v1/poker-universe-wheel',{
   method:'POST',headers:{'Content-Type':'application/json','x-pu-session':session},body:JSON.stringify({action,...extra}),keepalive,signal:ctrl.signal})
  const data=await res.json()
  if(!res.ok||data.error)throw Object.assign(new Error(data.error||'Wheel unavailable.'),{status:res.status})
  return data
 }finally{clearTimeout(timeout)}
}
function exit(){
 if(window!==parent)parent.postMessage({type:'retreat:leave'},location.origin)
 else location.assign('../../index.html?plaza=return')
}
function back(){
 if(modal.open)return modal.close()
 if(ride)confirmLeave(true)
 else if(!joining)exit()
}
$('back').onclick=back
$('info').onclick=()=>dialog('Above the waterfront','Drag to look around, or use the arrow keys. Home centres the view. The first rider starts a five-minute loop. Join friends for the remaining time. Voice is optional. Backgrounding the ride switches your mic off.',[['Close']],true)
addEventListener('message',e=>{if(e.origin===location.origin&&e.source===parent&&e.data?.type==='wheel:back')back()})
addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.open){e.preventDefault();back()}})
const rows=[]
function drawList(){
 listing.forEach(({id,count,start},i)=>{
  if(!rows[i]){
   const b=button('',()=>board(id));b.innerHTML='<b></b><i aria-hidden="true"><span></span><span></span><span></span><span></span></i><small></small>'
   $('list').append(b);rows.push(b)
  }
  const b=rows[i],left=start?start+300000-Date.now()+sample:300000
  b.disabled=joining||count>=4||left<=0
  const phase=count>=4?'Full':!start?'Start':left<=0?'Docking':'Join'
  b.firstChild.textContent=String(id).padStart(2,'0')
  Array.from(b.children[1].children).forEach((dot,j)=>dot.classList.toggle('taken',j<count))
  b.lastChild.textContent=phase+' · '+clock(left)
  b.setAttribute('aria-label','Cabin '+id+', '+count+' of 4 seats taken, '+phase+' '+clock(left))
 })
}
async function list(){
 clearTimeout(listTimer)
 if(ride||guest||joining||document.hidden)return
 const seq=++listVersion
 try{
  const data=await request('list')
  if(seq!==listVersion)return
  sample=Date.now()-data.now;listing=data.cabins;drawList()
  $('message').textContent='Filled dots show occupied seats. Voice is optional.'
  $('retry').hidden=true
 }catch(e){
  if(seq!==listVersion)return
  $('message').textContent=e.status===401?'Please sign in again from the Plaza.':'Unable to check seats. Try again.'
  $('retry').hidden=false;listing=[];rows.length=0;$('list').replaceChildren()
 }finally{if(seq===listVersion)listTimer=setTimeout(list,12000)}
}
$('retry').onclick=list
// Wind over glass, low motor vibration. Synthesised locally, independent of voice.
let sound
function ambience(){
 if(sound){sound.close();sound=null;$('sound').textContent='Sound off';return}
 if(!window.AudioContext){$('sound').hidden=true;return}
 sound=new AudioContext();sound.resume()
 const buf=sound.createBuffer(1,sound.sampleRate*5,sound.sampleRate),samples=buf.getChannelData(0)
 for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
 const air=sound.createBufferSource(),filter=sound.createBiquadFilter(),gain=sound.createGain()
 air.buffer=buf;air.loop=true;filter.frequency.value=460;gain.gain.value=.09
 air.connect(filter).connect(gain).connect(sound.destination);air.start()
 const hum=sound.createOscillator(),volume=sound.createGain();hum.frequency.value=64;volume.gain.value=.012
 hum.connect(volume).connect(sound.destination);hum.start();$('sound').textContent='Sound on'
}
$('sound').onclick=ambience
async function board(cabin){
 if(joining||ride)return
 joining=true;listVersion++;clearTimeout(listTimer);drawList()
 $('message').textContent='Boarding…';$('preview').disabled=true
 try{
  const data=guest?{seat:1,cabin:1,start:Date.now(),now:Date.now(),riders:[]}:await request('board',{cabin})
  ride=data;finish=Date.now()+data.start+300000-data.now;lastSeen=Date.now()
  $('pier').hidden=true;$('ride').hidden=false;document.body.classList.add('aboard')
  $('location').textContent=guest?'Preview':'Cabin 0'+cabin
  $('roster').hidden=true;$('voice').hidden=$('people').hidden=guest
  $('sound').textContent='Sound off'
  notify(scene?'Drag to look around.':'3D unavailable. Showing a still view.');setTimeout(()=>{if($('status').textContent==='Drag to look around.')notify('')},5400)
  scene?.setEnd(finish);renderCrew();tick()
  if(!guest)schedule(4000)
  $('leave').focus({preventScroll:true})
 }catch(e){
  $('message').textContent=e.status?e.message:'Boarding failed. Check your connection.'
  listTimer=setTimeout(list,2800)
 }finally{joining=false;drawList();$('preview').disabled=false}
}
function renderCrew(){
 if(!ride)return
 const others=ride.riders.filter(r=>r.seat!==ride.seat)
 scene?.riders(others.map(({seat,appearance})=>({seat,appearance})))
 $('people').textContent='Riders '+ride.riders.length+'/4'
 $('voice').textContent=voice.active?'Leave voice':'Join voice'
 $('voice').disabled=pending;$('mic').hidden=!voice.active
 $('mic').textContent=voice.mic?'Mic on':'Mic off';$('mic').classList.toggle('active',voice.mic)
 $('mic').setAttribute('aria-pressed',String(voice.mic))
 $('roster').replaceChildren(...ride.riders.map(r=>{
  const me=r.seat===ride.seat,canMute=!me&&voice.active&&r.voice
  const label=me?'You':canMute?voice.label(r.voice):r.voice?'In voice':'Quiet'
  const b=button(r.name+' · '+label,()=>label==='Retry'?changeVoice(true):voice.toggle(r.voice))
  b.dataset.voice=r.voice||'';b.disabled=!canMute;return b
 }))
}
$('people').onclick=()=>{voice.resume();$('roster').hidden=!$('roster').hidden}
function schedule(delay){clearTimeout(syncTimer);syncTimer=setTimeout(sync,delay)}
let seq=0
async function sync(){
 if(!ride||guest)return
 const n=++seq
 try{
  const data=await request('sync',{ticket:ride.ticket})
  if(n!==seq)return
  if(data.ended)return end(finish<=Date.now()+1500?'Ride complete':'Seat released')
  lastSeen=Date.now()
  const target=lastSeen+data.start+300000-data.now
  if(Math.abs(finish-target)>900){finish=target;scene?.setEnd(finish)}
  const change=JSON.stringify(ride.riders)!==JSON.stringify(data.riders)
  ride=data;voice.sync(ride)
  if(change)renderCrew()
  if($('status').textContent.startsWith('Reconnecting'))notify('')
  schedule(voice.active?(voice.connecting||ride.riders.some(r=>r.voice&&r.seat!==ride.seat&&voice.label(r.voice)==='Linking')?700:2400):5500)
 }catch(e){
  if(n!==seq)return
  if(e.status===401)return end('Session expired')
  if(Date.now()-lastSeen>24000)return end('Connection lost')
  notify('Reconnecting to your cabin…');schedule(2400)
 }
}
async function changeVoice(on){
 if(!ride||pending||guest)return
 if(on&&(!window.RTCPeerConnection||!window.AudioContext))return notify('Voice is unavailable in this browser.')
 const ticket=ride.ticket
 pending=true
 if(on){try{if(!voice.active)voice.prepare()}catch{pending=false;return notify('Voice is unavailable in this browser.')}}else voice.close()
 renderCrew()
 try{
  const res=await request('voice',{ticket,on})
  if(ticket!==ride?.ticket)return
  if(res.ended)return end('Seat released')
  if(on){voice.start(res.voice);$('roster').hidden=false}
  notify(on?(voice.mic?'Reconnecting with mic on.':'Listening. Tap Mic off to speak.'):'Left voice.')
  sync()
 }catch{
  if(ticket===ride?.ticket){voice.close();notify('Voice unavailable. Please retry.')}
 }finally{pending=false;renderCrew()}
}
$('voice').onclick=()=>voice.active?changeVoice(false):dialog('Join cabin voice?',
 'A direct connection can reveal your network address to other voice participants. Fifty 2 does not record audio. Some networks block direct calls. You’ll join with your mic off. Tap a rider to mute them.',[['Join and listen',()=>changeVoice(true)],['Stay quiet']])
$('mic').onclick=async()=>{voice.resume();const was=voice.mic;await voice.microphone();if(was)notify('Mic off. You can still listen.')}
function confirmLeave(plaza=false){
 dialog('Leave early?',clock(finish-Date.now())+' left. Leaving releases your seat and disconnects voice.',[['Keep riding'],['Get off now',()=>end('',plaza)]])
}
$('leave').onclick=()=>confirmLeave()
function release(){
 if(!ride)return
 const ticket=ride.ticket
 ride=null;voice.close();seq++;clearTimeout(syncTimer)
 if(sound)ambience()
 if(ticket)request('leave',{ticket},true).catch(()=>{})
}
function end(reason,plaza=false){
 release();modal.close();finish=0;scene?.setEnd(0);scene?.riders([])
 if(plaza)return exit()
 document.body.classList.remove('aboard');$('location').textContent='The Retreats'
 $('pier').hidden=false;$('ride').hidden=true
 if(!guest){$('message').textContent='Checking seats…';listing=[];rows.length=0;$('list').replaceChildren();list()}
 if(reason)dialog(reason,reason==='Ride complete'?'Back at the pier. Thanks for riding.':'Your seat is no longer active. Voice has disconnected.',[['Back to pier'],['Grand Plaza',exit]])
}
function tick(){
 if(!ride){if(listing.length&&!joining)drawList();return}
 const ms=finish-Date.now()
 if(ms<=0)return end('Ride complete')
 if(!guest&&Date.now()-lastSeen>30000)return end('Connection lost')
 $('clock').textContent=clock(ms)
 $('phase').textContent=(guest?'':'0'+ride.cabin+' · ')+(ms<12000?'Docking':ms>165000?'Ascending':ms>135000?'At the top':'Descending')
}
setInterval(tick,500)
setInterval(()=>{if(voice.active)for(const b of $('roster').children)b.classList.toggle('speaking',!!voice.speaking(b.dataset.voice))},140)
addEventListener('pagehide',release)
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){if(voice.mic){voice.stopMic();notify('Mic off while away.')}sound?.suspend()}
 else {sound?.resume();tick();if(ride)sync();else list()}
})
if(guest){
 $('guide').textContent='Five minutes above the harbour. Sign in at the Plaza to share a cabin and use voice.'
 $('preview').hidden=false;$('preview').onclick=()=>board(1)
}else{$('message').textContent='Checking seats…';list()}
try{scene=waterfront($('view'))}catch{$('guide').textContent+=' 3D unavailable here. Showing the still skyline.'}
if(parent!==window)parent.postMessage({type:'retreat:ready'},location.origin)
