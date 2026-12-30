import {test} from 'node:test'
import assert from 'node:assert/strict'
import {path,bearing,ground,length,stepSize,bridge,waterDistance} from '../src/trail.js'
import {advance} from '../src/move.js'
function walk(fps,sign){
 const state={s:0,offset:0,stride:0,distance:0},steps=[]
 for(let i=0;i<fps*90;i++){
  advance(state,sign,0,1/fps,timber=>steps.push(timber))
 }
 assert.ok(steps.filter(Boolean).length>=10)
 assert.ok(steps.filter(Boolean).length<=12)
 assert.equal(steps.length,Math.floor(state.distance/stepSize))
 return steps.length
}
test('footfalls follow travel in either direction, independent of frame rate',()=>{
 for(const sign of [1,-1])assert.equal(walk(30,sign),walk(90,sign))
})
test('no extra crunches when idle or pushing against a rail',()=>{
 const state={s:bridge,offset:.94,stride:.67,distance:0}
 for(const side of [0,1])for(let i=0;i<120;i++)advance(state,0,side,1/60,assert.fail)
 assert.equal(state.distance,0)
})
test('the loop joins without a camera jump',()=>{
 for(const fn of [path,bearing,ground,waterDistance])assert.ok(Math.abs(fn(-length/2)-fn(length/2))<1e-7)
})
