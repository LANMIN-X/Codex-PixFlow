"""Join staged model originals with the bundled V7 worker, without consuming a model call."""
import hashlib, json, math, os, shutil, subprocess, sys, tempfile, threading, time
from pathlib import Path

_SLOT=threading.Semaphore(1)
from . import ImageEnvironmentRequired, runtime_entry
from . import v7_budget as budget
ENGINE=budget.VERSION
class Unsupported(Exception): pass
class Cancelled(Exception): pass

_PROBE_LOCK=threading.Lock()
_PROBE_OK=False

def runtime_reason(*,refresh=False):
    """Check the actual private interpreter, not just import specs: a broken .so must be detected *before* a paid request."""
    global _PROBE_OK
    with _PROBE_LOCK:
        if _PROBE_OK and not refresh:return None
        _PROBE_OK=False
        try:
            env={**os.environ,'OPENBLAS_NUM_THREADS':'1','OMP_NUM_THREADS':'1','VECLIB_MAXIMUM_THREADS':'1'}
            test=subprocess.run(runtime_entry.child_args('imports'),env=env,stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=15)
            if test.returncode==0:
                _PROBE_OK=True;return None
        except (OSError,subprocess.TimeoutExpired) as exc:
            raise ValueError('无法完成 V7 组件检查，请重试') from exc
        return 'V7 图像组件未就绪，请打开「管理内置库 → Python 环境」'

def preflight(size,count):
    from . import resolution
    if (not isinstance(size,(tuple,list)) or len(size)!=2 or any(type(v) is not int or not 1<=v<=12000 for v in size)
            or type(count) is not int or count not in resolution.TILE_COUNTS):
        raise ValueError('原图尺寸或块数无效')
    def assess(n):
        grid,boxes=resolution.split_boxes(size,n)
        frames=[resolution.edit_frame_geometry(size,b) for b in boxes]
        reasons=[budget.shape_reason(size,f) for f in frames]
        return grid,frames,next((r for r in reasons if r),None)
    grid,frames,why=assess(count);choices=[]
    if why and size[0]*size[1]<=budget.SOURCE_PIXELS:
        for n in resolution.TILE_COUNTS:
            if n==count:continue
            try:possible=not assess(n)[2]
            except ValueError:possible=False
            if possible:choices.append(n)
    # Disk is a living precondition; check again before any paid call and at assembly time.
    # Conservative upper bound: staged inputs, source / 2x guides, field files, output-space
    # bands including overlap, native RGB and final reports. A rolling stripe occupies RAM.
    area=size[0]*size[1]
    shape_area=sum(min(size[0],f[2])*min(size[1],f[3]) for f in frames)
    reserve=180_000_000+shape_area*64+min(budget.OUTPUT_PIXELS*max(1,shape_area/area),budget.RAW_TOTAL)*24
    runtime_missing=False
    if not why:
        if shutil.disk_usage(tempfile.gettempdir()).free < reserve:why='临时磁盘空间不足（需约 %.1f GiB）'%(reserve/(1024**3))
        else:
            why=runtime_reason()
            runtime_missing=bool(why)
    return dict(eligible=not bool(why),reason=why,runtimeMissing=runtime_missing,grid=list(grid),compatibleCounts=choices,
                minReturnSize=list(frames[0][2:]),scratchBudgetBytes=math.ceil(reserve))

def stage(archive, dest, protection):
    """Read verified immutable originals via the already-open archive directory descriptor."""
    from . import resolution_archive as ra, resolution_checkpoint as cp
    if len(archive.entries)!=archive.base['tileCount']:raise ValueError('全部原片收齐后才能运行 V7')
    def freeze(row,name):
        data=ra._read(archive.fd,row['file'],cp.MAX_BLOB)
        if len(data)!=row['bytes'] or hashlib.sha256(data).hexdigest()!=row['sha256']:
            raise ra.ArchiveError('已保存的原片与校验记录不符，停止合成')
        (dest/name).write_bytes(data)
        return dict(file=name,sha256=row['sha256'])
    src=archive.base['source']; source=dict(freeze(src,'source'),size=src['size'])
    rows=[]
    for i,r in enumerate(archive.entries):
        rows.append(dict(freeze(r,f'{i:02}.blob'),**{k:r[k] for k in ('row','column','inputFrameOrigin','inputFrameSize','returnedSize')}))
    (dest/'input.json').write_text(json.dumps(dict(source=source,tiles=rows,grid=archive.base['grid'],focusProtection=protection)))

def assemble(archive, protection, cancelled=lambda:False):
    from . import resolution_archive as ra, resolution
    import importlib.util
    if any(importlib.util.find_spec(k) is None for k in ("numpy","scipy","cv2","PIL")):
        raise Unsupported("当前运行时缺少智能拼合组件")
    from PIL import Image
    while not _SLOT.acquire(timeout=.3):
        if cancelled():raise Cancelled()
    try:
        with tempfile.TemporaryDirectory(prefix='pixflow-v7-') as tmp:
            root=Path(tmp); inp=root/'input';out=root/'output';inp.mkdir();out.mkdir()
            plan=preflight(archive.base['source']['size'],archive.base['tileCount'])
            if not plan['eligible']:raise Unsupported(plan['reason'])
            if shutil.disk_usage(root).free < plan['scratchBudgetBytes']+sum(r['bytes'] for r in archive.entries):
                raise Unsupported('临时磁盘空间不足，已保留原始回片')
            if cancelled():raise Cancelled()
            stage(archive,inp,protection)
            # The package root is supplied by this installed module, never by a job or user file.
            env={**os.environ,'OPENBLAS_NUM_THREADS':'1','OMP_NUM_THREADS':'1','VECLIB_MAXIMUM_THREADS':'1','MKL_NUM_THREADS':'1','TMPDIR':str(root)}
            log=root/'worker.log'
            with log.open('wb') as output:
                p=subprocess.Popen(runtime_entry.child_args('v7', str(inp), str(out)),
                                   cwd=root,env=env,stdout=output,stderr=output,stdin=subprocess.DEVNULL)
                try:
                    while p.poll() is None:
                        if cancelled():raise Cancelled()
                        time.sleep(.15)
                finally:
                    if p.poll() is None:
                        p.terminate()
                        try:p.wait(timeout=3)
                        except subprocess.TimeoutExpired:p.kill();p.wait()
            if p.returncode==82 and (out/'unsupported.txt').is_file():raise Unsupported((out/'unsupported.txt').read_text()[:160])
            if p.returncode:
                tail=log.read_bytes()[-3000:].decode(errors='replace').splitlines()
                reason=(tail[-1].split(':',1)[0][:65] if tail else f'退出码 {p.returncode}')
                raise ValueError(f'V7 本机合成未完成（{reason}）；已收到的原片保留，不需重新生图')
            meta=json.loads((out/'report.json').read_text())
            if meta['algorithm']!=ENGINE or meta['noSamplePixels']!=0 or meta['inputs']!=[r['sha256'] for r in archive.entries]:
                raise ValueError('V7 输出覆盖或原片校验未通过')
            with Image.open(out/'full.png') as f:
                if f.size!=tuple(meta['outputSize']) or f.mode!='RGB':raise ValueError('V7 输出尺寸无效')
                image=f.copy()
            files={}
            for en,cn in [('source-alpha.png','虚焦-原图权重.png'),('protected-region.png','虚焦-保护区域.png'),('actual-native-owner.png','虚焦-供片来源.png')]:
                path=out/en
                if path.is_file():
                    blob=path.read_bytes();ra._immutable(archive.fd,cn,blob);files[en]=cn
            if meta['protection']['eligible'] and len(files)!=3:raise ValueError('虚焦保护缺少来源掩码')
            # Timings are deliberately outside the immutable input manifest.
            record={**meta,'masks':files};record.pop('seconds',None);record.pop('maxRSS',None);record.pop('phaseSeconds',None);record.pop('workerCPUSeconds',None);record.pop('workerMaxRSSBytes',None)
            ra._write(archive.fd,'V7合成报告.json',(json.dumps(record,ensure_ascii=False,indent=1,allow_nan=False)+'\n').encode(),replace=True)
            placements=meta['placements'];p=meta['protection'];size=meta['outputSize']
            details=dict(assemblyMethod='v7',assemblyVersion=ENGINE,resourceLimited=meta['boundedDensity'],outputSize=size,borderTrim=[0,0,0,0],
                         seamBands=resolution.seam_pairs([tuple(q['outputBounds']) for q in placements],tuple(archive.base['grid'])),seamPaths=[],
                         focusProtection=protection,focusSourceFraction=p['fraction_any_source_alpha'],focusSourceWeighted=p['actual_source_alpha_effective_fraction'],
                         focusTriggered=p['eligible']>0,assemblySeconds=meta['seconds'],v7Placements=placements,
                         assemblyWorkerPeakRSSBytes=meta['workerMaxRSSBytes'],assemblyWorkerCPUSeconds=meta['workerCPUSeconds'],
                         assemblyPhaseSeconds=meta['phaseSeconds'],assemblyRegistrationWorkers=meta['registrationWorkers'])
            # seam_pairs is a generator of internal (i,j,rect,axis) tuples; user overlay expects rectangles.
            details['seamBands']=[[axis,*rect] for _,_,axis,rect in details['seamBands']]
            return image,details
    finally:_SLOT.release()


def source_header_size(original):
    """Small, orientation-aware upfront check. The queue still decodes and authenticates the full picture before any generation."""
    import io
    from PIL import Image
    try:
        with Image.open(io.BytesIO(original),formats=('PNG','JPEG','WEBP')) as im:
            if getattr(im,'n_frames',1)!=1:raise ValueError('重构只支持静态图片，未提交生图')
            w,h=im.size
            return (h,w) if im.getexif().get(274) in (5,6,7,8) else (w,h)
    except (OSError,Image.DecompressionBombError,SyntaxError):
        raise ValueError('原图文件不可读，未提交生图') from None

def require_plan(size,count):
    p=preflight(size,count)
    if p.get('runtimeMissing'):raise ImageEnvironmentRequired(p['reason']+'。未提交任何新生图。')
    if not p['eligible']:
        suggestion=('；当前原图可用 '+ '、'.join(map(str,p['compatibleCounts']))+' 块') if p['compatibleCounts'] else ''
        raise ValueError('V7 预检未通过：'+p['reason']+suggestion+'。未提交任何新生图，不使用兼容拼合。')
    return p

def return_problem(size,frame,returned,sha,prior,*,final=False):
    why=budget.actual_reason(frame,returned)
    if why:return why
    if any(r[0]==sha for r in prior):return '不同位置回片完全相同，不能证实供片来源'
    if sum(r[1] for r in prior)+math.prod(returned)>budget.RAW_TOTAL:return '本批原始回片超过本机原生像素预算'
    if final:
        return budget.output_reason(size,min([r[2] for r in prior]+[min(a/b for a,b in zip(returned,frame))]))
    return None

def accepted_state(c):
    """Verify the already-accepted native geometry before any resumed paid request."""
    from . import resolution
    sz=c['source']['size'];_,boxes=resolution.split_boxes(sz,c['tiles']);state=[]
    for i,r in enumerate(c['accepted']):
        frame=resolution.edit_frame_geometry(sz,boxes[i])[2:];ret=r['block']['returnedSize'];sha=r['sha256']
        why=return_problem(sz,frame,ret,sha,state,final=i+1==len(boxes))
        if why:raise ValueError(f'第 {i+1} 块已归档但不适合 V7：{why}。原片保留，未提交新生图，不使用兼容拼合。')
        state.append((sha,math.prod(ret),min(a/b for a,b in zip(ret,frame))))
    return state
