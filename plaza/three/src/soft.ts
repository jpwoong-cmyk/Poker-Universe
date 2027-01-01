// Compact depth-buffer renderer for WebGL-free browsers. Offsets are byte addresses.
const A:i32=4096,B:i32=4128,C:i32=4160,D:i32=4192,E:i32=4224
let W:i32,H:i32,Z:i32,P:i32,F:f32
@inline function read(p:i32):f32{return load<f32>(p)}
@inline function write(p:i32,x:f32):void{store<f32>(p,x)}
@inline function rgb(r:f32,g:f32,b:f32):u32{
 return 0xff000000|u32(min<f32>(255,r))|u32(min<f32>(255,g))<<8|u32(min<f32>(255,b))<<16
}
@inline function r(c:u32):f32{return f32(c&255)}
@inline function g(c:u32):f32{return f32(c>>8&255)}
@inline function b(c:u32):f32{return f32(c>>16&255)}
export function start(w:i32,h:i32,z:i32,p:i32,f:f32):void{
 W=w;H=h;Z=z;P=p;F=f;memory.fill(z,0,4*w*h);memory.fill(p,12,4*w*h)
}
@inline function project(a:i32):void{
 const iz:f32=1/read(a+8)
 write(a,read(a)*F*iz+f32(W)*.5);write(a+4,f32(H)*.5-read(a+4)*F*iz);write(a+8,iz)
 write(a+12,read(a+12)*iz);write(a+16,read(a+16)*iz)
}
@inline function clip(o:i32,a:i32,b:i32):void{
 let t:f32=(.065-read(a+8))/(read(b+8)-read(a+8))
 for(let i=0;i<32;i+=4)write(o+i,read(a+i)+(read(b+i)-read(a+i))*t)
}
function tri(a:i32,bp:i32,c:i32,ptr:i32,tw:i32,th:i32,mode:i32,alpha:f32):void{
 let ax=read(a),ay=read(a+4),bx=read(bp),by=read(bp+4),cx=read(c),cy=read(c+4)
 let x0=max(0,i32(Mathf.ceil(min(ax,min(bx,cx))))),x1=min(W-1,i32(max(ax,max(bx,cx))))
 if(x0>x1)return
 let y0=max(0,i32(Mathf.ceil(min(ay,min(by,cy))))),y1=min(H-1,i32(max(ay,max(by,cy))))
 if(y0>y1)return
 let det=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax)
 if(abs(det)<.005)return
 let ux=(cy-ay)/det,uy=(ax-cx)/det,vx=(ay-by)/det,vy=(bx-ax)/det
 let az=read(a+8),bz=read(bp+8),cz=read(c+8)
 for(let y=y0;y<=y1;y++){
 let u=(f32(x0)-ax)*ux+(f32(y)-ay)*uy,v=(f32(x0)-ax)*vx+(f32(y)-ay)*vy
 for(let x=x0;x<=x1;x++,u+=ux,v+=vx){
 let w:f32=1-u-v
 if(u<-.00001||v<-.00001||w<-.00001)continue
 let z=w*az+u*bz+v*cz,idx=(x+y*W)*4
 if(z<read(Z+idx))continue
 let R:f32,G:f32,L:f32,k=alpha
 if(ptr!=0){
 let tx=min(tw-1,max(0,i32(f32(tw)*(w*read(a+12)+u*read(bp+12)+v*read(c+12))/z)))
 let ty=min(th-1,max(0,i32(f32(th)*(1-(w*read(a+16)+u*read(bp+16)+v*read(c+16))/z))))
 let col=load<u32>(ptr+4*(tx+tw*ty))
 k*=f32(col>>24)/255
 if(k<.01)continue
 R=r(col)*read(a+20)/255;G=g(col)*read(a+24)/255;L=b(col)*read(a+28)/255
 }else{
 R=w*read(a+20)+u*read(bp+20)+v*read(c+20)
 G=w*read(a+24)+u*read(bp+24)+v*read(c+24)
 L=w*read(a+28)+u*read(bp+28)+v*read(c+28)
 }
 if(mode==0)write(Z+idx,z)
 if(mode!=0){
 let old=load<u32>(P+idx),j:f32=mode==2?1:1-k
 R=R*k+r(old)*j;G=G*k+g(old)*j;L=L*k+b(old)*j
 }
 store<u32>(P+idx,rgb(R,G,L))
 }
 }
}
@inline function transform(p:i32,m:i32,x:f32,y:f32,z:f32):f32{
 return x*read(m+p)+y*read(m+p+16)+z*read(m+p+32)+read(m+p+48)
}
export function draw(m:i32,start:i32,end:i32,ptr:i32,tw:i32,th:i32,mode:i32,alpha:f32):void{
 for(let i=start;i<end;i+=96){
 let any=0
 for(let j=0;j<96;j+=32){
 let x=read(i+j),y=read(i+j+4),z=read(i+j+8),o=A+j
 let d=-transform(8,m,x,y,z)
 write(o+8,d)
 if(d>=.065)any++
 write(o,transform(0,m,x,y,z));write(o+4,transform(4,m,x,y,z))
 memory.copy(o+12,i+j+12,20)
 }
 if(any==0)continue
 let a=A,bp=B,c=C
 if(any==3){project(a);project(bp);project(c);tri(a,bp,c,ptr,tw,th,mode,alpha);continue}
 if((read(a+8)<.065)==(any==1)){if((read(bp+8)<.065)!=(any==1)){a=B;bp=A}else{a=C;c=A}}
 clip(D,a,bp);clip(E,a,c);project(D);project(E)
 if(any==1){project(a);tri(a,D,E,ptr,tw,th,mode,alpha)}
 else{project(bp);project(c);tri(bp,c,D,ptr,tw,th,mode,alpha);tri(c,E,D,ptr,tw,th,mode,alpha)}
 }
}
export function stone(m:i32,t:i32,mirror:i32,mw:i32,mh:i32):void{
 for(let y=0;y<H;y++){
 let u=(f32(y)-f32(H)*.5)/F
 let down=u*read(m+20)+read(m+36)
 if(down<=.001)continue
 let depth=read(m+52)/down,inv:f32=1/depth
 let fx=read(m+48)-depth*(read(m+32)+u*read(m+16))
 let fz=read(m+56)-depth*(read(m+40)+u*read(m+24))
 for(let x=0;x<W;x++){
 let idx=(y*W+x)*4
 if(read(Z+idx)>inv)continue
 let a=(f32(x)-f32(W)*.5)*depth/F
 let X=fx+a*read(m),Y=fz+a*read(m+8)
 if(X<0||X>=64||Y<0||Y>=48)continue
 let col=load<u32>(t+4*(i32(X*32)+2048*i32(Y*32)))
 if((col>>24)==0)continue
 let l:f32=.32-.12*min<f32>(1,down)
 let xx=x*mw/W,yy=mh-1-y*mh/H
 let sum:u32=0
 for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
 let val=load<u32>(mirror+4*(max(0,min(mh-1,yy+j))*mw+max(0,min(mw-1,xx+i))))
 sum+=((val>>4)&0x0f0f0f)
 }
 l*=.42
 store<u32>(P+idx,rgb(r(col)+l*r(sum),g(col)+l*g(sum),b(col)+l*b(sum)))
 write(Z+idx,inv)
 }
 }
}
