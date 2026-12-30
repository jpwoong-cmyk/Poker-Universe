import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {city} from '../../after-rain/src/city.js'

const tau=Math.PI*2, reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const shader=`
uniform sampler2D photo;
uniform float t;
varying vec3 ray;
float hash(vec2 p){return fract(sin(dot(p,vec2(13.31,71.97)))*3819.27);}
vec3 skyline(float u,float v){
 float x=fract(u);
 vec3 c=texture2D(photo,vec2(x,1.-clamp(v,0.,1.))).rgb;
 c=mix(vec3(.003,.012,.043),c,smoothstep(-.26,.22,v));
 if(v<.22) c+=pow(hash(floor(vec2(u,v)*1700.)),220.)*vec3(.36,.44,.56)*(1.-smoothstep(.08,.22,v));
 return c;
}
void main(){
 vec3 d=normalize(ray);
 float angle=atan(d.x,-d.z);
 float u=.395+angle*.286+cameraPosition.x*.00072;
 float h=d.y/length(d.xz);
 float horizon=-cameraPosition.y/535.;
 float v=.646-(h-horizon)*.85;
 vec3 c;
 if(h>=horizon)c=skyline(u,v);
 else{
  vec2 p=cameraPosition.xz-d.xz*cameraPosition.y/d.y;
  float wave=sin(p.y*4.+t+sin(p.x*.5))+sin(p.x*.76+p.y*7.-t*.9);
  float n=.5+.25*wave;
  float ripple=wave*.33+n-.5;
  float z=abs(h-horizon);
  c=skyline(u+ripple*.003,.63-abs(fract(ripple*.16+z*.074)-.5)*.33);
  c=vec3(.003,.014,.026)+c*vec3(.58,.67,.82)*(.23+n)*exp(-z*1.4);
  c+=vec3(.97,.38,.078)*exp(-abs(angle+ripple*.09)*23.)*pow(n,5.)*.72;
  c+=vec3(.15,.42,.6)*pow(n,14.)*.08;
 }
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`

export function waterfront(canvas){
 const gl=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'})
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(50,1,.045,1600)
 const group=parent=>{const g=new T.Group();parent.add(g);return g}
 const lit=color=>new T.MeshBasicMaterial({color})
 const metal=(color,shine=.38)=>new T.MeshStandardMaterial({color,metalness:shine,roughness:.32})
 const gold=lit(0xffdf91),white=lit(0xfff6cf),blue=lit(0x72f9fc),ink=metal(0x142836),brass=metal(0xbc8744),teal=metal(0x136061,.1),deck=metal(0x261917,.05)
 const main=group(scene),wheel=group(main),cabin=group(scene),guests=group(cabin)
 const vertexShader='varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+ray,1.);}'
 const uniforms={t:{value:0},photo:{value:null}}
 const sky=new T.Mesh(new T.SphereGeometry(840,48,24),new T.ShaderMaterial({vertexShader,fragmentShader:shader,uniforms,side:T.BackSide,depthWrite:false}))
 sky.frustumCulled=false;sky.renderOrder=-10;scene.add(sky)
 const photo=new Image()
 photo.onload=()=>{const tex=new T.CanvasTexture(city(photo));tex.colorSpace=T.SRGBColorSpace;uniforms.photo.value=tex}
 photo.src='../after-rain/minato.webp'
 scene.add(new T.HemisphereLight(0xcce2ff,0xe9ac82,1.55))
 const light=new T.DirectionalLight(0xffdeb1,2.6);light.position.set(2,5,3);scene.add(light)
 const fill=new T.PointLight(0xffcf8a,6,5);fill.position.set(-.8,1.06,.5);cabin.add(fill)
 function model(parent,geometry,material,x,y,z){
  const obj=new T.Mesh(geometry,material);obj.position.set(x,y,z);parent.add(obj);return obj
 }
 const box=(g,m,x,y,z,w,h,d,r=0)=>model(g,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),m,x,y,z)
 const ring=(g,m,r,thick,z)=>model(g,new T.TorusGeometry(r,thick,8,144),m,0,0,z)
 function beam(g,m,start,end,r){
  const a=new T.Vector3(...start),b=new T.Vector3(...end),o=model(g,new T.CylinderGeometry(r,r,a.distanceTo(b),8),m,...a.clone().lerp(b,.5).toArray())
  o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.sub(a).normalize())
 }
 // Batch the static details by material so the phone only draws a handful of meshes.
 function batch(parent){
  const buckets=new Map()
  for(const o of [...parent.children])if(o.isMesh && !o.material.transparent){
   o.updateMatrix();const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry
   if(!buckets.has(o.material))buckets.set(o.material,[])
   buckets.get(o.material).push(g.applyMatrix4(o.matrix));parent.remove(o)
  }
  for(const [m,gs] of buckets)model(parent,mergeGeometries(gs),m,0,0,0)
 }
 const glow=document.createElement('canvas');glow.width=glow.height=128
 const ctx=glow.getContext('2d'),grad=ctx.createRadialGradient(64,64,0,64,64,64)
 for(const [r,c] of [[0,'#fff'],[.08,'#ffffffcf'],[.21,'#ffffff56'],[.46,'#ffffff1c'],[1,'#ffffff00']])grad.addColorStop(r,c)
 ctx.fillStyle=grad;ctx.fillRect(0,0,128,128)
 const glowMap=new T.CanvasTexture(glow)
 function halo(g,color,x,y,z,w,h=w,opacity=.75){
  const o=new T.Sprite(new T.SpriteMaterial({color,map:glowMap,opacity,blending:T.AdditiveBlending,transparent:true,depthWrite:false}))
  o.position.set(x,y,z);o.scale.set(w,h,1);g.add(o)
 }
 wheel.position.y=46
 const point=(i,r,z)=>[Math.sin(i*tau/64)*r,-Math.cos(i*tau/64)*r,z]
 const cars=[]
 for(const side of [-1,1]){
  for(const dir of [-1,1]){
   beam(main,ink,[dir*19,0,side*8],[0,46,side*2],1.14)
   beam(main,gold,[dir*19,0,side*9.12],[0,46,side*3.12],.104)
  }
  ring(wheel,brass,37,.51,side*1.5)
  ring(wheel,white,37,.19,side*2)
  ring(wheel,blue,34.5,.15,side*1.5)
  for(let i=0;i<64;i++){
   beam(wheel,gold,point(i,37,side*1.5),point(i+.5,34.5,side*1.5),.067)
   beam(wheel,brass,point(i+.5,34.5,side*1.5),point(i+1,37,side*1.5),.09)
   if(i%2===0)beam(wheel,i%8===0?white:brass,point(i,2,side*.65),point(i+side*4,34.5,side*1.5),i%8===0?.145:.073)
   box(wheel,white,...point(i,38,side*1.5),.32,.32,.32)
  }
 }
 for(let i=0;i<8;i++){
  const car=group(main);cars.push(car)
  box(car,ink,0,-2.85,0,5,4.7,4.3,.8)
  box(car,teal,0,-2.42,0,5.04,2.35,4.4,.45)
  for(const j of [-1,1]){
   box(car,gold,0,-2.55+j*1.75,0,5.15,.2,4.54,.1)
   box(car,brass,j*1.23,-2.42,0,.14,2.4,4.52)
   halo(car,0xffa23e,0,-1,j*2.33,11,3)
  }
  beam(car,brass,[0,0,-1.6],[0,0,1.6],.18)
  box(car,brass,0,-.49,0,.24,.95,.26)
  batch(car)
 }
 for(let i=0;i<32;i++)halo(wheel,i%4?0xffbc56:0x10ffff,...point(2*i,37,2),i%4?4:12)
 for(const z of [-3,3]){
  ring(wheel,gold,4.5,.38,z)
  ring(wheel,blue,3.6,.16,z)
  box(wheel,white,0,0,z,2.8,2.8,.24).rotation.z=Math.PI/4
  halo(wheel,0xffb357,0,0,z*1.1,24)
 }
 box(main,ink,0,.2,0,113,2.8,24)
 box(main,gold,0,1.5,12,113,.16,.2)
 for(let i=-12;i<=12;i++){
  box(main,brass,i*4.6,2.4,11,.16,2.3,.16)
  halo(main,0xffb044,i*4.6,3.5,11,5)
 }
 // Distant breakwater, navigation lights and pools of sodium light.
 for(let i=-48;i<=48;i++){
  const x=i*8,z=-176+Math.sin(i*.2)*11
  box(scene,ink,x,.24,z,8.1,2,8)
  box(scene,i%4?gold:blue,x,1.31,z+4,6.3,.15,.2)
  if(i%4===0){
   box(scene,ink,x,3,z,.24,5,.24)
   halo(scene,0xffba64,x,5.5,z,9)
   halo(scene,0xff942e,x,-2,z+6,4,10,.35)
  }
 }
 scene.remove(sky);batch(scene);scene.add(sky);batch(wheel);batch(main)
 // Interior is in metres relative to seated eye level, with bevelled brass and velvet.
 const glass=new T.MeshBasicMaterial({color:0x8edbff,transparent:true,opacity:.045,depthWrite:false})
 for(const side of [-1,1]){
  const face=group(cabin);face.rotation.y=side===1?0:Math.PI
  for(const end of [-1,1]){
   box(face,deck,0,end*1.16,0,3.86,.22,3.84,.09)
   box(face,brass,0,end*.96,-1.86,3.76,.1,.1,.025)
   box(face,ink,end*1.8,0,-1.8,.15,2.24,.14,.035)
   box(face,brass,end*1.74,0,-1.739,.023,2.18,.03)
   box(face,ink,end*1.44,0,-1.84,.055,2.1,.064)
   box(face,gold,end*1.41,0,-1.802,.01,2.12,.02)
   box(face,ink,end*1.84,0,-.3,.06,2.2,.06)
   box(face,glass,end*1.85,0,-.9,.009,2.22,1.8)
  }
  box(face,glass,0,0,-1.84,3.56,2.16,.01)
  box(face,gold,0,.91,-1.77,3.48,.021,.03)
  halo(face,0xffad50,0,.905,-1.73,4,.32,.46)
  box(face,brass,0,-.33,-1.72,3.54,.048,.048,.02)
  box(face,deck,0,-.94,-1.46,3.58,.35,.72,.06)
  box(face,teal,0,-.57,-1.674,3.55,.43,.18,.08)
  box(face,brass,0,-.37,-1.66,3.4,.021,.16)
  for(let i=-2;i<=2;i++){
   box(face,teal,i*.7,-.712,-1.355,.696,.155,.609,.054)
   box(face,brass,i*.7,-.72,-1.05,.684,.009,.012)
  }
  for(let i=-4;i<=4;i++){
   box(face,brass,i*.4,1.044,-.92,.012,.012,1.84)
   box(face,brass,i*.4,-1.044,-.92,.007,.01,1.84)
  }
  box(face,gold,0,1.035,-1.32,3.62,.017,.022)
  box(face,gold,0,-.808,-1.085,3.42,.014,.018)
  halo(face,0xffb446,0,-.82,-1.063,3.46,.34,.45)
  batch(face)
 }
 const sparks=new Float32Array(3*320),geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.BufferAttribute(sparks,3))
 const fire=new T.Points(geometry,new T.PointsMaterial({map:glowMap,size:3,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 fire.frustumCulled=false;scene.add(fire)
 function burst(t){
  const n=Math.floor(t/7),a=t-n*7
  fire.visible=a<3.6&&!reduced
  if(!fire.visible)return
  fire.position.set(66*Math.sin(n*37+1),64+19*Math.cos(n*7),-125)
  fire.material.color.set([0xffbf61,0x7ef0ff,0xff779b,0xffeec8][n%4])
  fire.material.opacity=Math.min(1,(3.6-a)*.6)
  for(let j=0;j<320;j++){
   const i=j>>2,r=(1-Math.exp(-Math.max(0,a-.055*(j%4))*1.52))*(18+Math.sin(i*7)*6)
   sparks[j*3]=r*Math.cos(i*2.4);sparks[j*3+1]=r*Math.sin(i*2.4)-a*a*2;sparks[j*3+2]=Math.sin(i*3)*7
  }
  geometry.attributes.position.needsUpdate=true
 }
 let end=0,drag=null,yaw=0,pitch=0,last='',next=0
 canvas.onpointerdown=e=>{if(end){canvas.setPointerCapture(e.pointerId);drag=e}}
 canvas.onpointermove=e=>{
  if(!drag)return
  yaw+=(e.clientX-drag.clientX)*.004;pitch=T.MathUtils.clamp(pitch+(e.clientY-drag.clientY)*.003,-.78,.72);drag=e
 }
 canvas.onlostpointercapture=()=>drag=null
 window.addEventListener('keydown',e=>{
  if(!end||document.querySelector('dialog[open]'))return
  if(e.key==='ArrowLeft')yaw+=.08
  if(e.key==='ArrowRight')yaw-=.08
  if(e.key==='Home')yaw=pitch=0
 })
 function size(){
  gl.setPixelRatio(Math.min(devicePixelRatio,1.6,Math.sqrt(2200000/(innerWidth*innerHeight))))
  gl.setSize(innerWidth,innerHeight,false)
  camera.aspect=innerWidth/innerHeight
 }
 size();addEventListener('resize',size)
 function render(now){
  if(now<next)return
  next=now+1000/(reduced?18:40)
  const t=now*.001,wide=camera.aspect>1
  const a=end?tau*(1-(end-Date.now())/300000):reduced?.3:t*.055+.15
  uniforms.t.value=t
  wheel.rotation.z=a;cars.forEach((o,i)=>o.position.set(...point(i*8+a/tau*64,37,0)).add(wheel.position))
  cabin.visible=!!end;cars[0].visible=!end
  main.rotation.y=end?0:-.35;main.position.z=end?10:0
  if(!end){
   camera.fov=wide?50:56
   camera.position.set(wide?camera.aspect*24:0,wide?20:9,wide?Math.max(121,157/camera.aspect):Math.max(203,102/camera.aspect))
   camera.rotation.set(wide?.21:-.082,0,0)
  }else{
   camera.fov=wide?66:Math.min(102,Math.max(76,2*Math.atan(.51/camera.aspect)*180/Math.PI))
   cabin.position.set(cars[0].position.x,cars[0].position.y-4.28,0)
   cabin.rotation.z=reduced?0:.007*Math.sin(t*1.08)
   camera.position.copy(cabin.position);camera.position.z+=wide?.85:1.02
   camera.rotation.set(pitch+(wide?.028:.065)-cabin.position.y*.0011,yaw,cabin.rotation.z,'YXZ')
  }
  burst(end?Math.max(0,300000-end+Date.now())/1000+7:t+7)
  camera.updateProjectionMatrix();gl.render(scene,camera)
 }
 gl.setAnimationLoop(render)
 function clear(){
  for(const o of [...guests.children]){o.material.map.dispose();o.material.dispose();o.geometry.dispose();guests.remove(o)}
 }
 async function riders(others){
  const key=JSON.stringify(others)
  if(last===key)return
  last=key;clear()
  const identity=parent.PUPlazaIdentity
  if(!identity)return
  await identity.ready
  if(last!==key)return
  others.forEach((person,i)=>{
   const tile=document.createElement('canvas');tile.width=tile.height=200
   const x=(i-(others.length-1)/2)*.65
   identity.seated(tile,person.appearance,x<0?'se':x>0?'sw':'s')
   const tex=new T.CanvasTexture(tile);tex.colorSpace=T.SRGBColorSpace;tex.magFilter=T.NearestFilter
   model(guests,new T.PlaneGeometry(1.02,1.02),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}),x,-.412,-.984)
  })
 }
 return {setEnd(value){if(!end||!value)yaw=pitch=0;end=value},riders}
}
