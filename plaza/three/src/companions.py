# Blender asset builder. Design axes x right, y up, z faces viewer.
import bpy, math, struct, json
from mathutils import Vector
from math import sin,cos,pi
bpy.ops.wm.read_factory_settings(use_empty=True)
from pathlib import Path
out=open(Path(__file__).resolve().parents[1] / "companions.bin","wb")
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
# Joint origins are in rest space. One coloured batch per movable segment.
colors='shell dark joint trim visor eye white inset accent stripe'.split()
def pod(m,x,y,z,w,h,d,n=8):
 ball(m,x,y,z,w,h,d,n)
def feather(m,a,b,c,width):
 lock(m,[a,b,c],[width*.64,width,.002],.57,7)
for animal in ['cat','dog','rabbit','hamster','bear','parrot','tiger']:
 name='robot-'+animal+'/'
 bird=animal=='parrot'
 large=animal in ['bear','tiger']
 h=.475 if large else .425
 part(name+'body')
 pod('joint',0,.206,-.046,.164,.146,.202,10)
 pod('shell',0,.234,-.053,.178,.135,.201,12)
 pod('inset',0,.202,.10,.115,.122,.056)
 pod('trim',0,.236,.163,.056,.054,.016)
 pod('eye',0,.236,.179,.03,.029,.009)
 for s in [-1,1]:
  if bird:
   pod('trim',s*.072,.061,.029,.057,.04,.077)
   continue
  pod('joint',s*.121,.123,-.123,.063,.08,.074)
  pod('shell',s*.124,.057,-.091,.074,.055,.093)
  if animal=='tiger':
   for j in range(2):
    feather('stripe',(s*.068,.356,-.09-j*.08),(s*.15,.293,-.078-j*.08),(s*.166,.205,-.057-j*.08),.024)
 finish()
 part(name+'head',0,h-.10,.012)
 w=.249 if large else .223
 pod('shell',0,h,0,w,.198,.203,16)
 pod('trim',0,h-.004,.109,w*.935,.144,.125,14)
 pod('visor',0,h-.004,.122,w*.914,.137,.128,16)
 for s in [-1,1]:
  pod('joint',s*w,h,0,.039,.085,.08,10)
  pod('trim',s*(w+.019),h,0,.026,.065,.062)
  pod('eye',s*(w+.041),h,0,.011,.033,.031)
  pod('eye',s*.081,h+.008,.242,.023,.047,.012,10)
  pod('white',s*.077,h+.031,.251,.012,.015,.007)
  if animal in ['bear','hamster','tiger']:
   r=.106 if animal=='bear' else .08
   pod('joint',s*.174,h+.145,-.008,r,r,.062,12)
   pod('shell',s*.174,h+.148,.004,r*.91,r*.915,.066,12)
   pod('accent',s*.175,h+.15,.05,r*.59,r*.59,.026,10)
   pod('inset',s*.038,h-.061,.239,.057,.041,.032)
  if animal=='dog':
   lock('accent',[(s*.165,h+.095,-.044),(s*.229,h+.055,-.017),(s*.255,h-.103,-.025),(s*.244,h-.155,-.019)],[.035,.075,.083,.018])
  if animal=='cat':
   for m,z,r in [('trim',0,.101),('accent',.042,.065)]:
    lock(m,[(s*.127,h+.103,z),(s*.179,h+.248-(z*.69),z)],[r,.005],.69)
  if animal=='rabbit':
   pod('shell',s*.114,h+.29,-.02,.077,.226,.061,10)
   pod('accent',s*.114,h+.30,.021,.046,.171,.026)
  if animal=='tiger':
   for j in range(2):
    feather('stripe',(s*.197,h+.10-j*.077,-.063),(s*.248,h+.059-j*.064,.055),(s*.183,h+.01-j*.067,.15),.026)
   feather('stripe',(s*.072,h+.18,-.045),(s*.091,h+.17,.069),(s*.088,h+.10,.174),.027)
 if animal=='tiger':
  feather('stripe',(0,h+.183,-.10),(0,h+.198,.016),(0,h+.109,.177),.035)
 if bird:
  lock('trim',[(0,h+.012,.232),(0,h-.034,.294),(0,h-.102,.269)],[.054,.049,.005])
  for s in [-1,0,1]:
   feather('accent' if s else 'eye',(s*.027,h+.167,0),(s*.061,h+.244,-.033),(s*.092,h+.30-.03*abs(s),-.124),.045)
 else:
  pod('dark',0,h-.039,.269,.031,.022,.016)
  if animal=='dog':pod('accent',0,h-.12,.208,.035,.054,.025)
 finish()
 for s in [-1,1]:
  part(name+('left' if s<0 else 'right'),s*.134,.253,.062)
  pod('joint',s*.149,.219,.066,.074,.071,.069)
  if bird:
   for j in range(3):
    feather(['accent','shell','trim'][j],(s*.154,.261,.052-j*.052),(s*.191,.192,-.042-j*.055),(s*.186,.058,-.137-j*.047),.058)
  else:
   pod('shell',s*.145,.146,.099,.065,.091,.063)
   pod('joint',s*.143,.084,.118,.048,.043,.045)
   pod('inset',s*.141,.053,.143,.068,.052,.083)
   pod('trim',s*.203,.202,.073,.021,.038,.036)
  finish()
 part(name+'tail',0,.208,-.194)
 if bird:
  for s in [-1,0,1]:
   feather('accent' if s else 'eye',(s*.02,.214,-.17),(s*.044,.165,-.268),(s*.094,.064,-.481),.049)
 elif animal in ['rabbit','bear','hamster']:
  pod('inset',0,.2,-.244,.067,.071,.072)
 else:
  for j in range(7 if animal!='dog' else 4):
   pod(('stripe' if animal=='tiger' and j%2 else 'shell') if j!=6 else 'eye',j*.014,.21+j*.044,-.205-.047*j+.003*j*j,.041,.045,.042)
 finish()
out.close()
