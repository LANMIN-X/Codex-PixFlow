"""Fetch pinned binary wheels and validate private installations against bundled RECORDs."""
import base64
import csv
import hashlib
import io
import json
import os
from pathlib import Path
import re
import ssl
from http.client import HTTPException
from urllib.error import URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener, HTTPSHandler
import zipfile

DIRECTORY = Path(__file__).with_name('wheels')
MIRROR = 'https://mirrors.tuna.tsinghua.edu.cn/pypi/web'
BACKUP = 'https://mirrors.bfsu.edu.cn/pypi/web'
OFFICIAL = 'https://files.pythonhosted.org'
CHUNK = 256 * 1024


class Cancelled(Exception):
    pass


def sha(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


class SameHost(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        old, new = urlsplit(req.full_url), urlsplit(newurl)
        if new.scheme != 'https' or new.netloc != old.netloc:
            raise ValueError('镜像重定向超出已允许的 HTTPS 来源')
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def transfer(url, part, pkg, progress, stop, *, redirects=None):
    context = ssl.create_default_context()
    context.load_verify_locations(cafile=str(DIRECTORY / 'roots.pem'))
    opener = build_opener(redirects or SameHost(), HTTPSHandler(context=context))
    size = pkg['size']
    offset = part.stat().st_size if part.exists() else 0
    if offset == size and sha(part) == pkg['sha256']:
        return
    if offset >= size:
        part.unlink()
        offset = 0
    req = Request(url, headers={'Accept-Encoding': 'identity', 'User-Agent': 'PixFlow/1'})
    if offset:
        req.add_header('Range', f'bytes={offset}-')
    with opener.open(req, timeout=12) as response:
        if response.status == 206:
            if response.headers.get('Content-Range') != f'bytes {offset}-{size-1}/{size}':
                raise ValueError('镜像返回的续传范围不符')
        elif response.status == 200:
            offset = 0
        else:
            raise ValueError(f'镜像返回 HTTP {response.status}')
        done = offset
        with part.open('ab' if offset else 'wb') as f:
            while True:
                stop()
                block = response.read(CHUNK)
                if not block:
                    break
                done += len(block)
                if done > size:
                    raise ValueError('下载超过锁定大小')
                f.write(block)
                progress(done)
    if done != size:
        raise ValueError('下载中断，已保留续传文件')
    if sha(part) != pkg['sha256']:
        part.unlink()
        raise ValueError('下载文件的 SHA-256 不匹配')


def fetch(pkg, cache, allow_official, update, stop):
    target = cache / pkg['file']
    if target.is_file() and target.stat().st_size == pkg['size'] and sha(target) == pkg['sha256']:
        return target
    part = target.with_suffix('.whl.part')
    sources = [(MIRROR, '清华镜像'), (BACKUP, '北外镜像')]
    if allow_official:
        sources.append((OFFICIAL, 'PyPI 官方源'))
    errors = []
    for origin, label in sources:
        stop()
        def progress(done):
            update(detail=f'{label} · {pkg["file"]}', done=done, total=pkg['size'])
        progress(0)
        try:
            transfer(origin + pkg['path'], part, pkg, progress, stop)
            stop()
            os.replace(part, target)
            return target
        except (OSError, ValueError, URLError, HTTPException, EOFError) as exc:
            errors.append(f'{label} · {exc}')
    raise ValueError('。'.join(errors))


class Records:
    def __init__(self, lock):
        path = DIRECTORY / (lock['platform'] + '-records.zip')
        if sha(path) != lock['recordsSHA256']:
            raise ValueError('随包依赖清单校验失败')
        self.files = {}
        self.records = {}
        with zipfile.ZipFile(path) as archive:
            self.legacy = json.loads(archive.read('legacy.json'))
            for p in lock['packages']:
                data = archive.read(p['name'])
                entries = {}
                for name, digest, size in csv.reader(io.StringIO(data.decode())):
                    if (not re.fullmatch(r'[A-Za-z0-9_+.@/ -]+', name) or
                            any(v in ('', '.', '..') for v in name.split('/'))):
                        raise ValueError(f'依赖清单文件名无效 {name}')
                    if digest:
                        entries[name] = (digest.removeprefix('sha256='), int(size))
                    else:
                        if not name.endswith('.dist-info/RECORD'):
                            raise ValueError('缺少文件摘要')
                        entries[name] = (self.digest(data), len(data))
                        self.records[p['name']] = (name, data)
                self.files[p['name']] = entries

    @staticmethod
    def digest(data):
        return base64.urlsafe_b64encode(hashlib.sha256(data).digest()).decode().rstrip('=')

    def valid(self, name, data, expected):
        possible = (self.legacy.get(name), expected)
        return any(pair and len(data) == pair[1] and self.digest(data) == pair[0] for pair in possible)

    def install(self, pkg, dest, source, stop, wheel=False, data_dir=None, on_write=None):
        # Read only reviewed members. Global pip RECORDs and launch scripts are never run.
        from contextlib import nullcontext
        project = pkg['name']
        record, canonical = self.records[project]
        created = set()
        with zipfile.ZipFile(source) if wheel else nullcontext(None) as archive:
            for name, expected in self.files[project].items():
                stop()
                if name == record:
                    data = canonical
                elif wheel:
                    data = archive.read(name)
                else:
                    file = source / name
                    if not file.exists() and data_dir and '.data/data/' in name:
                        file = data_dir / name.split('.data/data/', 1)[1]
                    if not file.is_file() or file.is_symlink():
                        raise ValueError(f'{project} 缺少 {name}')
                    data = file.read_bytes()
                if not self.valid(name, data, expected):
                    raise ValueError(f'{project} 文件不匹配 · {name}')
                path = dest / name
                if path.parent not in created:
                    path.parent.mkdir(parents=True, exist_ok=True)
                    created.add(path.parent)
                path.write_bytes(data)
                if on_write:
                    on_write(len(data))

    def verify(self, site, stop=lambda: None):
        expected = {name: pair for files in self.files.values() for name, pair in files.items()}
        if not site.is_dir() or site.is_symlink() or (os.name == 'nt' and site.is_junction()):
            raise ValueError('专用环境目录缺失')
        # Use the directory enumeration's attributes instead of opening a second
        # Windows handle for each file just to check for links.
        pending = [(site, '')]
        while pending:
            folder, prefix = pending.pop()
            with os.scandir(folder) as entries:
                for item in entries:
                    stop()
                    name = prefix + item.name
                    if item.is_symlink() or (os.name == 'nt' and item.is_junction()):
                        raise ValueError('专用环境内出现链接 · ' + name)
                    if item.is_dir(follow_symlinks=False):
                        pending.append((item.path, name + '/'))
                        continue
                    if not item.is_file(follow_symlinks=False) or name not in expected:
                        raise ValueError('专用环境文件校验失败 · ' + name)
                    with open(item.path, 'rb') as f:
                        if not self.valid(name, f.read(), expected.pop(name)):
                            raise ValueError('专用环境文件校验失败 · ' + name)
        if expected:
            raise ValueError('专用环境缺少 ' + min(expected))
