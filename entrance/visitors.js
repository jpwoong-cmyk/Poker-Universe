// The aisle is a short, private cinematic. These are staged Plaza NPCs,
// not connected players, and their animation follows the narration clock.
const clamp=v=>Math.max(0,Math.min(1,v));
const smooth=v=>{v=clamp(v);return v*v*(3-2*v)};
const mix=(a,b,t)=>a+(b-a)*t;

// Each beat defines a floor position and, for a stationary pose, its facing.
// Keep the central lane and the attendants' doorway clear.
const ROWS=[[3,4,6],[1,3,4],[0],[0],[0,7],[0,1]];
const rowOffsets=ROWS.map((_,i)=>ROWS.slice(0,i).reduce((n,r)=>n+r.length,0));
const routes=[
 {look:0,beats:[[0,-2.28,12.8,6],[.24,-2.28,12.8,6],[.32,-2.65,13.4,3],[.38,-2.65,13.4,4]],talk:[0,.24]},
 {look:1,beats:[[0,-1.38,13.45,1],[.22,-1.38,13.45,1],[.30,-1.99,14,3],[.38,-2.08,14.3,4]],talk:[0,.22]},
 // A passing visitor, coming from the Plaza.
 {look:2,beats:[[0,1.68,12.8,0],[.13,1.68,9.2,0],[.32,1.96,3.2,0]]},
 // Owner and cat walk towards the camera side by side, with the cat trailing.
 {look:3,beats:[[0,1.34,27,0],[.21,1.34,25,0],[.41,1.48,21,0],[.64,1.8,14.5,0]]},
 {look:4,beats:[[0,-2.72,24.6,7],[.46,-2.72,24.6,7],[.57,-2.67,23.6,0],[.77,-2.70,17,0]],talk:[.31,.46]},
 {look:5,beats:[[0,-1.86,25.8,1],[.49,-1.86,25.8,1],[.61,-1.94,24.3,1],[.79,-2.02,17.2,0]],talk:[.31,.49]},
];

function location(route,p){
 const b=route.beats;
 let i=1;while(i<b.length-1&&p>=b[i][0])i++;
 const a=b[i-1],next=b[i];
 const v=clamp((p-a[0])/(next[0]-a[0]));
 const dx=next[1]-a[1],dz=next[2]-a[2];
 const moving=p>=a[0]&&p<next[0]&&Math.hypot(dx,dz)>.02;
 const direction=moving?(Math.round(Math.atan2(-dx,-dz)/(Math.PI/4))+8)%8:next[3];
 return {x:mix(a[1],next[1],v),z:mix(a[2],next[2],v),direction,moving};
}

export function makeVisitors(onReady){
 const humans=new Image(),cat=new Image();
 // Same Blender artwork as the Plaza; the person atlas is flattened at build
 // time so we don't composite many separate layers every animation frame.
 humans.src=new URL('visitors.webp?v=31',import.meta.url);
 cat.src=new URL('../plaza/robot-pets.webp?v=30',import.meta.url);
 Promise.allSettled([humans.decode(),cat.decode()]).then(()=>onReady?.());

 return function drawVisitors(c,{p,z,f,at,shade,ref,rim,bloom}){
  // The film stops moving when the sound clock is paused.
  const seconds=p*33;
  const fade=1-smooth((p-.76)/.065);
  if(fade<=0)return;
  const actors=[];
  for(const [i,route] of routes.entries()){
   const pos=location(route,p);
   const speaking=!pos.moving&&route.talk&&p>=route.talk[0]&&p<route.talk[1]&&Math.floor(seconds/2.4)%2===i%2;
   const frame=pos.moving?4+Math.floor(seconds*9+i*2)%8:speaking?12+Math.floor(seconds*6)%4:Math.floor(seconds*3+i)%4;
   actors.push({...pos,kind:'person',look:route.look,frame});
  }
  // Offset from the owner's path: slightly behind and more central, so even
  // on portrait screens the robot can be seen beside its human companion.
  const owner=location(routes[3],Math.max(0,p-.012));
  actors.push({x:owner.x-.64,z:owner.z+.24,direction:owner.direction,
   kind:'cat',frame:owner.moving?[1,0,2,0][Math.floor(seconds*10)%4]:0});
  // Draw all floor reflections / shadows first, then the furthest actors first.
  // This prevents a nearer visitor from appearing behind the pet or a friend.
  const projected=actors.sort((a,b)=>b.z-a.z).flatMap(a=>{
   const depth=a.z-z;
   if(depth<1.05)return [];
   const s=f/depth,[x,y]=at(a.x,0,a.z),pet=a.kind==='cat';
   const img=pet?cat:humans;
   if(!img.naturalWidth)return [];
   const iw=pet?160:72,ih=pet?160:100;
   const sx=(pet?a.direction:a.frame)*iw;
   const row=pet?a.frame:rowOffsets[a.look]+Math.max(0,ROWS[a.look].indexOf(a.direction));
   const sy=row*ih;
   const height=s*(pet?.81:2.12),width=height*iw/ih;
   const foot=pet?.89:.92;
   // Keep the extreme close-up sprites from jumping across the frame.
   const opacity=fade*smooth((depth-1.05)/1.25);
   return [{x,y,s,pet,img,iw,ih,sx,sy,height,width,foot,opacity}];
  });
  for(const a of projected){
   const {x,y,s,pet,img,iw,ih,sx,sy,height,width,foot,opacity}=a;
   bloom(x,y,s*(pet?.25:.44),s*(pet?.075:.12),'#000509',shade*.83*opacity);
   if(ref>.01){
    c.save();c.translate(x,y);c.scale(1,-.64);c.globalAlpha*=ref*.23*opacity;
    c.drawImage(img,sx,sy,iw,ih,-width/2,-height*foot,width,height);
    c.restore();
   }
  }
  for(const a of projected){
   const {x,y,s,pet,img,iw,ih,sx,sy,height,width,foot,opacity}=a;
   if(pet)bloom(x,y-s*.36,s*.38,s*.4,'#7fe4dc',rim*.18*opacity);
   c.save();c.globalAlpha*=opacity;
   c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
   c.drawImage(img,sx,sy,iw,ih,x-width/2,y-height*foot,width,height);
   c.restore();
  }
 };
}
