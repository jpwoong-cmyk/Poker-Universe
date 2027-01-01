// Run with Node 22.13+ from the repository root. Exercise the deployed handler
// against an in-memory session and insert, without sending network requests.
import {stripTypeScriptTypes} from 'node:module'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const live=readFileSync('plaza/plaza.js','utf8')
const options=vm.runInNewContext(live.match(/^const SPRITE_ITEMS=.*$/m)[0]+'\n'+live.slice(live.indexOf('const newCuts='),live.indexOf('window.PUPlazaIdentity='))+'\nstarterOptions')
const file='supabase/functions/poker-universe/poker-universe-character/index.ts'
const code=stripTypeScriptTypes(readFileSync(file,'utf8').replace(/^import postgres .+$/m,''))
let handler,stored
function tx([query],...args){
 if(query.startsWith('select u.id'))return [{id:1,username:'test'}]
 if(query.startsWith('insert into')){stored??=args[1];return []}
 if(query.startsWith('select appearance'))return [{appearance:stored}]
 throw Error(query)
}
tx.json=x=>x
vm.runInNewContext(code,{crypto,Response,TextEncoder,postgres:()=>({begin:fn=>fn(tx)}),Deno:{env:{get:()=> 'local'},serve:fn=>{handler=fn}}})
async function create(appearance,session='a'.repeat(64)){
 stored=null
 const req=new Request('http://localhost',{method:'POST',headers:{'x-pu-session':session},body:JSON.stringify({action:'create',appearance})})
 const res=await handler(req)
 if(res.ok)assert.deepEqual((await res.json()).appearance,appearance)
 else assert.equal(stored,null)
 return res.status
}
let count=0
for(const build of ['broad','slim']){
 const opts=options(build)
 const legacy={build,...Object.fromEntries(['body','hair','top','bottom','shoes'].map(k=>[k,opts[k][0].id]))}
 assert.equal(await create(legacy),200)
 for(const hair of opts.hair)for(const eyes of opts.eyes)for(const body of opts.body){
  assert.equal(await create({...legacy,hair:hair.id,eyes:eyes.id,body:body.id}),200)
  count++
 }
 for(const hair of options(build==='slim'?'broad':'slim').hair.slice(4))
  assert.equal(await create({...legacy,hair:hair.id}),400)
 for(const bad of [{eyes:null},{eyes:[]},{eyes:'missing'},{eyes:'classic',aura:'paid'},{build:'unknown'},{top:undefined},{hair:'missing'}])
  assert.equal(await create({...legacy,...bad}),400)
 assert.equal(await create(legacy,''),401)
}
assert.equal(count,224)
console.log('PASS · 224 starter looks, legacy saves, wrong sets, malformed looks and missing session')
