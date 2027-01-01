// The server relays short-lived audio session descriptions only.
// One connection per cabin mate. The lower seat always makes the offer.
export function voiceRoom(send,notify,changed){
 const links=new Map(),muted=new Set(),waiting=new Map()
 let key=null,mic=null,ctx=null,opening=false,local=null
 const live=link=>links.get(link.id)===link
 function fail(link,why='Direct voice could not connect. Try another network if retry fails.'){
  if(!live(link)||link.state==='Retry')return
  link.state='Retry';notify(why+' Tap Retry in Riders.');changed()
 }
 function playback(link){
  link.audio.play().then(()=>{
   if(live(link)&&link.blocked){link.blocked=false;changed()}
  }).catch(()=>{if(live(link)){link.blocked=true;notify('Tap Enable audio in Riders.');changed()}})
 }
 function meter(stream){
  const node=ctx.createAnalyser();node.fftSize=512
  const src=ctx.createMediaStreamSource(stream);src.connect(node)
  const buf=new Uint8Array(node.fftSize)
  return ()=>{node.getByteTimeDomainData(buf);return buf.some(x=>Math.abs(x-128)>8)}
 }
 function remove(link){
  links.delete(link.id);clearTimeout(link.grace);clearTimeout(link.deadline);link.pc.close()
  if(link.audio){link.audio.pause();link.audio.srcObject=null}
 }
 function make(id){
  const pc=new RTCPeerConnection({iceServers:[{urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302']}],iceTransportPolicy:'all'})
  const link={id,pc,state:'Linking'};links.set(id,link)
  pc.ontrack=({track})=>{
   if(!live(link))return
   const a=link.audio=new Audio();a.srcObject=new MediaStream([track])
   link.level=meter(a.srcObject);a.muted=muted.has(id)
   playback(link)
  }
  pc.onconnectionstatechange=()=>{
   if(!live(link))return
   clearTimeout(link.grace)
   if(pc.connectionState==='failed')return fail(link)
   if(pc.connectionState==='disconnected'){
    link.state='Reconnecting';changed()
    link.grace=setTimeout(()=>{if(pc.connectionState==='disconnected')fail(link)},6000)
   }
   if(pc.connectionState==='connected'){link.state='Live';changed()}
  }
  link.deadline=setTimeout(()=>{if(link.state==='Linking')fail(link,'Voice handshake timed out.')},24000)
  return link
 }
 async function negotiate(link,offer){
  const pc=link.pc
  try{
   if(offer)await pc.setRemoteDescription(offer)
   const channel=offer?pc.getTransceivers()[0]:pc.addTransceiver('audio',{direction:'sendrecv'})
   channel.direction='sendrecv';link.sender=channel.sender
   await channel.sender.replaceTrack(mic)
   await pc.setLocalDescription(offer?await pc.createAnswer():await pc.createOffer())
   if(pc.iceGatheringState!=='complete')await new Promise(done=>{
    // Each pair gets one description per direction. Allow slow networks to gather routes.
    const timeout=setTimeout(done,6500)
    pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(timeout);done()}}
   })
   if(!live(link))return
   const sdp=pc.localDescription.toJSON()
   if(!/^a=candidate:/m.test(sdp.sdp))return fail(link,'No direct network route was found.')
   try{await send('signal',{from:key,to:link.id,sdp})}
   catch(e){
    if(!live(link))return
    if(e.status&&e.status<500)return fail(link,'The cabin rejected the voice request.')
    try{await send('signal',{from:key,to:link.id,sdp})}catch{fail(link,'Could not reach the cabin server.')}
   }
  }catch{fail(link)}
 }
 function sync(state){
  if(!key||state.riders.find(r=>r.seat===state.seat)?.voice!==key)return
  const peers=state.riders.filter(r=>r.voice&&r.seat!==state.seat)
  for(const link of links.values())if(!peers.some(p=>p.voice===link.id))remove(link)
  for(const id of waiting.keys())if(!peers.some(p=>p.voice===id))waiting.delete(id)
  for(const peer of peers){
   const id=peer.voice,sdp=state.signals.find(s=>s.from===id)?.sdp,link=links.get(id)
   if(!link&&state.seat>peer.seat&&sdp?.type!=='offer'){
    if(!waiting.has(id))waiting.set(id,Date.now())
    if(Date.now()-waiting.get(id)>18000)fail(make(id),'No offer arrived from the other rider.')
    continue
   }
   waiting.delete(id)
   if(!link){
    if(state.seat<peer.seat)negotiate(make(id))
    else if(sdp?.type==='offer')negotiate(make(id),sdp)
   }else if(!link.sender&&sdp?.type==='offer'){
    remove(link);negotiate(make(id),sdp)
   }else if(sdp?.type==='answer'&&link.pc.signalingState==='have-local-offer'&&!link.answered){
    link.answered=true;link.pc.setRemoteDescription(sdp).catch(()=>fail(link))
   }
  }
 }
 function stopMic(){
  mic?.stop();mic=null;local=null
  for(const l of links.values())l.sender?.replaceTrack(null).catch(()=>fail(l))
  changed()
 }
 async function microphone(){
  if(mic)return stopMic()
  if(!key||opening)return
  const current=key;opening=true
  try{
   const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false})
   const track=stream.getAudioTracks()[0]
   if(current!==key||document.hidden){track.stop();return}
   mic=track;local=meter(stream)
   track.onended=()=>{if(mic===track)stopMic()}
   for(const l of links.values())l.sender?.replaceTrack(mic).catch(()=>fail(l))
   notify('Mic on. Only connected riders can hear you.')
  }catch{stopMic();notify('Microphone unavailable. You can still listen.')}
  finally{opening=false;changed()}
 }
 function close(){
  key=null;stopMic();for(const l of links.values())remove(l)
  waiting.clear();muted.clear();ctx?.close();ctx=null;changed()
 }
 function resume(){
  ctx?.resume()
  for(const l of links.values())if(l.audio)playback(l)
 }
 return {
  prepare(){ctx=new AudioContext();ctx.resume()},
  start(id){for(const l of links.values())remove(l);waiting.clear();key=id;changed()},sync,close,resume,microphone,stopMic,
  get active(){return !!key},get mic(){return !!mic},
  get connecting(){return [...links.values()].some(l=>l.state==='Linking')},
  toggle(id){
   if(links.get(id)?.blocked)return resume()
   if(muted.has(id))muted.delete(id);else muted.add(id)
   const l=links.get(id);if(l?.audio)l.audio.muted=muted.has(id)
   changed()
  },
  label(id){const l=links.get(id);return l?.state==='Retry'?'Retry':l?.blocked?'Enable audio':muted.has(id)?'Unmute':l?.state==='Live'?'Mute':l?.state||'Linking'},
  speaking(id){return !!id&&(id===key?local?.():!muted.has(id)&&links.get(id)?.level?.())}
 }
}
