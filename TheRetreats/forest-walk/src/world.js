import * as T from 'three'
import {seed,cards} from './trees.js'
import {bridge,bench,waterDistance,path,terrain,deck,height,length} from './trail.js'
const V=(x,y,z)=>new T.Vector3(x,y,z)
const sun=V(.224,.335,-1).normalize()
const vertex=`
uniform float clock;
varying vec3 P,C;
varying vec2 uv0;
void main(){
 vec3 p=position;
 #ifdef SWAY
 float a=clock*1.23+p.z*.43+p.x*.35;
 p.x+=sin(a)*.088*(.6+.4*sin(p.x+clock*.41))*uv.y;
 p.y+=.047*sin(a*1.3+clock)*uv.y;
 #endif
 uv0=uv;P=p;C=color;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
const frag=`
uniform sampler2D tex,second,shade;
uniform vec3 sunlight;
uniform float clock,cycle;
varying vec3 P,C;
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
 if(a.a<.37)discard;
 #endif
 vec3 c=a.rgb*C;
 vec2 st=(P.xz-P.y*vec2(.57,-2.95)+vec2(0.,cycle))*.07142857;
 float s=texture2D(shade,st+.005*vec2(sin(clock*.95+P.z*.63),cos(clock*.66+P.x))).r;
 s=.62*s+.38*texture2D(shade,st*2.83+vec2(.008*sin(clock),.01*cos(clock*.7))).r;
 float light=smoothstep(.32,.69,s);
 #ifdef BARK
 light=.08+.45*light;
 #endif
 #ifdef SOIL
 vec3 leaves=texture2D(second,P.xz*.37).rgb;
 float border=smoothstep(.42,1.76,abs(uv.x)+.73*(s-.5)+.49*(leaves.g-.3));
 c=mix(texture2D(tex,P.xz*.31).rgb*vec3(.81,.82,.77),leaves*vec3(1.31,.94,.77),border)*C;
 #endif
 #ifdef FOLIAGE
 c*=mix(vec3(.59,.48,.43),vec3(1.34,1.21,.92),.54*light+.42*q*q);
 c+=vec3(.32,.2,.04)*q*q*a.r;
 #else
 c*=mix(vec3(.57,.6,.66),vec3(1.62,1.37,1.08),light);
 #endif
 #ifdef WATER
 float rip=texture2D(tex,uv*vec2(1.3,4.91)+vec2(clock*.26,.0)).g;
 vec3 reflected=reflect(ray,normalize(vec3((rip-.35)*.29,1.,(a.g-.35)*.42)));
 float sky=texture2D(shade,reflected.xz*1.25+reflected.y*.71).r;
 c=mix(vec3(.088,.18,.17),mix(vec3(.22,.24,.18),vec3(.94,.79,.54),sky),pow(1.-abs(ray.y),2.)*.76+.25);
 c+=smoothstep(.39,.6,rip)*.095+pow(max(0.,dot(reflected,sunlight)),210.)*1.7;
 #endif
 float fog=1.-exp(-pow(dist*.044,1.63));
 vec3 mist=mix(vec3(.48,.51,.49),vec3(1.,.836,.585),pow(q,6.));
 c=mix(c,mist,fog*.87);
 c+=vec3(1.,.72,.39)*(pow(q,31.)*.24+pow(q,240.)*.27+pow(q,1600.)*.72)*smoothstep(1.,12.,dist);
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
export async function makeWorld(scene){
 const loader=new T.TextureLoader(),maps={}
 await Promise.all(['bark','earth','litter','moss','woods'].map(async name=>{
  const t=await loader.loadAsync(name+'.webp');t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;maps[name]=t
 }))
 const [crown,twig,leaf,fern]=cards()
 const clock={value:0},shade={value:patches()},cycle={value:0}
 function material(map,flags=[]){
  return new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,uniforms:{tex:{value:map},second:{value:maps.litter},shade,clock,cycle,sunlight:{value:sun}},defines:Object.fromEntries(flags.map(x=>[x,1])),vertexShader:vertex,fragmentShader:frag})
 }
 const mats={
  tree:material(maps.bark,["BARK"]),ground:material(maps.earth,['SOIL']),stone:material(maps.moss),
  canopy:material(crown,['ALPHA','SWAY','FOLIAGE']),twig:material(twig,['ALPHA','SWAY','FOLIAGE']),
  fern:material(fern,['ALPHA','SWAY']),leaf:material(leaf,['ALPHA']),wood:material(maps.bark),water:material(maps.moss,['WATER'])
 }
 const sky=new T.Mesh(new T.SphereGeometry(87,48,24),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{tex:{value:maps.woods},sunlight:{value:sun}},
  vertexShader:'varying vec2 U;varying vec3 d;void main(){U=uv;d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D tex;uniform vec3 sunlight;varying vec2 U;varying vec3 d;
  void main(){vec3 ray=normalize(d);float q=max(0.,dot(ray,sunlight));
  vec3 col=texture2D(tex,U).rgb*vec3(1.1,.79,.55);
  col=mix(col,mix(vec3(.55,.57,.55),vec3(1.,.87,.67),pow(q,6.)),.74-.32*ray.y);
  gl_FragColor=vec4(col+vec3(1.,.79,.54)*(.36*pow(q,28.)+.8*pow(q,600.)),1.);}`}))
 scene.add(sky)
 // Build 8 m sections and recycle each only when it is behind the fog.
 const groups=[],stone=new T.DodecahedronGeometry(1,0),unit=new T.BoxGeometry()
 for(let start=0;start<length;start+=8){
  let r=seed(130+start),group=new T.Group(),batches={}
  scene.add(group);groups.push({start,group})
  function vert(k,p,u,v,col){
   const b=batches[k]??={pos:[],uv:[],col:[]}
   b.pos.push(p.x,p.y,p.z);b.uv.push(u,v);b.col.push(...col)
  }
  const tint=(c,m)=>c.map(x=>x*m)
  function quad(k,a,b,c,d,col,repeat=1){
   for(let i of [0,1,2,0,2,3])vert(k,[a,b,c,d][i],i===1||i===2?repeat:0,i>1?1:0,col)
  }
  function mesh(k,geo,p,w,h,d,rot,c){
   const {position:P,normal:N,uv:U}=geo.attributes
   const m=new T.Matrix4().makeRotationY(rot)
   for(let j=0;j<(geo.index?.count||P.count);j++){
    let i=geo.index?geo.index.getX(j):j,n=V().fromBufferAttribute(N,i).applyMatrix4(m)
    const v=V().fromBufferAttribute(P,i).multiply(V(w,h,d)).applyMatrix4(m).add(p)
    vert(k,v,U.getX(i),U.getY(i),tint(c,.65+.27*n.y+.38*Math.max(0,n.dot(sun))))
   }
  }
  function tube(a,b,ra,rb,n,v=0){
   let z=b.clone().sub(a),l=z.length(),f=z.normalize(),x=V(0,0,1).cross(f).normalize(),y=f.clone().cross(x),arr=[]
   for(let i=0;i<=n;i++){
    let u=i*6.2831853/n,o=x.clone().multiplyScalar(Math.sin(u)).addScaledVector(y,Math.cos(u))
    const light=.56+.69*Math.max(0,o.dot(sun))+.21*Math.sin(i*7)
    arr.push([a.clone().addScaledVector(o,ra),b.clone().addScaledVector(o,rb),tint([1.02,.98,.96],light)])
    if(!i)continue
    for(let j of [0,1,3,0,3,2]){
     const m=i-1+(j%2),k=+(j>1)
     vert('tree',arr[m][k],m/n,v+k*l/2.5,arr[m][2])
    }
   }
  }
  function cluster(k,p,w,h,a,b,col){
   let dx=V(Math.cos(a),0,Math.sin(a)).multiplyScalar(w*.5)
   let dy=V(-Math.sin(a)*Math.sin(b),Math.cos(b),Math.cos(a)*Math.sin(b)).multiplyScalar(h)
   let l=p.clone().sub(dx),u=p.clone().add(dx)
   quad(k,l,u,u.clone().add(dy),l.clone().add(dy),col)
  }
  const roots=[]
  function tree(x,s,size){
   const p=V(x,terrain(x,s)-.33,-s),drift=r()-.5
   roots.push([x,s,size])
   const warm=r(),col=warm<.28?[1,.35,.25]:warm<.73?[1.2,.78,.46]:[1.12,1.23,.65]
   let a=p,v=0,rad=size
   for(let i=1;i<=7;i++){
    const b=p.clone().add(V(i*drift*.5+.34*(r()-.5),i*1.56,(r()-.5)*.45)),next=size*(.72-.084*i)
    tube(a,b,rad,next,8,v);v+=a.distanceTo(b)/2.5;rad=next;a=b
    if(i<2)continue
    for(let j=0;j<2;j++){
     const q=3.8*i+j*3.1+r(),l=1.35+2.35*r()
     let end=b.clone().add(V(Math.sin(q)*l,.3+r()*1.6,Math.cos(q)*l))
     let mid=b.clone().lerp(end,.55).add(V(.4*r(),r()*.6,.32*r()))
     tube(b,mid,next*.54,next*.33,5);tube(mid,end,next*.33,.02,4)
     const c=tint(col,.63+.66*r())
     cluster('canopy',mid.clone().add(V(0,-.8,0)),4+r()*2,3.35,q,r()*1.4-.7,c)
     cluster('canopy',end,4.6,3.8,q+1.55,-1.24,c)
     cluster('twig',mid,3.15,2.5,q,1.6+r()*.62,c)
    }
   }
   for(let i=0;i<6;i++){
    const angle=6.28*r(),dx=Math.cos(angle),dz=Math.sin(angle)
    tube(p.clone().add(V(0,.62,0)),V(x+dx,terrain(x+dx,s-dz)-.02,-s+dz),size*.42,.035,5)
   }
  }
  for(let side of [-1,1])for(let i=0;i<10;i++){
   let s=start+8*r(),x=path(s)+side*(i<2?2.5+r()*1.7:4.6+r()*15)
   if(Math.abs(waterDistance(s))<3.2||side===1&&Math.abs(s-bench)<2.1&&i<2)continue
   if(roots.some(([X,S])=>Math.hypot(X-x,S-s)<1.73))continue
   tree(x,s,.27+r()*.48)
  }
  function soil(x,s){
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
    mesh('stone',stone,V(x,y-.14*w,-s),w,.73*w,w*1.18,r()*5,[.81,.89,.66])
   }else{
    let w=.23+.96*r()**2
    for(let j=0;j<2;j++)cluster('fern',V(x,y-.06,-s),1.65*w,w*.93,r()*3.15,.3,[.96,.93,.7])
   }
  }
  for(let j=0;j<820;j++){
   let s=start+8*r(),x=path(s)+(r()<.5?1:-1)*(.07+2.85*r()**.64)
   if(Math.abs(waterDistance(s))<3.9)continue
   let w=.059+r()*.14
   cluster('leaf',V(x,terrain(x,s)+.012,-s),w,w,r()*6.28,1.54,[1+r()*.46,.26+r()*.89,.45])
  }
  for(let j=0;j<175;j++){
   const s=start+8*r(),x=path(s)+(r()-.5)*3.65
   if(Math.abs(waterDistance(s))<3.9)continue
   let w=.014+r()*.054
   mesh('stone',stone,V(x,terrain(x,s),-s),w,.43*w,w*.8,r()*5,[.75,.71,.7])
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
   for(let [name,data,stride] of [['position',b.pos,3],['color',b.col,3],['uv',b.uv,2]])geo.setAttribute(name,new T.Float32BufferAttribute(data,stride))
   group.add(new T.Mesh(geo,mats[k]))
  }
 }
 return {leaf,sun,update(camera,s,t){
  sky.position.copy(camera.position);clock.value=t
  for(let {start,group} of groups){
   const n=Math.round((s-start-4)/length)
   group.position.z=-n*length
   group.visible=Math.abs(start+4+n*length-s)<43
  }
 }}
}
