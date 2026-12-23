import cv2, numpy as np
# seeds: points on the plant to keep; cuts: small boxes that part a neighbour from it; petal: shapes where white belongs to the flower
P={
"monkshood":dict(seeds=[(450,500)],cuts=[],petal=[]),
"foxglove":dict(seeds=[(410,630),(600,600)],cuts=[(505,112,556,134)],petal=[("e",376,652,42,36),("e",487,505,36,42),("e",238,597,26,32),("e",222,470,30,32),("e",245,362,24,16),("e",175,357,20,16)],paper=True),
"dandelion":dict(seeds=[(345,450),(560,315)],cuts=[(125,30,300,302),(296,40,345,275),(125,595,215,912),(692,350,770,440),(742,425,772,912),(684,585,745,860),(318,240,341,301),(425,900,520,940)],petal=[("e",465,131,83,82)]),
"chamomile":dict(seeds=[(345,600)],cuts=[],petal=[("e",304,37,55,37),("e",366,92,53,40),("e",506,78,60,41),("e",566,278,18,20)]),
"comfrey":dict(seeds=[(470,560)],cuts=[(24,220,145,955),(145,195,235,560),(232,205,268,330),(190,470,308,955),(300,560,316,760),(300,740,432,860),(300,780,425,955)],petal=[("e",342,344,14,20),("e",588,262,17,24),("e",645,236,26,26)]),
"belladonna":dict(seeds=[(500,600)],cuts=[(562,28,612,129)],petal=[]),
"poppy":dict(seeds=[(490,300),(460,620),(600,555)],cuts=[(244,370,352,580),(340,440,374,600),(300,590,392,770),(384,600,420,640),(577,270,600,300)],petal=[]),
}
for n,o in P.items():
    im=cv2.imread(n+".jpg").astype(np.float32); sc=2; H,W=im.shape[:2]
    im=cv2.resize(im,(W*sc,H*sc),interpolation=cv2.INTER_CUBIC).clip(0,255)
    lo=im.min(2); ch=im.max(2)-lo; petal=np.zeros(lo.shape,np.uint8)
    for _,x,y,a,b in o["petal"]: cv2.ellipse(petal,(x*sc,y*sc),(a*sc,b*sc),0,0,360,1,-1)
    yy,xx=np.mgrid[:H*sc,:W*sc]; dark=np.zeros(lo.shape,bool)
    page=im.max(2)>60; cols=np.where(page[H-30:H*sc-30].mean(0)>.3)[0]; rows=np.where(page.mean(1)>.2)[0]
    L,R,T,B=cols.min()+3,cols.max()-3,rows.min(),rows.max(); out=np.ones(lo.shape,bool); out[T:B+1,L:R+1]=False
    if o.get("paper"): white,span=205.,70.
    else: white,span=246.,70.
    key=((white-lo)/span).clip(0,1); key=np.maximum(key,((226-im[...,1])/45).clip(0,1)) if o.get('paper') else key; key=np.maximum(key,((ch-(60 if o.get("paper") else 26))/40).clip(0,1))
    solid=(key>.5)&~out
    # white that the page edge cannot reach stays white only inside a flower
    k,lab,st,_=cv2.connectedComponentsWithStats((~solid).astype(np.uint8),connectivity=4)
    outside=np.isin(lab,np.unique(np.concatenate([lab[T+1,L+1:R],lab[B-1,L+1:R],lab[T+1:B,L+1],lab[T+1:B,R-1]])))
    hold=(petal==1)&~outside
    solid|=hold
    s=solid.astype(np.uint8)
    for a in o["cuts"]: s[a[1]*sc:a[3]*sc,a[0]*sc:a[2]*sc]=0
    s=cv2.morphologyEx(s,cv2.MORPH_CLOSE,np.ones((3,3),np.uint8)) if n!="chamomile" else s
    k,lab,st,_=cv2.connectedComponentsWithStats(s,connectivity=8); keep=set()
    for x,y in o["seeds"]:
        w=lab[y*sc-24:y*sc+24,x*sc-24:x*sc+24]; w=w[w>0]; keep.add(int(np.bincount(w).argmax()))
    m=np.isin(lab,list(keep)).astype(np.uint8)
    near=cv2.dilate(m,np.ones((3,3),np.uint8)); a=np.where(hold&(m==1),1,key)*near*(~out)
    a=a.astype(np.float32); c=((im-(1-a[...,None])*np.array([225,240,250] if o.get("paper") else [255,255,255]))/np.maximum(a,.25)[...,None]).clip(0,255)
    c=np.where(a[...,None]>.98,im,c)
    # rim colour from just inside, so no pale edge shows on a dark ground
    core=((cv2.erode(m,np.ones((5,5),np.uint8))==1)&(a>.95)).astype(np.float32); rim=(m+near>0)&(core==0)
    w=cv2.GaussianBlur(core,(0,0),2.2); g=cv2.GaussianBlur(c*core[...,None],(0,0),2.2)/np.maximum(w,1e-3)[...,None]
    r=(rim&(w>.04)&(petal==0))[...,None]; c=np.where(r,np.minimum(c,g*1.12+6),c).clip(0,255)
    a=cv2.GaussianBlur(a,(0,0),.7); rgba=np.dstack([c,a*255]).astype(np.uint8); ys,xs=np.where(a>.1)
    rgba=rgba[ys.min():ys.max()+1,xs.min():xs.max()+1]; cv2.imwrite(n+".png",rgba); print(n,rgba.shape[1],rgba.shape[0])
