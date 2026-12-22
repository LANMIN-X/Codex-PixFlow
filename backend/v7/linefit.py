"""Generalized forward mesh in the generated tile frame. Verified near-straight *raw* edges are constrained to remain collinear, whether or not reference textures repeat."""
from .render import *
from .geom import *
from .lines import getlines
def invert(u):
 h,w=u.shape[:2];Y,X=np.indices((h,w),dtype=F32);xx=X.copy();yy=Y.copy()
 for k in range(18):
  dx=warp(u[...,0],xx,yy);dy=warp(u[...,1],xx,yy)
  e=xx+dx-X;f=yy+dy-Y;xx-=e*.64;yy-=f*.64
 return F32(np.stack([xx-X,yy-Y],axis=2))
def gridA(xy,sz,nxy):
 x,y=np.asarray(xy).T;w,h=sz;nx,ny=nxy
 def cg(v,m,k):
  z=1+v*(k-3)/(m-1);b=np.floor(z).astype(int);t=z-b
  return [np.clip(b+i,0,k-1) for i in [-1,0,1,2]],[(1-t)**3/6,(3*t**3-6*t*t+4)/6,(-3*t**3+3*t*t+3*t+1)/6,t**3/6]
 ix,wx=cg(x,w,nx);iy,wy=cg(y,h,ny);val=[];ind=[]
 for j in range(4):
  for i in range(4):val.append(wy[j]*wx[i]);ind.append(iy[j]*nx+ix[i])
 return sparse.coo_matrix((np.concatenate(val),(np.tile(np.arange(len(x)),16),np.concatenate(ind))),shape=(len(x),nx*ny)).tocsr()
def segments(raw,x2,fields):
 """Subpixel sample the same-polarity edge on a Canny/Hough proposal, reject curves and gaps. Hough on both scales retains narrow native rails."""
 def det(im,scale):
  im=nd.gaussian_filter(im,.55*scale);a=getlines(im,84,minlen=25*scale,gap=2.9*scale,threshold=int(16*scale))/scale
  b=getlines(im,145,minlen=46*scale,gap=4*scale,threshold=int(22*scale))/scale
  return np.vstack([a,b])
 cand=np.vstack([det(raw,1),det(x2,2)])
 A=nd.gaussian_filter(raw,.69);gy,gx=np.gradient(A);col=np.column_stack
 ss=[];bins=set()
 for x,y,X,Y in sorted(cand,key=lambda v:-(v[0]-v[2])**2-(v[1]-v[3])**2):
  d=np.array([X-x,Y-y]);ell=np.linalg.norm(d)
  if ell<24:continue
  t=d/ell;n=np.array([-t[1],t[0]]);center=np.array([(x+X)*.5,(y+Y)*.5])
  # Cull redundant nearly identical trajectories but allow adjacent physical edges.
  ang=(np.rad2deg(np.arctan2(t[1],t[0]))+180)%180;ang=ang if ang<179 else 0
  bn=(round(center[0]/9),round(center[1]/9),round(ang/4),round(ell/18),round((center@n)/2.5))
  if bn in bins:continue
  bins.add(bn);st=np.arange(3,ell-2,3.5);p=np.array([x,y])+st[:,None]*t
  if len(p)<5:continue
  offs=np.arange(-2.25,2.26,.375);sp=p[:,None,:]+n[None,None,:]*offs[None,:,None]
  v=warp(gx,sp[...,0],sp[...,1])*n[0]+warp(gy,sp[...,0],sp[...,1])*n[1]
  sign=1 if np.median(v[:,len(offs)//2])>=0 else -1;v=v*sign
  idx=v.argmax(1);best=v[np.arange(len(p)),idx];obs=offs[idx];good=(best>5.7)&(np.abs(obs)<2.01)
  if good.sum()<5 or good.mean()<.56:continue
  # Robust straight edge fit (subpixel normal correction across the proposed segment).
  T=np.stack([np.ones(len(st)),(st-ell*.5)/ell],1);wgt=good*1.
  model=np.zeros(2)
  for j in range(3):
   model=np.linalg.lstsq(T*wgt[:,None],obs*wgt,rcond=None)[0];wgt=good*np.minimum(1,.44/np.maximum(.01,abs(T@model-obs)))
  good &= (abs(T@model-obs)<1.05)
  if good.sum()<5 or good.mean()<.51:continue
  ps=[p[0]+(T@model)[0]*n,p[-1]+(T@model)[-1]*n]
  if len(ss)>1550:break
  q=good.mean()*np.minimum(1,np.median(best[good])/18)*np.minimum(1,ell/50)**.35
  ss.append((*ps,q))
 return ss
def inversefit(U,co,raw,x2,cell=11.,linegain=23.,bend=2.5,prior=.14):
 # y=raw, p=scene-local, u maps p->y. Straightness constraints are linear on v(y)=p-y.
 v=invert(U);h,w=raw.shape;ny=int(np.ceil((h-1)/cell))+4;nx=int(np.ceil((w-1)/cell))+4;n=nx*ny
 ly,lx=np.indices((h,w),dtype=F32);yy,xx=np.mgrid[2:h:5,2:w:5];p=np.column_stack([xx.ravel(),yy.ravel()]);obs=v[yy,xx].reshape(-1,2);sx=xx+v[yy,xx,0];sy=yy+v[yy,xx,1];conf=warp(co,sx,sy)
 dvalid=np.minimum.reduce([sx,sy,w-1-sx,h-1-sy]);wt=(.28+.72*np.clip((conf-.52)/.40,0,1))**2*np.maximum(.10,smooth(dvalid/9))
 # Robust global affine projection; low-evidence regions default to smooth, straight-preserving pose.
 pairs=np.column_stack([p,obs,wt.ravel(),wt.ravel(),wt.ravel()]);glob,C=affine_fit(pairs,h,w)
 # Optimize residual to affine (affine is exactly collinear everywhere).
 targ=obs-glob[yy,xx].reshape(-1,2);Am=gridA(p,(w,h),(nx,ny));W=wt.ravel()
 def I(n):return sparse.eye(n,format='csr')
 def d2(n):return sparse.diags([np.ones(n-2),-2*np.ones(n-2),np.ones(n-2)],[0,1,2],shape=(n-2,n))
 def d1(n):return sparse.diags([-np.ones(n-1),np.ones(n-1)],[0,1],shape=(n-1,n))
 E=sparse.vstack([sparse.kron(I(ny),d1(nx)),sparse.kron(d1(ny),I(nx))]);L=sparse.vstack([sparse.kron(I(ny),d2(nx)),sparse.kron(d2(ny),I(nx)),sparse.kron(d1(ny),d1(nx))]);reg=prior*I(n)+.14*E.T@E+bend*L.T@L
 segs=segments(raw,x2,U);sm=[];p0=[];p1=[];frac=[];nr=[];mult=[];summ=[]
 for a,b,q in segs:
  t=b-a;ell=np.linalg.norm(t);k=int(np.ceil(ell/5));f=np.linspace(0,1,k+1)[1:-1];P=a[None,:]+f[:,None]*(b-a)
  # Current straight chord direction transformed by global affine, independent of ambiguous periodic pixels.
  src0=a+np.array([warp(glob[...,j],a[0:1],a[1:2])[0] for j in (0,1)]);src1=b+np.array([warp(glob[...,j],b[0:1],b[1:2])[0] for j in (0,1)]);ta=(src1-src0)/np.linalg.norm(src1-src0);normal=np.array([-ta[1],ta[0]])
  sm.extend(P);p0.extend(np.tile(a,(len(f),1)));p1.extend(np.tile(b,(len(f),1)));frac.extend(f);nr.extend(np.tile(normal,(len(f),1)));mult.extend([np.sqrt(q*linegain*np.clip((ell/45)**1.2,.4,4))]*len(f));summ.append([*a,*b,q])
 if len(sm):
  f=np.array(frac)
  lin=gridA(sm,(w,h),(nx,ny))-gridA(p0,(w,h),(nx,ny)).multiply((1-f)[:,None])-gridA(p1,(w,h),(nx,ny)).multiply(f[:,None]);N=np.asarray(nr);M=np.array(mult)
  CL=sparse.hstack([lin.multiply((M*N[:,0])[:,None]),lin.multiply((M*N[:,1])[:,None])]).tocsr()
  CT=sparse.hstack([lin.multiply((-M*N[:,1]*.15)[:,None]),lin.multiply((M*N[:,0]*.15)[:,None])]).tocsr()
  regular=sparse.block_diag([reg,reg])+CL.T@CL+CT.T@CT
 else:regular=sparse.block_diag([reg,reg])
 z=np.ones(len(p))
 for _ in range(3):
  weight=z*W+.0001;B=Am.T@sparse.diags(weight)@Am;H=sparse.block_diag([B,B])+regular;rhs=Am.T@(weight[:,None]*targ)
  sol=spsolve(H.tocsc(),rhs.T.flatten()).reshape(2,n).T
  err=np.linalg.norm(Am@sol-targ,axis=1);z=np.clip(2.6/np.maximum(.1,err),.11,1)
 rad=[]
 for j in range(2):rad.append(nd.map_coordinates(sol[:,j].reshape(ny,nx),[1+ly*(ny-3)/(h-1),1+lx*(nx-3)/(w-1)],order=3,prefilter=False,mode='nearest'))
 V=np.stack(rad,2)+glob;field=invert(F32(V))
 return field,F32(glob),{'segments':len(segs),'constraints':len(sm),'normal_motion_from_v1':sho(np.quantile(np.linalg.norm(field-U,axis=2),[.5,.95,.99,1]))},summ
def job(args):
 path,i=args;rf=np.load(path/f'{i:02}-fields.npz');u=rf['field'].astype(F32);cu=np.load(path/f't-{i:02}.npy');xx=np.load(path/f'x2-{i:02}.npy');co=rf['confidence'].astype(F32)
 v,_,info,summ=inversefit(u,co,cu,xx)
 # Structural V7 consumes only these two fields. Do not recompute a discarded
 # diagnostic confidence, duplicate this mesh, or invert a discarded affine.
 np.savez_compressed(path/f'{i:02}-lines.npz',line=v.astype('float16'),segs=F32(summ))
 (path/f'{i:02}-line.json').write_text(json.dumps(info))
