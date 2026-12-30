import {test} from 'node:test'
import assert from 'node:assert/strict'
import {grove} from '../src/grove.js'
import {scatter} from '../src/litter.js'
import {length,deck,path,waterDistance} from '../src/trail.js'

test('trunks clear the walking lane and branch meshes have finite positions',()=>{
 let count=0
 function inspect(kind,p,u,v,c){
  if(!Number.isFinite(p.x+p.y+p.z+u+v+c[0]+c[1]+c[2]))assert.fail('non-finite vertex')
  count++
 }
 for(let s=0;s<length;s+=8){
  const trees=grove(s,inspect,()=>{})
  for(const [x,z,r] of trees)assert.ok(Math.abs(x-path(z))-r*1.85>1.2)
 }
 assert.ok(count>0)
 assert.equal(count%3,0)
})
test('folded litter sits above the planks and accumulates on the verge',()=>{
 let verge=0,tread=0,timber=0
 const seen=new Set()
 function leaf(kind,p){
  if(seen.has(p))return
  seen.add(p)
  const z=-p.z
  if(Math.abs(waterDistance(z))<3.68){
   assert.ok(p.y>deck(z))
   timber++
  }else if(Math.abs(p.x-path(z))<.8)tread++
  else verge++
 }
 for(let s=0;s<length;s+=8)scatter(s,leaf)
 assert.ok(timber>0&&tread>0&&verge>tread*2)
})
