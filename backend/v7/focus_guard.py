"""OPTIONAL HYBRID guard. Only for verified originally defocused opaque ribbons when genuine donor appearances conflict. Deliberately imports original low-frequency colour; explicit alpha, native owner and evidence exported. Never part of pure mode."""
from .material import *
from PIL import ImageFilter
import itertools,hashlib

def groups(meta):
 q=[]
 for z in meta:
  if z['type']!='incompatible' or z['n']<8:continue
  f=[]
  for k,x in enumerate(z['donor']):
   if x['n']>=.87*z['n'] and abs(x['delta'])<1.1 and x['spread']<.85 and .72<x['focus']<1.55 and z['donor'][1-k]['n']<=.12*z['n']:f+=[k]
  if len(f)!=1:continue
  q.append((z,f[0]))
 out=[]
 for i,(a,k) in enumerate(q):
  for b,h in q[:i]:
   if a['orient']!=b['orient'] or a['donors']!=b['donors'] or k!=h:continue
   A=np.array(a['source_edges']);B=np.array(b['source_edges']);same=np.min(abs(A[:,None]-B),axis=1)<1.4
   if same.sum()!=2:continue
   edges=sorted(np.r_[A,B]);f=[edges[0]]
   for e in edges[1:]:
    if e-f[-1]<1.4:f[-1]=(f[-1]+e)*.5
    else:f.append(e)
   if not (len(f)==4 and 24<f[-1]-f[0]<82):continue
   ext=[max(a['extent'][0],b['extent'][0]),min(a['extent'][1],b['extent'][1])]
   if ext[1]-ext[0]<117:continue
   out.append(dict(orientation=a['orient'],good=a['donors'][k]-1,bad=a['donors'][1-k]-1,edges=f,reference_extent=ext,mid=np.median([a['y' if a['orient']=='v' else 'x'],b['y' if a['orient']=='v' else 'x']]),track_ids=[a['track'],b['track']]))
 return out

def blur_fingerprint(z):
 lum=g(z);tan=nd.gaussian_filter(lum,(.75,.63),order=(1,0));hf=lum-nd.gaussian_filter(lum,.95);th=np.sqrt(nd.gaussian_filter(tan*tan,(4.,3.)));fh=np.sqrt(nd.gaussian_filter(hf*hf,(4.,3.)));return th,fh

def correction(E,rgb,rg,tiles,donors):
 v=E['orientation']=='v';S=rgb if v else rgb.swapaxes(0,1);boxes=[q['box'] if v else (q['box'][1],q['box'][0],q['box'][3],q['box'][2]) for q in tiles]; GG=E['good'];BB=E['bad'];x=np.array(E['edges']);lo,hi=x[[0,-1]];L=int(round(lo));R=int(round(hi));w=R-L; H,W=rg.shape[:2] if v else rg.shape[:2][::-1];bt=boxes[BB];gt=boxes[GG];y0=max(bt[1],gt[1]);y1=min(bt[3],gt[3]);mid=int(round(E['mid']));sign=1 if bt[1]>gt[1] else -1
 idx=np.arange(max(y0+4,mid-20),min(y1-4,mid+21)); Sm=nd.gaussian_filter(S,(3.,.85,0));base=np.median(Sm[idx,L:R+1],axis=0);baseg=g(base);th,fh=blur_fingerprint(S);nt=[]
 def donor_values(i,x0,x1,yy):
  a=donors[i] if v else donors[i].swapaxes(0,1);l,t,r,b=boxes[i];return a[yy-t,x0-l:x1-l]
 ns=[]
 for i in [GG,BB]:
  raw=donors[i] if v else donors[i].swapaxes(0,1); l,t,r,b=boxes[i];rt,rh=blur_fingerprint(raw);z=g(raw);ref=g(S[t:b,l:r]);rn=np.sqrt(np.mean(nd.gaussian_filter(z-ref,1.5)[idx-t,L-l:R+1-l]**2));q=np.median(rh[idx-t,L-l:R+1-l]);nt.append([float(rn),float(q)]);ns.append(rh)
  # A low-texture edge group must exist in the source; heightened surface grain in the bad donor must actually be measurable.
 sourcehf=float(np.median(fh[idx,L:R+1]));sourcetan=float(np.median(th[idx,L:R+1]));E['band_evidence']={'source_fine_rms_median':sourcehf,'source_tangent_gradient_rms_median':sourcetan,'good_bad_blurred_rmse_and_fine_band':nt}
 if not(sourcehf<2.3 and sourcetan<1.48 and nt[0][0]<7.0 and nt[1][0]>max(12.,2.5*nt[0][0]) and nt[1][1]+.30>1.6*(nt[0][1]+.30)):
  E['status']='declined original/donor focus or incomplete evidence';return None
 # Retain donors only if they cover the full four-edge object, not just a centreline/partial strip. Bad donor failed both original-profile crosschecks.
 full=[i for i,b in enumerate(boxes) if b[0]<L-2 and b[2]>R+3 and i!=BB];co=np.zeros((H,W),F32);obj=np.zeros_like(co);owner=np.full((H,W),255,np.uint8);region=np.zeros_like(co);ix=np.arange(W);margin=np.clip(.60*w,11,24);seen=0;blank=0;last=0.;end=mid
 st=sign;start=mid-sign*26;motion=[];ty=list(range(start,bt[3] if st>0 else bt[1]-1,st));rowinfo={}
 # Original self-track, even beyond overlap, is a boundary/blur mask only. Stop at occlusion; never carry an invented silhouette through a new object.
 for y in ty:
  if not 0<=y<H:continue
  best=(-float('inf'),None)
  for dx in range(-5,6):
   if L+dx<0 or R+dx>=W:continue
   rr=Sm[y,L+dx:R+dx+1];gr=g(rr);a=baseg-baseg.mean();bb=gr-gr.mean();corr=(a@bb)/max(1e-6,np.linalg.norm(a)*np.linalg.norm(bb));err=np.sqrt(np.mean((rr-base)**2));sc=corr-.006*min(err,35)-.04*abs(dx-last);
   if sc>best[0]:best=(sc,dx)
  score,dx=best;
  if dx is None or score<.63:blank+=1
  else:blank=0;last=.7*last+.3*dx;end=y;rowinfo[y]=[float(last),float(score)]
  if blank>=14:break
 if not rowinfo:return None
 # Interpolate very short gaps only; endpoint was observed within original soft region.
 rows=sorted(rowinfo);zs=np.array([rowinfo[y][0] for y in rows]);scs=np.array([rowinfo[y][1] for y in rows]);end=min(rows) if st<0 else max(rows);start=max(rows) if st<0 else min(rows)
 # Actual native donor support to existing image boundary with anti-seam transition=9 source pixels, only when whole cross-section reflects the source at that row.
 for y in range(min(rows),max(rows)+1):
  dx=np.interp(y,rows,zs);sc=np.interp(y,rows,scs);tt=np.clip((st*(y-start))/10.,0,1);
  if abs(end-(bt[3]-1 if st>0 else bt[1]))>2:tt*=render.smooth(abs(end-y)/13.)
  xt=ix-dx; core_conf=np.minimum(render.smooth((xt-(lo-margin))/margin),render.smooth(((hi+margin)-xt)/margin)); rr=np.arange(max(0,L+int(round(dx))),min(W,R+1+int(round(dx))));
  # Only the peripheral feather is suppressed on high-frequency original pixels. The main broad cross-section must pass the quantitative original-focus gate above.
  guard_soft=render.smooth(np.clip((3.4-th[y])/2.,0,1))*render.smooth(np.clip((3.9-fh[y])/2.,0,1));core_conf*=np.maximum(render.smooth(1-np.maximum(lo-xt,xt-hi).clip(0)/4.5),guard_soft);z=F32(tt*core_conf);region[y]=z
  choices=[]
  if not len(rr):continue
  for i in full:
   l,t,r,b=boxes[i];
   if not t<=y<b or rr[0]<l or rr[-1]>=r:continue
   raw=donors[i] if v else donors[i].swapaxes(0,1);dr=nd.gaussian_filter1d(raw[y-t,rr[0]-l:rr[-1]-l+1],1.15,axis=0);sr=nd.gaussian_filter1d(S[y,rr[0]:rr[-1]+1],1.15,axis=0);a=g(dr);aa=g(sr);ca=np.corrcoef(a,aa)[0,1] if min(a.std(),aa.std())>.5 else -1;rm=np.sqrt(np.mean((dr-sr)**2));
   if ca<.89 or rm>9.1:continue
   c=1.0
   if t>0:c*=render.smooth((y-t-2)/11.)
   if b<H:c*=render.smooth((b-y-3)/11.)
   if c>.001:choices.append((c*(1.2 if i==GG else 1),c,i))
  if choices:
   _,oc,io=max(choices);owner[y,z>.0001]=io;obj[y]=z*oc;co[y]=z*(1-oc)
  else:co[y]=z
 E['status']='explicit-hybrid-eligible';E['actual_source_selftrack']=[int(min(rows)),int(max(rows))];E['full_width_candidate_donors']=[i+1 for i in full];return (region,co,obj,owner) if v else (region.T,co.T,obj.T,owner.T)

def apply(dataset, meta, base, items, offsets, out, callback):
 D,rg,ds=dataset;ori,tiles,mp,wh,pos,cache=D;sx,sy,d=mp;cands=groups(meta);merged=None;eligible=0
 for E in cands:
  c=correction(E,rg,rg,tiles,ds)
  if c is not None:c=callback(E,c,rg,tiles,ds)
  if c is not None and E.get('terminal','').startswith('ended at mutually measured'):
   eligible+=1
   if merged is None:merged=c
   else:
    change=c[0]>merged[0]
    for target,donor in zip(merged,c,strict=True):np.copyto(target,donor,where=change)
  del c
 W,H=base.size
 if merged is None:return base,{'eligible':0,'fraction_any_source_alpha':0.,'actual_source_alpha_effective_fraction':0.,'uses_original_RGB':False,'decisions':len(cands)}
 region,co,obj,own=merged
 ys,xs=np.nonzero(region>1.e-5);roi=[max(0,int(np.floor((min(xs)-2-sx)*d))),max(0,int(np.floor((min(ys)-2-sy)*d))),min(W,int(np.ceil((max(xs)+3-sx)*d))),min(H,int(np.ceil((max(ys)+3-sy)*d)))];l,t,r,b=roi;ZZ=(r-l,b-t);tr=((l/d+sx),(t/d+sy),(r/d+sx),(b/d+sy));
 def project(z,kind=Image.Resampling.BILINEAR):return np.asarray(Image.fromarray(z).transform(ZZ,Image.Transform.EXTENT,tr,kind),F32)
 # Intrinsic soft structures, source low pass only. No texture transferred from an unverified sharp/glossy donor.
 low=Image.fromarray(np.uint8(np.clip(np.round(nd.gaussian_filter(rg,(.55,.55,0))),0,255))).transform(ZZ,Image.Transform.EXTENT,tr,Image.Resampling.BICUBIC);A=np.clip(project(co),0,1);R=np.clip(project(region),0,1);na=np.zeros_like(R);nc=np.zeros((*R.shape,3),F32);terms={}
 for i in range(len(tiles)):
  if not np.any((own==i)&(obj>0)):continue
  m=project(np.where(own==i,obj,0).astype(F32));L,T,Q,Bt=pos[i];x0=max(l,L);y0=max(t,T);x1=min(r,Q);y1=min(b,Bt);
  if x0>=x1 or y0>=y1:continue
  sl=np.s_[y0-t:y1-t,x0-l:x1-l];p=items[i][0];ad=tuple([x0-L,y0-T,x1-L,y1-T]);rawtrue=np.asarray(p.crop(ad),F32);valid=p.info['nativeValid'][y0-T:y1-T,x0-L:x1-L].astype(F32);v=m[sl]*valid;F=np.clip(rawtrue+np.rint(offsets[i]),0,255);nc[sl]+=F*v[...,None];na[sl]+=v;terms[str(i+1)]=float(v.sum())
 # If chosen original donor lacks native support after actual warp, fall back only to the explicit source low frequency within this declared alpha.
 A=np.clip(R-na,0,1);bare=np.asarray(base.crop(roi),F32);result=np.clip(np.rint(bare*(1-R[...,None])+np.asarray(low,F32)*A[...,None]+nc),0,255).astype(np.uint8);full=base.copy();full.paste(Image.fromarray(result),(l,t));alpha=Image.new('L',(W,H));reg=Image.new('L',(W,H));owner=Image.new('L',(W,H));alpha.paste(Image.fromarray(np.uint8(np.rint(A*255))),(l,t));reg.paste(Image.fromarray(np.uint8(np.rint(R*255))),(l,t));owner.paste(Image.fromarray(np.uint8(project(np.where(own==255,0,own+1).astype(np.uint8),Image.Resampling.NEAREST))),(l,t));alpha.save(out/'source-alpha.png');reg.save(out/'protected-region.png');owner.save(out/'actual-native-owner.png');N=H*W;flags={'eligible':eligible,'decisions':cands,'uses_original_RGB':True,'base':'frozen V7, independent of experimental native geometry','total':N,'actual_source_alpha_effective_fraction':float(A.sum()/N),'fraction_any_source_alpha':float((A>1/510).sum()/N),'fraction_source_majority':float((A>=.5).sum()/N),'fraction_protected_real_plus_source':float((R>1/510).sum()/N),'source_rgb_band':'original sigma=.55 source px, bicubic; no unverified new high frequency in source-only support','native_owner_weight_mass':terms,'geometry_canvas':roi,'earlier_true_outputs_untouched':True,'rgb_sha':hashlib.sha256(full.tobytes()).hexdigest(),'alpha_sha256':hashlib.sha256((out/'source-alpha.png').read_bytes()).hexdigest()};return full,flags
