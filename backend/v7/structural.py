from .line3 import *
def job(z):
 path,i=z;rf=np.load(path/f'{i:02}-fields.npz');lf=np.load(path/f'{i:02}-lines.npz');r=np.load(path/f't-{i:02}.npy');s=np.load(path/f's-{i:02}.npy')
 U,info=adjust(r,s,rf['field'].astype(F32),lf['line'].astype(F32),lf['segs'],structural=True)
 yy,xx=np.indices(s.shape,dtype=F32);co=nd.gaussian_filter((cross_loc(feature(s),warp(feature(r),xx+U[...,0],yy+U[...,1]))+1)*.5,2)
 np.savez_compressed(path/f'{i:02}-struct.npz',struct=U.astype('float16'),mesh=lf['line'],confidence=co.astype('float16'));(path/f'{i:02}-struct.json').write_text(json.dumps(info))
