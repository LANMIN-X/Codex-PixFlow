"""Compile, verify and package PixFlow for Windows. Never upload or install."""
import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
from datetime import datetime
import shutil
import subprocess
import sys
import tempfile
import zipfile

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from package_resources import ROOT, CATALOG_COMMIT, CATALOG_HASHES, stage, catalog_snapshot, verify_nodes, node_pack
DIST = ROOT / 'dist'
CACHE = DIST / 'cache'
APP = DIST / 'windows' / 'Codex PixFlow'
WINREV = '13'
TOOLS = Path.home() / 'Library/Application Support/Codex PixFlow Build Tools'
VERSION = (ROOT / 'VERSION').read_text().strip()
NAME = f'Codex-PixFlow-{VERSION}-windows-x64'
GO = dict(os.environ, GOOS='windows', GOARCH='amd64', CGO_ENABLED='0',
          GOTOOLCHAIN='go1.27.5', GOSUMDB='sum.golang.org')


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def runtime(target):
    CACHE.mkdir(parents=True, exist_ok=True)
    target.mkdir(parents=True)
    for entry in json.loads((HERE / 'runtime.json').read_text()):
        url = entry['url']
        path = CACHE / url.rsplit('/', 1)[1]
        if not path.is_file() or digest(path) != entry['sha256']:
            temp = path.with_suffix('.part')
            subprocess.run(['curl', '--proto', '=https', '--proto-redir', '=https',
                            '--retry', '3', '-fsSL', url, '-o', str(temp)], check=True)
            if digest(temp) != entry['sha256']:
                raise ValueError('Runtime checksum mismatch: ' + path.name)
            temp.replace(path)
        with zipfile.ZipFile(path) as archive:
            for name in archive.namelist():
                if name.startswith('/') or '..' in name.split('/') or ':' in name or '\\' in name:
                    raise ValueError('Unexpected wheel entry: ' + name)
            archive.extractall(target)
    # Embeddable CPython ignores user site, PYTHONPATH and the working directory.
    (target / 'python313._pth').write_text('python313.zip\n.\n..\n', encoding='ascii')


def desktop(app, snapshot, release):
    res = app / 'Resources'
    app.mkdir(parents=True, exist_ok=True)
    pkg = 'github.com/egoist/mygo'
    candidate = os.environ.get('PIXF_CANDIDATE') == '1'
    identifier = 'local.pixflow.windows'
    if not release:
        identifier += '.runtime-candidate' if candidate else '.preview'
    flags = (f'-H=windowsgui -s -w -X {pkg}.production=1 '
             f'-X {pkg}.packageIdentifier={identifier} -X {pkg}.packageVersion={VERSION}')
    if candidate:
        flags += ' -X main.candidate=1'
    file_version = VERSION + '.' + (WINREV if release else '2')
    if release:
        flags += ' -X main.windowsVersion=' + file_version
    native = ROOT / 'native'
    icon = native / 'pixflow_windows_amd64.syso'
    if icon.exists():
        raise FileExistsError(icon)
    try:
        subprocess.run(['go', 'run', 'github.com/tc-hib/go-winres@v0.3.3', 'simply', '--arch', 'amd64',
                        '--manifest', 'gui', '--icon', 'windows/icon.png', '--out', 'pixflow',
                        '--product-name', 'Codex PixFlow', '--file-description', 'Codex PixFlow' if release else 'Codex PixFlow Windows Preview',
                        '--product-version', file_version, '--file-version', file_version],
                       cwd=native, env=dict(os.environ, GOTOOLCHAIN=GO['GOTOOLCHAIN'], GOSUMDB=GO['GOSUMDB']), check=True)
        subprocess.run(['go', 'build', '-trimpath', '-ldflags', flags, '-o', str(app / 'Codex PixFlow.exe'), '.'],
                       env=GO, cwd=native, check=True)
    finally:
        icon.unlink(missing_ok=True)
    res.mkdir(exist_ok=True)
    for mod, filename in [(pkg,'MyGo-LICENSE'), ('github.com/Microsoft/go-winio','go-winio-LICENSE')]:
        dep = subprocess.check_output(['go', 'list', '-m', '-f', '{{.Dir}}', mod], env=GO, cwd=native, text=True).strip()
        shutil.copyfile(Path(dep) / 'LICENSE', res / filename)
    (res / 'bin').mkdir(exist_ok=True)
    subprocess.run(['go', 'build', '-trimpath', '-ldflags', '-s -w', '-o', str(res / 'bin/pixflow.exe'), './cmd/pixflow'],
                   env=GO, cwd=native, check=True)
    stage('windows', res)
    if release:
        (res / 'windows-release').write_text(WINREV + '\n', encoding='ascii')
    (app / 'Windows 使用说明.txt').write_text((ROOT / 'docs/WINDOWS.md').read_text(encoding='utf8'), encoding='utf-8-sig')
    resources(res, snapshot, release)


def resources(res, snapshot, release):
    """Check both the immutable resource commit and the client's public URL."""
    snapshot.mkdir(exist_ok=True)
    commit, expected = CATALOG_COMMIT, CATALOG_HASHES
    # Use the actual packaged modules and definitions, in an isolated data directory.
    with tempfile.TemporaryDirectory() as work:
        os.environ['FLOW_DATA'] = work
        sys.path.insert(0, str(res))
        from backend import catalog
        pack = node_pack(res, 'pixflow-windows-1')
        version = pack['version']
        catalog_snapshot(res, snapshot)
        catalog.parse_workflows((snapshot / catalog.WORKFLOW_REMOTE).read_bytes())
        catalog.parse_style_gallery((snapshot / catalog.style_gallery.FILENAME).read_bytes())
    subprocess.run(['node', '--input-type=module', '--check'], input=pack['source'].encode(), check=True)
    nodes = snapshot / 'nodes-pixflow-windows-1.json'
    pub = res / 'native/update.pub'
    subprocess.run(['node', str(HERE / 'sign-nodes.cjs'), str(nodes), str(pub),
                    'release' if release else 'preview'],
                   input=json.dumps(pack).encode(), check=True)
    verify_nodes(res, nodes, pack['channel'], version, pack['source'])
    shutil.copyfile(nodes, res / nodes.name)
    public_name = 'windows.pub' if release else 'preview.pub'
    shutil.copyfile(pub, snapshot / public_name)
    metadata = dict(platform='windows-x64', preview=not release, applicationUpdates=release,
                    nodeUpdates=release, nodeSigning='windows-ed25519' if release else 'ephemeral-test-key', resourcesCommit=commit,
                    sourceCommit=subprocess.check_output(['git','rev-parse','HEAD'], cwd=ROOT, text=True).strip(),
                    nodeVersion=version, nodeChannel=pack['channel'],
                    workflowVersion=json.loads((snapshot / catalog.WORKFLOW_REMOTE).read_bytes())['version'],
                    styleVersion=json.loads((snapshot / catalog.style_gallery.FILENAME).read_bytes())['version'],
                    sha256={**expected, nodes.name:digest(nodes), public_name:digest(pub)})
    (res / 'resources-lock.json').write_text(json.dumps(metadata, indent=2)+'\n', encoding='utf8')
    shutil.copyfile(res / 'resources-lock.json', snapshot / 'resources-lock.json')


def pack(app, path):
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED, compresslevel=5) as z:
        for file in sorted(app.rglob('*')):
            if file.is_file():
                z.write(file, file.relative_to(app.parent))
    checksum = digest(path)
    path.with_suffix('.sha256').write_text(f'{checksum}  {path.name}\n')
    print(path, checksum)
    return checksum


def extract(archive, expected, dest, release=False):
    if not re.fullmatch('[0-9a-f]{64}', expected) or digest(archive) != expected:
        raise ValueError('Windows ZIP checksum mismatch')
    files = []
    seen = set()
    with zipfile.ZipFile(archive) as z:
        for item in z.infolist():
            name = item.filename
            path = PurePosixPath(name)
            if (not name.startswith('Codex PixFlow/') or path.as_posix() != name
                    or '..' in path.parts or item.is_dir() or name.casefold() in seen
                    or any(c in name for c in '\\:$!*"<>?|\r\n')
                    or any(part.endswith((' ', '.')) for part in path.parts)):
                raise ValueError('Unexpected installer path: ' + name)
            seen.add(name.casefold())
            rel = path.relative_to('Codex PixFlow')
            target = dest / rel
            target.parent.mkdir(parents=True, exist_ok=True)
            with z.open(item) as src, target.open('xb') as out:
                shutil.copyfileobj(src, out)
            files.append(rel)
    res = dest / 'Resources'
    meta = json.loads((res / 'shared-resources.json').read_bytes())
    lock = json.loads((res / 'resources-lock.json').read_bytes())
    if release:
        if ((res / 'runtime-candidate').exists()
                or (res / 'windows-release').read_text().strip() != WINREV
                or lock['nodeSigning'] != 'windows-ed25519'
                or lock['applicationUpdates'] is not True or lock['nodeUpdates'] is not True
                or (res / 'native/update.pub').read_bytes() != (HERE / 'update.pub').read_bytes()
                or lock['resourcesCommit'] != CATALOG_COMMIT
                or any(lock['sha256'][name] != checksum for name, checksum in CATALOG_HASHES.items())):
            raise ValueError('Windows release identity or resource lock mismatch')
    elif not (res / 'runtime-candidate').is_file() or (res / 'windows-release').exists():
        raise ValueError('Expected an isolated Windows candidate')
    if ((res / 'VERSION').read_text().strip() != VERSION
            or not (dest / 'Codex PixFlow.exe').is_file() or not (res / 'runtime/python.exe').is_file()
            or lock['preview'] != (not release) or lock['nodeChannel'] != 'pixflow-windows-1'
            or lock['sourceCommit'] != meta['sourceCommit'] or (res / 'runtime/packages').exists()):
        raise ValueError('Unexpected Windows package')
    for name, checksum in meta['files'].items():
        if PurePosixPath('Resources', name) not in files or digest(res / name) != checksum:
            raise ValueError('Shared resource mismatch: ' + name)
    public_name = 'windows.pub' if release else 'preview.pub'
    for name in ['nodes-pixflow-windows-1.json', public_name]:
        if digest(res / ('native/update.pub' if name == public_name else name)) != lock['sha256'][name]:
            raise ValueError('Windows resource lock mismatch')
    return files, meta['sourceCommit']


def removal_script(files):
    # Only known payload entries may be removed. Preserve user files and nonempty folders.
    dirs = {d for path in files for d in path.parents if d.parts}
    commands = ['!macro CheckTree BASE']
    for rel in [PurePosixPath('.'), *sorted(dirs)]:
        suffix = '' if not rel.parts else '\\' + str(rel).replace('/', '\\')
        commands.append('  !insertmacro CheckFolder "${BASE}' + suffix + '"')
    commands += ['!macroend', '!macro RemoveFiles BASE']
    for rel in sorted(files):
        commands.append('  Delete "${BASE}\\' + str(rel).replace('/', '\\') + '"')
    for rel in sorted(dirs, reverse=True):
        commands.append('  RMDir "${BASE}\\' + str(rel).replace('/', '\\') + '"')
    commands += ['  Delete "${BASE}\\Uninstall.exe"', '  RMDir "${BASE}"', '!macroend']
    return '\n'.join(commands) + '\n'


def build_ui(work, release):
    # NSIS uses a 32-bit Unicode host. The plugin is local, built from source.
    if 'MAKENSIS' not in os.environ and (TOOLS / 'nsis/bin/makensis').is_file():
        os.environ['MAKENSIS'] = str(TOOLS / 'nsis/bin/makensis')
    if 'ZIG' not in os.environ and (TOOLS / 'ziglang/zig').is_file():
        os.environ['ZIG'] = str(TOOLS / 'ziglang/zig')
    compiler = shutil.which(os.environ.get('MAKENSIS', 'makensis'))
    if not compiler:
        raise FileNotFoundError('Install NSIS or set MAKENSIS')
    nsis = Path(os.environ['NSISDIR']) if 'NSISDIR' in os.environ else (
        Path(compiler).resolve().parents[1] / 'share/nsis')
    os.environ['NSISDIR'] = str(nsis)
    sdk = nsis / 'Examples/Plugin'
    if not (sdk / 'nsis/pluginapi.h').is_file():
        raise FileNotFoundError('NSIS plugin SDK not found. Set NSISDIR to share/nsis.')
    subprocess.run([os.environ.get('ZIG', 'zig'), 'cc', '-target', 'x86-windows-gnu',
                    *(['-DRELEASE'] if release else []), '-shared', '-Os', '-s', '-DUNICODE', '-D_UNICODE', '-isystem', str(sdk),
                    str(HERE / 'setup_ui.c'), '-luser32', '-lgdi32', '-lcomctl32', '-lshell32',
                    '-lole32', '-o', 'PixFlowUI.dll'], cwd=work, check=True)
    # Render the same two vector assets as the startup screen at 3x.
    for name, width in [('mark', 42), ('wordmark', 218)]:
        subprocess.run(['rsvg-convert', '-w', str(width * 3), '-o', name + '.png',
                        str(HERE.parent / 'brand' / (name + '.svg'))], cwd=work, check=True)
    subprocess.run(['magick', '-size', '807x93', 'xc:#171717',
                    'mark.png', '-geometry', '+0+1', '-composite',
                    'wordmark.png', '-geometry', '+153+11', '-composite',
                    '-alpha', 'off', '-depth', '8', 'BMP3:brand.bmp'], cwd=work, check=True)


def installer(archive, expected, output, release=False):
    with tempfile.TemporaryDirectory(dir=DIST, prefix='.nsis-') as tmp:
        work = Path(tmp)
        payload = work / 'payload'
        files, commit = extract(archive, expected, payload, release)
        build_ui(work, release)
        if release:
            manifest = [{'name': str(p), 'sha256': digest(payload / p)} for p in sorted(files)]
            (output.parent / 'payload.json').write_text(json.dumps(manifest, indent=2) + '\n')
        size = sum((payload / p).stat().st_size for p in files)
        (work / 'remove.nsh').write_text(removal_script(files), encoding='utf-8-sig')
        shutil.copyfile(HERE / 'setup.nsi', work / 'setup.nsi')
        subprocess.run(['magick', str(HERE / 'icon.png'), '-define', 'icon:auto-resize=256,64,48,32,24,16',
                        'pixflow.ico'], cwd=work, check=True)
        subprocess.run([os.environ.get('MAKENSIS', 'makensis'), '-WX', '-INPUTCHARSET', 'UTF8',
                        *(['-DRELEASE'] if release else []), '-DWINREV=' + (WINREV if release else '2'),
                        '-DVERSION=' + VERSION, '-DSIZE=' + str((size + 1023) // 1024),
                        '-DREV=' + commit[:7], 'setup.nsi'], cwd=work, check=True)
        (work / 'PixFlowInstaller.exe').replace(output)
    checksum = digest(output)
    output.with_suffix('.exe.sha256').write_text(f'{checksum}  {output.name}\n')
    print(f'{output} {checksum}\n{len(files)} files, {size} bytes, app {commit}, ZIP {expected}')


def clean_commit():
    if subprocess.check_output(['git', 'status', '--porcelain', '--untracked-files=no'], cwd=ROOT):
        raise ValueError('Commit the reviewed Windows changes before packaging')
    return subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()


def release_build():
    """Keep previous builds until an entire new release passes all checks."""
    commit = clean_commit()
    os.environ.pop('PIXF_CANDIDATE', None)
    base = DIST / 'windows-release'
    base.mkdir(parents=True, exist_ok=True)
    tag = f'{VERSION}-{commit[:7]}-{datetime.now():%Y%m%d-%H%M%S}'
    with tempfile.TemporaryDirectory(dir=base, prefix='.build-') as tmp:
        work = Path(tmp)
        app = work / 'Codex PixFlow'
        result = work / 'result'
        result.mkdir()
        runtime(app / 'Resources/runtime')
        desktop(app, result / 'resources', True)
        archive = result / (NAME + '.zip')
        setup = result / (NAME + '-Setup.exe')
        checksum = pack(app, archive)
        installer(archive, checksum, setup, release=True)
        manifest = result / 'windows-x64.json'
        subprocess.run(['node', str(HERE / 'sign-nodes.cjs'), str(manifest), '-', 'application'],
                       input=json.dumps(dict(version=VERSION + '.' + WINREV, size=setup.stat().st_size,
                                             sha256=digest(setup))).encode(), check=True)
        if clean_commit() != commit:
            raise ValueError('Source changed during build')
        (result / 'SHA256SUMS.txt').write_text(''.join(
            f'{digest(f)}  {f.name}\n' for f in (setup, archive, manifest)))
        result.rename(base / tag)
    print(f'Windows 本地正式包\n{base / tag / setup.name}')


def main():
    parser = argparse.ArgumentParser()
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument('--release', action='store_true', help='Build Windows ZIP and NSIS setup locally')
    modes.add_argument('--candidate-setup', action='store_true')
    modes.add_argument('--archive', type=Path, help='Repack an already verified candidate ZIP')
    modes.add_argument('--runtime-only', action='store_true')
    modes.add_argument('--desktop-only', action='store_true', help='Dev iteration, no archive')
    parser.add_argument('--sha256')
    args = parser.parse_args()
    if bool(args.archive) != bool(args.sha256):
        parser.error('--archive and --sha256 must be provided together')
    DIST.mkdir(exist_ok=True)
    if args.release:
        return release_build()
    setup = DIST / (NAME + '-candidate-Setup.exe')
    if args.archive:
        return installer(args.archive, args.sha256, setup)
    if args.candidate_setup:
        os.environ['PIXF_CANDIDATE'] = '1'
    if not args.desktop_only:
        if not args.runtime_only:
            clean_commit()
        if APP.exists():
            shutil.rmtree(APP)
        runtime(APP / 'Resources/runtime')
    if not args.runtime_only:
        desktop(APP, DIST / 'windows-resources', False)
        if not args.desktop_only:
            archive = DIST / (NAME + '-preview.zip')
            checksum = pack(APP, archive)
            if args.candidate_setup:
                installer(archive, checksum, setup)


if __name__ == '__main__':
    main()
