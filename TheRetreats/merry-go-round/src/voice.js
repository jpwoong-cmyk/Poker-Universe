// The server relays short-lived audio session descriptions only.
// One connection per cabin mate. The lower seat always makes the offer.
export function voiceRoom(send,notify,changed){
 const links=new Map(),muted=new Set()
 let key=null,mic=null,ctx=null,opening=false,local=null
 const live=link=>links.get(link.id)===link
 const fail=link=>{if(live(link)){link.state='Failed';notify('Voice link failed. Leave voice and rejoin, or try another network.');changed()}}
 function meter(stream){
  const node=ctx.createAnalyser();node.fftSize=512
  const src=ctx.createMediaStreamSource(stream);src.connect(node)
  const buf=new Uint8Array(node.fftSize)
  return ()=>{node.getByteTimeDomainData(buf);return buf.some(x=>Math.abs(x-128)>8)}
 }
 function remove(link){
  links.delete(link.id);link.pc.close()
  if(link.audio){link.audio.pause();link.audio.srcObject=null}
 }
 function make(id){
  const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}],iceTransportPolicy:'all'})
  const link={id,pc,state:'Linking'};links.set(id,link)
  pc.ontrack=({track})=>{
   if(!live(link))return
   const a=link.audio=new Audio();a.srcObject=new MediaStream([track])
   link.level=meter(a.srcObject);a.muted=muted.has(id)
   a.play().catch(()=>{if(live(link))notify('Tap Riders to enable playback.')})
  }
  pc.onconnectionstatechange=()=>{
   if(!live(link))return
   if(['failed','disconnected'].includes(pc.connectionState))return fail(link)
   if(pc.connectionState==='connected'){link.state='Live';changed()}
  }
  setTimeout(()=>{if(link.state==='Linking')fail(link)},19000)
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
    const timeout=setTimeout(done,3500)
    pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(timeout);done()}}
   })
   if(live(link))await send('signal',{from:key,to:link.id,sdp:pc.localDescription.toJSON()})
  }catch{fail(link)}
 }
 function sync(state){
  if(!key||state.riders.find(r=>r.seat===state.seat)?.voice!==key)return
  const peers=state.riders.filter(r=>r.voice&&r.seat!==state.seat)
  for(const link of links.values())if(!peers.some(p=>p.voice===link.id))remove(link)
  for(const peer of peers){
   const id=peer.voice,sdp=state.signals.find(s=>s.from===id)?.sdp,link=links.get(id)
   if(!link){
    if(state.seat<peer.seat)negotiate(make(id))
    else if(sdp?.type==='offer')negotiate(make(id),sdp)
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
   notify('Mic on. Everyone in cabin voice can hear you.')
  }catch{stopMic();notify('Microphone unavailable. You can still listen.')}
  finally{opening=false;changed()}
 }
 function close(){
  key=null;stopMic();for(const l of links.values())remove(l)
  muted.clear();ctx?.close();ctx=null;changed()
 }
 function resume(){
  ctx?.resume()
  for(const l of links.values())l.audio?.play().catch(()=>{})
 }
 return {
  prepare(){ctx=new AudioContext();ctx.resume()},
  start(id){key=id;changed()},sync,close,resume,microphone,stopMic,
  get active(){return !!key},get mic(){return !!mic},
  get connecting(){return [...links.values()].some(l=>l.state==='Linking')},
  toggle(id){
   if(muted.has(id))muted.delete(id);else muted.add(id)
   const l=links.get(id);if(l?.audio)l.audio.muted=muted.has(id)
   changed()
  },
  label(id){return muted.has(id)?'Unmute':links.get(id)?.state==='Live'?'Mute':links.get(id)?.state||'Linking'},
  speaking(id){return !!id&&(id===key?local?.():!muted.has(id)&&links.get(id)?.level?.())}
 }
}
