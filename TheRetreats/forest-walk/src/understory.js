import * as T from 'three'
import {seed} from './trees.js'
import {path,terrain,waterDistance,bench} from './trail.js'

// Young beeches, clumps of wood grass and fallen twigs break up the
// transition between the compressed footpath and deep litter.
export function understory(start,vert,cluster){
 const r=seed(start*293+38),V=(x,y,z)=>new T.Vector3(x,y,z)
 const offset=(a,w,y)=>V(Math.cos(a)*w,y,Math.sin(a)*w)
 function stick(p,q,w){
  const d=q.clone().sub(p).normalize()
  for(const axis of [V(1,0,0),V(0,1,0)]){
   const a=axis.cross(d).normalize().multiplyScalar(w)
   const u=p.clone().add(a),v=p.clone().sub(a),x=q.clone().addScaledVector(a,.55),y=q.clone().addScaledVector(a,-.55)
   for(const z of [u,v,x,x,v,y])vert('tree',z,0,0,[.77,.68,.58])
  }
 }
 for(let j=0;j<160;j++){
  const s=start+8*r(),sign=r()>.5?1:-1
  const x=path(s)+sign*(j<9?3+6*r():j<46?.41+2*r():1.47+4.4*r()**2)
  if(Math.abs(waterDistance(s))<3.47||Math.abs(s-bench)<1.57&&x>path(s)&&x<path(s)+3.38)continue
  const p=V(x,terrain(x,s)-.013,-s)
  const a=r()*6.28
  if(j<9){
   const h=.8+r()*1.72
   let q=p
   for(let i=1;i<=4;i++){
    let tip=p.clone().add(offset(a,.18*i,h*i*.25)),az=a+2.4*i
    stick(q,tip,.024)
    const end=q.clone().add(offset(az,.34+r()*.32,.27+r()*.23))
    stick(q,end,.013)
    const w=.91+r()*.49,l=.73+r()*.48,b=.87+r()*.56
    cluster('twig',end,w,l,az-1.55,b,[.91,.83,.46])
    cluster('twig',end,w*.87,l*.76,az-.27,b-.26,[.99,.76,.44])
    cluster('twig',tip,.95,.79,az+.26,1.25,[.92,.88,.53])
    q=tip
   }
  }else if(j<46){
   const w=.07+.27*r(),mid=p.clone().add(offset(a,w,0))
   p.y+=.022;mid.y=terrain(mid.x,-mid.z)+.009
   stick(p,mid,.01)
   const end=mid.clone().add(offset(a+.32,w*.78,0))
   end.y=terrain(end.x,-end.z)
   stick(mid,end,.007)
   stick(mid,mid.clone().add(offset(a-.56,w*.36,.014)),.004)
  }else{
   const h=.05+r()**2*.32,warm=r()
   for(let i=0;i<14;i++){
    const theta=a+i*2.4,l=h*(.47+.84*r())
    const start=p.clone().add(offset(theta,r()*.059,-.016))
    const end=start.clone().add(offset(theta,l*r(),l*(.58+r()*.5)))
    const side=offset(theta+1.57,.004+r()*.009,0)
    const mid=start.clone().lerp(end,.55).add(V(0,l*.24,0))
    const left=start.clone().add(side),right=start.clone().sub(side)
    const m=mid.clone().addScaledVector(side,.63),n=mid.clone().addScaledVector(side,-.63)
    for(const pt of [left,right,m,m,right,n,m,n,end]){
     const lum=(pt===end?1.26:pt===m||pt===n?.83:.35)
     vert('grass',pt,0,pt===end?1:0,[lum*(.32+warm*.24),lum*.47,lum*.146])
    }
   }
  }
 }
}


// Keep the base fixed in the soil and let the tips bend back down.
export function fern(vert,p,size,angle){
 const count=size>.58?10:6
 for(let j=0;j<count;j++){
  const a=j*2.4+angle,dx=Math.cos(a),dz=Math.sin(a)
  const reach=size*(.28+.35*(j/count))
  const lift=size*(.43+.3*Math.sin(a*1.72)**2-.17*j/count)
  const w=size*.14
  let prev
  for(const t of [0,.33,.68,1]){
   const d=reach*t**1.28
   const y=p.y+lift*(1.62*t-1.21*t*t*(.52+j/count*.71))
   const points=[-1,1].map(sign=>({x:p.x+dx*d+sign*dz*w,y:y+sign*w*.24*Math.sin(a),z:p.z+dz*d-sign*dx*w}))
   const light=.37+.67*t
   const pair=points.map((v,i)=>[v,i,t,[.88*light,.91*light,.76*light]])
   if(prev)for(const pt of [prev[0],prev[1],pair[1],pair[1],pair[0],prev[0]])vert('fern',...pt)
   prev=pair
  }
 }
}
