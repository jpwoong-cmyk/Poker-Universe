# Blender asset builder. Design axes x right, y up, z faces viewer.
import bpy, math, struct, random, json
from mathutils import Vector
from math import sin,cos,pi
bpy.ops.wm.read_factory_settings(use_empty=True)
from pathlib import Path
out=open(Path(__file__).resolve().parents[1] / "styles.bin","wb")
parts={}
def part(name,x=0,y=0,z=0):
 global origin,group
 origin=Vector((x,y,z));group=name
 parts[name]=[]
def mesh(mat,vs,faces,smooth=True):
 m=bpy.data.meshes.new(mat)
 m.from_pydata(vs,[],faces);m.update()
 for p in m.polygons:p.use_smooth=smooth
 parts[group].append((m,mat))
def loops(mat,rings):
 k=len(rings[0]);faces=[]
 for j in range(len(rings)-1):
  for i in range(k):
   a=j*k+i;b=j*k+(i+1)%k
   faces.append((a,a+k,b+k,b))
 mesh(mat,[p for row in rings for p in row],faces)
def shape(mat,x,y,z,rows,n=20):
 loops(mat,[[(x+w*cos(2*pi*i/n),y+h,z+d*sin(2*pi*i/n)) for i in range(n)] for h,w,d in rows])
def ball(mat,x,y,z,w,h,d,n=14):
 shape(mat,x,y,z,[(h*sin(a),w*cos(a),d*cos(a)) for a in [(i/(n//2)-.5)*pi for i in range(n//2+1)]],n)
def lock(mat,pts,rad,flat=1,n=8):
 v=list(map(Vector,pts));rings=[]
 for j,p in enumerate(v):
  t=(v[min(j+1,len(v)-1)]-v[max(j-1,0)]).normalized()
  a=Vector((0,0,1)) if abs(t.z)<.86 else Vector((1,0,0))
  u=t.cross(a).normalized();w=u.cross(t)
  rings.append([list(p+rad[j]*(cos(i*2*pi/n)*u+flat*sin(i*2*pi/n)*w)) for i in range(n)])
 loops(mat,rings)
def line(mat,pts,r):lock(mat,pts,[r]*len(pts),1,7)
def finish():
 for name,meshes in parts.items():
  if name!=group:continue
  data=[]
  for m,mat in meshes:
   m.calc_loop_triangles()
   for tri in m.loop_triangles:
    for i in tri.vertices:
     v=m.vertices[i]
     data.append(struct.pack('<hhhbbbB',*[round(f*10000) for f in v.co-origin],*[round(f*127) for f in v.normal],colors.index(mat)))
  # Reuse shared vertices on disk. Expand only while parsing for the Plaza renderers.
  ids={v:i for i,v in enumerate(dict.fromkeys(data))}
  raw=json.dumps([name,list(origin),len(data),len(ids)]).encode()
  out.write(struct.pack('<I',len(raw)));out.write(raw);out.writelines(ids)
  out.write(struct.pack('<%dH'%len(data),*(ids[v] for v in data)))
colors='skin blush hair glint dark cream suit gold ink iris white sole mouth trousers trim'.split()

# One neutral head with interchangeable expressions. Classic stays in cast.bin.
part('plain',0,1,0)
ball('skin',0,1.32,0,.406,.391,.365,32)
for s in [-1,1]:
 ball('skin',s*.391,1.245,0,.062,.086,.047)
 ball('blush',s*.392,1.245,.038,.038,.054,.014)
 ball('blush',s*.205,1.188,.292,.041,.016,.012)
line('mouth',[(-.05,1.162,.328),(-.026,1.148,.326),(0,1.145,.325),(.028,1.149,.326),(.05,1.164,.328)],.0065)
finish()

def faceZ(x,y):
 return .365*math.sqrt(max(.01,1-(x/.406)**2-((y-1.32)/.391)**2))
def arch(s,ys,mat='ink',thick=.014,offset=.014):
 xs=[.075,.112,.155,.199,.245]
 lock(mat,[(s*x,y,faceZ(x,y)+offset) for x,y in zip(xs,ys)],[.003,thick,thick*1.1,thick,.002])
def gaze(s,top,height,wide,shine=True):
 # Cut off the iris at the lid, wrap its surface around the cheek.
 for mat,w,h,d in [('ink',wide,height,.011),('iris',wide*.79,height*.87,.017),('ink',wide*.51,height*.67,.022)]:
  rings=[]
  for i in range(9):
   t=i/8
   y=top-h*t
   r=w*math.sqrt(1-t*t)
   rings.append([(.155*s+r*cos(a),y,faceZ(.155*s+r*cos(a),y)+d+.003*sin(a)) for a in [j*pi/6 for j in range(12)]])
  loops(mat,rings)
 if shine:
  x=.155*s-.019;y=top-height*.33
  ball('white',x,y,faceZ(x,y)+.026,.017,min(.019,height*.2),.006,10)
for kind in ['sleepy','fierce','watery','droopy','cheerful','curious','unimpressed']:
 part('eyes-'+kind,0,1,0)
 for s in [-1,1]:
  brow=[1.39,1.407,1.414,1.41,1.395]
  if kind=='sleepy':
   arch(s,[1.282,1.25,1.24,1.248,1.265],thick=.012)
   brow=[1.372,1.37,1.359,1.352,1.338]
  elif kind=='cheerful':
   arch(s,[1.248,1.312,1.335,1.313,1.25],thick=.019)
  elif kind=='unimpressed':
   gaze(s,1.296,.066,.051,False)
   arch(s,[1.297]*5,offset=.026)
   brow=[1.371]*5
  elif kind=='droopy':
   gaze(s,1.301,.098,.059)
   arch(s,[1.31,1.309,1.302,1.293,1.273],offset=.025)
   brow=[1.391,1.388,1.376,1.363,1.353]
  elif kind=='fierce':
   gaze(s,1.31,.113,.062)
   arch(s,[1.269,1.293,1.317,1.341,1.357],thick=.019,offset=.027)
   brow=[1.337,1.352,1.376,1.404,1.43]
  elif kind=='watery':
   gaze(s,1.357,.174,.072)
   arch(s,[1.31,1.354,1.365,1.355,1.328],offset=.024)
   brow=[1.444,1.433,1.418,1.407,1.391]
   for x,y,r in [(.18,1.262,.013),(.166,1.208,.011),(.128,1.223,.008)]:
    ball('white',s*x,y,faceZ(x,y)+.027,r,r,.006,10)
   arch(s,[1.222,1.207,1.194,1.204,1.226],'white',.007,.022)
  else:
   h=1.374 if s<0 else 1.315
   gaze(s,h,h-1.205,.066 if s<0 else .055)
   arch(s,[h-.034,h-.003,h+.008,h-.002,h-.025],offset=.023)
   if s<0:brow=[1.414,1.455,1.47,1.468,1.451]
   else:brow=[1.366,1.365,1.365,1.37,1.38]
  arch(s,brow,'hair',.012)
 finish()

for cut in ['curtain','texture','curls','wolf','buns','braid']:
 part('hair-'+cut,0,1,0)
 ball('hair',0,1.509,-.070,.453,.321,.402,24)
 ball('hair',0,1.353,-.14,.425,.345,.314,18)
 for i in range(15):
  a=.91+i*(2*pi-1.82)/14
  length=(.115 if cut=='wolf' else 0)+.04*cos(i*3)
  rows=[(.04,1.797),(.27,1.75),(.42,1.55),(.41,1.348),(.354,1.165),(.45 if cut=='wolf' else .31,1.047-length)]
  pts=[(r*sin(a+j*.033),y,r*cos(a+j*.033)-.035) for j,(r,y) in enumerate(rows)]
  lock('glint' if i%4==1 else 'hair',pts,[.035,.085,.093,.079,.064,0],.82)
  if cut=='wolf':
   lock('glint' if i%3==0 else 'hair',pts[1:3]+[(.438*sin(a),1.33,.438*cos(a)),(.536*sin(a),1.216+.038*cos(i*3),.536*cos(a))],[.065,.104,.077,0],.78)
 for s in [-1,1]:
  lock('hair',[(s*.34,1.61,.15),(s*.404,1.48,.118),(s*.39,1.29,.117),(s*.359,1.147 if cut=='wolf' else 1.212,.126)],[.068,.075,.051,0])
 if cut in ('curtain','wolf','braid'):
  for s in [-1,1]:
   for i in range(4):
    t=i/3
    shift=.14 if cut=='braid' else .018
    x=shift+s*(.032+.128*t)
    tip=1.434-.176*t+(.034*s if cut=='wolf' else 0)
    lock('glint' if i==1 else 'hair',[(shift,1.775,-.04),(x,1.798,.112),(x+s*.092,1.69,.324-.126*t),(s*(.157+.19*t)+shift*.6,1.556,.401-.17*t),(s*(.193+.20*t)+shift*.27,1.47-.085*t,.377-.21*t),(s*(.303+.075*t),tip,.30-.179*t)],[.027,.076,.093,.081,.06,0],.69)
  if cut=='wolf':
   for i in [-1,0,1]:
    lock('hair',[(.04,1.73,.21),(.078*i,1.61,.381),(.082*i-.045,1.418+.038*i,.389)],[.05,.063,0],.7)
 elif cut=='texture':
  for i in range(10):
   t=(i-4.5)/4.5
   lock('hair' if i%3 else 'glint',[(.32*t,1.664,.13),(.37*t,1.59,.365-.17*t*t),(.35*t-.05,1.475+.033*cos(i*3),.396-.15*t*t)],[.084,.087,0],.62)
  for i in range(22):
   a=i*2.4;r=.10+.24*(i%4)/3;x=r*sin(a);z=r*cos(a)
   lock('glint' if i%4==2 else 'hair',[(x,1.61,z),(x,1.789-.36*r,z),(x-.119,1.89-.47*r,z+.107)],[.067,.1,0])
 elif cut=='curls':
  for j,(n,r,y) in enumerate([(7,.156,1.777),(12,.313,1.697),(15,.399,1.548)]):
   for i in range(n):
    a=i*2*pi/n+.28*j
    ball('hair' if i%3 else 'glint',r*sin(a),y+.035*sin(i*4),r*cos(a)-.016,.137,.147,.134,10)
 elif cut=='buns':
  for i in range(-4,5):
   t=i/4
   lock('hair' if i%3 else 'glint',[(.2*t,1.754,.1),(.335*t,1.587,.374-.177*t*t),(.344*t,1.48,.38-.164*t*t),(.357*t,1.412-.129*t**6,.358-.145*t*t)],[.07,.084,.074,0],.8)
 finish()
 if cut=='buns':
  part('topknots',0,1,0)
  for s in [-1,1]:
   ball('gold',s*.325,1.69,-.135,.168,.154,.179)
   ball('hair',s*.397,1.791,-.146,.197,.198,.207,18)
   for j in range(3):
    lock('glint',[(s*(.397+.188*cos(a)),1.79+.19*sin(a),-.14+.08*(j-1)) for a in [k*pi/7 for k in range(15)]],[.021]*15,.77,6)
  finish()
 if cut=='braid':
  part('plait',0,1,0)
  for j in range(7):
   x=-.399+.019*j;y=1.282-.073*j;z=.042+min(4,j)*.061
   d=(-1)**j*.024
   lock('glint' if j%2 else 'hair',[(x-d,y+.066,z-.045),(x+d,y+.026,z),(x+d,y-.021,z+.024),(x-d,y-.078,z+.036)],[.043,.077-.004*j,.075-.004*j,.036],.96,10)
  ball('gold',-.27,.775,.329,.057,.035,.056)
  lock('hair',[(-.27,.772,.325),(-.272,.698,.335),(-.216,.626,.309)],[.038,.068,0])
  finish()
out.close()
