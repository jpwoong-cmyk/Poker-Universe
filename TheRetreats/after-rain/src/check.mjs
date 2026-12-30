import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as cpu from '../cpu.js'
import {PerspectiveCamera,Matrix4} from 'three'
const buf=fs.readFileSync('../loft.bin')
let f=new Float32Array(buf.buffer,buf.byteOffset,buf.byteLength/4)
assert.equal(f.length%15,0);assert(f.every(Number.isFinite))
for(let i=3;i<f.length;i+=5)assert(f[i]>=0&&f[i+1]>=0&&f[i]<=1&&f[i+1]<=1)
const wasm=(await WebAssembly.instantiate(fs.readFileSync('../view.wasm'),{env:{abort:()=>{throw Error()}}})).instance.exports
const c=new PerspectiveCamera(64,1.6,.045,180);c.position.set(1.5,1.43,2.43);c.rotation.set(-.14,.438,0,'YXZ');c.updateMatrixWorld()
let m=new Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse).elements
for(let {draw,memory} of [wasm,cpu]){
 memory.grow(70)
 let B=memory.buffer
 new Float32Array(B,65536,12).set([m[0],m[1],m[3],m[4],m[5],m[7],m[8],m[9],m[11],m[12],m[13],m[15]])
 new Float32Array(B,72000,f.length).set(f)
 new Uint32Array(B,70000,16).fill(0xffffffff)
 draw(65536,72000,f.length/5,3350000,400,250,70000,4,4)
 let filled=new Uint32Array(B,3350000,100000).filter(x=>x>0).length
 assert(filled>50000&&filled<99000)
 console.log(f.length/15,'triangles,',filled,'covered pixels')
}
for(let file of ['on.webp','off.webp','rain.mp3','mark.png','app.js'])assert(fs.statSync('../'+file).size>10000)
// The two records can be uploaded separately after the web build.
for(const name of ['track-1.wav','track-2.wav']){
 const path='../'+name
 if(!fs.existsSync(path))continue
 const fd=fs.openSync(path,'r'),header=Buffer.alloc(12)
 try { fs.readSync(fd,header,0,12,0) } finally { fs.closeSync(fd) }
 assert.equal(header.toString('ascii',0,4),'RIFF',name+' needs a WAV header')
 assert.equal(header.toString('ascii',8,12),'WAVE',name+' must be a WAV file')
}

import {rainfall} from './rain.js'
assert(fs.statSync('../minato.webp').size>100000)
const {advance,small,runs}=rainfall()
const initial=runs.map(b=>b.y)
const panes=[[-3.8,-2.067],[-2.012,.321],[.44,2.055],[2.108,3.81]]
let recycled=0
for(let i=1;i<=900;i++){
 advance(1/30,i/30)
 for(const [j,b] of runs.entries()){
  assert(b.r>=.0045&&b.r<=.017&&b.path.length<=48)
  assert(b.x>=panes[b.i][0]&&b.x<=panes[b.i][1]&&b.y>=.08&&b.y<=2.94)
  if(b.y>initial[j])recycled++
  initial[j]=b.y
 }
}
assert(recycled>0&&small.some(d=>d.until>30))
console.log(small.length,'beads,',runs.length,'rivulets,',recycled,'completed runs in 30 seconds')
