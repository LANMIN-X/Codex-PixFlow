"""Remote presets are data only. Never import or execute a downloaded script."""
import hashlib
import json
import os
import re
import sys
import threading
import time
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import urlopen

from generation import write_atomic

REMOTE = 'https://raw.githubusercontent.com/LANMIN-X/Codex-PixFlow/presets/'
CACHE = (Path(os.environ['FLOW_DATA']) if 'FLOW_DATA' in os.environ else
         Path.home() / ('Library/Caches' if sys.platform == 'darwin' else '.cache') / 'Codex PixFlow') / 'presets'
INDEX = CACHE / 'catalog.json'
refresh_lock = threading.Lock()
image_slots = threading.BoundedSemaphore(5)


def download(path, limit):
    with urlopen(REMOTE + path, timeout=18) as response:
        if urlparse(response.geturl()).scheme != 'https':
            raise ValueError('预设下载地址不安全')
        data = response.read(limit + 1)
    if len(data) > limit:
        raise ValueError('预设文件过大')
    return data


def parse(data):
    obj = json.loads(data)
    if not isinstance(obj, dict) or not re.fullmatch(r'\d{1,6}\.\d{1,6}\.\d{1,6}', str(obj.get('version'))):
        raise ValueError('预设库版本无效')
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


def cached():
    try:
        data = INDEX.read_bytes()
        return dict(catalog=parse(data), stale=time.time() - INDEX.stat().st_mtime >= 86400)
    except FileNotFoundError:
        return dict(catalog=None, stale=True)


def refresh():
    with refresh_lock:
        data = download('catalog.json', 8 * 1024 * 1024)
        catalog = parse(data)
        CACHE.mkdir(parents=True, exist_ok=True)
        write_atomic(INDEX, data)
        return catalog


def image(digest):
    if not re.fullmatch('[a-f0-9]{64}', digest):
        raise ValueError('预设图片标识无效')
    path = CACHE / (digest + '.webp')
    with image_slots:
        if path.is_file():
            data = path.read_bytes()
            if hashlib.sha256(data).hexdigest() == digest:
                return data
        data = download('styles/' + path.name, 2 * 1024 * 1024)
        if data[:4] != b'RIFF' or data[8:12] != b'WEBP' or hashlib.sha256(data).hexdigest() != digest:
            raise ValueError('预设图片校验失败')
        CACHE.mkdir(parents=True, exist_ok=True)
        write_atomic(path, data)
        return data
