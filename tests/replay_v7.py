"""Offline replay of original tile assets only. No generation, queue or app settings."""
from pathlib import Path
import argparse, hashlib, json, os, shutil, sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from PIL import Image
from backend.v7.runner import run

def replay(layout,source,out,canvas=None,protect=None,keep_pure=False):
 m=json.loads(layout.read_text()); base=layout.parent.resolve();out.mkdir(); inp=out/'input';inp.mkdir()
 if protect is None:protect=m.get('focusProtection',True)
 if type(protect) is not bool:raise ValueError('虚焦保护字段无效')
 def stage(path,tag,expected):
  b=path.read_bytes();dg=hashlib.sha256(b).hexdigest()
  if not expected or dg!=expected:raise ValueError('未能验证输入原始字节：'+tag)
  (inp/tag).write_bytes(b);return dict(file=tag,sha256=dg)
 src=stage(source,'source',m.get('sourceSHA256') or m.get('sourceSha256') or m['source']['sha256'])
 with Image.open(source) as im:src['size']=list(im.size)
 grid=m.get('grid') or [m['gridColumns'],m['gridRows']]; rows=[]
 for i,t in enumerate(m['tiles']):
  p=(base/(t.get('rawExpected') or t['file'])).resolve();assert p.is_relative_to(base)
  dg=t.get('sha256'); rec=base/'records'/f'{i+1:02}.json'
  if rec.exists():dg=json.loads(rec.read_text())['rawSHA256']
  r=stage(p,f'{i:02}.blob',dg);r.update(row=t['row'],column=t['column'])
  with Image.open(p) as im:r['returnedSize']=list(im.size)
  wh=t.get('editFrameSize') or t['inputFrameSize'];r['inputFrameSize']=wh
  if 'inputFrameOrigin' in t:r['inputFrameOrigin']=t['inputFrameOrigin']
  elif 'editSourceRect' in t:r['inputFrameOrigin']=t['editSourceRect'][:2]
  else:r['inputFrameOrigin']=[a-b for a,b in zip(t['originalPixelRectangle'][:2],t['usableCropInEditFrame'][:2])]
  rows.append(r)
 man=dict(grid=grid,source=src,tiles=rows,focusProtection=protect);(inp/'input.json').write_text(json.dumps(man))
 view=None
 if canvas:
  x=json.loads(canvas.read_text());view=x['map'],x['size']
 q=run(man,inp,out,canvas=view,keep_pure=keep_pure)
 print(json.dumps({k:q[k] for k in ('grid','outputSize','seconds','maxRSS','protection')},ensure_ascii=False,default=str))
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('layout',type=Path);p.add_argument('source',type=Path);p.add_argument('out',type=Path);p.add_argument('--legacy-canvas',type=Path);p.add_argument('--no-guard',action='store_true');p.add_argument('--keep-pure',action='store_true');a=p.parse_args();replay(a.layout,a.source,a.out,a.legacy_canvas,False if a.no_guard else None,a.keep_pure)

