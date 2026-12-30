#include <cstdio>
#include <cmath>
#include <algorithm>
using namespace std;
const int W=3072;
struct V{float x,y,z,nx,ny,nz,u,v,k;};
float fract(float a){return a-floor(a);}
float border(float x){return min(fract(x),1-fract(x));}
float sq(float x){return x*x;}
extern "C" void bake(float* out,V* vertices,int size,unsigned char* grain){
 auto tex=[&](float u,float v,int c){return (grain[3*((int(fract(v)*1024)&1023)*1024+(int(fract(u)*1024)&1023))+c]-128)*.0078125f;};
 for(int i=0;i<size;i+=3){
 V a=vertices[i],b=vertices[i+1],c=vertices[i+2];
 float ax=W*a.u,ay=W*(1-a.v),bx=W*b.u,by=W*(1-b.v),cx=W*c.u,cy=W*(1-c.v);
 float area=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);if(abs(area)<1e-6)continue;
 for(int j=max(0,int(min({ay,by,cy})));j<min(float(W),max({ay,by,cy})+1);j++)
 for(int k=max(0,int(min({ax,bx,cx})));k<min(float(W),max({ax,bx,cx})+1);k++){
 float t=((k+.5-ax)*(cy-ay)-(j+.5-ay)*(cx-ax))/area,u=((j+.5-ay)*(bx-ax)-(k+.5-ax)*(by-ay))/area;
 float s=1-t-u;if(min({t,u,s})<0)continue;
 float x=a.x*s+b.x*t+c.x*u,y=a.y*s+b.y*t+c.y*u,z=a.z*s+b.z*t+c.z*u;
 float f=1,rr=1,gg=1,bb=1;float n=tex(x*.9+y*.41,z*.91+y*.75,2);
 if(a.k==1||a.k==2){
 float X=x+.21*y,Z=z+y;
 if(abs(a.nx)>.8){X=z;Z=y;}
 if(abs(a.nz)>.8){X=y;Z=x;}
 float ix=floor(X*4.92),off=fract(sin(ix*672.9)*331.41);
 float g=tex(X*1.03+off,Z*.228+off,0)*.7+tex(X*1.73+off,Z*.43+off,0)*.3;
 f=.974+.49*g+.089*n;
 if(a.k==2){
 f+=.19*(off-.5);
 if(border(X*4.92)<.012||border(Z*.59+off)<.0015)f*=.68;
 if(border(X*4.92)<.028)f*=.85;
 }
 }else if(a.k==3){
 float l=max(abs(x+1.36)/2.08,abs(z-.26)/1.54);
 f=(1+n*.13+tex(x*1.4,z*1.4,1)*.32);
 if(l>.945||abs(l-.889)<.008||abs(l-.926)<.004)f*=.49;
 if(l<.887&&abs(fract((x+z)*1.4)-.5)+abs(fract((x-z)*1.4)-.5)<.13)f*=.74;
 }else if(a.k==4){
 f=1+.19*tex(x*.86+y*.33,z*.96+y*.86,1)+.072*n;
 }else if(a.k==5){
 float h=y-1.97,l=z-(z>.4?1.115:-.287);
 float m=tex(l*.046,h*.02,0);
 if(sq(l+(z>.4?.08:-.22))+sq(h-(z>.4?.174:.279))<(z>.4?.026:.005)){gg=.26;bb=.1;rr=.98;}
 for(int u=0;u<3;u++)if(h<-.075+.114*cos(l*6+u*2+z)+.017*m-.12*u){rr=.41-u*.17;gg=.46-u*.18;bb=.5-u*.17;if(z<.4){bb*=1.5;gg*=1.22;rr*=.7;};}
 f+=.09*n;
 }else f+=n*.045;
 auto d=out+(j*W+k)*3;d[0]=rr*f;d[1]=gg*f;d[2]=bb*f;
 }
 }
}
