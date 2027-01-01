import vm from 'node:vm'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
process.chdir(path.dirname(fileURLToPath(import.meta.url)))
// Geometry and data regression checks. No browser, GL driver, account or network required.
import { build } from 'esbuild'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
// Regenerated binary assets must match the byte counts checked during download.
for(const [src,file] of [['scene.js','cast.bin'],['scene.js','styles.bin'],['scene.js','companions.bin'],['software.js','soft.wasm']]){
 const size=readFileSync('../'+file).byteLength
 assert.ok(readFileSync(src,'utf8').includes(`readAsset('${file}',${size})`),`Update ${file} byte count in ${src} to ${size}`)
}
const ctx=new Proxy({}, {get:(t,k)=>t[k]||(()=>ctx)})
ctx.canvas=ctx;ctx.measureText=()=>({width:180})
Object.assign(globalThis,{window:{},matchMedia:()=>({matches:false}),document:{baseURI:'https://example.org/',getElementById:()=>ctx,createElement:()=>ctx,createElementNS:()=>ctx,querySelector:()=>ctx}, Image:class {},devicePixelRatio:2})
const live=readFileSync('../../plaza.js','utf8').split('\n')
const cut=(a,b)=>live.slice(a-1,b).join('\n')+'\n'
const defs=vm.runInNewContext(readFileSync('../../cosmetic-catalog.js','utf8')+'\n'+cut(6,6)+cut(8,8)+cut(10,21)+cut(30,30)+cut(32,34)+cut(41,41)+cut(110,121)+cut(132,132)+cut(166,241)+cut(live.findIndex(l=>l.startsWith('function randomArt('))+1,live.findIndex(l=>l.startsWith('function makeVisitor(')))+
'({tiles,objects,npcs,stations,zoneById,staff:npcStyle,styles:Array.from({length:10},(_,i)=>randomArt(i)),CATALOG,seats,defaults,valid})',{window:{}})
globalThis.defs=defs
const source=readFileSync('scene.js','utf8').split('return {ready:init()')[0]
const test=`
const {assert}=globalThis
parse(globalThis.models)
parse(globalThis.heads)
parse(globalThis.pets)
const {npcs,styles,seats,defaults}=api
assert.equal(tiles.size,2639)
assert.equal(objects.length,102)
assert.equal(npcs.length,10)
assert.equal(styles.length,10)
assert.equal(seats.length,54)
assert.equal(CATALOG.length,85)
for(const c of styles)for(const [slot,id] of Object.entries(c.look)){
 if(id)assert(CATALOG.some(i=>i.id===id&&i.slot===slot&&(i.build==='all'||i.build===c.build)),id)
}
for(const art of [...styles,...Object.values(api.staff)])human(1,2,art)
const startLook=build=>({build,look:{...defaults[build],held:'held-deck'}})
let combinations=0
for(const build of ['broad','slim']){
 const opts=globalThis.starters(build)
 assert.equal(opts.hair.length,7)
 assert.equal(opts.eyes.length,8)
 for(const hair of opts.hair)for(const eye of opts.eyes){
  const L={...api.defaults[build],hair:hair.id,eyes:eye.id}
  const layers=headLayers(build==='slim',L)
  if(opts.hair.indexOf(hair)>=4)assert(layers.some(l=>l.name===hair.id))
  if(eye.id!=='classic')assert(layers.some(l=>l.name==='eyes-'+eye.id))
  for(const {name} of layers){
   const part=parts[name]
   assert(part&&part.ids.length&&part.g.attributes.position.array.every(Number.isFinite))
  }
  const model=human(0,0,{build,look:L})
  assert(model.bones.head.geometry.attributes.position===parts[layers[0].name].g.attributes.position)
  model.root.removeFromParent()
  combinations++
 }
}
assert.equal(combinations,112)
assert(!headLayers(true,{hair:'hair-buns',headwear:'cap-white'}).some(l=>l.name==='topknots'))
assert.equal(headLayers(false,{hair:'hair-short'})[0].name,'head')
console.log('PASS · 112 hair and eye combinations, legacy head and hat fit')
let count=0
for(const build of ['broad','slim']){
 const a=startLook(build)

 assert.equal(visibleHeld(a.look),'held-deck')
 for(const bag of ['bag-harvest','bag-satchel']){
  assert.equal(visibleHeld({...a.look,bag}),'')
  assert.equal(visibleHeld({...a.look,bag,held:'held-teddy'}),'held-teddy')
 }
 for(const entry of CATALOG.filter(i=>i.build==='all'||i.build===build)){
  count++
  let set=startLook(build);set.look[entry.slot]=entry.id
  const n=human(0,0,set)
  if(entry.slot==='pet')kitten(entry.id)
  if(entry.slot==='aura')aura(entry.id)
  n.sit=true;animate(n,1,1);n.root.updateMatrixWorld()
  let foot=n.bones.knee1.children[0]
  assert(foot.getWorldPosition(V()).z>.18)
  assert(foot.getWorldPosition(V()).y<.75)
  n.root.removeFromParent();
 }
}
R={shadowMap:{},setSize(){},setPixelRatio(){},capabilities:{getMaxAnisotropy:()=>16}}
api.plazaTagline=['Fifty 2','Test']
art();booths();furnishings()
const surrounds=ceiling.children.filter(o=>o.geometry?.type==="CylinderGeometry" && o.material.map)
assert.equal(surrounds.length,1)
const cityRing=surrounds[0].geometry.parameters
assert.equal(cityRing.thetaLength,Math.PI*2)
assert.ok(cityRing.radiusTop>Math.hypot(32,24))
assert.deepEqual([0,38,47,83,96,271].map(shower),[0,0,1,1,0,1])
// The skyline masks the same dome through both the windows and roof.
const skies=ceiling.children.filter(o=>o.geometry?.type==='SphereGeometry'&&o.material.uniforms?.wet)
assert.equal(skies.length,1)
assert.ok(skies[0].geometry.parameters.radius>Math.hypot(cityRing.radiusTop,cityRing.height/2))
assert.ok(skies[0].position.equals(surrounds[0].position))
assert.ok(surrounds[0].material.alphaTest>0)
const panes=ceiling.children.filter(o=>o.material?.uniforms?.wet&&o.material.transparent)
assert.equal(panes.length,1)
assert.equal(panes[0].geometry.attributes.position.count,15*4)
assert.ok(panes[0].material.transparent)
assert.equal(panes[0].material.depthWrite,false)
assert.equal(skies[0].material.uniforms,panes[0].material.uniforms)
const clearTint=surrounds[0].material.color.clone()
weather(55,shower(55),1)
assert.ok(surrounds[0].material.color.b<clearTint.b)
assert.equal(panes[0].material.uniforms.wet.value,1)
// The two arcade screens face opposite ways. Check their live approach tiles before batching meshes.
const terminals=objects.filter(o=>o.type==='nine')
assert.equal(terminals.length,2)
for(const o of terminals){
 const x=o.x+o.w/2,z=o.y+o.d/2
 const cabinet=architecture.children.find(c=>c.position.x===x&&c.position.z===z)
 assert.equal(Math.sign(Math.cos(cabinet.rotation.y)),o.frontY,o.machine+' screen faces away from player')
 assert(api.valid(Math.floor(x-.5),Math.floor(z+2*o.frontY)),o.machine+' approach blocked')
}
bake(architecture);stone()
const petStation=objects.find(o=>o.robot)
assert.equal(petStation.name,'PETS')
assert.equal(objects.filter(o=>o.type==='capsule'&&!o.robot).length,2)
const petIds=['robot-cat','robot-dog','robot-rabbit','robot-hamster','robot-bear','robot-parrot','robot-tiger']
for(let i=0;i<8;i++){
 const pet=showPet(2.5+i*5,false)
 assert.equal(pet.name,petIds[i%7])
 assert.ok(pet.visible && pet.geometry.attributes.position.count>100)
 assert.equal(pet.parent.children.filter(m=>m.userData.dynamic&&m.visible).length,1)
 assert.equal(pet.material.uniforms.level.value,1)
}
assert.equal(showPet(5,false).material.uniforms.level.value,0)
assert.equal(showPet(5,true).material.uniforms.level.value,1)
for(const [w,h] of [[1440,900],[390,844],[320,740],[844,390]]){
 Object.assign(world,{clientWidth:w,clientHeight:h,width:w*2,height:h*2})
 resize()
 for(let mode of ['performance','max','balanced','high','auto']){
  apply(mode)
  assert.equal(R.shadowMap.enabled,!!quality.shadow)
  if(mode==='max'){
   assert.equal(sun.shadow.mapSize.width,2048)
   assert.equal(rt.width,Math.round(w*2*.78))
   assert.equal(quality.interval,1)
  }
 }
}
console.log('PASS · 85 items, '+count+' build combinations, 10 visitors, 10 hosts, 54 seats, 20 quality and viewport pairs')
}
window.mountPlaza(globalThis.defs)
`
const starterSource=live.slice(live.findIndex(l=>l.startsWith('const newCuts=')),live.findIndex(l=>l.startsWith('window.PUPlazaIdentity='))).join('\n')
globalThis.starters=vm.runInNewContext(cut(30,30)+starterSource+'\nstarterOptions')
globalThis.pets=Uint8Array.from(readFileSync('../companions.bin')).buffer
globalThis.heads=Uint8Array.from(readFileSync('../styles.bin')).buffer
globalThis.assert=assert; globalThis.models=Uint8Array.from(readFileSync('../cast.bin')).buffer
const {outputFiles}=await build({stdin:{contents:source+test,resolveDir:process.cwd()},write:false,bundle:true,platform:'node',format:'esm'})
try{await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))}catch(e){console.error(e.message,e.stack.split('\n').slice(1,4).map(a=>a.slice(-24)));process.exitCode=1}
