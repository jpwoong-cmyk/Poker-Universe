"""Blender 4.3. Run blender -b -t 8 -P tools/robot-pets.py -- output_dir.
Each strip is S,SW,W,NW,N,NE,E,SE. Use ImageMagick -append on the
12 strips in name order, then -quality 92 for plaza/robot-pets.webp.
"""
import bpy, sys, math, os
from math import sin,cos,pi
from mathutils import Vector,Matrix
out=os.path.abspath(sys.argv[sys.argv.index('--')+1])
os.makedirs(out,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=24
scene.cycles.max_bounces=3
scene.cycles.use_denoising=False
scene.render.film_transparent=True
scene.render.resolution_x=160*8
scene.render.resolution_y=160
scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.world=bpy.data.worlds.new("Studio")
scene.world.color=(.48,.54,.65)
def material(name,rgb,metal=.55,rough=.28,emit=0):
 m=bpy.data.materials.new(name);m.use_nodes=True
 bs=m.node_tree.nodes.get('Principled BSDF').inputs
 col=(*rgb,1)
 bs['Base Color'].default_value=col
 bs['Metallic'].default_value=metal
 bs['Roughness'].default_value=rough
 if emit:
  bs['Emission Color'].default_value=col;bs['Emission Strength'].default_value=emit
 return m
steel=material('Brushed titanium',(.54,.64,.73),.8)
ink=material('Graphite',(.026,.036,.058),.72)
black=material('Visor',(.004,.011,.024),.28,.19)
gold=material('Brass',(.92,.48,.115),.79)
milk=material('Alloy',(.86,.82,.70),.5)
pink=material('Blush',(1,.13,.16),.26,.3,1.3)
led=material('Eye lights',(.08,.92,1),.1,.22,3)
white=material('Catch light',(1,1,1),.1,.2,4)
def obj(o,mat,name):
 o.name=name;o.data.materials.append(mat);o.parent=root
 for p in o.data.polygons:p.use_smooth=True
 return o
def box(p,size,bevel,mat,name='Plate',rot=(0,0,0)):
 bpy.ops.mesh.primitive_cube_add(size=1,location=p)
 o=obj(bpy.context.object,mat,name);o.data.transform(Matrix.Diagonal((*size,1)))
 mod=o.modifiers.new('Rolled edges','BEVEL');mod.width=bevel;mod.segments=5;mod.harden_normals=True
 o.modifiers.new('Normals','WEIGHTED_NORMAL');o.rotation_euler=rot
 return o
def ball(p,r,mat,name='Joint'):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=16,location=p)
 o=obj(bpy.context.object,mat,name);o.scale=r if type(r)==tuple else (r,r,r)
 return o
def rod(a,b,r,mat,end=None,name='Axle'):
 v=Vector(b)-Vector(a)
 bpy.ops.mesh.primitive_cone_add(vertices=28,radius1=r,radius2=r if end==None else end,depth=v.length,location=(Vector(a)+Vector(b))/2)
 o=obj(bpy.context.object,mat,name);o.rotation_euler=v.to_track_quat('Z','Y').to_euler()
 mod=o.modifiers.new('Edge','BEVEL');mod.width=min(.024,r/4);mod.segments=3
 o.modifiers.new('Normals','WEIGHTED_NORMAL')
 return o
def stroke(points,r,mat):
 for a,b in zip(points,points[1:]):rod(a,b,r,mat)
 for a in points:ball(a,r,mat)
def make(k,step):
 global root
 root=bpy.data.objects.new(['Cat','Dog','Rabbit','Hamster'][k],None);scene.collection.objects.link(root)
 m=paints[k]
 h=[1.39,1.32,1.22,1.04][k]+.045*abs(step)
 w=[1.5,1.55,1.37,1.64][k]
 # Alloy belly, collar, power lamp and piston feet
 box((0,.19,h*.47),(w*.67,1.13,h*.58),.32,ink,'Chassis')
 box((0,.24,h*.49),(w*.70,1.04,h*.48),.26,m,'Shell')
 box((0,-.28,h*.45),(.65,.23,.46),.1,milk,'Breastplate')
 rod((0,-.39,h*.46),(0,-.46,h*.46),.14,gold)
 rod((0,-.46,h*.46),(0,-.48,h*.46),.082,led)
 rod((0,0,h*.64),(0,0,h*.77),.36,gold)
 for s in [-1,1]:
  for front in [-1,1]:
   x=s*w*.30;y=.15+front*.314;delta=s*front*step
   z=.12+max(0,delta)*.115
   ball((x,y,h*.41),.19,ink)
   rod((x,y,h*.41),(x+s*.026,y+.14*delta,z+.03),.108,steel)
   rod((x,y,h*.41),(x+.204*s,y,h*.41),.14,gold)
   rod((x+.202*s,y,h*.41),(x+.217*s,y,h*.41),.083,ink)
   y+=.14*delta
   box((x,y-.035,z),(.37,.49,.215),.09,ink,'Foot')
   box((x,y-.061,z+.054),(.38,.48,.19),.09,milk,'Paw')
   for t in [-1,1]:box((x+t*.068,y-.298,z+.067),(.028,.021,.07),.01,ink)
 # Head seam and deeply inset smoked glass
 box((0,-.105,h),(w,1.09,1.025),.36,m,'Helmet')
 box((0,-.27,h),(w+.006,.79,.995),.31,steel,'Rim')
 box((0,-.326,h),(w-.05,.745,.944),.305,ink,'Seal')
 box((0,-.47,h),(w-.14,.59,.84),.274,black,'Face')
 box((0,.433,h),(.72,.074,.45),.035,ink,'Rear vents')
 for i in [-1,0,1]:box((0,.478,h+.107*i),(.48,.035,.046),.017,led if i==0 else steel)
 for s in [-1,1]:
  x=.264*w*s
  rod((s*(w*.5-.09),-.11,h),(s*(w*.5+.07),-.11,h),.207,ink)
  rod((s*(w*.5+.068),-.11,h),(s*(w*.5+.113),-.11,h),.158,gold)
  rod((s*(w*.5+.113),-.11,h),(s*(w*.5+.127),-.11,h),.09,led)
  eye=s*w*.175
  ball((eye,-.765,h+.041),(.071,.036,.127),led)
  ball((eye-.021,-.799,h+.10),.028,white)
  ball((s*w*.244,-.753,h-.114),(.068,.025,.031),pink)
  if k==0:
   # Triangular ear with an inset grille
   for scale,y,mat in [(1,-.11,m),(.67,-.253,ink),(.42,-.285,pink)]:
    vs=[(x+s*dx*scale,y+dy*(.15 if scale==1 else .039),h+.575+dz*scale)
        for dy in [-1,1] for dx,dz in [(-.29,-.18),(.26,-.18),(.21+.042*s*step,.388)]]
    mesh=bpy.data.meshes.new('Ear');mesh.from_pydata(vs,[],[(0,1,2),(3,5,4),(0,3,4,1),(1,4,5,2),(2,5,3,0)])
    o=bpy.data.objects.new('Ear',mesh);scene.collection.objects.link(o);obj(o,mat,'Ear')
    mod=o.modifiers.new('Ear edge','BEVEL');mod.width=.045*scale;mod.segments=4;o.modifiers.new('Normals','WEIGHTED_NORMAL')
   for i in [-1,1]:stroke([(s*.46,-.69,h-.14),(s*.83,-.66,h-.14+i*.09)],.017,steel)
  if k==1:
   ball((s*.67,-.08,h+.28),.16,ink)
   a=s*(-.21+.11*step)
   box((s*.84,-.125,h-.017),(.386,.56,.94),.191,m,'Floppy ear',(.26,a,0))
   box((s*.864,-.387,h-.12),(.225,.125,.56),.061,gold,'Ear insert',(.26,a,0))
   rod((s*.84,-.2,h+.205),(s*.84,-.49,h+.205),.106,steel)
  if k==2:
   a=s*(.26+.095*s*step);x=s*.31
   ball((x,0,h+.44),.154,gold)
   for y,width,depth,length,mat in [(0,.349,.31,1.056,m),(-.147,.241,.09,.827,ink),(-.196,.135,.047,.673,pink)]:
    box((x+.49*sin(a),y,h+.88),(width,depth,length),min(width,depth)*.48,mat,'Antenna',(0,a,0))
  if k==3:
   x=s*.562
   for y,radius,mat in [(.12,.321,m),(-.015,.252,gold),(-.08,.176,pink)]:
    rod((x,y,h+.438),(x,y-.14,h+.438),radius,mat)
   ball((s*.50,-.624,h-.205),(.22,.156,.164),milk)
   ball((s*.53,-.768,h-.176),(.09,.022,.047),pink)
 if k==1:
  ball((0,-.755,h-.158),(.262,.149,.167),milk)
  ball((0,-.9,h-.103),(.103,.043,.057),ink)
  ball((0,-.844,h-.285),(.081,.054,.098),pink)
 else:
  ball((0,-.79,h-.062),(.049,.028,.033),pink)
  for s in [-1,1]:
   stroke([(0,-.777,h-.103),(.067*s,-.778,h-.15),(.128*s,-.774,h-.105)],.016,led)
 if k==3:
  box((0,-.768,h-.205),(.147,.058,.108),.027,milk)
  ball((0,.825,.54),.169,steel)
 elif k==2:ball((0,.859,.62),.242,milk)
 else:
  a=(0,.65,.57)
  for i in range(5 if k==0 else 3):
   b=(.09*i+.03*step*i,.87+.07*i,.68+i*.193)
   rod(a,b,.097,m if i%2 else steel);ball(b,.116,ink);a=b
  ball(a,.139 if k==0 else .19,milk)
 return root
paints=[material(n,c,.69) for n,c in [('Lagoon',(.025,.62,.59)),('Honey',(.98,.39,.038)),('Orchid',(.68,.26,.88)),('Copper',(.92,.195,.09))]]
angle=.35
bpy.ops.object.camera_add(location=(0,-16*cos(angle),16*sin(angle)),rotation=(pi/2-angle,0,0))
cam=bpy.context.object;scene.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=8*3.12
for direction,power,size,color in [((-.5,-.6,1),3.6,.64,(1,.92,.77)),((.6,-.35,.24),1.8,.85,(.71,.89,1)),((.3,1,.42),5,.4,(.77,.95,1))]:
 bpy.ops.object.light_add(type='SUN',location=(0,0,6))
 light=bpy.context.object;light.rotation_euler=Vector(direction).to_track_quat('Z','Y').to_euler()
 light.data.energy=power;light.data.angle=size;light.data.color=color
for k in range(4):
 for frame,step in enumerate([0,1,-1]):
  for o in list(scene.objects):
   if o.type in ('MESH','EMPTY'):bpy.data.objects.remove(o,do_unlink=True)
  root=make(k,step)
  pieces=list(root.children)
  for i in range(8):
   base=root
   if i:
    base=root.copy();scene.collection.objects.link(base)
    for part in pieces:
     inst=part.copy();inst.parent=base;scene.collection.objects.link(inst)
   base.location=((i-3.5)*3.12,0,-1.282);base.rotation_euler.z=-pi*i/4
  scene.render.filepath=os.path.join(out,f'{k}-{frame}.png')
  bpy.ops.render.render(write_still=True)
