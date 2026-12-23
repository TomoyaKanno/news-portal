import json,random,math,numpy as np,cv2
M=json.load(open("mols.json")); W,H=1600,210; P=160; random.seed(11)
def segs(n,x,y,s,r):
    m=M[n]; c,q=math.cos(math.radians(r)),math.sin(math.radians(r)); p=[]
    for a,b in m["pts"]:
        a,b=(a-m["w"]/2)*s,(b-m["h"]/2)*s; p.append((int(a*c-b*q+x)+P,int(a*q+b*c+y)+P))
    return p,m["bonds"]
def draw(n,x,y,s,r,t,pad):
    o=np.zeros((H+2*P,W+2*P),np.uint8); p,b=segs(n,x,y,s,r)
    for i,j in b: cv2.line(o,p[i],p[j],1,t)
    for i in range(len(p)): cv2.circle(o,p[i],pad,1,-1)
    return o
best=None
for trial in range(14):
    occ=np.zeros((H+2*P,W+2*P),np.uint8); out=[]; last=None
    big=["heme","folate","atp","taxol_core","penicillin","quinine","retinal","morphine","indigo","cholesterol"]; random.shuffle(big)
    names=big[:10]+big[:5]+["caffeine","dopamine","glucose","caffeine","dopamine","glucose"]*2
    for n in names:
        for k in range(260):
            s=1.12; x,y,r=random.uniform(-40,W+40),random.uniform(-20,H+20),random.uniform(-38,38)
            o=draw(n,x,y,s,r,28,21)
            if not (o&occ).any():
                v=o[P:-P,P:-P].sum()/max(o.sum(),1)
                if v<.45: continue
                occ|=draw(n,x,y,s,r,13,16); out.append([n,round(x),round(y),s,round(r)]); break
    fill=cv2.dilate(occ,np.ones((46,46),np.uint8))[P:-P,P:-P].mean()
    if best is None or fill>best[0]: best=(fill,out)
print(best[0],len(best[1])); json.dump(best[1],open("near.json","w"))
