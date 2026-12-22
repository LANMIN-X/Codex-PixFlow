"""V8 research: tamper-resistant source/donor measurements for long, approximately axial, double-boundary bands. All distances are source pixels. Never supplies RGB."""
from .material import *
from scipy import signal
from collections import defaultdict
STEP=7

def proj(img):
 a=g(img);p=nd.gaussian_filter(a,(5.3,1.45));dx=nd.sobel(p,axis=1)/8;gx=nd.gaussian_filter(a,(1.5,1.45),order=(0,1));gabs=nd.gaussian_filter(abs(gx),(4.5,.0));gy=nd.gaussian_filter(a,(1.4,1.8),order=(1,0));gy=nd.gaussian_filter(abs(gy),(5.5,1.6));hi=a-nd.gaussian_filter(a,(1.15,1.15));hf=np.sqrt(nd.gaussian_filter(hi*hi,(5.,2.)));return [p,dx,gabs,gy,hf]

class _SampledRows:
 def __init__(self,values,height,start):
  self.values,self.start,self.shape=values,start,(height,values.shape[1])
 def __getitem__(self,y):
  if not self.start<=y<self.shape[0] or (y-self.start)%STEP:raise IndexError('not a measured scanline')
  return self.values[(y-self.start)//STEP]

def measured_proj(img,origin):
 # calc() samples only global lines 4 + 7*k. The longest separable filter chain
 # (1.4+5.5)*4 plus Sobel fits in 32 source rows. Use a 40-row halo and keep
 # the real image boundary for scipy's reflect rule. No downsampling of a profile.
 h,w=img.shape[:2];first=(4-origin)%STEP;rows=np.arange(first,h,STEP)
 values=[np.empty((len(rows),w),F32) for _ in range(5)]
 for p in range(0,len(rows),24):
  y=rows[p:p+24];a=max(0,int(y[0])-40);b=min(h,int(y[-1])+41)
  for dst,band in zip(values,proj(img[a:b]),strict=True):dst[p:p+len(y)]=band[y-a]
 return [_SampledRows(v,h,first) for v in values]

def features(pp,y,x0=0):
 p,q,absx,absy,hf=(v[y] for v in pp);idx=signal.find_peaks(abs(q),distance=3,prominence=1.05)[0];idx=idx[(abs(q[idx])>1.68)&(abs(q[idx])/(absx[idx]+.15)>.62)&(abs(q[idx])/(absy[idx]+.35)>.77)];fs=[]
 for k in range(len(idx)-2):
  a,b,c=idx[k:k+3];space=np.diff([a,b,c]);sg=np.sign(q[[a,b,c]])
  if not (min(space)>=3 and max(space)<=37 and 9<=c-a<=62 and sg[0]==sg[2]==-sg[1]):continue
  # Reject unrelated edge hits that vanish on tangentially averaged projections.
  x=np.array((a,b,c),float);v=q[[a,b,c]];ref=p[a:c+1];dr=np.ptp(ref)
  if dr<9 or min(abs(v))<.105*max(abs(v)):continue
  # Subpixel mode centers, bounded to half pixel.
  for j,xi in enumerate((a,b,c)):
   A,B,C=abs(q[xi-1]),abs(q[xi]),abs(q[xi+1]);x[j]+=np.clip(.5*(A-C)/min(-1e-4,A-2*B+C),-.5,.5)
  fs.append((x+x0,int(sg[0]),v,ref.std()))
 return fs

def ribbons(pp):
 H=pp[0].shape[0];active=[];done=[];uid=0
 for y in range(4,H-3,STEP):
  f=features(pp,y);cand=[]
  for i,tr in enumerate(active):
   old=tr[-1][1];pred=old[0].copy(); gap=y-tr[-1][0];
   if len(tr)>=2:pred+=(old[0]-tr[-2][1][0])*min(1.,gap/(tr[-1][0]-tr[-2][0]))*.65
   for j,nw in enumerate(f):
    if nw[1]!=old[1] or abs(nw[0][1]-pred[1])>3.5*gap/STEP:continue
    dd=nw[0]-pred;sc=abs(dd[1])*.5+np.mean(abs(dd));
    if np.max(abs(dd))<4*gap/STEP and np.max(abs(np.diff(nw[0])-np.diff(old[0])))<3.5:cand.append((sc,i,j))
  used=set();have=set()
  for s,i,j in sorted(cand):
   if i in used or j in have:continue
   active[i].append((y,f[j]));used.add(i);have.add(j)
  new=[]
  for tr in active:
   if y-tr[-1][0]>=STEP*2:
    if len(tr)>=8:done.append(tr)
   else:new.append(tr)
  new+=[[(y,ft)] for j,ft in enumerate(f) if j not in have];active=new
 return done+[tr for tr in active if len(tr)>=8]

def ncc(a,b):
 aa=a-a.mean();bb=b-b.mean();return float((aa@bb)/max(1e-6,np.sqrt(aa@aa*(bb@bb))))

def stage(refs,cand,sp,s0,dp,d0,y,yy):
 R,sg,vg,_=refs;R=R.copy();sx=sp[0][y];tx=dp[0][yy];sd=sp[1][y];td=dp[1][yy];sf=sp[4][y];tf=dp[4][yy];V=[]
 for T,tg,vt,_ in cand:
  off=T-R
  if tg!=sg or abs(off[1])>22 or max(abs(off-off.mean()))>2.65:continue
  w0=np.diff(R);w1=np.diff(T)
  if np.min(w1/w0)<.68 or np.max(w1/w0)>1.42:continue
  # Sample the same sequence of dark/light lobes at independently found edges.
  x=np.r_[np.linspace(R[0]-1.75,R[0],4,endpoint=False),np.linspace(R[0],R[1],13,endpoint=False),np.linspace(R[1],R[2],13,endpoint=False),np.linspace(R[2],R[2]+1.75,5)];z=np.r_[np.linspace(T[0]-1.75,T[0],4,endpoint=False),np.linspace(T[0],T[1],13,endpoint=False),np.linspace(T[1],T[2],13,endpoint=False),np.linspace(T[2],T[2]+1.75,5)];xi=np.arange(len(sx))+s0;zi=np.arange(len(tx))+d0
  if z[0]<zi[0] or z[-1]>zi[-1]:continue
  rs,rt=np.interp(x,xi,sx),np.interp(z,zi,tx);gs,gt=np.interp(x,xi,sd),np.interp(z,zi,td);cc=ncc(rs,rt);gc=ncc(gs,gt);vr=np.log((abs(vt)+.55)/(abs(vg)+.55));level=np.median(vr);vr=np.mean(abs(vr-level));focus=float((np.mean(np.interp(z,zi,tf))+.8)/(np.mean(np.interp(x,xi,sf))+.8));dc=float(abs(np.mean(rt-rs)));wpen=np.mean(abs(np.diff(off)))/(1+.13*np.mean(w0));rank=.60*cc+.40*gc-.044*vr-.031*wpen-.009*min(5,abs(np.mean(off))/4)-.006*min(20,dc/3)
  if cc>.84 and gc>.66 and vr<.69 and abs(level)<1.24 and 0.30<focus<3.25 and dc<47:V.append(dict(off=off,quality=rank,cc=cc,gc=gc,focus=focus))
 V.sort(key=lambda k:-k['quality']);
 if not V:return None
 if V[0]['quality']<.77 or (len(V)>1 and V[0]['quality']-V[1]['quality']<.063 and abs(np.median(V[0]['off']-V[1]['off']))>3):return None
 return V[0]

def calc(dataset,grid):
 D,src,ts=dataset;summ=[];corr=[];logs=[];meta=[];boxes=[t['box'] for t in D[1]]
 for orient in ['v','h']:
  get=lambda x:x if orient=='v' else x.swapaxes(0,1)
  bb=boxes if orient=='v' else [(t,l,b,r) for l,t,r,b in boxes]
  pp=measured_proj(get(src),0);ff=ribbons(pp);pro=[measured_proj(get(t),b[1]) for t,b in zip(ts,bb,strict=True)];df={}; match={}; hit=0
  ds=grid[0] if orient=='v' else 1
  for j,track in enumerate(ff):
   pfirst,plast=track[0][0],track[-1][0]
   for i in range(len(boxes)):
    if orient=='v' and i//grid[0]==grid[1]-1 or orient=='h' and i%grid[0]==grid[0]-1:continue
    k=i+ds; l,u,r,b=bb[i];L,U,R,B=bb[k]; ylo,yhi=U,b
    if pfirst>yhi-23 or plast<ylo+23 or min(plast,yhi)-max(pfirst,ylo)<39:continue
    a=np.array([t[0] for t in track if ylo<=t[0]<yhi]);X=np.array([t[1][0] for t in track if ylo<=t[0]<yhi]);
    if len(a)<6 or X[:,0].min()<max(l,L)+2 or X[:,-1].max()>min(r,R)-3:continue
    # Need a real structure persisting on both sides of the middle of the ownership overlap; this avoids choosing track endpoints as seams.
    mid=(ylo+yhi)/2
    if a[0]>mid-12 or a[-1]<mid+12:continue
    def sample(ib,tr):
     l,u,r,b=bb[ib];pr=pro[ib];res=[]
     for y,fr in tr:
      if y<u+3 or y>b-4 or fr[0][0]<l+2 or fr[0][-1]>r-3:res.append(None);continue
      ck=(ib,y)
      if ck not in df:df[ck]=features(pr,y-u,l)
      key=(ib,j,y)
      if key not in match:match[key]=stage(fr,df[ck],pp,0,pr,l,y,y-u)
      res.append(match[key]);
     return res
    ms=[sample(ii,track) for ii in [i,k]];ind=[e for e,(y,fr) in enumerate(track) if ylo+2<=y<=yhi-2];
    if len(ind)<5:continue
    dec=[]
    for mat in ms:
     yy=[q for q in ind if mat[q] is not None];shifts=np.array([np.median(mat[q]['off']) for q in yy]);
     dec.append({'n':len(yy),'delta':round(float(np.median(shifts)),2) if len(shifts) else None,'spread':round(float(np.percentile(shifts,85)-np.percentile(shifts,15)),2) if len(shifts) else None,'focus':round(float(np.median([mat[q]['focus'] for q in yy])),2) if yy else None})
    def ok(d):return d['n']>=max(4,.58*len(ind)) and d['spread']<3.7
    o=[ok(q) for q in dec];nshare=sum(ms[0][v] is not None and ms[1][v] is not None for v in ind);valid=all(o) and nshare>=max(4,.48*len(ind));recover=valid and max(abs(q['delta']) for q in dec)>3.0 and abs(dec[0]['delta']-dec[1]['delta'])>2.0
    # One or both donors disagree despite clear original low-texture structure. Do not assume difference can be healed by changing label or sharpening.
    atx=float(X[:,1].mean());aty=float(np.mean(a));x,y=(atx,aty) if orient=='v' else (aty,atx)
    rec={'orient':orient,'track':j,'donors':[i+1,k+1],'x':round(x,1),'y':round(y,1),'extent':[pfirst,plast],'source_edges':np.round(np.median(X,axis=0),2).tolist(),'n':len(ind),'donor':dec,'nshare':nshare,'type':'joint-verified-correction' if recover else ('aligned' if valid else ('incompatible' if any(o) else 'unverified'))}
    meta.append(rec)
  summ.append((orient,len(ff),len(meta),len(corr)))
 return meta,corr,summ

