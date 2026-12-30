import {beaconPixels,skyPoint} from './city.js'
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b))
const context=(read=false)=>document.createElement('canvas').getContext('2d',{willReadFrequently:read})
function sized(g,w,h){
 if(g.canvas.width!==w||g.canvas.height!==h){g.canvas.width=w;g.canvas.height=h}
 else g.clearRect(0,0,w,h)
}
function halo(g,x,y,r,rgb,a){
 if(x< -r||y< -r||x>g.canvas.width+r||y>g.canvas.height+r)return
 const grad=g.createRadialGradient(x,y,0,x,y,r)
 for(const [t,k] of [[0,1],[.18,.62],[.46,.24],[.75,.06],[1,0]])grad.addColorStop(t,'rgba('+rgb+','+a*k+')')
 g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2)
}
// Water is simulated in metres in the local frame of each pane.
// Heavier beads gather small droplets, break free and leave threads of water.
export function rainfall(){
 let seed=182
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const panes=[[-3.8,-2.067],[-2.012,.321],[.44,2.055],[2.108,3.81]]
 const small=[],runs=[],bins=new Map()
 function bin(i,x,y){return i*1000000+Math.floor((x+4)*32)*128+Math.floor(y*32)}
 for(let i=0;i<4;i++){
  const [l,r]=panes[i]
  for(let j=0;j<(r-l)*1420;j++){
   const x=l+rand()*(r-l),y=.08+rand()*2.86
   let droplet={i,x,y,r:.00095+.009*rand()**5,shape:.91+rand()*.51,until:-1}
   small.push(droplet)
   const key=bin(i,x,y);if(!bins.has(key))bins.set(key,[])
   bins.get(key).push(droplet)
  }
  for(let j=0;j<22*(r-l);j++)runs.push({i,x:l+.02+rand()*(r-l-.04),y:.1+rand()*2.8,r:.005+rand()*.007,speed:rand()*.12,phase:rand()*12,path:[],hold:rand()*.84})
 }
 const drops=Array.from({length:1670},()=>({x:rand()*30-15,y:rand()*9,d:rand()*6,v:3.8+rand()*3.1}))
 function advance(dt,t){
  for(const b of runs){
   if(b.hold>0)b.hold-=dt
   const desired=b.hold>0?.009:clamp((b.r-.004)*28,.018,.56)
   b.speed+=(desired-b.speed)*Math.min(1,dt*5)
   const dy=b.speed*dt
   if(rand()<dt*.49&&b.hold<=0)b.hold=rand()*2.4
   if(!b.path.length||b.path.at(-1)[1]-b.y>.013)b.path.push([b.x,b.y,t,b.r])
   if(b.path.length>48)b.path.shift()
   b.x+=dy*(.048*Math.sin(b.y*35+b.phase)+.041*Math.cos(b.y*18+b.phase)+.13*(rand()-.5))
   b.y-=dy;b.r=Math.max(.0045,b.r-dy*.002)
   const [l,r]=panes[b.i]
   b.x=clamp(b.x,l+.008,r-.008)
   if(b.y<.084){b.y=2.933;b.x=l+.025+rand()*(r-l-.05);b.path=[];b.r=.006+.007*rand()}
   const key=bin(b.i,b.x,b.y)
   for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
    let list=bins.get(key+dx*128+dy);if(!list)continue
    for(const p of list)if(t>p.until&&(p.x-b.x)**2+(p.y-b.y)**2<(p.r+b.r)**2){
     p.until=t+6+rand()*11;b.r=Math.min(.017,Math.cbrt(b.r**3+p.r**3))
     if(b.r>.013)b.hold=0
    }
   }
  }
 }
 return {advance,small,runs,drops}
}
export function atmosphere(renderer,project,layer,g){
 const {mask,mirror,polish,cam,snapshot}=renderer,still=layer.getContext('2d')
 const wet=rainfall(),raw=context(true),ref=context(),blur=context(),high=context(),glass=context(),floor=context(),patina=context()
 const beacons=beaconPixels.map(p=>skyPoint(...p))
 let W,H,sw,sh,visibility,samples,slide,focal,start=0,indoor,hasGlass,hasView,quick
 function access(x,y){return (Math.floor(x/W*sw)+Math.floor(y/H*sh)*sw)*4}
 function maskAt(x,y,channel=0){
  return x>=0&&x<W&&y>=0&&y<H&&visibility[access(x,y)+channel]>125
 }
 function panePoint(b,y=b.y,x=b.x){return project(x+(b.i===2?1.62*slide:0),y,b.i===2?-2.998:-3.04)}
 function footprint(b,p){
  const dist=Math.abs(cam.position.z+(b.i===2?2.998:3.04)),dx=b.x+(b.i===2?1.62*slide:0)-cam.position.x
  let cos=dist/Math.max(.01,Math.hypot(dx,dist))
  const size=focal*b.r/Math.max(.18,Math.hypot(dx,dist))*(1+.38*((p[0]-W*.5)/focal)**2)
  return [Math.min(12,size*(.36+.64*cos)),Math.min(15,size)]
 }
 // Sample an inverted patch of the actual view through each lens. The lower rim
 // carries reflected sky light. A separate glint follows the upper meniscus.
 function lens(ctx,b,p,stretch){
  let [x,y]=p,[w,h]=footprint(b,p)
  if(w<.16)return
  const idx=access(x,y),v=clamp((samples[idx+2]+samples[idx])*.0026,.11,.66)
  h*=stretch
  if(w<1.3){
   ctx.fillStyle='rgba(3,10,15,'+Math.min(.64,w*.57)+')';ctx.fillRect(x-w,y-h,w*2,h*1.9)
   ctx.fillStyle='rgba(203,229,248,'+Math.min(.81,w*(.48+v))+')';ctx.fillRect(x-.68*w,y+.64*h,w*1.35,.4+w*.65)
   return
  }
  const u=snapshot.width/W,k=snapshot.height/H,D=clamp(w*4.2,6,47)
  ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(b.y*52+b.x*82)*.095)
  const lean=.12*Math.sin(b.x*75+b.i*4+b.r*280),neck=stretch>1.42?.44:.72
  ctx.beginPath();ctx.moveTo(lean*w,-h)
  ctx.bezierCurveTo((lean+neck)*w,-h,w,-.36*h,w,.12*h)
  ctx.bezierCurveTo(w,.63*h,.58*w,h,0,h)
  ctx.bezierCurveTo(-.59*w,h,-w,.68*h,-w,.12*h)
  ctx.bezierCurveTo(-w,-.43*h,(lean-neck)*w,-h,lean*w,-h)
  ctx.closePath()
  ctx.fillStyle='#03121d77';ctx.fill()
  ctx.clip();ctx.scale(-1,-1)
  ctx.globalAlpha=.68
  ctx.drawImage(snapshot,(x-D)*u,(y-D*1.56)*k,D*2*u,D*2*k,-w,-h,2*w,h*2)
  ctx.scale(-1,-1);ctx.globalAlpha=1
  const grad=ctx.createLinearGradient(0,-h,0,h)
  grad.addColorStop(0,'#010610a0');grad.addColorStop(.23,'#01091851');grad.addColorStop(.58,'#00081617')
  grad.addColorStop(.85,'rgba(209,233,249,'+(.22+v*.6)+')');grad.addColorStop(1,'#132337c7')
  ctx.fillStyle=grad;ctx.fillRect(-w,-h,w*2,h*2)
  ctx.fillStyle='#ffffffba';ctx.beginPath();ctx.ellipse(-w*.33,-h*.54,.17*w,.082*h,-.46,0,7);ctx.fill()
  ctx.restore()
 }
 function reflect(src,m,spread,alpha){
  sized(ref,sw,sh)
  ref.filter='blur('+spread+'px)';ref.drawImage(src,0,0,sw,sh);ref.filter='none'
  ref.globalCompositeOperation='destination-in';ref.drawImage(m.canvas,0,0);ref.globalCompositeOperation='source-over'
  still.save();still.globalAlpha=alpha;still.globalCompositeOperation='screen'
  still.drawImage(ref.canvas,0,0,W,H);still.restore()
 }
 function refresh(w,h,light,door,t,moving){
  quick=moving
  W=w;H=h;sw=mask.width;sh=mask.height;slide=door
  indoor=cam.position.z> -3.04
  sized(still,W,H)
  focal=.5*H*cam.projectionMatrix.elements[5]
  if(moving&&!renderer.fast){
   hasGlass=hasView=true
   if(light){
    const p=project(-2.91,1.54,-1.69)
    if(p)halo(still,...p,focal/Math.max(.83,Math.hypot(cam.position.x+2.91,cam.position.z+1.69))*1.1,'255,176,94',.23)
   }
   return
  }
  sized(raw,sw,sh);sized(high,sw,sh);sized(glass,sw,sh);sized(floor,sw,sh)
  if(!moving){
  raw.drawImage(snapshot,0,0,sw,sh)
  samples=raw.getImageData(0,0,sw,sh).data
  }
  visibility=mask.getContext('2d').getImageData(0,0,sw,sh).data
  const a=glass.createImageData(sw,sh),b=floor.createImageData(sw,sh),c=high.createImageData(sw,sh)
  hasGlass=hasView=false
  for(let i=0;i<visibility.length;i+=4){
   const r=visibility[i],f=visibility[i+1],s=visibility[i+2]
   if(r)hasGlass=true
   if(s||r)hasView=true
   a.data[i+3]=r
   b.data[i+3]=f
   if(moving)continue
   const bright=clamp((Math.max(samples[i],samples[i+1],samples[i+2])-126)/107,0,1)
   // This layer sits above the scene. Weight glow by opacity so unlit pixels
   // remain transparent when the higher quality idle pass takes over.
   if(!bright)continue
   c.data[i]=samples[i];c.data[i+1]=samples[i+1];c.data[i+2]=samples[i+2];c.data[i+3]=255*bright
  }
  glass.putImageData(a,0,0);floor.putImageData(b,0,0);high.putImageData(c,0,0)
  // Floor finish has a broad lobe and a much fainter sharper one.
  sized(blur,sw,Math.max(2,Math.floor(sh/7)));blur.drawImage(polish,0,0,sw,blur.canvas.height)
  reflect(blur.canvas,floor,sw*.018,indoor?.30:.43)
  if(!moving)reflect(polish,floor,sw*.004,indoor?.12:.23)
  if(indoor&&hasGlass){
   reflect(mirror,glass,.76,.105+.13*(1-Math.abs(Math.cos(cam.rotation.y)))**2)
   if(!moving)reflect(mirror,glass,sw*.022,.035)
  }
  if(!moving&&hasGlass&&indoor&&cam.position.z<-1.62){
   // Focus gradually shifts to the wet pane at arm's length.
   const near=clamp((-cam.position.z-1.62)/1.22,0,1)
   sized(ref,sw,sh);ref.filter='blur('+(.28+near*1.62)+'px)'
   ref.drawImage(snapshot,0,0,sw,sh);ref.filter='none'
   ref.globalCompositeOperation='destination-in';ref.drawImage(glass.canvas,0,0);ref.globalCompositeOperation='source-over'
   still.globalAlpha=near*.89;still.drawImage(ref.canvas,0,0,W,H);still.globalAlpha=1
   reflect(mirror,glass,1.61,.135*near)
  }
  still.save();still.globalCompositeOperation='screen'
  if(!moving){
  still.globalAlpha=.43
  still.filter='blur('+Math.max(3,H*.012)+'px)';still.drawImage(high.canvas,0,0,W,H)
  still.filter='none';still.globalAlpha=1
  }
  if(light){
   const p=project(-2.91,1.54,-1.69)
   if(p){
    const r=focal/Math.max(.83,Math.hypot(cam.position.x+2.91,cam.position.z+1.69))
    halo(still,...p,r*1.83,'255,125,48',.23)
    halo(still,...p,r*.73,'255,211,138',.32)
   }
  }
  still.restore()
  if(hasGlass&&!moving)beads(t)
 }
 function beads(t){
  sized(patina,W,H)
  for(const d of wet.small){
   if(d.until>t)continue
   const p=panePoint(d)
   if(!p||!maskAt(...p))continue
   lens(patina,d,p,d.shape)
  }
 }
 // During fast movement, draw a smaller sample without canvas readbacks.
 function quickRain(t){
  g.fillStyle='rgba(218,236,255,.47)'
  const dx=cam.position.x,dz=cam.position.z
  for(let i=0;i<wet.small.length;i+=3){
   const d=wet.small[i]
   if(d.r<.003||d.until>t)continue
   if(dz>-2.64&&Math.abs(d.x+(d.i===2?slide*1.62:0)+(dx-d.x)*.4/(dz+3.04)-.09)>2.84)continue
   let p=panePoint(d)
   if(!p||p[0]<0||p[0]>W||p[1]<0||p[1]>H)continue
   if(renderer.fast&&!maskAt(...p))continue
   const [r]=footprint(d,p)
   if(r<1.5)g.fillRect(p[0],p[1],Math.max(.58,r),.72)
   else {
    g.beginPath();g.ellipse(p[0],p[1],r*.8,r*d.shape,0,.28,2.65)
    g.strokeStyle='#d8e9fb68';g.lineWidth=Math.max(.65,r*.19);g.stroke()
   }
  }
 }
 function animate(t,moving){
  const dt=Math.min(.09,t-start);start=t
  g.clearRect(0,0,W,H)
  if(!hasView)return
  if(quick){
   if(dt>0)wet.advance(dt,t)
   quickRain(t)
   g.beginPath();g.lineWidth=.9;g.strokeStyle='#c4defa35'
   for(const d of wet.runs){
    const p=panePoint(d),q=panePoint(d,d.y+.075)
    if(!p||!q||(renderer.fast&&(!maskAt(...p)||!maskAt(...q))))continue
    g.moveTo(...p);g.lineTo(...q)
   }
   g.stroke()
   if(!renderer.fast)return
  }
  if(!quick&&hasGlass){
   if(dt>0)wet.advance(dt,t)
   if(!moving&&Math.floor((t-dt)*2)!==Math.floor(t*2))beads(t)
   g.drawImage(patina.canvas,0,0)
  }
  g.save()
  if(!quick&&hasGlass){
   g.lineCap='round'
   for(const d of wet.runs){
    const p=panePoint(d)
    if(!p||!maskAt(...p))continue
    const [w]=footprint(d,p)
    if(w<.4)continue
    let prev=p
    for(let i=d.path.length-1;i>=0;i--){
     const [x,y,when,r]=d.path[i]
     if(t-when>4.5)break
     const q=panePoint(d,y,x);if(!q||!maskAt(...q))break
     const fade=(1-(t-when)/4.5)**2
     g.lineWidth=Math.max(.42,w*(.15+.62*fade)*r/d.r)
     g.strokeStyle='rgba(9,18,27,'+(.22*fade)+')'
     g.beginPath();g.moveTo(...prev);g.lineTo(...q);g.stroke()
     g.lineWidth=Math.max(.4,w*(.06+.18*fade))
     g.strokeStyle='rgba(190,222,245,'+(.25*fade)+')'
     g.beginPath();g.moveTo(prev[0]+w*.37,prev[1]);g.lineTo(q[0]+w*.37,q[1]);g.stroke()
     prev=q
    }
    lens(g,d,p,1.2+Math.min(1.28,d.speed*3.33))
   }
  }
  g.globalCompositeOperation='screen'
  for(let i=0;i<beacons.length;i++){
   const p=project(...beacons[i])
   if(!p||!(maskAt(...p)||maskAt(...p,2)))continue
   const a=.06+.53*Math.max(0,Math.cos(t*2.67+i*2.4))**7
   halo(g,...p,H*(i===0?.021:.011),'255,43,18',a)
   halo(g,...p,H*.003,'255,95,29',a*1.6)
  }
  for(let j=0;j<2;j++){
   g.beginPath();g.lineWidth=j?.68:.92;g.strokeStyle=indoor?(j?'#d6eeff12':'#badff825'):(j?'#b7eaff23':'#c0e8ff41')
   for(const b of wet.drops){
    if((b.d>2)!==!!j)continue
    const h=6-((b.y+t*b.v)%9),z=-5.33-b.d,x=b.x-h*(.064+.024*Math.sin(.54*t))
    const p=project(x,h,z)
    if(!p||!(maskAt(...p)||maskAt(...p,2)))continue
    const q=project(x+.006,h-.066-b.d*.013,z)
    if(q){g.moveTo(...p);g.lineTo(...q)}
   }
   g.stroke()
  }
  g.restore()
 }
 return {refresh,animate}
}
