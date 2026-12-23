# A loss landscape: points of light on hills, and the way down to the lowest valley.
import cv2, numpy as np
W,H,S=1600,210,2
w,h=W*S,H*S
rng=np.random.default_rng(7)
hills=[(-1.5,1.6,.95,.75),(1.7,2.3,1.05,.8),(-.2,3.1,1.1,1.0),(3.1,1.2,.8,.7),(-3.0,2.6,1.15,.95),(.9,.75,.42,.45),(4.4,2.9,1.2,1.0),(-2.7,.7,.5,.5),(2.4,.35,.3,.4)]
wells=[(.35,1.75,1.05,.62),(-1.0,.55,.35,.5),(2.6,1.55,.45,.45)]
def f(x,y):
    z=.05*np.sin(2.3*x+1)*np.cos(1.9*y)
    for a,b,k,s in hills: z=z+k*np.exp(-((x-a)**2+(y-b)**2)/(2*s*s))
    for a,b,k,s in wells: z=z-k*np.exp(-((x-a)**2+(y-b)**2)/(2*s*s))
    return z
cx,cz,tilt,foc=1200*S,2.55,.42,560*S      # where the valley sits, the camera's height, its tilt and its lens
def cam(x,y,z):
    Y=y+3.3; Z=z-cz; c,s=np.cos(tilt),np.sin(tilt); d=Y*c-Z*s; v=Y*s+Z*c
    return cx+foc*(x-.35)/d, 112*S-.84*foc*v/d, d
img=np.zeros((h,w,3),np.float32)
def splat(px,py,col,a,r):
    k=np.zeros((h,w),np.float32); ok=(px>=1)&(px<w-2)&(py>=1)&(py<h-2); px,py,col,a=px[ok],py[ok],col[ok],a[ok]
    ix,iy=px.astype(int),py.astype(int); fx,fy=px-ix,py-iy
    for dx,dy,q in ((0,0,(1-fx)*(1-fy)),(1,0,fx*(1-fy)),(0,1,(1-fx)*fy),(1,1,fx*fy)):
        for c in range(3): np.add.at(img[...,c],(iy+dy,ix+dx),col[:,c]*a*q)
ramp=np.array([[70,150,255],[90,96,250],[150,70,226],[205,92,150],[214,120,92]],np.float32)/255   # BGR: amber low, rose, violet, blue high
def color(t):
    t=np.clip(t,0,.999)*4; i=t.astype(int); u=(t-i)[:,None]; return ramp[i]*(1-u)+ramp[i+1]*u
# far rows first, each hidden by the ground in front of it
xs=np.linspace(-6.4,6.6,330); ys=np.concatenate([np.linspace(5.2,2.2,46),np.linspace(2.14,-1.2,58)])
rows=[(xs,np.full_like(xs,y)) for y in ys]
horizon=np.full(w,1e9)
front=[]
for x,y in rows[::-1]:                                       # near to far: keep what stands above the ground already passed
    z=f(x,y); px,py,d=cam(x,y,z); ix=np.clip(px.astype(int),0,w-1); seen=py<horizon[ix]+1.5*S
    front.append((px[seen],py[seen],z[seen],d[seen]))
    X=np.arange(w); line=np.interp(X,px,py,left=1e9,right=1e9); horizon=np.minimum(horizon,line)
for px,py,z,d in front:
    t=(z+.95)/2.1; near=np.clip(3.6/d,.2,1.3)
    splat(px,py,color(t),(.55+.75*(1-np.clip(t,0,1)))*near**1.2*3.4,1)
dots=cv2.GaussianBlur(img,(0,0),.62*S)*3.4
# the way down
x,y=-1.25,2.05; path=[(x,y)]
for _ in range(1500):
    e=1e-3; g=np.array([(f(x+e,y)-f(x-e,y)),(f(x,y+e)-f(x,y-e))])/(2*e); g/=max(np.linalg.norm(g),.25); x,y=x-.006*g[0],y-.006*g[1]; path.append((x,y))
p=np.array(path); px,py,_=cam(p[:,0],p[:,1],f(p[:,0],p[:,1])+.03)
way=np.zeros((h,w),np.float32); cv2.polylines(way,[np.stack([px,py],1).round().astype(np.int32)],False,1.,2*S,cv2.LINE_AA)
end=np.zeros((h,w),np.float32); cv2.circle(end,(int(px[-1]),int(py[-1])),int(4.6*S),1.,-1,cv2.LINE_AA); cv2.circle(end,(int(px[0]),int(py[0])),int(2.6*S),1.,-1,cv2.LINE_AA)
glow=lambda m,s:cv2.GaussianBlur(m,(0,0),s*S)[...,None]
warm=np.array([120,196,255],np.float32)/255; white=np.array([226,244,255],np.float32)/255
sky=np.zeros((h,w,3),np.float32); Y,X=np.mgrid[0:h,0:w]; sky+=np.exp(-(((X-cx)/(520*S))**2+((Y-70*S)/(120*S))**2))[...,None]*np.array([.20,.07,.10],np.float32)
o=np.array([.085,.045,.05],np.float32)+sky*.9+dots+cv2.GaussianBlur(dots,(0,0),8*S)*.5
o+=glow(way,5)*warm*1.5+glow(end,11)*warm*3.8
m=np.maximum(way*.95,end)[...,None]; o=o*(1-m)+white*m
o=1-np.exp(-1.75*o)
fade=np.clip((np.arange(w)/S-640)/(980-640),0,1); fade=(fade*fade*(3-2*fade))[None,:,None]; base=np.array([.10,.055,.06],np.float32)
o=base*(1-fade)+o*fade
o=cv2.resize((o*255).clip(0,255).astype(np.uint8),(W,H),interpolation=cv2.INTER_AREA)
cv2.imwrite("../originals/ai.png",o)
