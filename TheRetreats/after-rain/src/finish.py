import numpy as np,ctypes,subprocess,os
from scipy.ndimage import gaussian_filter,zoom
W=3072
V=np.fromfile('../loft.bin','f').reshape(-1,9)
tex=np.ones((W,W,3),'f')
g=np.frombuffer(subprocess.check_output(['ffmpeg','-loglevel','error','-i','../grain.png','-f','rawvideo','-pix_fmt','rgb24','-']),dtype='uint8')
ptr=lambda x:ctypes.c_void_p(x.ctypes.data)
ctypes.CDLL('./bake.so').bake(ptr(tex),ptr(V),len(V),ptr(g))
for name in ['off','on']:
 x=np.load(name+'.npy' if os.path.exists(name+'.npy') else 'first.npy')
 x=np.sqrt(np.maximum(0,x))
 x=gaussian_filter(x,(.65,.65,0))*.73+x*.27
 x=zoom(x,(1.5,1.5,1),order=1,grid_mode=True,mode='nearest')**2*tex
 # filmic shadow lift and gradual highlight roll-off
 x*=1.10 if name=="on" else .84
 x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14)
 rgb=np.uint8((np.maximum(0,x)**.48*245+[4,6,10]).clip(0,255))
 subprocess.run(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pixel_format','rgb24','-video_size',f'{W}x{W}','-i','-','-q:v','94','../'+name+'.webp'],input=rgb.tobytes(),check=True)
print('exported')
