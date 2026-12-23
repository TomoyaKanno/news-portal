import cv2, numpy as np
W,H=1600,210
def solid(f,cuts,holes=()):
    m=(cv2.imread(f+"-mask.png",0)>140).astype(np.uint8)
    c,_=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); o=np.zeros_like(m); cv2.drawContours(o,[max(c,key=cv2.contourArea)],-1,1,-1)
    for p in cuts: cv2.fillPoly(o,[np.array(p,np.int32)],0)
    k,l,s,_=cv2.connectedComponentsWithStats(o); o=(l==1+s[1:,4].argmax()).astype(np.uint8)
    return o
A=cv2.imread("airbus.jpg").astype(np.float32); B=cv2.imread("boeing.jpg").astype(np.float32)
ma=solid("airbus",[[(80,352),(110,357),(176,369),(200,375),(200,500),(80,500)],[(446,402),(520,407),(560,416),(620,432),(712,446),(790,452),(790,541),(446,541)],[(858,474),(1010,474),(1010,541),(858,541)],[(1500,312),(1568,300),(1568,322),(1518,328)]])
mb=solid("boeing",[])
def rim(im,m):   # take edge colour from just inside so no old background shows
    core=cv2.erode(m,np.ones((5,5),np.uint8)).astype(np.float32); w=cv2.GaussianBlur(core,(0,0),2.5); g=cv2.GaussianBlur(im*core[...,None],(0,0),2.5)/np.maximum(w,1e-3)[...,None]
    e=((core==0)&(w>.02))[...,None]; return np.where(e,g,im)
A=rim(A,ma); 
aa=cv2.GaussianBlur(cv2.erode(ma,np.ones((3,3),np.uint8)).astype(np.float32),(0,0),.9); ab=cv2.GaussianBlur(mb.astype(np.float32),(0,0),1.2)
def put(im,s,x,y,flip=False,border=cv2.BORDER_REFLECT):
    if flip: im=im[:,::-1].copy()
    k=cv2.resize(im,None,fx=s,fy=s,interpolation=cv2.INTER_AREA); M=np.float32([[1,0,x],[0,1,y]]); return cv2.warpAffine(k,M,(W,H),flags=cv2.INTER_LINEAR,borderMode=border)
# the planes start right of the title, which covers the first 980 pixels
sb,xb,yb=.634,450,-232; sa,xa,ya=.468,1292,-22
left=put(B,sb,xb,yb)
# one unbroken view of clouds and mountains; the 777's own surroundings close to it
sky=put(B[0:350],1600/1514,0,-118)
near=cv2.GaussianBlur(cv2.dilate(put(cv2.merge([mb.astype(np.float32)]*3),sb,xb,yb,border=cv2.BORDER_CONSTANT),np.ones((9,9))),(0,0),7)
near*=np.clip((np.arange(W)-800)/200,0,1)[None,:,None]
bg=sky*(1-near)+left*near
def grade(x,dark,tint): y=x/255; y=y**dark; y=y*np.array(tint); return (y*255).clip(0,255)
bg=grade(bg,1.35,(1.0,.93,.86))
pb=put(cv2.merge([ab]*3),sb,xb,yb,border=cv2.BORDER_CONSTANT); pa=put(cv2.merge([aa]*3),sa,xa,ya,border=cv2.BORDER_CONSTANT)
fb=grade(left,.98,(1.02,1.02,1.02)); fa=grade(put(A,sa,xa,ya),1.06,(1.03,1.01,.98))
# night falls towards the left, where the title goes
def dusk(x,far=.86,a=940,b=1190):
    t=np.clip((np.arange(W)-a)/(b-a),0,1); t=(1-t*t*(3-2*t))*far; n=np.array([34,20,12],np.float32)
    return x*(1-t[None,:,None])+n*t[None,:,None]
# soft shade behind each plane lifts it off the clouds
for p in (pb,pa): bg*=1-.28*cv2.GaussianBlur(p,(0,0),11)
o=bg*(1-pb)+fb*pb; o=dusk(o); o=o*(1-pa)+fa*pa
o=o.clip(0,255).astype(np.uint8); b=cv2.GaussianBlur(o,(0,0),1); o=cv2.addWeighted(o,1.35,b,-.35,0)
cv2.imwrite("../originals/aviation.png",o)
