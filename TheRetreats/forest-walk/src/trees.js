import * as T from 'three'
export function seed(n){return ()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296)}
// Botanical silhouettes for the cutout cards. The five deeply lobed leaf blades
// have smaller serrations and a translucent midrib.
function sheet(size,draw){
 const c=document.createElement('canvas');c.width=c.height=size
 const g=c.getContext('2d');g.scale(size/1024,size/1024);draw(g)
 const t=new T.CanvasTexture(c);t.premultiplyAlpha=true;t.anisotropy=2;return t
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
   if(branch)stem(512,1024,0,213,4)
   else for(let j=0;j<7;j++)stem(520,525,j*.9,110+r()*68,3)
  })
 }
 return [spray(false),spray(true),sheet(256,fallen),sheet(512,g=>{
  // One frond with paired pinnae, mapped along a curved stalk.
  g.beginPath();g.moveTo(512,1024);g.lineTo(499,53);g.lineTo(525,53)
  g.fillStyle='#9b9446';g.fill()
  for(let j=0;j<20;j++)for(const sign of [-1,1]){
   const t=j/20,l=(145+280*Math.sin(t**.6*Math.PI))*(1-.49*t)*(.83+.17*r())
   const y=917-t*855-(sign>0?7:0)
   g.save();g.translate(512,y);g.scale(sign,1)
   g.fillStyle='hsl('+(65+r()*22)+',46%,'+(29+9*r()+12*t)+'%)'
   g.beginPath();g.moveTo(0,-8)
   for(let i=0;i<19;i++){
    const v=i/18
    g.lineTo(v*l,-Math.sin(v*1.53)*50-v*31-(1-v)*19-(i%2)*9)
   }
   for(let i=18;i>=0;i--){
    const v=i/18
    g.lineTo(v*l,-v*71+(1-v)*12+(i%2)*8)
   }
   g.fill();g.strokeStyle='#ddd57990';g.lineWidth=3;g.beginPath();g.moveTo(0,-7)
   g.quadraticCurveTo(l*.56,-24,l,-85);g.stroke();g.restore()
  }
 })]
}

// A separate close-up texture keeps individual blades, veins and torn edges
// visible when the walker looks straight down.
function fallen(g){
 const r=seed(704)
 g.translate(512,645)
 g.lineCap='round'
 function line(x,y,u,v,width,ink){
  g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.lineWidth=width;g.strokeStyle=ink;g.stroke()
 }
 line(0,0,-57,348,11,'#733825')
 line(0,0,-59,348,3,'#deb176')
 for(const j of [3,-3,2,-2,-1,1,0]){
  g.save()
  const l=[573,525,429,291][Math.abs(j)]*(.93+.07*r())
  g.rotate(j*.743+.06*r())
  g.beginPath();g.moveTo(0,0)
  const points=[]
  for(let i=0;i<=32;i++){
   let t=i/32,a=(.215*Math.sin(Math.PI*t)**1.29*(.88+.26*t)+.032*(1-t))
   const bend=.055*t*t
   let left=-(a+r()*.044)*(i%2?.8:1.11),right=(a+r()*.042)*(i%2?.8:1.11)
   if(i===32)left=right=0
   g.lineTo((bend+left)*l,-t*l)
   points.unshift([(bend+right)*l,-t*l])
  }
  for(let pt of points)g.lineTo(...pt)
  const grad=g.createLinearGradient(-l*.29,0,l*.27,0)
  for(const [p,c] of [[0,'#7a513b'],[.25,'#d9af7d'],[.49,'#fbe3bd'],[.505,'#b38058'],[.88,'#f2dca7'],[1,'#8a5643']])grad.addColorStop(p,c)
  g.fillStyle=grad;g.fill()
  g.clip()
  for(let i=1;i<14;i++){
   let t=i/16
   for(let sign of [-1,1])line(l*.055*t*t,-t*l,sign*.31*l,-(t+.21)*l,3.5,'#ffebbe77')
  }
  for(let i=0;i<190;i++){
   g.fillStyle=r()>.3?'#70271637':'#fff7cb45'
   g.beginPath();g.arc((r()-.5)*.55*l,-l*r(),1+r()**5*10,0,Math.PI*2);g.fill()
  }
  g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(0,-l*.6,l*.055,-l);g.lineWidth=5;g.strokeStyle='#ffefc8';g.stroke()
  g.restore()
 }
}
