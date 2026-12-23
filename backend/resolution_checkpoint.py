"""Private, integrity-checked restart state for real Codex image tiles."""
import hashlib
import hmac
import json
import os
import re
import secrets
import shutil
import stat
import tempfile
from pathlib import Path

from .resolution import TILE_COUNTS

SCHEMA = 1
LEGACY_ALGORITHM = 'tiled-edits-v1'
ALGORITHM = 'tiled-edits-v2'
LOCAL_ALIGNMENT_ALGORITHM = 'tiled-edits-v3'
SMART_ALGORITHM = 'tiled-edits-v7'
NATIVE_ALGORITHM = 'native-tiles-v1'
RETRYABLE_EMPTY = frozenset(('network','timeout','no-image','missing-file','invalid-image',
                            'tool-result-unavailable','tool-failed','request-failed','archive-write'))
MAX_BLOB = 32 * 1024 * 1024
MAX_META = 2 * 1024 * 1024
JOB = re.compile(r'[0-9a-f]{32}\Z')
FIELDS = ('prompt', 'model', 'effort', 'imageModel')


def _json(data):
    return json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode()


def _sha(data):
    return hashlib.sha256(data).hexdigest()


def _read(path, limit):
    if os.name == 'nt':
        from .windows_files import read_fd
        fd = read_fd(path)
    else:
        fd = os.open(path, os.O_RDONLY | getattr(os, 'O_NOFOLLOW', 0) | os.O_NONBLOCK)
    with os.fdopen(fd, 'rb') as file:
        if not stat.S_ISREG(os.fstat(file.fileno()).st_mode):
            raise ValueError('续跑文件无效')
        data = file.read(limit + 1)
    if not data or len(data) > limit:
        raise ValueError('续跑文件为空或超出安全限制')
    return data


def _write(path, data):
    fd, temp = tempfile.mkstemp(dir=path.parent, prefix='.checkpoint-')
    try:
        with os.fdopen(fd, 'wb') as file:
            file.write(data)
            file.flush()
            os.fsync(file.fileno())
        os.replace(temp, path)
    finally:
        Path(temp).unlink(missing_ok=True)


def _private(path):
    if os.name == 'nt':
        from .windows_files import check_path
        return check_path(path, True)
    props = path.lstat()
    if not stat.S_ISDIR(props.st_mode) or props.st_uid != os.getuid() or props.st_mode & 0o077:
        raise ValueError('续跑目录不是当前账户的私有目录')


class Checkpoints:
    def __init__(self, data):
        self.root = Path(data) / 'resolution-checkpoints'

    def directory(self, job):
        if not isinstance(job, str) or not JOB.fullmatch(job):
            raise ValueError('续跑任务编号无效')
        return self.root / job

    def key(self, create=False):
        if create:
            self.root.mkdir(mode=0o700, exist_ok=True)
        _private(self.root)
        path = self.root / 'key'
        if os.name == 'nt':
            from .windows_files import private_bytes
            if create:
                try:
                    with path.open('xb') as f:
                        f.write(private_bytes(secrets.token_bytes(32)))
                        f.flush()
                        os.fsync(f.fileno())
                except FileExistsError:
                    pass
            value = private_bytes(_read(path, 4096), decrypt=True)
            if len(value) != 32:
                raise ValueError('续跑校验密钥无效')
            return value
        try:
            value = _read(path, 32)
        except FileNotFoundError:
            if not create:
                raise
            value = secrets.token_bytes(32)
            try:
                fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, 'O_NOFOLLOW', 0), 0o600)
            except FileExistsError:
                value = _read(path, 32)
            else:
                with os.fdopen(fd, 'wb') as f:
                    f.write(value)
                    f.flush()
                    os.fsync(f.fileno())
        props = path.lstat()
        if len(value) != 32 or props.st_uid != os.getuid() or props.st_mode & 0o077:
            raise ValueError('续跑校验密钥无效')
        return value

    def save(self, data):
        dest = self.directory(data['job'])
        _private(dest)
        payload = _json(data)
        signature = hmac.digest(self.key(), payload, 'sha256').hex()
        envelope = _json(dict(data=data, signature=signature))
        if len(envelope) > MAX_META:
            raise ValueError('续跑记录超过安全上限')
        _write(dest / 'manifest.json', envelope)

    def start(self, job, request, original, size, grid, *, legacy=False):
        if not original or len(original) > MAX_BLOB:
            raise ValueError('原图超过续跑备份安全上限')
        dest = self.directory(job)
        self.key(create=True)
        dest.mkdir(mode=0o700)  # Never overwrite an existing checkpoint.
        config = {k:request[k] for k in FIELDS if k in request}
        algorithm = NATIVE_ALGORITHM if request['resolution'].get('nativePaste') else LEGACY_ALGORITHM if legacy else SMART_ALGORITHM
        d = dict(schema=SCHEMA, algorithm=algorithm, job=job, params=config,
                 tiles=request['resolution']['tiles'], neighborGuide=bool(request['resolution'].get('neighborGuide')),
                 source=dict(bytes=len(original), sha256=_sha(original), size=list(size)),
                 grid=list(grid), accepted=[], reports=[], legacy=legacy,
                 defaultModel=request.get('_resolution_default_model'))
        if algorithm==SMART_ALGORITHM:d['focusProtection']=request['resolution'].get('focusProtection',True)
        try:
            _write(dest / 'original', original)
            self.save(d)
        except BaseException:
            self.remove(job)
            raise
        return d

    def get(self, job, *, with_signature=False):
        directory = self.directory(job)
        _private(self.root)
        _private(directory)
        envelope = json.loads(_read(directory / 'manifest.json', MAX_META))
        data, signature = envelope['data'], envelope['signature']
        expected = hmac.digest(self.key(), _json(data), 'sha256').hex()
        if not isinstance(signature, str) or not hmac.compare_digest(signature, expected):
            raise ValueError('续跑记录校验失败')
        if data['schema'] != SCHEMA or data['algorithm'] not in (LEGACY_ALGORITHM, ALGORITHM, LOCAL_ALIGNMENT_ALGORITHM, SMART_ALGORITHM, NATIVE_ALGORITHM) or data['job'] != job:
            raise ValueError('续跑记录与当前版本不兼容')
        if data['algorithm']==SMART_ALGORITHM and type(data.get('focusProtection')) is not bool:
            raise ValueError('虚焦保护记录无效')
        count = data['tiles']
        if (count not in TILE_COUNTS or len(data['accepted']) > count or
                len(data['grid']) != 2 or data['grid'][0] * data['grid'][1] != count or
                any(set(row) != {'block', 'sha256', 'bytes'} or row['block'].get('accepted') is not True
                    for row in data['accepted'])):
            raise ValueError('分块检查点无效')
        return (data, signature) if with_signature else data

    def original(self, data):
        return self._checked(self.directory(data['job']) / 'original', data['source'])

    @staticmethod
    def _checked(path, info):
        blob = _read(path, MAX_BLOB)
        if len(blob) != info['bytes'] or _sha(blob) != info['sha256']:
            raise ValueError('续跑原图或裁片已变动，未提交任何新请求')
        return blob

    def tile(self, data, index):
        return self._checked(self.directory(data['job']) / f'tile-{index:02}', data['accepted'][index])

    def files_present(self, data):
        # Cheap availability probe for the UI; full SHA256 validation is still
        # mandatory before accepting an explicit resume.
        dest=self.directory(data['job'])
        entries=[(dest/'original',data['source'])]
        entries.extend((dest/f'tile-{index:02}',entry) for index,entry in enumerate(data['accepted']))
        for path,entry in entries:
            props=path.lstat()
            if not stat.S_ISREG(props.st_mode) or props.st_size!=entry['bytes']:
                return False
        return True

    def accept(self, data, index, raw, block):
        if index != len(data['accepted']) or not raw or len(raw) > MAX_BLOB or block.get('accepted') is not True:
            raise ValueError('无法保存已回图的裁片')
        dest = self.directory(data['job'])
        _private(dest)
        _write(dest / f'tile-{index:02}', raw)
        data['accepted'].append(dict(block=block, bytes=len(raw), sha256=_sha(raw)))
        try:
            self.save(data)
        except BaseException:
            data['accepted'].pop()
            raise

    def remove(self, job):
        dest = self.directory(job)
        try:
            _private(self.root)
            _private(dest)
        except FileNotFoundError:
            return
        shutil.rmtree(dest)

    @staticmethod
    def plan(data, *, interrupted=False):
        have = len(data['accepted'])
        left = data['tiles'] - have
        stop = (data.get('lastStop') or {}).get('code')
        # A durable source and plan can be retried even if connectivity failed
        # before the first return. No retry for a refusal/limit disguised as 0.
        if not have and not (stop in RETRYABLE_EMPTY or (interrupted and not stop)):
            return None
        native = data['algorithm'] == NATIVE_ALGORITHM
        max_calls = left if native else left*3-(2 if not have and left else 0)
        return dict(accepted=have, total=data['tiles'], remaining=left, maxCalls=max_calls,
                    legacy=data.get('legacy', False), **({'nativePaste':True} if native else {}))
