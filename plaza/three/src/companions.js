import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {portraitCache} from './portraits.js'
const {sin,cos,PI,hypot}=Math
const colors={
 cat:['#f7dfb9','#e9979a'],dog:['#d29761','#80432c'],rabbit:['#f6e9fc','#ed92bc'],
 hamster:['#d9a673','#ff9c83'],bear:['#ab673c','#ed9147'],parrot:['#158f95','#e34a3a'],tiger:['#ff942f','#f97c58']
}
const joints=['body','head','left','right','tail']
export function companions(scene,parts,shade){
 const card=new T.BoxGeometry(.166,.223,.009)
 const white=new T.MeshBasicMaterial({color:0xfff9d8}),red=new T.MeshBasicMaterial({color:0xcc2135})
 const pip=new T.PlaneGeometry(.068,.068)
 const cache=new Map(),portraits={},portrait=portraitCache(portraits)
 const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.41,metalness:.23,side:T.DoubleSide})
 function model(id){
  if(cache.has(id))return cache.get(id)
  const species=id.slice(6),[shell,accent]=colors[species]
  const palette=[shell,'#141720','#263341','#e3ac53','#08272e','#62fff3','#ffffff','#fff0d9',accent,'#241a24'].map(c=>new T.Color(c))
  const segments={},rest=[],ids=[]
  for(const name of joints){
   const src=parts[id+'/'+name],geo=src.g.clone(),rgb=new Float32Array(src.ids.length*3)
   src.ids.forEach((slot,i)=>palette[slot].toArray(rgb,i*3))
   geo.setAttribute('color',new T.BufferAttribute(rgb,3))
   segments[name]={geo,origin:src.origin}
   rest.push(geo.clone().translate(...src.origin));ids.push(...src.ids)
  }
  const merged=mergeGeometries(rest)
  rest.forEach(g=>g.dispose())
  const size=species==='rabbit'?1.24:1.54
  portraits[id]={g:merged.clone().scale(size,size,size).translate(0,-.22,0),ids}
  const data={segments,merged,palette}
  cache.set(id,data);return data
 }
 function spawn(id,preview=false){
  const data=model(id)
  if(preview)return data.merged.clone()
  const root=new T.Group(),rig=new T.Group(),bones={}
  scene.add(root);root.add(rig)
  for(const name of joints){
   const {geo,origin}=data.segments[name],m=new T.Mesh(geo,paint)
   m.position.set(...origin);rig.add(m);bones[name]=m
  }
  if(id==='robot-dog'){
   const fetch=new T.Mesh(card,white),diamond=new T.Mesh(pip,red)
   fetch.position.set(0,-.055,.28);diamond.position.z=.006;diamond.rotation.z=Math.PI/4
   fetch.rotation.z=.26;fetch.rotation.x=-.31;fetch.add(diamond);bones.head.add(fetch)
   fetch.visible=false;bones.card=fetch
  }
  const far=new T.Mesh(data.merged,paint)
  root.add(far)
  const bird=id==='robot-parrot'
  const shadow=bird?null:shade(root,0,0,.95,.8)
  root.scale.setScalar(bird?.65:1.2)
  root.traverse(o=>{if(o.isMesh&&o.material.vertexColors)o.userData.petShared=true})
  root.userData.pet={rig,bones,shadow,far,species:id.slice(6)}
  return root
 }
 function icon(id,row){
  const {palette}=model(id)
  return portrait(id+':'+row,[{name:id}],palette,row)
 }
 return {spawn,icon}
}

// Both roles share a clock. These gestures never write owner or path coordinates.
const encounters={
 'dog:dog':['sniff','sniff'],'cat:cat':['stare','stare'],'rabbit:rabbit':['hop','hop'],
 'hamster:hamster':['nose','nose'],'bear:bear':['clap','clap'],'parrot:parrot':['chirp','chirp'],
 'tiger:tiger':['pounce','pounce'],'dog:cat':['wag','dismiss'],'cat:parrot':['lookup','flutter'],
 'tiger:cat':['roar','dismiss'],'bear:rabbit':['bow','hop'],'hamster:tiger':['freeze','sniff'],
 'dog:parrot':['confused','mimic'],'bear:hamster':['sit','inspect'],'rabbit:tiger':['hide','roar']
}
export function roles(a,b){
 return encounters[a+':'+b]||encounters[b+':'+a]?.slice().reverse()||['tilt','bow']
}
const affection={dog:'fetch',cat:'rub',rabbit:'nap',hamster:'climb',bear:'hug',tiger:'chin',parrot:'whisper'}
const idle={dog:'wag',cat:'tilt',rabbit:'hop',hamster:'nose',bear:'scratch',parrot:'flight',tiger:'stretch'}
const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z)
function point(p){
 const {n,pet}=p.info
 if(p.pet.userData.pet.species==='parrot')return {x:n.x,z:n.y}
 return {x:pet.x,z:pet.y}
}
export function social(){
 let next=0
 const pairs=new Set()
 function clear(pair){
  pair.a.gesture=pair.b.gesture=null
  pairs.delete(pair)
 }
 return (pets,t,mobile,still,sound)=>{
  const limit=mobile?2:3
  for(const pair of pairs){
   const {a,b,end}=pair
   if(still||t>=end||!pets.includes(a)||!pets.includes(b)||pairs.size>limit||
    distance(point(a),point(b))>2.85||[a,b].some(p=>distance(p.root.position,p.gesture.from)>3.1))clear(pair)
  }
  for(const p of pets){
   const state=p.pet.userData.pet
   const at=p.root.position
   if(!p.restAt||p.walking||distance(at,p.restAt)>.18||still){
    p.restAt=at.clone();p.nextLove=t+8+Math.random()*6
    if(!p.gesture?.target)p.gesture=null
   }
   if(!p.history)p.history=new WeakMap()
   if(p.gesture&&!p.gesture.target&&t>=p.gesture.end)p.gesture=null
   if(still){p.gesture=null;continue}
   if(!p.gesture&&t>=p.nextLove){
    const kind=(p.restCount||0)%2?idle[state.species]:affection[state.species]
    p.restCount=(p.restCount||0)+1
    p.gesture={kind,start:t,end:t+(kind==='nap'?6:3.4),from:point(p)}
    p.nextLove=t+16+Math.random()*7
    if(kind==='whisper')sound(kind,at)
   }
  }
  if(still||t<next)return
  next=t+.5
  for(const a of pets){
   if(pairs.size>=limit)break
   if(a.gesture||a.pauseUntil>t)continue
   const b=pets.find(b=>a!==b&&!b.gesture&&!(b.pauseUntil>t)&&!(a.history.get(b.info.n)>t)&&
    distance(point(a),point(b))<=1.55&&distance(a.root.position,b.root.position)<3.5)
   if(!b)continue
   const [x,y]=roles(a.pet.userData.pet.species,b.pet.userData.pet.species)
   const end=t+2.25
   a.gesture={kind:x,target:b,start:t,end,from:point(a)}
   b.gesture={kind:y,target:a,start:t,end,from:point(b)}
   a.history.set(b.info.n,t+45);b.history.set(a.info.n,t+45)
   a.pauseUntil=b.pauseUntil=end+4
   pairs.add({a,b,end})
   if(x==='chirp'||y==='mimic'||x==='mimic')sound(x==='chirp'?'chirp':'mimic',x==='mimic'?a.root.position:b.root.position)
  }
 }
}

export function posePet(p,t,dt,angle,detail,still){
 const {pet:root,info}=p
 const {rig,bones:b,shadow,far,species}=root.userData.pet
 const owner=p.root.position,bird=species==='parrot',yaw=p.root.rotation.y
 const pos=point(p),g=still?null:p.gesture,k=g?.kind
 const u=g?Math.min(1,(t-g.start)/(g.end-g.start)):0
 const f=Math.min(1,4*u,4*(1-u)),wave=Math.sin(u*PI*4)
 let x=pos.x,z=pos.z,h=0,turn=angle
 if(bird){
  x=owner.x-.465*cos(yaw);z=owner.z+.465*sin(yaw)
  h=owner.y+.9+p.body.position.y;turn=yaw
  if(k==='flight'){
   x+=f*1.01*sin(yaw+u*PI*2);z+=f*1.01*cos(yaw+u*PI*2);h+=f*1.26
   turn=yaw+u*PI*2+PI*.5*f
  }
 }
 if(g?.target){
  const a=g.from,target=g.target.gesture.from
  turn=Math.atan2(target.x-a.x,target.z-a.z)
  if(!bird){
   const range=distance(a,target),offset=Math.max(-.36,Math.min(.46,(range-.67)/2))
   const move=['sniff','nose','inspect','hop','pounce'].includes(k)?offset:0
   x+=f*(a.x-x+sin(turn)*move);z+=f*(a.z-z+cos(turn)*move)
   if(k==='hide'){
    x+=f*(owner.x-.67*sin(turn)-x);z+=f*(owner.z-.67*cos(turn)-z)
   }
   if(k==='inspect'||k==='pounce'){
    const r=k==='inspect'?.31:.21
    x+=f*r*wave*cos(turn);z-=f*r*wave*sin(turn)
   }
  }
 }else if(g&&!bird){
  turn=Math.atan2(owner.x-x,owner.z-z)
  const r=({fetch:.58,rub:.39,climb:.31,hug:.78,chin:.42})[k]
  if(r&&!p.sit&&distance(pos,owner)<2.85){
   x+=f*(owner.x-r*sin(turn)-x);z+=f*(owner.z-r*cos(turn)-z)
   if(k==='rub'){turn+=f*1.5;x+=wave*f*.12}
   if(k==='climb')h+=f*.115
  }
 }
 root.position.set(x,h,z)
 root.rotation.y=still||bird&&!g?turn:root.rotation.y+Math.atan2(sin(turn-root.rotation.y),cos(turn-root.rotation.y))*(1-Math.exp(-dt*13))
 rig.visible=detail;far.visible=!detail
 if(shadow)shadow.visible=detail
 if(!detail)return
 if(b.card){b.card.visible=k==='fetch';b.card.scale.setScalar(f)}
 const moving=!still&&info.pet.moving&&!g,step=moving?sin(t*15):0
 const nod=still?0:.035*sin(t*2+p.offset)
 rig.rotation.set(0,0,0);rig.position.y=.035*Math.abs(step)
 b.head.rotation.set(nod,0,0)
 b.tail.rotation.set(0,still?0:(species==='dog'?.32:.14)*sin(t*5),0)
 b.left.rotation.set(step*.5,0,0);b.right.rotation.set(-step*.5,0,0)
 if(!still&&bird)b.head.rotation.z=.16*sin(t*2.1)
 if(!still&&species==='bear'&&!g&&!moving)b.right.rotation.x=-.25*(1+sin(t*3))
 if(!g)return
 switch(k){
  case 'sniff':b.head.rotation.x=f*(.38+.19*wave);b.tail.rotation.y=wave*.75*f;break
  case 'stare':b.head.rotation.y=f*.16*wave;break
  case 'hop':rig.position.y=.31*Math.abs(Math.sin(2*PI*u));break
  case 'nose':case 'hug':case 'clap':case 'scratch':
   rig.rotation.x=-.22*f
   b.left.rotation.x=b.right.rotation.x=-f*(k==='hug'?2.52:1.38)
   b.left.rotation.z=-(b.right.rotation.z=f*(k==='clap'?.49*(1+cos(u*PI*8)):k==='hug'?.51:.16*wave))
   if(k==='scratch')b.right.rotation.x+=.48*f*wave
   break
  case 'pounce':rig.position.y=.26*Math.max(0,-wave)*f;rig.rotation.x=.29*wave*f;break
  case 'chirp':case 'flight':case 'flutter':case 'mimic':
   b.left.rotation.z=-(b.right.rotation.z=f*(.96+.78*sin(t*21)));b.head.rotation.x=f*wave*.23;break
  case 'whisper':b.head.rotation.z=-f*.62;b.head.rotation.y=f*1.3;break
  case 'dismiss':b.head.rotation.y=f*1.18;break
  case 'lookup':b.head.rotation.x=-f*.58;break
  case 'roar':case 'stretch':case 'chin':case 'nap':case 'bow':case 'sit':
   rig.position.y=-.048*f;rig.rotation.x=(k==='sit'?-.34:.24)*f
   b.head.rotation.x=f*(k==='roar'?-.63:k==='nap'?.51:.23)
   b.left.rotation.x=b.right.rotation.x=-1.15*f;b.tail.rotation.y=wave*f*.69;break
  case 'freeze':b.tail.rotation.y=b.head.rotation.x=0;break
  case 'rub':case 'confused':case 'tilt':b.head.rotation.z=f*(.36+.15*wave);break
  case 'wag':case 'fetch':b.tail.rotation.y=f*sin(t*16)*.92;break
  case 'climb':rig.rotation.x=-.51*f;break
  case 'inspect':b.head.rotation.x=f*.36;break
 }
}
