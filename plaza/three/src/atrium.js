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
 if(!gpu){
  // The software renderer uses one static sky texture instead of the GPU pass.
  const night=tex(1024,1024,g=>{
   g.fillStyle='#060e26';g.fillRect(0,0,1024,1024)
   function glow(x,y,r,colour){
    const grad=g.createRadialGradient(x,y,0,x,y,r)
    grad.addColorStop(0,colour);grad.addColorStop(1,'rgba(34,69,119,0)')
    g.fillStyle=grad;g.fillRect(x-r,y-r,2*r,2*r)
   }
   g.globalCompositeOperation='lighter'
   for(let i=0;i<580;i++){
    const x=random()*1024,y=528+.63*(x-512)+(random()+random()-1)*130
    glow(x,y,12+random()*55,'#4266a613')
   }
   for(let i=0;i<4800;i++){
    const x=random()*1024,y=random()*1024,s=.36+random()**7*1.2
    if(s>1.28)glow(x,y,5,'#91cfff91')
    g.fillStyle=random()<.12?'#ffe4bb':'#c1deff';g.fillRect(x,y,s,s)
   }
   glow(606,652,145,'#507eb1');glow(606,652,28,'#b4d9ff')
   g.beginPath();g.arc(606,652,6,0,Math.PI*2);g.fillStyle='#f2faff';g.fill()
  })
  const sky=new T.Mesh(new T.PlaneGeometry(338,338),new T.MeshBasicMaterial({map:night,fog:false}))
  sky.rotation.x=Math.PI/2;sky.position.set(32,77,24);sky.renderOrder=2;ceiling.add(sky)
 }
 const mat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.22,color:'#527491',fog:false})
 const glass=new T.Mesh(mergeGeometries(panes),mat)
 ceiling.add(glass);panes.forEach(p=>p.dispose())
 if(!gpu)return ()=>{}
 // A tiny seamless noise map provides clouds at several scales. No per-frame uploads.
 const bytes=Uint8Array.from({length:128*128*4},()=>random()*256)
 const noise=new T.DataTexture(bytes,128,128,T.RGBAFormat)
 noise.wrapS=noise.wrapT=T.RepeatWrapping
 noise.magFilter=noise.minFilter=T.LinearFilter;noise.needsUpdate=true
 const uniforms={mist:{value:noise},seconds:{value:0},wet:{value:0},detail:{value:0}}
 glass.material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms,
 vertexShader:`varying vec3 pane;
 void main(){pane=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 pane;
 uniform sampler2D mist;
 uniform float seconds,wet,detail;
 // Each star has a sub-cell position, luminosity and colour temperature.
 // Screen-space widths keep the smallest cores sharp at mobile resolution.
 vec3 starField(vec2 p,float density){
  vec4 hash=texture2D(mist,(floor(p)+.5)/128.);
  vec2 d=fract(p)-.12-.76*hash.xy;
  float px=clamp(length(fwidth(p))*.51,.012,.19);
  float bright=pow(hash.z,9.);
  float width=px*(.64+.85*bright);
  float r2=dot(d,d)/(width*width);
  float core=exp2(-1.8*r2)+bright*.095*exp2(-.095*r2);
  vec3 color=mix(vec3(.48,.72,1.),vec3(1.,.84,.65),hash.y);
  float visible=smoothstep(1.-density,1.-density+.045,hash.w);
  return color*visible*core*(.17+2.2*bright)*(.91+.09*sin(seconds*1.8+hash.x*97.));
 }
 float field(vec2 p){
  mat2 turn=mat2(1.68,1.25,-1.25,1.68);
  float n=.52*texture2D(mist,p).r;
  p=turn*p;n+=.27*texture2D(mist,p).r;
  p=turn*p;n+=.14*texture2D(mist,p).r;
  return n+.07*texture2D(mist,turn*p).r;
 }
 void main(){
  vec3 ray=normalize(pane-cameraPosition);
  vec2 dome=ray.xz/(1.+abs(ray.y));
  vec2 gal=mat2(.81,.586,-.586,.81)*dome;
  float dust=field(gal*vec2(.35,1.1));
  float lane=gal.y+.08+.067*(dust-.5);
  float band=exp2(-95.*lane*lane);
  float rift=exp2(-1800.*lane*lane);
  vec3 tint=mix(vec3(.002,.005,.022),vec3(.024,.063,.122),pow(1.-abs(ray.y),1.6));
  tint+=vec3(.056,.081,.14)*band*dust*dust*(1.-.72*rift);
  vec3 stars=starField(dome*63.,.215+.23*band);
  if(detail>.5)stars+=starField(gal*164.+13.,.11+.44*band)*(.14+.4*dust);
  vec2 drift=seconds*vec2(.00033,.00008);
  vec2 uv=dome*vec2(.078,.21)+drift;
  float cloud=field(uv+vec2(.019*dust,.012*dust));
  cloud=smoothstep(.43,.88,cloud+.17*wet);
  float moon=length(ray-normalize(vec3(.33,.81,-.49)));
  float light=exp2(-moon*7.);
  tint+=stars+vec3(.17,.25,.38)*(light+.84*exp2(-moon*32.));
  tint+=vec3(.92,.99,1.)*(1.-smoothstep(.018,.021,moon));
  vec3 vapour=mix(vec3(.033,.066,.123),vec3(.27,.39,.54),light);
  tint=mix(tint,vapour,cloud*.84)*(1.-wet*.26);
  float edge=pow(1.-abs(ray.y),3.);
  vec2 reflection=abs(fract((pane.xz+ray.xz*3.-vec2(1.,0.))/12.)-.5);
  tint+=edge*(vec3(.016,.029,.041)+vec3(.34,.18,.065)*(1.-smoothstep(.0,.026,reflection.x)));
  if(wet>.001){
   vec2 q=pane.xz*(4.+detail*1.8);
   vec4 seed=texture2D(mist,(floor(q)+.5)/128.);
   float age=fract(seconds*.86+seed.b*13.);
   vec2 d=fract(q)-.2-.6*seed.rg;
   float r=length(d);
   float ring=(1.-smoothstep(.003,.028,abs(r-.21*age)))*pow(1.-age,3.);
   float drop=(1.-smoothstep(.016,.053,r))*smoothstep(.53,.85,seed.a);
   float glint=drop*smoothstep(-.012,.026,d.x+d.y);
   tint+=vec3(.21,.34,.46)*(ring+glint)*wet*smoothstep(.1,.5,abs(ray.y));
  }
  gl_FragColor=vec4(tint,smoothstep(.07,.32,abs(ray.y)));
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
