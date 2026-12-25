# Decides which moment of the source film each output frame shows, so the picture moves at an even, gently changing speed.
import sys,json,numpy as np,cv2
from concurrent.futures import ThreadPoolExecutor
def load(p):
    c=cv2.VideoCapture(p); F=[]
    while True:
        ok,f=c.read()
        if not ok: return F
        F.append(cv2.cvtColor(cv2.resize(f,(960,543),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2GRAY))
A,B=load('s1-4k.mp4'),load('s2-4k.mp4'); 
for i in range(63,134): A[i]=cv2.cvtColor(cv2.resize(cv2.imread(f'fixed/{i:03d}.png'),(960,543),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2GRAY)
F=A+B[1:]
def m(i):
    fl=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM).calc(F[i],F[i+1],None); g=np.hypot(fl[...,0],fl[...,1]); return float(np.minimum(g,60).mean()),float(np.percentile(g,98))
with ThreadPoolExecutor(8) as e: r=np.array(list(e.map(m,range(len(F)-1))))
mv=r[:,0]; N=int(sys.argv[1])
C=np.concatenate([[0],np.cumsum((mv+.12*mv.mean())**1.0)])           # travel so far
# target speed over scroll: compress differences, then smooth heavily
P=np.linspace(0,1,2001); t=np.interp(P*C[-1],C,np.arange(len(C)))       # constant travel speed
loc=np.convolve(np.pad(mv,12,mode='edge'),np.hanning(25)/np.hanning(25).sum(),'valid')
slow=np.interp(t,np.arange(len(loc)),loc); w=1/np.clip(slow/np.median(slow),.45,3)**.35   # stay a little longer in calm parts
w*=1+.75*np.clip((t-262)/30,0,1)
k=np.hanning(301);k/=k.sum(); w=np.convolve(np.pad(w,150,mode='edge'),k,'valid')
q=np.concatenate([[0],np.cumsum((w[1:]+w[:-1])/2)]);q/=q[-1]
T=np.interp(np.linspace(0,1,N),q,t)
v=np.diff(np.interp(T,np.arange(len(C)),np.concatenate([[0],np.cumsum(mv)])))*2
e=np.diff(np.interp(T,np.arange(len(C)),np.concatenate([[0],np.cumsum(r[:,1])])))*2
json.dump([round(float(x),4) for x in T],open('plan.json','w'))
print('mean px per frame at 1920, by 5%:',' '.join(f'{x.mean():.2f}' for x in np.array_split(v,20)))
print('fastest areas px per frame     :',' '.join(f'{x.mean():.1f}' for x in np.array_split(e,20)))
print('largest change between neighbours',np.abs(np.diff(v)/v[1:]).max().round(3)); print('doorway at',round(float(np.interp(168,T,np.linspace(0,1,N))),3),'house gone at',round(float(np.interp(286,T,np.linspace(0,1,N))),3))
