import * as T from 'three'
export function seed(n){return ()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296)}
// Botanical silhouettes for the cutout cards. The five deeply lobed leaf blades
// have smaller serrations and a translucent midrib.
function sheet(size,draw){
 const c=document.createElement('canvas');c.width=c.height=size
 const g=c.getContext('2d');g.scale(size/1024,size/1024);draw(g)
 const t=new T.CanvasTexture(c);t.anisotropy=2;return t
}
function maple(g,x,y,r,a,col){
 g.save();g.translate(x,y);g.rotate(a);g.scale(r,r)
 g.fillStyle=col;g.beginPath();g.moveTo(0,0)
 for(let i=-3;i<=3;i++){
  let l=[1,.88,.7,.43][Math.abs(i)]
  g.rotate(i===-3?-2.19:.73)
  for(const [u,v] of [[-.16,.36],[-.24,.58],[-.14,.54],[-.17,.73],[-.095,.68],[0,1],[.09,.69],[.16,.74],[.13,.55],[.22,.62],[.15,.35],[.08,.21]])g.lineTo(l*u,-l*v)
 }
 g.lineTo(0,0);g.fill();g.rotate(-2.19)
 g.lineWidth=.019;g.strokeStyle='#5a240b8a';g.beginPath();g.moveTo(0,.32);g.lineTo(0,-.79);g.stroke();g.restore()
}
export function cards(){
 const r=seed(258)
 function spray(branch){
  return sheet(1024,g=>{
   function stem(x,y,a,l,n){
    let dx=x+Math.sin(a)*l,dy=y-Math.cos(a)*l
    g.beginPath();g.moveTo(x,y);g.lineTo(dx,dy);g.lineWidth=n*n*.55+.75;g.strokeStyle='#2b1e18';g.stroke()
    if(n>0)for(let i=-1;i<=1;i++)stem(dx,dy,a+i*(.53+.48*r())+r()*.5-.25,l*(.54+r()*.3),n-1)
    else for(let j=0;j<12;j++){
     const xx=dx+75*(r()-.5),yy=dy+88*(r()-.5)
     let v=25+r()*36+14*Math.sin(dx*.019+dy*.011)
     maple(g,xx,yy,9+r()*26,r()*6.28,'hsl('+(18+r()*28)+',90%,'+v+'%)')
    }
   }
   if(branch)stem(495,990,0,245,4)
   else for(let j=0;j<7;j++)stem(520,525,j*.9,110+r()*68,3)
  })
 }
 return [spray(false),spray(true),sheet(128,g=>maple(g,510,675,650,0,'#ffb338')),sheet(512,g=>{
  for(let i=-8;i<=8;i++){
   const angle=i*.175,len=440+r()*480
   g.save();g.translate(512,1024);g.scale(.55,1);g.rotate(angle*.92)
   g.beginPath();g.strokeStyle='#8b9137';g.lineWidth=5;g.moveTo(0,0);g.lineTo(0,-len);g.stroke()
   for(let j=0;j<23;j++){
    let v=j/23,p=len*(.19+v*.79)
    for(let sign of [-1,1]){
     let l=sign*(1-v*.83)*(90+r()*75)
     g.fillStyle='hsl('+(66+r()*19)+',53%,'+(20+27*r()+v*13)+'%)'
     g.beginPath();g.moveTo(0,-p);g.quadraticCurveTo(.5*l,-p-32,l,-p-Math.abs(l)*.55);g.quadraticCurveTo(l*.5,-p,0,-p+9);g.fill()
    }
   }
   g.restore()
  }
 })]
}
