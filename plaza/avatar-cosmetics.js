/* Item art is independent of ownership. The fixed 64x64 cell / 8x26 sheet
   convention is retained; new sheets can be loaded from the manifest. */
window.PUAvatarCosmetics=(()=>{
 const byId=new Map(window.PUCosmeticCatalog.filter(i=>i.build==='all').map(i=>[i.id,i]));
 const variants=new Map();
 // Keep the weave anchored to the pose as the wearer walks or sits.
 const woodland=[[38,50,37],[96,111,65],[155,148,97],[74,62,45],[69,87,50]];
 function fabric(x,y){
  const hash=(i,j)=>Math.abs(Math.sin(i*17.4+j*97.1)*4157)%1;
  const u=Math.floor(x/2),v=Math.floor(y/2);
  return woodland[Math.floor(5*hash(Math.floor((u+hash(u,v))/2.1),Math.floor((v+hash(v,u))/1.8)))];
 }
 function camoHat(atlas){
  const out=document.createElement('canvas');out.width=atlas.width;out.height=atlas.height;
  const c=out.getContext('2d',{willReadFrequently:true});c.drawImage(atlas,0,0);
  const d=c.getImageData(0,288,out.width,72),p=d.data;
  for(let i=0;i<p.length;i+=4){
   if(!p[i+3]||p[i+1]<36)continue;
   const rgb=fabric(i/4%72,Math.floor(i/4/out.width)),l=p[i+1]/110;
   for(let k=0;k<3;k++)p[i+k]=rgb[k]*l;
  }
  c.putImageData(d,0,288);return out;
 }
 let logoPromise;
 function logo(){return logoPromise??=new Promise(resolve=>{let im=new Image();im.onload=()=>resolve(im);im.onerror=()=>resolve(null);im.src=new URL('j.brand.png',document.baseURI)})}
 function variant(build,id,load,anchors,seated=false){
  let key=(seated?'sit/':'')+build+'/'+id,art=byId.get(id==='hale-uniform'?'tee-army':id)?.art;
  if(art?.kind!=='sheet')return null;
  if(!variants.has(key))variants.set(key,(async()=>{
   const base=await load(build+'/'+art.base[build]);
   if(!base)return null;
   if(!art.color&&!art.logo)return base;
   const out=document.createElement('canvas');out.width=base.width;out.height=base.height;
   const c=out.getContext('2d',{willReadFrequently:true});c.drawImage(base,0,0);
   if(art.color){
    let d=c.getImageData(0,0,out.width,out.height),rgb=art.color.match(/[0-9a-f]{2}/gi).map(x=>parseInt(x,16));
    for(let j=0;j<d.data.length;j+=4){let p=d.data;if(!p[j+3])continue;const l=(p[j]*.2126+p[j+1]*.7152+p[j+2]*.0722)/255;
     // Preserve dark outlines and highlights rather than flattening the sprite.
     let dye=rgb;
     if(id==='hale-uniform'){
      const y=Math.floor(j/4/out.width),x=j/4%out.width;
      const [hx,hy]=anchors[build][Math.floor(y/100)][Math.floor(x/72)+(seated?12:0)];
      dye=fabric(x%72-2*hx,y%100-2*hy);
     }
     for(let k=0;k<3;k++)p[j+k]=Math.round(Math.max(0,Math.min(255,dye[k]*(.32+.9*l)+(l>.78?(l-.78)*70:0))));
    }c.putImageData(d,0,0);
   }
   if(art.logo){const mark=await logo();if(mark){c.imageSmoothingEnabled=false;
    for(let row of [0,1,2,6,7])for(let frame=0;frame<(seated?4:26);frame++){
     const [hx,hy]=anchors[build][row][seated?frame+12:frame];const width=row===2||row===6?3:5;
     c.save();c.globalAlpha=.95;if(id==='tee-logo-black')c.filter='brightness(0) invert(1)';
     c.drawImage(mark,frame*72+Math.round(2*(hx-14)-width),row*100+Math.round(2*(hy+9)),width*2,10);c.restore();
    }
   }}
   return out;
  })());
  return variants.get(key);
 }
 function accessory(c,id,x,y,row=0){
  const art=byId.get(id==='hale-uniform'?'tee-army':id)?.art, col=art?.color||'#c3a366',dark='#302b2a';c.save();c.translate(Math.round(x),Math.round(y));
  const p=(a,b,w,h,color)=>{c.fillStyle=color;c.fillRect(a,b,w,h)};
  if(id==='headset'){
   p(-6,-6,12,2,dark);p(-7,-4,2,7,dark);p(5,-4,2,7,dark);p(-6,-2,2,4,'#9eaeb0');p(4,-2,2,4,'#9eaeb0');
   if([0,1,2,6,7].includes(row)){p(5,2,2,3,dark);p(1,4,5,1,dark)}
  }else if(id==='chain-necklace'){p(-4,0,1,2,col);p(3,0,1,2,col);p(-3,2,2,1,col);p(1,2,2,1,col);p(-1,3,3,2,'#f6d18a')}
  else if(id==='bag-harvest'){p(-6,-4,12,10,dark);p(-5,-3,10,8,'#ae8e55');p(-4,-2,8,6,'#d1b278');for(let k=-3;k<=3;k+=3)p(k,-2,1,6,'#907447');p(-4,-6,2,3,dark);p(2,-6,2,3,dark)}
  else if(id.startsWith('cap-')||id==='hat-army'){
   p(-5,-6,10,5,dark);p(-4,-5,8,4,col);p(-6,-2,12,2,col);
   if(id==='hat-army'){p(-7,0,14,1,dark);p(-6,-1,12,1,col)}
   else if([0,1,2,6,7].includes(row)){let side=row===2||row===1?-1:row===6||row===7?1:0;p(-3+side*3,0,7,1,dark);p(-2+side*3,-1,5,1,col)}
  }else if(id.startsWith('face-')){
   const style=art?.style;
   if(style==='monocle'){p(1,-2,4,4,col);p(2,-1,2,2,'#d8e6df');p(4,2,1,4,col)}
   else if(style==='visor'){p(-5,-2,10,4,dark);p(-4,-1,8,2,col);p(-2,-1,1,1,'#fff')}
   else{
    let lens=style==='shade'?'#152027':style==='aviator'?'#8a6944':'#b8c7c790';
    p(-5,-2,4,4,col);p(1,-2,4,4,col);p(-1,-1,2,1,col);p(-4,-1,2,2,lens);p(2,-1,2,2,lens);
    if(style==='round'||style==='aviator'){p(-5,-2,1,1,'#0000');p(4,-2,1,1,'#0000')}
   }
  }
  c.restore();
 }
 function aura(c,id,x,y,scale,t,reduced){
  const art=byId.get(id==='hale-uniform'?'tee-army':id)?.art;if(!art)return false;
  if(art.game){window.PUGameAura(c,art,x,y,scale,t,reduced);return true}
  const color=art.color,style=art.style,time=reduced?0:t*.001;
  c.save();c.translate(x,y);c.scale(scale,scale);c.strokeStyle=color;c.fillStyle=color;c.lineWidth=1.6;c.globalAlpha=.85;c.beginPath();c.ellipse(0,0,21,9,0,0,Math.PI*2);c.stroke();
  c.globalAlpha=.32;c.beginPath();c.ellipse(0,0,27,12,0,0,Math.PI*2);c.stroke();
  if(style==='void'||style==='crown'){c.globalAlpha=.5;c.beginPath();c.ellipse(0,0,15,6,0,0,Math.PI*2);c.stroke()}
  for(let i=0;i<(style==='ring'?5:9);i++){let a=time*(style==='void'?-1.25:.8)+i*Math.PI*2/(style==='ring'?5:9),p=Math.cos(a)*24,q=Math.sin(a)*10;
   c.globalAlpha=.45+.4*Math.abs(Math.sin(time*2+i));
   if(style==='flame'){c.fillRect(p,q-5-3*Math.sin(time*3+i),2,6)}
   else if(style==='frost'||style==='crown'){c.beginPath();c.moveTo(p,q-4);c.lineTo(p+2,q);c.lineTo(p,q+3);c.lineTo(p-2,q);c.closePath();c.fill()}
   else c.fillRect(p,q-2,2,2);
  }c.restore();return true;
 }
 return Object.freeze({byId,variant,accessory,aura,camoHat});
})();
