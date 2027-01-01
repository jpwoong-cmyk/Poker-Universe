// Run from repo root with Playwright and system Chromium. Static local renderer,
// no API traffic. PET_BASE points to a previous build's three JS files.
const {chromium}=require('playwright'),fs=require('node:fs'),vm=require('node:vm'),http=require('node:http')
const base=process.env.PET_BASE, read=p=>fs.readFileSync(p,'utf8')
const live=read('plaza/plaza.js').split('\n'),cut=(a,b)=>live.slice(a-1,b).join('\n')+'\n'
const catalog=read(base?base+'/cosmetic-catalog.js':'plaza/cosmetic-catalog.js')
const defs=vm.runInNewContext(catalog+'\n'+cut(6,6)+cut(8,8)+cut(10,21)+cut(30,30)+cut(32,34)+cut(41,41)+cut(110,121)+cut(132,132)+cut(166,241)+cut(live.findIndex(l=>l.startsWith('function randomArt('))+1,live.findIndex(l=>l.startsWith('function makeVisitor(')))+
'({tiles:[...tiles],objects,npcs,stations,zoneById,staff:npcStyle,styles:Array.from({length:10},(_,i)=>randomArt(i)),CATALOG,defaults})',{window:{}})
const html='<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;overflow:hidden}#scene,#world{width:100vw;height:100vh}#playerLabels{position:absolute;top:0}.plaza-label{position:absolute}</style><div id="world"><canvas id="scene"></canvas><div id="playerLabels"></div></div><img class="brand-logo" src="j.brand.png">'+
'fit graphics graphicsClose graphicsCurrent graphicsInfo graphicsOptions movePad plazaMusicBtn walkTarget'.split(' ').map(id=>'<div id="'+id+'"></div>').join('')+'<dialog id="graphicsDialog"></dialog><script src="plaza/cosmetic-catalog.js"></script><script src="plaza/robot-pets.js"></script><script src="plaza/three/view.js"></script>'
const server=http.createServer((req,res)=>{
 const path=req.url.slice(1).split('?')[0],file=base&&/\/(robot-pets|view)\.js$/.test(path)?base+'/'+path.split('/').pop():path
 if(path===''||file==='j.brand.png'||/^plaza\/[\w./-]+$/.test(path)&&!file.includes('..')&&fs.existsSync(file)){
 res.setHeader('Content-Type',path===''?'text/html':path.endsWith('.js')?'text/javascript':'application/octet-stream')
 res.end(path?fs.readFileSync(file):html)
 }else{res.writeHead(404);res.end()}
})
;(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-proxy-server','--no-sandbox',...(process.env.GL?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl']:['--disable-webgl']),'--disable-dev-shm-usage']})
 try{for(const phone of [false,true]){
 const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1366,height:768},hasTouch:phone,isMobile:phone})
 const errors=[];page.on('pageerror',e=>{console.error(e);errors.push(e)})
 page.on('console',m=>console.log(m.text().slice(0,130)));page.on('response',r=>{if(!r.ok())console.log(r.url(),r.status())})
 if(process.env.GL)await page.addInitScript(()=>{
  // Force the same WebGL path with SwiftShader for CI on CPU-only hosts.
  const get=WebGL2RenderingContext.prototype.getParameter
  WebGL2RenderingContext.prototype.getParameter=function(k){return k===37446?'CI WebGL':get.call(this,k)}
  const orig=HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext=function(type,opts){return orig.call(this,type,type==='webgl2'?{...opts,failIfMajorPerformanceCaveat:false}:opts)}
  localStorage.setItem('fifty2.plaza.graphics','performance')
 })
 await page.goto('http://127.0.0.1:'+server.address().port)
 const results=await page.evaluate(async defs=>{
  defs.tiles=new Map(defs.tiles);defs.points=[];defs.plazaTagline=['Fifty 2','Test'];defs.trophy=()=>null
  const render=window.mountPlaza(defs);await render.ready
  const ids=defs.CATALOG.filter(c=>c.pool==='robot').map(c=>c.id)
  const people=[],follow=[]
  for(let i=0;i<20;i++){
   const art=structuredClone(defs.styles[i%10]);art.look.pet=ids[i%ids.length]
   const n={name:'Player '+i,id:i+1,x:32,y:23,facing:'sw',walk:true,remote:!!i}
   people.push({n,art,me:i===0,visible:true,name:n.name,elevation:0})
   follow.push(PURobots.follower({valid:(x,y)=>defs.tiles.has(x+','+y),findPath:(x,y)=>[{x,y}],facingToward:()=> 'sw'}))
  }
  for(const n of defs.npcs)people.push({n,art:defs.staff[n.id],name:n.name,visible:true,elevation:0})
  for(let i=0;i<10;i++)people.push({n:{x:19+i*2.5,y:31,id:'npc'+i,facing:'s'},art:defs.styles[i],visible:true,name:'Visitor '+i,elevation:0})
  const gl=document.querySelector('#scene').getContext('webgl2')
  const start=performance.now(),samples=[];let prev=start,frame=0,measure=0
  while(true){
   await new Promise(requestAnimationFrame)
   const now=performance.now(),delta=(now-prev)*.001,t=(now-start)*.001
   if(++frame===16)measure=now;else if(frame>16)samples.push(1000*delta)
   prev=now
   for(let i=0;i<20;i++){
    const o=people[i],n=o.n
    n.x=i?32+(i%5-2)*1.56+.85*Math.sin(t*1.2+i):32+.65*Math.sin(t*.7)
    n.y=i?24.5+Math.floor(i/5)*1.65+.36*Math.cos(t+i):23
    n.walk=true
    o.pet=follow[i](n,o.art.look.pet,Math.min(delta,.1),now)
    if(!o.pet)throw Error('Missing pet '+i)
   }
   render.draw({people},Math.min(delta,.1),now,delta)
   if(measure&&now-measure>15000)break
  }
  const ms=samples.reduce((a,b)=>a+b,0),p95=samples.sort((a,b)=>a-b)[Math.floor(.95*samples.length)]
  if(gl&&gl.getError())throw Error('GL error');return {webgl:!!gl,species:ids.length,players:20,pets:20,staffAndVisitors:20,frames:samples.length,ms:Math.round(ms),fps:+(samples.length*1000/ms).toFixed(2),p95ms:Math.round(p95)}
 },JSON.parse(JSON.stringify(defs)))
 if(process.env.GL&&!results.webgl)throw Error('WebGL unavailable')
 console.log(base?'before':'after',phone?'mobile':'desktop',JSON.stringify(results))
 if(errors.length)throw errors[0]
 if(process.env.SHOTS)await page.screenshot({timeout:120000,path:process.env.SHOTS+(phone?'phone':'desktop')+'.png'})
 await page.close()
 }}finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)})
