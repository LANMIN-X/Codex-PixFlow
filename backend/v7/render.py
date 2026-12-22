"""Native single-resampling renderer, coverage and attribution. No source RGB for output or sharpening."""
from .geom import *
from scipy.special import expit
from contextlib import ExitStack
from tempfile import TemporaryDirectory
def smooth(x):x=np.clip(x,0,1);return x*x*(3-2*x)
def safe_field(u,m):
 def jac(a):
  dy,dx=np.gradient(a,axis=(0,1));A=1+dx[...,0];D=1+dy[...,1];B=dy[...,0];C=dx[...,1]
  det=A*D-B*C;s2=A*A+B*B+C*C+D*D;hi=np.sqrt(np.maximum((s2+np.sqrt(np.maximum(s2*s2-4*det*det,0)))*.5,1e-7));lo=det/hi;return det,lo,hi
 before=float(jac(u)[0].min());o=u.copy()
 for it in range(9):
  dt,lv,hv=jac(o);mask=(lv<.27)|(hv>2.13)
  if not mask.any():break
  dil=nd.maximum_filter(mask.astype('float32'),size=7);bw=np.clip(nd.gaussian_filter(dil,2.6)*2.1,0,1)
  alt=nd.gaussian_filter(o,(2.3+it*.35,2.3+it*.35,0))
  o+=(alt-o)*bw[...,None]
 dt,lv,hv=jac(o)
 if np.min(lv)<.15: 
  for fac in [.95,.88,.76,.6,.4,0]:
   v=m+(o-m)*fac
   if np.min(jac(v)[1])>.19:o=v;break
 dt,lv,hv=jac(o)
 return o,{'det_before_min':before,'det_after_min':float(dt.min()),'sing_min':float(lv.min()),'sing_max':float(hv.max()),'regularized_pct':float(100*np.mean(np.linalg.norm(o-u,axis=-1)>.07))}
def mesh_native(raw,field,r,global_map,b,idx,grid,extent=None):
 # Pillow MESH expects edge coordinates; all fitted displacements are in source pixels with pixel centers.
 u,v,R,B=r;sw,sh=R-u,B-v;sx,sy,dens=global_map;l,t,x2,y2=b;h,w=field.shape[:2];rw,rh=raw.size
 step=14
 xs=np.unique(np.r_[np.arange(0,x2-l,step),x2-l]);ys=np.unique(np.r_[np.arange(0,y2-t,step),y2-t])
 X=sx+(xs[None,:]+l)/dens-u;Y=sy+(ys[:,None]+t)/dens-v;X,Y=np.broadcast_arrays(X,Y)
 def coord(x,y):
  d=[warp(field[...,c],x-.5,y-.5) for c in (0,1)]
  row,col=divmod(idx,grid[0])
  def edge_protect(d,q,length,islo,ishi):
   if islo:d=np.where(d<0,d*smooth(q/(2.2*abs(d)+9)),d)
   if ishi:d=np.where(d>0,d*smooth((length-q)/(2.2*abs(d)+9)),d)
   return d
  dx=edge_protect(d[0],x,w,col==0,col==grid[0]-1);dy=edge_protect(d[1],y,h,row==0,row==grid[1]-1)
  return x+dx,y+dy
 mx,my=coord(X,Y);cx,cy,cr,cb=extent if extent is not None else (0,0,rw,rh);px,py=cx+mx*(cr-cx)/sw,cy+my*(cb-cy)/sh;mesh=[]
 for i in range(len(ys)-1):
  for j in range(len(xs)-1):
   k,k1=j,j+1;i1=i+1
   quad=(px[i,k],py[i,k],px[i1,k],py[i1,k],px[i1,k1],py[i1,k1],px[i,k1],py[i,k1])
   mesh.append(((int(xs[k]),int(ys[i]),int(xs[k1]),int(ys[i1])),quad))
 im=raw.transform((x2-l,y2-t),Image.Transform.MESH,mesh,Image.Resampling.BICUBIC)
 # Opaque input transformed with identical geometry: forbid any out-of-bounds samples even at subpixel feather edges.
 mask=Image.new('L',raw.size,255).transform((x2-l,y2-t),Image.Transform.MESH,mesh,Image.Resampling.NEAREST,fillcolor=0)
 im.info['nativeValid']=np.asarray(mask)>0
 return im,coord
def common_weights(positions,name,tiles,srcmap,path,field_key,grid):
 out=[];smet=[];srcmap=list(srcmap);sx,sy,scale=srcmap
 for i,(t,pos) in enumerate(zip(tiles,positions,strict=True)):
  row,col=divmod(i,grid[0]); ext='lines' if field_key in ('line','aff') else ('ecc' if field_key=='ecc' else ('edges' if field_key=='edges' else ('ridge' if field_key=='ridge' else ('select' if field_key=='select' else ('group' if field_key=='group' else ('struct' if field_key=='struct' else 'fields'))))));rf=np.load(path/f'{i:02}-{ext}.npz')
  m=rf['mesh'].astype('float32');flow=rf[field_key].astype('float32')
  u,report=safe_field(flow,m);np.save(path/f'{i:02}-safe.npy',u,allow_pickle=False);l,tp,r,b=pos;rx,ry,rX,rY=t['box'];w,h=rX-rx,rY-ry
  a,fn=mesh_native(t['raw'],u,t['box'],srcmap,pos,i,grid,t.get('extent'))
  # Confidence and feather weights in source space. Ownership is independent of processing order and image name.
  ww=max(30,round((r-l)/scale));hh=max(24,round((b-tp)/scale))
  X=(np.arange(ww)+.5)*(r-l)/(ww*scale)+sx+l/scale-rx;Y=(np.arange(hh)+.5)*(b-tp)/(hh*scale)+sy+tp/scale-ry
  X,Y=np.meshgrid(X,Y);mx,my=fn(X,Y);co=warp(rf['confidence'].astype(F32),X-.5,Y-.5)
  valid=np.ones_like(X,dtype=F32)
  if col>0: valid*=smooth((mx-1)/11)
  if col<grid[0]-1: valid*=smooth((w-1-mx)/11)
  if row>0: valid*=smooth((my-1)/11)
  if row<grid[1]-1: valid*=smooth((h-1-my)/11)
  cp=F32(valid*np.exp((nd.gaussian_filter(co,4)-.78)*4))
  def ramp(z):return .5-.5*np.cos(np.pi*np.clip(z,0,1))
  xx=(X[0]+rx-sx)*scale;yy=(Y[:,0]+ry-sy)*scale
  p=np.ones(ww,float);q=np.ones(hh,float)
  if col>0:p*=ramp((xx-l)/max(5,positions[i-1][2]-l))
  if col<grid[0]-1:p*=ramp((r-xx)/max(5,r-positions[i+1][0]))
  if row>0:q*=ramp((yy-tp)/max(5,positions[i-grid[0]][3]-tp))
  if row<grid[1]-1:q*=ramp((b-yy)/max(5,b-positions[i+grid[0]][1]))
  rawweight=F32(q[:,None]*p[None,:]);weight=rawweight*cp
  out.append((a,weight));smet.append(report)
 return out,smet
def blend(ims,pos,size,work):
 W,H=size
 # Pairwise robust global photometric offsets; high-resolution values always from generator, colour model only per-tile additive.
 edges=[]
 for j,(a,b,c,d) in enumerate(pos):
  for i in range(j):
   l,t,r,B=pos[i];L,T,R,Q=max(a,l),max(b,t),min(c,r),min(d,B)
   if R-L<32 or Q-T<32:continue
   sz=(max(4,(R-L)//24),max(4,(Q-T)//24))
   A=np.asarray(ims[i][0].crop((L-l,T-t,R-l,Q-t)).resize(sz,Image.Resampling.BOX),F32)
   Z=np.asarray(ims[j][0].crop((L-a,T-b,R-a,Q-b)).resize(sz,Image.Resampling.BOX),F32)
   D=(A-Z);D=D[np.max(abs(D),axis=-1)<36]
   if len(D)>5:edges.append((i,j,np.median(D,axis=0),min(np.sqrt(len(D)),12)))
 M=[];rhs=[]
 for i,j,delta,wt in edges:
  v=np.zeros(len(pos));v[i]=-wt;v[j]=wt;M.append(v);rhs.append(wt*delta)
 M=np.vstack([np.array(M).reshape(-1,len(pos)),1.5*np.eye(len(pos))]);rhs=np.vstack([np.array(rhs).reshape(-1,3),np.zeros((len(pos),3))]);ofs=np.clip(np.linalg.lstsq(M,rhs,rcond=None)[0],-14,14)
 # Sequence and arithmetic at each pixel are identical to the frozen smart renderer:
 # filter each whole native tile (never crop before blur), quantize the same native
 # bands and compute powers on the full tile; then accumulate in tile order per stripe.
 # Old renderer retained 48 * W * H bytes in canvas floats before counting tile buffers.
 rates=(1.15,5.,17.)
 invalid=0
 def lock(path,array):np.save(path,array,allow_pickle=False)
 def prepare(i,im,weight,tgt):
  l,t,r,b=pos[i];sz=(r-l,b-t)
  aa=np.asarray(im,np.uint8);src=np.clip(aa.astype(np.int16)+np.rint(ofs[i]).astype(np.int16),0,255).astype(np.uint8)
  f=Image.fromarray(src)
  for tag,a in [('s',src),('m',np.asarray(f.filter(ImageFilter.GaussianBlur(4)))),('l',np.asarray(f.filter(ImageFilter.GaussianBlur(23))))]:
   lock(tgt/f'{i}-{tag}',a)
  wp=np.asarray(Image.fromarray(F32(weight),'F').resize(sz,Image.Resampling.BILINEAR),F32).copy()
  mask=im.info['nativeValid'];bad=int(np.count_nonzero((wp>0)&~mask));wp[~mask]=0
  for k,power in enumerate(rates):lock(tgt/f'{i}-w{k}',np.power(wp,power))
  return bad
 out=Image.new('RGB',size)
 # Keep 12 float planes sized to this stripe, and release each file mapping immediately.
 stripe=max(16,min(128,400_000//W))
 with TemporaryDirectory(prefix='bands-',dir=work) as cache:
  tgt=Path(cache)
  for i,(im,weight) in enumerate(ims):
   invalid+=prepare(i,im,weight,tgt);ims[i]=(im,None)
  for top in range(0,H,stripe):
   end=min(H,top+stripe);h=end-top
   sums=[np.zeros((h,W,3),F32) for _ in rates];counts=[np.zeros((h,W),F32) for _ in rates]
   for i,(l,t,r,b) in enumerate(pos):
    u,v=max(t,top),min(b,end)
    if u>=v:continue
    with ExitStack() as cm:
     def slab(tag):
      m=np.load(tgt/f'{i}-{tag}.npy',mmap_mode='r',allow_pickle=False);cm.callback(m._mmap.close)
      return m[u-t:v-t]
     lo,md,src=slab('l'),slab('m'),slab('s')
     for k,band in enumerate((lo,md.astype(np.int16)-lo,src.astype(np.int16)-md)):
      wt=slab('w'+str(k))
      sums[k][u-top:v-top,l:r]+=band*wt[...,None];counts[k][u-top:v-top,l:r]+=wt
   if any(np.any(c<=0) for c in counts):raise ValueError('Uncovered native samples')
   pixels=enc(sum(s/c[...,None] for s,c in zip(sums,counts,strict=True)))
   out.paste(Image.fromarray(pixels),(0,top))
 return out,{'offsets':sho(ofs),'covered':int(W*H),'nonzero_location_weights_removed_by_native_mask':invalid,'no_sample_pixels':0,'stripeRows':stripe}
