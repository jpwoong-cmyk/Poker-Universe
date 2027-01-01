import {readAsset} from './assets.js'
import * as T from 'three'
export async function renderer(canvas,scene,cam,flip,floor,vein){
 const lib=(await WebAssembly.instantiate(await readAsset('soft.wasm',3090),{env:{abort(){throw Error('Software renderer')}}})).instance.exports
 const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
 const {memory}=lib,geoCache=new WeakMap(),textures=new WeakMap()
 // Reuse the packed vertices when a player switches clothes.
 const available=new Map()
 let offset=65536
 function alloc(bytes){let p=offset;offset+=bytes;if(memory.buffer.byteLength<offset)memory.grow(Math.ceil((offset-memory.buffer.byteLength)/65536)+16);return p}
 function save(data){let p=alloc(data.byteLength);new Uint8Array(memory.buffer,p,data.byteLength).set(new Uint8Array(data.buffer,data.byteOffset,data.byteLength));return p}
 const matrix=alloc(64),pixels=alloc(1280*1000*4),depth=alloc(1280*1000*4),mirror=alloc(440*440*4)
 function matrixAt(m){new Float32Array(memory.buffer,matrix,16).set(m.elements)}
 function map(tex){
 let prev=textures.get(tex)
 if(prev&&prev.version===tex.version)return prev
 let img=tex.image;if(!img?.width)return [0,0,0]
 let c=document.createElement('canvas'),w=c.width=Math.min(img.width,tex.colorSpace&&img.width>1800?2048:768),h=c.height=Math.ceil(img.height*w/img.width)
 let g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0,w,h)
 let data=g.getImageData(0,0,w,h).data,entry=prev||[save(data),w,h]
 if(prev)new Uint8Array(memory.buffer,prev[0],data.length).set(data)
 entry.version=tex.version;textures.set(tex,entry);return entry
 }
 const texel=vein.image.data,ground=floor.material.uniforms.base.value.image.getContext('2d',{willReadFrequently:true}).getImageData(0,0,2048,1536).data
 for(let j=0;j<1536;j++)for(let i=0;i<2048;i++){
 let k=(j*2048+i)*4,id=4*((i&255)+256*(j&255)),t=texel[id]*.05+texel[id+2]*.018-7
 for(let c=0;c<3;c++)ground[k+c]+=t
 }
 let groundPtr=save(ground),frame=0
 const spriteGeo=new T.PlaneGeometry(),matrixWorld=new T.Matrix4(),m=new T.Matrix4(),col=new T.Color(),normal=new T.Vector3(),norms=new T.Matrix3()
 function pack(o){
 const g=o.isSprite?spriteGeo:o.geometry,mat=o.material
 let key=mat.vertexColors?g:o;let cached=geoCache.get(key)
 if(cached&&!o.userData.live)return cached
 let {position,uv,color,normal:n}=g.attributes,idx=g.index?.array,N=idx?.length||position.count,buffer=new Float32Array(N*8)
 norms.getNormalMatrix(o.matrixWorld)
 for(let k=0;k<N;k++){
 let i=idx?idx[k]:k,a=k*8
 buffer[a]=position.getX(i);buffer[a+1]=position.getY(i);buffer[a+2]=position.getZ(i)
 buffer[a+3]=uv?.getX(i)||0;buffer[a+4]=uv?.getY(i)||0
 if(color)col.fromBufferAttribute(color,i);else col.copy(mat.color)
 col.convertLinearToSRGB()
 let l=1
 if(mat.isMeshPhongMaterial||mat.isMeshStandardMaterial){
 normal.fromBufferAttribute(n,i).applyNormalMatrix(norms)
 const {x,y,z}=normal
 l=(color?.82:.46)+.19*y+.49*Math.max(0,-.45*x+.78*y+.41*z)+.34*Math.max(0,.24*x+.48*y-.84*z)
 }
 let spec=0
 if(mat.isMeshPhongMaterial||mat.isMeshStandardMaterial){
 const u=position.getX(i),v=position.getY(i),w=position.getZ(i)
 if(!color&&o.parent===scene.children[0]){
 let k=Math.min(1,Math.abs(v-3.2)*.29)
 l*=.99-.18*k
 spec=8*Math.pow(Math.max(0,Math.cos(u*1.53+w*.48+v*.76)),12)
 }
 if(color&&col.r>.14&&col.r<.8&&v>.1){spec=24*Math.pow(Math.max(0,normal.y*.8-normal.x*.6),8)}
 }
 buffer[a+5]=col.r*255*l+spec;buffer[a+6]=col.g*255*l+spec*.76;buffer[a+7]=col.b*255*l+spec*.43
 }
 if(cached){new Float32Array(memory.buffer,cached[0],buffer.length).set(buffer);return cached}
 const p=available.get(buffer.byteLength)?.pop()??alloc(buffer.byteLength)
 new Float32Array(memory.buffer,p,buffer.length).set(buffer)
 let entry=[p,p+buffer.byteLength]
 geoCache.set(key,entry);return entry
 }
 function draw(o,c){
 if(o===floor)return
 let mat=o.material
 if(o.isSprite){
 let s=o.getWorldScale(new T.Vector3()),p=o.getWorldPosition(new T.Vector3())
 matrixWorld.compose(p,c.quaternion,s)
 }else matrixWorld.copy(o.matrixWorld)
 let uv=mat.map?map(mat.map):[0,0,0];if(mat.map&&!uv[0])return
 matrixAt(m.multiplyMatrices(c.matrixWorldInverse,matrixWorld))
 lib.draw(matrix,...pack(o),...uv,mat.blending===T.AdditiveBlending?2:mat.transparent?1:0,mat.opacity)
 }
 // Only cache opaque, untextured, baked architecture. A moving camera,
 // hiding the roof or changing projection invalidates both colour and depth.
 let background,backgroundKey='',lastView=''
 let frustum=new T.Frustum(),image,old=''
 function render(){
 let scale=Math.min(1.25,Math.sqrt(590000/(canvas.clientWidth*canvas.clientHeight))),w=Math.floor(canvas.clientWidth*scale),h=Math.floor(canvas.clientHeight*scale),mw=w>>2,mh=h>>2
 if(!image||image.width!==w||image.height!==h){canvas.width=w;canvas.height=h;image=ctx.createImageData(w,h);frame=0}
 cam.updateMatrixWorld();scene.updateMatrixWorld()
 let solid=[],blend=[],shell=[]
 frustum.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
 scene.traverseVisible(o=>{if(o.isSprite||o.isMesh&&frustum.intersectsObject(o))(o.material.transparent?blend:o.userData.fixedShell?shell:solid).push(o)})
 let key=[w,h,...cam.matrixWorld.elements,...cam.projectionMatrix.elements,...shell.map(o=>o.id)].join()
 if(key!==old||frame++%6===0){
 flip.copy(cam);flip.position.y*=-1;flip.rotation.x*=-1;flip.updateMatrixWorld()
 lib.start(mw,mh,depth,mirror,mh*cam.projectionMatrix.elements[5]/2)
 shell.forEach(o=>draw(o,flip));solid.forEach(o=>draw(o,flip));old=key
 }
 lib.start(w,h,depth,pixels,h*cam.projectionMatrix.elements[5]/2)
 const bytes=w*h*4
 if(key===backgroundKey){
  const buffer=new Uint8Array(memory.buffer)
  buffer.set(background.subarray(0,bytes),pixels);buffer.set(background.subarray(bytes),depth)
 }else{
  shell.forEach(o=>draw(o,cam))
  if(key===lastView){
   if(background?.length!==bytes*2)background=new Uint8Array(bytes*2)
   background.set(new Uint8Array(memory.buffer,pixels,bytes))
   background.set(new Uint8Array(memory.buffer,depth,bytes),bytes)
   backgroundKey=key
  }
 }
 lastView=key
 solid.forEach(o=>draw(o,cam));matrixAt(cam.matrixWorld);lib.stone(matrix,groundPtr,mirror,mw,mh)
 blend.forEach(o=>draw(o,cam))
 image.data.set(new Uint8Array(memory.buffer,pixels,w*h*4));ctx.putImageData(image,0,0)
 }

 render.drop=root=>root.traverse(o=>{
  if(!o.isMesh||o.userData.petShared)return
  const key=o.material.vertexColors?o.geometry:o,span=geoCache.get(key)
  if(!span)return
  const size=span[1]-span[0]
  if(!available.has(size))available.set(size,[])
  available.get(size).push(span[0]);geoCache.delete(key)
 })
 return render
}
