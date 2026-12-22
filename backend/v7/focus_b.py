"""Optional hybrid B. End virtual source only on a co-measured occluding edge in the original and the actual donor, or label A's unresolved mask. No coordinates specific to any scene."""
from .focus_guard import *


def close_contact(E,items,rgb,tiles,ds):
 v=E['orientation']=='v';S=rgb if v else rgb.swapaxes(0,1);owner=E['bad'];good=E['good'];box=tiles[owner]['box'];goodbox=tiles[good]['box'];l,t,r,b=box if v else (box[1],box[0],box[3],box[2]);lg,tg,rg,bg=goodbox if v else (goodbox[1],goodbox[0],goodbox[3],goodbox[2]);st=1 if t>tg else -1;bad=ds[owner] if v else ds[owner].swapaxes(0,1);R0,C0,N0,O0=(items if v else tuple(a.T for a in items));H,W=S.shape[:2];R=R0.copy();C=C0.copy();N=N0.copy();O=O0.copy();end=E['actual_source_selftrack'][1 if st>0 else 0];xy=np.where(np.any(R>0,axis=0))[0];
 if not len(xy):E['terminal']='empty native-supported region';return items
 xa,xb=max(l,int(xy.min())),min(r-1,int(xy.max()));Y1=max(t+4,min(end-4*st,end+35*st));Y2=min(b-4,max(end-4*st,end+35*st));
 if Y2-Y1<17:E['terminal']='unverified (short search)';return items
 sf=nd.gaussian_filter(g(S),(1.55,1.45));tf=nd.gaussian_filter(g(bad),(1.55,1.45));s=sf[Y1-2:Y2+3,xa:xb+1];d=tf[Y1-t-2:Y2-t+3,xa-l:xb-l+1];Gs=np.gradient(s,axis=0)[2:-2];Gd=np.gradient(d,axis=0)[2:-2];s=s[2:-2];d=d[2:-2];yy,xx=np.mgrid[Y1:Y2+1,xa:xb+1];width=xb-xa+1;obj=E['edges'];corex=(np.arange(xa,xb+1)>=obj[0]-2)&(np.arange(xa,xb+1)<=obj[-1]+2)
 if not corex.any():E['terminal']='no confirmed normal coverage';return items
 paths=[]
 for sg in [-1,1]:
  a=sg*Gs;b2=sg*Gd;shared=np.minimum(a,np.minimum(b2,2.1*a)).clip(0,10);same=(a>1.15)&(b2>1.15);ae=abs(s-d);cost=3.4*np.tanh(shared/3.)-.105*np.minimum(ae,24)-.010*np.maximum(0,abs(yy-end)-3);cost=nd.gaussian_filter(cost,(.55,1.0));nc,ny=cost.shape[1],cost.shape[0];previous=cost[:,0];back=np.zeros((ny,nc),np.int16)
  for j in range(1,nc):
   candidates=np.stack((np.r_[-1e4,previous[:-1]]-.31,previous,np.r_[previous[1:],-1e4]-.31));k=np.argmax(candidates,axis=0);previous=cost[:,j]+np.max(candidates,axis=0);back[:,j]=k-1
  yk=int(np.argmax(previous));path=[yk]
  for j in range(nc-1,0,-1):yk+=int(back[yk,j]);path.append(yk)
  path=np.array(path[::-1]);J=np.arange(nc);v0=shared[path,J];f0=same[path,J];a0=ae[path,J];qual=float(np.mean(f0[corex])-.025*np.median(a0[corex])+.1*np.median(v0[corex]));paths.append((qual,path,f0,a0,v0,sg))
 _,path,okay,err,gs,sg=max(paths,key=lambda a:a[0]);path=path+Y1;eq=float(okay[corex].mean());dev=float(np.median(err[corex]));grad=float(np.median(gs[corex]));E['native_contact']={'sign':sg,'both_edge_coverage_fraction_core':eq,'median_source_vs_true_gray_gap':dev,'median_matched_gradient':grad,'normal_start':xa,'measured_tangent_per_normal_px':path.tolist()}
 if eq<.73 or dev>16.5 or grad<2.05 or min(st*(path[corex]-end))< -5:
  E['terminal']='no credible shared stop; partial test only';return items
 refy=end-st*22;kel=np.median(R[refy-3:refy+4,xa:xb+1],axis=0);xs=np.arange(xa,xb+1);th,fh=blur_fingerprint(S);lo,hi=E['edges'][0],E['edges'][-1];margin=np.clip(.60*(hi-lo),11,24);norm=np.minimum(render.smooth((xs-(lo-margin))/margin),render.smooth(((hi+margin)-xs)/margin));corec=render.smooth(1-np.maximum(lo-xs,xs-hi).clip(0)/4.5);start=end-st*17;terminal=np.clip(nd.gaussian_filter1d(path.astype(float),.95),Y1,Y2);yend=max(np.max(path)+6,start+1) if st>0 else min(np.min(path)-6,start-1)
 for y in range(max(0,min(start,yend)),min(H-1,max(start,yend))+1):
  tang=st*(y-start)
  if tang<0:continue
  f=render.smooth((st*(terminal-y)+3.6)/7.2);soft=render.smooth(np.clip((3.4-th[y,xs])/2.,0,1))*render.smooth(np.clip((3.9-fh[y,xs])/2.,0,1));m=norm*np.maximum(corec,soft)*f;alpha=float(render.smooth(tang/4.));sl=np.s_[y,xa:xb+1];R[sl]=R[sl]*(1-alpha)+alpha*m;C[sl]=C[sl]*(1-alpha)+alpha*m;N[sl]*=(1-alpha);O[sl]=255
 E['terminal']='ended at mutually measured real occluding edge; narrow transition, no inferred donor texture';return (R,C,N,O) if v else (R.T,C.T,N.T,O.T)

