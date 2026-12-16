"""Remote presets are data only. Never import or execute a downloaded script."""
import hashlib
import io
import json
import os
import re
import sys
import threading
import zipfile
from pathlib import Path
from urllib.parse import quote, urlparse
from urllib.request import Request, urlopen

from .generation import write_atomic

BRANCH = quote('资源库')
REMOTE = f'https://raw.githubusercontent.com/LANMIN-X/Codex-PixFlow/{BRANCH}/'
ARCHIVE = f'https://codeload.github.com/LANMIN-X/Codex-PixFlow/zip/refs/heads/{BRANCH}'
MAX_IMAGE = 2 * 1024 * 1024
CACHE = (Path(os.environ['FLOW_DATA']) if 'FLOW_DATA' in os.environ else
         Path.home() / ('Library/Caches' if sys.platform == 'darwin' else '.cache') / 'Codex PixFlow') / 'presets'
image_slots = threading.BoundedSemaphore(5)


def remote_size(name):
    if name == 'catalog':
        # GitHub streams the image bundle without a Content-Length.
        return 0
    if name not in LIBRARIES:
        raise ValueError('未知的内置库')
    with urlopen(Request(REMOTE + name + '.json', method='HEAD'), timeout=5) as response:
        return int(response.headers.get('Content-Length', 0))


def download(path, limit, progress=None):
    url = ARCHIVE if path == ARCHIVE else REMOTE + path
    with urlopen(url, timeout=18) as response:
        if urlparse(response.geturl()).scheme != 'https':
            raise ValueError('预设下载地址不安全')
        total = int(response.headers.get('Content-Length', 0))
        if total > limit:
            raise ValueError('预设文件过大')
        data = bytearray()
        while chunk := response.read(65536):
            data.extend(chunk)
            if len(data) > limit:
                raise ValueError('预设文件过大')
            if progress:
                progress(len(data), total)
    if total and len(data) != total:
        raise ValueError('预设文件下载不完整')
    return bytes(data)


def parse_versioned(data):
    obj = json.loads(data)
    if not isinstance(obj, dict) or not re.fullmatch(r'\d{1,6}\.\d{1,6}\.\d{1,6}', str(obj.get('version'))):
        raise ValueError('预设库版本无效')
    return obj


def parse(data):
    obj = parse_versioned(data)
    items, examples = obj.get('presets'), obj.get('examples')
    if not isinstance(items, list) or not 1 <= len(items) <= 10000 or not isinstance(examples, dict):
        raise ValueError('预设目录无效')
    if not all(isinstance(v, str) and k and v.strip() for k, v in examples.items()):
        raise ValueError('风格示例无效')
    names = {'自定义'}
    for item in items:
        if not isinstance(item, dict) or not all(isinstance(item.get(k), str) and item[k].strip()
                                                for k in ('kind', 'group', 'name', 'text', 'image')):
            raise ValueError('预设字段不完整')
        if item['name'] in names or not re.fullmatch('[a-f0-9]{64}', item['image']):
            raise ValueError('预设名称重复或图片标识无效')
        names.add(item['name'])
        if 'url' in item:
            if not isinstance(item['url'], str) or not isinstance(item.get('author'), str):
                raise ValueError('预设来源无效')
            url = urlparse(item['url'])
            if url.scheme != 'https' or not url.hostname:
                raise ValueError('预设来源必须使用 HTTPS')
    return obj


def parse_workflows(data):
    obj = parse_versioned(data)
    items = obj.get('templates')
    if not isinstance(items, list) or not 1 <= len(items) <= 1000:
        raise ValueError('工作流目录无效')
    names = set()
    flags = {'follow', 'sample', 'gif', 'nextGif'}
    lists = {'refs', 'roles', 'lines', 'variants'}
    strings = {'group', 'name', 'style', 'compare', 'text', 'avoid', 'keep', 'extra', 'next',
               'format', 'alpha', 'ratio', 'recipe', 'hint', 'guide', 'recent', 'width', 'compression'}

    def text(value):
        return isinstance(value, str) and value.strip() and len(value) <= 12000

    for item in items:
        if not isinstance(item, dict) or not all(text(item.get(k)) for k in ('name', 'group')):
            raise ValueError('工作流名称或分组无效')
        if item['name'] in names:
            raise ValueError('工作流名称重复')
        names.add(item['name'])
        for key, value in item.items():
            if key in lists:
                valid = isinstance(value, list) and 1 <= len(value) <= 8 and all(map(text, value))
            elif key in flags:
                valid = isinstance(value, bool)
            else:
                valid = key in strings and text(value)
            if not valid:
                raise ValueError('工作流字段无效：' + key)
        recipe = item.get('recipe')
        if recipe not in (None, 'repaint', 'expand', 'remake', 'transfer', 'character', 'album', 'styles'):
            raise ValueError('工作流类型不受支持，请更新应用')
        if ('lines' in item) != (recipe in ('character', 'styles')):
            raise ValueError('工作流提示词列表无效')
        if recipe in ('transfer', 'album', 'styles') and 'text' not in item:
            raise ValueError('工作流缺少改绘要求')
        if not recipe and 'text' not in item and 'format' not in item:
            raise ValueError('工作流缺少提示词或导出格式')
        if item.get('format') not in (None, 'PNG', 'JPEG', 'WebP', 'PSD') or item.get('recent') not in (None, '1', '2'):
            raise ValueError('工作流输出格式或历史数量无效')
        if (item.get('follow') and not item.get('refs')) or (item.get('compare') and not item.get('style')):
            raise ValueError('工作流缺少参考图或对照风格')
        if 'roles' in item and (len(item['roles']) != len(item.get('refs', [])) or
                                not set(item['roles']) <= {'整体', '角色', '构图', '风格', 'UI 布局'}):
            raise ValueError('工作流参考图用途无效')
    return obj


BUNDLED_WORKFLOWS = Path(__file__).resolve().parents[1] / 'frontend' / 'workflows.json'
LIBRARIES = {'catalog': parse, 'workflows': parse_workflows}
refresh_locks = {name: threading.Lock() for name in LIBRARIES}


def version(data):
    return tuple(map(int, data['version'].split('.')))


def local_workflows():
    bundled = parse_workflows(BUNDLED_WORKFLOWS.read_bytes())
    try:
        local = parse_workflows((CACHE / 'workflows.json').read_bytes())
    except FileNotFoundError:
        return dict(catalog=bundled, stale=False, bundled=True)
    except (OSError, ValueError) as exc:
        return dict(catalog=bundled, stale=False, bundled=True, warning=f'已使用内置模板，无法读取工作流缓存。{exc}')
    if version(local) < version(bundled) or local == bundled:
        return dict(catalog=bundled, stale=False, bundled=True)
    return dict(catalog=local, stale=False, bundled=False)


def current(name):
    if name == 'workflows':
        return local_workflows()['catalog']
    try:
        return parse((CACHE / 'catalog.json').read_bytes())
    except FileNotFoundError:
        return None


def check_update(name):
    # Compare content too, so corrections at the same version are detected.
    remote = LIBRARIES[name](download(name + '.json', 8 * 1024 * 1024))
    local = current(name)
    changed = not local or (version(remote) >= version(local) and remote != local)
    result = dict(update=remote['version'] if changed else None)
    if name == 'catalog':
        result['missing'] = len(missing_images(local)) if local else 0
    return result


def cached(name='catalog'):
    if name == 'workflows':
        return local_workflows()
    data = current(name)
    return dict(catalog=data, missing=len(missing_images(data)) if data else 0)


def valid_image(digest, data):
    return data[:4] == b'RIFF' and data[8:12] == b'WEBP' and hashlib.sha256(data).hexdigest() == digest


def cached_image(digest):
    try:
        data = (CACHE / (digest + '.webp')).read_bytes()
    except FileNotFoundError:
        return None
    if valid_image(digest, data):
        return data
    return None


def missing_images(data):
    return [key for key in dict.fromkeys(p['image'] for p in data['presets']) if not cached_image(key)]


def store_image(digest, data):
    if not valid_image(digest, data):
        raise ValueError('预设图片校验失败：' + digest[:12])
    CACHE.mkdir(parents=True, exist_ok=True)
    write_atomic(CACHE / (digest + '.webp'), data)


def image(digest):
    if not re.fullmatch('[a-f0-9]{64}', digest):
        raise ValueError('预设图片标识无效')
    with image_slots:
        data = cached_image(digest)
        if data is None:
            data = download('styles/' + digest + '.webp', MAX_IMAGE)
            store_image(digest, data)
        return data


def cache_images(keys, received, progress):
    # Avoid hundreds of HTTPS requests on first install. Small updates fetch only the delta.
    count = len(keys)
    def report(done, total, **details):
        if progress:
            progress(done, total, **details)

    if count <= 20:
        for index, digest in enumerate(keys):
            report(received, 0, images=index, count=count)
            received += len(image(digest))
    else:
        archive = download(ARCHIVE, 128 * 1024 * 1024,
                           lambda done, total: report(received + done, 0, stage='下载图片包'))
        received += len(archive)
        # Read only named WebP entries. Never extract repository paths to disk.
        with zipfile.ZipFile(io.BytesIO(archive)) as bundle:
            # GitHub replaces non-ASCII branch names in the archive's root directory.
            roots = {name.partition('/')[0] for name in bundle.namelist()}
            if len(roots) != 1 or roots.intersection({'', '.', '..'}):
                raise ValueError('图片包目录结构无效')
            prefix = roots.pop() + '/styles/'
            for index, digest in enumerate(keys):
                if index % 8 == 0:
                    report(received, received, images=index, count=count)
                try:
                    entry = bundle.getinfo(prefix + digest + '.webp')
                except KeyError as exc:
                    raise ValueError('图片包缺少预览图，请稍后重试：' + digest[:12]) from exc
                if entry.file_size > MAX_IMAGE:
                    raise ValueError('预设图片过大')
                store_image(digest, bundle.read(entry))
    report(received, received, images=count, count=count)


def refresh(name='catalog', progress=None):
    with refresh_locks[name]:
        filename = name + '.json'
        on_chunk = progress
        if name == 'catalog' and progress:
            def on_chunk(done, total):
                progress(done, 0, stage='下载目录')
        data = download(filename, 8 * 1024 * 1024, on_chunk)
        catalog = LIBRARIES[name](data)
        try:
            local = current(name)
        except ValueError:
            # A corrupt local index has already been reported by cached(). Allow repair.
            if name != 'catalog':
                raise
            local = None
        if local and version(catalog) < version(local):
            raise ValueError('线上版本较旧，已保留本地版本')
        if name == 'catalog':
            cache_images(missing_images(catalog), len(data), progress)
        # Publish the new index only after every referenced image has passed verification.
        CACHE.mkdir(parents=True, exist_ok=True)
        write_atomic(CACHE / filename, data)
        return catalog
