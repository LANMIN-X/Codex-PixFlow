"""Exercise the desktop queue using complete real returns, without opening the user's canvas or submitting any generation."""
import argparse, hashlib, json, os, pathlib, re, subprocess, sys, time, uuid
from urllib.request import Request, urlopen
P=pathlib.Path
def main():
 p=argparse.ArgumentParser();p.add_argument('resources',type=P);p.add_argument('staged_input',type=P);p.add_argument('scratch',type=P);p.add_argument('--off',action='store_true');p.add_argument('--timeout-seconds',type=int,default=300);p.add_argument('--legacy-resources',type=P,help='Use the actual 0.6.3 checkpoint writer in this isolated test');a=p.parse_args()
 app=a.resources.resolve();inp=a.staged_input.resolve();root=a.scratch.resolve();root.mkdir();data=root/'data';data.mkdir();home=root/'isolated-home';home.mkdir()
 sys.path.insert(0,str(app));env=dict(os.environ,HOME=str(home),FLOW_DATA=str(data),CODEX_HOME=str(home/'codex'),PORT='0',NO_BROWSER='1',PYTHONPATH='/nonexistent',PYTHONHOME='/nonexistent')
 fake=root/'no-generator';fake.write_text('#!/bin/sh\nprintf "%s\\n" "$1" >> "'+str(root/'cli-calls')+'"\nexit 77\n');fake.chmod(0o700);env['FLOW_CODEX']=str(fake)
 from backend import resolution,resolution_checkpoint
 man=json.loads((inp/'input.json').read_text());orig=(inp/man['source']['file']).read_bytes();source=resolution.read_image(orig);grid,boxes=resolution.split_boxes(source.size,len(man['tiles']))
 assert list(grid)==man['grid'];jid=uuid.uuid4().hex
 cfg=dict(tiles=len(boxes),neighborGuide=True)
 if a.off:cfg['focusProtection']=False
 req=dict(prompt='离线验收（所有原始回片已收齐）',alpha=False,resolution=cfg)
 if a.legacy_resources:
  import importlib.util
  old=a.legacy_resources.resolve()/'backend';spec=importlib.util.spec_from_file_location('legacy_backend',old/'__init__.py',submodule_search_locations=[str(old)])
  pkg=importlib.util.module_from_spec(spec);sys.modules[spec.name]=pkg;spec.loader.exec_module(pkg)
  resolution_checkpoint=importlib.import_module('legacy_backend.resolution_checkpoint')
 cp=resolution_checkpoint.Checkpoints(data);saved=cp.start(jid,req,orig,source.size,grid);blocks=[]
 if a.legacy_resources:assert saved['algorithm']=='tiled-edits-v3' and 'focusProtection' not in saved
 for i,(row,box) in enumerate(zip(man['tiles'],boxes,strict=True)):
  raw=(inp/row['file']).read_bytes();assert hashlib.sha256(raw).hexdigest()==row['sha256']
  f,crop=resolution.edit_frame(source,box);assert row['inputFrameOrigin']==[box[0]-crop[0],box[1]-crop[1]] and row['inputFrameSize']==list(f.size),(i,box,row)
  y,x=divmod(i,grid[0]);b=dict(accepted=True,placement='grid',reason='离线归档按真实编辑裁框重合成',side=f'{y+1} 行 {x+1} 列',returnedSize=row['returnedSize'],selectedAttempt=1,attempts=[dict(number=1,state='usable',placement='grid',issues=[])])
  cp.accept(saved,i,raw,b);blocks.append(b)
 job=dict(id=jid,time=1,folder=str(data),state='error',msg='离线验收：已收齐原片',prompt=req['prompt'],alpha=False,resolution=dict(tiles=len(boxes),grid=list(grid),sourceSize=list(source.size),blocks=blocks,neighborGuide=True,focusProtection=not a.off))
 if a.legacy_resources:job['resolution'].pop('focusProtection')
 (data/(jid+'.json')).write_text(json.dumps(job))
 python=app/'runtime/bin/python3'
 with (root/'server.log').open('w') as log:
  sp=subprocess.Popen([str(python),'-EsB','server.py','--desktop'],cwd=app,env=env,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=log)
  try:
   url=sp.stdout.readline().decode().strip();assert re.fullmatch(r'http://127\.0\.0\.1:\d+',url)
   def api(path,body=None):
    req=Request(url+'/'+path,data=json.dumps(body).encode() if body is not None else None,headers={'Origin':url,'Content-Type':'application/json'});return json.load(urlopen(req,timeout=12))
   row=next(q for q in api('jobs/'+jid)['items'] if q.get('id')==jid);assert row['resolutionResume']['remaining']==row['resolutionResume']['maxCalls']==0
   resumed=api('resolution/resume',dict(id=jid,remaining=0,maxCalls=0,revision=row['resolutionResumeRevision']));assert resumed['accepted']==len(boxes)
   deadline=time.monotonic()+a.timeout_seconds;peak_kib=0;peak_cpu=0.;sample_count=0
   while time.monotonic()<deadline:
    # Server plus its direct image worker. The caller is only test harness, not part of the app.
    kids=subprocess.run(['/usr/bin/pgrep','-P',str(sp.pid),'-f','backend[.]v7[.]runner import main'],capture_output=True,text=True).stdout.split()
    mem=subprocess.run(['/bin/ps','-p',','.join([str(sp.pid),*kids]),'-o','rss=,pcpu='],capture_output=True,text=True)
    if mem.returncode==0:
     vals=[line.split() for line in mem.stdout.splitlines() if line.strip()];peak_kib=max(peak_kib,sum(int(row[0]) for row in vals));peak_cpu=max(peak_cpu,sum(float(row[1]) for row in vals));sample_count+=1
    j=next(q for q in api('jobs/'+jid)['items'] if q.get('id')==jid)
    if j['state'] not in ('waiting','running'):break
    time.sleep(.3)
   assert j['state']=='done',j.get('msg');r=j['resolution']
   if a.legacy_resources:assert 'assemblyMethod' not in r and isinstance(r.get('localSeamMatches'),int)
   else:assert r['assemblyMethod']=='v7' and r['focusProtection']==(not a.off)
   outdir=data/'重构原片'/jid;archive=json.loads((outdir/'拼接说明.json').read_text());assert archive['status']=='complete' and len(archive['tiles'])==len(boxes)
   assert all(q['finalPlacement']['kind'] in (('registered','grid') if a.legacy_resources else ('v7',)) and hashlib.sha256((outdir/q['file']).read_bytes()).hexdigest()==q['sha256'] for q in archive['tiles'])
   out=data/j['image'];assert out.is_file() and archive['output']['sha256']==hashlib.sha256(out.read_bytes()).hexdigest()
   if a.legacy_resources:
    from PIL import ImageChops
    oldres=importlib.import_module('legacy_backend.resolution')
    pieces=[]
    for q in archive['tiles']:
     v=q['finalPlacement'];im=oldres.read_image((outdir/q['file']).read_bytes())
     pieces.append(oldres.Tile(im,tuple(v['sourceBounds']),v['pixelsPerSourcePixel'],tuple(v['returnedOrigin']),tuple(v['sourceShift'])))
    legacy_img,legacy_meta,_,_=oldres.stitch(pieces,pieces,source.size,grid,edge_aware=True,local_alignment=True)
    assert ImageChops.difference(legacy_img,oldres.read_image(out.read_bytes())).getbbox() is None
    assert not (outdir/'V7合成报告.json').exists() and saved['algorithm']==archive['algorithm']
   calls=(root/'cli-calls').read_text() if (root/'cli-calls').exists() else ''
   assert 'exec' not in calls.splitlines(),calls
   receipt=dict(app=api('status')['appVersion'],build=api('status').get('appBuild'),engine=api('status').get('strictResolutionEngine'),createdWithCheckpoint=saved['algorithm'],peakSampledServerAndWorkersKiB=peak_kib,peakSampledServerAndWorkersCPUPercent=peak_cpu,samples=sample_count,id=jid,image=str(out),archive=str(outdir),sha256=archive['output']['sha256'],maxCalls=resumed['maxCalls'],accepted=resumed['accepted'],realGenerationCalls=0,**{k:r.get(k) for k in ('assemblyMethod','outputSize','focusProtection','focusTriggered','focusSourceFraction','focusSourceWeighted','assemblySeconds','assemblyWorkerPeakRSSBytes','assemblyWorkerCPUSeconds','assemblyPhaseSeconds','assemblyRegistrationWorkers')})
   (root/'receipt.json').write_text(json.dumps(receipt,ensure_ascii=False,indent=1));print(json.dumps(receipt,ensure_ascii=False))
  finally:
   if sp.poll() is None:sp.stdin.close();sp.wait(timeout=15)
if __name__=='__main__':main()

