"""Remote presets are data only. Never import or execute a downloaded script."""
import hashlib
import json
import os
import re
import sys
import threading
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import Request, urlopen

from .generation import write_atomic
from . import style_gallery

BRANCH = 'resources'
REMOTE = f'https://raw.githubusercontent.com/LANMIN-X/Codex-PixFlow/{BRANCH}/'
# Older applications continue reading resources/workflows.json. That file
# must not receive the new schema or versions of the new collection.
WORKFLOW_REMOTE = 'workflows-pixflow-general-2.json'
MAX_IMAGE = 2 * 1024 * 1024
CACHE = (Path(os.environ['FLOW_DATA']) if 'FLOW_DATA' in os.environ else
         Path.home() / ('Library/Caches' if sys.platform == 'darwin' else '.cache') / 'Codex PixFlow') / 'presets'
LOCAL_PREVIEWS = (Path(os.environ['FLOW_DATA']) if 'FLOW_DATA' in os.environ else
                  Path.home() / ('Library/Application Support' if sys.platform == 'darwin' else '.local/share')
                  / 'Codex PixFlow') / 'Vane Local Previews'
MAX_LOCAL_PREVIEW = 8 * 1024 * 1024
PREVIEW_HASH = re.compile(r'[a-f0-9]{64}')


def library_filename(name):
    return WORKFLOW_REMOTE if name == 'workflows' else style_gallery.FILENAME


def remote_size(name):
    if name == 'catalog':
        # The source size is available once the user opts in and the directory is fetched.
        return 0
    if name not in LIBRARIES:
        raise ValueError('未知的内置库')
    with urlopen(Request(REMOTE + library_filename(name), method='HEAD'), timeout=5) as response:
        return int(response.headers.get('Content-Length', 0))


def download(path, limit, progress=None):
    url = REMOTE + path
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
    if type(obj.get('originalOnly', False)) is not bool:
        raise ValueError('风格预览策略无效')
    categories = obj.get('categories')
    if categories is not None and (not isinstance(categories, list) or
            not 1 <= len(categories) <= 64 or
            not all(isinstance(k, str) and k.strip() and len(k) <= 24 for k in categories) or
            len(set(categories)) != len(categories) or
            set(categories) & {'全部', '最近使用', '收藏'}):
        raise ValueError('风格分类无效')
    names = {'自定义'}
    for item in items:
        if not isinstance(item, dict) or not all(isinstance(item.get(k), str) and item[k].strip()
                                                for k in ('kind', 'group', 'name', 'text', 'image')):
            raise ValueError('预设字段不完整')
        if item['name'] in names or not re.fullmatch('[a-f0-9]{64}', item['image']):
            raise ValueError('预设名称重复或图片标识无效')
        names.add(item['name'])
        if 'slot' in item and (type(item['slot']) is not int or not 1 <= item['slot'] <= 9):
            raise ValueError('预览格编号无效')
        if 'url' in item:
            if not isinstance(item['url'], str) or not isinstance(item.get('author'), str):
                raise ValueError('预设来源无效')
            url = urlparse(item['url'])
            if url.scheme != 'https' or not url.hostname:
                raise ValueError('预设来源必须使用 HTTPS')
    if categories is not None and {item['kind'] for item in items} != set(categories):
        raise ValueError('风格分类与预设不符')
    return obj


def parse_workflows(data):
    obj = parse_versioned(data)
    items = obj.get('templates')
    if not isinstance(items, list) or not 1 <= len(items) <= 1000:
        raise ValueError('工作流目录无效')
    names = set()
    flags = {'follow', 'sample', 'gif', 'nextGif', 'uiReference'}
    lists = {'refs', 'roles', 'lines', 'variants'}
    strings = {'group', 'name', 'style', 'compare', 'styleFallback', 'compareFallback', 'text', 'avoid', 'keep', 'extra', 'next',
               'format', 'alpha', 'ratio', 'recipe', 'hint', 'guide', 'recent', 'width', 'height', 'compression',
               'uiType', 'uiPlatform', 'exampleAsset', 'sourceUrl'}
    ui_platforms = {'手机 App':{'iOS','Android','微信小程序'}, '桌面 App':{'Windows','macOS'},
                    '手机网页':{'移动 Web'}, '桌面网页':{'桌面 Web'}}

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
                upper = 16 if key == 'lines' and item.get('recipe') in ('prompt-series', 'vane-series') else 8
                valid = isinstance(value, list) and 1 <= len(value) <= upper and all(map(text, value))
            elif key in flags:
                valid = isinstance(value, bool)
            else:
                valid = key in strings and text(value)
            if not valid:
                raise ValueError('工作流字段无效：' + key)
        recipe = item.get('recipe')
        series = recipe in ('prompt-series', 'vane-series')
        if recipe not in (None, 'repaint', 'expand', 'remake', 'ui-recreate', 'transfer', 'character', 'album', 'styles') and not series:
            raise ValueError('工作流类型不受支持，请更新应用')
        if 'uiReference' in item and recipe!='ui-recreate' or recipe=='ui-recreate' and 'uiType' in item:
            raise ValueError('UI 复刻模板不得叠加新设计规范')
        if ('uiType' in item and item['uiType'] not in ui_platforms or
                'uiPlatform' in item and item['uiPlatform'] not in ui_platforms.get(item.get('uiType'),())):
            raise ValueError('UI 工作流平台无效')
        if ('lines' in item) != (series or recipe in ('character', 'styles')):
            raise ValueError('工作流提示词列表无效')
        if (series or recipe in ('transfer', 'album', 'styles')) and 'text' not in item:
            raise ValueError('工作流缺少改绘要求')
        if not recipe and 'text' not in item and 'format' not in item:
            raise ValueError('工作流缺少提示词或导出格式')
        if 'exampleAsset' in item and (item['exampleAsset'] not in
                ('vane-mountain.png', 'vane-pet.png', 'vane-sticker.png') or len(item.get('refs', [])) != 1):
            raise ValueError('工作流演示图片无效')
        if 'sourceUrl' in item:
            source = urlparse(item['sourceUrl'])
            if source.scheme != 'https' or source.netloc != 'github.com' or not re.fullmatch(
                    r'/VaneAi888/vane-gpt-image-skills/blob/[0-9a-f]{40}/docs/[a-z-]+\.md', source.path):
                raise ValueError('工作流来源无效')
        if item.get('format') not in (None, 'PNG', 'JPEG', 'WebP', 'PSD') or item.get('recent') not in (None, '1', '2'):
            raise ValueError('工作流输出格式或历史数量无效')
        if any(key+'Fallback' in item and key not in item for key in ('style','compare')):
            raise ValueError('备用风格词缺少对应的风格预设')
        if (item.get('follow') and not item.get('refs')) or (item.get('compare') and not item.get('style')):
            raise ValueError('工作流缺少参考图或对照风格')
        if 'roles' in item and (len(item['roles']) != len(item.get('refs', [])) or
                                not set(item['roles']) <= {'整体', '角色', '构图', '风格', 'UI 布局'}):
            raise ValueError('工作流参考图用途无效')
    return obj


FRONTEND = Path(__file__).resolve().parents[1] / 'frontend'
BUNDLED_WORKFLOWS = FRONTEND / 'workflows.json'
BUNDLED_STYLES = FRONTEND / 'style-thumbnails'
def parse_style_gallery(data):
    return style_gallery.validate(parse(data))


LIBRARIES = {'catalog': parse_style_gallery, 'workflows': parse_workflows}
refresh_locks = {name: threading.Lock() for name in LIBRARIES}


def version(data):
    return tuple(map(int, data['version'].split('.')))


def general_workflows(data):
    # An older themed list can still be cached or served by the resource branch.
    # Ignore it as a whole even if its version is higher. Saved user graphs do
    # not use this index and are never modified by a library update.
    return not any(t.get('sourceUrl') or t.get('recipe') == 'vane-series' or
                   t['group'].strip().casefold().startswith('vane ') for t in data['templates'])


def compatible_workflows(local, incoming):
    # Old collections remain on disk but cannot restore the retired duplicate templates.
    return general_workflows(incoming) and incoming.get('collection') == local.get('collection')


def local_workflows():
    bundled = parse_workflows(BUNDLED_WORKFLOWS.read_bytes())
    try:
        local = parse_workflows((CACHE / 'workflows.json').read_bytes())
    except FileNotFoundError:
        return dict(catalog=bundled, stale=False, bundled=True)
    except (OSError, ValueError) as exc:
        return dict(catalog=bundled, stale=False, bundled=True, warning=f'已使用内置模板，无法读取工作流缓存。{exc}')
    if not compatible_workflows(bundled, local) or version(local) < version(bundled) or local == bundled:
        return dict(catalog=bundled, stale=False, bundled=True)
    return dict(catalog=local, stale=False, bundled=False)


def local_catalog():
    return style_gallery.load(CACHE, parse_style_gallery)


def current(name):
    if name == 'workflows':
        return local_workflows()['catalog']
    return local_catalog()[0]


def legacy_presets():
    # Keep the previous library untouched. Old names resolve here but do not
    # populate the new gallery, and existing saved descriptions stay verbatim.
    presets = {}
    for name in ('catalog.json', 'vane-catalog.json', 'style-catalog.json'):
        try:
            for item in parse((CACHE / name).read_bytes())['presets']:
                presets[item['name']] = item
        except (OSError, ValueError):
            continue
    return list(presets.values())


def check_update(name):
    # Compare content too, so corrections at the same version are detected.
    remote = LIBRARIES[name](download(library_filename(name), 8 * 1024 * 1024))
    if name == 'catalog':
        local, covers = local_catalog()
        compatible = True  # The remote-only parser already checks its collection.
    else:
        local = current(name)
        compatible = compatible_workflows(local, remote)
    changed = compatible and (not local or (version(remote) >= version(local) and remote != local))
    result = dict(update=remote['version'] if changed else None)
    if name == 'catalog':
        result['missing'] = len(covers) - len(style_gallery.ready_covers(CACHE, covers))
    return result


def cached(name='catalog'):
    if name == 'workflows':
        return local_workflows()
    data, covers = local_catalog()
    available = style_gallery.ready_covers(CACHE, covers)
    return dict(catalog=data, bundled=False, legacy=legacy_presets(), previews=available,
                coverCount=len(available), missing=len(covers)-len(available))


def valid_image(digest, data):
    return data[:4] == b'RIFF' and data[8:12] == b'WEBP' and hashlib.sha256(data).hexdigest() == digest


def local_preview_folders():
    return (LOCAL_PREVIEWS, LOCAL_PREVIEWS.with_name('Community Style Previews'))


def local_preview_path(digest, folder):
    if isinstance(digest, str) and PREVIEW_HASH.fullmatch(digest):
        path = folder / 'images' / (digest + '.webp')
        if not path.is_symlink():
            return path
    return None


def local_preview(digest):
    for folder in local_preview_folders():
        path = local_preview_path(digest, folder)
        if path is None:
            continue
        try:
            with path.open('rb') as stream:
                data = stream.read(MAX_LOCAL_PREVIEW + 1)
        except OSError:
            continue
        if len(data) <= MAX_LOCAL_PREVIEW and valid_image(digest, data):
            return data
    return None


def cached_image(digest):
    for folder in (BUNDLED_STYLES, CACHE):
        try:
            data = (folder / (digest + '.webp')).read_bytes()
        except FileNotFoundError:
            continue
        if valid_image(digest, data):
            return data
    return None


def image(digest):
    # Old saved styles may reuse their old local thumbnails, not reinstall the old library.
    if not re.fullmatch('[a-f0-9]{64}', digest):
        raise ValueError('预设图片标识无效')
    return cached_image(digest)


def refresh(name='catalog', progress=None):
    with refresh_locks[name]:
        on_chunk = progress
        if name == 'catalog' and progress:
            def on_chunk(done, total):
                progress(done, 0, stage='下载目录')
        data = download(library_filename(name), 8 * 1024 * 1024, on_chunk)
        catalog = LIBRARIES[name](data)
        if name == 'catalog':
            try:
                local, covers = local_catalog()
            except ValueError:
                local, covers = None, {}
            if local and version(catalog)<version(local):
                raise ValueError('线上版本较旧，已保留本地版本')
            style_gallery.install(CACHE,catalog,local,covers,len(data),write_atomic,progress)
        else:
            local = current(name)
            if not compatible_workflows(local, catalog):
                raise ValueError('线上目录属于旧工作流集合或包含已下架示范，已保留当前模板')
            if version(catalog)<version(local):
                raise ValueError('线上版本较旧，已保留本地版本')
            CACHE.mkdir(parents=True,exist_ok=True)
            write_atomic(CACHE/'workflows.json',data)
        return catalog
