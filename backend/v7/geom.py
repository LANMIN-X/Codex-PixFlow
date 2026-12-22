"""Local reconstruction experiment. Source guides inverse-map registration, never contributes RGB samples."""
from pathlib import Path
import numpy as np, json, io, zipfile, hashlib, sys, time, argparse, os
from scipy import ndimage as nd, signal, sparse
from scipy.sparse.linalg import spsolve
from scipy.spatial import cKDTree
from PIL import Image,ImageFilter,ImageDraw,ImageFont
from concurrent.futures import ProcessPoolExecutor
F=Path(__file__).resolve().parent; ROOT=F.parent
F32=np.float32
def enc(x): return np.uint8(np.clip(np.rint(x),0,255))
def g(x):return F32(x[...,0])*.2126+F32(x[...,1])*.7152+F32(x[...,2])*.0722
def sh(b):return hashlib.sha256(b).hexdigest()
def sho(x):return np.asarray(x).round(3).tolist()
def warp(a,X,Y,order=1): return nd.map_coordinates(a,[Y,X],order=order,mode='nearest',prefilter=order>1)
def anread(b):
 with Image.open(io.BytesIO(b)) as im:return im.convert('RGB')
def feature(A):
 a=nd.gaussian_filter(A,.82);mu=nd.gaussian_filter(a,9);v=np.sqrt(np.maximum(nd.gaussian_filter((a-mu)**2,8),0)+30)
 h=np.clip((a-mu)/v,-4,4);return F32(h)
class Ncc:
 def __init__(self,a):
  self.a=a;self.p=np.pad(a,((1,0),(1,0)),mode='constant').cumsum(0,dtype=float).cumsum(1);self.p2=np.pad(a*a,((1,0),(1,0)),mode='constant').cumsum(0,dtype=float).cumsum(1)
 def find(self,tpl,cx,cy,rad):
  p=tpl;h,w=p.shape;ry,rx=h//2,w//2;H,W=self.a.shape
  l,t=max(rx,int(round(cx))-rad),max(ry,int(round(cy))-rad)
  r,b=min(W-rx-1,int(round(cx))+rad),min(H-ry-1,int(round(cy))+rad)
  if r<=l or b<=t:return None
  q=F32(p-p.mean()); qn=np.sum(q*q)
  if qn/(w*h)<.026:return None
  u,v=l-rx,t-ry;s=self.a[v:b+ry+1,u:r+rx+1]
  def rect(I):
   return I[v+h:b+ry+2,u+w:r+rx+2]-I[v:b-ry+1,u+w:r+rx+2]-I[v+h:b+ry+2,u:r-rx+1]+I[v:b-ry+1,u:r-rx+1]
  sd=rect(self.p2)-rect(self.p)**2/(w*h)
  score=signal.correlate(s,q,mode='valid',method='fft')/np.sqrt(np.maximum(1e-6,qn*sd))
  iy,ix=np.unravel_index(np.argmax(score),score.shape);best=score[iy,ix]
  def sub(v,a,b,c):return float(np.clip(.5*(a-c)/min(-.00001,a-2*b+c),-.5,.5))
  sx=sub(0,score[iy,ix-1],best,score[iy,ix+1]) if 0<ix<score.shape[1]-1 else 0
  sy=sub(0,score[iy-1,ix],best,score[iy+1,ix]) if 0<iy<score.shape[0]-1 else 0
  YY,XX=np.ogrid[:score.shape[0],:score.shape[1]];far=(XX-ix)**2+(YY-iy)**2>=max(9,(min(rx,ry)*.35)**2);gap=best-np.max(score[far]) if np.any(far) else 0
  return np.array([l+ix+sx,t+iy+sy]),best,gap
def matches(a,b,step,k,search,prior=None,qual=.58,ambiguity=.055,phase=0):
  h,w=a.shape;am,bm=Ncc(a),Ncc(b);points=[];offset=step//2 if phase else 0
  for y in range(k+3+offset,h-k-2,step):
   for x in range(k+3+offset,w-k-2,step):
    t=a[y-k:y+k+1,x-k:x+k+1];pred=np.array([x,y])+(prior[y,x] if prior is not None else 0)
    f=bm.find(t,*pred,search)
    if f is None:continue
    p,score,gap=f
    if score<qual or gap<ambiguity:continue
    rx,ry=np.rint(p).astype(int);T=b[ry-k:ry+k+1,rx-k:rx+k+1]
    rev=am.find(T,x,y,max(7,min(search,18)))
    if rev is None:continue
    back,s2,g2=rev
    if np.linalg.norm(back-[x,y])>2.15 or s2<qual-.035 or g2<ambiguity*.55:continue
    conf=np.clip((min(score,s2)-qual+.18)/.42,.12,1)*np.clip((gap+.045)/.18,.3,1)
    points.append([x,y,*(p-[x,y]),conf,score,gap])
  return np.array(points,dtype=float).reshape(-1,7)
def affine_fit(P,h,w):
 rng=np.random.default_rng(9124);H=np.column_stack([(P[:,0]-w/2)/w,(P[:,1]-h/2)/h,np.ones(len(P))]);Y=P[:,2:4];wt=P[:,4];best=0;aff=np.zeros((3,2))
 if len(P)>=5:
  for _ in range(330):
   a=rng.choice(len(P),3,replace=False)
   if abs(np.linalg.det(H[a]))<.033:continue
   s=np.linalg.solve(H[a],Y[a]);jac=s[:2].T/[w,h]
   if np.linalg.norm(jac,2)>.42 or np.max(abs(s[2]))>78:continue
   dist=np.linalg.norm(H@s-Y,axis=1)
   score=np.sum((wt+.07)*np.maximum(0,1-(dist/8.0)**2))
   if score>best:best=score;aff=s
  for _ in range(5):
   d=np.linalg.norm(H@aff-Y,axis=1);ww=(wt*np.minimum(1,3/np.maximum(.1,d))**2*(d<17))**.5
   if (ww>0).sum()<5:break
   aff=np.linalg.lstsq(H*ww[:,None],Y*ww[:,None],rcond=None)[0]
 yy,xx=np.mgrid[:h,:w];return F32(((xx-w/2)/w)[...,None]*aff[0]+((yy-h/2)/h)[...,None]*aff[1]+aff[2]),aff
def fitmesh(P,base,cell=28,prior=.06,smooth=.65,lap=.24):
 """Sparse bilinear control lattice. Huber IRLS; first/bending differences on residual keep affine exact."""
 h,w=base.shape[:2];nx=int(np.ceil((w-1)/cell))+1;ny=int(np.ceil((h-1)/cell))+1;n=nx*ny
 def uvs(x,y):
  gx=np.asarray(x)*(nx-1)/(w-1);gy=np.asarray(y)*(ny-1)/(h-1);ix=np.clip(np.floor(gx).astype(int),0,nx-2);iy=np.clip(np.floor(gy).astype(int),0,ny-2)
  fx=gx-ix;fy=gy-iy
  return [iy*nx+ix,iy*nx+ix+1,(iy+1)*nx+ix,(iy+1)*nx+ix+1],[(1-fx)*(1-fy),fx*(1-fy),(1-fx)*fy,fx*fy]
 if len(P)<4:return base
 X,Y,DX,DY,C,_,_=P.T;obs=P[:,2:4]-base[Y.astype(int),X.astype(int)]; inds,weights=uvs(X,Y)
 A=sparse.coo_matrix((np.concatenate(weights),(np.tile(np.arange(len(P)),4),np.concatenate(inds))),shape=(len(P),n)).tocsr()
 ix,iy=sparse.eye(nx),sparse.eye(ny)
 def dif(n,k): return sparse.diags([-np.ones(n-1),np.ones(n-1)],[0,1],shape=(n-1,n)) if k==1 else sparse.diags([np.ones(n-2),-2*np.ones(n-2),np.ones(n-2)],[0,1,2],shape=(n-2,n))
 E=sparse.vstack([sparse.kron(iy,dif(nx,1)),sparse.kron(dif(ny,1),ix)]);L=sparse.vstack([sparse.kron(iy,dif(nx,2)),sparse.kron(dif(ny,2),ix)])
 reg=prior*sparse.eye(n)+lap*(E.T@E)+smooth*(L.T@L)
 scale=np.minimum(1,7/np.maximum(np.linalg.norm(obs,axis=1),.001))**.6
 for it in range(5):
  wt=np.clip(C,0,1.6)*scale+.00001;M=A.T@sparse.diags(wt)@A+reg
  sol=spsolve(M.tocsc(),A.T@(wt[:,None]*obs))
  res=np.linalg.norm(A@sol-obs,axis=1);scale=np.minimum(1,2.6/np.maximum(res,.1))**1.6
 yy,xx=np.indices((h,w));ixl,wsl=uvs(xx,yy);cor=sum(ws[...,None]*sol[i] for i,ws in zip(ixl,wsl))
 return base+F32(nd.gaussian_filter(cor,(3.5,3.5,0)))
def cross_loc(a,b):
 norm=lambda x:nd.gaussian_filter(x,5)
 da=a-norm(a);db=b-norm(b);return np.clip(norm(da*db)/np.sqrt(np.maximum(1e-5,norm(da*da)*norm(db*db))),-1,1)
def refine(f,t,base):
  """Anchored coarse-to-fine Lucas-Kanade residual. Robust weights suppress invented features, no path accumulates more than 8 source px."""
  h,w=f.shape;yy,xx=np.indices((h,w),dtype=F32);u=base.copy()
  for sig,reg,niter,maxstep in [(2.1,7,5,1.2),(1.05,4,5,.78),(.62,2.4,3,.42)]:
   target=nd.gaussian_filter(t,sig); ref=nd.gaussian_filter(f,sig);gy,gx=np.gradient(target);ry,rx=np.gradient(ref)
   for it in range(niter):
    X=xx+u[...,0];Y=yy+u[...,1];mov=warp(target,X,Y);ix=warp(gx,X,Y);iy=warp(gy,X,Y)
    corr=cross_loc(ref,mov); c=np.clip((corr-.05)/.65,.06,1)
    dif=(ref-mov);weight=c/np.sqrt(1+(dif/.58)**2)
    # symmetric gradients only in consistent areas; otherwise moving gradient keeps sign truthful
    ix=(ix*.86+rx*.14);iy=(iy*.86+ry*.14)
    G=lambda z:nd.gaussian_filter(z,reg)
    aa=G(ix*ix*weight)+.0008;bb=G(iy*iy*weight)+.0008;ab=G(ix*iy*weight);ad=G(ix*dif*weight);bd=G(iy*dif*weight)
    det=np.maximum(aa*bb-ab*ab,1e-8);du=(bb*ad-ab*bd)/det;dv=(aa*bd-ab*ad)/det
    cap=np.maximum(1,np.hypot(du,dv)/maxstep);cur=u-base;v=cur+np.stack([du/cap,dv/cap],axis=-1)*.81
    v=nd.gaussian_filter(v,(max(.9,reg*.3),max(.9,reg*.3),0))*.98
    mag=np.maximum(1,np.linalg.norm(v,axis=-1)/8.5);u=base+v/mag[...,None]
  return u
def unpack_work(args):
 fpath,name,i=args
 src=np.load(fpath/f's-{i:02}.npy');raw=np.load(fpath/f't-{i:02}.npy')
 A,B=feature(src),feature(raw);h,w=A.shape
 # Decimated, broad capture then two progressively more local original-anchored mesh fits.
 coarse=matches(A[::2,::2],B[::2,::2],15,9,37,qual=.53,ambiguity=.052)
 p=coarse.copy();p[:,:4]*=2
 affine,co=affine_fit(p,h,w);u=fitmesh(p,affine,33,.055,.62,.20)
 mid=matches(A,B,22,13,19,u,.56,.048);P=np.vstack([p*(np.array([1,1,1,1,.52,1,1])),mid])
 u=fitmesh(P,affine,27,.043,.47,.13)
 fine=matches(A,B,15,9,10,u,.56,.052,1);P=np.vstack([P,fine]);m=fitmesh(P,affine,21,.04,.48,.15)
 u=refine(A,B,m)
 YY,XX=np.indices((h,w),dtype=F32)
 d0=warp(B,XX,YY);affb=warp(B,XX+affine[...,0],YY+affine[...,1]);mb=warp(B,XX+m[...,0],YY+m[...,1]);ub=warp(B,XX+u[...,0],YY+u[...,1])
 score=lambda x:float(np.median(cross_loc(A,x)[12:-12,12:-12]))
 # Keep explicit no worse fallback for fields that do not improve median spatial correlation.
 vals=[score(z) for z in [d0,affb,mb,ub]];best=int(np.argmax(vals));sel=[np.zeros_like(u),affine,m,u][best]
 # Gradient regularization: floor Jacobian >.28 & singular values in [~.30,1.9]
 dy,dx=np.gradient(sel,axis=(0,1));defmeas=lambda U: np.gradient(U[...,0],axis=1)
 det=(1+dx[...,0])*(1+dy[...,1])-dx[...,1]*dy[...,0]
 if np.quantile(det,.002)<.25:
  for sigma in [1.6,3.0,5,8,12]:
   alt=nd.gaussian_filter(sel,(sigma,sigma,0));dy,dx=np.gradient(alt,axis=(0,1));dt=(1+dx[...,0])*(1+dy[...,1])-dx[...,1]*dy[...,0]
   if np.quantile(dt,.002)>.29:sel=alt;det=dt;break
 T=warp(B,XX+sel[...,0],YY+sel[...,1]);confidence=nd.gaussian_filter((cross_loc(A,T)+1)*.5,2)
 np.savez_compressed(fpath/f'{i:02}-fields.npz',mesh=m.astype('float16'),field=sel.astype('float16'),confidence=confidence.astype('float16'))
 dist=np.linalg.norm(sel,axis=-1);r=dict(id=i,counts=[len(p),len(mid),len(fine)],affine=sho(co),lcc=sho(vals),model=best,displacement_quantiles=sho(np.quantile(dist,[0,.5,.95,1])),jacobian_quantiles=sho(np.quantile(det,[0,.002,.5,1])))
 (fpath/f'{i:02}.json').write_text(json.dumps(r));return r
