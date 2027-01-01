import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Keep the shell in the static architecture batch. Only the preview moves.
export function printer(q,{soft,box,cyl,ring,label,halo,flat,shade,kitten,ids,gpu}){
 const pearl='#f1f5fc',graphite='#202b38',metal='#596878',black='#09131e'
 const led=flat('#64dbff'),ice=flat('#cefaff')
 shade(q,0,0,2.4,2.1)
 soft(q,graphite,0,.10,0,1.39,.2,1.23,.08)
 soft(q,pearl,0,.42,0,1.51,.61,1.36,.13)
 soft(q,graphite,0,.714,0,1.48,.13,1.32,.055)
 soft(q,black,0,1.47,-.572,1.35,1.53,.11,.05)
 soft(q,graphite,0,2.225,0,1.45,.105,1.29,.04)
 soft(q,pearl,0,2.36,0,1.52,.26,1.37,.105)
 soft(q,graphite,0,2.49,0,1.21,.026,1,.013)
 for(const s of [-1,1]){
  // Ceramic corner posts, twin guide rails and a suspended print head.
  for(const side of [-1,1]){
   soft(q,pearl,s*.683,1.47,side*.566,.137,1.64,.187,.045)
   box(q,graphite,s*.603,1.47,side*.564,.035,1.5,.12)
  }
  cyl(q,metal,s*.52,1.47,-.432,.039,1.47)
  box(q,led,s*.464,1.47,-.493,.014,1.32,.012)
  box(q,ice,s*.593,1.47,.574,.012,1.35,.012)
  soft(q,graphite,0,.426,s*.677,1.19,.369,.044,.022)
  label(q,'P E T S',0,.43,s*.702,.83,.257,'#cdf5ff','sans-serif',true).rotation.y=s<0?Math.PI:0
  for(let i=-3;i<=3;i++)box(q,graphite,s*.757,.385,i*.084,.015,.182,.034)
 }
 soft(q,metal,0,2.159,0,1.15,.062,.13,.022)
 soft(q,graphite,0,2.079,0,.322,.147,.264,.042)
 cyl(q,led,0,1.994,0,.09,.024)
 cyl(q,graphite,0,.802,0,.552,.088)
 cyl(q,black,0,.85,0,.498,.024)
 ring(q,led,0,.863,0,.487,.015)
 ring(q,led,0,.866,0,.32,.006)
 halo(q,0,.903,.08,1.18,'#1a91ff',.55)
 halo(q,0,1.968,0,.46,'#6fcaff',.32)
 const glass=new T.MeshPhongMaterial({color:0x7399c5,opacity:.102,transparent:true,depthWrite:false,shininess:85})
 soft(q,glass,0,1.47,0,1.376,1.421,1.209,.076).renderOrder=3
 const level={value:1},clock={value:0}
 const material=gpu?new T.ShaderMaterial({
  uniforms:{level,clock},vertexColors:true,
  vertexShader:`varying vec3 ink; varying float y,rim;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    rim=1.-max(0.,dot(normalize(normalMatrix*normal),normalize(-p.xyz)));
    ink=color; y=position.y;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`varying vec3 ink; varying float y,rim;
   uniform float level,clock;
   void main(){
    if(y>level) discard;
    float lines=.86+.14*sin(304.*y-4.*clock);
    float edge=1.-smoothstep(.0,.024,abs(level-y));
    float band=1.-smoothstep(.0,.055,abs(fract(clock*.36)-y));
    vec3 light=vec3(.16,.68,1.)*(.73*rim*rim+edge+.25*band);
    gl_FragColor=vec4(ink*lines+light,1.);
    #include <colorspace_fragment>
   }`
 }):new T.MeshBasicMaterial({vertexColors:true})
 // Reuse the four companion meshes and encode their shell, visor and eyes
 // as vertex colours. Each pet needs just one draw, even during the scan.
 const models=ids.map(id=>{
  const parts=kitten(id,true).children.map(m=>{
   const g=m.geometry,attrs=g.attributes
   const rgb=m.material.isMeshBasicMaterial?0xe5ffff:
    m.material.color.getHex()===0x08272e?0x032052:
    m.material.color.r>.5?0x38bfff:0x146dd1
   const color=new T.Color(rgb),buffer=new T.BufferAttribute(new Float32Array(attrs.position.count*3),3)
   for(let i=0;i<buffer.count;i++)color.toArray(buffer.array,i*3)
   g.setAttribute('color',buffer)
   return g
  })
  const model=new T.Mesh(mergeGeometries(parts),material)
  parts.forEach(p=>p.dispose())
  model.name=id;model.userData.dynamic=true;model.visible=false
  model.scale.setScalar(id==='robot-rabbit'?1:1.35)
  q.add(model)
  return model
 })
 function show(t,still){
  const phase=still?2.5:t%5,index=Math.floor(t/5)%models.length
  const pet=models[index]
  models.forEach(m=>{m.visible=m===pet})
  level.value=Math.min(1,phase/.52,(5-phase)/.52)
  clock.value=still?0:t
  pet.position.y=.928+.018*Math.sin(phase*2.5)
  pet.rotation.y=.84*Math.sin((phase-2.5)*1.12)
  return pet
 }
 show(2.5,true)
 return show
}
