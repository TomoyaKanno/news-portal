import cv2,numpy as np
W,H=1600,210
im=cv2.imread("philly.jpg").astype(np.float32); s=.725; k=cv2.resize(im,None,fx=s,fy=s,interpolation=cv2.INTER_AREA); h,w=k.shape[:2]; print(h,w)
x0=W-w; y0=12; c=k[y0:y0+H]
# the sky carries on to the left, row by row, from an empty stretch of it
sky=c[:, int(1190*s):int(1330*s)].mean(1,keepdims=True); low=np.clip((np.arange(H)-120)/60,0,1)[:,None,None]
sky=cv2.GaussianBlur(np.repeat(sky,3,1),(1,0),0,sigmaY=6)[:,:1]; sky=sky*(1-low)+np.array([44,28,20],np.float32)*low
o=np.repeat(sky,W,1); t=np.clip(np.arange(w)/70,0,1)[None,:,None]; o[:,x0:]=c*t+o[:,x0:]*(1-t)
y=(o/255); y=np.clip(y*1.06,0,1)**1.08; o=y*255
t=np.clip((np.arange(W)-560)/(1000-560),0,1); t=((1-t*t*(3-2*t))*.88)[None,:,None]; n=np.array([34,20,12],np.float32); o=o*(1-t)+n*t
o=o.clip(0,255).astype(np.uint8); b=cv2.GaussianBlur(o,(0,0),1); o=cv2.addWeighted(o,1.3,b,-.3,0); cv2.imwrite("../originals/philadelphia.png",o)
