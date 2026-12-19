// Lightweight 3D patio using perspective projection on Canvas.
// No asset downloads, external libraries, or continuous animation loop.
export function mountPatio(canvas,reset,left,right){
  const ctx=canvas.getContext("2d");
  if(!ctx){for(const control of [reset,left,right])control.disabled=true; canvas.setAttribute("aria-label","Patio view unavailable on this device"); return {setSeats(){},draw(){}};}
  let yaw=.65,pitch=.72,seatCount=6,pointer=null,lastX=0,lastY=0;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const n=Math.hypot(...a)||1;return a.map(x=>x/n);};
  const mean=pts=>pts[0].map((_,i)=>pts.reduce((a,p)=>a+p[i],0)/pts.length);
  const color=(hex,f=1)=>{const n=parseInt(hex.slice(1),16);return "rgb("+[(n>>16)&255,(n>>8)&255,n&255].map(v=>Math.round(clamp(v*f,0,255))).join(",")+")";};
  const scene=()=>{
    const ground=[],faces=[],groups=[];
    let group=null,layer=0;
    const beginGroup=(x,z)=>{group={center:[x,.45,z],faces:[]};groups.push(group);layer=0;};
    const flat=(pts,fill,stroke=null)=>ground.push({pts,fill,stroke});
    const face=(pts,fill,stroke=null)=>(group?group.faces:faces).push({pts,fill,stroke,layer});
    const ring=(x,y,z,r,n=24)=>Array.from({length:n},(_,i)=>{const a=i/n*2*Math.PI;return [x+Math.cos(a)*r,y,z+Math.sin(a)*r];});
    function cylinder(x,z,y,h,r,base,top=base,n=24){
      const lo=ring(x,y,z,r,n),hi=ring(x,y+h,z,r,n);
      for(let i=0;i<n;i++){const j=(i+1)%n,a=(i+.5)/n*2*Math.PI;face([lo[i],lo[j],hi[j],hi[i]],color(base,.72+.22*(Math.cos(a-.9)+1)/2));}
      face(hi,color(top,1.04));return hi;
    }
    function box(x,y,z,w,h,d,col,angle=0){
      const c=Math.cos(angle),s=Math.sin(angle);
      const p=(a,b,e)=>[x+a*c-e*s,y+b,z+a*s+e*c];
      const a=p(-w/2,0,-d/2),b=p(w/2,0,-d/2),c1=p(w/2,0,d/2),d1=p(-w/2,0,d/2);
      const e=p(-w/2,h,-d/2),f=p(w/2,h,-d/2),g=p(w/2,h,d/2),k=p(-w/2,h,d/2);
      face([a,b,f,e],color(col,.77));face([b,c1,g,f],color(col,.89));face([c1,d1,k,g],color(col,.67));face([d1,a,e,k],color(col,.85));face([e,f,g,k],color(col,1.06));
    }
    // Stone paving, with deliberate gaps and a quiet garden border.
    for(let x=-5;x<5;x++)for(let z=-5;z<5;z++){
      const s=.64,X=x*s,Z=z*s;
      flat([[X,0,Z],[X+s-.018,0,Z],[X+s-.018,0,Z+s-.018],[X,0,Z+s-.018]],["#bcb4a3","#c6bcaa","#b5ad9e","#c1b7a5"][((x+7)*7+(z+7)*3)%4],"#a49b8c");
    }
    flat(ring(0,.006,0,1.32,32),"rgba(57,49,37,.22)");
    // A wooden outdoor table with four legs, rim and subtle slatted top.
    beginGroup(0,0);
    for(let i=0;i<4;i++){
      const a=Math.PI/4+i*Math.PI/2;
      cylinder(Math.cos(a)*.64,Math.sin(a)*.64,.015,.79,.071,"#765740","#88654a",12);
    }
    layer=1;
    cylinder(0,0,.78,.12,1.15,"#8e603b","#b78859",40);
    layer=2;
    cylinder(0,0,.90,.045,1.12,"#a7794f","#ccaa7c",40);
    layer=3;
    for(let k=-4;k<=4;k++){
      const z=k*.22,lim=Math.sqrt(1.09*1.09-z*z);
      face([[-lim,.946,z],[lim,.946,z],[lim,.946,z+.012],[-lim,.946,z+.012]],"#a28562");
    }
    // Deck in the middle; separate stacked card edges and an original geometric back.
    layer=4;
    for(let i=0;i<6;i++)box(0,.949+i*.013,0,.30,.011,.43,i%2?"#f0ecde":"#d8d4c6",-.13);
    layer=5;
    box(0,1.027,0,.295,.012,.425,"#3a6657",-.13);
    layer=6;
    box(0,1.040,0,.245,.001,.375,"#c2b58f",-.13);
    layer=7;
    box(0,1.042,0,.225,.001,.355,"#456f60",-.13);
    layer=8;
    box(0,1.044,0,.09,.001,.09,"#d8c7a5",Math.PI/4-.13);
    // Outdoor chairs facing the table. Real seat count comes from the room.
    for(let i=0;i<seatCount;i++){
      const a=i*2*Math.PI/seatCount,x=Math.sin(a)*1.74,z=Math.cos(a)*1.74;
      beginGroup(x,z);
      flat(ring(x,.005,z,.38,16),"rgba(57,49,37,.16)");
      for(let lx of [-.19,.19])for(let lz of [-.19,.19]){
        const c=Math.cos(-a),s=Math.sin(-a);
        box(x+lx*c-lz*s,.015,z+lx*s+lz*c,.065,.43,.065,"#84715c",-a);
      }
      box(x,.44,z,.52,.065,.50,"#ad9270",-a);
      const bx=x+Math.sin(a)*.21,bz=z+Math.cos(a)*.21;
      box(bx,.51,bz,.52,.29,.064,"#9c7956",-a);
      box(bx,.80,bz,.56,.06,.08,"#b79772",-a);
    }
    // Low terracotta planters around the patio; stylised leaves built from geometry.
    for(const [x,z] of [[-2.9,-2.8],[2.8,-2.9],[-2.9,2.8],[2.9,2.8]]){
      beginGroup(x,z);
      cylinder(x,z,.01,.31,.25,"#93644d","#a87556",18);
      cylinder(x,z,.28,.055,.27,"#b88360","#80593b",18);
      for(let j=0;j<9;j++){
        const a=j*2.4,rx=Math.cos(a),rz=Math.sin(a),height=.48+(j%3)*.085;
        const base=[x,.32,z],tip=[x+rx*.27,height+.28,z+rz*.27],mid=[x+rx*.11,height,z+rz*.11];
        face([base,[mid[0]-rz*.1,mid[1],mid[2]+rx*.1],tip,[mid[0]+rz*.1,mid[1],mid[2]-rx*.1]],["#527651","#6b8a54","#456c4d"][j%3]);
      }
    }
    return {ground,faces,groups};
  };
  let geometry=scene();
  function draw(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const dpr=Math.min(window.devicePixelRatio||1,2);
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const target=[0,.51,0],distance=7.1;
    const eye=add(target,[Math.sin(yaw)*Math.cos(pitch)*distance,Math.sin(pitch)*distance,Math.cos(yaw)*Math.cos(pitch)*distance]);
    const ahead=unit(sub(target,eye)),side=unit(cross(ahead,[0,1,0])),up=unit(cross(side,ahead));
    const focal=Math.min(w,h)*1.16;
    function project(p){const v=sub(p,eye),d=dot(v,ahead);if(d<.16)return null;return [w/2+dot(v,side)*focal/d,h*.50-dot(v,up)*focal/d,d];}
    const sky=ctx.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,"#c3d8c7");sky.addColorStop(.44,"#a5bc9b");sky.addColorStop(1,"#7e9a72");
    ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
    function polygon(f){
      const pts=f.pts.map(project);if(pts.some(p=>p===null))return;
      ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);for(const p of pts.slice(1))ctx.lineTo(p[0],p[1]);ctx.closePath();ctx.fillStyle=f.fill;ctx.fill();
      if(f.stroke){ctx.strokeStyle=f.stroke;ctx.lineWidth=.6;ctx.stroke();}
    }
    for(const f of geometry.ground)polygon(f);
    for(const group of geometry.groups.slice().sort((a,b)=>dot(sub(b.center,eye),ahead)-dot(sub(a.center,eye),ahead))){
      const sorted=group.faces.map(f=>({...f,depth:dot(sub(mean(f.pts),eye),ahead)})).sort((a,b)=>a.layer-b.layer||b.depth-a.depth);
      for(const f of sorted)polygon(f);
    }
  }
  function rotate(dx,dy){yaw+=dx;pitch=clamp(pitch+dy,.35,1.22);draw();}
  function resetView(){yaw=.65;pitch=.72;draw();}
  canvas.addEventListener("pointerdown",e=>{
    if(pointer!==null||e.button!==0)return;pointer=e.pointerId;lastX=e.clientX;lastY=e.clientY;
    canvas.setPointerCapture?.(pointer);canvas.classList.add("is-dragging");
  });
  canvas.addEventListener("pointermove",e=>{
    if(e.pointerId!==pointer)return;const dx=e.clientX-lastX,dy=e.clientY-lastY;lastX=e.clientX;lastY=e.clientY;rotate(-dx*.009,dy*.006);
  });
  function end(e){if(e.pointerId!==pointer)return;pointer=null;canvas.classList.remove("is-dragging");}
  for(const event of ["pointerup","pointercancel","lostpointercapture"])canvas.addEventListener(event,end);
  canvas.addEventListener("keydown",e=>{
    const dir={ArrowLeft:[.13,0],ArrowRight:[-.13,0],ArrowUp:[0,.10],ArrowDown:[0,-.10]}[e.key];
    if(dir){e.preventDefault();rotate(...dir);}
  });
  reset.addEventListener("click",resetView);left.addEventListener("click",()=>rotate(.25,0));right.addEventListener("click",()=>rotate(-.25,0));
  if(typeof ResizeObserver!=="undefined")new ResizeObserver(draw).observe(canvas);else window.addEventListener("resize",draw);
  return {draw,setSeats(n){const next=clamp(Math.round(Number(n)||6),3,8);if(next!==seatCount){seatCount=next;geometry=scene();draw();}}};
}
