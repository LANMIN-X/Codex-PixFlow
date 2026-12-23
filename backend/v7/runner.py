"""Isolated offline assembly worker. Only authenticated, staged bytes enter the engine."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import hashlib, json, math, sys, time
from PIL import Image
from .. import resolution, v7_budget as budget
from .geom import np, g, unpack_work
from . import native as native_pixels
from . import linefit, structural, render, material, ribbons, focus_guard, focus_b

VERSION = budget.VERSION

class Unsupported(ValueError):
    pass

def load_file(root, entry):
    # Stage uses private flat names assigned by the archive, not user paths.
    name=entry['file']
    if not isinstance(name,str) or Path(name).name!=name or not name:
        raise ValueError('归档文件名异常')
    data=(root/name).read_bytes()
    if hashlib.sha256(data).hexdigest()!=entry['sha256']:
        raise ValueError('原片与已验证坐标不符')
    return resolution.read_image(data)

def run(man, root, out, workers=2, canvas=None, *, keep_pure=False):
    start=time.monotonic()
    grid=tuple(man['grid']); n=len(man['tiles'])
    if (len(grid)!=2 or any(type(k) is not int or not 1<=k<=32 for k in grid)
            or math.prod(grid)!=n or not 2<=n<=32):
        raise ValueError('分块行列与原片数量不符')
    source=load_file(root,man['source']); W,H=source.size
    if list(source.size)!=man['source']['size']:raise ValueError('归档原图尺寸不符')
    if W*H>budget.SOURCE_PIXELS:raise Unsupported('原图超过已验证的本机配准预算')
    native_cap=0; tiles=[]; seen=set()
    for i,r in enumerate(man['tiles']):
        y,x=divmod(i,grid[0]); key=r['sha256']
        if r['row']!=y+1 or r['column']!=x+1:raise ValueError('归档行列不完整')
        if key in seen:raise Unsupported('不同位置回片完全相同，不能可靠确认智能供样')
        seen.add(key)
        l,t=r['inputFrameOrigin']; w,h=r['inputFrameSize']; b=(l,t,l+w,t+h)
        why=budget.shape_reason((W,H),(l,t,w,h))
        if why:raise Unsupported(why)
        im=load_file(root,r)
        if list(im.size)!=r['returnedSize']:raise ValueError('归档回片尺寸不符')
        why=budget.actual_reason((w,h),im.size)
        if why:raise Unsupported(why)
        native_cap+=im.width*im.height
        if native_cap>budget.RAW_TOTAL:raise Unsupported('本批回片超过本机智能拼合内存预算')
        tile=native_pixels.clip(im,(l,t,w,h),(W,H));tile['sha']=key;tiles.append(tile)
    native=min(q['density'] for q in tiles)
    dens=native
    why=budget.output_reason((W,H),dens)
    if why and canvas is None:raise Unsupported(why)
    if canvas is None:
        sx=sy=0.;size=(math.floor(W*dens),math.floor(H*dens))
    else:
        # Only an offline legacy replay may request its recorded crop.
        (sx,sy,dens),size=canvas;size=tuple(size)
        if sx<0 or sy<0 or dens<=0 or min(size)<=0 or size[0]*size[1]>32_000_000 or max(size)>12000 or sx+(size[0]-1)/dens>W or sy+(size[1]-1)/dens>H:
            raise ValueError('旧成图裁窗无效')
    mp=[sx,sy,dens];pos=[]
    work=out/'work';work.mkdir()
    for i,tile in enumerate(tiles):
        l,t,r,b=tile['box'];w,h=r-l,b-t
        rect=(max(0,math.ceil((l-sx)*dens-1e-7)),max(0,math.ceil((t-sy)*dens-1e-7)),
              min(size[0],math.floor((r-sx)*dens+1e-7)),min(size[1],math.floor((b-sy)*dens+1e-7)))
        if rect[0]>=rect[2] or rect[1]>=rect[3]:raise Unsupported('回片在输出裁窗内无真实覆盖')
        pos.append(rect)
    staged=time.monotonic()
    concurrency=min(max(workers,1),1 if W*H>4_500_000 or max((t['box'][2]-t['box'][0])*(t['box'][3]-t['box'][1]) for t in tiles)>800_000 else 2)
    def register_one(i):
        tile=tiles[i];l,t,r,b=tile['box'];w,h=r-l,b-t
        # The guides are local to one donor; publish its final field before
        # dropping all transient arrays. Matching still uses full source and 2x
        # evidence, the original lattice, thresholds and math at every stage.
        np.save(work/f's-{i:02}.npy',g(np.asarray(source.crop(tile['box']))))
        np.save(work/f't-{i:02}.npy',g(np.asarray(native_pixels.preview(tile,(w,h)))))
        np.save(work/f'x2-{i:02}.npy',g(np.asarray(native_pixels.preview(tile,(2*w,2*h)))))
        unpack_work((work,'material',i));linefit.job((work,i));structural.job((work,i))
        for name in (f's-{i:02}.npy',f't-{i:02}.npy',f'x2-{i:02}.npy',f'{i:02}-lines.npz',f'{i:02}-fields.npz'):
            (work/name).unlink()
    with ThreadPoolExecutor(max_workers=concurrency) as pool:list(pool.map(register_one,range(n)))
    registered=time.monotonic()
    items,checks=render.common_weights(pos,'',tiles,mp,work,'struct',grid)
    try: full,blend=render.blend(items,pos,size,work)
    except ValueError as exc:
        if str(exc).startswith('Uncovered'):raise Unsupported('原生供样未完整覆盖，已拒绝空洞输出') from exc
        raise
    blended=time.monotonic()
    if keep_pure:full.save(out/'pure.png',compress_level=3)
    protected=man.get('focusProtection',True)
    protection={'eligible':0,'uses_original_RGB':False,'fraction_any_source_alpha':0.,'actual_source_alpha_effective_fraction':0.}
    if protected:
        dataset=material.alldata((source,tiles,mp,size,pos,work),grid)
        evidence,_,_=ribbons.calc(dataset,grid)
        full,protection=focus_guard.apply(dataset,evidence,full,items,blend['offsets'],out,focus_b.close_contact)
    full.save(out/'full.png',compress_level=3)
    if sys.platform=='win32':
        from ..windows_files import peak_rss
        cpu,peak=time.process_time(),peak_rss()
        rss=peak
    else:
        import resource
        usage=resource.getrusage(resource.RUSAGE_SELF)
        cpu,rss=usage.ru_utime+usage.ru_stime,usage.ru_maxrss
        peak=int(rss)*(1 if sys.platform=='darwin' else 1024)
    details=dict(workerCPUSeconds=round(cpu,2),workerMaxRSSBytes=peak,registrationWorkers=concurrency,phaseSeconds=dict(stage=round(staged-start,2),register=round(registered-staged,2),blend=round(blended-registered,2),guardAndWrite=round(time.monotonic()-blended,2)),algorithm=VERSION,grid=list(grid),outputSize=list(size),map=mp,
                 boundedDensity=native>dens+1e-8,coveredPixels=blend['covered'],
                 noSamplePixels=blend['no_sample_pixels'],focusProtection=protected,protection=protection,
                 placements=[{'sourceRect':list(tile['box']),'outputBounds':list(pos[i]),'nativePixelWindow':list(tile['rawWindow']),'trimmedSampleExtent':tile['extent'],'sha256':tile['sha']} for i,tile in enumerate(tiles)],
                 inputs=[x['sha'] for x in tiles],warpLimits=checks,render=blend,
                 seconds=round(time.monotonic()-start,2),maxRSS=rss)
    (out/'report.json').write_text(json.dumps(details,allow_nan=False,ensure_ascii=False))
    return details

def main():
    root,out=map(Path,sys.argv[1:3])
    try:run(json.loads((root/'input.json').read_text()),root,out)
    except Unsupported as e:
        (out/'unsupported.txt').write_text(str(e));return 82
    return 0

