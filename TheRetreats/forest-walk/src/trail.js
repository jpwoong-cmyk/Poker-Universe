export const length=112, bridge=18, bench=23.35
export const wrap=s=>s-length*Math.floor((s+length/2)/length)
export const waterDistance=s=>wrap(s-bridge)
export const path=s=>2.9*Math.sin(s*Math.PI/28)+1.3*Math.sin(s*Math.PI/14+.8)
export const bearing=s=>Math.atan2(path(s+.3)-path(s-.3),.6)
export const height=s=>.34*Math.sin(s*Math.PI/28-.65)+.19*Math.sin(s*Math.PI/14)
export const stepSize=.71
export function terrain(x,s){
 const r=Math.abs(x-path(s)),q=Math.abs(waterDistance(s)),edge=Math.min(1,Math.max(0,(r-1.4)*.38))
 const bank=height(s)+edge*(.23+.33*Math.cos(x*.75+s*Math.PI/8)+.17*Math.sin(x*1.6-s*Math.PI/4)+.06*Math.sin(s*Math.PI/2+x*5)+Math.max(0,r-4)*(.13+.09*Math.sin(s*Math.PI/14)))
 const m=Math.max(0,Math.min(1,(q-1.94-.22*Math.sin(x*2))/1.68))
 return (height(bridge)-1.26)*(1-m)+m*bank
}
export function deck(s){
 const a=height(bridge-3.85),b=height(bridge+3.85),u=(waterDistance(s)+3.85)/7.7
 return a*(1-u)+b*u+.19*Math.sin(Math.PI*u)+.045
}
export const ground=s=>Math.abs(waterDistance(s))<3.85?Math.max(height(s),deck(s)):height(s)
