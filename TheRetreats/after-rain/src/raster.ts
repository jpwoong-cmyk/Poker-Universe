// CPU path for browsers that cannot create a WebGL context.
// Camera view-projection matrix, depth buffer and texture buffers are shared with JS.
function mix(a:u32,b:u32,t:u32):u32 {
 return (((a&0xff00ff)*(256-t)+(b&0xff00ff)*t)>>8&0xff00ff)|(((a&65280)*(256-t)+(b&65280)*t)>>8&65280)
}
function pixel(tex:i32,w:i32,h:i32,u:f32,v:f32):u32 {
 let x=min(<f32>w-1.01,max(<f32>0,u*<f32>w-.5)),y=min(<f32>h-1.01,max(<f32>0,(<f32>1-v)*<f32>h-.5));
 let p=tex+4*(<i32>x+<i32>y*w),fx=<u32>((x-<f32><i32>x)*256),fy=<u32>((y-<f32><i32>y)*256);
 return mix(mix(load<u32>(p),load<u32>(p+4),fx),mix(load<u32>(p+w*4),load<u32>(p+w*4+4),fx),fy);
}
function tri(a:i32,b:i32,c:i32,buff:i32,W:i32,H:i32,tex:i32,w:i32,h:i32):void{
 let z=<f32>1/load<f32>(a+8),j=<f32>1/load<f32>(b+8),k=<f32>1/load<f32>(c+8);
 let x=(<f32>1+load<f32>(a)*z)*<f32>W*.5,y=(<f32>1-load<f32>(a+4)*z)*<f32>H*.5;
 let bx=(<f32>1+load<f32>(b)*j)*<f32>W*.5,by=(<f32>1-load<f32>(b+4)*j)*<f32>H*.5;
 let cx=(<f32>1+load<f32>(c)*k)*<f32>W*.5,cy=(<f32>1-load<f32>(c+4)*k)*<f32>H*.5;
 let x0=max(0,<i32>min(x,min(bx,cx))),x1=min(W,1+<i32>max(x,max(bx,cx)));
 let y0=max(0,<i32>min(y,min(by,cy))),y1=min(H,1+<i32>max(y,max(by,cy)));
 if(x1<=x0||y1<=y0)return;
 bx-=x;by-=y;cx-=x;cy-=y;
 let area=bx*cy-cx*by;if(abs(area)<.00001)return;
 let du=cy/area,dv=-by/area;
 let sa=load<f32>(a+12)*z,ta=load<f32>(a+16)*z,sb=load<f32>(b+12)*j-sa,tb=load<f32>(b+16)*j-ta,sc=load<f32>(c+12)*k-sa,tc=load<f32>(c+16)*k-ta;
 j-=z;k-=z;
 for(let q=y0;q<y1;q++){
 let u=((<f32>x0+.5-x)*cy-(<f32>q+.5-y)*cx)/area,v=((<f32>q+.5-y)*bx-(<f32>x0+.5-x)*by)/area;
 let p=buff+(q*W+x0)*4;
 for(let i=x0;i<x1;i++,p+=4,u+=du,v+=dv){
 if(u<-.00001||v<-.00001||u+v>1.00001)continue;
 let d=z+u*j+v*k;
 let depth=p+W*H*4;
 if(d<=load<f32>(depth))continue;
 store<f32>(depth,d);
 store<u32>(p,pixel(tex,w,h,(sa+u*sb+v*sc)/d,(ta+u*tb+v*tc)/d)|0xff000000);
 }
 }
}
export function draw(T:i32,start:i32,count:i32,buff:i32,W:i32,H:i32,tex:i32,w:i32,h:i32):void{
 const near:f32=.045;
 for(let o=start;o<start+count*20;o+=60){
 let mask=31;
 for(let i=0;i<60;i+=20){
 let p=o+i,x=load<f32>(p),y=load<f32>(p+4),z=load<f32>(p+8);
 for(let a=0;a<12;a+=4){
 let t=T+a;
 store<f32>(T+64+i+a,x*load<f32>(t)+y*load<f32>(t+12)+z*load<f32>(t+24)+load<f32>(t+36))
 }
 let q=T+64+i;
 x=load<f32>(q);y=load<f32>(q+4);z=load<f32>(q+8);
 mask &= (x>z?1:0)|(x< -z?2:0)|(y>z?4:0)|(y< -z?8:0)|(z<near?16:0);
 memory.copy(q+12,p+12,8);
 }
 if(mask)continue;
 let base=T+128,cur=base;
 for(let i=0;i<60;i+=20){
 let a=T+64+i,b=T+64+(i+20)%60;
 let d=load<f32>(a+8),e=load<f32>(b+8);
 if(d>=near){memory.copy(cur,a,20);cur+=20}
 if((d<near)!=(e<near)){
 let t=(near-d)/(e-d);
 for(let j=0;j<20;j+=4)store<f32>(cur+j,load<f32>(a+j)*(<f32>1-t)+load<f32>(b+j)*t);
 cur+=20;
 }
 }
 if(cur-base>=60)tri(base,base+20,base+40,buff,W,H,tex,w,h);
 if(cur-base===80)tri(base,base+40,base+60,buff,W,H,tex,w,h);
 }
}
