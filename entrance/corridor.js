// Perspective-projected first-person hall. No external 3D library or new art assets.
export function makeCorridor(canvas,poster){
 const c=canvas.getContext('2d',{alpha:false});
 let w=1,h=1,dpr=1,progress=0,frame=0;
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const pairs=[['DAI DI','WAR'],['BAN LUCK','BLACK OR RED'],['IN-BETWEEN','CAPITALISM']];
 const posters=pairs.map(pair=>pair.map(poster));
 const poly=(pts,fill,stroke)=>{if(pts.length<3)return;c.beginPath();c.moveTo(...pts[0]);pts.slice(1).forEach(p=>c.lineTo(...p));c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=.8;c.stroke()}};
 function draw(p=progress,t=0){
  progress=p;const z=motion.matches?1:Math.min(29.6,1+p*28.6),camY=1.7+(motion.matches?0:Math.sin(t*.004)*.025),camX=motion.matches?0:Math.sin(t*.0011)*.035;
  const f=Math.min(w*(w<h?.58:.84),h*1.03),cx=w/2,cy=h*.45,near=.27;
  const project=([x,y,Z])=>[cx+(x-camX)*f/(Z-z),cy-(y-camY)*f/(Z-z)];
  function clipped(points){
   const out=[];for(let i=0;i<points.length;i++){let a=points[i],b=points[(i+1)%points.length],aa=a[2]>=z+near,bb=b[2]>=z+near;if(aa)out.push(a);if(aa!==bb){const q=(z+near-a[2])/(b[2]-a[2]);out.push([a[0]+(b[0]-a[0])*q,a[1]+(b[1]-a[1])*q,z+near])}}
   return out.map(project);
  }
  const plane=(pts,fill,stroke)=>poly(clipped(pts),fill,stroke);
  const floor=(x1,x2,z1,z2,y,fill,stroke)=>plane([[x1,y,z1],[x2,y,z1],[x2,y,z2],[x1,y,z2]],fill,stroke);
  const wall=(x,y1,y2,z1,z2,fill,stroke)=>plane([[x,y1,z1],[x,y1,z2],[x,y2,z2],[x,y2,z1]],fill,stroke);
  function posterOnWall(im,side,x,z1,z2,y1,y2){
   if(z2<z+near||!im)return;
   // Each triangle maps texture coordinates to a projected 3D wall, correcting perspective via tessellation.
   function triangle(src,dst){
    const [a,b,d]=src,[A,B,D]=dst,det=(b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0]);if(Math.abs(det)<.01)return;
    const m=(B[0]-A[0])*(d[1]-a[1])-(D[0]-A[0])*(b[1]-a[1]),n=(D[0]-A[0])*(b[0]-a[0])-(B[0]-A[0])*(d[0]-a[0]);
    const o=(B[1]-A[1])*(d[1]-a[1])-(D[1]-A[1])*(b[1]-a[1]),q=(D[1]-A[1])*(b[0]-a[0])-(B[1]-A[1])*(d[0]-a[0]);
    const aa=m/det,cc=n/det,bb=o/det,dd=q/det;
    c.save();c.beginPath();c.moveTo(...A);c.lineTo(...B);c.lineTo(...D);c.closePath();c.clip();c.transform(aa,bb,cc,dd,A[0]-aa*a[0]-cc*a[1],A[1]-bb*a[0]-dd*a[1]);c.drawImage(im,0,0);c.restore();
   }
   const N=24,iw=im.width,ih=im.height;
   for(let i=0;i<N;i++){
    let u=i/N,v=(i+1)/N,d0=side<0?z1+(z2-z1)*u:z2-(z2-z1)*u,d1=side<0?z1+(z2-z1)*v:z2-(z2-z1)*v;
    if(Math.min(d0,d1)<z+near)continue;
    const A=project([x,y2,d0]),B=project([x,y2,d1]),D=project([x,y1,d0]),E=project([x,y1,d1]);
    triangle([[iw*u,0],[iw*v,0],[iw*u,ih]],[A,B,D]);
    triangle([[iw*v,0],[iw*v,ih],[iw*u,ih]],[B,E,D]);
   }
  }
  c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle='#080e0d';c.fillRect(0,0,w,h);
  // Portal at far end: central double doors and gilt panels.
  const end=34;
  plane([[-4.1,0,end],[4.1,0,end],[4.1,4.5,end],[-4.1,4.5,end]],'#18352f','#a98b52');
  for(const side of [-1,1]){
   plane([[side*.04,0,end-.03],[side*1.5,0,end-.03],[side*1.5,3.4,end-.03],[side*.04,3.4,end-.03]],'#11221e','#c4a66c');
   plane([[side*.15,.15,end-.05],[side*1.36,.15,end-.05],[side*1.36,3.2,end-.05],[side*.15,3.2,end-.05]],'#224339','#967b47');
   plane([[side*.13,1.25,end-.07],[side*.22,1.25,end-.07],[side*.22,1.7,end-.07],[side*.13,1.7,end-.07]],'#e3cc8d');
  }
  if(end-z>near){const at=project([0,3.77,end-.09]);c.fillStyle='#ead9a7';c.textAlign='center';c.font=Math.max(9,f/(end-z)*.24)+'px Georgia';c.fillText('POKER UNIVERSE',...at)}
  // Continuous panels and polished tiles are projected in depth order.
  for(let i=16;i>=0;i--){
   const a=i*2,b=a+2;if(b<z+near)continue;
   for(let j=0;j<8;j++)floor(-4+j,-3+j,a,b,0,(j+i)%2?'#aa9979':'#c2ae8c','#726b53');
   floor(-1.15,1.15,a,b,.012,'#1f4a40','#564c31');
   for(const side of [-1,1]){
    const x=side*4.1;
    wall(x,0,4.5,a,b,i%2?'#203c34':'#24443c','#465448');
    wall(x,0,.5,a,b,'#132922','#86724b');
    wall(x,.53,3.82,a+.08,b-.08,'#24473d','#917446');
    wall(x,3.85,4.15,a,b,'#78633e');
    wall(x,4.12,4.25,a,b,'#c8aa62');
    floor(side*1.11,side*1.18,a,b,.021,'#c5a76b');
    floor(side*3.69,side*3.76,a,b,.012,'#ceb46f');
   }
   floor(-4.1,4.1,a,b,4.5,i%2?'#192922':'#21392f');
   floor(-4.1,4.1,a,a+.11,4.47,'#ae9054');
   if(i%2===0){
    floor(-1.65,1.65,a+.75,a+1.15,4.42,'#dfc78b','#967943');
    // warm reflected pool beneath ceiling fixture
    floor(-.65,.65,a+.52,a+1.5,.028,'#bcb17835');
   }
  }
  // Wall-mounted banners cover adjacent bays; all are in front of the wall plane.
  for(let k=2;k>=0;k--){
   const center=5+k*8;
   for(const [j,side] of [[0,-1],[1,1]]){
    const x=side*4.075,z1=center+.25,z2=center+4.05;
    wall(x,1.02,3.31,z1-.14,z2+.14,'#a88646');
    wall(side*4.065,1.11,3.22,z1,z2,'#101b17');
    posterOnWall(posters[k][j],side,side*4.05,z1+.06,z2-.06,1.17,3.16);
    wall(side*4.02,3.44,3.53,z1+.6,z2-.6,'#f0d69a');
   }
  }
  // Vignette is camera exposure, not a separate floating effect.
  const glow=c.createRadialGradient(cx,cy,Math.min(w,h)*.15,cx,cy,Math.hypot(w,h)*.57);glow.addColorStop(0,'#0000');glow.addColorStop(1,'#000a');c.fillStyle=glow;c.fillRect(0,0,w,h);
 }
 function resize(){const r=canvas.getBoundingClientRect();w=Math.max(1,r.width);h=Math.max(1,r.height);dpr=Math.min(devicePixelRatio||1,1.6);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);draw(progress)}
 const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
 return {draw,dispose(){observer.disconnect();cancelAnimationFrame(frame)}};
}
