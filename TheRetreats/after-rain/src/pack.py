import numpy as np,xatlas
data=np.load('mesh.npz')
a=xatlas.Atlas()
a.add_mesh(data['v'],data['f'])
p=xatlas.PackOptions()
p.resolution=2048;p.padding=4;p.rotate_charts=True
a.generate(pack_options=p)
print(a.width,a.height)
v,i,uv=a[0];np.save('uv',uv[i.ravel()])
