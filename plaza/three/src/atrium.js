import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// First shower starts after a short dry spell. All panes and the sound share this envelope.
export function shower(seconds){
 const t=seconds%216
 return Math.max(0,Math.min(1,(t-38)/9,(96-t)/13))
}

export function atrium({ceiling,box,obj,tex,wood,light,gpu}){
 const panes=[],underside=new T.PlaneGeometry().rotateX(Math.PI/2)
 // Keep the timber roof and battens only between openings.
 function roof(a,b,c,d){
  box(ceiling,'#574639',(a+b)/2,11.46,(c+d)/2,b-a,.44,d-c)
  for(let z=1;z<=47;z+=2)if(z>c&&z<d)obj(ceiling,underside,wood,(a+b)/2,11.01,z,b-a,1,.135)
 }
 let left=-.5
 for(const x of [13,25,37,49,61]){
  roof(left,x-3.4,-.5,48.5)
  left=x+3.4
  let last=-.5
  for(const z of [12,24,36]){
   roof(x-3.4,left,last,z-5.2);last=z+5.2
   panes.push(new T.PlaneGeometry(6.8,10.4).rotateX(Math.PI/2).translate(x,11.04,z))
   for(const side of [-1,1])box(ceiling,light,x+side*3.42,10.684,z,.036,.018,10.43)
  }
  roof(x-3.4,left,last,48.5)
 }
 roof(left,64.5,-.5,48.5)
 let seed=395
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const night=tex(1024,1024,g=>{
  g.fillStyle='#0a142c';g.fillRect(0,0,1024,1024)
  function glow(x,y,r,colour){
   const grad=g.createRadialGradient(x,y,0,x,y,r)
   grad.addColorStop(0,colour);grad.addColorStop(1,'rgba(34,69,119,0)')
   g.fillStyle=grad;g.fillRect(x-r,y-r,2*r,2*r)
  }
  glow(560,390,385,'#355783')
  for(let i=0;i<2300;i++){
   const x=random()*1024,y=random()*1024,s=.4+random()**5*1.4
   if(s>1.6)glow(x,y,4,'#c7deff')
   g.fillStyle='#deefff';g.fillRect(x,y,s,s)
  }
  glow(554,393,100,'#8aaee0');glow(554,393,26,'#d8ebff')
  g.beginPath();g.arc(554,393,9,0,Math.PI*2);g.fillStyle='#f2faff';g.fill()
 })
 const sky=new T.Mesh(new T.PlaneGeometry(122,122),new T.MeshBasicMaterial({map:night,fog:false}))
 sky.rotation.x=Math.PI/2;sky.position.set(32,16.7,24);sky.renderOrder=2;ceiling.add(sky)
 const mat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.22,color:'#527491',fog:false})
 const glass=new T.Mesh(mergeGeometries(panes),mat)
 ceiling.add(glass);panes.forEach(p=>p.dispose())
 if(!gpu)return ()=>{}
 // A tiny seamless noise map provides clouds at several scales. No per-frame uploads.
 const bytes=Uint8Array.from({length:128*128},()=>random()*256)
 const noise=new T.DataTexture(bytes,128,128,T.RedFormat)
 noise.wrapS=noise.wrapT=T.RepeatWrapping
 noise.magFilter=noise.minFilter=T.LinearFilter;noise.needsUpdate=true
 const uniforms={mist:{value:noise},seconds:{value:0},wet:{value:0},detail:{value:0}}
 glass.material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms,
 vertexShader:`varying vec3 pane;
 void main(){pane=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 pane;
 uniform sampler2D mist;
 uniform float seconds,wet,detail;
 void main(){
  vec3 ray=normalize(pane-cameraPosition);
  vec2 uv=(pane.xz+ray.xz*5.+seconds*vec2(.088,.026))*vec2(.0018,.0034);
  float cloud=.62*texture2D(mist,uv).r+.28*texture2D(mist,uv*2.31).r+.1*texture2D(mist,uv*5.6).r;
  cloud=smoothstep(.36,.82,cloud+.12*wet);
  float edge=pow(1.-abs(ray.y),3.);
  vec3 tint=mix(vec3(.014,.034,.069),vec3(.119,.176,.253),cloud)*(1.-wet*.42);
  vec2 reflection=abs(fract((pane.xz+ray.xz*3.-vec2(1.,0.))/12.)-.5);
  float gold=1.-smoothstep(.0,.026,reflection.x);
  tint+=edge*(vec3(.12,.17,.21)+vec3(.74,.42,.13)*gold);
  float beads=0.;
  if(wet>.001){
   vec2 q=pane.xz*(5.+detail*3.);
   float h=texture2D(mist,(floor(q)+.5)/128.).r;
   float age=fract(seconds*.71+h*17.);
   vec2 d=fract(q)-.25-.5*fract(h*vec2(71.,37.));
   float r=length(d);
   beads=(1.-smoothstep(.012,.06,abs(r-.31*age)))*(1.-age)*(1.-age);
   beads+=smoothstep(.62,.92,h)*(1.-smoothstep(.025,.103,length(d+vec2(.016,-.02))));
   beads*=wet*smoothstep(.06,.56,abs(ray.y));
  }
  gl_FragColor=vec4(tint+vec3(.64,.8,1.)*beads,clamp(.2+.51*cloud+.23*edge+.33*beads,0.,.94));
  #include <colorspace_fragment>
 }`})
 return (time,rain,quality)=>{
  uniforms.seconds.value=time;uniforms.wet.value=rain;uniforms.detail.value=quality
 }
}

// Generate a reusable bed of soft impacts on glass, with a few brighter resonant drops.
export function patter(button){
 let context,gain,clip,voice,last=0
 function unlock(){
  if(!context){
   const AudioAPI=window.AudioContext||window.webkitAudioContext
   if(!AudioAPI)return
   try{context=new AudioAPI()}catch{return}
  }
  if(context.state==='suspended')context.resume().catch(()=>{})
 }
 for(const event of ['pointerdown','keydown'])document.addEventListener(event,unlock,{capture:true,passive:true})
 function prepare(){
  const hz=22050,buffer=context.createBuffer(1,hz*9,hz),samples=buffer.getChannelData(0)
  let low=0
  for(let i=0;i<samples.length;i++){
   low=.81*low+.19*(Math.random()-.5)
   samples[i]=low*.26
  }
  for(let i=0;i<1900;i++){
   const at=Math.floor(Math.random()*samples.length),freq=(740+Math.random()*2300)*Math.PI*2/hz
   let amp=.026+.19*Math.random()**6
   for(let j=0;j<720;j++,amp*=.991){
    samples[(at+j)%samples.length]+=amp*(Math.random()-.5+.38*Math.sin(freq*j))
   }
  }
  gain=context.createGain();gain.gain.value=0;gain.connect(context.destination)
  clip=buffer
 }
 function silence(){
  if(voice){
   gain.gain.setTargetAtTime(0,context.currentTime,.05)
   voice.stop(context.currentTime+.32);voice=null
  }
  last=0
 }
 document.addEventListener('visibilitychange',silence)
 window.addEventListener('pagehide',silence)
 new MutationObserver(silence).observe(button,{attributes:true,attributeFilter:['aria-pressed']})
 new MutationObserver(silence).observe(document.body,{attributes:true,attributeFilter:['class']})
 for(const id of ['nd','retreat','plazaService']){
  const panel=document.getElementById(id)
  if(panel)new MutationObserver(silence).observe(panel,{attributes:true,attributeFilter:['open']})
 }
 return amount=>{
  if(!context||context.state!=='running')return
  if(amount&&(button.getAttribute('aria-pressed')!=='true'||document.hidden||document.body.classList.contains('pu-entry-active')||document.querySelector('dialog[open]')))amount=0
  if(amount===last)return
  if(!amount)return silence()
  if(!gain)prepare()
  if(!voice){
   voice=context.createBufferSource();voice.buffer=clip;voice.loop=true
   voice.connect(gain);voice.start()
  }
  last=amount;gain.gain.setTargetAtTime(amount*.32,context.currentTime,.16)
 }
}
