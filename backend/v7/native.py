"""Clip synthetic edit-frame padding away before using native samples.
Coordinates are pixel edges; the first genuine pixel center must be inside the source.
Only the bounded source-scale registration preview can use repeated edge samples.
The delivered warp samples a physical integer crop of the true model return once.
"""
import math
import numpy as np
from PIL import Image
def clip(raw, frame, size):
    x,y,w,h=frame;W,H=size;L,T,R,B=max(0,x),max(0,y),min(W,x+w),min(H,y+h)
    if R<=L or B<=T:raise ValueError('编辑裁框未覆盖原图')
    rx,ry=raw.width/w,raw.height/h
    actual=(0,0,*raw.size)
    if (L,T,R,B)==(x,y,x+w,y+h):
        return dict(raw=raw,box=(L,T,R,B),rawWindow=actual,extent=None,density=min(rx,ry))
    endpoints=((L-x)*rx,(T-y)*ry,(R-x)*rx,(B-y)*ry)
    limits=(*raw.size,*raw.size)
    actual=tuple(max(0,min(limit,math.ceil(edge-.5-1e-9))) for edge,limit in zip(endpoints,limits))
    if actual[2]<=actual[0] or actual[3]<=actual[1]:raise ValueError('编辑裁框里没有原生回片样本')
    ox,oy=actual[:2]
    return dict(raw=raw.crop(actual),box=(L,T,R,B),rawWindow=actual,
                extent=(endpoints[0]-ox,endpoints[1]-oy,endpoints[2]-ox,endpoints[3]-oy),density=min(rx,ry))
def preview(tile, size):
    im=tile['raw']; extent=tile.get('extent')
    if extent is None:return im.resize(size,Image.Resampling.LANCZOS)
    a=np.asarray(im); pad=Image.fromarray(np.pad(a,((1,1),(1,1),(0,0)),mode='edge'))
    return pad.resize(size,Image.Resampling.LANCZOS,box=tuple(x+1 for x in extent))

