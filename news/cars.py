import cv2, numpy as np
W,H=1600,210
photo=cv2.imread("forester.jpg").astype(np.float32)
s,x,y=.66,874,-170 # the car fills the right side; the people beside it stay out of the picture
o=cv2.warpAffine(cv2.resize(photo,None,fx=s,fy=s,interpolation=cv2.INTER_AREA),np.float32([[1,0,x],[0,1,y]]),(W,H),borderMode=cv2.BORDER_REFLECT)
# the show stand goes on to the left as a soft shadow, dark enough for the title
b=cv2.GaussianBlur(o,(0,0),42)*np.array([.34,.27,.24],np.float32)+np.array([15,10,8],np.float32)
t=np.clip((np.arange(W)-886)/(1026-886),0,1); t=(t*t*(3-2*t))[None,:,None]
o=b*(1-t)+o*t
# and swallows the bystander behind the car
m=np.zeros((H,W),np.float32); cv2.fillPoly(m,[np.array([(880,0),(968,0),(962,26),(946,62),(880,70)],np.int32)],1); m=cv2.GaussianBlur(m,(0,0),5)[...,None]*.94; o=o*(1-m)+b*.6*m
# a little less light on the booth behind, a little more on the car
e=np.clip((np.arange(W)-1490)/110,0,1)[None,:,None]; o*=1-.45*e*np.clip((95-np.arange(H))/60,0,1)[:,None,None]
o=o.clip(0,255).astype(np.uint8); g=cv2.GaussianBlur(o,(0,0),1); o=cv2.addWeighted(o,1.4,g,-.4,0)
cv2.imwrite("../originals/cars.png",o)
