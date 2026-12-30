import numpy as np,subprocess,os
from scipy.ndimage import gaussian_filter, map_coordinates
def write(name,x):
 h,w=x.shape[:2]
 subprocess.run(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pixel_format','rgb24','-video_size',f'{w}x{h}','-i','-','../'+name+'.png'],input=np.uint8(x.clip(0,255)).tobytes(),check=True)
np.random.seed(88)
y,x=np.indices((1024,1024))/1024
def noise(w,h,xx=x,yy=y):
 return map_coordinates(np.random.normal(size=(h,w)),[h*yy,w*xx],order=3,mode='grid-wrap')
u=x+.009*noise(4,6)+.002*noise(15,9)+.0004*noise(37,20)
grain=noise(240,4,u)*.55+noise(120,6,u)*.52+noise(670,12,u)*.48+noise(18,3,u)*.6+noise(12,22)*.1
white=noise(1024,1024)
weave=noise(86,73)*.3+noise(234,300)*.5+white*.5+np.sin(x*804)*np.sin(y*804)
write('grain',128+np.stack((grain*40,weave*58,white*50),-1))
