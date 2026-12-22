from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from . import render, native
from .geom import g,warp,F32
def alldata(D,grid):
 ori,tiles,mp,wh,pos,out=D;rg=np.asarray(ori,dtype='float32');tn=[]
 for i,t in enumerate(tiles):
  l,u,r,b=t['box']; h,w=b-u,r-l; yy,xx=np.mgrid[:h,:w].astype(F32); f=np.load(out/f'{i:02}-safe.npy',mmap_mode='r',allow_pickle=False)  # the exact same safe float32 field used by the native renderer
  row,col=divmod(i,grid[0]); ee=[]
  for v,p,L,lo,hi in [(f[:,:,0],xx+.5,w,col==0,col==grid[0]-1),(f[:,:,1],yy+.5,h,row==0,row==grid[1]-1)]:
   if lo:v=np.where(v<0,v*render.smooth(p/(2.2*abs(v)+9)),v)
   if hi:v=np.where(v>0,v*render.smooth((L-p)/(2.2*abs(v)+9)),v)
   ee.append(v)
  X=xx+ee[0];Y=yy+ee[1]
  raw=np.asarray(native.preview(t,(w,h)),F32);rgb=np.stack([warp(raw[...,c],X,Y) for c in range(3)],-1)
  tn.append(rgb)
 return (ori,tiles,mp,wh,pos,out),rg,tn
