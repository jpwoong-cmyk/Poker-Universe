// Orthographic head sprites for the creator, profile and wheel. Project the same
// meshes once per view, without allocating another WebGL context on mobile.
export function portraitCache(parts) {
 const cache=new Map(), size=160
 return function portrait(key,layers,palette,row) {
  if(cache.has(key))return cache.get(key)
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const ctx=canvas.getContext('2d'),image=ctx.createImageData(size,size)
  const depth=new Float32Array(size*size).fill(-Infinity)
  const a=-row*Math.PI/4,s=Math.sin(a),c=Math.cos(a)
  const colors=palette.map(v=>v.clone().convertLinearToSRGB().toArray())
  for(const {name,scale=1,dy=0} of layers){
   const {g,ids}=parts[name],pos=g.attributes.position.array,norm=g.attributes.normal.array
   const v=new Float32Array(12)
   for(let i=0;i<ids.length;i+=3){
    for(let j=0;j<3;j++){
     const k=(i+j)*3,x=pos[k],y=pos[k+1]*scale+dy-.32,z=pos[k+2],f=c*z-s*x
     v[j*4]=80+108*(x*c+z*s)
     v[j*4+1]=80+108*(.26*f-.966*y)
     v[j*4+2]=.966*f+.26*y
     const dot=norm[k]*(-.4*c-.65*s)+norm[k+1]*.64+norm[k+2]*(.65*c-.4*s)
     v[j*4+3]=ids[i]===10?1:.73+.35*Math.max(0,dot)
    }
    const [ax,ay,az,al,bx,by,bz,bl,cx,cy,cz,cl]=v
    const det=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay)
    if(Math.abs(det)<.0001)continue
    const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(size-1,Math.max(ax,bx,cx))
    const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(size-1,Math.max(ay,by,cy))
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
     const u=((x-ax)*(cy-ay)-(y-ay)*(cx-ax))/det,w=((y-ay)*(bx-ax)-(x-ax)*(by-ay))/det
     if(u<0||w<0||u+w>1)continue
     const t=1-u-w,p=y*size+x,d=az*t+bz*u+cz*w
     if(d<=depth[p])continue
     depth[p]=d
     const l=(al*t+bl*u+cl*w)*255,ink=colors[ids[i]]
     for(let k=0;k<3;k++)image.data[p*4+k]=ink[k]*l
     image.data[p*4+3]=255
    }
   }
  }
  ctx.putImageData(image,0,0)
  if(cache.size>=48)cache.delete(cache.keys().next().value)
  cache.set(key,canvas)
  return canvas
 }
}
