"""Manage PixFlow's per-user Python environments without pip or global site changes."""
from contextlib import contextmanager
from functools import lru_cache
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import uuid

from . import runtime_entry as entry
from . import depth_model
from .runtime_wheels import Cancelled, DIRECTORY, Records, fetch

ROOT = entry.ROOT
PLATFORM = 'windows-x64' if os.name == 'nt' else 'darwin-arm64'
ENTRY = Path(entry.__file__)
BUNDLED = ROOT / ('runtime/python.exe' if os.name == 'nt' else 'runtime/bin/python3')
NO_WINDOW = getattr(subprocess, 'CREATE_NO_WINDOW', 0)
MISSING = '请在「管理内置库 → Python 环境」安装或修复图像组件'


@lru_cache(maxsize=1)
def load_lock():
    return json.loads((DIRECTORY / (PLATFORM + '.json')).read_bytes())


def lock_id():
    return hashlib.sha256((DIRECTORY / (PLATFORM + '.json')).read_bytes()).hexdigest()[:16]


def home():
    if data := os.getenv('FLOW_DATA'):
        return Path(data).resolve() / 'python'
    return Path.home() / 'Library/Application Support/Codex PixFlow/Python'


def pool():
    return home() / (PLATFORM + '-cp313-' + lock_id())


def selections():
    try:
        value = json.loads((pool() / 'selection.json').read_bytes())
    except FileNotFoundError:
        return []
    if (not isinstance(value, list) or len(value) > 2 or
            any(not isinstance(r, dict) or r.get('mode') not in ('builtin', 'system')
                or not all(isinstance(r.get(k), str) for k in ('path', 'generation', 'version', 'arch'))
                for r in value)):
        raise ValueError('Python 环境选择记录无效')
    return value


def save_selections(value):
    target = pool() / 'selection.json'
    pending = tempfile.NamedTemporaryFile(dir=target.parent, prefix='.selection-', delete=False)
    try:
        with pending:
            pending.write(json.dumps(value, ensure_ascii=True).encode())
            pending.flush()
            os.fsync(pending.fileno())
        os.replace(pending.name, target)
    finally:
        Path(pending.name).unlink(missing_ok=True)


def site_for(row):
    key = row['generation']
    if not isinstance(key, str) or not re.fullmatch('[0-9a-f]{12}', key):
        raise ValueError('无效的环境版本')
    site = pool() / key
    if site.resolve() != site or not site.is_dir():
        raise ValueError('环境目录已被移动或损坏')
    return site


def interpreter(mode, path):
    if mode == 'builtin':
        return BUNDLED
    if mode != 'system' or not isinstance(path, str) or not path:
        raise ValueError('请选择 Python 解释器')
    candidate = Path(path)
    if (not candidate.is_absolute() or not candidate.is_file() or
            not re.fullmatch(r'python(?:3(?:\.\d+)?)?(?:\.exe)?', candidate.name, re.I) or
            candidate.drive.startswith('\\\\') or 'windowsapps' in [s.lower() for s in candidate.parts]):
        raise ValueError('请选择本机 Python 可执行文件的完整路径')
    return candidate


def child_env():
    return dict(os.environ, OPENBLAS_NUM_THREADS='1', OMP_NUM_THREADS='1',
                VECLIB_MAXIMUM_THREADS='1', MKL_NUM_THREADS='1')


def inspect(exe):
    result = subprocess.run([str(exe), *entry.FLAGS, str(ENTRY), 'info'], cwd=ROOT,
                            env=child_env(), creationflags=NO_WINDOW, timeout=8, stdin=subprocess.DEVNULL,
                            capture_output=True, encoding='utf-8', errors='replace')
    if result.returncode:
        raise ValueError(f'解释器检测失败 · {exe.name} · {result.stderr.strip()[-200:]}')
    return json.loads(result.stdout)


def discover():
    # Search only absolute PATH entries, skipping Windows' working-directory lookup.
    names = ('python.exe', 'python3.13.exe', 'python3.exe') if os.name == 'nt' else ('python3.13', 'python3', 'python')
    candidates = [Path(d) / name for name in names for d in os.get_exec_path() if Path(d).is_absolute()]
    if os.name == 'nt':
        import winreg
        for hive in (winreg.HKEY_CURRENT_USER, winreg.HKEY_LOCAL_MACHINE):
            for tag in ('3.13', '3.13-64', '3.13-32'):
                try:
                    with winreg.OpenKey(hive, rf'SOFTWARE\Python\PythonCore\{tag}\InstallPath') as key:
                        candidates.append(Path(winreg.QueryValue(key, '')) / 'python.exe')
                except OSError:
                    pass
        candidates += list((Path(os.environ['LOCALAPPDATA']) / 'Programs/Python').glob('Python*/python.exe'))
    else:
        candidates += [Path(p) for p in ('/opt/homebrew/opt/python@3.13/bin/python3.13',
                                          '/usr/local/bin/python3.13', '/usr/bin/python3')]
        candidates += list(Path('/Library/Frameworks/Python.framework/Versions').glob('*/bin/python3'))
        candidates += list((Path.home() / '.local/share/uv/python').glob('cpython-3.13*/bin/python3.13'))
    seen, result = set(), []
    for path in filter(None, candidates):
        try:
            exe = interpreter('system', str(path))
            if exe.resolve() in seen or exe.resolve() == BUNDLED.resolve():
                continue
            seen.add(exe.resolve())
            result.append(dict(inspect(exe), path=str(exe)))
        except (OSError, ValueError, subprocess.SubprocessError):
            continue
    return sorted(result, key=lambda item: not item['compatible'])


@contextmanager
def exclusive():
    home().mkdir(mode=0o700, parents=True, exist_ok=True)
    with (home() / 'install.lock').open('a+b') as f:
        try:
            if os.name == 'nt':
                import msvcrt
                f.seek(0)
                msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl
                fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError as exc:
            raise ValueError('另一个 PixFlow 正在配置环境') from exc
        yield


def context(row, site):
    return dict(row, site=str(site), lock=lock_id())


def probe(exe, ctx, stop):
    from contextlib import ExitStack
    with ExitStack() as stack:
        workers = {}
        try:
            tasks = ('probe', 'extras') if ctx['mode'] == 'system' else ('bundled',)
            for task in tasks:
                stop()
                errors = stack.enter_context(tempfile.TemporaryFile())
                cmd = [str(exe), *entry.FLAGS, str(ENTRY), task, json.dumps(ctx)]
                proc = subprocess.Popen(cmd, cwd=ROOT, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                                        stderr=errors, env=child_env(), creationflags=NO_WINDOW)
                workers[proc] = errors
            deadline = time.monotonic() + 120
            while workers:
                stop()
                for proc, errors in list(workers.items()):
                    if proc.poll() is None:
                        continue
                    del workers[proc]
                    if proc.returncode:
                        errors.seek(0)
                        last = errors.read().decode('utf8', 'replace').strip().splitlines()
                        raise ValueError('组件导入或 V7 离线拼接失败 · ' + (last[-1][:280] if last else str(proc.returncode)))
                if workers:
                    if time.monotonic() >= deadline:
                        raise ValueError('Python 组件实测超时')
                    time.sleep(.1)
        finally:
            for proc in workers:
                if proc.poll() is None:
                    proc.kill()
                proc.wait()


def local_sites(info, legacy):
    paths = [Path(p) for p in info['sites']]
    bases = [ROOT]
    if sys.platform == 'darwin':
        bases += [Path('/Applications/Codex PixFlow.app'), Path.home() / 'Applications/Codex PixFlow.app']
    elif os.name == 'nt':
        bases.append(Path(os.environ['LOCALAPPDATA']) / 'Programs/Codex PixFlow')
    if legacy:
        path = Path(legacy)
        if not path.is_absolute() or not path.is_dir():
            raise ValueError('请选择旧版应用或其解压目录')
        bases.insert(0, path)
    for base in bases:
        for suffix in ('', 'Contents/Resources', 'Resources', 'Codex PixFlow/Resources'):
            res = base / suffix
            paths += [res / 'runtime/packages', res / 'runtime/lib/python3.13/site-packages']
    # Reuse unchanged distributions when a newer dependency lock first appears.
    if home().is_dir():
        paths += [p for p in home().glob(f'{PLATFORM}-cp313-*/*') if re.fullmatch('[a-f0-9]{12}', p.name)]
    available = []
    for p in dict.fromkeys(paths):
        try:
            if p.is_dir() and os.access(p, os.R_OK | os.X_OK):
                available.append(p)
        except PermissionError:
            # An automatic migration source may be protected or belong to another user.
            continue
    return available


class Manager:
    def __init__(self):
        self.guard = threading.RLock()
        self.cancelled = threading.Event()
        self.repair_needed = False
        self.state = dict(phase='idle', detail='', packages={})

    def update(self, **fields):
        with self.guard:
            if fields.get('phase') in ('missing', 'ready') and self.state['phase'] == 'working':
                self.stop()
            self.state.update(fields)

    def stop(self):
        if self.cancelled.is_set():
            raise Cancelled('已取消，可从已校验文件和下载断点重试')

    def dependency_error(self, error):
        # This diagnosis belongs to this service, not a later activation or another window.
        if error.code == 'image-environment-required' and (entry.CONTEXT or {}).get('site'):
            with self.guard:
                self.repair_needed = True
        return dict(error=str(error), code=error.code)

    def status(self):
        with self.guard:
            result = dict(self.state, packages=dict(self.state['packages']), repairNeeded=self.repair_needed)
        try:
            rows = selections()
        except (OSError, ValueError) as exc:
            rows = []
            result['warning'] = str(exc)
        running = entry.CONTEXT or {}
        result.update(running=running, selected=rows[0] if rows else None,
                      previous=rows[1] if len(rows) > 1 else None,
                      restart=bool(rows and result['phase'] in ('idle', 'ready') and
                                   not (result['phase'] == 'idle' and os.getenv('PIXF_STARTUP_ERROR')) and
                                   any(running.get(k) != rows[0].get(k)
                                                for k in ('mode', 'path', 'generation'))),
                      startupError=os.environ.get('PIXF_STARTUP_ERROR', ''),
                      lock=lock_id(), platform=PLATFORM, bundled=entry.info() if not running.get('site') else None,
                      supported=BUNDLED.is_file(), required=load_lock()['packages'])
        if os.name == 'nt' and running.get('site') and result['phase'] != 'working':
            result['depthMissing'] = not depth_model.cached()
        return result

    def package(self, name, state):
        with self.guard:
            self.state['packages'][name] = state

    def cancel(self):
        with self.guard:
            if self.state['phase'] == 'working':
                self.cancelled.set()
        return self.status()

    def start(self, request):
        if (not isinstance(request, dict) or request.keys() - {'action','mode','path','legacy','official'}
                or request.get('action') not in ('check','install','repair','rollback','depth')
                or request.get('mode') not in ('builtin','system')
                or type(request.get('official', False)) is not bool):
            raise ValueError('Python 环境请求参数无效')
        if not BUNDLED.is_file():
            raise ValueError('请在桌面安装包中配置 Python 环境')
        with self.guard:
            if self.state['phase'] == 'working':
                raise ValueError('已有 Python 环境任务正在进行')
            self.cancelled.clear()
            self.state = dict(phase='working', action=request['action'], requested=request['mode'], detail='正在检测解释器', packages={}, done=0, total=0)
            threading.Thread(target=self.run, args=(dict(request),), daemon=True).start()
        return self.status()

    def run(self, request):
        started = time.monotonic()
        state = self.state
        try:
            with exclusive():
                self.started = started
                if request['action'] == 'depth':
                    if os.name != 'nt' or not (entry.CONTEXT or {}).get('site'):
                        raise ValueError('请先配置图像环境')
                    self.update(mode=entry.CONTEXT['mode'], downloading=True, total=depth_model.TOTAL)
                    if not depth_model.cached():
                        self.download_model(0)
                    self.stop()
                    if not depth_model.cached():
                        raise ValueError('画质重建组件未通过校验')
                    self.update(phase='ready', downloading=False, detail='画质重建组件已就绪')
                    return
                auto = request['mode'] == 'system' and not request.get('path') and request['action'] != 'rollback'
                if auto:
                    found = next((r for r in discover() if r['compatible']), None)
                    self.stop()
                    if found:
                        request['path'] = found['path']
                    else:
                        request['mode'] = 'builtin'
                        self.update(fallback=True)
                try:
                    self.prepare(request)
                except (ValueError, OSError, subprocess.SubprocessError):
                    if not auto or request['mode'] != 'system' or self.state.get('downloading'):
                        raise
                    self.stop()
                    self.update(fallback=True)
                    self.prepare(dict(request, mode='builtin', path=''))
        except Cancelled as exc:
            self.update(phase='cancelled', detail=str(exc))
        except Exception as exc:
            self.update(phase='error', detail=str(exc) or type(exc).__name__)
        finally:
            with self.guard:
                state['seconds'] = round(time.monotonic() - started, 2)

    def download_model(self, offset):
        self.update(downloading=True, detail='正在下载画质重建组件')
        high = 0

        def progress(done):
            nonlocal high
            high = max(high, done)
            self.update(done=offset + high)

        depth_model.install_windows(progress, self.stop)
        self.update(done=offset + depth_model.TOTAL)

    def prepare(self, request):
        pool().mkdir(parents=True, exist_ok=True)
        for interrupted in pool().glob('.stage-*'):
            try:
                shutil.rmtree(interrupted)
            except PermissionError as exc:
                print(f'PixFlow: 暂缓清理中断目录 {exc}', file=sys.stderr)
        try:
            rows = selections()
        except (ValueError, OSError):
            rows = []
        mode, path = request['mode'], request.get('path', '')
        rollback = request['action'] == 'rollback'
        if rollback:
            if len(rows) < 2:
                raise ValueError('没有上一可用环境')
            mode, path = rows[1]['mode'], rows[1]['path']
        exe = interpreter(mode, path)
        info = entry.info() if exe == Path(sys.executable) else inspect(exe)
        self.update(interpreter=info, mode=mode)
        if not info['compatible']:
            raise ValueError(f'检测到 Python {info["version"]} / {info["arch"]} / {info["abi"]}，需要 {PLATFORM} 的常规 CPython 3.13')
        row = dict(mode=mode, path=str(exe) if mode == 'system' else '', version=info['version'], arch=info['arch'])
        # With no compatible system Python there is nothing to activate if
        # the selected bundled interpreter is already serving this window.
        # No files are loaded. Explicit integrity checks and repairs still run.
        if not self.repair_needed and self.state.get('fallback') and request['action'] == 'check' and rows and mode == 'builtin':
            active = entry.CONTEXT or {}
            if active.get('site') and rows[0] == dict(row, generation=active.get('generation')):
                site = site_for(rows[0])
                if context(rows[0], site) == active:
                    self.update(phase='ready', detail='继续使用内置 Python')
                    return
        records = Records(load_lock())
        candidates = rows[1:2] if rollback else rows
        for cached in candidates:
            self.stop()
            try:
                # A failed component in the active interpreter needs a fresh activation.
                if (request['action'] == 'repair' or self.repair_needed) and cached['generation'] == (entry.CONTEXT or {}).get('generation'):
                    continue
                site = site_for(cached)
                self.update(detail='正在校验本机已安装环境')
                records.verify(site, self.stop)
                row['generation'] = site.name
                ctx = context(row, site)
                if request['action'] == 'check' and ctx == entry.CONTEXT and rows[0] == row:
                    self.update(phase='ready', detail='已复用当前环境')
                    return
                self.test_environment(exe, ctx)
            except (OSError, ValueError) as exc:
                self.update(detail=str(exc), testing=False)
                if rollback:
                    raise
                continue
            for pkg in load_lock()['packages']:
                self.package(pkg['name'], '已校验 · 使用现有环境')
            return self.commit(row, rows)
        sources = local_sites(info, request.get('legacy'))
        cache = home() / 'wheels'
        cache.mkdir(exist_ok=True)
        with tempfile.TemporaryDirectory(dir=pool(), prefix='.stage-') as tmp:
            stage = Path(tmp)
            missing = []
            downloads = []
            for pkg in load_lock()['packages']:
                self.stop()
                name = pkg['name']
                self.update(detail='检查 ' + name, done=0, total=0)
                note = '缺失'
                record_name = records.records[name][0]
                for src in sources:
                    if not (src / record_name).parent.is_dir():
                        versions = [v.name for v in src.glob(name.replace('-', '_') + '-*.dist-info')]
                        if versions:
                            note = '版本冲突 · ' + ', '.join(versions)
                        continue
                    try:
                        records.install(pkg, stage, src, self.stop, data_dir=(
                            Path(info['dataPath']) if str(src) in info['sites'] else None))
                    except (ValueError, OSError) as exc:
                        note = '文件冲突 · ' + str(exc)
                        continue
                    self.package(name, '已复用本机文件')
                    break
                else:
                    self.package(name, note)
                    cached = cache / pkg['file']
                    if request['action'] == 'check' and not cached.is_file():
                        missing.append(name)
                        continue
                    if request['action'] == 'check':
                        from .runtime_wheels import sha
                        if sha(cached) != pkg['sha256']:
                            self.package(name, 'wheel 缓存校验失败')
                            missing.append(name)
                            continue
                    downloads.append(pkg)
            if missing:
                self.update(phase='missing', detail='待安装或修复 · ' + '、'.join(missing))
                return
            # One byte counter covers acquiring the archives and writing their
            # reviewed contents. Cache-only checks have no transfer phase.
            checking = request['action'] == 'check'
            transfer_size = 0 if checking else sum(p['size'] for p in downloads)
            total = transfer_size + sum(size for pkg in downloads
                                        for _, size in records.files[pkg['name']].values())
            need_model = os.name == 'nt' and not checking and not depth_model.cached()
            if need_model:
                total += depth_model.TOTAL
            completed = 0
            high_water = 0
            self.update(done=0, total=total, testing=False)

            def progress(**values):
                nonlocal high_water
                # Retries may start at zero on another mirror. Never count a
                # repeated byte twice or move the displayed progress backwards.
                high_water = max(high_water, completed + values['done'])
                self.update(detail=values['detail'], done=high_water)

            def written(size):
                nonlocal completed
                completed += size
                self.update(done=completed)

            # Finish the whole transfer before unpacking. A per-wheel switch
            # makes the UI bounce between download and installation.
            wheels = []
            for pkg in downloads:
                self.stop()
                self.update(downloading=not checking)
                # A check must never initiate a download, even if the cache
                # disappears after inspection. install() checks each member.
                wheel = (cache / pkg['file'] if checking else
                         fetch(pkg, cache, request.get('official', False), progress, self.stop))
                wheels.append((pkg, wheel))
                if not checking:
                    completed += pkg['size']
                    self.update(done=completed)
            if need_model:
                try:
                    self.download_model(completed)
                    completed += depth_model.TOTAL
                except (OSError, ValueError) as exc:
                    # Keep verified Python wheels usable when only the model is offline.
                    received = self.state['done'] - completed
                    total -= depth_model.TOTAL - received
                    completed += received
                    self.update(total=total, modelError=str(exc))
            self.update(downloading=False, unpacking=True, detail='正在安装依赖')
            for pkg, wheel in wheels:
                records.install(pkg, stage, wheel, self.stop, wheel=True, on_write=written)
                self.package(pkg['name'], 'wheel 已校验')
            self.update(detail='正在校验本机已安装环境')
            records.verify(stage, self.stop)
            row['generation'] = uuid.uuid4().hex[:12]
            # Windows can keep mapped DLLs locked after a probe exits. Move files to their
            # permanent location first. Only the validated selection pointer publishes them.
            site = pool() / row['generation']
            stage.rename(site)
        try:
            self.test_environment(exe, context(row, site))
            self.commit(row, rows)
        except BaseException:
            try:
                shutil.rmtree(site)
            except OSError as exc:
                print(f'PixFlow: 暂缓清理未启用环境 {exc}', file=sys.stderr)
            raise

    def test_environment(self, exe, ctx):
        detail = '正在测试系统 Python 与 V7 拼接' if ctx['mode'] == 'system' else '正在加载图像组件'
        self.update(detail=detail, testing=True, unpacking=False)
        probe(exe, ctx, self.stop)

    def commit(self, row, rows):
        with self.guard:
            self.stop()
            previous = [old for old in rows if old != row]
            if self.repair_needed:
                previous = [old for old in previous if old['generation'] != (entry.CONTEXT or {}).get('generation')]
            save_selections([row, *previous][:2])
            self.update(phase='ready', seconds=round(time.monotonic() - self.started, 2), detail='图像组件已配置')


manager = Manager()


def launch():
    """Relay only a ready service's address. A rejected environment leaves the canvas usable."""
    failures = []
    try:
        rows = selections()
    except (OSError, ValueError) as exc:
        failures.append(str(exc))
        rows = []
    candidates = list(rows)
    if rows and rows[0]['mode'] == 'system':
        # A removed system interpreter does not invalidate the private wheels.
        candidates.insert(1, dict(rows[0], mode='builtin', path='', version=entry.info()['version']))
    for row in [*candidates, None]:
        try:
            if row is None:
                exe, ctx = BUNDLED, dict(mode='builtin', path='', site='', generation='')
            else:
                exe = interpreter(row['mode'], row['path'])
                site = site_for(row)
                Records(load_lock()).verify(site)
                ctx = context(row, site)
            env = dict(os.environ, PIXF_STARTUP_ERROR='。'.join(failures))
            cmd = [str(exe), *entry.FLAGS, str(ENTRY), 'server', json.dumps(ctx)]
            with subprocess.Popen(cmd, cwd=ROOT, stdout=subprocess.PIPE, env=env, creationflags=NO_WINDOW) as proc:
                line = proc.stdout.readline()
                if not re.fullmatch(rb'http://127\.0\.0\.1:[0-9]+\r?\n', line):
                    raise ValueError(f'Python 服务启动失败（{proc.wait()}）')
                if failures and rows:
                    try:
                        with exclusive():
                            if selections() == rows:
                                save_selections([row] if row else [])
                    except (OSError, ValueError) as exc:
                        print(f'PixFlow: {exc}', file=sys.stderr)
                sys.stdout.buffer.write(line)
                sys.stdout.buffer.flush()
                return proc.wait()
        except (OSError, ValueError, KeyError, TypeError) as exc:
            failures.append(str(exc))
            print(f'PixFlow: {exc}', file=sys.stderr, flush=True)
    return 1
