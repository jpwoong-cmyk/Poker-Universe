export function materials({objects,tiles,stations,zoneById,plazaTagline}){
const project=(x,y)=>[32*x,32*y],clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
function poly(c,p,fill,stroke,lw=1){c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke()}}
function rect(c,x,y,w,d,z,color,stroke){poly(c,[project(x,y,z),project(x+w,y,z),project(x+w,y+d,z),project(x,y+d,z)],color,stroke,.6)}
function shade(hex,k){let n=parseInt(hex.slice(1),16);return '#'+[n>>16,(n>>8)&255,n&255].map(v=>clamp(Math.round(v*k),0,255).toString(16).padStart(2,'0')).join('')}
function line(c,a,b,color,w=1){c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke()}
function ellipse(c,x,y,rx,ry,color,stroke){c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);if(color){c.fillStyle=color;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=1;c.stroke()}}
function text(c,t,x,y,size=12,color='#f0dfb3',align='center',font='600'){c.font=font+' '+size+'px system-ui,sans-serif';c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.fillText(t,x,y)}
function rand(x,y){return ((Math.sin(x*127.1+y*311.7)*43758.5453)%1+1)%1}
// Physical billboard: a scoped canvas recreation of the user's live gateway hero.
const billboardArt=document.createElement('canvas');billboardArt.width=760;billboardArt.height=342;
const bannerCtx=billboardArt.getContext('2d',{willReadFrequently:true}),bannerStatic=document.createElement('canvas');bannerStatic.width=760;bannerStatic.height=342;
const titleFont=88,titleSpacing=-5.2,titleX=30,titleY1=131,titleY2=206;
let bannerGeom=null,boardLastFrame=-1,ballClock={start:null,last:0,x:0,y:0,vx:0,vy:0,stage:0,elapsed:0,doneAt:0};
function spacedTitle(c,str,x,y,paint=true){c.font='normal '+titleFont+'px Georgia, serif';let edges=[];for(let i=0;i<str.length;i++){let ch=str[i],w=c.measureText(ch).width;edges.push({left:x,right:x+w});if(paint)c.fillText(ch,x,y);x+=w+titleSpacing}return {right:x-titleSpacing,edges}}
function buildBannerStatic(){
 let c=bannerStatic.getContext('2d',{willReadFrequently:true});c.fillStyle='#111210';c.fillRect(0,0,760,342);
 c.strokeStyle='#565040';c.lineWidth=1;c.strokeRect(10.5,10.5,739,321);c.fillStyle='#c4a66c';c.font='15px monospace';c.textAlign='left';c.textBaseline='alphabetic';c.fillText('THE STRATEGY ANTHOLOGY / VOL. 01',titleX,39);
 c.fillStyle='#eee8d9';const a=spacedTitle(c,'FIFTY',titleX,titleY1);
 const digitWidth=c.measureText('2').width;
 const b=spacedTitle(c,'2',a.right-digitWidth*.2,titleY2);
 const r=titleFont*.065,dot=b.right+Math.max(r*1.6,titleSpacing+c.measureText('.').width*.5);
 const upper=titleY1-(c.measureText('E').actualBoundingBoxAscent||64)-r;
 const lower=titleY2-(c.measureText('2').actualBoundingBoxAscent||64)-r;
 // Aim for the crown of the single digit before bouncing into the full stop.
 const landingSpeed=(b.edges[0].left+digitWidth*.52-a.right)/Math.sqrt(2*(lower-upper)/(850*titleFont/140));
 bannerGeom={radius:r,start:a.edges[0].left+r,upper,firstEdge:a.right,lower,landingSpeed,secondEdge:b.right,endX:dot,endY:titleY2-r};
 c.fillStyle='#c4a66c';c.font='italic 26px Georgia, serif';plazaTagline.forEach((line,i)=>c.fillText(line,titleX,243+i*29,450));
 c.fillStyle='#aaa79c';c.font='15px Arial,sans-serif';c.fillText('Strategy, not gambling.',titleX,304);
 c.strokeStyle='#c4a66c';c.beginPath();c.moveTo(titleX,317);c.lineTo(729,317);c.stroke();
}
function resetBall(t){let g=bannerGeom,scale=titleFont/140;ballClock={start:t,last:t,x:g.start,y:g.upper,vx:140*scale,vy:0,stage:0,elapsed:0,doneAt:0}}
function advanceBall(t){const g=bannerGeom,b=ballClock,scale=titleFont/140,G=850*scale,REST=.51;if(b.start===null){resetBall(t);return}if(b.stage===4){if(t-b.doneAt>6200)resetBall(t);return}
 // Same rolling, ballistic fall and damped second landing as core/gateway.js.
 let dt=Math.min(Math.max(0,(t-b.last)/1000),.10);b.last=t;while(dt>0&&b.stage!==4){let h=Math.min(dt,1/240);dt-=h;b.elapsed+=h;
 if(b.stage===0){b.x+=b.vx*h;if(b.x>=g.firstEdge){b.x=g.firstEdge;b.vx=g.landingSpeed;b.stage=1}}
 else if(b.stage===1||b.stage===2){b.x+=b.vx*h;if(b.vy!==0||b.y<g.lower||b.stage===1){b.vy+=G*h;b.y+=b.vy*h}if(b.y>=g.lower&&b.vy>=0){b.y=g.lower;b.vy=-b.vy*REST;b.vx=Math.max(g.landingSpeed*.55,b.vx*.85);b.stage=2;if(Math.abs(b.vy)<18*scale)b.vy=0}if(b.stage===2&&b.x>=g.secondEdge)b.stage=3}
 else if(b.stage===3){b.x=Math.min(g.endX,b.x+b.vx*h);b.vy+=G*h;b.y+=b.vy*h;if(b.y>=g.endY&&b.vy>=0){b.y=g.endY;b.vy=-b.vy*REST;b.vx*=.65;if(Math.abs(b.vy)<18*scale){b.vy=0;b.stage=4}}}
 if(b.elapsed>12)b.stage=4;
 }if(b.stage===4){b.x=g.endX;b.y=g.endY;b.doneAt=t}}
// Use the same transparent logo mask as the standard Fire back on the Plaza sign.
const fireMark=document.createElement('canvas'),markImage=new Image();
markImage.onload=()=>{
 fireMark.width=256;fireMark.height=234;
 const ink=fireMark.getContext('2d',{willReadFrequently:true});ink.drawImage(markImage,0,0,256,234);
 ink.globalCompositeOperation='source-in';ink.fillStyle='#000';ink.fillRect(0,0,256,234);
 boardLastFrame=-1; // Redraw once if reduced motion froze the sign before the logo loaded.
};
markImage.src=new URL('j.brand.png',document.baseURI).href;
function drawHeroCard(c,x,y,rotation,front){const w=130,h=184;c.save();c.translate(x,y);c.rotate(rotation*Math.PI/180);c.shadowColor='#0008';c.shadowBlur=12;c.shadowOffsetY=9;c.fillStyle=front?'#e7dfcc':'#dd513b';c.strokeStyle=front?'#9c875c':'#000';c.lineWidth=1.6;c.beginPath();c.roundRect(-w/2,-h/2,w,h,6);c.fill();c.shadowColor='transparent';c.shadowBlur=0;c.stroke();if(!front){c.strokeRect(-w/2+9,-h/2+9,w-18,h-18);c.drawImage(fireMark,-51,-46.5,102,93)}else{c.fillStyle='#181916';c.font='17px Georgia,serif';c.textAlign='left';c.textBaseline='top';c.fillText('A ♠',-w/2+10,-h/2+11);c.font='78px Georgia,serif';c.textAlign='center';c.textBaseline='middle';c.fillText('♠',0,0);c.save();c.rotate(Math.PI);c.font='17px Georgia,serif';c.textAlign='left';c.textBaseline='top';c.fillText('A ♠',-w/2+10,-h/2+11);c.restore()}c.restore()}
function updateBanner(t){if(!bannerGeom)buildBannerStatic();let reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;if(reduced&&boardLastFrame>=0)return;let tick=Math.floor(t/33);if(tick===boardLastFrame)return;boardLastFrame=tick;if(!reduced)advanceBall(t);
 let c=bannerCtx,g=bannerGeom,b=reduced?{x:g.endX,y:g.endY}:ballClock;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,760,342);c.drawImage(bannerStatic,0,0);
 let phase=reduced?0:Math.cos(t/6000*Math.PI*2),angle=-20*phase*Math.PI/180,tilt=(4*phase)*Math.PI/180;
 c.save();c.translate(623,159);c.transform(Math.cos(angle),Math.sin(tilt)*.25,Math.sin(angle)*.11,Math.cos(tilt),0,0);drawHeroCard(c,31,0,17,false);drawHeroCard(c,-24,0,-12,true);c.restore();
 let gr=c.createRadialGradient(b.x-g.radius*.42,b.y-g.radius*.48,.5,b.x,b.y,g.radius);gr.addColorStop(0,'#ffb4ac');gr.addColorStop(.2,'#ed7770');gr.addColorStop(.55,'#b83b40');gr.addColorStop(1,'#641b24');c.fillStyle=gr;c.shadowColor='#0009';c.shadowBlur=2;c.shadowOffsetY=1.5;c.beginPath();c.arc(b.x,b.y,g.radius,0,Math.PI*2);c.fill();c.shadowColor='transparent';c.shadowBlur=0;c.shadowOffsetY=0;
}
const floorMark={x:34.5,y:23.5,rx:115,ry:70};
function floorMarkPlane(c){c.translate(480,300);c.scale(4,4)}
function drawFloorBase(c){c.save();floorMarkPlane(c);let {rx,ry}=floorMark;ellipse(c,0,0,rx+3,ry+3,'#bba783','#918362');ellipse(c,0,0,rx,ry,'#253e38','#c2a467');ellipse(c,0,0,rx-5,ry-5,'#203530','#a58d60');ellipse(c,0,0,rx-11,ry-11,null,'#786847');
 c.strokeStyle='#a38a52';c.lineWidth=.8;for(let i=0;i<4;i++){let a=Math.PI/2*i;let xx=Math.cos(a)*(rx-7),yy=Math.sin(a)*(ry-7);c.save();c.translate(xx,yy);c.rotate(a);poly(c,[[0,-3],[4,0],[0,3],[-4,0]],'#b39b62');c.restore()}
 c.restore()}
function drawFloorGlow(c,t,force=false){if(!force&&!visible(floorMark.x,floorMark.y,6,5))return;let reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;let pulse=reduced?.78:.70+.16*Math.sin(t/1700);c.save();floorMarkPlane(c);c.globalAlpha=pulse;c.shadowColor='#e4c578';c.shadowBlur=22;ellipse(c,0,0,floorMark.rx-6,floorMark.ry-6,null,'#e5ca8e');c.shadowBlur=0;c.globalAlpha=1;
 c.textAlign='center';c.textBaseline='middle';c.fillStyle='#e9d3a0';c.font='normal 28px Georgia,serif';c.shadowColor='#f4d688';c.shadowBlur=17*pulse;c.fillText('FIFTY',0,-18);c.font='normal 27px Georgia,serif';c.fillText('2',0,12);c.shadowBlur=0;c.fillStyle='#ae3d41';c.beginPath();c.arc(c.measureText('2').width/2+5,19,3.3,0,Math.PI*2);c.fill();
 c.font='9px monospace';c.fillStyle='#cfb88b';plazaTagline.forEach((line,i)=>c.fillText(line.toUpperCase(),0,32+i*11,126));c.restore()}
let woodlandTile;
function fieldPattern(c,x,y,w,d,z,opacity){
 if(!woodlandTile){
  woodlandTile=document.createElement('canvas');woodlandTile.width=96;woodlandTile.height=96;
  const g=woodlandTile.getContext('2d',{willReadFrequently:true});g.fillStyle='#56613e';g.fillRect(0,0,96,96);
  for(let i=0;i<230;i++){
   const X=Math.floor(rand(i,3)*96),Y=Math.floor(rand(i,4)*96);
   g.fillStyle=['#202e25','#887552','#a8a278','#36492e','#6b7346'][i%5];
   for(let j=0;j<7;j++)g.fillRect(X+Math.floor(rand(i,j+6)*10),Y+Math.floor(rand(j+8,i)*7),2+Math.floor(rand(i,j)*6),3);
  }
 }
 c.save();c.globalAlpha*=opacity;c.translate(...project(x,y,z));c.transform(32,0,0,32,0,0);
 c.imageSmoothingEnabled=false;c.drawImage(woodlandTile,0,0,96,96*d/w,0,0,w,d);c.restore();
}
// Share the same black-to-red stops between the sign and the floor.
function blackRed(c,left,right){
 const g=c.createLinearGradient(left,0,right,0);
 ['#08090e','#150e16','#5f0b1b','#b70e24','#ee2633'].forEach((col,i)=>g.addColorStop(i/4,col));
 return g;
}
function exchangeFloor(){
 const {x,y,w,h}=zoneById.capitalism;
 for(let i=0;i<3;i++){
  const inset=.25+i*.12;
  rect(bg,x+inset,y+inset,w-2*inset,h-2*inset,0,'transparent',i===1?'#eef5f9':'#1c3346');
 }
 // Brushed steel strips set into the slate lobby.
 for(const dx of [1,8.75])rect(bg,x+dx,y+.5,.22,h-1,0,'#243749','#ccd7db');
 for(let j=0;j<5;j++)rect(bg,43.4+j*.62,43.45-(j+1)*.39,.44,(j+1)*.39,0,'#cedee44d','#c2d7e38a');
}
function classicMat(st){
 const x=st.x-.85,y=1.1,w=st.w+1.7,d=5.9;
 bg.save();bg.translate(...project(x,y));bg.transform(32,0,0,32,0,0);
 const panel=(u,v,width,height,fill,edge,lineWidth=.045)=>{
  bg.fillStyle=fill;bg.fillRect(u,v,width,height);
  if(edge){bg.strokeStyle=edge;bg.lineWidth=lineWidth;bg.strokeRect(u,v,width,height)}
 };
 if(st.id==='big-two'){
  panel(0,0,w,d,'#472a1b','#c89154',.12);
  panel(.18,.18,w-.36,d-.36,'#11543b','#91603c',.16);
  const felt=bg.createRadialGradient(w/2,d/2,0,w/2,d/2,4);
  felt.addColorStop(0,'#148058');felt.addColorStop(1,'#064834');
  panel(.36,.36,w-.72,d-.72,felt,'#d9ba77',.026);
  for(let i=0;i<1600;i++)panel(rand(i,7)*(w-.8)+.4,rand(4,i)*(d-.8)+.4,.034,.025,'#d7eac61c');
  for(let i=1;i<8;i++)for(let v of [.12,d-.12])panel(i*w/8,v,.07,.07,'#e6c680');
 }else if(st.id==='ban-luck'){
  panel(0,0,w,d,'#711216','#ffc866',.08);
  panel(.2,.2,w-.4,d-.4,'#ba211b','#f7ba44');
  for(const u of [0,w])for(const v of [0,d]){
   bg.save();bg.translate(u,v);bg.scale(u?-1:1,v?-1:1);
   bg.strokeStyle='#ffd474';bg.lineWidth=.065;bg.beginPath();bg.moveTo(.45,1.65);
   for(const pt of [[.45,.45],[1.65,.45],[1.65,.85],[.85,.85],[.85,1.65],[.45,1.65]])bg.lineTo(...pt);
   bg.stroke();bg.restore();
  }
  for(let r of [1.55,1.43]){bg.beginPath();bg.arc(w/2,d/2,r,0,Math.PI*2);bg.strokeStyle='#ffcc605e';bg.lineWidth=.055;bg.stroke()}
 }else{
  panel(0,0,w,d,'#14151b','#ffad2b',.1);
  panel(.22,.22,w-.44,d-.44,'#25242a','#d83729',.07);
  for(const u of [.53,w-.53]){
   for(let i=0;i<11;i++)panel(u-.09,.55+i*.45,.18,.23,i===5?'#ff3b26':'#eaa137');
  }
  for(const u of [1.55,3.85,6.15]){
   const middle=u===3.85;
   panel(u-.74,2.52,1.48,2.15,middle?'#4d2224':'#322c24',middle?'#f4452a':'#eca33a',.055);
  }
 }
 bg.restore();
}
const creatorSignArt=document.createElement('canvas');creatorSignArt.width=720;creatorSignArt.height=190;
let creatorSignKey=null;
function drawCompanySign(c,o){
 const art=creatorSignArt,ac=art.getContext('2d',{willReadFrequently:true}),logo=document.querySelector('.brand-logo'),ready=!!(logo&&logo.complete&&logo.naturalWidth);
 if(creatorSignKey!==ready){creatorSignKey=ready;ac.fillStyle='#172a24';ac.fillRect(0,0,720,190);ac.strokeStyle='#d2b476';ac.lineWidth=3;ac.strokeRect(7,7,706,176);ac.strokeStyle='#9f8a53';ac.lineWidth=1;ac.strokeRect(14,14,692,162);
  if(ready){ac.save();ac.filter='invert(1)';let h=128,w=h*logo.naturalWidth/logo.naturalHeight;ac.drawImage(logo,24+(142-w)/2,31,w,h);ac.restore()}else{text(ac,'jDeaMouse',92,78,20,'#dfc58d')}
  ac.fillStyle='#f0e4c9';ac.font='38px Georgia,serif';ac.textAlign='left';ac.textBaseline='middle';ac.fillText('The Mouse Has Ideas.',184,59);
  ac.font='19px monospace';ac.fillStyle='#d8bd85';ac.fillText('IMAGINATION IN CREATION',184,105);
  ac.font='15px system-ui,sans-serif';ac.fillStyle='#c3c2ab';ac.fillText('© 2026 jDeaMouse. All rights reserved.',184,145);
 }
}

const bg=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
bg.canvas.width=2048;bg.canvas.height=1536
function surface(){
 for(let [key,id] of tiles){
  let [x,y]=key.split(',').map(Number),tone=zoneById[id].floor[Math.floor(rand(x,y)*4)]
  bg.fillStyle=tone;bg.fillRect(x*32,y*32,32,32)
  bg.fillStyle=id==='social'?'#10393318':'#05151737';bg.fillRect(x*32,y*32,32,32)
  bg.strokeStyle='#020f1440';bg.strokeRect(32*x,32*y,32,32)
 }
const redFloor=blackRed(bg,project(30,45)[0],project(40,39)[0]);
 bg.save();bg.globalAlpha=.86;rect(bg,30,37,10,10,0,redFloor,'#b38a5a');bg.restore();
 exchangeFloor();
 fieldPattern(bg,20,37,10,10,0,.56);
 function lightAt(x,y,rx,ry,strength=.3){const [sx,sy]=project(x,y);bg.save();bg.translate(sx,sy);bg.scale(rx,ry);const g=bg.createRadialGradient(0,0,.03,0,0,1);g.addColorStop(0,'rgba(247,205,123,'+strength+')');g.addColorStop(.36,'rgba(241,201,117,'+(strength*.47)+')');g.addColorStop(1,'rgba(241,201,117,0)');bg.fillStyle=g;bg.fillRect(-1,-1,2,2);bg.restore()}
 for(const o of objects.filter(o=>o.type==='lamp'))lightAt(o.x+.2,o.y+.2,85,38,.38);
 for(const st of stations)lightAt(st.x+st.w/2,st.y+st.d/2,150,64,.25);
 lightAt(11.9,23.7,180,73,.20);lightAt(floorMark.x,floorMark.y,183,80,.20);
 function rug(x,y,w,d,col){rect(bg,x,y,w,d,0,shade(col,.82),'#bea66d');rect(bg,x+.12,y+.12,w-.24,d-.24,0,col,'#c6aa70');rect(bg,x+.26,y+.26,w-.52,d-.52,0,shade(col,.95),'#d4b77a');for(let xx=x+.45;xx<x+w-.34;xx+=.75)for(let yy=y+.45;yy<y+d-.34;yy+=.75)if((Math.floor(xx*10)+Math.floor(yy*10))%2===0)rect(bg,xx,yy,.14,.14,0,'#c8b08067')}
 for(const [x,y] of [[15.5,18.5],[28,15],[43,15],[28,27],[43,27],[10,29]])rug(x-1.05,y-.45,5.9,4.1,'#305c4f');
 for(const st of stations){if(!st.back){classicMat(st);continue}if(st.id==='capitalism')continue;let south=st.back==='yMax';rug(st.x-.85,south?40.6:1.1,st.w+1.7,south?6.2:5.9,st.theme[0])}
 rect(bg,30.94,40.89,8.12,5.62,0,redFloor,'#f1cd86');
 fieldPattern(bg,20.96,40.91,8.08,5.58,0,.82);
 rug(51.2,40.1,10.6,6.65,'#3d6153');rug(8.1,40.1,10.6,6.65,'#38564b');
 // Flush brass inlays around the main hall; the centre remains walkable.
 for(let x=18;x<62;x+=1.4)rect(bg,x,11.9,.34,.34,0,'#ab925d');
 for(let x=7;x<61;x+=1.4)rect(bg,x,36.0,.34,.34,0,'#ab925d');
 rect(bg,11.1,7,3.8,8.5,0,'#2d5445','#ac955e');rect(bg,11.24,7.14,3.52,8.2,0,'#356050','#d1b475');
 for(let y=7.6;y<15;y+=1.1)rect(bg,12.78,y,.45,.45,0,'#a48e5a');
 // Warm luminous brass strips, set into the stone rather than raised.
 function inlay(x1,y1,x2,y2){const a=project(x1,y1),b=project(x2,y2);bg.save();bg.shadowColor='#f3c76c';bg.shadowBlur=12;line(bg,a,b,'#cc9d48bb',5);bg.shadowBlur=4;line(bg,a,b,'#f7d98a',1.8);bg.restore()}
 inlay(17.2,11.52,61.7,11.52);inlay(7.4,36.38,61.7,36.38);
 inlay(3.5,12,3.5,14);inlay(3.5,17,3.5,30.4);
 rect(bg,2.17,16.9,2.3,1.06,0,'#213c37','#b3915b');
 rect(bg,2.29,17.02,2.06,.82,0,'#25483f','#9d804c');
 lightAt(3.25,17.2,80,31,.55);
 inlay(61.2,12,61.2,35.8);
 // Entrances get a softly glowing threshold.
 inlay(11.15,10.15,14.85,10.15);
 function floorLabel(x,y,t){let p=project(x,y,0);bg.save();bg.translate(...p);text(bg,t,0,0,14,'#e3cc94b0','center','700');bg.restore()}
 floorLabel(13,7.4,'ARRIVAL / EXIT');floorLabel(39,10.7,'CLASSICAL GAMES');floorLabel(35,39.25,'UNIVERSES');
 floorLabel(13.5,39.45,'COMMUNITY OFFICE');floorLabel(56.5,39.45,'GENERAL SHOP');

 // Soft daylight pools and the occlusion from the ceiling crossbars.
 bg.save();bg.beginPath()
 for(const k of tiles.keys()){
   const [x,y]=k.split(',').map(Number)
   bg.rect(32*x,32*y,32,32)
 }
 bg.clip()
 for(let x of [13,25,37,49,61])for(let y of [12,24,36]){
  bg.save();bg.translate((x+2.3)*32,(y-2)*32);bg.transform(1,.19,-.26,1,0,0)
  const gl=bg.createRadialGradient(0,0,12,0,0,230)
  gl.addColorStop(0,'#ffefd433');gl.addColorStop(1,'#fff5dc00');bg.fillStyle=gl;bg.fillRect(-230,-230,460,460)
  bg.fillStyle='#fff5d911'
  for(let i=-3;i<3;i++)for(let j=-1;j<1;j++)bg.fillRect(j*100,i*51,93,45)
  bg.restore()
 }
 // Precompute the soft shadow behind each piece of furniture on the tile atlas.
 for(const o of objects){
  if(['companySign','billboard','lamp'].includes(o.type))continue
  const x=o.x*32,z=o.y*32,w=o.w*32,d=o.d*32
  bg.fillStyle='#051d201b'
  for(let i=0;i<7;i++)bg.fillRect(x+2-i,z-2-i,w+2*i+1,d+2*i)
  bg.fillStyle='#03161840';bg.fillRect(x+1,z,w,d)
 }
 bg.restore()
 return bg.canvas
}

return {surface,creatorSignArt,drawCompanySign,drawFloorBase,drawFloorGlow,updateBanner,billboardArt,markImage,floorMark}
}
