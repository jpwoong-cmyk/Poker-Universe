import * as T from 'three'
import {grove} from './grove.js'
import {understory,fern as plantFern} from './understory.js'
import {scatter} from './litter.js'
import {bakeLight,lighting,shafts} from './daylight.js'
import {seed,cards} from './trees.js'
import {bridge,bench,waterDistance,path,terrain,deck,height,length} from './trail.js'
const V=(x,y,z)=>new T.Vector3(x,y,z)
const sun=V(.018,.377,-1).normalize()
const vertex=`
uniform float clock;
varying vec3 P,C,local;
varying vec2 uv0;
void main(){
 vec3 p=position;
 #ifdef SWAY
 float a=clock*1.23+p.z*.43+p.x*.35;
 p.x+=sin(a)*.056*(.6+.4*sin(p.x+clock*.41))*uv.y;
 p.y+=.047*sin(a*1.3+clock)*uv.y;
 #endif
 uv0=uv;local=p;P=(modelMatrix*vec4(p,1.)).xyz;C=color*2.;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
const frag=`
uniform sampler2D tex,second,shade;
${lighting}
uniform sampler2D lichen;
uniform float clock;
varying vec3 P,C,local;
varying vec2 uv0;
void main(){
 vec3 d=P-cameraPosition;
 float dist=length(d);
 vec3 ray=normalize(d);
 float q=max(0.,dot(ray,sunlight));
 vec2 uv=uv0;
 #ifdef WATER
 uv.y+=.09*sin(uv.x*30.+clock*2.7)+.03*sin(uv.x*95.+clock*2.1);uv.x-=clock*.17;
 #endif
 vec4 a=texture2D(tex,uv);
 #ifdef ALPHA
 if(a.a<.415)discard;
 a.rgb/=max(.51,a.a);
 #endif
 vec3 c=a.rgb*C;
 #ifdef GRASS
 c=C;
 #endif
 vec2 st=local.xz*.07142857;
 float s=texture2D(shade,st+.005*vec2(sin(local.z*.63),cos(P.x))).r;
 s=.62*s+.38*texture2D(shade,st*2.875).r;
 float light=exposureAt(local,clock);
 #ifdef BARK
 vec3 moss=texture2D(lichen,P.xy*.76+local.zy*.38).rgb;
 float weather=smoothstep(.39,.93,moss.g*.74+.76*s-.16*P.y);
 c=mix(c*vec3(1.17,1.15,1.12),moss*vec3(.61,.74,.39)*C,weather*.78);
 light*=.41;
 #endif
 #ifdef STONE
 vec3 n=abs(normalize(cross(dFdx(P),dFdy(P))));
 vec3 w=n*n;n=w/(w.x+w.y+w.z);
 c=(texture2D(tex,local.zy*.91).rgb*n.x+texture2D(tex,local.xz*.85).rgb*n.y+texture2D(tex,local.xy*.93).rgb*n.z)*C;
 #endif
 #ifdef SOIL
 vec3 leaves=texture2D(second,local.xz*(64./112.)).rgb;
 float border=smoothstep(.12,1.21,abs(uv.x)+.73*(s-.5)+.49*(leaves.g-.3));
 c=mix(texture2D(tex,local.xz*(33./112.)).rgb*vec3(.8,.84,.82),leaves*vec3(1.18,.85,.63),border)*C;
 c*=1.-texture2D(daylight,toSun(vec3(P.x,0.,P.z))).b;
 #endif
 #ifdef FALLEN
 c*=.98+.15*s;
 #endif
 #ifdef FOLIAGE
 c*=mix(vec3(.423,.4,.418),vec3(1.29,1.24,1.18),.62*light+.2*q*q);
 c+=vec3(.151,.086,.019)*q*q*a.r*light;
 #else
 c*=mix(vec3(.477,.535,.62),vec3(1.61,1.39,1.09),light);
 #endif
 #ifdef WATER
 float rip=texture2D(tex,uv*vec2(1.3,4.91)+vec2(clock*.26,.0)).g;
 vec3 reflected=reflect(ray,normalize(vec3((rip-.35)*.29,1.,(a.g-.35)*.42)));
 float sky=texture2D(shade,reflected.xz*1.25+reflected.y*.71).r;
 c=mix(vec3(.088,.18,.17),mix(vec3(.22,.24,.18),vec3(.94,.79,.54),sky),pow(1.-abs(ray.y),2.)*.76+.25);
 c+=smoothstep(.39,.6,rip)*.095+pow(max(0.,dot(reflected,sunlight)),210.)*1.7;
 #endif
 float fog=1.-exp(-pow(dist*.038,1.76));
 vec3 mist=mix(vec3(.39,.456,.493),vec3(.727,.664,.548),pow(q,6.));
 c=mix(c,mist,fog*.87);
 c+=vec3(1.,.72,.39)*(pow(q,41.)*.025+pow(q,630.)*.097+pow(q,5800.)*.47)*smoothstep(1.,12.,dist);
 // Compress bright foliage while leaving a small white solar disc.
 c-=.58*max(vec3(0.),c-.78);
 gl_FragColor=vec4(c,1.);
}`
function patches(){
 const a=document.createElement('canvas');a.width=a.height=512
 const g=a.getContext('2d'),r=seed(6)
 g.fillStyle='#fff';g.fillRect(0,0,512,512)
 for(let i=0;i<150;i++){
  let x=r()*512,y=r()*512,b=8+28*r()
  for(let j=0;j<35;j++){
   let X=x+(r()-.5)*b*2,Y=y+(r()-.5)*b*2,R=(.1+r()*.45)*b
   for(const dx of [-512,0,512])for(const dy of [-512,0,512]){
    if(X+dx<-R||X+dx>512+R||Y+dy<-R||Y+dy>512+R)continue
    const k=g.createRadialGradient(X+dx,Y+dy,0,X+dx,Y+dy,R)
    k.addColorStop(0,'#000d');k.addColorStop(.62,'#0009');k.addColorStop(1,'#0000')
    g.fillStyle=k;g.fillRect(X+dx-R,Y+dy-R,R*2,R*2)
   }
  }
 }
 const t=new T.CanvasTexture(a);t.wrapS=t.wrapT=T.RepeatWrapping;return t
}
function stoneShape(detail){
 const shape=new T.DodecahedronGeometry(1,detail)
 const coords=shape.attributes.position,ids=new Map(),indices=[],pos=[]
 for(let i=0;i<coords.count;i++){
  const point=V().fromBufferAttribute(coords,i),key=point.toArray().map(x=>Math.round(x*10000)).join(',')
  if(!ids.has(key)){ids.set(key,pos.length);pos.push(point)}
  indices.push(ids.get(key))
 }
 return {pos,indices}
}
export async function makeWorld(scene,renderer){
 const loader=new T.TextureLoader(),maps={}
 await Promise.all(['bark','ridged','earth','litter','moss','woods'].map(async name=>{
  const t=await loader.loadAsync(name+'.webp');t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;maps[name]=t
 }))
 const [crown,twig,leaf,fern]=cards()
 const clock={value:0},shade={value:patches()},daylight={value:null}
 function material(map,flags=[]){
  return new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,uniforms:{tex:{value:map},second:{value:maps.litter},shade,clock,daylight,lichen:{value:maps.moss},sunlight:{value:sun}},defines:Object.fromEntries(flags.map(x=>[x,1])),vertexShader:vertex,fragmentShader:frag})
 }
 const mats={
  grass:material(maps.earth,['GRASS','SWAY']),tree:material(maps.ridged,["BARK"]),ground:material(maps.earth,['SOIL']),stone:material(maps.moss,['STONE']),
  canopy:material(crown,['ALPHA','SWAY','FOLIAGE']),twig:material(twig,['ALPHA','SWAY','FOLIAGE']),
  fern:material(fern,['ALPHA','SWAY']),leaf:material(leaf,['ALPHA','FALLEN']),wood:material(maps.bark),water:material(maps.moss,['WATER'])
 }
 const sky=new T.Mesh(new T.SphereGeometry(87,48,24),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{tex:{value:maps.woods},sunlight:{value:sun}},
  vertexShader:'varying vec2 U;varying vec3 d;void main(){U=uv;d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D tex;uniform vec3 sunlight;varying vec2 U;varying vec3 d;
  void main(){vec3 ray=normalize(d);float q=max(0.,dot(ray,sunlight));
  vec3 col=texture2D(tex,U).rgb*vec3(1.1,.79,.55);
  col=mix(col,mix(vec3(.55,.57,.55),vec3(1.,.87,.67),pow(q,6.)),.74-.32*ray.y);
  gl_FragColor=vec4(col+vec3(1.,.79,.54)*(.15*pow(q,45.)+.86*pow(q,3400.)),1.);}`}))
 scene.add(sky)
 // Build 8 m sections and recycle each only when it is behind the fog.
 const groups=[],stone=stoneShape(1),gravel=stoneShape(0),unit=new T.BoxGeometry()
 for(let start=0;start<length;start+=8){
  let r=seed(130+start),group=new T.Group(),batches={}
  scene.add(group);groups.push({start,group})
  // A tip or ring vertex often belongs to six triangles. Cache the
  // index on this batch's temporary point while its faces are emitted.
  function vert(k,p,u,v,col){
   const b=batches[k]??={pos:[],uv:[],col:[],index:[]}
   const shared=k==='tree'||k==='fern'||k==='leaf'||k==='grass'||k==='stone'||k==='ground'
   if(shared&&p.slot!==undefined){b.index.push(p.slot);return}
   const index=b.pos.length/3
   if(shared)p.slot=index
   b.index.push(index)
   b.pos.push(p.x,p.y,p.z);b.uv.push(u,v)
   for(const c of col)b.col.push(Math.min(255,Math.round(c*127.5)))
  }
  const tint=(c,m)=>c.map(x=>x*m)
  function quad(k,a,b,c,d,col,repeat=1){
   for(let i of [0,1,2,0,2,3])vert(k,[a,b,c,d][i],i===1||i===2?repeat:0,i>1?1:0,col)
  }
  function mesh(k,geo,p,w,h,d,rot,c){
   const m=new T.Matrix4().makeRotationY(rot)
   if(k==='stone'){
    const verts=geo.pos.map(o=>{
     const n=o.clone().applyMatrix4(m)
     const v=o.clone().multiply(V(w,h,d)).applyMatrix4(m).add(p)
     const brightness=.57+.34*n.y+.41*Math.max(0,n.dot(sun))
     return [v,v.x*.77+v.y*.31,v.z*.75+v.y*.64,tint(c,brightness)]
    })
    for(const i of geo.indices)vert(k,...verts[i])
    return
   }
   const {position:P,normal:N,uv:U}=geo.attributes
   for(let j=0;j<(geo.index?.count||P.count);j++){
    let i=geo.index?geo.index.getX(j):j,n=V().fromBufferAttribute(N,i).applyMatrix4(m)
    const v=V().fromBufferAttribute(P,i).multiply(V(w,h,d)).applyMatrix4(m).add(p)
    vert(k,v,U.getX(i),U.getY(i),tint(c,.65+.27*n.y+.38*Math.max(0,n.dot(sun))))
   }
  }
  function cluster(k,p,w,h,a,b,col){
   let dx=V(Math.cos(a),0,Math.sin(a)).multiplyScalar(w*.5)
   let dy=V(-Math.sin(a)*Math.sin(b),Math.cos(b),Math.cos(a)*Math.sin(b)).multiplyScalar(h)
   let l=p.clone().sub(dx),u=p.clone().add(dx)
   quad(k,l,u,u.clone().add(dy),l.clone().add(dy),col)
  }
  const roots=grove(start,vert,cluster)
  const grid=new Map()
  function soil(x,s){
   const key=x*4+s*1024
   if(grid.has(key)){batches.ground.index.push(grid.get(key));return}
   grid.set(key,(batches.ground?.pos.length||0)/3)
   let factor=1-.42*Math.exp(-((x-path(bench)-2)**2+(s-bench)**2)/.83)
   for(let [X,S,R] of roots)factor*=1-.68*Math.exp(-((x-X)**2+(s-S)**2)/(R*2))
   vert('ground',V(x,terrain(x,s),-s),x-path(s),0,[factor,factor,factor])
  }
  for(let s=start;s<start+8;s+=.25)for(let x=-30;x<30;){
   let w=Math.abs(x)<8?.25:.5
   soil(x,s);soil(x+w,s);soil(x+w,s+.25);soil(x,s);soil(x,s+.25);soil(x+w,s+.25);x+=w
  }
  for(let j=0;j<240;j++){
   const s=start+r()*8,x=path(s)+(r()>.5?1:-1)*(1.68+10*r()**1.65)
   if(Math.abs(waterDistance(s))<2.43||Math.abs(bench-s)<1.43&&x>path(s)&&x<path(s)+3)continue
   const y=terrain(x,s)
   if(j%4===0){
    let w=.08+r()**3*.87
    mesh('stone',w>.46?stone:gravel,V(x,y-.14*w,-s),w,.73*w,w*1.18,r()*5,[.81,.89,.66])
   }else{
    let w=.21+.87*r()**2
    const angle=r()*6.28+r()*.27
    if(Math.abs(x-path(s))<6.6)plantFern(vert,V(x,y-.025,-s),w,angle)
   }
  }
  understory(start,vert,cluster)
  scatter(start,vert)
  for(let j=0;j<175;j++){
   const s=start+8*r(),x=path(s)+(r()-.5)*3.65
   if(Math.abs(waterDistance(s))<3.9)continue
   let w=.014+r()*.054
   mesh('stone',gravel,V(x,terrain(x,s),-s),w,.43*w,w*.8,r()*5,[.75,.71,.7])
  }
  function plank(x,y,s,w,h,d,angle=0){mesh('wood',unit,V(x,y,-s),w,h,d,angle,[1.91,1.65,1.46])}
  if(start===16){
   const water=height(bridge)-.73
   quad('water',V(-30,water,-15),V(30,water,-15),V(30,water,-21),V(-30,water,-21),[1,1,1],18)
   for(let i=0;i<170;i++){
    let x=(r()-.5)*32,s=bridge+Math.sign(r()-.5)*(1.2+r()*1.5),w=.08+r()*.58
    mesh('stone',stone,V(x,water-.15,-s),w,w*.82,w*1.1,r()*6,[.72,.78,.67])
   }
   for(let i=0;i<35;i++){
    let s=bridge+(i-17)*.22
    plank(path(s),deck(s)-.068,s,2.77,.13,.214)
   }
   for(let side of [-1,1])for(let i=0;i<=7;i++){
    let s=bridge-3.85+i*1.1,x=path(s)+side*1.27
    plank(x,deck(s)+.28,s,.135,1.58,.135)
    plank(x,deck(s)+1.08,s,.184,.06,.184)
    if(i<7)for(let y of [.42,.94]){
     const a=V(x,deck(s)+y,-s),b=V(path(s+1.1)+side*1.27,deck(s+1.1)+y,-s-1.1)
     const startIndex=batches.wood.pos.length/3
     plank((a.x+b.x)/2,(a.y+b.y)/2,s+.55,.095,.105,a.distanceTo(b)+.05,Math.atan2(a.x-b.x,1.1))
     // Rails meet their supports at deck height, including on the incline.
     let p=batches.wood.pos
     for(let j=startIndex*3;j<p.length;j+=3)p[j+1]+=(b.y-a.y)*(-p[j+2]-s-.55)/1.1
    }
   }
  }
  if(start===16){
   let x=path(bench)+2,y=terrain(x,bench)
   for(let i=0;i<4;i++)plank(x-.26+i*.17,y+.49,bench,.15,.068,2.28)
   for(let i=0;i<3;i++)plank(x+.3,y+.7+i*.145,bench,.08,.125,2.28)
   for(let j of [-.86,.86])for(let k of [-.25,.25])plank(x+k,y+.25,bench+j,.095,k>0?1.63:.48,.1)
  }
  for(let [k,b] of Object.entries(batches)){
   const geo=new T.BufferGeometry()
   geo.setIndex(b.index)
   geo.setAttribute('position',new T.Float32BufferAttribute(b.pos,3))
   geo.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2))
   geo.setAttribute('color',new T.Uint8BufferAttribute(b.col,3,true))
   const part=new T.Mesh(geo,mats[k]);part.name=k;group.add(part)
  }
 }
 daylight.value=bakeLight(renderer,groups,sun)
 const draw=shafts(daylight.value,sun)
 return {leaf,sun,draw,update(camera,s,t){
  sky.position.copy(camera.position);clock.value=t
  for(let {start,group} of groups){
   const n=Math.round((s-start-4)/length)
   group.position.z=-n*length
   const d=Math.abs(start+4+n*length-s)
   group.visible=d<42
   for(const part of group.children)if(['leaf','grass','fern'].includes(part.name))part.visible=d<18
  }
 }}
}
