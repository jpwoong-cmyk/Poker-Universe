// Common game motifs share the same restrained footprint and brightness.
window.PUGameAura=function(c,art,x,y,scale,t,reduced){
 const a=reduced?0:t*.0007,tau=Math.PI*2;
 c.save();c.translate(x,y);c.scale(scale,scale);
 c.lineWidth=1.5;c.strokeStyle=c.fillStyle=art.color;c.globalAlpha*=.87;
 const oval=(w,h)=>{c.beginPath();c.ellipse(0,0,w,h,0,0,tau);c.stroke()};
 const line=(x,y,u,v)=>{c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()};
 const orbit=(n,fn)=>{for(let i=0;i<n;i++){const theta=a+tau*i/n;c.save();c.translate(24*Math.cos(theta),10*Math.sin(theta));fn(i,theta);c.restore()}};
 switch(art.style){
 case 'radar':
  oval(26,11);oval(14,6);line(-26,0,26,0);line(0,-11,0,11);
  for(let j=0;j<6;j++){c.globalAlpha=.78-j*.12;line(0,0,26*Math.cos(2*a-j*.08),11*Math.sin(2*a-j*.08))}break;
 case 'suits':
  for(let i=0;i<2;i++){c.strokeStyle=i?'#222733':art.color;c.lineWidth=3;c.beginPath();c.ellipse(0,0,24,10,0,i*Math.PI+a,(i+1)*Math.PI+a);c.stroke()}
  orbit(4,i=>{c.font='bold 11px Georgia';c.textAlign='center';c.fillStyle=i%2?'#efdbbc':art.color;c.fillText('♥♣♦♠'[i],0,2)});break;
 case 'skyline':
  oval(25,10);
  for(let i=0;i<15;i++){const u=i*2.34,h=4+Math.sin(i*4.6+a)*2.7;c.fillRect(25*Math.cos(u)-1.4,10*Math.sin(u),2.8,-h)}break;
 case 'cards':
  oval(23,10);orbit(4,i=>{c.rotate((i-1.5)*.23);c.fillRect(-3,-5,6,9);c.fillStyle='#0a5140';c.fillRect(-1,-2,2,3)});break;
 case 'lantern':
  oval(24,10);orbit(4,(i,b)=>{c.translate(0,Math.sin(b*3)*1.5-3);c.fillStyle='#da3637';c.beginPath();c.ellipse(0,0,3.7,4.4,0,0,tau);c.fill();line(-2,-4,2,-4);line(-2,4,2,4);line(0,4,0,7)});break;
 case 'sparks':
  c.setLineDash([14,7]);c.lineDashOffset=a*9;oval(23,10);c.setLineDash([]);
  orbit(8,(i,b)=>{c.strokeStyle=i%2?'#ff664a':'#ffcb6d';c.rotate(b);line(0,0,4+Math.cos(b*4)*2,0)});break;
 case 'tiles':
  c.transform(1,.42,-1,.42,0,0);
  for(let i=0;i<9;i++){let u=i%3*10-14,v=Math.floor(i/3)*10-14;c.strokeRect(u,v,8,8);if(Math.floor(a*3)%9===i)c.fillRect(u,v,8,8)}break;
 }
 c.restore();
};
