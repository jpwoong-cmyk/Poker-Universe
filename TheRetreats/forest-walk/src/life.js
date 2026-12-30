import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {ground,terrain,waterDistance,path,wrap} from './trail.js'
import {seed} from './trees.js'

// A red squirrel, built in metres. The spine straightens when it stops to listen.
function squirrel(){
 const root=new T.Group(),body=new T.Group(),tail=new T.Group(),head=new T.Group(),paws=new T.Group()
 root.add(body,tail);body.add(head,paws)
 head.position.set(.107,.105,0)
 body.position.y=.084
 tail.position.set(-.09,.1,0)
 const fur=new T.MeshStandardMaterial({vertexColors:true,roughness:.93})
 // Match the display-referred forest pass before the mist composite.
 fur.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <colorspace_fragment>', 'gl_FragColor=sRGBTransferOETF(gl_FragColor);')
 }
 const parts=new Map(),rand=seed(171)
 function shape(parent,x,y,z,w,h,d,color,angle=0){
  const g=new T.SphereGeometry(1,14,10).scale(w,h,d).rotateZ(angle).translate(x,y,z)
  let a=[],c=new T.Color(color)
  for(let i=0;i<g.attributes.position.count;i++)a.push(...c.clone().multiplyScalar(.81+rand()*.36).toArray())
  g.setAttribute('color',new T.Float32BufferAttribute(a,3))
  if(!parts.has(parent))parts.set(parent,[])
  parts.get(parent).push(g)
 }
 const red=0x97451b,rust=0xb46530,cream=0xedd7a4
 shape(body,0,.05,0,.129,.069,.059,red,.37)
 shape(body,.037,.024,0,.085,.05,.046,cream,.41)
 shape(head,0,0,0,.061,.05,.051,rust)
 shape(head,.042,-.012,0,.043,.026,.033,cream)
 shape(head,.08,-.005,0,.009,.007,.01,0x271615)
 for(const i of [-1,1]){
  shape(head,-.026,.049,.028*i,.017,.036,.013,red,.21)
  shape(head,-.02,.052,.035*i,.01,.023,.007,0x582d24,.21)
  shape(head,.027,.009,.044*i,.011,.012,.008,0x130904)
  shape(head,.031,.013,.051*i,.003,.003,.002,0xffffff)
  shape(root,-.047,.078,i*.04,.049,.072,.037,rust,.62)
  shape(root,-.022,.018,i*.047,.056,.014,.016,0x622914)
  shape(paws,.086,-.022,i*.029,.018,.064,.015,rust,.25)
  shape(paws,.111,-.077,i*.03,.028,.01,.011,0x542613)
 }
 const spine=new T.CatmullRomCurve3([[0,0],[-.107,.035],[-.156,.16],[-.124,.283],[-.036,.334],[.035,.302]].map(([x,y])=>new T.Vector3(x,y,0)))
 for(let j=0;j<26;j++){
  let t=j/26,v=spine.getPoint(t),r=.013+.051*Math.sin(t*Math.PI)**.65
  shape(tail,v.x,v.y,0,r,r,r*.79,t>.86?0xd48a52:0x8b3919)
  for(let n=0;n<8;n++){
   const a=rand()*Math.PI*2
   shape(tail,v.x+Math.cos(a)*r*.88,v.y,Math.sin(a)*r*.74,.005,.022,.006,rand()<.4?rust:0x6b2e15,t*2.7-1.25)
  }
 }
 for(const [group,shapes] of parts)group.add(new T.Mesh(mergeGeometries(shapes),fur))
 const shadow=new T.Mesh(new T.CircleGeometry(.19,28),new T.MeshBasicMaterial({color:0x1b1006,transparent:true,opacity:.44,depthWrite:false}))
 shadow.rotation.x=-Math.PI/2;shadow.scale.y=.51;root.add(shadow)
 return {root,pose(t,sit,hop){
  body.rotation.z=sit*.89+hop*.22
  paws.rotation.z=sit*1.04
  head.rotation.z=-body.rotation.z+.066*Math.sin(t*7)
  head.rotation.y=sit*Math.sin(t*4)*.73
  tail.rotation.z=(1-sit)*.98+.115*Math.sin(t*8)
  shadow.position.y=.012-hop*.103
 }}
}
export function wildlife(scene,texture){
 const sq=squirrel(),obj=sq.root
 obj.visible=false;scene.add(obj,new T.HemisphereLight(0xffebca,0xa37b5a,1.83))
 const rim=new T.DirectionalLight(0xffdfa5,2.1)
 rim.position.set(.3,.7,-1);scene.add(rim)
 const fall=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:texture,alphaTest:.4,side:T.DoubleSide}),125)
 const r=seed(1722),dummy=new T.Object3D(),leaves=[]
 for(let i=0;i<fall.count;i++){
  leaves.push({x:r()*14-7,z:r()*22.4,v:.39+r()*.49,phase:r()*7,w:.072+.105*r()})
  fall.setColorAt(i,new T.Color().setHSL(.018+.086*r(),.88,.44+.26*r()))
 }
 fall.frustumCulled=false;scene.add(fall)
 let next=3+Math.random()*4,at=0,side=1,begin=0
 return function update(s,t,heading,reduce){
  fall.visible=!reduce
  if(!reduce){
   leaves.forEach(({x,z,v,phase,w},i)=>{
    let along=z+22.4*Math.round((s-z)/22.4),a=phase+t*v*3.1,h=7-((phase+t*v)%7)
    let px=x+path(along)+.56*Math.sin(a)+Math.cos(.88*t+along)*.68
    dummy.position.set(px,ground(along)+h,-along+.41*Math.cos(a*.79))
    dummy.rotation.set(1+.65*Math.sin(a),a*1.4,.76*Math.sin(a*.84))
    dummy.scale.setScalar(w*Math.min(1,h*4,(7-h)*3,(11.2-Math.abs(along-s))*.8))
    dummy.updateMatrix();fall.setMatrixAt(i,dummy.matrix)
   })
   fall.instanceMatrix.needsUpdate=true
  }
  if(!obj.visible&&t>next){
   const dir=Math.cos(heading)>0?1:-1
   at=s+dir*(4.3+Math.random()*1.6)
   if(Math.abs(waterDistance(at))<4.7||Math.abs(Math.cos(heading))<.66)return
   obj.visible=true;begin=t;side=Math.random()<.5?1:-1
  }
  if(!obj.visible)return
  const time=t-begin,d=wrap(at-s),u=time<1.3?time/1.3*2.88:2.88+Math.max(0,time-3.24)*2.76
  const sit=T.MathUtils.smoothstep(time,1.24,1.52)*(1-T.MathUtils.smoothstep(time,3,3.28))
  const hop=(1-sit)*Math.abs(Math.sin(u*Math.PI/.72))
  const x=path(at)+side*(3.6-u)
  obj.rotation.y=(side>0?Math.PI:0)+.13*Math.sin(time)+sit*.4
  obj.position.set(x,terrain(x,at)+hop*.103,-s-d)
  obj.scale.setScalar(1.17*T.MathUtils.smoothstep(Math.min(u,7.2-u),0,.78))
  sq.pose(time,sit,hop)
  if(u>=7.2){obj.visible=false;next=t+31+Math.random()*85}
 }
}
