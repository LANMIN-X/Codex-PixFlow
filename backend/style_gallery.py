"""Opt-in cache for style covers linked to their pinned public source files."""
import hashlib
import io
import os
import json
import re
import shutil
import subprocess
import tempfile
from pathlib import Path
from . import ImageEnvironmentRequired
from http.client import IncompleteRead
from xml.etree import ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import quote
from urllib.request import HTTPRedirectHandler, Request, build_opener

COLLECTION = 'pixflow-style-collection'
FILENAME = 'style-catalog-pixflow-3.json'
CACHE_INDEX = 'style-gallery-v1.json'
MAX_ASSET = 16 * 1024 * 1024
MAX_COVER = 8 * 1024 * 1024
MAX_SOURCE_PIXELS = 35_000_000
DIGEST = re.compile(r'[a-f0-9]{64}')
FORMATS = {'.png':'PNG', '.jpg':'JPEG', '.jpeg':'JPEG', '.webp':'WEBP', '.gif':'GIF', '.svg':'SVG'}
SOURCES = {
    'vane': ('VaneAi888/vane-gpt-image-skills/82cce89548afd91367e8a5286a2e37495ee27824/',
             ('skills/versatile-cover-designer/assets/previews/', 'previews/',
              'skills/vane-pet-new-year-portrait/assets/', 'skills/wechat-red-packet-cover/assets/style-gallery/')),
    'xianyu': ('xianyu110/awesome-gpt-images-2.6/a17dfec89e1ef8e1c15c67405fc606bff422f3b6/',
               ('docs/gallery/assets/media/',)),
    'boost': ('ai-boost/awesome-image-video-prompts/093bb86151b692b9801a3261c01342bd22c38080/',
              ('previews/',)),
}


def sha(data):
    return hashlib.sha256(data).hexdigest()


def is_digest(key):
    return isinstance(key, str) and DIGEST.fullmatch(key) is not None


def origin(asset):
    path = asset.get('path')
    source = asset.get('source')
    if not isinstance(source, str) or source not in SOURCES:
        raise ValueError('封面来源未获支持')
    base, prefixes = SOURCES[source]
    if (not isinstance(path, str) or len(path) > 300 or
            not any(path.startswith(prefix) for prefix in prefixes) or
            any(s in ('', '.', '..') for s in path.split('/')) or
            any(ord(c) < 32 or c in '\\%?#' for c in path) or
            '.' + path.rsplit('.', 1)[-1].lower() not in FORMATS):
        raise ValueError('原图路径无效')
    if path.lower().endswith('.svg') and (source!='xianyu' or len(path)>200):
        raise ValueError('未核对的矢量原图来源')
    return 'https://raw.githubusercontent.com/' + base + quote(path, safe='/')


def validate(data):
    if (data.get('collection') != COLLECTION or type(data.get('gallerySchema')) is not int or
            data['gallerySchema'] != 1 or data.get('originalOnly') is not True):
        raise ValueError('风格库格式不兼容，未替换现有预设')
    assets = data.get('assets')
    if not isinstance(assets, dict) or len(assets) > 600 or len(data['presets']) > 1000:
        raise ValueError('风格封面清单无效')
    total = 0
    for digest, asset in assets.items():
        if not is_digest(digest) or not isinstance(asset, dict) or set(asset) != {'source','path','bytes','size','frames'}:
            raise ValueError('风格封面清单无效')
        origin(asset)
        size, frames, length = asset['size'], asset['frames'], asset['bytes']
        if (not isinstance(size, list) or len(size) != 2 or
                not all(type(x) is int and 1 <= x <= 4096 for x in size) or
                type(frames) is not int or not 1 <= frames <= 80 or size[0]*size[1]*frames > MAX_SOURCE_PIXELS or
                type(length) is not int or not 1 <= length <= MAX_ASSET):
            raise ValueError('原图尺寸或大小超出限制')
        total += length
    if total > 160 * 1024 * 1024:
        raise ValueError('风格封面下载量超出限制')
    used, ids = set(), set()
    for item in data['presets']:
        item_id = item['image']
        if item_id in ids:
            raise ValueError('风格封面标识重复')
        ids.add(item_id)
        if 'cover' not in item:
            continue
        cover = item['cover']
        if (not isinstance(cover, dict) or not {'asset'} <= cover.keys() <= {'asset','crop'} or
                not is_digest(cover['asset']) or cover['asset'] not in assets):
            raise ValueError('风格未对应原图')
        used.add(cover['asset'])
        if 'crop' in cover:
            box = cover['crop']
            if not isinstance(box, list) or len(box) != 4 or not all(type(x) is int for x in box):
                raise ValueError('原图裁切区域无效')
            x,y,X,Y = box
            w,h = assets[cover['asset']]['size']
            if not (0 <= x < X <= w and 0 <= y < Y <= h):
                raise ValueError('原图裁切区域无效')
    if used != assets.keys():
        raise ValueError('风格库含未使用原图')
    return data


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise ValueError('原图地址已跳转')


def download(asset, digest):
    url = origin(asset)
    req = Request(url, headers={'User-Agent':'Codex PixFlow style library'})
    limit = asset['bytes']
    opener = build_opener(NoRedirect())
    for attempt in range(2):
        with opener.open(req, timeout=15) as response:
            if response.geturl() != url:
                raise ValueError('原图地址已更改')
            declared = response.headers.get('Content-Length')
            if declared and int(declared) != limit:
                raise ValueError('原图大小与目录不符')
            try:
                data = response.read(limit+1)
            except IncompleteRead as exc:
                data = exc.partial
        if len(data)<limit and not attempt:
            continue  # A broken transfer can retry the same pinned source once.
        if len(data)!=limit or sha(data)!=digest:
            raise ValueError('原图校验失败')
        return data


def webp(data):
    return data[:4] == b'RIFF' and data[8:12] == b'WEBP'


def cover_path(cache, digest):
    return cache / 'style-covers-v1' / (digest + '.webp')


def image(cache, digest):
    if not is_digest(digest):
        return None
    p = cover_path(cache, digest)
    if p.is_symlink():
        return None
    try:
        with p.open('rb') as f:
            data = f.read(MAX_COVER + 1)
    except OSError:
        return None
    return data if len(data) <= MAX_COVER and webp(data) and sha(data) == digest else None


def entries(data):
    return {p['image']:p['cover'] for p in data['presets'] if 'cover' in p} if data else {}


def load(cache, parse):
    try:
        stored = json.loads((cache / CACHE_INDEX).read_bytes())
    except FileNotFoundError:
        return None, {}
    if not isinstance(stored, dict) or not isinstance(stored.get('covers'), dict):
        raise ValueError('风格库缓存格式无效，请重新下载')
    data = parse(json.dumps(stored.get('catalog')))
    covers = stored['covers']
    if set(covers) != entries(data).keys() or not all(map(is_digest, covers.values())):
        raise ValueError('风格库封面缓存无效，请重新下载')
    return data, covers


def ready_covers(cache, covers):
    good = {digest for digest in set(covers.values()) if image(cache,digest) is not None}
    return {key:digest for key,digest in covers.items() if digest in good}


def raster_svg(data,size):
    # Only static geometry from pinned case media; no scripts, styles or linked files.
    ns='{http://www.w3.org/2000/svg}'
    attrs={'id','viewBox','width','height','d','fill','fill-rule','cx','cy','r'}
    if len(data)>64*1024 or b'<!' in data or b'<?' in data.lstrip()[1:]:
        raise ValueError('不支持此矢量封面')
    doc=ET.fromstring(data)
    if (doc.tag!=ns+'svg' or any(
            x.tag not in {ns+k for k in ('svg','g','path','circle','title','desc')} or
            not x.attrib.keys()<=attrs or any('url(' in v.casefold() for v in x.attrib.values())
            for x in doc.iter()) or
            [doc.get('width'),doc.get('height')]!=list(map(str,size))):
        raise ValueError('矢量封面不是静态图形或尺寸不符')
    if os.name == 'nt':
        try:
            from resvg_py import svg_to_bytes
        except (ImportError,OSError) as exc:
            raise ImageEnvironmentRequired('矢量封面需要 SVG 图像组件，请修复 Python 环境') from exc
        return svg_to_bytes(svg_string=data.decode('utf-8'), skip_system_fonts=True)
    with tempfile.TemporaryDirectory() as d:
        source=Path(d)/'cover.svg'
        output=Path(d)/'cover.png'
        source.write_bytes(data)
        if Path('/usr/bin/sips').is_file():
            args=['/usr/bin/sips','-s','format','png',str(source),'--out',str(output)]
        elif binpath:=shutil.which('rsvg-convert'):
            args=[binpath,str(source),'-o',str(output)]
        else:
            raise ValueError('矢量封面需要 macOS 或 rsvg-convert')
        try:
            subprocess.run(args,check=True,capture_output=True,timeout=10)
        except (subprocess.SubprocessError,OSError) as exc:
            raise ValueError('无法读取矢量封面') from exc
        return output.read_bytes()


def prepare(digest, asset, group):
    # Use the existing Pillow dependency, not a third-party image service.
    try:
        from PIL import Image, ImageOps, ImageSequence
    except (ImportError,OSError) as exc:
        raise ImageEnvironmentRequired('下载原图封面需要图像组件，请先下载依赖') from exc
    data = download(asset,digest)
    fmt=FORMATS['.'+asset['path'].rsplit('.',1)[1].lower()]
    if fmt=='SVG':
        data=raster_svg(data,asset['size'])
        fmt='PNG'
    with Image.open(io.BytesIO(data)) as source:
        if (source.format != fmt or
                list(source.size) != asset['size'] or getattr(source,'n_frames',1) != asset['frames']):
            raise ValueError('原图格式或尺寸与清单不符')
        if source.format=='WEBP' and asset['frames']==1 and all('crop' not in spec for _,spec in group):
            return {key:data for key,_ in group}
        icc, loop = source.info.get('icc_profile'), source.info.get('loop',0)
        durations, decoded = [], []
        for f in ImageSequence.Iterator(source):
            durations.append(f.info.get('duration',0))
            im = ImageOps.exif_transpose(f) if asset['frames']==1 else f
            decoded.append(im.convert('RGBA' if 'A' in im.mode or 'transparency' in im.info else 'RGB'))
    result = {}
    for key, spec in group:
        frames = [im.crop(spec['crop']) for im in decoded] if 'crop' in spec else decoded
        out = io.BytesIO()
        options = dict(icc_profile=icc) if icc else {}
        if len(frames)>1:
            options.update(save_all=True, append_images=frames[1:], duration=durations, loop=loop)
        frames[0].save(out,'WEBP',lossless=True,method=2,exact=True,**options)
        result[key] = out.getvalue()
    return result


def install(cache, data, old, old_covers, received, write_atomic, progress=None):
    desired=entries(data)
    source_files=data['assets']
    before=entries(old)
    covers={k:v for k,v in ready_covers(cache,old_covers).items()
            if k in desired and before[k]==desired[k]}
    groups={}
    for key,spec in desired.items():
        if key not in covers:
            groups.setdefault(spec['asset'],[]).append((key,spec))
    keys=list(groups)
    total=received+sum(source_files[k]['bytes'] for k in keys)
    def report():
        if progress: progress(received,total,images=len(covers),count=len(desired),stage='下载原图封面')
    report()
    if groups:
        (cache/'style-covers-v1').mkdir(parents=True,exist_ok=True)
        with ThreadPoolExecutor(max_workers=5) as executor:
            # Pause or cancel stops new batches; at most five public requests are ever in flight.
            for offset in range(0,len(keys),5):
                batch=keys[offset:offset+5]
                futures={k:executor.submit(prepare,k,source_files[k],groups[k]) for k in batch}
                for k in batch:
                    try:
                        rendered=futures[k].result()
                    except ImageEnvironmentRequired:
                        raise
                    except (OSError,ValueError) as exc:
                        raise ValueError('对应原图未下载完整，未更换风格库：'+str(exc)) from exc
                    if rendered.keys() != {key for key,_ in groups[k]}:
                        raise ValueError('封面生成不完整，未更换风格库')
                    for key, buf in rendered.items():
                        if len(buf)>MAX_COVER or not webp(buf):
                            raise ValueError('原图封面编码错误，未更换风格库')
                        digest=sha(buf)
                        write_atomic(cover_path(cache,digest),buf)
                        covers[key]=digest
                    received+=source_files[k]['bytes']
                    report()
    # Only switch the index after every declared original was retrieved and verified.
    cache.mkdir(parents=True,exist_ok=True)
    write_atomic(cache/CACHE_INDEX,json.dumps(dict(catalog=data,covers=covers),ensure_ascii=False).encode())
