"""Isolated entry points for the local server, image workers and admission probe."""
import hashlib
import io
import json
import os
from pathlib import Path
import platform
import runpy
import struct
import sys
import sysconfig
import tempfile

ROOT = Path(__file__).resolve().parents[1]
FLAGS = ['-I', '-S', '-B', '-X', 'utf8']
# Fixed at launch. An active job and its children finish in the same environment.
CONTEXT = None


def info():
    machine = sysconfig.get_platform() if os.name == 'nt' else platform.machine()
    venv = Path(sys.executable).parent.parent
    sites = []
    if (venv / 'pyvenv.cfg').is_file():
        sites.append(str(venv / ('Lib/site-packages' if os.name == 'nt' else 'lib/python3.13/site-packages')))
    return dict(executable=sys.executable, version=platform.python_version(), arch=machine,
                abi=sys.implementation.cache_tag, bits=struct.calcsize('P') * 8,
                compatible=(sys.implementation.name == 'cpython' and sys.version_info[:2] == (3, 13)
                            and not sysconfig.get_config_var('Py_GIL_DISABLED')
                            and not sysconfig.get_config_var('Py_DEBUG')
                            and struct.calcsize('P') == 8 and (sys.platform, machine) in
                            (('win32', 'win-amd64'), ('darwin', 'arm64'))),
                dataPath=sysconfig.get_path('data'), sites=list(dict.fromkeys([*sites, sysconfig.get_path('purelib'), sysconfig.get_path('platlib'),
                                          str(Path(sys.executable).parent / 'packages')])))


def child_args(task, *args):
    if CONTEXT is None:
        # The source checkout still supports its developer's existing environment.
        return [sys.executable, '-I', '-B', '-X', 'utf8', str(Path(__file__)), task, 'development', *args]
    return [sys.executable, *FLAGS, str(Path(__file__)), task, json.dumps(CONTEXT), *args]


def offline_stitch():
    import numpy as np
    from PIL import Image
    from backend import resolution
    from backend.v7.runner import run
    size = (176, 112)
    image = Image.fromarray(np.random.default_rng(27).integers(0, 255, (112, 176, 3), dtype=np.uint8))
    with tempfile.TemporaryDirectory(prefix='pixflow-probe-') as temp:
        root = Path(temp)
        out = root / 'out'
        out.mkdir()

        def record(img, name):
            buf = io.BytesIO()
            img.save(buf, 'PNG')
            data = buf.getvalue()
            (root / name).write_bytes(data)
            return dict(file=name, sha256=hashlib.sha256(data).hexdigest())

        source = dict(record(image, 'source.png'), size=list(size))
        grid, boxes = resolution.split_boxes(size, 2)
        tiles = []
        for i, box in enumerate(boxes):
            frame, crop = resolution.edit_frame(image, box)
            # Use actual crops as the already-returned local tiles.
            tiles.append(dict(record(frame, f'{i}.png'), row=1, column=i + 1,
                              inputFrameOrigin=[box[0] - crop[0], box[1] - crop[1]],
                              inputFrameSize=list(frame.size), returnedSize=list(frame.size)))
        result = run(dict(grid=grid, tiles=tiles, source=source, focusProtection=False), root, out)
        with Image.open(out / 'full.png') as final:
            final.load()
            if final.size != size or result['noSamplePixels'] or len(result['placements']) != 2:
                raise ValueError('V7 离线拼接输出未通过校验')


def check_modules(site, task):
    import importlib
    from importlib.metadata import distributions
    from backend.runtime_env import load_lock
    if not info()['compatible']:
        raise ValueError('需要同架构的常规 CPython 3.13')
    extras = task == 'extras'
    versions = {} if extras else {d.metadata['Name'].lower().replace('_', '-'): d.version
                for d in distributions(path=[str(site)])}
    names = {'pillow': 'PIL.Image', 'opencv-python-headless': 'cv2',
             'protobuf': 'google.protobuf', 'resvg-py': 'resvg_py'}
    for pkg in load_lock()['packages']:
        name = pkg['name']
        if not extras and versions.get(name) != pkg['version']:
            raise ValueError(f'{name} 需要 {pkg["version"]}，当前 {versions.get(name, "缺失")}')
        # These symbolic math dependencies are independent of the V7 pipeline.
        if extras != (name in ('sympy', 'mpmath')):
            continue
        mod = importlib.import_module(names.get(name, name))
        if not Path(mod.__file__).resolve().is_relative_to(site):
            raise ValueError(f'{name} 加载路径超出专用环境')
    if extras:
        return
    from PIL import features
    if not features.check('webp'):
        raise ValueError('Pillow 无法加载 WebP 组件')
    # The bundled interpreter + pinned wheels are exercised in package QA.
    # Only a user-selected interpreter needs a local end-to-end trial.
    if task == 'probe':
        offline_stitch()


def isolate(site):
    # Embedded Windows may have an older ._pth. Keep only stdlib locations.
    base = Path(sys.base_prefix).resolve()
    allowed = {base / 'python313.zip', base / 'DLLs', base / 'Lib', base / 'lib/python313.zip',
               base / 'lib/python3.13', base / 'lib/python3.13/lib-dynload'}
    if os.name == 'nt':
        allowed.add(base)
    sys.path[:] = [p for p in sys.path if p and Path(p).resolve() in allowed]
    if site:
        sys.path.append(str(site))
    sys.path.insert(0, str(ROOT))


def main():
    task = sys.argv.pop(1)
    if task == 'info':
        print(json.dumps(info()))
        return
    if task == 'reveal-key':
        # Private child pipe only. The HTTP settings API never returns credentials.
        isolate(None)
        from backend.image_api import Settings
        data = Settings(os.getenv('FLOW_DATA', Path.home() / 'ImageFlow'))
        revision = sys.stdin.readline().strip()
        profile = data.resolve(revision)
        sys.stdout.write(profile['key'])
        return
    if task == 'launch':
        isolate(None)
        from backend.runtime_env import launch
        sys.exit(launch())
    arg = sys.argv.pop(1)
    ctx = None if arg == 'development' else json.loads(arg)
    site = Path(ctx['site']).resolve() if ctx and ctx.get('site') else None
    if ctx is None:
        sys.path.insert(0, str(ROOT))
    else:
        isolate(site)
    # Keep a single module state even though this file was invoked as __main__.
    from backend import runtime_entry
    runtime_entry.CONTEXT = ctx
    if task in ('probe', 'extras', 'bundled'):
        check_modules(site, task)
    elif task == 'server':
        if site:
            # launch() checked the locked tree. Do not preload worker-only
            # libraries into the long-lived HTTP server a second time.
            current = info()
            if not current['compatible'] or current['arch'] != ctx['arch']:
                raise ValueError('Python 解释器架构或 ABI 已更改')
            if current['version'] != ctx['version']:
                if ctx['mode'] == 'system':
                    check_modules(site, 'probe')
                    check_modules(site, 'extras')
                else:
                    check_modules(site, 'bundled')
                ctx['version'] = current['version']
            from PIL import Image
        sys.argv = [str(ROOT / 'server.py'), '--desktop']
        runpy.run_path(sys.argv[0], run_name='__main__')
    elif task == 'depth_imports':
        import numpy, onnxruntime
        from PIL import Image
    elif task == 'imports':
        from PIL import Image
        import cv2, numpy, scipy.ndimage
        from scipy.sparse.linalg import spsolve
    elif task == 'v7':
        from backend.v7.runner import main as run_worker
        sys.exit(run_worker())
    elif task in ('windows_depth', 'image_api'):
        runpy.run_module('backend.' + task, run_name='__main__')
    else:
        raise ValueError('未知的 Python 启动入口')


if __name__ == '__main__':
    main()
