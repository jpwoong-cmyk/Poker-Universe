import * as T from 'three'
import {length} from './trail.js'

// Project parallel to the sun onto y=0. The same atlas repeats every trail
// length. Channels hold the tallest solid, tallest leaf cluster, contact
// shadows and leaf density. Max blending avoids a second depth buffer.
const projection=`
uniform vec3 sunlight;
vec2 toSun(vec3 p){
 return (p.xz-p.y*sunlight.xz/sunlight.y)/vec2(28.,${length}.0)+.5;
}
float altitude(float y){return (y+3.)*.05;}
`
export const lighting=projection+`
uniform sampler2D daylight;
float exposureAt(vec3 p,float time){
 vec2 uv=toSun(p);
 float h=altitude(p.y);
 vec4 layer=texture2D(daylight,uv);
 float wood=smoothstep(.003,.017,layer.r-h);
 vec2 wind=.038*vec2(sin(time*.84+p.z*.48),cos(time*.67+p.x*.33));
 vec4 canopy=texture2D(daylight,uv+wind/vec2(28.,${length}.0));
 float shade=smoothstep(.006,.061,canopy.g-h)*canopy.a;
 return (1.-wood)*(1.-shade);
}
`

export function bakeLight(renderer,groups,sun){
 const height=Math.min(renderer.capabilities.maxTextureSize,matchMedia('(any-pointer:coarse)').matches?2048:4096)
 const map=new T.WebGLRenderTarget(height/4,height,{depthBuffer:false,wrapT:T.RepeatWrapping,
  minFilter:T.LinearFilter,magFilter:T.LinearFilter})
 const scene=new T.Scene(),camera=new T.Camera(),mats=new Map()
 function caster(kind,tex,shift){
  const key=kind+shift
  if(mats.has(key))return mats.get(key)
  const leaves=kind==='canopy'||kind==='twig',floor=kind==='leaf'||kind==='fern'
  const material=new T.ShaderMaterial({
   depthTest:false,depthWrite:false,side:T.DoubleSide,
   blending:T.CustomBlending,blendEquation:T.MaxEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,
   uniforms:{sunlight:{value:sun},tex:{value:tex},shift:{value:shift}},
   defines:{CROWN:+leaves,FLOOR:+floor,CONTACT:+(kind==='leaf')},
   vertexShader:projection+`
    uniform float shift;
    varying vec2 U;
    varying float H;
    void main(){
     U=uv;H=altitude(position.y);
     vec2 pos=toSun(position);
     #if FLOOR
      pos=toSun(vec3(position.x,0.,position.z));
      pos.y+=.00007;
     #endif
     gl_Position=vec4(pos*2.-1.+vec2(0.,shift),0.,1.);
    }`,
   fragmentShader:`uniform sampler2D tex;
    varying vec2 U;
    varying float H;
    void main(){
     #if CROWN
      float leaf=texture2D(tex,U).a;
      if(leaf<.43)discard;
      gl_FragColor=vec4(0.,H,0.,smoothstep(.40,.97,leaf)*.89);
     #elif FLOOR
      #if CONTACT
       float ao=texture2D(tex,U).a*.56;
      #else
       float ao=max(0.,1.-length(vec2((U.x-.5)*2.,U.y*1.3)))*.75;
      #endif
      gl_FragColor=vec4(0.,0.,ao,0.);
     #else
      gl_FragColor=vec4(H,0.,0.,0.);
     #endif
    }`
  })
  mats.set(key,material);return material
 }
 for(const {group,start} of groups)for(const part of group.children){
  if(['ground','water','grass'].includes(part.name))continue
  for(const shift of [0,start<length/2?-2:2]){
   const m=new T.Mesh(part.geometry,caster(part.name,part.material.uniforms.tex.value,shift))
   m.frustumCulled=false;scene.add(m)
  }
 }
 const oldColor=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha()
 renderer.setClearColor(0,0);renderer.setRenderTarget(map);renderer.render(scene,camera)
 renderer.setRenderTarget(null);renderer.setClearColor(oldColor,alpha)
 for(const material of mats.values())material.dispose()
 return map.texture
}

// Integrate sunlight through suspended mist only as far as the first
// visible surface. Evaluate at reduced resolution, then soften sample noise.
export function shafts(daylight,sun){
 const base=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)})
 const scatter=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
 const quad=new T.PlaneGeometry(2,2),screen=new T.Camera(),dims=new T.Vector2()
 const common={
  sunlight:{value:sun},daylight:{value:daylight},depth:{value:base.depthTexture},
  eye:{value:new T.Vector3()},orientation:{value:new T.Matrix3()},lens:{value:new T.Vector2()},
  clip:{value:new T.Vector2()},image:{value:base.texture},shafts:{value:scatter.texture},
  pixel:{value:new T.Vector2()}
 }
 function pass(source){
  const mesh=new T.Mesh(quad,new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:common,
   vertexShader:'varying vec2 U;void main(){U=uv;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:'varying vec2 U;\n'+source}))
  mesh.frustumCulled=false;return mesh
 }
 const haze=pass(projection+`
 uniform sampler2D daylight,depth;
 uniform vec3 eye;
 uniform mat3 orientation;
 uniform vec2 lens,clip;
 void main(){
  vec3 view=orientation*vec3((U*2.-1.)*lens,-1.);
  vec3 ray=normalize(view);
  float z=texture2D(depth,U).r;
  float farthest=clip.x*clip.y/(clip.y-z*(clip.y-clip.x));
  float dist=min(farthest*length(view),25.);
  float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float air=0.;
  for(int i=0;i<32;i++){
   float t=(float(i)+noise)*dist/32.;
   vec3 p=eye+ray*t;
   vec4 sampleLight=texture2D(daylight,toSun(p));
   float a=altitude(p.y);
   float sun=(1.-smoothstep(.003,.016,sampleLight.r-a))*(1.-smoothstep(.18,.75,sampleLight.a)*smoothstep(.0,.052,sampleLight.g-a));
   air+=sun*max(0.,1.-.039*t);
  }
  float cosSun=max(0.,dot(ray,sunlight));
  float falloff=.07+1.18*pow(cosSun,3.)+.79*pow(cosSun,10.)-.88*pow(cosSun,60.);
  gl_FragColor=vec4(vec3(air*dist*.00294*falloff),1.);
 }`)
 const finish=pass(`
 uniform sampler2D image,shafts;
 uniform vec2 pixel;
 void main(){
  vec3 col=texture2D(image,U).rgb;
  vec2 off=pixel*1.43;
  float beam=(texture2D(shafts,U+off).r+texture2D(shafts,U-off).r+
    texture2D(shafts,U+vec2(off.x,-off.y)).r+texture2D(shafts,U+vec2(-off.x,off.y)).r)*.25;
  col+=beam*vec3(1.,.76,.39)*(1.-col*.86);
  col=mix(col,vec3(.925,.943,.965)*col+vec3(.009,.014,.023),1.-smoothstep(.07,.41,col.g));
  gl_FragColor=vec4(col,1.);
 }`)
 return (renderer,scene,camera)=>{
  renderer.getDrawingBufferSize(dims)
  if(dims.x!==base.width||dims.y!==base.height){
   base.setSize(dims.x,dims.y)
   scatter.setSize(Math.ceil(dims.x/3),Math.ceil(dims.y/3))
   common.pixel.value.set(1/dims.x,1/dims.y)
  }
  renderer.setRenderTarget(base);renderer.render(scene,camera)
  common.eye.value.copy(camera.position)
  common.orientation.value.setFromMatrix4(camera.matrixWorld)
  common.lens.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5])
  common.clip.value.set(camera.near,camera.far)
  renderer.setRenderTarget(scatter);renderer.render(haze,screen)
  renderer.setRenderTarget(null);renderer.render(finish,screen)
 }
}
