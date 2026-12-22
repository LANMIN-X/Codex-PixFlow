"""Pack only the three pinned official Apple-Silicon wheels into the private CPython."""
from pathlib import Path
import hashlib, json, os, sys, urllib.request, zipfile
packages=(
 ('numpy','2.3.5','numpy-2.3.5-cp313-cp313-macosx_11_0_arm64.whl','aa5bc7c5d59d831d9773d1170acac7893ce3a5e130540605770ade83280e7188'),
 ('scipy','1.17.0','scipy-1.17.0-cp313-cp313-macosx_12_0_arm64.whl','1f9586a58039d7229ce77b52f8472c972448cded5736eaf102d5658bbac4c269'),
 ('opencv-python-headless','4.10.0.84','opencv_python_headless-4.10.0.84-cp37-abi3-macosx_11_0_arm64.whl','a4f4bcb07d8f8a7704d9c8564c224c8b064c63f430e95b61ac0bffaa374d330e'))
sha=lambda b:hashlib.sha256(b).hexdigest()
def run(root,cache):
 site=root/'lib/python3.13/site-packages'
 if not site.is_dir():raise ValueError('missing private CPython site-packages')
 for project,v,name,digest in packages:
  p=cache/name
  if not p.is_file() or sha(p.read_bytes())!=digest:
   meta=json.load(urllib.request.urlopen(f'https://pypi.org/pypi/{project}/{v}/json',timeout=30))
   row=next(x for x in meta['urls'] if x['filename']==name and x['digests']['sha256']==digest and not x['yanked'])
   if not row['url'].startswith('https://files.pythonhosted.org/'):raise ValueError('non-PyPI wheel')
   data=urllib.request.urlopen(row['url'],timeout=120).read()
   if sha(data)!=digest or len(data)!=row['size']:raise ValueError('wheel checksum mismatch')
   staged=p.with_suffix('.part');staged.write_bytes(data);os.replace(staged,p)
  with zipfile.ZipFile(p) as z:
   if any(Path(n).is_absolute() or '..' in Path(n).parts or '.data/' in n for n in z.namelist()):
    raise ValueError('unexpected wheel member')
   z.extractall(site)
if __name__=='__main__':run(Path(sys.argv[1]),Path(sys.argv[2]))

