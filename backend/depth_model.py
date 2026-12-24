"""Install the pinned platform model on request, outside the app."""
import hashlib
import os
import subprocess
import tempfile
from http.client import HTTPException
from pathlib import Path
from urllib.request import urlopen

REVISION = 'a28985fdef9730fe6173b338d090beffb17c4318'
SOURCE = f'https://raw.githubusercontent.com/LANMIN-X/Codex-PixFlow/{REVISION}/native/DepthAnythingV2SmallF16.mlpackage/'
FILES = {
    'Manifest.json': (617, '2883ae290c48fe916dc5ececac03a7d847fa277165a49ef5652fa1d2b9cb55f7'),
    'Data/com.apple.CoreML/model.mlmodel': (399433, '44ac97a3efcfd52113183fb2862ff59cd0368e9ec2e30a90a54980dd11407042'),
    'Data/com.apple.CoreML/weights/weight.bin': (49419072, 'fa60d9b6a155734f59029ebb882fd54e549bfaee3539c1a9cbd2cbbab64a0fed'),
}
CACHE = Path(os.environ.get('FLOW_DATA', Path.home() / 'Library/Caches/Codex PixFlow')) / 'models'
MODEL = CACHE / f'Depth-{REVISION[:12]}.mlmodelc'
if os.name == 'nt':
    from .windows_depth import FILES, REVISION, SOURCE
    MODEL = CACHE / f'Depth-{REVISION[:12]}.onnx-model'
TOTAL = sum(size for size, _ in FILES.values())


def download(package, progress):
    done = 0
    for name, (size, expected) in FILES.items():
        path = package / name
        path.parent.mkdir(parents=True, exist_ok=True)
        digest = hashlib.sha256()
        with urlopen(SOURCE + name, timeout=45) as response, path.open('wb') as target:
            if not response.geturl().startswith('https://'):
                raise ValueError('深度模型下载地址不安全')
            while chunk := response.read(256 * 1024):
                if target.tell() + len(chunk) > size:
                    raise ValueError('深度模型文件大小异常')
                target.write(chunk)
                digest.update(chunk)
                done += len(chunk)
                progress(done, TOTAL)
        if path.stat().st_size != size or digest.hexdigest() != expected:
            raise ValueError('深度模型校验失败，请重新下载')


def cached():
    if os.name != 'nt':
        return MODEL.is_dir()
    try:
        return all((MODEL/name).stat().st_size == size and
                   hashlib.sha256((MODEL/name).read_bytes()).hexdigest() == digest
                   for name, (size, digest) in FILES.items())
    except OSError:
        return False


def install_windows(progress, stop):
    """Resume the pinned ONNX download. Only this model may follow CDN redirects."""
    from urllib.parse import urlsplit
    from urllib.request import HTTPRedirectHandler
    from .runtime_wheels import transfer
    from .windows_depth import FILE

    class ModelRedirect(HTTPRedirectHandler):
        def redirect_request(self, req, fp, code, msg, headers, newurl):
            url = urlsplit(newurl)
            if url.scheme != 'https' or not any(url.hostname == host or (url.hostname or '').endswith('.' + host)
                                                 for host in ('huggingface.co', 'hf.co', 'hf-mirror.com')):
                raise ValueError('深度模型重定向地址无效')
            return super().redirect_request(req, fp, code, msg, headers, newurl)

    size, digest = FILES[FILE]
    MODEL.mkdir(parents=True, exist_ok=True)
    part = MODEL / (FILE + '.part')
    if MODEL.is_symlink() or MODEL.is_junction() or part.is_symlink():
        raise ValueError('深度模型目录无效')
    for source in (SOURCE, SOURCE.replace('https://huggingface.co/', 'https://hf-mirror.com/')):
        stop()
        try:
            transfer(source + FILE, part, dict(size=size, sha256=digest), progress, stop, redirects=ModelRedirect())
        except (OSError, HTTPException, EOFError, ValueError) as exc:
            error = exc
            continue
        stop()
        os.replace(part, MODEL / FILE)
        return
    raise ValueError('画质重建组件下载失败，请检查网络后重试') from error


def prepare(tool, progress):
    # Library updates are serialized by library_update.update.
    if cached():
        return
    CACHE.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=CACHE) as folder:
        package = Path(folder) / 'Depth.mlpackage'
        try:
            download(package, progress)
        except (OSError, HTTPException) as exc:
            raise ValueError(f'深度模型下载失败，请检查网络和磁盘空间后重试。{exc}') from exc
        if os.name == 'nt':
            MODEL.mkdir(exist_ok=True)
            for name in FILES:
                os.replace(package/name, MODEL/name)
            return
        compiled = Path(folder) / 'Depth.mlmodelc'
        try:
            result = subprocess.run([tool, '--compile', package, compiled], capture_output=True, timeout=120)
        except subprocess.TimeoutExpired as exc:
            raise ValueError('深度模型编译超时') from exc
        if result.returncode or not compiled.is_dir():
            raise ValueError('深度模型编译失败。' + result.stderr.decode(errors='replace')[:200])
        compiled.rename(MODEL)
