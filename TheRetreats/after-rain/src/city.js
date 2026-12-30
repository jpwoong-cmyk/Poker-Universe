// Minato photograph by David Kernan, CC BY 4.0. See the in-room credit.
const TAU=Math.PI*2
export const skyline={cx:1620, horizon:1024, left:460, top:464, w:2320, h:1305}
export const beaconPixels=[[440,114],[180,121],[351,208],[67,303],[576,173],[745,230],[568,180]]
export function skyPoint(u,v){
 const a=(skyline.left+u/880*skyline.w-2048)*Math.PI/4096
 return [95*Math.sin(a),1.4+75*(1-(skyline.top+v/495*skyline.h)/1024),-95*Math.cos(a)]
}
function surface(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d')
}
function seeded(s){return ()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)}
function wash(g,y,end,...c){
 const a=g.createLinearGradient(0,y,0,end)
 c.forEach((col,i)=>a.addColorStop(i/(c.length-1),col));g.fillStyle=a;g.fillRect(0,y,g.canvas.width,end-y)
}
export function city(photo){
 const r=seeded(2137),g=surface(4096,2048),{left,top,w,h}=skyline
 g.fillStyle='#0b1a2c';g.fillRect(0,0,4096,2048)
 // Wrap lower, less prominent sections around each side, leaving the tower unique.
 function part(x,width,from,to){
  g.save();g.translate(x+width,top);g.scale(-1,1)
  g.drawImage(photo,from*photo.width,0,(to-from)*photo.width,photo.height,0,0,width,h)
  g.restore()
 }
 part(0,left,0,left/w)
 part(left+w,4096-left-w,.538,1)
 g.drawImage(photo,left,top,w,h)
 wash(g,0,top+154,'#09111c','#0b1729','#0d2032','#0b1c2a','#0b1c2a00')
 wash(g,top+h-244,2048,'#07152500','#0a1625ef','#09111c')
 // Compress the brightest windows and cool shadows before scattering their light.
 let data=g.getImageData(0,0,4096,2048),a=data.data
 for(let i=0;i<a.length;i+=4){
  const lum=(a[i]*.21+a[i+1]*.72+a[i+2]*.07)/255
  const v=.70+.48*lum
  a[i]=a[i]*v*1.02+2;a[i+1]=a[i+1]*v*.967+5;a[i+2]=a[i+2]*v*1.13+9
 }
 g.putImageData(data,0,0)
 // Preserve the warmer beacon against the cooler haze.
 const sodium=g.createRadialGradient(1620,1044,5,1620,1044,210)
 sodium.addColorStop(0,'#ff700e36');sodium.addColorStop(1,'#ff5b0b00')
 g.globalCompositeOperation='screen';g.fillStyle=sodium;g.fillRect(1400,812,450,462)
 g.globalCompositeOperation='source-over'
 const fog=surface(1024,512)
 fog.drawImage(g.canvas,0,0,1024,512)
 g.globalCompositeOperation='screen'
 g.filter='blur(16px)';g.globalAlpha=.17;g.drawImage(fog.canvas,0,0,4096,2048)
 g.filter='none';g.globalAlpha=1
 for(let i=0;i<142;i++){
  const x=r()*4096,y=610+r()*560,w=90+290*r()
  g.save();g.translate(x,y);g.scale(1,.16+r()*.17)
  let grad=g.createRadialGradient(0,0,0,0,0,w)
  grad.addColorStop(0,'rgba(117,157,182,'+(.02+r()*.048)+')');grad.addColorStop(1,'#48699200')
  g.fillStyle=grad;g.fillRect(-w,-w,w*2,w*2);g.restore()
 }
 g.globalCompositeOperation='source-over'
 wash(g,0,530,'#09111c','#09111ca0','#09111c00')
 wash(g,1620,2048,'#09111c00','#09111c')
 return g.canvas
}
// A second depth layer with balconies, office interiors and roof fixtures.
function facades(){
 const g=surface(1024,1024),r=seeded(407)
 const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
 for(let i=0;i<4;i++){
  const X=i*256
  rect(X,0,256,1024,['#152435','#122236','#172a3b','#152231'][i])
  for(let y=16;y<1024;y+=31){
   const occupied=r()<.08
   for(let x=X+6;x<X+246;x+=22){
    const lit=r()<(occupied?.86:.19)
    const tint=r()<.56?'#ffbf81':r()<.53?'#8accdf':'#c7d0c8'
    rect(x,y,19,22,'#071222')
    if(lit){
     g.globalAlpha=.24+r()*.71
     rect(x+1,y,17,19,tint)
     rect(x+2,y+1,15,2,'#ffffec')
     rect(x+1,y+4,r()*11,16,'#34425499')
     rect(x+1,y+16,17,3,'#2b28378b')
     g.globalAlpha=1
    }
    rect(x+9,y,1,21,'#122134')
    if(i%2===0){rect(x,y+9,20,1,'#121e2b');rect(x,y+13,20,8,'#0a182ca8')}
    if(i===3)rect(x-1,y-1,3,31,'#374458')
   }
   rect(X,y+22,256,3,i===0?'#324052':'#202e3c')
   rect(X,y+25,256,3,'#0a1623')
  }
  rect(X,0,256,3,'#495969')
  rect(X,4,256,3,'#091426')
  rect(X,0,5,1024,'#293446')
  rect(X+247,0,9,1024,'#071123')
 }
 return g.canvas
}
export function district(add,solid){
 const tex=facades(),panels=[],roofs=[],edges=[],leds=[],R=seeded(478)
 function plane(p,a,b,c,d,u=0,v=1,U=1,V=0){
  p.push(...a,u,v,...b,U,v,...c,U,V,...a,u,v,...c,U,V,...d,u,V)
 }
 function box(X,Y,Z,w,h,d,p=edges){
  const A=[X,Y,Z],B=[X+w,Y,Z],C=[X+w,Y,Z-d],D=[X,Y,Z-d]
  const below=([x,y,z])=>[x,y-h,z]
  plane(p,A,B,C,D)
  for(const [m,n] of [[A,B],[B,C],[D,A]])plane(p,m,n,below(n),below(m))
 }
 // The shorter buildings are near enough to move independently of the skyline.
 for(const [X,Z,Y,w,d,k] of [
  [-47,-31,3,9,7,1],[-34,-34,-6,9,9,2],[-21,-29,-5.5,7,8,0],
  [-15,-42,-9.9,6,5,3],[7,-33,-4.4,7,7,1],[17,-30,-1.3,9,7,3],
  [32,-35,2.4,12,7,0],[40,-18,-1.1,10,9,2],[-35,-16,2,8,9,2],
  [-15,-17,-8,6,6,1],[3,-16,-6,5,5,0],[12,-18,-5.8,8,5,2],[-26,-21,-8,10,5,3]
 ]){
  const [A,B,C,D]=[[X,Y,Z],[X+w,Y,Z],[X+w,Y,Z-d],[X,Y,Z-d]]
  const below=([x,y,z])=>[x,y-w*3.52,z]
  plane(roofs,A,B,C,D)
  for(const [m,n] of [[A,B],[B,C],[D,A]])plane(panels,m,n,below(n),below(m),k*.25+.001,1,(k+1)*.25-.001,0)
  box(X,Y+.135,Z,w,.15,.12);box(X+w*.42,Y+1.24,Z-d*.48,w*.38,1.24,d*.42)
  for(let j=0;j<6;j++)box(X+.48+j*w*.11,Y+.45,Z-.75-R()*.5,.49,.45,.59)
  for(let j=0;j<3;j++)box(X+w*.23+j*.42,Y+1.7+R()*.63,Z-2,.036,2.45,.036)
  box(X+w*.87,Y+.64,Z-1,.04,.65,.04);box(X+w*.87,Y+.7,Z-1,.053,.068,.066,leds)
 }
 for(const [p,c] of [[panels,tex],[roofs,solid('#273342')],[edges,solid('#111e2c')],[leds,solid('#ee634c')]])add(new Float32Array(p),c)
}
