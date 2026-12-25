# The AI clip s1 cross-fades between two different houses from frame 70 to 128, which shows as a double arch and railings.
# This rebuilds frames 63-133: the clean house of frame 62 slides into the clean house of frame 134, matched point by point,
# with the real door and view from the original frames on top. usage: repair.py <out dir> [frame,frame,...]
import sys,os,json,subprocess,numpy as np,cv2
from concurrent.futures import ThreadPoolExecutor
A0,B0=62,134; W,H=3818,2160; U=W/1920; gw,gh=480,272
pts=[ # x,y in frame 62 -> x,y in frame 134 (1920 wide)
# fan window, spokes, hub
(793,216,749,237),(1126,216,1167,237),(960,65,960,86),(802,169,779,179),(843,107,834,123),(916,70,917,90),(1003,70,1004,90),(1075,107,1085,123),(1117,169,1141,179),(960,186,960,199),(924,216,910,237),(996,216,1007,237),
# arch mouldings
(762,205,708,240),(1151,205,1210,240),(960,20,960,38),(730,204,672,241),(1189,204,1247,241),(960,4,960,-4),
# capitals and bands
(677,218,574,245),(783,218,706,248),(1135,217,1211,248),(1241,217,1343,246),(692,247,591,278),(772,247,692,278),(1147,247,1226,280),(1226,247,1326,278),(688,276,587,314),(773,276,693,314),(1145,275,1224,315),(1230,275,1329,314),
# door opening
(801,246,739,268),(1117,246,1180,268),(801,862,739,934),(1117,862,1180,934),
# pillar bases
(1137,801,1209,853),(1230,801,1330,853),(1137,870,1209,937),(1231,870,1330,937),(1142,783,1230,825),(1217,783,1311,825),(688,803,586,853),(782,803,705,853),(688,870,586,937),(782,870,705,937),(702,782,606,825),(776,782,690,825),
# steps
(1265,897,1370,992),(1270,950,1387,1067),(657,897,530,992),(650,950,520,1067),(960,897,960,992),(960,950,960,1067),(960,1008,960,1142),
# corner railings
(1280,574,1396,552),(1280,616,1396,618),(1235,621,1340,634),(1315,650,1456,627),(1315,696,1456,690),(1315,925,1453,1042),(1315,990,1453,1123),(1247,857,1350,928),
(642,576,522,552),(642,617,522,618),(682,620,576,633),(610,650,465,627),(610,697,468,690),(610,929,470,1042),(610,985,470,1120),(672,855,566,934),
# plain wall
(692,60,580,60),(1225,60,1336,60)]
R=[(1352,1515),(1400,1566),(1444,1620),(1489,1672),(1534,1727),(1579,1782),(1625,1839),(1671,1894),(1763,2004),(1857,2116),(1920,2191)]
L=[(566,412),(521,359),(477,306),(431,247),(386,189),(341,132),(296,73),(251,13),(159,-105),(68,-222),(0,-310)]
for a,b in R+L: pts+=[(a,650,b,627),(a,697,b,690),(a,852,b,925),(a,982,b,1070)]
for a,b in R[1::3]+[R[-1]]+L[1::3]+[L[-1]]: pts+=[(a,0,b,-10),(a,300,b,300),(a,1086,b,1190)]
for a in range(690,1250,70): # straight step edges
    b=530+(a-657)*1.3816
    pts+=[(a,897,b,992),(a,950,b,1067),(a,1008,b,1142)]
for y in(330,420,510,600,690,780): # straight door frame and pillar edges
    for a,b in((801,739),(1117,1180),(692,592),(772,692),(1147,1226),(1226,1326)): pts.append((a,y,b,268+(y-246)*1.081))
P=np.array(pts,float); PA,PB=P[:,:2],P[:,2:]
gx,gy=np.meshgrid((np.arange(gw)+.5)*1920/gw-.5,(np.arange(gh)+.5)*1086/gh-.5); G=np.stack([gx.ravel(),gy.ravel()],1)
def tps(src,dst,lam=20.):
    def K(a,b): d=((a[:,None]-b[None])**2).sum(-1)/1e4; return d*np.log(d+1e-9)
    n=len(src); M=np.zeros((n+3,n+3)); M[:n,:n]=K(src,src)+np.eye(n)*lam/1e3; Q=np.c_[np.ones(n),src/100]; M[:n,n:]=Q; M[n:,:n]=Q.T
    c=np.linalg.solve(M,np.r_[dst,np.zeros((3,2))]); return lambda q:(K(q,src)@c[:n]+np.c_[np.ones(len(q)),q/100]@c[n:])
at=lambda s:PA+(PB-PA)*s
def grab(lst):
    lo,hi=min(lst),max(lst); p=subprocess.Popen(['ffmpeg','-v','error','-i','s1-4k.mp4','-vf',f"select='between(n,{lo},{hi})',scale=in_color_matrix=bt709:in_range=tv:out_range=pc",'-fps_mode','passthrough','-f','rawvideo','-pix_fmt','bgr24','-'],stdout=subprocess.PIPE)
    for i in range(lo,hi+1):
        b=p.stdout.read(W*H*3)
        if i in lst: yield i,np.frombuffer(b,np.uint8).reshape(H,W,3)
def samp(img,m,size=(W,H),bv=None): # m: gh,gw,2 positions in 1920 units
    k=img.shape[1]/1920; f=cv2.resize(m.astype(np.float32),size,interpolation=cv2.INTER_CUBIC)
    return cv2.remap(img,(f[...,0]+.5)*k-.5,(f[...,1]+.5)*k-.5,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
IA=next(grab([A0]))[1]; IB=next(grab([B0]))[1]
sh=(gh,gw,2); mid=at(.5); a5=tps(mid,PA)(G).reshape(sh); b5=tps(mid,PB)(G).reshape(sh)
# fine alignment on top of the matched points
g1=lambda i:cv2.GaussianBlur(cv2.createCLAHE(3,(8,8)).apply(cv2.cvtColor(i,cv2.COLOR_BGR2GRAY)),(0,0),1.2)
fa,fb=g1(samp(IA,a5,(1920,1086))),g1(samp(IB,b5,(1920,1086)))
d=lambda x,y:cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM).calc(x,y,None)
f,bk=d(fa,fb),d(fb,fa); X,Y=np.meshgrid(np.arange(1920,dtype=np.float32),np.arange(1086,dtype=np.float32))
err=np.hypot(*np.moveaxis(f+cv2.remap(bk,X+f[...,0],Y+f[...,1],cv2.INTER_LINEAR),2,0)); mag=np.hypot(f[...,0],f[...,1])
c=((err<1.5)&(mag<14)).astype(np.float32); c[:150,:800]=0; c[:150,1120:]=0
num=cv2.GaussianBlur(f*c[...,None],(0,0),14); den=cv2.GaussianBlur(c,(0,0),14); fine=num/(den[...,None]+.15)
fine=cv2.resize(fine,(gw,gh),interpolation=cv2.INTER_AREA)
tr=json.load(open('zoom-s1.json')); z=np.array([x[0] for x in tr])[A0:B0]; cum=np.r_[0,np.cumsum(z)]/z.sum()
def house(g,orig): # g may fall between two frames
    s=float(np.interp(g-A0,np.arange(len(cum)),cum)); Pn=at(s); cc=tps(Pn,mid)(G).reshape(sh).astype(np.float32)
    lk=lambda m:cv2.remap(m.astype(np.float32),(cc[...,0]+.5)*gw/1920-.5,(cc[...,1]+.5)*gh/1086-.5,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    ff=lk(fine)
    # positions stay exact outside the grid by adding the slope of the last cell
    pa=tps(Pn,PA)(G).reshape(sh)-s*ff; pb=tps(Pn,PB)(G).reshape(sh)+(1-s)*ff
    a4,b4=samp(IA,pa).astype(np.float32),samp(IB,pb).astype(np.float32)
    w=s*s*(3-2*s)
    m=np.minimum.reduce([pb[...,0],1919-pb[...,0],pb[...,1],1085-pb[...,1]]); ins=cv2.resize(np.clip(m/(20+140*min(1,(1-s)*4)),0,1).astype(np.float32),(W,H))[...,None]
    la,lb=[cv2.GaussianBlur(cv2.resize(q,(gw,gh),interpolation=cv2.INTER_AREA),(0,0),14) for q in(a4,b4)]
    rat=cv2.resize(np.clip(lb/(la+1),.5,1.6),(W,H))
    img=a4*((1-w)+w*rat)*(1-ins)+(a4*(1-w)+b4*w)*ins
    x0,x1,y0,y1=[(u+(v-u)*s)*U for u,v in((801,739),(1117,1180),(246,268),(862,934))]
    mask=np.zeros((H,W),np.float32); cv2.rectangle(mask,(int(x0),int(y0)),(int(x1),int(y1)),1,-1); mask=cv2.GaussianBlur(mask,(0,0),4)[...,None]
    r=np.clip(img*(1-mask)+orig*mask+.5,0,255).astype(np.uint8); return r
if __name__=='__main__':
  out=sys.argv[1]; os.makedirs(out,exist_ok=True); want=[int(x) for x in sys.argv[2].split(',')] if len(sys.argv)>2 else list(range(A0+1,B0))
  def one(a): cv2.imwrite(f'{out}/{a[0]:03d}.png',house(*a),[cv2.IMWRITE_PNG_COMPRESSION,1])
  cv2.setNumThreads(3)
  with ThreadPoolExecutor(3) as e:
    jobs=[]
    for a in grab(want):
        jobs.append(e.submit(one,a))
        while sum(not j.done() for j in jobs)>4: import time; time.sleep(.02)
    [j.result() for j in jobs]
