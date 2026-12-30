// Every footfall comes from measured movement. Buffer offsets skip silence.
export function forestAudio(){
 let ctx,out,stream,wind,bank={},level=.68,last=-1,side=1,nextBird=1
 const between=(a,b)=>a+Math.random()*(b-a)
 function sound(name,amp,pan,rate=1,start=0,length=0,loop=false){
  if(!bank[name])return
  const s=ctx.createBufferSource(),g=ctx.createGain(),p=ctx.createStereoPanner()
  s.buffer=bank[name];s.playbackRate.value=rate;s.loop=loop
  g.gain.value=amp;p.pan.value=pan
  s.connect(g).connect(p).connect(out)
  if(length)s.start(0,start,length);else s.start(0,start)
  return {g,p,s}
 }
 function volume(v){
  level=v;if(ctx)out.gain.setTargetAtTime(document.hidden?0:v,ctx.currentTime,.06)
 }
 async function start(){
  if(ctx){await ctx.resume();return}
  ctx=new AudioContext()
  out=ctx.createGain();out.connect(ctx.destination);volume(level)
  await ctx.resume()
  await Promise.all(['steps','wind','birds','brook'].map(async key=>{
   const response=await fetch(key+'.mp3')
   if(!response.ok)throw Error(key)
   bank[key]=await ctx.decodeAudioData(await response.arrayBuffer())
  }))
  wind=sound('wind',.37,0,1,0,0,true)
  stream=sound('brook',0,0,1,0,0,true)

 }
 function step(bridge,pace){
  if(!bank.steps||!level)return
  side*=-1
  let i=Math.floor(Math.random()*5);if(i>=last&&last!==-1)i++
  if(last===-1)i=Math.floor(Math.random()*6)
  last=i
  const strength=between(.56,.87)*(.58+.42*pace)
  sound('steps',strength*(bridge?.11:1),.16*side,between(.88,1.09),.64*i,.62)
  // A damped sole impact. Timber resonates longer and has a higher overtone.
  const t=ctx.currentTime
  for(const f of bridge?[119,232,395]:[84]){
   const o=ctx.createOscillator(),gain=ctx.createGain()
   o.frequency.value=f*between(.96,1.04)
   gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(strength*(bridge?12/f:.042),t+.007)
   gain.gain.exponentialRampToValueAtTime(.0001,t+(bridge?.26:.11))
   o.connect(gain).connect(out);o.start(t);o.stop(t+.3)
  }
 }
 // Elevate each call in the headphone sound field and soften the clip edges.
 function bird(a,b){
  const source=ctx.createBufferSource(),p=ctx.createPanner(),g=ctx.createGain()
  source.buffer=bank.birds
  p.panningModel='HRTF'
  const angle=between(-Math.PI,Math.PI)
  p.positionX.value=Math.sin(angle)*.86
  p.positionY.value=between(.55,1.14)
  p.positionZ.value=Math.cos(angle)*.86
  const now=ctx.currentTime,rate=between(.89,1.09),end=now+(b-a)/rate
  source.playbackRate.value=rate
  g.gain.setValueAtTime(0,now)
  g.gain.linearRampToValueAtTime(between(.23,.4),now+.06)
  g.gain.setTargetAtTime(0,end-.14,.028)
  source.connect(p).connect(g).connect(out)
  source.start(now,a,b-a)
 }
 function update(t,distance,heading){
  if(!wind||!stream||document.hidden)return
  const now=ctx.currentTime
  stream.g.gain.setTargetAtTime(.83/(1+(distance/6)**2),now,.19)
  stream.p.pan.setTargetAtTime(Math.sin(heading)*Math.tanh(distance*.35)*.75,now,.12)
  wind.p.pan.setTargetAtTime(.19*Math.sin(t*.29+heading),now,.32)
  if(t>=nextBird){
   const [a,b]=[[1.6,3.1],[4.4,6.1],[7.25,9.92],[12.45,15.15]][Math.floor(Math.random()*4)]
   bird(a,b)
   nextBird=t+between(7,21)
  }
 }
 document.addEventListener('visibilitychange',()=>{
  if(!ctx)return
  if(document.hidden)ctx.suspend().catch(()=>{})
  else ctx.resume().catch(()=>{})
 })
 return {start,update,step,volume}
}
