import cv2, numpy as np
x=cv2.resize(cv2.imread("dram2x.png"),(1600,210),interpolation=cv2.INTER_AREA).astype(np.float32)/255
g=x.mean(2,keepdims=True); x=np.clip(g+(x-g)*1.18,0,1)                      # a little more color
x=np.clip((x-.035)*1.12,0,1)**1.22                                          # deeper shadows
t=np.clip((np.arange(1600)-640)/330,0,1); t=(t*t*(3-2*t))*.72+.28           # night falls to the left, where the title goes
n=np.array([.055,.075,.035],np.float32)
x=x*t[None,:,None]+n*(1-t[None,:,None])
x=np.clip(x*255,0,255).astype(np.uint8); b=cv2.GaussianBlur(x,(0,0),1); cv2.imwrite("../originals/dram.png",cv2.addWeighted(x,1.3,b,-.3,0))
