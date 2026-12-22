"""Dual-image line transfer, no scene-specific coordinates. V2 preserved only near real straight-edge supports. Absolute matched lines tie the normal component to original geometry; colour remains raw."""
from .linefit import *
def samplev(f,p):return np.column_stack([warp(f[...,c],p[:,0],p[:,1]) for c in range(2)])
def polyn(p,a):
 return p+samplev(a,p)
def lineobs(raw,src,V,V0,a,b,quality):
 d=b-a;ell=np.linalg.norm(d);tr=d/ell;nr=np.array([-tr[1],tr[0]])
 K=int(np.clip(np.ceil(ell/4),8,64));ts=np.linspace(.025,.975,K);P=a[None,:]+ts[:,None]*d;srcp=polyn(P,V)
 # V2 mapped the line nearly collinear. A linear fit makes the subsequent absolute anchors strictly collinear.
 H=np.column_stack([1-ts,ts]);ends=np.linalg.lstsq(H,srcp,rcond=None)[0];pred=H@ends;tv=ends[1]-ends[0];tv/=np.linalg.norm(tv);N=np.array([-tv[1],tv[0]])
 idealbase=(pred-srcp)@N
 def sample(A,p,t,n,offs):
  X=p[:,None,:]+offs[None,:,None]*n[None,None,:];return sum(warp(A,X[...,0]+t[0]*k,X[...,1]+t[1]*k) for k in [-1.3,0,1.3])/3
 inc=.4;nlim=13;band=17 # +/-5.2px adjustment; compare +/-6.8px profiles.
 ro=np.arange(-band,band+1)*inc;so=np.arange(-band-nlim,band+nlim+1)*inc
 r=sample(raw,P,tr,nr,ro);s=sample(src,pred,tv,N,so)
 # Normalize brightness and profile tilt. Correlate contrast shape and derivative at two complementary scales.
 def norm(X):
  X=X-X.mean(-1,keepdims=True);return X/np.sqrt(np.maximum(1e-5,np.sum(X**2,axis=-1,keepdims=True)))
 sw=np.lib.stride_tricks.sliding_window_view(s,len(ro),axis=1)
 s1=norm(sw);r1=norm(r);s2=norm(np.diff(sw,n=1,axis=-1));r2=norm(np.diff(r,axis=1))
 corr=.68*np.sum(s1*r1[:,None,:],axis=2)+.32*np.sum(s2*r2[:,None,:],axis=2)
 # Source-side samples must truly contain the same polarity edge, not simply similar surrounding background.
 gp=np.mean(r[:,band+1:band+5],axis=1)-np.mean(r[:,band-4:band],axis=1)
 gd=sw[:,:,band+1:band+5].mean(2)-sw[:,:,band-4:band].mean(2);pol=np.sign(gp[:,None])*gd
 corr-=np.clip((1.6-pol)/13,0,.48)
 rel=np.clip(abs(gp)/11,.10,1.0);conf=abs(gp)>3.
 if conf.mean()<.57:return None
 c=np.arange(-nlim,nlim+1);left,right=np.meshgrid(c,c);left,right=left.ravel(),right.ravel();iok=abs(left-right)<=max(5,min(19,int(ell/5)))
 left,right=left[iok],right[iok];interp=left[None,:]*(1-ts[:,None])+right[None,:]*ts[:,None];ix=np.rint(interp).astype(int)+nlim
 sc=corr[np.arange(K)[:,None],ix];vd=(polyn(P,V0)-pred)@N
 # Weak consensus tie breaker to the first, independently fitted correspondence field, not a force towards raw zero warp.
 pmean=np.median(np.clip(abs(interp*inc-vd[:,None]),0,5.5),axis=0)
 nonpos=np.maximum(0,.32-sc)
 score=np.average(sc-.22*nonpos,axis=0,weights=rel)-.012*np.mean(abs(interp*inc),0)-.013*pmean-.002*(abs(left-right)*inc)
 k=np.argmax(score);peak=score[k];segment=sc[:,k];ss=interp[:,k]*inc
 if peak<.57 or np.average(segment>.5,weights=rel)<.67:return None
 # Competing perpendicular translations of the entire run (not an endpoint jitter) must score worse.
 competitors=(np.median(abs(interp-interp[:,k:k+1]),axis=0)*inc)>2.0
 gap=peak-np.max(score[competitors]) if np.any(competitors) else .25
 if gap<.055:return None
 can=np.argmax(corr,axis=1)*inc-nlim*inc;consistent=(abs(can-ss)<1.65)
 if np.average(consistent,weights=rel)<.53:return None
 weight=quality*np.clip((peak-.46)/.37,.23,1)*np.clip((gap+.02)/.15,.42,1)
 # Same line matched over substantial support; constrain actual visible edge only, preserve shape all along.
 return P,N,idealbase+ss,weight,peak,gap
def adjust(raw,src,u0,u2,lines,structural=False):
 h,w=raw.shape;V0=invert(u0);V=invert(u2);cell=8.5;nx=int(np.ceil((w-1)/cell))+4;ny=int(np.ceil((h-1)/cell))+4;n=nx*ny
 raw=nd.gaussian_filter(raw,.70);src=nd.gaussian_filter(src,.65)
 pts=[];Ns=[];y=[];ws=[];p0=[];p1=[];pi=[];ff=[];LN=[];LW=[];ss=[]
 mask=Image.new('L',(w,h));draw=ImageDraw.Draw(mask)
 for x,y0,X,Y,q in lines:
  a=np.array([x,y0]);b=np.array([X,Y]);d=b-a;ell=np.linalg.norm(d);draw.line([(x,y0),(X,Y)],fill=255,width=3)
  wseg=np.sqrt(np.clip(ell/50,.5,4)*q);f=np.linspace(0,1,max(5,int(np.ceil(ell/5))))[1:-1];p=(1-f[:,None])*a+f[:,None]*b
  ends=polyn(np.stack([a,b]),V);dr=ends[1]-ends[0];nr=np.array([-dr[1],dr[0]])/np.linalg.norm(dr)
  pi.extend(p);p0.extend(np.tile(a,(len(f),1)));p1.extend(np.tile(b,(len(f),1)));ff.extend(f);LN.extend(np.tile(nr,(len(f),1)));LW.extend(np.full(len(f),wseg*np.sqrt(23)))
  z=lineobs(raw,src,V,V0,a,b,q)
  if z is None:continue
  pp,N,corre,ww,peak,gap=z
  pts.extend(pp);Ns.extend(np.tile(N,(len(pp),1)));y.extend(corre);ws.extend(np.full(len(pp),ww*np.sqrt(np.clip(ell/50,.5,3))))
  ss.append([ell,peak,gap,float(np.median(abs(corre)))])
 dim=(w,h);grid=(nx,ny)
 def d2(n):return sparse.diags([np.ones(n-2),-2*np.ones(n-2),np.ones(n-2)],[0,1,2],shape=(n-2,n))
 def d1(n):return sparse.diags([-np.ones(n-1),np.ones(n-1)],[0,1],shape=(n-1,n))
 I=sparse.eye;E=sparse.vstack([sparse.kron(I(ny),d1(nx)),sparse.kron(d1(ny),I(nx))]);L=sparse.vstack([sparse.kron(I(ny),d2(nx)),sparse.kron(d2(ny),I(nx)),sparse.kron(d1(ny),d1(nx))])
 G=.13*I(n)+.20*(E.T@E)+1.05*(L.T@L);G=sparse.block_diag([G,G])
 if len(pi):
  f=np.array(ff);lin=gridA(pi,dim,grid)-gridA(p0,dim,grid).multiply((1-f)[:,None])-gridA(p1,dim,grid).multiply(f[:,None]);N=np.array(LN);lw=np.array(LW)
  CL=sparse.hstack([lin.multiply((lw*N[:,0])[:,None]),lin.multiply((lw*N[:,1])[:,None])]).tocsr();G=G+CL.T@CL
 ly,lx=np.indices((h,w),dtype=F32)
 if len(y):
  N=np.array(Ns);AA=gridA(pts,dim,grid);A=sparse.hstack([AA.multiply(N[:,j:j+1]) for j in (0,1)]).tocsr()
  Yvec=np.asarray(y);weights=2.85*np.array(ws);wgt=weights
  for j in range(3):
   M=A.T@sparse.diags(wgt)@A+G;rhs=A.T@(wgt*Yvec);coef=spsolve(M.tocsc(),rhs)
   wgt=weights*np.clip(.68/np.maximum(.01,abs(A@coef-Yvec)),.11,1.)
  corr=np.stack([nd.map_coordinates(z.reshape(ny,nx),[1+ly*(ny-3)/(h-1),1+lx*(nx-3)/(w-1)],order=3,prefilter=False,mode='nearest') for z in np.split(coef,2)],2)
  corr/=np.maximum(1,np.linalg.norm(corr,axis=2)/5.)[...,None];V=F32(V+corr)
 else:corr=V*0
 # Local shape correction is needed only around physically observed long straight edges in the raw.
 if len(pi):
  dist=nd.distance_transform_edt(np.asarray(mask)==0);blend=1-smooth((dist-5)/17)
 else:blend=np.zeros((h,w))
 floor=0.
 if structural:
  # Distinct verified matches spread around the tile make spaces between rods part of a geometric scene too.
  # Confidence is continuous; natural surfaces with few local straight edges still retain V1 away from those edges.
  occupancy=float(np.mean(blend>.6));area=h*w
  score=float(smooth((occupancy-.32)/.35)*smooth((len(ss)/(area/1000)-.32)/.72))
  floor=score;blend=floor+(1-floor)*blend
 Vn=F32(V0+(V-V0)*blend[...,None]);U=invert(Vn)
 return U,{'detected_lines':len(lines),'match_lines':len(ss),'absolute_observations':len(y),'median_abs_adjustment_source_px':float(np.median(np.asarray(ss)[:,3])) if ss else 0,'shape_protected_fraction':float(np.mean(blend>.6)),'structural_floor':floor}
