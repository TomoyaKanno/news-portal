import cv2,numpy as np
W,H=1600,210
im=cv2.imread("wafer.jpg").astype(np.float32)
s=1120/1343; k=.275
o=cv2.resize(im,(1120*2,int(894*s*k*2)),interpolation=cv2.INTER_AREA)
c=np.zeros((H*2,W*2,3),np.float32); x0,y0=480*2,24*2
h=min(o.shape[0],H*2-y0); c[y0:y0+h,x0:x0+2240]=o[:h]
# melt the photo's own black into the strip
ramp=np.clip((np.arange(W*2)-x0)/120,0,1)[None,:,None]; top=np.clip((np.arange(H*2)-y0)/14,0,1)[:,None,None]
c=c*ramp*top
y=c/255; y=np.clip(y*1.12,0,1)**.92; c=(y*255)
if h<H*2-y0: print("short",h,H*2-y0)
cv2.imwrite("wafer-strip.png",c.clip(0,255).astype(np.uint8))
