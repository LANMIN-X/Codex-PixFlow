"""Offline portability and refusal-to-use-padding coverage (synthetic geometry, never generator QA)."""
import hashlib,io,json,tempfile,unittest
from pathlib import Path
import numpy as np
from PIL import Image
from backend import resolution,resolution_v7
from backend.v7 import native,render,ribbons
from backend.v7.runner import run

class V7(unittest.TestCase):
 def test_preflight(self):
  for size in [(1920,1080),(1080,1920),(1024,1024)]:
   self.assertTrue(resolution_v7.preflight(size,2)['eligible'],size)
  for size in ((3840,2160),(2160,3840),(4096,2160),(3840,2560)):
   for n in (16,24,32):self.assertTrue(resolution_v7.preflight(size,n)['eligible'],(size,n))
   for n in (2,4,8):
    plan=resolution_v7.preflight(size,n);self.assertFalse(plan['eligible']);self.assertEqual(plan['compatibleCounts'],[16,24,32])
  self.assertFalse(resolution_v7.preflight((5000,3000),32)['eligible'])
  with self.assertRaises(ValueError):resolution_v7.preflight((400,300),True)

 def test_exact_source_scanlines(self):
  # The production sampled evidence arrays must equal the *full frozen kernels*
  # at every measured global scanline, including true boundaries/orientations.
  rng=np.random.default_rng(97);im=rng.integers(0,256,(435,369,3),dtype=np.uint8)
  for angle in (im,im.swapaxes(0,1)):
   full=ribbons.proj(angle)
   for origin in (0,1,6,223):
    thin=ribbons.measured_proj(angle,origin)
    for y in range((4-origin)%ribbons.STEP,angle.shape[0],ribbons.STEP):
     for a,b in zip(full,thin,strict=True):np.testing.assert_array_equal(a[y],b[y])

 def test_stripe_arithmetic_and_native_holes(self):
  from PIL import ImageFilter
  from backend.v7.geom import enc
  rng=np.random.default_rng(81);W,H=211,273;pos=[(0,0,160,190),(65,85,W,H),(145,0,W,120),(0,170,113,H),(98,155,W,H)]
  def input_tiles():
   out=[]
   for i,(l,t,r,b) in enumerate(pos):
    raw=np.random.default_rng(99+i).integers(0,251,(b-t,r-l,3),dtype=np.uint8)
    im=Image.fromarray(raw);im.info['nativeValid']=np.ones(raw.shape[:2],bool)
    wt=np.random.default_rng(111+i).uniform(.05,1,(67,71)).astype('float32');out.append((im,wt))
   return out
  with tempfile.TemporaryDirectory() as d:
   target=Path(d);ims=input_tiles();out,report=render.blend(ims.copy(),pos,(W,H),target)
   # All-at-once computation, same powers and source RGB semantics as frozen 0.6.4.
   sums=[np.zeros((H,W,3),'float32') for _ in range(3)];counts=[np.zeros((H,W),'float32') for _ in range(3)]
   for i,((im,w),(l,t,r,b)) in enumerate(zip(ims,pos,strict=True)):
    rgb=np.clip(np.asarray(im).astype(np.int16)+np.rint(report['offsets'][i]).astype(np.int16),0,255).astype(np.uint8)
    f=Image.fromarray(rgb);lo=np.asarray(f.filter(ImageFilter.GaussianBlur(23)));md=np.asarray(f.filter(ImageFilter.GaussianBlur(4)))
    bands=[lo,md.astype(np.int16)-lo,rgb.astype(np.int16)-md]
    wp=np.asarray(Image.fromarray(w).resize((r-l,b-t),Image.Resampling.BILINEAR)).copy();wp[~im.info['nativeValid']]=0
    for z,power in enumerate((1.15,5.,17.)):
     wt=np.power(wp,power);sums[z][t:b,l:r]+=bands[z]*wt[...,None];counts[z][t:b,l:r]+=wt
   self.assertTrue(all(np.all(c>0) for c in counts))
   np.testing.assert_array_equal(np.asarray(out),enc(sum(a/c[...,None] for a,c in zip(sums,counts,strict=True))))
   ims[0][0].info['nativeValid'][0,0]=False
   with self.assertRaisesRegex(ValueError,'Uncovered'):render.blend(ims.copy(),pos,(W,H),target)
   self.assertFalse(list(target.iterdir()))

 def test_orientation_header_agrees_with_decode(self):
  buffer=io.BytesIO();img=Image.new('RGB',(96,64));exif=img.getexif();exif[274]=6;img.save(buffer,'JPEG',exif=exif)
  data=buffer.getvalue();self.assertEqual(resolution_v7.source_header_size(data),(64,96));self.assertEqual(resolution.read_image(data).size,(64,96))

 def test_strict_geometry(self):
  from backend import v7_budget as b
  self.assertIsNone(b.actual_reason((600,400),(1536,1024)))
  self.assertIsNotNone(b.actual_reason((1200,1200),(1024,1024)))
  self.assertIsNotNone(b.actual_reason((600,400),(1024,1024)))
  self.assertIsNotNone(b.output_reason((4000,2000),2.1))
  a=[('one',1536*1024,2.)]
  self.assertIn('相同',resolution_v7.return_problem((2000,1000),(768,512),(1536,1024),'one',a))
  with self.assertRaisesRegex(ValueError,'未提交任何新生图'):
   resolution_v7.require_plan((3840,2160),4)

 def test_clipped_nonintegral_native_center(self):
  # Two typical padded-frame shapes; fill outside centers bright magenta.
  for size in ((1920,1080),(1080,1920),(1024,1024)):
   W,H=size;grid,boxes=resolution.split_boxes(size,2)
   for i,box in enumerate(boxes):
    x,y,w,h=resolution.edit_frame_geometry(size,box);rw,rh=round(w*1.5),round(h*1.5)
    true=(64,170,89);iy,ix=np.ogrid[:rh,:rw];ok=(((ix+.5)*w/rw+x>=0)&((ix+.5)*w/rw+x<W)&((iy+.5)*h/rh+y>=0)&((iy+.5)*h/rh+y<H))
    raw=Image.fromarray(np.where(ok[...,None],np.uint8(true),np.uint8((255,0,255))).astype(np.uint8))
    tile=native.clip(raw,(x,y,w,h),size);valid=native.preview(tile,(150,150))
    self.assertEqual(valid.getextrema(),tuple((v,v) for v in true))
    l,t,r,b=tile['box'];field=np.zeros((b-t,r-l,2),np.float32)
    z,_=render.mesh_native(tile['raw'],field,tile['box'],(0,0,1),tile['box'],i,grid,tile['extent'])
    self.assertTrue(z.info['nativeValid'].all());self.assertEqual(z.getextrema(),tuple((v,v) for v in true))
 def test_grids_and_portrait_end_to_end(self):
  cases=[(2,(384,224)),(4,(336,240)),(8,(224,384)),(16,(440,296)),(24,(512,384)),(32,(512,448))]
  for count,size in cases:
   with self.subTest(count=count),tempfile.TemporaryDirectory() as tmp:
    root=Path(tmp);out=root/'out';out.mkdir();grid,boxes=resolution.split_boxes(size,count)
    rng=np.random.default_rng(83);rgb=rng.integers(0,255,(size[1],size[0],3),dtype=np.uint8);source=Image.fromarray(rgb)
    def record(img,name):
     buf=io.BytesIO();img.save(buf,'PNG');data=buf.getvalue();(root/name).write_bytes(data)
     return dict(file=name,sha256=hashlib.sha256(data).hexdigest())
    src=dict(record(source,'source'),size=list(size));rows=[]
    for i,b in enumerate(boxes):
     frame,c=resolution.edit_frame(source,b);y,x=divmod(i,grid[0])
     rw,rh=tuple(v*2 for v in frame.size);im=frame.resize((rw,rh),Image.Resampling.LANCZOS)
     row=dict(record(im,str(i)),row=y+1,column=x+1,inputFrameSize=list(frame.size),inputFrameOrigin=[b[0]-c[0],b[1]-c[1]],returnedSize=[rw,rh])
     rows.append(row)
    rep=run(dict(grid=grid,tiles=rows,source=src,focusProtection=count!=8),root,out)
    self.assertEqual(rep['outputSize'],[v*2 for v in size]);self.assertEqual(rep['noSamplePixels'],0)
    self.assertEqual(rep['focusProtection'],count!=8);self.assertFalse(rep['protection']['uses_original_RGB'])
    self.assertEqual(len(rep['placements']),count)
if __name__=='__main__':unittest.main()

