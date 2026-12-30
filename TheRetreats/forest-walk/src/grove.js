import * as T from 'three'
import {seed} from './trees.js'
import {terrain,path,bench,waterDistance} from './trail.js'

const V=(...p)=>new T.Vector3(...p),tau=2*Math.PI
const side=(a,l,h)=>V(Math.cos(a)*l,h,Math.sin(a)*l)
const tint=(c,g)=>c.map(v=>v*g)

// Parallel-transport a fluted cross section along the centreline. Each ring
// is shared by both adjoining spans, including on the inside of a bend.
function limb(vert,points,radii,n,phase,tone,root=false){
 let axis,previous,along=0
 for(let j=0;j<points.length;j++){
  const p=points[j],r=radii[j]
  const tangent=points[Math.min(j+1,points.length-1)].clone().sub(points[Math.max(0,j-1)]).normalize()
  if(!axis)axis=Math.abs(tangent.y)>.8?V(1,0,0):V(0,1,0)
  axis.addScaledVector(tangent,-axis.dot(tangent)).normalize()
  const normal=tangent.clone().cross(axis),ring=[]
  if(j)along+=points[j-1].distanceTo(p)
  for(let i=0;i<=n;i++){
   const a=tau*i/n,theta=a+phase+along*.23
   const d=axis.clone().multiplyScalar(Math.cos(a)).addScaledVector(normal,Math.sin(a))
   const rib=.52*Math.sin(3*theta)+.28*Math.cos(5*theta)+.2*Math.cos(8*theta)
   const flare=root?Math.exp(-along*1.83):0
   const v=p.clone().addScaledVector(d,r*(1+rib*(.115+.49*flare)))
   const diffuse=.88+.18*d.y+.16*d.x-.23*d.z+.1*rib-.26*flare
   ring.push([v,i/n+phase,along/Math.max(.95,radii[0]*6.1)+phase,tint(tone,diffuse)])
   if(i&&j){
    for(const q of [previous[i-1],previous[i],ring[i],previous[i-1],ring[i],ring[i-1]])vert('tree',...q)
   }
  }
  previous=ring
 }
}

export function grove(start,vert,cluster){
 const roots=[],pick=seed(4847+start*957)
 function plant(x,s,size,near){
  const r=seed(1+Math.floor((x+35)*8509+s*14893))
  roots.push([x,s,size])
  const base=V(x,terrain(x,s),-s),theta=tau*r(),lean=(r()-.5)*2
  const h=7+r()*7,phase=r()*8,val=.84+.37*r()
  const bark=tint([1.04,1.015,.994],val)
  const color=[[.89,.48,.33],[1.06,.83,.56],[.86,1.14,.69],[.96,.64,.36],[1.05,.88,.52],[.94,.69,.47]][Math.floor(6*r())]
  const trunk=[],radii=[]
  const forkHeight=1.95+r()*2.31
  const heights=[-.29,.036,.32,.78,1.36,forkHeight]
  for(let j=1;j<=5;j++)heights.push(forkHeight+(h-forkHeight)*j/5)
  for(let y of heights){
   const t=Math.max(y,0)/h
   const p=base.clone().add(side(theta,lean*t*1.85,y))
   p.add(side(theta+1.5,t*(.62*Math.sin(t*7+theta)+r()*.33)+.086*Math.sin(y*.63),0))
   trunk.push(p)
   radii.push(size*(.97-.84*t+.78*Math.exp(-Math.max(0,y)*3.3))*(y>forkHeight?.82:1))
  }
  limb(vert,trunk,radii,near?14:7,phase,bark,true)
  if(near)for(let j=0;j<7;j++){
   const a=theta+j*tau/7+r()*.46,l=size*(2.1+2.4*r())
   const line=[base.clone().add(side(a,size*.42,size*.97))]
   for(let v of [.32,.65,1]){
    const q=base.clone().add(side(a+.32*v*Math.sin(v*6+theta),l*v,0))
    q.y=terrain(q.x,-q.z)+size*(.27-.37*v)
    line.push(q)
   }
   limb(vert,line,[.54,.42,.18,.028].map(n=>size*n),6,phase,bark)
  }
  // A fork, secondary boughs and slender, drooping terminal shoots.
  const count=near?8:5
  for(let j=0;j<count;j++){
   const i=5+Math.floor(j*5/count),angle=theta+j*2.4+r()*.7
   const p=trunk[i],fork=j===0
   const reach=(fork?2.1:1.12)+r()*2
   const rise=fork?2.3+2.2*r():.45+r()*1.58
   const width=radii[i]*(fork?.74:.35+.19*r())
   const line=[p]
   for(const t of [.27,.52,.77,1]){
    line.push(p.clone().add(side(angle+.43*(r()-.5),t*reach,rise*t+.38*Math.sin(t*5+r()))))
   }
   limb(vert,line,[width,width*.81,width*.58,width*.32,.012],near?6:4,phase,bark)
   const c=tint(color,.66+r()*.54)
   const end=line[4]
   cluster('canopy',end.clone().add(V(0,-.56,0)),3.04+r(),2.29+r(),angle+.42,.4+r()*1.1,c)
   cluster('canopy',line[3],3.05+r(),3.18,angle+1.42,-.63-r()*.95,c)
   if(!near&&j>0)continue
   for(let k=0;k<3;k++){
    const a=angle+(k%2===0?.92:-.94)+r()*.46
    const from=line[1+k],mid=from.clone().add(side(a,.5+r()*.7,.16+r()*.65))
    const stop=mid.clone().add(side(a-.48,.5+r()*.73,r()*.56-.42))
    if(stop.y<2.43&&Math.abs(stop.x-path(-stop.z))<1.7)stop.y=2.43
    const branch=Math.min(.055,width*.4)
    limb(vert,[from,mid,stop],[branch,branch*.54,.006],4,phase,bark)
    cluster('twig',mid,1.65+r()*.92,1.32+r()*.92,a-Math.PI/2,1.27+r()*.9,tint(c,.8+.4*r()))
    cluster('twig',stop,1.32+r()*1.26,1.02+r()*.67,a-.32,1.01+r()*1.34,c)
   }
  }
 }
 for(const sign of [-1,1])for(let i=0;i<13;i++){
  const s=start+8*pick(),dx=i<2?2.85+pick()*1.67:4.8+pick()*16
  const x=path(s)+sign*dx,size=(i===0?.28:.103)+pick()**1.55*.35
  if(Math.abs(waterDistance(s))<3.3||sign===1&&Math.abs(s-bench)<2.3&&i<2)continue
  if(roots.some(([X,S,R])=>Math.hypot(X-x,S-s)<size+R+.93))continue
  plant(x,s,size,dx<6.9)
 }
 return roots
}
