import {portraitCache} from './portraits.js'
import {companions,social,posePet} from './companions.js'
import {printer} from './printer.js'
import {skyline} from './skyline.js'
import {atrium,shower,patter} from './atrium.js'
import {readAsset} from './assets.js'
import {renderer} from "./software.js";let software
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {materials} from './materials.js'
window.mountPlaza = function mount(api){
const {objects,tiles,CATALOG}=api
const {surface,creatorSignArt,drawCompanySign,drawFloorBase,drawFloorGlow,updateBanner,billboardArt,markImage,floorMark}=materials(api)
const visibleHeld=L=>L.held==='held-deck'&&L.bag?'':L.held
const $=id=>document.getElementById(id),world=$('world'),canvas=$('scene'),pi=Math.PI,tau=2*pi,{cos,sin,hypot,abs,min,max}=Math
let seed=52
const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const scene=new T.Scene(),cam=new T.PerspectiveCamera(58,1,.045,480),flip=cam.clone(),clock=new T.Clock()
let R,W,H,mobile,portrait,rt,active=false
const color=c=>new T.Color(c),V=(...args)=>new T.Vector3(...args)
function put(p,o,x=0,y=0,z=0,ry=0){o.position.set(x,y,z);o.rotation.y=ry;p.add(o);return o}
const group=(p,...a)=>put(p,new T.Group(),...a)
const architecture=group(scene),mats={},flat=(c)=>mats['l'+c]??=new T.MeshBasicMaterial({color:c}),paint=c=>typeof c==='string'?(mats[c]??=new T.MeshStandardMaterial({color:c,roughness:c===brass?.49:c===wood?.64:.85,metalness:c===brass?.32:0})):c
const brass='#b99866',dark='#0c2327',ink='#081518',wood='#875b41',jade='#11554e',velvet='#1f5046',light=flat('#ffe3a1'),warm=flat('#fff5cf'),aqua=flat('#74ffe9')
const cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,12,8),disc=new T.CylinderGeometry(1,1,1,14),plane=new T.PlaneGeometry(),meshes={}
function obj(p,g,c,x,y,z,w=1,h=1,d=1,a=0){let o=put(p,new T.Mesh(g,paint(c)),x,y,z,a);o.scale.set(w,h,d);return o}
const box=(p,c,x,y,z,w,h,d,a)=>obj(p,cube,c,x,y,z,w,h,d,a),ball=(p,c,x,y,z,w,h,d)=>obj(p,sphere,c,x,y,z,w,h,d),cyl=(p,c,x,y,z,r,h)=>obj(p,disc,c,x,y,z,r,h,r)
function soft(p,c,x,y,z,w,h,d,r=.07){let id=[w,h,d,r].join();return obj(p,meshes[id]??=new RoundedBoxGeometry(w,h,d,1,r),c,x,y,z)}
function ring(p,c,x,y,z,r,t,vertical=false){let o=obj(p,meshes[[r,t]]??=new T.TorusGeometry(r,t,6,56),c,x,y,z);if(!vertical)o.rotation.x=pi/2;return o}
function rod(p,c,a,b,r=.025){let d=V(...b).sub(V(...a)),o=cyl(p,c,...V(...a).addScaledVector(d,.5).toArray(),r,d.length());o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return o}
function tex(w,h,f){let c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d',{willReadFrequently:true}),w,h);let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}
const fade=tex(128,128,g=>{let a=g.createRadialGradient(64,64,0,64,64,64);[1,.58,.28,.12,.047,0].forEach((v,i)=>a.addColorStop(i/5,'rgba(255,255,255,'+v+')'));g.fillStyle=a;g.fillRect(0,0,128,128)})
const haloM={}
function halo(p,x,y,z,r,c='#ffb054',opacity=.39){let m=haloM[[c,opacity]]??=new T.SpriteMaterial({map:fade,color:c,transparent:true,blending:T.AdditiveBlending,opacity,depthWrite:false});let o=put(p,new T.Sprite(m),x,y,z);o.scale.setScalar(r)}
const contact=new T.MeshBasicMaterial({map:fade,transparent:true,opacity:.94,color:0x010304,depthWrite:false})
function shade(p,x,z,w,d,y=.014){let o=obj(p,plane,contact,x,y,z,w,d);o.rotation.x=-pi/2;return o}
function label(p,txt,x,y,z,w,h,c='#fff0bb',style='serif',bold=false){
 let t=tex(1024,Math.min(768,Math.ceil(1024*h/w)),(g,W,H)=>{
 g.font=(bold?'bold ':'')+H*.79+'px '+style;g.textAlign='center';g.textBaseline='middle';g.fillStyle=c;g.shadowColor='#ffae36';g.shadowBlur=H*.07;g.fillText(txt,W/2,H*.54,W*.96)})
 let mat=new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false});let o=obj(p,plane,mat,x,y,z,w,h);o.renderOrder=2;return o
}
function bake(p){
 p.updateWorldMatrix(true,true)
 let inv=p.matrixWorld.clone().invert(),bags=new Map(),remove=[]
 p.traverse(o=>{
  if(!o.isMesh||o.userData.dynamic||o.material.transparent||o.material.map)return
  let m=o.material,id=m.isMeshBasicMaterial?'basic':m.color.getHexString()
  let g=o.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld))
  if(g.index)g=g.toNonIndexed()
  if(id==='basic'){let rgb=new Float32Array(g.attributes.position.count*3);for(let i=0;i<rgb.length;i+=3)m.color.toArray(rgb,i);g.setAttribute('color',new T.BufferAttribute(rgb,3))}
  if(!bags.has(id))bags.set(id,{m:id==='basic'?new T.MeshBasicMaterial({vertexColors:true}):m,gs:[]})
  bags.get(id).gs.push(g);remove.push(o)
 })
 remove.forEach(o=>o.removeFromParent())
 for(let {m,gs} of bags.values()){let g=mergeGeometries(gs);let mesh=obj(p,g,m,0,0,0);mesh.userData.outfitPiece=p!==architecture&&p!==ceiling;mesh.userData.fixedShell=!mesh.userData.outfitPiece;mesh.castShadow=p===architecture&&!m.isMeshBasicMaterial;mesh.receiveShadow=mesh.castShadow;gs.forEach(g=>g.dispose())}
}
const parts={}
function parse(raw){
 const b=new DataView(raw);let pos=0
 while(pos<raw.byteLength){
 let len=b.getUint32(pos,true);pos+=4;let [name,origin,n,unique]=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,pos,len)));pos+=len
 let g=new T.BufferGeometry(),v=new Float32Array(n*3),norm=v.slice(),ids=[]
 const end=pos+(unique||n)*10
 for(let i=0;i<n;i++){
  const offset=pos+10*(unique?b.getUint16(end+2*i,true):i)
  for(let j=0;j<3;j++){
   v[i*3+j]=b.getInt16(offset+2*j,true)/10000
   norm[i*3+j]=b.getInt8(offset+6+j)/127
  }
  ids.push(b.getUint8(offset+9))
 }
 pos=end+(unique?2*n:0)
 g.setAttribute('position',new T.BufferAttribute(v,3));g.setAttribute('normal',new T.BufferAttribute(norm,3));parts[name]={g,origin,ids}
 }
}
const fabric=new T.MeshStandardMaterial({vertexColors:true,roughness:.84,side:T.DoubleSide})
const tint={
 'hair-curtain':'#452b2b','hair-texture':'#65505a','hair-curls':'#864329',
 'hair-wolf':'#502838','hair-buns':'#33283c','hair-braid':'#ab582e',
 'hair-short':'#673829','hair-copper':'#ae4726','hair-pony':'#dda448','hair-spiky':'#211924','hair-ash':'#837063','hair-brunette':'#62342a','hair-auburn':'#883d2d',
 'top-blue':'#325fae','top-gold':'#e3a537','top-teal':'#117469','top-wine':'#9f2a48','top-olive':'#697444','top-rose':'#e47887','top-violet':'#7853ab','top-indigo':'#40498b','top-singlet':'#f8f3e5','top-white':'#fcf7e9','npc-suit':'#222936','hale-uniform':'#767b49','hale-camo':'#68754c','head-gold':'#cf9737',
 'bottom-denim':'#355a84','bottom-black':'#202330','bottom-pants':'#35313f','bottom-shorts':'#282836',
 'shoes-red':'#b33138','shoes-teal':'#0b766e','shoes-normal':'#332d38','shoes-brown':'#7e4939','slippers':'#3e634c','shoes-slippers':'#342941',
 'body-light':'#ffc29a','body-deep':'#935537','body-brown':'#bc7551',
 ...Object.fromEntries(CATALOG.filter(a=>a.art?.color).map(a=>[a.id,a.art.color]))
}
const dye=id=>tint[id]||'#f5f4ec'
let logoInk={}
function logoPatch(p,x,y,z,w,white){
 let m=logoInk[white]??=new T.MeshBasicMaterial({transparent:true,map:tex(256,256,g=>{
  g.drawImage(markImage,0,0,256,256);g.globalCompositeOperation='source-in';g.fillStyle=white?'#fff':'#141918';g.fillRect(0,0,256,256)
 })})
 obj(p,plane,m,x,y,z,w,w)
}
function styleHead(parent,L){
 let q=group(parent,0,-1,0),hat=L.headwear,band=L.headset,gl=L.face
 if(hat){
  let c=dye(hat),bucket=hat==='hat-army'||hat==='hale-camo'
  if(bucket){
   obj(q,new T.CylinderGeometry(.395,.525,.322,24),c,0,1.685,-.02)
   obj(q,new T.CylinderGeometry(.495,.648,.11,28),c,0,1.541,-.02)
   cyl(q,'#3a4830',0,1.61,-.02,.5,.048)
   if(hat==='hale-camo')for(let j=0;j<19;j++){let a=j*2.4;ball(q,['#484a36','#8e8853','#364336'][j%3],sin(a)*.434,1.66+.085*sin(j),cos(a)*.434-.02,.07,.073,.072)}
  }else{
   ball(q,c,0,1.598,-.023,.521,.346,.513)
   cyl(q,c,0,1.567,-.022,.522,.111)
   ball(q,c,0,1.542,.405,.48,.032,.298)
   ball(q,c,0,1.931,-.019,.055,.035,.055)
   logoPatch(q,0,1.678,.47,.144,hat!=='cap-white')
  }
 }
 if(band){
  let h=hat?.966:.91,w=hat?.558:.527
  for(let s of [-1,1]){
   for(let j=0;j<9;j++){
    const pos=i=>[s*w*sin(i*pi/18),1.31+(h-.29)*cos(i*pi/18),-.005]
    rod(q,'#302e40',pos(j),pos(j+1),.042)
   }
   ball(q,'#262733',s*w,1.3,0,.109,.195,.155)
   ball(q,'#9baeb9',s*(w+.054),1.3,0,.075,.164,.123)
   ball(q,aqua,s*(w+.114),1.3,0,.022,.09,.071)
  }
  rod(q,ink,[w,1.24,.03],[.189,1.139,.372],.019);ball(q,ink,.191,1.139,.372,.049,.032,.032)
 }
 if(gl){
  const c=dye(gl)
  if(gl==='face-cyber')soft(q,'#25465a',0,1.279,.396,.67,.171,.052,.023)
  for(let s of [-1,1]){
   if(gl==='face-monocle'&&s===-1)continue
   if(gl==='face-cyber')box(q,aqua,s*.153,1.283,.431,.246,.02,.01)
   else{
    let rim=ring(q,c,s*.155,1.276,.405,.137,.014,true)
    if(gl==='face-classic'||gl==='face-midnight')rim.scale.y=.78
    if(['face-midnight','face-aviator'].includes(gl))ball(q,gl==='face-midnight'?'#132432':'#6d5243',s*.155,1.277,.402,.139,.114,.015)
   }
   rod(q,c,[s*.292,1.29,.399],[s*.434,1.321,.014],.012)
  }
  if(gl!=='face-monocle')box(q,c,0,1.293,.405,.063,.018,.019)
  else rod(q,brass,[.269,1.209,.413],[.289,1.06,.331],.006)
 }
 bake(q)
}
function gift(parent,id){
 if(!id)return
 const p=group(parent,.106,-.391,.113)
 p.rotation.y=.44;p.rotation.z=-.1
 if(id==='held-deck'){
  soft(p,'#fff6e9',0,0,0,.136,.195,.055,.009)
  for(let s of [-1,1]){box(p,'#c03631',0,0,s*.03,.12,.18,.006);let f=group(p,0,0,s*.035,s>0?0:pi);logoPatch(f,0,0,0,.082,false)}
 }else if(id==='held-teddy'){
  let fur='#be7943',cream='#ffe1b5'
  ball(p,fur,0,-.03,0,.11,.127,.088);ball(p,cream,0,-.03,.051,.076,.092,.053)
  ball(p,fur,0,.114,0,.147,.126,.115)
  for(let s of [-1,1]){
   ball(p,fur,s*.11,.204,0,.057,.057,.05);ball(p,cream,s*.11,.203,.027,.036,.036,.025)
   ball(p,ink,s*.058,.131,.107,.015,.019,.011)
   ball(p,fur,s*.097,-.123,.039,.057,.065,.063)
   ball(p,fur,s*.127,-.006,0,.05,.069,.048)
   ball(p,'#b42743',s*.038,.003,.091,.04,.027,.019)
  }
  ball(p,cream,0,.079,.097,.062,.042,.025);ball(p,ink,0,.098,.12,.021,.014,.01)
 }else if(id==='held-flowers'){
  obj(p,new T.ConeGeometry(.116,.246,9),'#eadcbb',0,.023,0).rotation.z=pi
  for(let i=0;i<7;i++){
   let x=.092*sin(i*2.4),z=.082*cos(i*2.4),y=.182+.042*(i%2)
   rod(p,jade,[0,.01,0],[x,y,z],.012)
   ball(p,['#fb8392','#fff2d8','#c5354c'][i%3],x,y,z,.058,.065,.059)
   ball(p,light,x,y+.028,z+.043,.017,.018,.014)
  }
 }else{
  box(p,'#ac3542',0,0,0,.26,.236,.239);box(p,light,0,0,0,.051,.245,.245)
  for(let s of [-1,1])ball(p,light,s*.049,.14,0,.06,.034,.032)
 }
 bake(p)
}
function dress(p,L){
 const q=group(p)
 if(L.top.includes('logo'))logoPatch(q,0,.774,.159,.197,L.top.endsWith('black'))
 if(L.necklace){
  for(let s of [-1,1])rod(q,'#ffc542',[s*.143,.946,.106],[0,.794,.166],.012)
  ring(q,'#fcc74a',0,.772,.173,.032,.01,true)
 }
 if(L.bag==='bag-satchel'){
  rod(q,'#633b27',[-.149,.951,.12],[.205,.597,.147],.026)
  rod(q,'#633b27',[-.149,.951,-.105],[.215,.586,-.146],.026)
  soft(q,'#95542f',.203,.552,.074,.175,.228,.27,.042);box(q,brass,.211,.584,.212,.063,.06,.025)
 }else if(L.bag){
  soft(q,'#926238',0,.712,-.203,.388,.424,.243,.069)
  soft(q,'#c58945',0,.678,-.31,.302,.191,.091,.035)
  for(let s of [-1,1]){
   rod(q,'#76402b',[s*.163,.957,.108],[s*.152,.606,.123],.026)
   box(q,'#61392b',s*.084,.77,-.356,.033,.178,.02);box(q,light,s*.084,.74,-.371,.049,.05,.009)
  }
 }
 if(L.accessory==='accessory-apron')soft(q,'#e4bb89',0,.682,.154,.321,.487,.039,.017)
 if(L.accessory==='accessory-emerald')ball(q,'#1eba88',0,.74,.158,.128,.162,.036)
 bake(q)
}
function facePalette(slim,L){
 const hairColor=slim&&L.hair==='hair-short'?'#251e27':dye(L.hair)
 const palette=[dye(L.body),'#ed8d78',hairColor,color(hairColor).multiplyScalar(1.29),'#222333','#fff5dc',dye(L.top),'#ffc359','#150f1b','#348892','#ffffff',dye(L.shoes),'#733833',dye(L.bottom),'#eae5d6'].map(color)
 return palette
}
const renderPortrait=portraitCache(parts)
function headLayers(slim,L){
 const eyes='eyes-'+L.eyes
 const layers=parts[eyes]?[{name:'plain'},{name:eyes}]:[{name:'head'}]
 const cut=L.hair?.startsWith('hair-')&&parts[L.hair]?L.hair:L.hair==='hair-spiky'?'spiky':slim?L.hair==='hair-short'?'short':'bob':'crop'
 layers.push({name:cut,scale:L.headwear?(cut==='spiky'?.815:.896):1,dy:L.headwear?.012:0})
 if(cut==='hair-buns'&&!L.headwear)layers.push({name:'topknots'})
 if(cut==='hair-braid')layers.push({name:'plait'})
 return layers
}
function portraitHead(build,L,row,creator=false){
 if(!creator&&!parts['eyes-'+L.eyes]&&!parts[L.hair])return null
 const slim=build==='slim'
 const key=[build,L.body,L.hair,L.eyes,!!L.headwear,row].join('/')
 return renderPortrait(key,headLayers(slim,L),facePalette(slim,L),row)
}
function human(x,z,art,rot=0){
 const {build,look:L}=art,slim=build==='slim',suit=L.top==='npc-suit',tank=['top-gold','top-singlet','top-olive'].includes(L.top),short=L.bottom==='bottom-shorts'
 const root=group(scene,x,0,z,rot),body=group(root),bones={}
 const palette=facePalette(slim,L)
 function addPart(parent,name,origin=parts[name].origin){
  const {g,ids}=parts[name],geo=new T.BufferGeometry()
  geo.setAttribute('position',g.attributes.position);geo.setAttribute('normal',g.attributes.normal)
  const cols=new Float32Array(ids.length*3)
  ids.forEach((v,i)=>{
   let c=palette[v]
   if(v===13&&L.bottom?.startsWith('jeans')&&abs(g.attributes.position.getX(i))>.083)c=c.clone().multiplyScalar(1.4)
   if(v===6&&L.top==='hale-uniform'){
    const pos=g.attributes.position,k=Math.floor(15*pos.getX(i))+7*Math.floor(16*pos.getY(i))
    c=color(['#49543b','#707343','#9b9461','#4a3e2d'][Math.abs(k)%4])
   }
   if(v===14&&['tee','tank','short1','short-1'].includes(name))c=palette[6].clone().multiplyScalar(.71)
   c.toArray(cols,i*3)
  })
  geo.setAttribute('color',new T.BufferAttribute(cols,3))
  let m=obj(parent,geo,fabric,...origin);m.castShadow=true;return m
 }
 const [base,...layers]=headLayers(slim,L)
 bones.head=addPart(body,base.name)
 for(const {name,scale=1,dy=0} of layers){
  const layer=addPart(bones.head,name,[0,dy,0])
  if(scale!==1)layer.scale.set(.966,scale,.952)
 }
 styleHead(bones.head,L)
 addPart(body,suit?'body':tank?'tank':'tee')
 if(slim)body.scale.x=.935
 dress(body,L)
 for(let s of [-1,1]){
  bones['arm'+s]=addPart(body,(suit?'long':tank?'bare':'short')+s)
  const leg=bones['leg'+s]=addPart(body,(short?'shorts':'thigh')+s)
  const knee=bones['knee'+s]=addPart(leg,(short?'calf':'shin')+s,[0,-.224,0])
  addPart(knee,(L.shoes?.includes('slippers')?'sandals':'shoe')+s,[0,0,0])
 }
 gift(bones.arm1,visibleHeld(L))
 if(L.wrist){
  const strap=L.wrist==='wrist-silver'?'#c7d6dc':'#49342c'
  cyl(bones['arm-1'],strap,0,-.271,0,.078,.05)
  ball(bones['arm-1'],brass,-.071,-.271,0,.021,.047,.047)
 }
 const shadow=shade(root,0,0,1.65,1.1),person={root,body,bones,shadow,art,offset:rnd()*6,pace:0}
 return person
}
function animate(o,t,dt){
 let {bones:b,body,walking,sit,bow}=o
 o.pace+=dt*9.3
 let phase=sin(o.pace),step=walking?phase*.51:0,breath=reduced.matches?0:sin(t*2.3+o.offset)
 const blend=1-Math.exp(-dt*12)
 o.seated=(o.seated||0)+(+!!sit-(o.seated||0))*blend
 o.bend=(o.bend||0)+(+!!bow-(o.bend||0))*blend
 let f=o.seated
 for(let s of [-1,1]){
  const knee=b['knee'+s],leg=b['leg'+s]
  leg.rotation.x=-1.51*f+s*step
  knee.rotation.x=1.44*f+(walking?max(0,s*cos(o.pace))*.44:0)
  b['arm'+s].rotation.x=-.83*f-s*step*.67+breath*.035
  b['arm'+s].rotation.z=s*(.088+breath*.023+(o.wave&&s===1?2+.24*sin(t*7):0))
 }
 body.position.y=(walking?.032*abs(phase):.006*breath)+f*.185
 b.head.rotation.y=breath*.075;b.head.rotation.x=breath*.032+o.bend*.23
 body.rotation.x=o.bend*.26;body.rotation.z=step*.04
 o.shadow.visible=!sit
}
const {spawn:kitten,icon:petIcon}=companions(scene,parts,shade)
const meet=social(),visiblePets=[],petFrustum=new T.Frustum(),vp=new T.Matrix4(),bound=new T.Sphere()
function updatePets(t,dt){
 visiblePets.length=0
 petFrustum.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
 for(const p of cast.values()){
  if(!p.pet||!p.pet.visible)continue
  const {pet}=p.info
  bound.center.set(pet.x,.8,pet.y);bound.radius=2.65
  if(!petFrustum.intersectsSphere(bound)){p.pet.visible=false;continue}
  const d=player.root.position.distanceToSquared(p.root.position)
  if(!mapMode&&d<(mobile?81:144))visiblePets.push(p)
  else posePet(p,t,dt,faceAngle[pet.facing]||0,false,true)
 }
 meet(visiblePets,t,mobile,reduced.matches,(kind,at)=>{
  if(at.distanceToSquared(player.root.position)<36){
   const v=at.clone().applyMatrix4(cam.matrixWorldInverse)
   ambience.chirp(kind,v.x,v.z)
  }
 })
 for(const p of visiblePets)posePet(p,t,dt,faceAngle[p.info.pet.facing]||0,true,reduced.matches)
}
const ceiling=group(scene),reduced=matchMedia('(prefers-reduced-motion: reduce)')
let medallion,mapMode=false,refreshArt=()=>{}
let weather,ambience,elapsedPlaza=0
function art(){
 scene.background=color('#93a99e');scene.fog=new T.FogExp2('#89a49b',.010)
 scene.add(new T.HemisphereLight(0xe0ebff,0xc5d6da,1.83))
 sun=put(scene,new T.DirectionalLight(0xdceaff,1.94),-6,12,5)
 scene.add(sun.target)
 Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:.2,far:39})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.bias=-.0006;sun.shadow.normalBias=.019
 if(R){
  R.shadowMap.type=T.PCFSoftShadowMap
  R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.04
  shadowPlane=obj(scene,plane,new T.ShadowMaterial({opacity:.29,transparent:true,depthWrite:false}),32,.009,24,24,24)
  shadowPlane.rotation.x=-pi/2;shadowPlane.receiveShadow=true
 }
 put(scene,new T.DirectionalLight(0xcfe7fa,1.38),3,6,-9)
 for(let x of [14,34,54])put(scene,new T.PointLight(0xffdfa5,39,18,1.7),x,6.5,23)
 const city=skyline(ceiling)
 // Perimeter follows the original notch at Arrival and the stepped southwest corner.
 let outline=[[1,10],[11,10],[11,7],[15,7],[15,10],[17,10],[17,1],[63,1],[63,47],[7,47],[7,36],[6,36],[6,35],[5,35],[5,34],[4,34],[4,33],[3,33],[3,32],[2,32],[2,31],[1,31]]
 outline.forEach(([x,z],i)=>{
 let [a,b]=outline[(i+1)%outline.length],w=hypot(a-x,b-z),yaw=Math.atan2(z-b,a-x)
 let wall=group(ceiling,(a+x)/2,0,(z+b)/2,yaw)
 for(let [y,h,c] of [[.68,1.36,velvet],[.15,.22,wood],[.3,.042,brass],[1.29,.09,brass],[1.4,.04,light],[10.84,.64,dark],[10.47,.07,brass],[10.25,.052,light]])box(wall,c,0,y,-.085,w,h,.17)
 let n=Math.ceil(w/2)
 for(let j=0;j<=n;j++){
 let x=w*(j/n-.5)
 box(wall,ink,x,5.46,-.055,.105,10.91,.13);box(wall,wood,x,5.46,.025,.023,10.91,.02)
 if(j<n)box(wall,brass,x+w/n/2,.77,.014,w/n-.16,.032,.04)
 }
 for(let y of [3.9,8.2,9.84])box(wall,dark,0,y,0,w,.078,.12)
 if(w>=10&&z!==10)for(let j=1;j<w;j+=8.3)pillar(group(wall,j-w/2,0,-.17))
 })
 weather=atrium({city,ceiling,box,obj,tex,wood,light,gpu:!!R})
 for(let x of [13,25,37,49,61]){
  for(let z of [12,24,36]){
   for(let side of [-1,1]){
    box(ceiling,wood,x+side*3.5,10.93,z,.24,.49,10.91)
    box(ceiling,wood,x,10.93,z+side*5.33,7.04,.46,.25)
   }
   for(let i=-2;i<=2;i++)box(ceiling,velvet,x,10.89,z+i*1.76,6.9,.15,.07)
   box(ceiling,velvet,x,10.89,z,.11,.14,10.58)
  }
 }
 for(let x of [7,19,31,43,55])for(let z of [6,18,30,42]){
  rod(ceiling,ink,[x,11,z],[x,7.39,z],.029)
  obj(ceiling,new T.CylinderGeometry(.29,.61,.57,20),wood,x,7.33,z)
  cyl(ceiling,warm,x,7.04,z,.57,.045)
  halo(ceiling,x,6.97,z,1.7,'#fff1cf',.21)
 }
 bake(ceiling)
}
function pillar(q){
 box(q,ink,0,5,0,.83,10,.81)
 for(let i=-3;i<=3;i++)box(q,i===0?brass:wood,i*.109,4.74,.427,.061,8.6,.11)
 for(let i of [-1,1])box(q,brass,i*.417,4.84,.427,.05,9.63,.13)
 for(let y of [.12,.47,4.98,5.13,7.6,9.25])box(q,wood,0,y,0,1,.087,1)
 for(let i=-1;i<=1;i++){
 box(q,brass,i*.135,3.12,.61,.116,1.64-abs(i)*.52,.17)
 box(q,warm,i*.135,3.12,.704,.069,1.48-abs(i)*.52,.035)
 }
 halo(q,0,3.1,.79,2.6)
}
const names=[['Big Two','D A I   D I','#14634f','♣','Lead with the three of diamonds. Play a higher combination or pass, and be the first to empty your hand.'],['Chinese Blackjack','B A N   L U C K   ·   2 1','#92262a','♥','Face the banker. Get as close to 21 as you can without going over.'],['Acey-Deucey','I N - B E T W E E N','#81401f','♦','Two cards set the gap. Will the next rank land between them?'],['General Shop','M I R A   &   T E D D Y','#16414b','✦','Mira handles gifts and card decks. Teddy looks after the wardrobe. Try a change of outfit here.'],['WAR','F I E L D   S T A T I O N','#414b28','♠','Five cards, five declarations. Read your opponent’s bluff and arrange your defence.'],['Black or Red','P R I V A T E    C L U B','#76182a','♥','Claim leases, manage your earnings and leave your rival paying rent.'],['Capitalism','C O M I N G   S O O N','#263f59','♣','The Exchange is still under construction.'],['Community','A D M I N   O F F I C E','#21504b','✦','This is the community office. Suggestions stay on the live Plaza.']]
function lamp(p,x,y,z,f=1){
 let q=group(p,x,y,z);q.scale.setScalar(f)
 cyl(q,brass,0,.035,0,.17,.07);cyl(q,brass,0,.25,0,.032,.5)
 obj(q,new T.CylinderGeometry(.145,.24,.31,18),warm,0,.548,0)
 ring(q,brass,0,.392,0,.24,.015);halo(q,0,.55,.1,1.58)
}
function plant(p,x,y,z,f=1){
 let q=group(p,x,y,z);q.scale.setScalar(f)
 obj(q,new T.CylinderGeometry(.41,.286,.67,16),dark,0,.335,0)
 ring(q,brass,0,.675,0,.41,.042);ring(q,brass,0,.064,0,.31,.03)
 for(let j=0;j<22;j++){
  let a=j*2.4,u=.45+rnd()*.83,h=.53+rnd()*1.48
  let v=[],idx=[]
  for(let i=0;i<=7;i++){
   let b=i/7,w=.136*sin(pi*b),l=b*b*u,t=.55+h*(1.63*b-.75*b*b)
   for(let s=-1;s<=1;s++)v.push(l*cos(a)+s*w*sin(a),t-abs(s)*w*.37,l*sin(a)-s*w*cos(a))
   if(i)for(let k=0;k<2;k++){let n=i*3+k;idx.push(n-3,n,n+1,n+1,n-2,n-3)}
  }
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(idx);g.computeVertexNormals();g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(v.length*2/3),2))
  let m=paint(['#236444','#337553','#729454','#194d3e'][j%4]);m.side=T.DoubleSide;obj(q,g,m,0,0,0)
 }
 shade(q,0,0,2.7,2.7)
}
function landmarks(){
 const p=architecture
 const sign=objects.find(o=>o.type==='companySign'),flag=objects.find(o=>o.type==='billboard')
 drawCompanySign()
 const source=image=>{let t=new T.CanvasTexture(image);t.colorSpace=T.SRGBColorSpace;return t}
 const brand=source(creatorSignArt)
 const wall=group(p,sign.x+sign.w/2,5.05,sign.y+.67)
 box(wall,brass,0,0,0,sign.w,2.32,.18)
 obj(wall,plane,new T.MeshBasicMaterial({map:brand}),0,0,.11,8.37,2.21)
 for(let s of [-1,1]){box(wall,light,0,1.16*s,0,8.52,.031,.19);halo(wall,3.68*s,1.09,.16,1.51)}
 updateBanner(0)
 let banner=source(billboardArt),mesh=new T.PlaneGeometry(flag.w,3.96,40,1),mat=new T.MeshBasicMaterial({map:banner,side:T.DoubleSide})
 let cloth=obj(scene,mesh,mat,flag.x+flag.w/2,4.62,flag.y+flag.d/2)
 cloth.userData.live=true
 let med=tex(960,600,g=>{drawFloorBase(g);drawFloorGlow(g,0,true)})
 medallion=med.image;let seal=obj(p,plane,new T.MeshBasicMaterial({map:med,transparent:true,depthWrite:false}),floorMark.x,.019,floorMark.y,7.5,4.6875)
 seal.rotation.x=-pi/2
 let last=-1,side=0
 refreshArt=t=>{
 let face=cam.position.z<cloth.position.z?-1:1
 let p=player.root.position
 cloth.visible=mapMode||face*(p.z-cloth.position.z)>0||abs(p.x-cloth.position.x)>6

 if(face!==side){side=face;let uv=mesh.attributes.uv;for(let j=0;j<uv.count;j++)uv.setX(j,side===1?(j%41)/40:1-(j%41)/40);uv.needsUpdate=true}
 let tick=Math.floor(t*(software?12:24))
 if(tick===last||last>=0&&reduced.matches)return
 last=tick
 if(cam.position.distanceTo(cloth.position)<36||mapMode){
 updateBanner(t*1000);banner.needsUpdate=true
 let pos=mesh.attributes.position,ph=t/.95
 for(let j=0;j<pos.count;j++){
 let u=(j%41)/40
 pos.setZ(j,reduced.matches?0:sin(u*pi*2.45-ph)*(.36+.21*u))
 pos.setY(j,(j>40?-1:1)*1.98+(reduced.matches?0:sin(u*pi*2.2-ph+.8)*.17+sin(t/1.5)*.115))
 }
 pos.needsUpdate=true
 }
 if(cam.position.distanceTo(seal.position)<16&&tick%3===0){
 let g=med.image.getContext('2d',{willReadFrequently:true});g.clearRect(0,0,960,600);drawFloorBase(g);drawFloorGlow(g,t*1000,true);med.needsUpdate=true
 }
 }
 // The nine treads retain the 0.53 tile run and 10/32 tile rise.
 let q=group(p,3.5,0,19)
 for(let i=0;i<9;i++){
 let y=(i+1)*.3125,z=-(i+.5)*.53
 box(q,dark,0,y/2,z,4.65,y,.53)
 box(q,brass,0,y-.033,z+.263,4.65,.052,.025)
 box(q,light,0,y-.075,z+.264,4.63,.02,.024)
 box(q,jade,0,y+.006,z,2.64,.016,.525)
 for(let j of [-1,1]){box(q,brass,1.28*j,y+.02,z,.035,.012,.52);cyl(q,brass,2.19*j,y+.47,z,.038,.94)}
 }
 for(let j of [-1,1])rod(q,brass,[2.19*j,1.26,-.265],[2.19*j,3.76,-4.505],.067)
 box(q,velvet,0,1.4,-5.38,4.65,2.8,1.23)
 box(q,ink,0,4.68,-5.72,4.61,3.78,.38)
 for(let i=-8;i<=8;i++)box(q,wood,i*.265,4.63,-5.49,.218,3.74,.09)
 for(let i of [-1,1]){
 box(q,velvet,i*.71,4.19,-5.32,1.39,2.79,.19)
 box(q,brass,i*.12,4.1,-5.18,.04,.65,.06)
 box(q,light,i*1.46,4.15,-5.26,.04,2.81,.092)
 halo(q,i*1.46,5.26,-5.13,1.6)
 }
 box(q,ink,0,6.04,-5.3,4.64,.87,.31)
 label(q,'THE RETREAT',0,6.04,-5.11,4.36,.684)
 for(let y of [5.6,6.48])box(q,brass,0,y,-5.28,4.7,.06,.4)
 let gate=group(p,13,0,7.04)
 for(let i of [-1,1]){
 box(gate,velvet,i*.95,1.93,0,1.88,3.86,.2)
 box(gate,brass,i*.14,1.51,.15,.04,.8,.087)
 for(let a of [.04,1.83])box(gate,brass,i*a,1.93,.11,.036,3.86,.06)
 }
 box(gate,dark,0,4,0,3.98,.84,.34)
 label(gate,'A R R I V A L',0,4,.19,3.47,.55)
}
function booths(){
 const p=architecture
 const ids=['big-two','ban-luck','in-between','sharedShop','war','bor','capitalism','officeDesk']
 for(let k=0;k<ids.length;k++){
 let item=objects.find(o=>o.id===ids[k]||o.type===ids[k])
 let x=item.x+item.w/2,s=k<3?1:-1,a=s>0?0:pi
 let [name,sub,c,icon,desc]=names[k]
 let q=group(p,x,0,s>0?1.055:46.945,a)
 q.scale.x=item.w/6.22
 for(let j=-13;j<=13;j++)box(q,j%2===0?wood:c,j*.245,2.68,.18,.2,5.36,.2)
 soft(q,c,0,2.68,.29,5.59,5.14,.3,.13)
 for(let j of [-1,1]){
 box(q,brass,j*2.65,2.68,.48,.04,4.92,.076)
 box(q,light,j*2.51,2.68,.48,.029,4.92,.087)
 for(let l=0;l<3;l++)box(q,brass,j*(1.65+l*.22),2.17,.53,.029,2.4,.04)
 halo(q,j*2.45,3.91,.69,2.25)
 }
 label(q,icon,0,2.03,.535,2.12,2.36,'#d1ad70')
 box(q,c,0,4.16,.64,6.21,1.61,.36)
 for(let y of [3.36,4.96])box(q,light,0,y,.86,6.23,.036,.045)
 label(q,name,0,4.33,.86,5.82,1.05,'#ffe7ac','serif',true)
 label(q,sub,0,3.68,.86,4.45,.355,'#ffdb95','sans-serif')
 soft(q,c,0,.47,1.17,5.96,.94,.93,.12)
 for(let j=-16;j<=16;j++)box(q,brass,j*.173,.45,1.639,.024,.76,.014)
 soft(q,brass,0,.991,1.17,6.1,.113,1.06,.055)
 box(q,warm,0,.928,1.65,5.96,.04,.03)
 for(let j of [-1,1])lamp(q,j*2.62,1.05,1.16,.89)
 shade(q,0,2,7.8,4)
 for(let i of [-1,1])pillar(group(q,i*3.57,0,.18))
 if(k===4||k===5){
 let t=tex(768,195,(g,w,h)=>{
 let gr=g.createLinearGradient(0,0,w,0)
 ;['#08090e','#150e16','#5f0b1b','#b70e24','#ee2633'].forEach((col,i)=>gr.addColorStop(i/4,col))
 g.fillStyle=k===4?'#48583b':gr;g.fillRect(0,0,w,h)
 if(k===4)for(let i=0;i<530;i++){
 g.fillStyle=['#202e25','#887552','#a8a278','#36492e','#6b7346'][i%5]
 let x=rnd()*w,y=rnd()*h;for(let j=0;j<5;j++)g.fillRect(x+rnd()*32,y+rnd()*21,rnd()*26,11)}
 })
 let coat=new T.MeshBasicMaterial({map:t})
 obj(q,plane,coat,0,4.16,.836,6.19,1.55)
 obj(q,plane,coat,0,.48,1.655,5.95,.81)
 }
 if(k===3){
 box(q,brass,0,.68,1.18,.05,1.17,1.06)
 label(q,'MIRA',1.48,.47,1.69,1.62,.4)
 label(q,'TEDDY',-1.48,.47,1.69,1.76,.4)
 }
 }
}
function seatModel(o,q){
 let w=max(o.w,o.d),small=w<1.1,bench=o.type==='bench'
 let a={yMin:0,yMax:pi,xMin:pi/2,xMax:-pi/2}[o.back]
 q.rotation.y=a
 let c=bench?'#48635a':o.type==='gardenChair'?'#7b2325':o.color||jade
 shade(q,0,0,w*1.8,2.18)
 box(q,wood,0,.15,0,w-.06,.22,.81)
 box(q,dark,0,.353,0,w,.28,.88)
 soft(q,c,0,.86,-.37,w,.98,.23,.073)
 box(q,wood,0,1.34,-.37,w,.04,.23)
 const cloth=paint(c)
 if(!cloth.bumpMap){cloth.bumpMap=weave;cloth.bumpScale=.003}
 for(let j=0;j<Math.ceil(w);j++){
  let width=(w-.13)/Math.ceil(w)
  soft(q,c,(j-(Math.ceil(w)-1)/2)*width,.947,-.265,width-.009,.72,.217,.07)
 }
 if(!bench)for(let i of [-1,1]){
 soft(q,c,i*(w/2-.052),.625,.018,.134,.676,.882,.054)
 box(q,wood,i*(w/2-.052),.958,.018,.114,.02,.85)
 }
 let count=small?1:bench?2:3
 for(let j=0;j<count;j++){
 let u=(j-(count-1)/2)*(w-.18)/count
 soft(q,c,u,.51,.134,(w-.19)/count-.008,.202,.688)
 }
}
let showPet
function machine(o,q){
 q.rotation.y=o.y<22?0:pi
 if(o.robot){
  showPet=printer(q,{soft,box,cyl,ring,label,halo,flat,shade,kitten,ids:CATALOG.filter(i=>i.pool==='robot').map(i=>i.id),gpu:!!R})
  return
 }
 q.scale.setScalar(.91)
 cyl(q,brass,0,.095,0,.535,.19);cyl(q,velvet,0,.55,0,.478,.87)
 for(let y of [.19,.84,1.02,1.98])ring(q,y===.84?aqua:brass,0,y,0,.49,.037)
 ball(q,brass,0,1.966,0,.52,.15,.52)
 for(let j=0;j<26;j++){
 let a=j*2.4,r=.363*conv(j)
 ball(q,['#ce5453','#23a590',brass,'#995082'][j%4],r*cos(a),1.109+j*.023,r*sin(a),.121,.127,.121)}
 let glass=new T.MeshPhongMaterial({color:0xaef6ee,opacity:.22,transparent:true,depthWrite:false,shininess:36})
 ball(q,glass,0,1.51,0,.573,.598,.573)
 label(q,'GACHA',0,.55,.494,.723,.26)

}
function conv(i){return i%4?1:.27}
function furnishings(){
 const p=architecture
 for(let o of objects){
 let x=o.x+o.w/2,z=o.y+o.d/2,q=group(p,x,0,z)
 let type=o.type
 switch(type){
 case 'plant':case 'flower':plant(q,0,0,0,type==='flower'?.67:.88);break
 case 'chair':case 'sofa':case 'gardenChair':case 'bench':seatModel(o,q);break
 case 'coffee':
 shade(q,0,0,3.12,1.62)
 box(q,wood,0,.235,0,1.37,.34,.71)
 soft(q,brass,0,.44,0,1.55,.094,.85)
 box(q,'#d6bd90',0,.491,0,1.47,.024,.76)
 for(let j=0;j<3;j++)box(q,j===1?'#ae3934':'#ffefd1',-.24+j*.134,.513+j*.008,0,.164,.014,.231,j*.28)
 lamp(q,.445,.51,0,.61);break
 case 'lamp': q=group(scene,x,0,z);lamps.push(q);
 lamp(q,0,1.685,0,1.22);cyl(q,brass,0,.86,0,.033,1.73);cyl(q,wood,0,.06,0,.184,.115);halo(q,0,2.36,0,2.6);break
 case 'gardenTable':
 cyl(q,wood,0,.39,0,.235,.78);cyl(q,brass,0,.78,0,.63,.082);cyl(q,jade,0,.824,0,.563,.014)
 for(let i=-1;i<=1;i++)box(q,'#ffedcc',i*.14,.84,0,.107,.013,.16);break
 case 'capsule':machine(o,q);break
 case 'nine':{
 let a=o.machine==='mint'?0:pi
 q.rotation.y=a
 let neon=flat(o.light)
 soft(q,dark,0,.96,0,1.77,1.9,.8)
 box(q,brass,0,.3,.4,1.54,.44,.04)
 box(q,ink,0,1.29,.424,1.68,1.37,.067)
 label(q,'NINE DOWN',0,1.792,.472,1.52,.27,o.light,'sans-serif',true)
 for(let i=0;i<9;i++){
 box(q,neon,(i%3-1)*.38,1.196-Math.floor(i/3)*.316+.25,.472,.343,.284,.038)
 box(q,velvet,(i%3-1)*.38,1.196-Math.floor(i/3)*.316+.25,.497,.293,.238,.029)
 box(q,neon,(i%3-1)*.38,1.196-Math.floor(i/3)*.316+.25,.521,.082,.082,.02,0).rotation.z=pi/4}
 for(let j of [-1,1])box(q,neon,j*.837,1,.46,.027,1.82,.055)
 halo(q,0,1,.63,2.4,o.light,.25)
 break}
 case 'honor':
 shade(q,0,0,1.76,1.56)
 for(let [y,h,c,r] of [[.08,.16,brass,.409],[.44,.583,velvet,.352],[.815,.12,brass,.423],[.89,.05,ink,.35]])box(q,c,0,y,0,2*r,h,2*r)
 ring(q,light,0,.931,0,.251,.018);halo(q,0,1,0,1.06)

 {
 trophies.set(o,group(scene,x,0,z))}
 break
 case 'display':
 box(q,velvet,0,.57,0,1.46,1.1,.61);box(q,brass,0,1.12,0,1.52,.051,.67)
 for(let i=-1;i<2;i++)box(q,i===0?'#9b2431':'#ebdab4',.38*i,.63,-.324,.296,.438,.04)
 break
 case 'fountain':
 cyl(q,brass,0,.134,0,.816,.27);cyl(q,velvet,0,.25,0,.72,.123);ring(q,aqua,0,.32,0,.66,.018)
 for(let i=0;i<12;i++){let a=i*pi/6;rod(q,aqua,[0,.96,0],[.58*cos(a),.32,.58*sin(a)],.009)}
 cyl(q,brass,0,.643,0,.111,.64);ball(q,aqua,0,1.03,0,.167,.167,.167);halo(q,0,1.06,0,1.72,'#60ffed')
 break
 case 'exchangeRail':
 for(let i of [-1,1]){cyl(q,brass,2.95*i,.57,0,.048,1.14);ball(q,light,2.95*i,1.16,0,.085,.085,.085)}
 box(q,'#ab4341',0,.865,0,6,.096,.132)
 box(q,dark,0,.98,0,2.8,.49,.193)
 label(q,'COMING SOON',0,1,-.11,2.55,.38).rotation.y=pi;break
 case 'partitionX':case 'partitionY':
 if(o.type==='partitionX')q.rotation.y=pi/2
 let w=max(o.w,o.d)
 box(q,velvet,0,.913,0,w,1.826,.224)
 for(let y of [.18,1.85])box(q,brass,0,y,0,w,.073,.242)
 for(let u=-w/2;u<=w/2;u+=1)box(q,wood,u,.9,0,.067,1.78,.235)
 break
 }
 }
}
let floor
const weave=tex(128,128,g=>{
 for(let i=0;i<128;i++)for(let j=0;j<128;j++){
 let shade=112+Math.sin(i*1.57)*18+Math.sin(j*1.57)*22+Math.sin(535*i+j*43)*14
 g.fillStyle='rgb('+shade+','+shade+','+shade+')';g.fillRect(i,j,1,1)
 }
})
weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(3,3);weave.colorSpace=T.NoColorSpace
function marble(){
 // Periodic turbulence field, warped mineral seams and tile-level polish
 let n=R?512:256,A=Array.from({length:65536},rnd),ease=t=>t*t*(3-2*t)
 function noise(x,y,l){
  x*=l;y*=l;let a=Math.floor(x),b=Math.floor(y),u=ease(x-a),v=ease(y-b)
  let at=(i,j)=>A[((a+i)&(l-1))+(((b+j)&(l-1))<<8)]
  return ((1-u)*at(0,0)+u*at(1,0))*(1-v)+((1-u)*at(0,1)+u*at(1,1))*v
 }
 function fract(x,y){let s=0;for(let k=4;k<=256;k*=2)s+=(noise(x,y,k)-.5)*4/k;return s}
 let a=new Uint8Array(n*n*4)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  let x=i/n,y=j/n,k=(j*n+i)*4,f=fract(x,y),b=fract(x+.15*f,y+.14*f)
  a[k]=max(0,min(255,118+f*135+13*rnd()));a[k+1]=max(0,min(255,130+116*b));a[k+2]=255*Math.exp(-50*abs(b))*(.55+f*.4);a[k+3]=255
 }
 let tex=new T.DataTexture(a,n,n);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true;return tex
}

function stone(){
 const base=new T.CanvasTexture(surface())
 base.colorSpace=T.SRGBColorSpace
 rt=new T.WebGLRenderTarget(512,512,{minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true})
 let mat=new T.ShaderMaterial({uniforms:{gloss:{value:1},base:{value:base},reflection:{value:rt.texture},vein:{value:marble()},size:{value:new T.Vector2()},overview:{value:0}},
 vertexShader:`varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
 fragmentShader:`uniform sampler2D reflection,vein,base;uniform float overview,gloss;uniform vec2 size;varying vec3 p;
 void main(){
 vec2 q=p.xz;
 vec4 ground=texture2D(base,vec2(q.x/64.,1.-q.y/48.));
 if(ground.a<.38)discard;
 vec2 id=floor(q);
 float variation=fract(sin(dot(id,vec2(36.47,17.93)))*1701.);
 vec3 t=texture2D(vein,q*.128+variation).rgb;
 vec3 col=ground.rgb*(.91+.19*t.x)+t.z*.009+pow(t.y,3.)*.009;
 vec2 uv=gl_FragCoord.xy/size;uv.y=1.-uv.y;uv+=(t.rg-.5)*.007;
 vec3 ref=texture2D(reflection,uv,3.2+t.y*.8).rgb;
 float fres=pow(1.-abs(normalize(cameraPosition-p).y),2.);
 col+=ref*(.021+.084*fres)*(1.-overview)*gloss;
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`})
 floor=obj(scene,plane,mat,32,0,24,64,48);floor.rotation.x=-pi/2
}

let player,yaw=Math.PI,pitch=-.18,zoom=1,frames=0
const panel=$('graphicsDialog'),stick=$('movePad')
function resize(){
 W=max(1,world.clientWidth);H=max(1,world.clientHeight);portrait=W<H;mobile=matchMedia('(pointer:coarse)').matches||W<740
 const d=min(max(devicePixelRatio,level==="max"?1.5:1),Math.sqrt(quality.pixels/(W*H)),quality.scale)*autoScale
 if(R){R.setPixelRatio(d);R.setSize(W,H,false)}
 cam.aspect=W/H;cam.fov=mapMode?34:portrait?67:W/H>2?56:58;cam.updateProjectionMatrix()
 floor.material.uniforms.size.value.set(canvas.width,canvas.height)
 rt.setSize(max(1,Math.round(canvas.width*quality.reflection)),max(1,Math.round(canvas.height*quality.reflection)))
}

function inside(x,z){return tiles.has(Math.floor(x)+','+Math.floor(z))}
function rot(a,b,f){return a+Math.atan2(sin(b-a),cos(b-a))*f}
const presets={
 performance:{title:'Performance',pixels:930000,scale:1.25,reflection:0,shadow:0,interval:0,range:14,detail:2},
 balanced:{title:'Balanced',pixels:1650000,scale:1.6,reflection:.29,shadow:0,interval:5,range:19,detail:4},
 high:{title:'High',pixels:3000000,scale:2,reflection:.48,shadow:1024,interval:3,range:27,detail:8},
 max:{title:'Max',pixels:8294400,scale:3,reflection:.78,shadow:2048,interval:1,range:60,detail:16}
}
let mode='auto',level='balanced',quality=presets.balanced,sun,shadowPlane,slow=0,elapsed=0,samples=0,autoScale=1
function preferences(){
 try{let v=localStorage.getItem('fifty2.plaza.graphics');if(Object.hasOwn(presets,v))mode=v}catch{}
 apply(mode)
}
function apply(value,automatic=false){
 mode=value
 if(!R)mode=value=value==='auto'?'auto':'performance'
 if(!automatic){level=value==='auto'?(!R?'performance':mobile?'balanced':'high'):value;autoScale=1}
 quality=presets[level];slow=elapsed=samples=0
 if(!window.plazaRecovery?.software)try{localStorage.setItem('fifty2.plaza.graphics',mode)}catch{}
 if(R){
  const size=quality.shadow
  R.shadowMap.enabled=!!size;shadowPlane.visible=!!size;sun.castShadow=!!size
  if(size&&sun.shadow.mapSize.x!==size){
   sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(size,size)
  }
  floor.material.uniforms.gloss.value=quality.reflection?1:0
  const map=floor.material.uniforms.base.value
  map.anisotropy=Math.min(R.capabilities.getMaxAnisotropy(),quality.detail);map.needsUpdate=true
 }
 resize()
 $('graphics').title='Graphics · '+(mode==='auto'?'Auto / ':'')+quality.title
}
function adapt(dt){
 if(mode!=='auto'||!R||panel.open||mapMode||document.hidden||document.querySelector('dialog[open]')||dt<=0)return
 elapsed+=min(dt,.5);samples++
 if(elapsed<3)return
 let fps=samples/elapsed
 slow=fps<(mobile?26:44)?slow+1:0;elapsed=samples=0
 if(slow>=2&&level!=='performance'){
  level=level==='high'?'balanced':'performance';autoScale=.9;apply('auto',true)
 }
}

// The existing session owns world positions, equipment, movement and interactions.
// This layer holds only render objects and camera state.
const lamps=[],cast=new Map(), trophies=new Map(), hits=[], ray=new T.Raycaster()
const pointer=new T.Vector2(), ground=new T.Plane(V(0,1,0),0)
const faceAngle={sw:0,s:pi/4,se:pi/2,e:pi*.75,ne:pi,nw:-pi/2,n:-pi*.75,w:-pi/4}
const labels=$('playerLabels'), aim=$('walkTarget')
const at=(o,x,y,z)=>o.set(x,y,z)
function sweeper(color){
 const g=group(scene)
 cyl(g,ink,0,.18,0,.45,.18);cyl(g,color,0,.32,0,.4,.17)
 ball(g,color,0,.396,0,.385,.156,.385);ring(g,brass,0,.411,0,.36,.017)
 for(let s of [-1,1]){box(g,aqua,.105*s,.311,.396,.086,.048,.017);cyl(g,brass,s*.31,.05,.29,.146,.06)}
 shade(g,0,0,1.66,1.4);return {root:g}
}
function drop(p){
 p.label.remove()
 for(const root of [p.root,p.pet,p.glow]){
  if(!root)continue
  root.removeFromParent()
  // Pet meshes are immutable and shared by species.
  if(root===p.pet){software?.drop(root);continue}
  software?.drop(root)
  root.traverse(o=>{if(o.userData.outfitPiece||o.geometry?.attributes.color)o.geometry.dispose()})
 }
}
function setAward(holder,item){
 for(const part of holder.children)part.visible=part.name===item.id
 if(holder.getObjectByName(item.id))return
 const q=group(holder),metal=item.color
 q.name=item.id
 cyl(q,brass,0,1,0,.174,.123);cyl(q,metal,0,1.179,0,.046,.3)
 if(item.shape==='cup'){
  obj(q,new T.CylinderGeometry(.236,.095,.346,16),metal,0,1.446,0)
  for(const side of [-1,1])ring(q,brass,.193*side,1.45,0,.114,.022,true)
 }else if(item.shape==='crown'){
  cyl(q,metal,0,1.34,0,.228,.13)
  for(let i=0;i<6;i++){
   const x=.18*cos(i*pi/3),z=.18*sin(i*pi/3)
   obj(q,new T.ConeGeometry(.113,.242,6),metal,x,1.5,z)
   ball(q,'#a52b39',x,1.618,z,.039,.039,.039)
  }
 }else{
  const shape=new T.Shape()
  if(item.shape==='shield'){
   shape.moveTo(-.22,.2);shape.lineTo(.22,.2);shape.lineTo(.22,-.04)
   shape.lineTo(0,-.26);shape.lineTo(-.22,-.04)
  }else for(let j=0;j<10;j++){
   const a=pi/2+j*pi/5,r=j%2?.126:.287
   shape[j?'lineTo':'moveTo'](cos(a)*r,sin(a)*r)
  }
  shape.closePath()
  const badge=obj(q,new T.ExtrudeGeometry(shape,{depth:.075,bevelThickness:.014,bevelSize:.01,bevelSegments:1}),metal,0,1.46,0)
  badge.rotation.y=holder.position.x<32?pi/2:-pi/2
  ball(q,brass,0,1.46,0,.103,.065,.065)
 }
}
const glows=new Map()
function aura(id){
 if(!glows.has(id)){
  const map=tex(256,256,()=>{})
  glows.set(id,{map,material:new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),tick:-1})
 }
 const g=obj(scene,plane,glows.get(id).material,0,.03,0,2.35,2.35)
 g.rotation.x=-pi/2;return g
}
function syncActor(info,t,dt,origin){
 const {n,art,bot,me,pet,sit,pose,speaking}=info
 const sig=bot?n.id:JSON.stringify([art.build,art.look,pet?.id])
 let p=cast.get(n)
 if(!p||sig!==p.sig){
  if(p)drop(p)
  p=bot?sweeper(n.color):human(n.x,n.y,art)
  p.sig=sig;p.label=document.createElement('span')
  p.label.className='plaza-label'+(me?' self':'')
  p.line=document.createElement('i');p.caption=document.createElement(info.activate?'button':'b')
  if(info.activate){
   p.caption.type='button'
   p.caption.onclick=()=>p.info?.activate?.()
   p.label.style.zIndex=n.remote?'3':n.title?'2':'1'
  }
  p.label.append(p.line,p.caption);labels.appendChild(p.label)
  if(pet)p.pet=kitten(pet.id)
  if(art?.look.aura)p.glow=aura(art.look.aura)
  cast.set(n,p);p.root.rotation.y=faceAngle[n.facing]||0
 }
 if(me)player=p
 if(info.anchor){p.root.visible=false;p.root.position.set(n.x,0,n.y);p.label.hidden=true;return}
 const dist=hypot(n.x-origin.x,n.y-origin.y)
 p.root.visible=info.visible&&(mapMode||dist<quality.range+9)
 if(p.pet)p.pet.visible=p.root.visible
 if(p.glow)p.glow.visible=p.root.visible&&!sit&&!mapMode&&dist<quality.range
 p.label.hidden=true
 if(!p.root.visible)return
 p.frame=frames;p.info=info
 const angle=faceAngle[sit?.face||n.facing]??0
 p.root.position.set(n.x,info.elevation,n.y)
 p.root.rotation.y=rot(p.root.rotation.y,angle,reduced.matches?1:1-Math.exp(-dt*14))
 p.walking=n.walk;p.sit=!!sit;p.bow=pose>.1
 p.wave=info.smile
 if(!bot)animate(p,t,dt)
 if(p.glow?.visible){
  p.glow.position.copy(p.root.position);p.glow.position.y+=.034
  const id=art.look.aura,tex=glows.get(id),tick=reduced.matches?0:Math.floor(t*16)
  if(tex.tick!==tick){
   tex.tick=tick
   const g=tex.map.image.getContext('2d')
   g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,256,256);g.setTransform(3.2,0,0,7.1,128,128)
   window.PUAvatarCosmetics.aura(g,id,0,0,1,t*1000,reduced.matches);tex.map.needsUpdate=true
  }
 }
 p.name=info.name;p.text=(info.smile?'☺ ':'')+(speaking||'')
 p.tag=!mapMode&&(me||dist<(p.text?12:mobile?5:8))
}
function projectLabel(node,x,y,z){
 const v=V(x,y,z).project(cam)
 if(v.z>1||v.z< -1||abs(v.x)>.96||abs(v.y)>.97)return
 node.hidden=false
 node.style.left=(v.x+1)*50+'%';node.style.top=(1-v.y)*50+'%'
}
function target(v,w,d,height,action,base=0,priority=0){
 hits.push({box:new T.Box3(V(v.x-w/2,base,v.z-d/2),V(v.x+w/2,base+height,v.z+d/2)),action,priority})
}
function syncHits(marker){
 hits.length=0;aim.hidden=true
 if(marker)projectLabel(aim,marker.x,.04,marker.y)
 for(const p of cast.values()){
  if(p.frame!==frames)continue
  const v=p.root.position,info=p.info
  if(info.activate)target(v,.83,.83,1.83,info.activate,v.y,info.n.remote?2:1)
  if(!p.tag)continue
  if(p.caption.textContent!==p.name)p.caption.textContent=p.name
  if(p.line.textContent!==p.text)p.line.textContent=p.text
  projectLabel(p.label,v.x,v.y+(info.bot?.69:1.95),v.z)
 }
 for(const o of api.points){
  target(o,o.width,o.depth,o.height,o.activate,o.base)
 }
}
function pick(x,y){
 pointer.set(x/W*2-1,1-y/H*2);ray.setFromCamera(pointer,cam)
 const at=V(),floorHit=ray.ray.intersectPlane(ground,V())
 let distance=floorHit?floorHit.distanceTo(cam.position):Infinity,chosen,priority=0
 for(const h of hits){
  if(!ray.ray.intersectBox(h.box,at))continue
  const d=at.distanceTo(cam.position)
  if(d<distance-.001||h.priority>priority&&d<=distance+.45){
   distance=d;chosen=h.action;priority=h.priority
  }
 }
 if(mapMode)overview(false)
 if(chosen)chosen()
 else if(floorHit&&inside(floorHit.x,floorHit.z))api.walk(floorHit.x,floorHit.z)
}
function overview(on){
 mapMode=on;ceiling.visible=!on;scene.fog.density=on?0:.010
 floor.material.uniforms.overview.value=on?1:0
 $('fit').setAttribute('aria-pressed',String(on));$('fit').textContent=on?'Walk':'Fit map'
 resize()
}
function focus(angle){
 if(mapMode)overview(false)
 yaw=angle;pitch=-.18;zoom=1
}
function camera(){
 const p=player.root.position
 if(mapMode){
  const d=max(32.5,38/cam.aspect)/Math.tan(cam.fov*pi/360)
  cam.position.set(32,d*.91,24+d*.415);cam.rotation.set(-1.143,0,0,'YXZ')
 }else{
  const radius=(portrait?5.18:4.95)*zoom
  let d=radius
  for(let test=.18;test<radius;test+=.12){
   const x=p.x+sin(yaw)*test,z=p.z+cos(yaw)*test
   if(!inside(x,z)||z<2.2||z>45.8||x<17&&z<7.38||x<5.84&&z<13.7&&z>13){
    d=max(.48,test-.17);break
   }
  }
  const climb=radius-d
  const up=1.08+(.31-min(pitch,.16))*radius+climb*.095
  cam.position.set(p.x+sin(yaw)*d,p.y+up,p.z+cos(yaw)*d)
  cam.rotation.set(-Math.atan2(up-1.02,d)+.11+max(0,pitch-.16),yaw,0,'YXZ')
 }
 cam.updateMatrixWorld()
}
function draw(model,dt,time,delta){
 if(!world.clientWidth||!world.clientHeight)return
 frames++;adapt(delta)
 const t=time/1000
 elapsedPlaza+=Math.max(0,Math.min(delta||0,.5))
 const rain=shower(elapsedPlaza)
 weather(reduced.matches?0:elapsedPlaza,rain,quality.detail>=4?1:0)
 showPet?.(elapsedPlaza,reduced.matches)
 ambience?.(rain)
 const keep=new Set()
 for(const info of model.people){keep.add(info.n);syncActor(info,t,dt,model.people[0].n)}
 for(const [n,p] of cast)if(!keep.has(n)){drop(p);cast.delete(n)}
 for(const [o,holder] of trophies){
  const item=api.trophy(o)
  holder.visible=!!item
  if(item&&holder.userData.id!==item.id){
   holder.userData.id=item.id
   setAward(holder,item)
  }
 }
 if(model.stairs)yaw=rot(yaw,0,reduced.matches?1:min(1,dt*9))
 else if(!mapMode && model.marker && !fingers.size && !reduced.matches && model.marker!==manualRoute){
  const dx=player.root.position.x-model.marker.x,dz=player.root.position.z-model.marker.y
  if(hypot(dx,dz)>1.25)yaw=rot(yaw,Math.atan2(dx,dz),1-Math.exp(-dt*3))
 }
 activeRoute=model.marker
 camera();updatePets(t,dt);for(const light of lamps){const p=player.root.position,x=light.position.x-p.x,z=light.position.z-p.z,along=x*sin(yaw)+z*cos(yaw);light.visible=mapMode||along<-.12||along>cam.position.distanceTo(p)||abs(x*cos(yaw)-z*sin(yaw))>.86}syncHits(model.marker);refreshArt(t)
 if(software){software();return}
 if(quality.shadow){
  const p=player.root.position
  sun.target.position.set(Math.round(p.x),0,Math.round(p.z))
  sun.position.copy(sun.target.position).add(V(-6,12,5))
  shadowPlane.position.set(sun.target.position.x,.009,sun.target.position.z)
  shadowPlane.visible=!mapMode
 }
 if(!mapMode&&quality.interval&&(frames===1||frames%quality.interval===0)){
  flip.copy(cam);flip.position.y*=-1;flip.rotation.x*=-1
  floor.visible=false;R.setRenderTarget(rt);R.render(scene,flip);R.setRenderTarget(null);floor.visible=true
 }
 R.render(scene,cam)
}
function graphics(){
 $('graphicsInfo').textContent=R?'Auto adjusts the quality as you walk. Max uses more battery and GPU power.':'Software 3D is active. Higher settings require WebGL 2.'
 $('graphicsCurrent').textContent='Current quality · '+quality.title
 const list=$('graphicsOptions');list.replaceChildren()
 for(const v of ['auto',...Object.keys(presets)]){
  const b=document.createElement('button')
  b.textContent=v==='auto'?'Auto':presets[v].title
  b.disabled=!R&&!['auto','performance'].includes(v)
  b.setAttribute('aria-pressed',v===mode)
  b.onclick=()=>{apply(v);panel.close()};list.append(b)
 }
 panel.showModal()
}
const fingers=new Map()
let dragging=false,pinch=0,manualRoute=null,activeRoute=null
function controls(){
 $('graphics').onclick=graphics
 $('graphicsClose').onclick=()=>panel.close()
 canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0)return
  canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true})
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
  dragging=fingers.size>1;pinch=0
 })
 canvas.addEventListener('pointermove',e=>{
  const pos=fingers.get(e.pointerId)
  if(!pos)return
  const dx=e.clientX-pos.x,dy=e.clientY-pos.y
  if(!dragging&&hypot(dx,dy)<5)return
  dragging=true;pos.x=e.clientX;pos.y=e.clientY
  if(fingers.size===2){
   const [a,b]=[...fingers.values()],r=hypot(a.x-b.x,a.y-b.y)
   if(pinch&&r>0)scale(r/pinch)
   pinch=r
  }else if(!mapMode){
   manualRoute=activeRoute;yaw-=dx*.005;pitch=max(-.94,min(1.07,pitch-dy*.004))
  }
 })
 canvas.onpointerup=e=>{
  if(!fingers.delete(e.pointerId))return
  if(!dragging)pick(e.offsetX,e.offsetY)
 }
 canvas.onpointercancel=canvas.onlostpointercapture=e=>{fingers.delete(e.pointerId);dragging=true}
 canvas.addEventListener('wheel',e=>{e.preventDefault();scale(e.deltaY<0?1.12:1/1.12)},{passive:false})
 let lostTimer
 canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  api.notice('Graphics paused. Waiting for the GPU…')
  clearTimeout(lostTimer)
  lostTimer=setTimeout(()=>window.plazaRecovery?.show('gpu'),8000)
 })
 canvas.addEventListener('webglcontextrestored',()=>{clearTimeout(lostTimer);apply(mode);window.plazaRecovery?.restored();api.notice('Graphics restored')})
}
function scale(f){if(mapMode)overview(false);zoom=min(1.6,max(.58,zoom/f))}
let loaded=false
function capture(hosts){
 if(!world.clientWidth||!world.clientHeight)return null
 const view=document.createElement('canvas')
 focus(Math.PI+.19)
 const guest={x:12.5,y:12.5,facing:'ne'}
 const standIn={n:guest,anchor:true,me:true,bot:false,visible:true,pose:0,elevation:0,name:'',art:hosts[0].art}
 draw({people:[standIn,...hosts],marker:null},0,0,0)
 const actor=cast.get(guest)
 for(const p of cast.values())p.label.hidden=true
 view.width=canvas.width;view.height=canvas.height
 view.getContext('2d').drawImage(canvas,0,0)
 drop(actor);cast.delete(guest)
 return view
}
function hardware3D(){
 // Some browsers accept the caveat flag even when GL runs entirely on the CPU.
 // Probe locally before choosing a context type on the actual game canvas.
 const test=document.createElement('canvas')
 test.width=test.height=1
 const gl=test.getContext('webgl2',{failIfMajorPerformanceCaveat:true,powerPreference:'high-performance'})
 if(!gl)return false
 try{
  const ext=gl.getExtension('WEBGL_debug_renderer_info')
  const driver=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
  return !/swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render/i.test(driver)
 }catch{return true}
 finally{gl.getExtension('WEBGL_lose_context')?.loseContext()}
}
async function init(){
 (await Promise.all([readAsset('cast.bin',851353),readAsset('styles.bin',414820),readAsset('companions.bin',302568)])).forEach(parse)
 window.PURobots.register(petIcon)
 await Promise.all([markImage.decode(),document.querySelector('.brand-logo').decode()])
 // Fetch assets during the studio clip, but leave the main thread free for playback.
 await window.jDeaMouseBoot
 // Decline software GL drivers before binding the main canvas. Use the local 3D rasterizer there.
 if(!window.plazaRecovery?.software&&hardware3D()&&canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance',failIfMajorPerformanceCaveat:true}))
  R=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
 art();landmarks();booths();furnishings();bake(architecture);stone()
 scene.traverse(o=>{if(o.material?.isMeshBasicMaterial||o.isSprite)o.material.toneMapped=false})
 if(!R)software=await renderer(canvas,scene,cam,flip,floor,floor.material.uniforms.vein.value)
 ambience=patter($('plazaMusicBtn'))
 controls();resize();preferences();loaded=true
}
return {ready:init(),draw,portrait:portraitHead,capture,get loaded(){return loaded},resize:()=>{if(floor)resize()},focus,overview,scale,get yaw(){return yaw},get map(){return mapMode}}

}
