// Portraits and the PETS hologram share the Plaza's Blender models.
window.PURobots=(()=>{
 const species=window.PUCosmeticCatalog.filter(i=>i.pool==='robot').map(i=>i.id);
 const still=matchMedia('(prefers-reduced-motion: reduce)');
 let icon,resolve;
 const ready=new Promise(r=>resolve=r);
 function register(fn){icon=fn;resolve(true)}
 const hue=['#79f0dc','#ffbd68','#dcb2ff','#ff9075','#ffd386','#6de7ef','#ffa451'];
 function draw(c,id,x,y,size,dir=0,step=0){
  const k=species.indexOf(id);
  if(!icon||k<0)return;
  c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  c.fillStyle='#041b21a1';c.beginPath();c.ellipse(x,y,size*.211,size*.068,0,0,2*Math.PI);c.fill();
  c.drawImage(icon(id,dir),x-size*.58,y-size*.98-(step?1:0),size*1.16,size*1.16);
  c.restore();
 }
 function preview(item,size){
  const canvas=document.createElement('canvas');
  canvas.className='lookPreview robotPreview';canvas.width=canvas.height=size*2;
  canvas.setAttribute('aria-label',item.name);canvas.setAttribute('role','img');
  const c=canvas.getContext('2d'),k=species.indexOf(item.id);
  c.scale(size/80,size/80);
  function paint(t){
   c.clearRect(0,0,160,160);
   c.fillStyle='#0d1b20';c.strokeStyle=hue[k];c.lineWidth=1.6;
   c.beginPath();c.ellipse(80,133,52,12,0,0,Math.PI*2);c.fill();c.stroke();
   draw(c,item.id,80,136,147,[0,7,0,1][Math.floor(t/2200)%4],0);
  }
  ready.then(ok=>{
   if(!ok)return;
   paint(0);
   if(still.matches)return;
   const timer=setInterval(()=>{
    if(!canvas.isConnected||!canvas.closest('dialog')?.open||still.matches){clearInterval(timer);return}
    if(!document.hidden)paint(performance.now());
   },550);
  });
  return canvas;
 }
 function machine(c,x,y,time){
  const k=still.matches?0:Math.floor(time/3200)%species.length;
  const tone=hue[k];
  c.save();c.translate(x,y);
  function oval(w,h,dy,fill,line){
   c.beginPath();c.ellipse(0,dy,w,h,0,0,Math.PI*2);c.fillStyle=fill;c.fill();c.strokeStyle=line;c.stroke();
  }
  function shell(w,h,dy,fill,line){
   c.beginPath();c.roundRect(-w/2,dy,w,h,5);c.fillStyle=fill;c.fill();c.strokeStyle=line;c.stroke();
  }
  const body=c.createLinearGradient(-32,0,32,0);
  ['#061d23','#225561','#183338','#0c1f26'].forEach((v,i)=>body.addColorStop(i/3,v));
  oval(40,17,0,'#071b1f88','#b69654');
  shell(66,31,-31,body,'#a48049');oval(33,10,-28,'#11242c','#efce87');
  shell(58,57,-84,'#0a252ddd',tone);oval(29,8,-30,'#154448',tone);
  c.shadowColor=tone;c.shadowBlur=7;
  draw(c,species[k],0,-29+(still.matches?0:1.6*Math.sin(time/550)),60,7);
  c.shadowBlur=0;
  shell(66,15,-94,body,'#efce87');oval(32,8,-93,'#15353c','#ceb574');
  for(let i=-1;i<=1;i++)oval(5-i*i,2,-94+i*3,tone,tone);
  shell(59,15,-21,'#0b1618','#be9655');
  c.font='bold 10px monospace';c.textAlign='center';c.fillStyle='#ffdf9b';c.fillText('PETS',0,-10);
  for(const side of [-1,1]){
   c.fillStyle='#dbba78';c.fillRect(side*29-1,-79,3,50);
   c.fillStyle=tone;c.fillRect(side*23-1,-16,3,6);
  }
  c.restore();
 }
 // Pick an open spot by the player, then follow the same walkable tiles as visitors.
 function follower({valid,findPath,facingToward,project,rows}){
  let pet=null;
  function tick(owner,id,dt,t){
   const k=species.indexOf(id);
   if(k<0){pet=null;return null}
   if(id==='robot-parrot')return {id,x:owner.x,y:owner.y,step:0,facing:owner.facing};
   const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
   if(!pet||pet.id!==id||dist(owner,pet)>8){
    pet={x:owner.x,y:owner.y,id,facing:'s',path:[],next:0,step:0};
   }
   if(t>=pet.next){
    pet.next=t+230;
    const opts=[];
    const radius=owner.sit ? 4 : 2;
    for(let dx=-radius;dx<=radius;dx++)for(let dy=-radius;dy<=radius;dy++){
     const x=Math.floor(owner.x)+dx,y=Math.floor(owner.y)+dy;
     if(!valid(x,y))continue;
     const p={x:x+.5,y:y+.5},r=dist(owner,p);
     if(r<(owner.sit ? .75 : .95)||r>(owner.sit ? 3.8 : 2.8))continue;
     // Prefer open floor in front of a seat so the backrest can't hide the pet.
     const seat=owner.sit;
     const forward=seat?(p.x-owner.x)*seat.dx+(p.y-owner.y)*seat.dy:0;
     const blockedView=seat ? (forward<.4?6:0)+(p.x+p.y<owner.x+owner.y?4:0) : 0;
     p.cost=blockedView+dist(p,pet)*(seat ? .08 : .42)+Math.abs(r-1.53)+Math.max(0,1.4-Math.abs(p.x-owner.x-p.y+owner.y));
     opts.push(p);
    }
    const target=opts.sort((a,b)=>a.cost-b.cost)[0];
    if(target&&(!pet.target||dist(target,pet.target)>.1)){
     pet.target=target;pet.path=findPath(target.x,target.y,pet)||[];
     if(!pet.path.length&&dist(pet,target)>.2)pet.path=[target];
    }
   }
   const point=pet.path[0];pet.step=0;
   if(point){
    const d=dist(pet,point),speed=Math.min(8,3.5+dist(pet,owner));
    if(d>0)pet.facing=facingToward(pet,point);
    const mix=Math.min(1,dt*speed/(d||1));
    pet.x+=(point.x-pet.x)*mix;pet.y+=(point.y-pet.y)*mix;
    if(d<.02||mix===1)pet.path.shift();
    if(!still.matches)pet.step=[1,0,2,0][Math.floor(t/90)%4];
   }else pet.facing=owner.sit?facingToward(pet,owner):owner.facing;
   return {id,x:pet.x,y:pet.y,facing:pet.facing,step:pet.step,moving:!!point,depth:pet.x+pet.y,paintPet(c){
    const [x,y]=project(pet.x,pet.y);
    draw(c,id,x,y,[54,55,51,51,55,45,55][k],rows[pet.facing]??0,pet.step);
   }};
  }
  return tick;
 }
 return {register,draw,preview,machine,follower,ready};
})();
