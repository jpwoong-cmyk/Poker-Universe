// First-person projection. Each surface is drawn at its own depth, with a
// second, reflected image below the floor plane. All assets are local.
import {makeVisitors} from './visitors.js?v=31';
const mix=(a,b,v)=>a+(b-a)*v;
function ease(a,b,v){const u=Math.max(0,Math.min(1,(v-a)/(b-a)));return u*u*(3-2*u)}
export function makeCorridor(canvas,poster,getPlaza){
 const c=canvas.getContext('2d',{alpha:false});
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const pairs=[['DAI DI','WAR'],['BAN LUCK','BLACK OR RED'],['IN-BETWEEN','CAPITALISM']].map(row=>row.map(poster));
 const defaults={light:100,shadow:65,rim:80,reflection:48,walk:true,cinema:true};
 const key='poker-universe.arrival.visuals.1';
 let settings={...defaults},w=0,h=0,dpr=1,progress=0,lastTime=0;
 try{const saved=JSON.parse(localStorage.getItem(key));for(const k in defaults){
  if(typeof saved?.[k]===typeof defaults[k])settings[k]=typeof defaults[k]==='boolean'?saved[k]:Math.min(k==='light'?130:100,Math.max(k==='light'?60:0,saved[k]));
 }}catch{}
 const hosts=[0,1].map(i=>{let im=new Image();im.onload=()=>draw(progress,lastTime);im.src=new URL('host'+i+'.png',import.meta.url);return im});
 const bows=new Image();
 bows.src=new URL('bow.webp',import.meta.url);
 const visitors=makeVisitors(()=>draw(progress,lastTime));
 let plaza;
 const block=(x,y,a,b,col)=>{c.fillStyle=col;c.fillRect(x,y,a,b)};
 function grad(x,y,X,Y,...colors){const g=c.createLinearGradient(x,y,X,Y);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
 function bloom(x,y,rx,ry,color,strength){
  if(rx<.4||ry<.4||strength<=0||x+rx<0||x-rx>w||y+ry<0||y-ry>h)return;
  c.save();c.globalAlpha*=Math.min(1,strength);c.translate(x,y);c.scale(rx,ry);
  const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,color);g.addColorStop(1,color+'00');block(-1,-1,2,2,g);c.restore()
 }
 function poly(pts,col){c.beginPath();for(const pt of pts)c.lineTo(...pt);c.closePath();c.fillStyle=col;c.fill()}
 function line(a,b,col,size=1){c.beginPath();c.moveTo(...a);c.lineTo(...b);c.strokeStyle=col;c.lineWidth=size;c.stroke()}
 // The smoked-glass panels are pre-painted once, including their metal edges.
 function glass(i){
  const sheet=document.createElement('canvas');sheet.width=560;sheet.height=440;
  const g=sheet.getContext('2d');
  g.fillStyle=grad(0,0,40,440,'#080f16','#284951','#122932','#08131d');g.fillRect(0,0,560,440);
  for(let j=0;j<42;j++){
   const x=(j*109+i*47)%560,top=112+Math.cos(j*33+i)*68+(j%6)*24;
   g.fillStyle=j%2?'#0a171fa6':'#0f2029dd';g.fillRect(x,top,26,440);
   for(let k=0;k<14;k++)if((j*29+k*7)%11<4){g.fillStyle=(j+k)%4?'#b7e9f044':'#ffdb9970';g.fillRect(x+6,top+8+k*12,8,2)}
  }
  g.fillStyle=grad(0,0,520,250,'#0000006b','#9deaff13','#00000018','#90eaff1a','#07121599');g.fillRect(0,0,560,440);
  for(let x of [0,278,554]){g.fillStyle='#061016';g.fillRect(x,0,6,440);g.fillStyle='#6b8788';g.fillRect(x,0,1,440)}
  return sheet
 }
 const echoes=pairs.map(row=>row.map(img=>{
  const mirror=document.createElement('canvas');mirror.width=64;mirror.height=32;
  const g=mirror.getContext('2d');g.scale(1,-1);g.drawImage(img,0,-32,64,32);return mirror;
 }));
 const panels=[0,1,2].map(glass);
 function draw(p=progress,t=0){
  if(!w||!h)return;
  progress=p;lastTime=t;
  const reduced=motion.matches,cinema=settings.cinema&&!reduced;
  const bob=!reduced&&settings.walk?Math.sin(p*3.14159)*Math.min(1,p*16):0;
  const rim=settings.rim/100,shade=settings.shadow/100,ref=settings.reflection/100;
  const portrait=w<h,cy=h*(portrait?.40:.45),cx=w*.5;
  const f=Math.min(w*(portrait?.79:.73),h*.91)*(cinema?1+.045*ease(.68,1,p):1);
  const end=34,travel=Math.min(1,p/.815),distance=Math.max(5.75,6.68*f/w);
  const z=reduced?end-distance:1+(end-distance-1)*(travel<.86?travel/.93:1-(1-travel)**2/.2604);
  const camY=1.58+Math.sin(p*236)*.018*bob,camX=Math.sin(p*118)*.034*bob;
  const at=(x,y,Z)=>[cx+(x-camX)*f/(Z-z),cy+(camY-y)*f/(Z-z)];
  const axis=(x,y,Z,X,Y,U,col,width)=>line(at(x,y,Z),at(X,Y,U),col,width);
  // Vertical slices preserve the perspective on the six original game boards.
  function sideTexture(img,side,x,a,b,low,high,alpha=1){
   if(!img||b-z<.4)return;
   const start=Math.max(a,z+Math.abs(x)*f/(w*.535)),stop=b;
   if(start>=stop)return;
   const count=Math.min(120,Math.max(5,Math.ceil(Math.abs(at(x,0,start)[0]-at(x,0,b)[0])/3)));
   c.save();c.globalAlpha*=alpha;
   c.beginPath();
   for(const pt of [at(x,high,start),at(x,high,b),at(x,low,b),at(x,low,start)])c.lineTo(...pt);
   c.closePath();c.clip();
   for(let k=0;k<count;k++){
    const l=mix(start,stop,k/count),r=mix(start,stop,(k+1)/count);
    const [u,v]=at(x,high,l),[U,V]=at(x,high,r);
    const src=img.width*(side<0?(l-a)/(b-a):(b-r)/(b-a));
    const height=(high-low)*f/(l-z);
    c.save();c.transform(1,(V-v)/(U-u),0,1,u,v);
    c.drawImage(img,src,0,img.width*(r-l)/(b-a),img.height,Math.min(0,U-u),0,Math.abs(U-u)+.55,height+1);c.restore();
   }c.restore()
  }
  c.setTransform(dpr,0,0,dpr,0,0);
  block(0,0,w,h,grad(0,0,0,h,'#060c13','#0e212c','#183b44','#101f29','#071016'));
  // Approach, bow, open, cross the threshold. All cues follow the narrator clock.
  const open=reduced?0:ease(.835,.956,p),cross=reduced?0:ease(.919,.994,p);
  const S=f/(end-z),[mid,base]=at(0,0,end);
  if(p>.72&&!plaza&&!reduced)plaza=getPlaza?.();
  const zoom=mix(1,Math.max(w/(2.74*S),h/(3.54*S)),cross);
  c.save();c.translate(mix(mid,cx,cross),mix(base-1.79*S,h/2,cross));c.scale(zoom,zoom);
  c.translate(-mid,1.79*S-base);
  const near=z+.36,wallX=3.55,H=4.65;
  function slab(x1,x2,a,b,y,col){
   a=Math.max(a,near);if(a>=b)return;
   poly([at(x1,y,a),at(x2,y,a),at(x2,y,b),at(x1,y,b)],col)
  }
  slab(-wallX,wallX,near,end,H,grad(0,0,0,cy,'#060d14','#16323b','#10202a'));
  slab(-wallX,wallX,near,end,0,grad(0,cy,0,h,'#598487','#213d47','#142b37','#07141d'));
  for(let i=0;i<17;i++){
   const a=i*2,b=a+2;if(b<=near)continue;
   const l=Math.max(a,near);
   axis(-wallX,0,b,wallX,0,b,'#040d14aa',1.2);
   axis(-wallX,H,b,wallX,H,b,'#050e12',2);
   if(i%2===0){
    slab(-1.33,1.33,l,l+.037,H-.035,'#a8dbdc');
    const [x,y]=at(0,H-.04,l),scale=f/(l-z);
    bloom(x,y,scale*2.2,.24*scale,'#82eaff',rim*.38);
    bloom(x,2*cy-y+2*camY*scale,scale*1.7,scale*.21,'#a9f4ff',ref*.26)
   }
  }
  for(const x of [-2.53,-1.46,0,1.46,2.53])axis(x,0,near,x,0,end,'#07171fc9',1);
  for(const side of [-1,1]){
   const X=wallX*side;
   for(let i=7;i>=0;i--){
    const a=2+i*4,b=a+4;if(b<=near)continue;
    sideTexture(panels[i%3],side,X,a,b,.04,H);
    const [x,y]=at(X,0,b),s=f/(b-z);
    block(x-s*.075,y-H*s,s*.15,H*s,grad(x-s*.075,y,x+s*.075,y,'#030b0e','#526268','#101c24','#071115'));
    block(x-s*.011,y-H*s,s*.022,H*s,'#f6d79d');
    bloom(x,y-H*s*.5,s*.22,H*s*.68,'#ffc976',rim*.5);
    bloom(x,y,s*.7,s*.4,'#000609',shade);
    bloom(x,y+s*1.05,s*.16,s*1.95,'#ffce89',ref*.67);
    bloom(x-side*s*.7,y+s*.13,s*1.1,s*.67,'#77cedb',ref*.42);
   }
   for(const y of [.07,.19,4.45,4.57])axis(X,y,near,X,y,end,'#c59b5f',1.5);
   for(const y of [0,H]){
    for(const x of [1.36,1.45,3.23]){
     slab(side*x,side*(x+.023),near,end,y,x===1.45?'#8e714b':'#f4d99c');
    }
   }
   for(let i=2;i>=0;i--){
    const a=6.4+i*8,b=a+4.25;
    if(b<near)continue;
    const X=side*3.38;
    sideTexture(pairs[i][side<0?0:1],side,X,a,b,1.05,3.15);
    if(ref>0)sideTexture(echoes[i][side<0?0:1],side,X,a,b,-3.15,-1.05,ref*.33);
    const l=Math.max(near,a);
    for(const y of [1.02,3.18])axis(X,y,l,X,y,b,'#ffe0a3',1.4);
    const [x,y]=at(X,0,b),s=f/(b-z);
    bloom(x,y,s*.8,s*.57,i===1?'#f8b898':'#89e9f8',ref*.48);
   }
  }
  // Backlit vestibule and centre-opening double doors.

  c.save();c.translate(mid,base);c.scale(S,S);
  block(-3.55,-H,7.1,H,grad(-3.55,0,3.55,0,'#0b141d','#254850','#091620','#254850','#0b141d'));
  for(const d of [-1,1]){
   for(let j=0;j<19;j++)block(d*(1.58+j*.107),-H,.018,H,j%3?'#081922':'#416067');
   for(let k of [1.42,1.51,2.91])block(k*d,-H,.018,H,'#ffe0a1');
  }
  block(-1.42,-3.61,2.84,3.61,'#a28a58');
  block(-1.39,-3.58,2.78,3.58,grad(0,-3.6,0,0,'#7eb9bc','#ffefc9','#fff9e7'));
  c.save();c.beginPath();c.rect(-1.39,-3.58,2.78,3.58);c.clip();
  if(open&&plaza){
   const k=1.01*Math.max(3.58/plaza.height,2.78/plaza.width,w/(plaza.width*S*zoom)*cross,h/(plaza.height*S*zoom)*cross);
   c.drawImage(plaza,-plaza.width*k/2,-1.79-plaza.height*k/2,plaza.width*k,plaza.height*k);
  }
  for(const d of [-1,1]){
   c.save();c.scale(d,1);c.translate(1.41*open,0);
   block(0,-3.58,1.4,3.58,grad(0,-3.1,1.3,-.5,'#061821','#17404a','#0c2229','#102d38','#08151a'));
   block(0,-3.58,.015,3.58,'#ffedb3');
   for(const dx of [.13,.19,1.25])block(dx,-3.48,.011,3.39,'#b09b6c');
   block(.108,-1.74,.044,.72,'#fce4a7');
   c.restore()
  }
  c.restore();
  c.fillStyle='#f7e3b5';c.textAlign='center';c.textBaseline='middle';
  if(S>12){
   c.save();c.scale(.01,.01);c.font='22px Georgia';const sign='FIFTY2 UNIVERSE';
   c.save();
   if('letterSpacing' in c)c.letterSpacing='5px';
   c.fillText('letterSpacing' in c?sign:sign.split('').join(' '),0,-394,262);
   c.restore();
   c.globalAlpha=1-ease(0,.32,open);c.font='68px Georgia';c.fillText('♠',0,-236);c.restore();c.globalAlpha=1-ease(0,.32,open);
   c.beginPath();c.arc(0,-2.36,.52,0,Math.PI*2);c.strokeStyle='#e8ce8c';c.lineWidth=.012;c.stroke();c.globalAlpha=1;
  }
  c.restore();
  bloom(mid,base-1.8*S,S*(.26+open*1.9),S*2.8,'#fff4c9',rim*(.32+.34*Math.sin(open*Math.PI))*(1-open));
  bloom(mid,base+S*.18,S*(1.3+open),S*1.35,'#ffe7b7',ref*(.26+.69*open)*(1-cross));
  for(const d of [-1,1]){
   const [x,y]=at(d*2.12,0,end-.31),s=f/(end-.31-z);
   bloom(x,y-1.53*s,1.02*s,2.57*s,'#8df6ff',rim*.52);
   bloom(x,y,.93*s,.32*s,'#000305',shade);
   const img=hosts[d===-1?0:1];const ready=bows.naturalWidth===2912;
   if(!ready&&!img.naturalWidth)continue;
   const frame=reduced?0:Math.round(12*Math.max(0,Math.min(1,(p-.746)/.037,(.834-p)/.037)));
   function paint(x,y){
    if(ready)c.drawImage(bows,frame*224,d<0?0:336,224,336,x,y,width,height);
    else c.drawImage(img,x,y,width,height);
   }
   const height=s*2.48,width=height*2/3;
   c.save();c.translate(x,y);c.scale(1,-.8);c.globalAlpha=ref*.31;
   paint(-width/2,-height*.95);c.restore();
   bloom(x,y,.63*s,.105*s,'#000000',shade);
   paint(x-width/2,y-height*.95)
  }
  if(!reduced)visitors(c,{p,z,f,at,shade,ref,rim,bloom});
  c.restore();
  const edge=c.createRadialGradient(cx,cy,Math.min(w,h)*.22,cx,cy,Math.hypot(w,h)*.63);
  edge.addColorStop(0,'#01060900');edge.addColorStop(1,'rgba(0,5,9,'+shade*.92+')');block(0,0,w,h,edge);
  if(settings.light!==100)block(0,0,w,h,settings.light<100?'rgba(0,4,9,'+(100-settings.light)/100+')':'rgba(212,245,255,'+(settings.light-100)/270+')');
  if(cinema&&p>0){
   const bar=h*.048*ease(0,.08,p)*(1-cross);block(0,0,w,bar,'#020507');block(0,h-bar,w,bar,'#020507')
  }
 }
 function resize(){const r=canvas.getBoundingClientRect();w=r.width;h=r.height;dpr=Math.min(devicePixelRatio||1,1.6);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);draw(progress,lastTime)}
 const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
 const prefs=document.getElementById('arrivalPrefs');
 function sync(){
  for(const k in defaults){const input=prefs.elements[k];if(input.type==='checkbox')input.checked=settings[k];else{input.value=settings[k];input.nextElementSibling.value=settings[k]+'%'}}
  draw(progress,lastTime);
  try{localStorage.setItem(key,JSON.stringify(settings))}catch{}
 }
 prefs.oninput=e=>{const el=e.target;if(Object.hasOwn(defaults,el.name)){settings[el.name]=el.type==='checkbox'?el.checked:el.valueAsNumber;sync()}};
 prefs.querySelector('[type=reset]').onclick=e=>{e.preventDefault();settings={...defaults};sync()};
 sync();
 return {draw,dispose(){observer.disconnect()}};
}
