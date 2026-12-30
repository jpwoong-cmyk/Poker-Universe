import {path,terrain,waterDistance,deck} from './trail.js'
import {seed} from './trees.js'

// Accumulation lines drift inwards toward the tread. Set the corners on
// the local slope and lift the margins away from the vein.
const colors=[[.95,.26,.086],[.87,.46,.16],[.76,.34,.12],[.74,.21,.084],[.97,.68,.24],[.61,.35,.18],[.66,.44,.23],[.53,.27,.11]]
export function scatter(start,vert){
 const r=seed(518+start)
 for(let j=0;j<2120;j++){
  const s=start+8*r(),sign=r()<.5?-1:1
  const bridge=Math.abs(waterDistance(s))<3.85
  if(bridge&&j%11!==0)continue
  const offset=bridge?1.13*r()**.54:j%4===0?2.9*r():1.34+.24*Math.cos(s*1.58+sign*2)+.51*(r()+r()+r()-1.3)
  const x=path(s)+sign*offset,y=bridge?deck(s):terrain(x,s)
  const size=.054+r()**1.2*.135,angle=r()*6.2832
  const a=size*Math.cos(angle),b=size*Math.sin(angle)
  const curl=.05+r()**2*.22,h=.005+r()*.011
  const paint=colors[Math.floor(r()*colors.length)]
  const scale=.7+.55*r()
  const verts=[]
  for(let i=0;i<3;i++){
   const u=i*.5-.5
   for(let v of [-.5,.5]){
    const X=x+u*a-v*b,S=s+u*b+v*a
    const lift=(Math.abs(u)*curl*(.43+r())+.034*r())*size
    const Y=(bridge?deck(S)+.014:Math.max(y-.04,terrain(X,S)))+h+lift
    const shade=scale*(i===1?.76:1)*(v>0?1.1:.89)
    verts.push([{x:X,y:Y,z:-S},u+.5,v+.5,paint.map(c=>c*shade)])
   }
  }
  for(const k of [0,2,1,1,2,3,2,4,3,3,4,5])vert('leaf',...verts[k])
 }
}
