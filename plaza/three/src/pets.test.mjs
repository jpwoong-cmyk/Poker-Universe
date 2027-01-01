// Standalone animation contract. No WebGL, API, timer or payment calls.
import assert from 'node:assert/strict'
import * as T from 'three'
import {posePet,roles,social} from './companions.js'
function actor(species,x){
 const root=new T.Group(),pet=new T.Group(),body=new T.Group()
 root.position.x=x
 const bones=Object.fromEntries(['head','left','right','tail','card'].map(k=>[k,new T.Group()]))
 pet.userData.pet={rig:new T.Group(),bones,species,shadow:{},far:{}}
 return {pet,root,body,info:{n:{x,y:0},pet:{x,y:0}},offset:0}
}
const pets=['dog','cat','rabbit','hamster','bear','parrot','tiger']
const quiet=()=>{}
const run=(p,t,still=false)=>{
 posePet(p,t,.05,0,true,still)
 assert(p.pet.position.toArray().every(Number.isFinite))
 for(const bone of Object.values(p.pet.userData.pet.bones))assert(bone.quaternion.toArray().every(Number.isFinite))
}
for(const a of pets)for(const b of pets){
 const meet=social(),x=actor(a,0),y=actor(b,1)
 meet([x,y],1,false,false,quiet)
 assert.deepEqual([x.gesture.kind,y.gesture.kind],roles(a,b))
 for(const t of [1,1.4,2,2.9,3.2]){run(x,t);run(y,t)}
 assert.equal(x.root.position.x,0)
 assert.equal(y.root.position.x,1)
 meet([x,y],4,false,false,quiet)
 assert(!x.gesture&&!y.gesture)
 x.walking=y.walking=true
 meet([x,y],12,false,false,quiet)
 assert(!x.gesture&&!y.gesture)
 meet([x,y],47,false,false,quiet)
 assert(x.gesture&&y.gesture)
 y.root.position.x=7
 meet([x,y],47.1,false,false,quiet)
 assert(!x.gesture&&!y.gesture)
}
for(const [i,name] of pets.entries()){
 const p=actor(name,0),meet=social()
 meet([p],1,false,false,quiet)
 meet([p],15,false,false,quiet)
 assert.equal(p.gesture.kind,['fetch','rub','nap','climb','hug','whisper','chin'][i])
 run(p,16.5)
 if(name==='dog')assert(p.pet.userData.pet.bones.card.visible)
 p.walking=true
 meet([p],16.6,false,false,quiet)
 assert(!p.gesture)
 p.walking=false
 meet([p],35,false,false,quiet);run(p,36)
 if(name==='parrot'){
  assert.equal(p.gesture.kind,'flight')
  assert(p.pet.position.y>1.5)
 }
 meet([p],36.5,false,true,quiet);run(p,36.5,true)
 assert(!p.gesture)
}
for(const mobile of [true,false]){
 const crowd=Array.from({length:20},(_,i)=>actor(pets[i%7],i*.6)),meet=social()
 meet(crowd,1,mobile,false,quiet)
 assert.equal(crowd.filter(c=>c.gesture).length,mobile?4:6)
 meet(crowd,1.1,mobile,true,quiet)
 assert(crowd.every(p=>!p.gesture))
}
console.log('PASS · 49 encounter orders, 7 affection and idle cycles, distance, cooldown, concurrency, reduced motion')
