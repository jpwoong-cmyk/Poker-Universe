import {wrap,waterDistance,path,stepSize} from './trail.js'
export function advance(state,forward,side,dt,step){
 const scale=1.33*dt/Math.max(1,Math.hypot(forward,side))
 const s=state.s+forward*scale
 const offset=Math.max(-.94,Math.min(.94,state.offset+side*scale))
 const moved=Math.hypot(s-state.s,path(s)-path(state.s)+offset-state.offset)
 state.s=wrap(s);state.offset=offset
 state.distance+=moved
 state.stride+=moved
 if(state.stride>=stepSize){
  state.stride-=stepSize
  step(Math.abs(waterDistance(s))<3.85,Math.min(1,moved/scale))
 }
 return moved
}
