import * as T from 'three'

// One continuous backdrop beyond the glazing. Use the existing Minato photo
// (David Kernan, CC BY 4.0) once at full height, with lower districts in the distance.
// Trace the skyline once in the source photo's 1152 x 648 reference space.
// All panorama crops use the same contour, including the narrow tower spire.
const roofline=[
 [0,209],[17,209],[17,231],[46,231],[46,242],[72,242],[72,263],[114,263],
 [114,237],[139,231],[160,236],[160,186],[205,178],[227,181],[227,169],
 [238,169],[238,158],[244,162],[289,168],[305,160],[325,159],[325,137],
 [349,139],[362,135],[380,136],[389,140],[401,137],[404,267],[442,267],
 [442,277],[457,277],[457,269],[477,265],[506,273],[506,278],[545,278],
 [545,287],[566,287],[571,225],[574,204],[576,148],[578,148],[581,204],
 [584,225],[589,287],[615,281],[615,267],[629,261],[660,270],[674,281],
 [703,267],[735,267],[735,244],[748,244],[748,234],[772,234],[772,244],
 [779,244],[779,254],[818,254],[849,258],[849,269],[896,269],[896,295],
 [935,295],[935,275],[953,275],[953,295],[989,295],[989,266],[1043,266],
 [1043,241],[1089,241],[1089,289],[1152,289]
]
function wrapCity(photo){
 const canvas=document.createElement('canvas')
 canvas.width=4096;canvas.height=1024
 const g=canvas.getContext('2d')
 // Leave the upper area clear to see the common sky beyond the city.
 const haze=g.createLinearGradient(0,472,0,1024)
 for(const [y,c] of [[0,'#43566700'],[.11,'#435667'],[.6,'#102335'],[1,'#061222']])haze.addColorStop(y,c)
 g.fillStyle=haze;g.fillRect(0,472,4096,552)
 // Fade each neighbouring crop into the same horizon. Only the main sector
 // includes the landmark at u=.50. The last sector straddles the UV seam.
 function district(x,w,u,v,h,opacity){
  const tile=document.createElement('canvas')
  tile.width=w;tile.height=h
  const c=tile.getContext('2d')
  c.beginPath()
  c.moveTo(0,h)
  for(const [px,py] of roofline)c.lineTo((px/1152-u)*w/(v-u),py*h/648)
  c.lineTo(w,h);c.closePath();c.clip()
  c.drawImage(photo,u*photo.width,0,(v-u)*photo.width,photo.height,0,0,w,h)
  c.globalCompositeOperation='destination-in'
  for(const vertical of [false,true]){
   const mask=c.createLinearGradient(0,0,vertical?0:w,vertical?h:0)
   const fade=vertical?.2:Math.min(.22,48/w)
   mask.addColorStop(0,'transparent');mask.addColorStop(fade,'black')
   mask.addColorStop(1-fade,'black');mask.addColorStop(1,'transparent')
   c.fillStyle=mask;c.fillRect(0,0,w,h)
  }
  g.globalAlpha=opacity
  g.drawImage(tile,x,Math.round(520-h*.5))
  if(x+w>4096)g.drawImage(tile,x-4096,Math.round(520-h*.5))
 }
 district(3830,486,.565,1,644,.83)
 district(165,326,0,.25,730,.92)
 district(440,316,.69,1,582,.81)
 district(705,342,.15,.42,680,.91)
 district(998,360,.56,.95,555,.76)
 district(1310,1952,0,1,1024,1)
 district(3214,288,.08,.4,508,.81)
 district(3452,430,.60,.97,706,.93)
 // Low foreground rooftops fill the downward view below the distant skyline.
 for(let i=0;i<8;i++){
  const u=[.56,.12,.64,.04,.18,.58,.07,.61][i]
  g.globalAlpha=.87
  const x=i*512,w=552,h=484
  const tile=document.createElement('canvas');tile.width=w;tile.height=h
  const c=tile.getContext('2d')
  c.drawImage(photo,u*photo.width,.69*photo.height,.26*photo.width,.31*photo.height,0,0,w,h)
  c.globalCompositeOperation='destination-in'
  const fade=c.createLinearGradient(0,0,0,h)
  fade.addColorStop(0,'transparent');fade.addColorStop(.52,'black');fade.addColorStop(1,'black')
  c.fillStyle=fade;c.fillRect(0,0,w,h)
  const edge=c.createLinearGradient(0,0,w,0)
  edge.addColorStop(0,'transparent');edge.addColorStop(40/w,'black');edge.addColorStop(1,'black')
  c.fillStyle=edge;c.fillRect(0,0,w,h)
  g.drawImage(tile,x,600)
  if(i===7)g.drawImage(tile,x-4096,600)
 }
 return canvas
}

export function skyline(parent){
 const texture=new T.TextureLoader().load('plaza/three/minato.webp',t=>{
  t.image=wrapCity(t.image);t.needsUpdate=true
 })
 texture.colorSpace=T.SRGBColorSpace;texture.wrapS=T.RepeatWrapping
 const ring=new T.CylinderGeometry(92,92,148,96,1,true)
 // Face inward and keep the original photograph right-reading.
 ring.scale(-1,1,1)
 const city=new T.Mesh(ring,new T.MeshBasicMaterial({map:texture,color:0xb6dbff,alphaTest:.28,fog:false}))
 city.position.set(32,4,24);city.rotation.y=-Math.PI*.2
 city.renderOrder=1
 parent.add(city)
 return city
}
