import bpy, math, random, os, numpy as np, subprocess, sys
from math import *
from mathutils import Vector,Matrix
random.seed(75);r=random.uniform
S=bpy.context.scene
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene
S.render.engine='CYCLES'
S.cycles.samples=12
S.cycles.max_bounces=3
S.cycles.diffuse_bounces=2
S.cycles.use_adaptive_sampling=False
S.world=bpy.data.worlds.new('Midnight')
S.world.color=(.013,.022,.053)
mats={}
def mat(hex):
 if hex in mats:return mats[hex]
 m=bpy.data.materials.new(hex);m.use_nodes=True
 c=[(a/255)**2.2 for a in bytes.fromhex(hex[:6])]
 m.node_tree.nodes['Principled BSDF'].inputs[0].default_value=(*c,1)
 mats[hex]=m;return m
def v(x,y,z):return (x,-z,y)
def mesh(vs,fs,col,bevel=0,smooth=False):
 me=bpy.data.meshes.new(col);me.from_pydata(vs,[],fs);me.update()
 ob=bpy.data.objects.new(col,me);S.collection.objects.link(ob)
 me.materials.append(mat(col))
 if bevel:
  b=ob.modifiers.new('Edge','BEVEL');b.width=bevel;b.segments=3;b.harden_normals=True
  ob.modifiers.new('Normals','WEIGHTED_NORMAL')
 if smooth:
  for p in me.polygons:p.use_smooth=True
 return ob
def box(x,y,z,w,h,d,c,b=0,a=0,tilt=0):
 ob=mesh([(i*w/2,j*d/2,k*h/2) for k in [-1,1] for j in [-1,1] for i in [-1,1]],[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(1,3,7,5),(0,4,6,2)],c,b)
 ob.location=v(x,y,z);ob.rotation_euler=(tilt,0,a);return ob
def lathe(x,y,z,profile,c,n=32,mode=None):
 vs=[];fs=[]
 for j,(h,R) in enumerate(profile):
  for i in range(n):
   t=i*2*pi/n;vs.append((R*cos(t),R*sin(t),h))
   if j:
    u=(j-1)*n+i;l=(j-1)*n+(i+1)%n
    fs.append((u,l,l+n,u+n))
 ob=mesh(vs,fs,c,0,True);ob.location=v(x,y,z)
 return ob
def rod(x,y,z,rad,h,c,n=16):
 return lathe(x,y,z,[(-h/2,0),(-h/2,rad),(-h/2+.003,rad),(h/2-.003,rad),(h/2,rad),(h/2,0)],c,n)
def light(x,y,z,power,sz,color,aim=None,width=None):
 l=bpy.data.lights.new('Light','AREA' if aim else 'POINT')
 l.energy=power;l.color=color
 o=bpy.data.objects.new('Light',l);S.collection.objects.link(o);o.location=v(x,y,z)
 if aim:
  l.shape='RECTANGLE';l.size=sz;l.size_y=width or sz;o.rotation_euler=(Vector(v(*aim))-o.location).to_track_quat('-Z','Y').to_euler()
 else:l.shadow_soft_size=sz
 return o
wall='90867b';wood='634330w';dark='33231cw';oak='a7744aw';brass='c5995a';iron='242329';fabric='b3a692f';white='d4c6acf'
box(0,-.08,0,8.3,.16,6.6,'644635p')
box(0,3.15,0,8.3,.14,6.6,'b8a895')
box(0,1.54,3.31,8.3,3.1,.15,wall)
for i in [-1,1]:
 box(i*4.08,1.54,0,.16,3.1,6.6,wall)
 box(i*3.98,.055,0,.045,.11,6.55,dark)
 box(i*3.88,3.0,0,.24,.16,6.5,dark)
 box(i*3.949,2.835,0,.08,.26,6.5,wood)
# timber accent wall, shadow gaps
for i in range(37):
 box(-3.973,1.49,-1.59+i*.096,.065,2.8,.066,'603d29w',.006)
for i in range(5):box(-3.95,1.42,-3.04+i*.28,.06,2.8,.275,dark)
box(0,.05,3.19,8,.1,.06,dark)
# glazing rails
for y in [2.99,.04]:box(0,y,-3.04,8,.08,.18,iron,.006)
for x in [-3.83,-2.04,.35,2.08,3.84]:box(x,1.53,-3.04,.052,3,.1,iron,.005)
box(0,2.93,-2.83,8,.21,.38,dark,.01)
box(0,-.11,-4.11,8,.14,2.04,'4a4d54p')
for i in [-1,1]:box(i*4,1.4,-4,.1,3,2,'524c47')
box(0,1.02,-5.05,8,.05,.055,iron,.006)
box(0,1.047,-5.05,8,.006,.053,'666e79',.001)
for x in [-3.8,-1.65,1,3.55]:box(x,.5,-5.05,.035,1,.035,iron)
# soft folds
for l,w in [(-3.88,1.11),(2.96,.95)]:
 vs=[];fs=[]
 for j in range(17):
  for i in range(161):
   t=i/160;u=j/16;a=t*pi*14+.53*sin(10*t+u*3)+.81*sin(24*t+u)*u
   vs.append(v(l+t*w+.06*sin(3*u+4*t),.014+2.89*u+.017*cos(a),-2.64+.115*sin(a)+.024*sin(2*a)+.033*cos(t*32+u*1.4)))
   k=j*161+i
   if i*j:fs.append((k-162,k-161,k,k-1))
 mesh(vs,fs,'c2b9acf',0,True)
# carpet
box(-1.36,.012,.26,4.16,.024,3.08,'8b7863r',.01)
# loft sofa with piped, stuffed cushions
def pillow(x,y,z,w,h,d,c,tilt=0,a=0,powr=.32):
 n=32;m=14
 vs=[];fs=[]
 def f(u):return copysign(abs(u)**powr,u)
 for j in range(m+1):
  t=pi*(j/m-.5)
  for i in range(n):
   u=2*pi*i/n;xx=f(cos(t))*f(cos(u));yy=f(cos(t))*f(sin(u));zz=f(sin(t))
   bump=.008*sin(xx*17+zz*8+yy*30)*sin(yy*9+xx*4)
   vs.append((xx*(w/2+bump),yy*(d/2+bump),zz*(h/2+bump)))
   if j:
    k=(j-1)*n+i;l=(j-1)*n+(i+1)%n;fs.append((k,l,l+n,k+n))
 ob=mesh(vs,fs,c,0,True);ob.location=v(x,y,z);ob.rotation_euler=(tilt,0,a)
for xx in [-3.36,-2.51]:
 for z in [-.84,1.65]:box(xx,.11,z,.11,.22,.11,dark,.009)
box(-2.92,.21,.4,1.26,.17,3.02,wood,.03)
box(-2.95,.31,.4,1.25,.20,3.02,fabric,.05)
box(-3.416,.65,.4,.26,.74,2.94,fabric,.087)
for i in range(3):
 z=-.52+i*.92
 pillow(-2.815,.448,z,1.03,.224,.93,'cdbba0f',powr=.235)
 pillow(-3.196,.877,z,.908,.731,.375,fabric,-.215,pi/2,.36)
for z in [-1.04,1.84]:box(-2.9,.518,z,1.24,.473,.225,'b2a188f',.07)
for z,c,t in [(-.714,'a04e24f',1.04),(-.242,'454744f',1.54),(1.01,'d7af76f',1.82),(1.474,'475f5cf',1.43)]:pillow(-2.793,.808,z,.454,.488,.191,c,-.261,t,.64)
# table
for x in [-1.58,-.94]:
 for z in [-.36,.91]:box(x,.19,z,.07,.362,.07,dark,.01)
box(-1.26,.134,.27,.68,.035,1.38,dark,.012)
box(-1.26,.374,.27,.857,.085,1.6,'77503bw',.022)
for j,c in enumerate(['2d3835','ccb693','773a27']):
 box(-1.3,.44+j*.049,.64,.285,.05,.365,c,.006,.14*j)
 box(-1.297,.44+j*.049,.64,.286,.033,.355,'e0cea6',.004,.14*j)
# tea
rod(-1.1,.424,.05,.112,.013,dark)
lathe(-1.1,.433,.05,[(0,0),(0,.047),(.06,.064),(.093,.065),(.095,.059),(.062,.055),(.06,0)],'d5c4a0')
rod(-1.1,.51,.05,.058,.006,'421c0c')
lathe(-1.36,.42,-.193,[(0,0),(0,.047),(.04,.084),(.115,.078),(.152,.026),(.21,.023),(.21,0)],'3f5552')
for i in range(5):
 t=r(-.38,.38);b=rod(-1.36+.19*sin(t),.705,-.19+r(-.04,.04),.003,.39,'796544',6);b.rotation_euler[1]=t
 for j in range(4):
  a=i*1.42+j*2.46
  b=lathe(-1.36+.35*sin(t)+.013*cos(a),.865+r(-.021,.021),-.19+r(-.04,.04),[(-.034,0),(-.007,.014),(.009,.019),(.013,.011),(.014,0)],['c88231','dbc080','dfb36c','d8be7a'][j],9);b.rotation_euler[1]=t+.86*cos(a)
# lamp
rod(-2.91,.052,-1.69,.285,.074,iron)
rod(-2.91,.79,-1.69,.023,1.51,brass)
rod(-2.91,.397,-1.69,.054,.65,dark)
# shelves by back wall, doorway
box(-2.02,1.23,3.119,3.74,2.47,.17,dark)
for i in range(6):box(-2.02,.082+i*.462,2.975,3.78,.055,.459,wood,.007)
for i in range(5):box(-3.86+i*.93,1.23,2.986,.054,2.47,.443,wood,.006)
for j in range(5):
 for i in range(4):
  x=-3.4+i*.93;y=.111+j*.462
  if (i+j)%3==1:
   lathe(x,y,2.96,[(0,0),(0,.104),(.077,.147),(.22,.099),(.24,.064),(.306,.057),(.306,0)],random.choice(['a19174','4e564a','743524']))
  else:
   for k in range(random.randint(4,10)):
    h=r(.185,.35);box(x-.369+k*.063,y+h*.5,2.919,.060,h,r(.21,.272),random.choice(['645f4b','b1a089','704432','3b3936','202828','514642','793529']))
box(1.29,1.265,3.167,1.34,2.53,.099,dark)
for i in range(3):box(1.29,.445+.8*i,3.104,1.14,.77,.057,wood,.013)
box(.946,1.09,3.04,.27,.041,.133,brass,.009)
# low hi-fi
for z in [-.86,1.64]:box(3.452,.138,z,.483,.25,.13,dark)
box(3.51,.471,.39,.76,.61,2.99,wood,.013)
for i in range(4):
 box(3.115,.467,-.707+i*.73,.054,.544,.704,'8b5736w',.006)
 rod(3.043,.551,-.71+i*.73,.022,.088,brass).rotation_euler[1]=pi/2
for z in [-.59,1.39]:
 box(3.47,1.062,z,.407,.57,.336,dark,.012)
 for h,rad in [(1.18,.062),(.958,.119)]:
  for k,c in enumerate([iron,'121212','393736']):rod(3.264-.009*k,h,z,rad*[1,.86,.41][k],.024,c,28).rotation_euler[1]=pi/2
box(3.426,.852,.4,.491,.138,.716,'352f2a',.011)
rod(3.41,.931,.41,.218,.036,iron,48)
# art frames
for z in [-.287,1.115]:
 box(3.96,1.97,z,.078,1.42,1.166,dark,.009)
 box(3.914,1.97,z,.022,1.35,1.092,'ceb996')
 box(3.9,1.97,z,.01,1.15,.892,'a69a7ez')
# botanic
for x,z in [(2.82,-1.866),(3.198,2.48)]:
 lathe(x,0,z,[(0,0),(0,.185),(.427,.26),(.455,.255),(.455,0)],'655344')
 for i in range(28):
  a=i*2.4;h=r(.56,1.89);L=r(.4,.88);vs=[];fs=[]
  for j in range(10):
   t=j/9;w=.102*sin(pi*t)**.8+.002
   for u in [-1,0,1]:
    vs.append(v(x+t*t*L*cos(a)+u*w*sin(a),.45+h*t-.314*t**6-.04*abs(u)*sin(t*pi),z+t*t*L*sin(a)-u*w*cos(a)))
    k=len(vs)-1
    if j and u!=-1:fs.append((k-4,k-3,k,k-1))
  mesh(vs,fs,random.choice(['39482a','50652c','4e653e']),0,True)
# Recessed cove and curtain track
for x in [-3.76,3.76]:
 box(x,2.921,.02,.13,.068,6.23,dark,.006)
for x in [-3.76,-3.45,-2.99,3.21,3.72]:
 box(x,2.82,-2.65,.028,.089,.12,iron,.007)
for x in [-3.84,-2.04,.35,2.08,3.84]:
 box(x+.024,1.52,-2.989,.004,2.86,.004,'777a78')
# warm practical light, side lights and rainy sky
light(-2.91,1.534,-1.69,0 if os.getenv("OFF") else 72,.234,(1,.472,.172))
light(-1.88,2.64,2.39,32,.8,(1,.46,.19),(-1.91,1.25,3.22),.23)
light(3.09,2.89,.41,36,1.18,(1,.46,.19),(3.86,1.21,.41),.26)
light(-3.64,2.84,.423,24,2.48,(1,.43,.169),(-4,1,.423),.127)
light(.16,1.75,-3.49,176,6.98,(.217,.53,1.0),(0,1,.1),2.58)
light(.14,3.15,-4.16,31,5,(.23,.55,1.0),(0,0,-4),1.6)
# Shape the uplight and downlight through the two openings in the linen shade.
if not os.getenv('OFF'):
 light(-2.91,1.316,-1.69,43,.426,(1,.54,.225),(-2.91,0,-1.69))
 light(-2.91,1.78,-1.69,22,.33,(1,.49,.2),(-2.91,3.1,-1.69))
light(2.22,2.43,-3.92,62,1.56,(.205,.57,.97),(-1.6,.35,.4),1.18)
light(-1.15,1.62,-4.02,34,1.07,(.35,.62,1),(1.2,.18,.95),.84)
S.view_settings.view_transform='Standard'
bpy.context.view_layer.update()
dg=bpy.context.evaluated_depsgraph_get()
verts=[];faces=[];idx=[];nm=[];ms=list(mats)
for ob in list(S.objects):
 if ob.type!='MESH':continue
 m=ob.evaluated_get(dg).to_mesh()
 m.calc_loop_triangles()
 base=len(verts)
 verts.extend([tuple(ob.matrix_world@q.co) for q in m.vertices])
 for tri in m.loop_triangles:
  if tri.area<1e-10:continue
  faces.append(tuple(base+i for i in tri.vertices));idx.append(ms.index(ob.name.split('.')[0]))
  nm.extend([tuple(ob.matrix_world.to_3x3()@m.corner_normals[l].vector) for l in tri.loops])
 bpy.data.objects.remove(ob,do_unlink=True)
V=np.array(verts,'f');F=np.array(faces,'i')
print('Geometry',V.shape,F.shape,flush=True)
np.savez('mesh',v=V,f=F)
if not os.environ.get('KEEP'):
 subprocess.run([os.environ.get('PACK_PYTHON','python'),'pack.py'],check=True)
uv=np.load('uv.npy')
obj=mesh(verts,faces,ms[0]);m=obj.data
for col in ms[1:]:m.materials.append(mats[col])
m.polygons.foreach_set('material_index',np.array(idx,'i'))
m.uv_layers.new(name='light').data.foreach_set('uv',uv.astype('f').ravel())
def tr(q):return q[:,[0,2,1]]*[1,1,-1]
kind=np.array([(' wprfz'.index(c[6]) if len(c)>6 else 0) for c in ms])
A=np.column_stack([tr(V[F.ravel()]),tr(np.array(nm)),uv,np.repeat(kind[idx],3)])
A.astype('f').tofile('../loft.bin')
print('UV ready',uv.shape,flush=True)
bpy.context.view_layer.objects.active=obj;obj.select_set(True)
res=int(os.getenv('RES','2048'))
im=bpy.data.images.new('Evening',res,res,alpha=False,float_buffer=True)
for matl in mats.values():
 nd=matl.node_tree.nodes
 tex=nd.new('ShaderNodeTexImage');tex.image=im;nd.active=tex
S.render.bake.margin=5
S.render.bake.margin_type='EXTEND'
S.cycles.samples=int(os.getenv('SPP','10'))
bpy.ops.object.bake(type='DIFFUSE',pass_filter={'COLOR','DIRECT','INDIRECT'})
a=np.empty(res*res*4,dtype='f');im.pixels.foreach_get(a)
np.save('lit',a.reshape(res,res,4)[::-1,:,:3])
print('OK',a.max(),flush=True)
