import * as T from 'three'
import {city,district} from './city'
async function read(path){const r=await fetch(path);if(!r.ok)throw Error(path+' unavailable');return r.arrayBuffer()}
async function picture(src){let i=new Image;i.src=src;await i.decode();return i}
function canvas(w,h){let c=document.createElement("canvas");c.width=w;c.height=h;return c}
function shade(on){
 let c=canvas(1024,256),g=c.getContext('2d'),grad=g.createLinearGradient(0,0,0,256)
 const cols=on?['#c07631','#ffd596','#fff5d7','#fffbe9','#ffedc1','#ffca79','#ad5921']:['#47382c','#645745','#69604f','#686359','#736655','#827460','#403936']
 cols.forEach((k,i)=>grad.addColorStop(i/6,k));g.fillStyle=grad;g.fillRect(0,0,1024,256)
 for(let x=0;x<1024;x++){g.fillStyle='rgba(65,24,7,'+(.03+.026*Math.cos(Math.PI*x/4)+Math.random()*.012)+')';g.fillRect(x,0,1,256)}
 g.fillStyle='#37231199';g.fillRect(0,0,1024,3);g.fillRect(0,253,1024,3);return c
}
function solid(k){let c=canvas(4,4),g=c.getContext('2d');g.fillStyle=k;g.fillRect(0,0,4,4);return c}
function convert(geo,x,y,z,rot=0){
 geo.rotateY(rot).translate(x,y,z)
 if(geo.index)geo=geo.toNonIndexed()
 let a=geo.attributes.position.array,b=geo.attributes.uv.array
 let p=new Float32Array(a.length/3*5)
 for(let i=0;i<a.length/3;i++)p.set([a[3*i],a[3*i+1],a[3*i+2],b[2*i],b[2*i+1]],i*5)
 return p
}
function vista(){
 let p=[]
 function edge(i,v){let u=i/128,t=(u-.5)*Math.PI;return [95*Math.sin(t),1.4+75*(v*2-1),-95*Math.cos(t),u,v]}
 for(let i=0;i<128;i++)p.push(...edge(i,0),...edge(i+1,0),...edge(i+1,1),...edge(i,0),...edge(i,1),...edge(i+1,1))
 return new Float32Array(p)
}
export async function setup(screen){
 const cam=new T.PerspectiveCamera(63,1,.045,180)
 cam.rotation.order='YXZ'
 const [room,lit,dark,photo]=await Promise.all([read('loft.bin'),picture('on.webp'),picture('off.webp'),picture('minato.webp')])
 // Bit field for base, glazing reflection, floor reflection and visibility mask.
 const items=[],ink=solid('#000000'),wood=solid('#00ff00'),panes=solid('#ff0000')
 const add=(p,on,off=on,slide=false,passes=15,mask=ink)=>items.push({p,on,off,slide,passes,mask})
 const exterior=(p,c)=>add(p,c,c,false,5)
 const black=solid('#11151b'),edge=solid('#51463b'),metal=solid('#b39870')
 const sky=city(photo);add(vista(),sky,sky,false,13,solid('#0000ff'));district(exterior,solid)
 // Exclude the reflecting plane and objects lying behind it in the mirror views.
 const a=new Float32Array(room),groups=new Map()
 for(let i=0;i<a.length;i+=15){
  let maxY=Math.max(a[i+1],a[i+6],a[i+11]),maxZ=Math.max(a[i+2],a[i+7],a[i+12])
  let passes=1|(maxZ> -2.94?2:0)|(maxY>.028?4:0)|(maxZ> -3.13||maxY<=0?8:0)
  let floor=maxY<=.001&&Math.min(a[i+1],a[i+6],a[i+11])>=-.045
  let key=passes+(floor?16:0)
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(...a.subarray(i,i+15))
 }
 for(let [key,arr] of groups)add(new Float32Array(arr),lit,dark,false,key&15,key&16?wood:ink)
 function panel(l,r,moving=false){
  add(convert(new T.PlaneGeometry(r-l,2.88),(r+l)/2,1.505,moving?-2.998:-3.04),ink,ink,moving,8,panes)
 }
 panel(-3.8,-2.067);panel(-2.012,.321);panel(.44,2.055,true);panel(2.108,3.81)

 add(convert(new T.CylinderGeometry(.225,.314,.49,96,1,true),-2.91,1.54,-1.69),shade(true),shade(false))
 add(convert(new T.SphereGeometry(.072,18,10),-2.91,1.57,-1.69),solid('#fff5de'),solid('#69675a'))
 const bar=(x,y,z,w,h,d,c,slide=false,rot=0)=>add(convert(new T.BoxGeometry(w,h,d),x,y,z,rot),c,c,slide)
 // A dark continuous pelmet conceals the curtain track.
 bar(0,2.959,-2.446,7.98,.216,.088,solid('#241d19'))
 bar(0,2.854,-2.393,7.97,.005,.006,solid('#72553d'))
 bar(.41,1.53,-2.974,.057,2.94,.052,black,true)
 bar(.438,1.53,-2.947,.005,2.94,.006,edge,true)
 for(let y of [.89,1.31])bar(.412,y,-2.9,.027,.036,.116,edge,true)
 bar(.412,1.1,-2.846,.027,.45,.031,metal,true)
 for(let [r,y,k] of [[.207,.951,black],[.066,.955,solid('#923623')],[.005,.96,metal]])add(convert(new T.CylinderGeometry(r,r,.006,64),3.41,y,.41),k)
 bar(3.509,.982,.605,.256,.012,.013,metal,false,.46)
 bar(3.408,.971,.652,.054,.028,.024,edge,false,.46)
 let gl=!location.search.includes('software')&&screen.getContext('webgl2',{alpha:false,antialias:true})
 const draw=gl?hardware(screen,gl,cam,items):await software(screen,cam,items)
 const mirror=canvas(1,1),polish=canvas(1,1),mask=canvas(1,1),snapshot=canvas(1,1)
 function paint(w,h,light,door,moving){
  // The CPU path skips extra scene draws while moving. The settled view
  // always gets camera-correct mirrors, wet glass and a full floor pass.
  if(moving&&!gl){draw(w,h,light,door,1,null,w,h);return}
  const scale=Math.min(.62,Math.sqrt((moving?48000:237000)/(w*h)))
  let sw=Math.max(1,Math.round(w*scale)),sh=Math.max(1,Math.round(h*scale))
  const original=cam.matrixWorld.clone()
  const reflect=(axis,origin)=>{
   const m=new T.Matrix4();m.elements[axis*5]=-1;m.elements[axis+12]=2*origin
   cam.matrixWorld.multiplyMatrices(m,original)
   cam.matrixWorldInverse.copy(cam.matrixWorld).invert()
  }
  cam.matrixWorldAutoUpdate=false
  if(cam.position.z> -3.03){
   reflect(2,-3.04);draw(sw,sh,light,door,2,mirror,w,h)
  }
  reflect(1,0);draw(sw,sh,light,door,4,polish,w,h)
  cam.matrixWorld.copy(original);cam.matrixWorldInverse.copy(original).invert()
  cam.matrixWorldAutoUpdate=true
  draw(sw,sh,light,door,8,mask,w,h)
  draw(w,h,light,door,1,null,w,h)
  if(moving)return
  if(snapshot.width!==w||snapshot.height!==h){snapshot.width=w;snapshot.height=h}
  snapshot.getContext('2d').drawImage(screen,0,0)
 }
 return {cam,paint,fast:!!gl,mirror,polish,mask,snapshot}
}
function hardware(screen,gl,cam,items){
 const scene=new T.Scene(),renderer=new T.WebGLRenderer({canvas:screen,context:gl,antialias:true})
 renderer.setClearColor(0x09111c)
 let maps=new Map()
 function texture(c){
  if(!maps.has(c)){
   let t=new T.Texture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());t.needsUpdate=true;maps.set(c,t)
  }
  return maps.get(c)
 }
 for(let o of items){
  const geo=new T.BufferGeometry(),v=new T.InterleavedBuffer(o.p,5)
  geo.setAttribute('position',new T.InterleavedBufferAttribute(v,3,0));geo.setAttribute('uv',new T.InterleavedBufferAttribute(v,2,3))
  o.mesh=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,map:texture(o.on)}));scene.add(o.mesh)
 }
 return (w,h,light,door,pass,target,W,H)=>{
  if(screen.width!==W||screen.height!==H)renderer.setSize(W,H,false)
  renderer.setViewport(0,0,w,h);renderer.setScissor(0,0,w,h);renderer.setScissorTest(true)
  renderer.setClearColor(pass===8?0x000000:0x09111c)
  for(let o of items){
   o.mesh.visible=!!(pass&o.passes)
   if(!o.mesh.visible)continue
   o.mesh.material.map=texture(pass===8?o.mask:light?o.on:o.off)
   if(o.slide)o.mesh.position.x=door*1.62
  }
  renderer.render(scene,cam)
  if(target){
   if(target.width!==w||target.height!==h){target.width=w;target.height=h}
   target.getContext('2d',{willReadFrequently:pass===8}).drawImage(screen,0,H-h,w,h,0,0,w,h)
  }
 }
}
async function software(screen,cam,items){
 const g=screen.getContext('2d',{alpha:false})
 let cpu
 try{
  cpu=(await WebAssembly.instantiate(await read('view.wasm'),{env:{abort(){throw Error('Renderer failed')}}})).instance.exports
 }catch{
  const path='./cpu.js'
  cpu=await import(path)
 }
 const {memory,draw}=cpu
 memory.grow(2160)
 const bytes=new Uint8Array(memory.buffer),M=65536,fb=M+512,matrix=new Float32Array(memory.buffer,M,12),mat=new T.Matrix4()
 let cursor=fb+8*1650000,cache=new Map()
 function load(c){
  if(cache.has(c))return cache.get(c)
  const temp=canvas(c.width,c.height),ctx=temp.getContext('2d')
  ctx.drawImage(c,0,0)
  bytes.set(ctx.getImageData(0,0,c.width,c.height).data,cursor)
  const tex=[cursor,c.width,c.height];cursor+=c.width*c.height*4;cache.set(c,tex);temp.width=1
  return tex
 }
 for(let o of items){
  o.addr=cursor;o.v=new Float32Array(memory.buffer,cursor,o.p.length);o.v.set(o.p);cursor+=o.p.byteLength
  o.a=load(o.on);o.b=load(o.off);o.ink=load(o.mask)
 }
 return (w,h,light,door,pass,target)=>{
  const output=target||screen
  if(output.width!==w||output.height!==h){output.width=w;output.height=h}
  let m=mat.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).elements
  matrix.set([m[0],m[1],m[3],m[4],m[5],m[7],m[8],m[9],m[11],m[12],m[13],m[15]])
  new Uint32Array(memory.buffer,fb,w*h).fill(pass===8?0xff000000:0xff201409);new Uint32Array(memory.buffer,fb+w*h*4,w*h).fill(0)
  for(let o of items){
   if(!(o.passes&pass))continue
   if(o.slide)for(let i=0;i<o.v.length;i+=5)o.v[i]=o.p[i]+door*1.62
   draw(M,o.addr,o.p.length/5,fb,w,h,...(pass===8?o.ink:light?o.a:o.b))
  }
  output.getContext('2d',{willReadFrequently:pass===8}).putImageData(new ImageData(new Uint8ClampedArray(memory.buffer,fb,w*h*4),w,h),0,0)
 }
}
