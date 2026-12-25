# Builds the evenly paced film: every output frame is made from its two neighbours by moving each pixel along its own path.
# usage: interp.py <part> <parts> <outdir>. Writes 1920 frames, phone crops and every 2nd frame as a 4K still.
import sys,os,json,subprocess,numpy as np,cv2
import repair
cv2.setNumThreads(2)
part,parts,out=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3]; only=[int(x) for x in sys.argv[4].split(',')] if len(sys.argv)>4 else None
T=json.load(open('plan.json')); N=len(T); W,H=3818,2160; fw,fh=1272,720
todo=only or list(range(N*part//parts,N*(part+1)//parts))
class Clip:
    def __init__(s,p): s.p=p; s.pr=None; s.n=-1; s.c={}
    def get(s,i):
        if i in s.c: return s.c[i]
        if s.pr is None or i<=s.n:
            if s.pr: s.pr.kill()
            s.pr=subprocess.Popen(['ffmpeg','-v','error','-ss',f'{max(0,i-.5)/24:.5f}','-i',s.p,'-fps_mode','passthrough','-vf','scale=in_color_matrix=bt709:in_range=tv:out_range=pc','-f','rawvideo','-pix_fmt','bgr24','-'],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL); s.n=i-1
        while s.n<i: b=s.pr.stdout.read(W*H*3); s.n+=1
        f=np.frombuffer(b,np.uint8).reshape(H,W,3); s.c[i]=f
        for k in sorted(s.c)[:-3]: del s.c[k]
        return f
C1,C2=Clip('s1-4k.mp4'),Clip('s2-4k.mp4')
last=None
def src(g): return C1.get(g) if g<=168 else C2.get(g-168)
sm=lambda f: cv2.cvtColor(cv2.resize(f,(fw,fh),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2GRAY)
gx,gy=np.meshgrid(np.arange(fw,dtype=np.float32),np.arange(fh,dtype=np.float32))
cx,cy=gx-fw/2,gy-fh/2
def raw(a,b): return cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM).calc(a,b,None)
def camera(fl): # the one zoom and shift that explains most of the movement
    m=(slice(20,-20,6),slice(20,-20,6)); x=cx[m].ravel(); y=cy[m].ravel(); u=fl[m][...,0].ravel(); v=fl[m][...,1].ravel(); w=np.ones_like(x)
    for _ in range(12):
        A=np.array([[(w*(x*x+y*y)).sum(),(w*x).sum(),(w*y).sum()],[(w*x).sum(),w.sum(),0],[(w*y).sum(),0,w.sum()]]); s=np.linalg.solve(A,[(w*(x*u+y*v)).sum(),(w*u).sum(),(w*v).sum()])
        r=np.hypot(u-s[0]*x-s[1],v-s[0]*y-s[2]); w=1/(1+(r/.4)**2)
    return np.stack([s[0]*cx+s[1],s[0]*cy+s[2]],-1).astype(np.float32)
def dis(a,b):
    if plain: return raw(a,b) # railings are out of the picture and the door sweeps past close by: match it directly
    # Take the camera move out first, so what is left is tiny and one railing post cannot be mistaken for the next.
    mv=camera(raw(a,b))
    for _ in range(2):
        b1=cv2.remap(b,gx+mv[...,0],gy+mv[...,1],cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); r=raw(a,b1); mv=mv+camera(r)
    b1=cv2.remap(b,gx+mv[...,0],gy+mv[...,1],cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); r,q=raw(a,b1),raw(b1,a)
    e=np.hypot(*np.moveaxis(r+cv2.remap(q,gx+r[...,0],gy+r[...,1],cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE),2,0))
    c=(1/(1+(e/.4)**4)).astype(np.float32); soft=cv2.GaussianBlur(r*c[...,None],(0,0),6)/(cv2.GaussianBlur(c,(0,0),6)[...,None]+.02) # doubtful spots follow their surroundings
    return mv+r*c[...,None]+soft*(1-c[...,None])
def back(fl,t): # where did the pixel now at x come from, if it has moved t of the way along fl
    u=-t*fl
    for _ in range(4): u=-t*cv2.remap(fl,gx+u[...,0],gy+u[...,1],cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    return u
BX,BY=np.meshgrid(np.arange(W,dtype=np.float32),np.arange(H,dtype=np.float32))
def warp(f,u,interp=cv2.INTER_CUBIC):
    U=cv2.resize(u,(W,H),interpolation=cv2.INTER_LINEAR); return cv2.remap(f,BX+U[...,0]*(W/fw),BY+U[...,1]*(H/fh),interp,borderMode=cv2.BORDER_REPLICATE)
def between(a,b,ga,gb,t):
    if t<.02: return a
    if t>.98: return b
    ab,ba=dis(ga,gb),dis(gb,ga); ua,ub=back(ab,t),back(ba,1-t)
    wa=cv2.remap(ga,gx+ua[...,0],gy+ua[...,1],cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).astype(np.float32); wb=cv2.remap(gb,gx+ub[...,0],gy+ub[...,1],cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
    # Trust each side by how well forward and backward paths agree (door edges hide things), and by nearness in time.
    ca=np.hypot(*np.moveaxis(ab+cv2.remap(ba,gx+ab[...,0],gy+ab[...,1],cv2.INTER_LINEAR),2,0)); cb=np.hypot(*np.moveaxis(ba+cv2.remap(ab,gx+ba[...,0],gy+ba[...,1],cv2.INTER_LINEAR),2,0))
    ca=cv2.remap(ca,gx+ua[...,0],gy+ua[...,1],cv2.INTER_LINEAR); cb=cv2.remap(cb,gx+ub[...,0],gy+ub[...,1],cv2.INTER_LINEAR)
    pa=(1-t)**2*np.exp(-ca/1.5)+1e-4; pb=t**2*np.exp(-cb/1.5)+1e-4
    inside=lambda u: ((gx+u[...,0]>=2)&(gx+u[...,0]<=fw-3)&(gy+u[...,1]>=2)&(gy+u[...,1]<=fh-3)) # beyond the picture there is nothing to copy
    pa=np.where(inside(ua),pa,pa*1e-4); pb=np.where(inside(ub),pb,pb*1e-4)
    w=cv2.resize(cv2.GaussianBlur(pb/(pa+pb),(0,0),1.5),(W,H))[...,None].astype(np.float32)
    A,B=warp(a,ua),warp(b,ub); return np.clip(A+(B.astype(np.float32)-A)*w+.5,0,255).astype(np.uint8)
# While the door and the frame leave the picture, they are one layer and the city is another. Measured edges at 1920 wide:
EL=dict(zip(range(272,292),[409,395,381,364,349,332,315,296,277,258,237,216,193,171,146,117,53,23,-8,-40]))
ER=dict(zip(range(272,292),[1584,1598,1612,1624,1638,1654,1670,1688,1704,1724,1744,1766,1788,1812,1838,1866,1928,1958,1990,2020]))
def layers(a,b,ga,gb,i,t):
    if t<.02: return a
    if t>.98: return b
    U=W/1920; mv=camera(raw(ga,gb)); A,B=warp(a,-t*mv).astype(np.float32),warp(b,(1-t)*mv).astype(np.float32)
    x=BX/U; ramp=lambda v,e,w: np.clip((v-e)/w+.5,0,1)
    seen=ramp(x,EL[i]+60,30)*ramp(-x,-(ER[i]-45),30) # city already visible in the earlier picture
    out=B+(A-B)*((1-t)*seen)[...,None]
    for E,sg in((EL,1),(ER,-1)):
        e=E[i]+(E[i+1]-E[i])*t; k=(960-E[i])/(960-e)
        F=cv2.remap(a,(960+(x-960)*k)*U,(596+(BY/U-596)*k)*U,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
        out+=(F-out)*ramp(-sg*x,-sg*e-(20 if sg==1 else 12),10)[...,None]
    return np.clip(out+.5,0,255).astype(np.uint8)
end=None
for d in('d','m','k'): os.makedirs(f'{out}/{d}',exist_ok=True)
memo={}
for n in todo:
    g=T[n]; plain=g>=232; i=min(335,int(g)); t=g-i; a,b=src(i),src(i+1)
    for k in(i,i+1):
        if k not in memo: memo[k]=sm(src(k))
    for k in [k for k in memo if k<i]: del memo[k]
    f=(layers(a,b,memo[i],memo[i+1],i,t) if 276<=i<=290 else between(a,b,memo[i],memo[i+1],t))
    if 62<g<134: f=repair.house(g,f) # see repair.py
    if 168<g<186: # the two shots differ slightly in texture: melt one into the other instead of switching
        if end is None: end=C1.get(168).copy()
        x=(g-168)/18; w=1-x*x*(3-2*x); u=dis(sm(f),sm(end)); f=cv2.addWeighted(f,1-w,warp(end,u),w,0)
    cv2.imwrite(f'{out}/d/{n:03d}.png',cv2.resize(f,(1920,1086),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_PNG_COMPRESSION,1])
    cw=round(H*760/1082); x0=(W-cw)//2; cv2.imwrite(f'{out}/m/{n:03d}.png',cv2.resize(f[:,x0:x0+cw],(1080,1536),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_PNG_COMPRESSION,1])
    if n%2==0: cv2.imwrite(f'{out}/k/{n:03d}.webp',f,[cv2.IMWRITE_WEBP_QUALITY,72])
