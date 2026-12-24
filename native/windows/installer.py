"""Wrap a verified lightweight Windows candidate in a per-user NSIS installer."""
import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import tempfile
import zipfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
DIST = ROOT / 'dist'
VERSION = (ROOT / 'VERSION').read_text().strip()
ARCHIVE = DIST / f'Codex-PixFlow-{VERSION}-windows-x64-preview.zip'


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def extract(archive, expected, dest):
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
    if (not (res / 'runtime-candidate').is_file() or (res / 'VERSION').read_text().strip() != VERSION
            or not (dest / 'Codex PixFlow.exe').is_file() or not (res / 'runtime/python.exe').is_file()
            or not lock['preview'] or lock['nodeChannel'] != 'pixflow-windows-1'
            or lock['sourceCommit'] != meta['sourceCommit'] or (res / 'runtime/packages').exists()):
        raise ValueError('Expected a lightweight Windows candidate')
    for name, checksum in meta['files'].items():
        if PurePosixPath('Resources', name) not in files or digest(res / name) != checksum:
            raise ValueError('Shared resource mismatch: ' + name)
    for name in ['nodes-pixflow-windows-1.json', 'preview.pub']:
        if digest(res / ('native/update.pub' if name == 'preview.pub' else name)) != lock['sha256'][name]:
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


def build_ui(work):
    # NSIS uses a 32-bit Unicode host. The plugin is local, built from source.
    compiler = os.environ.get('MAKENSIS', 'makensis')
    nsis = Path(os.environ['NSISDIR']) if 'NSISDIR' in os.environ else (
        Path(shutil.which(compiler)).resolve().parents[1] / 'share/nsis')
    sdk = nsis / 'Examples/Plugin'
    if not (sdk / 'nsis/pluginapi.h').is_file():
        raise FileNotFoundError('NSIS plugin SDK not found. Set NSISDIR to share/nsis.')
    subprocess.run([os.environ.get('ZIG', 'zig'), 'cc', '-target', 'x86-windows-gnu',
                    '-shared', '-Os', '-s', '-DUNICODE', '-D_UNICODE', '-isystem', str(sdk),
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


def build(archive, expected):
    output = DIST / f'Codex-PixFlow-{VERSION}-windows-x64-candidate-Setup.exe'
    with tempfile.TemporaryDirectory(dir=DIST, prefix='.nsis-') as tmp:
        work = Path(tmp)
        payload = work / 'payload'
        files, commit = extract(archive, expected, payload)
        build_ui(work)
        size = sum((payload / p).stat().st_size for p in files)
        (work / 'remove.nsh').write_text(removal_script(files), encoding='utf-8-sig')
        shutil.copyfile(HERE / 'setup.nsi', work / 'setup.nsi')
        subprocess.run(['magick', str(HERE / 'icon.png'), '-define', 'icon:auto-resize=256,64,48,32,24,16',
                        'pixflow.ico'], cwd=work, check=True)
        subprocess.run([os.environ.get('MAKENSIS', 'makensis'), '-WX', '-INPUTCHARSET', 'UTF8',
                        '-DVERSION=' + VERSION, '-DSIZE=' + str((size + 1023) // 1024),
                        '-DREV=' + commit[:7], 'setup.nsi'], cwd=work, check=True)
        (work / 'PixFlowInstaller.exe').replace(output)
    checksum = digest(output)
    output.with_suffix('.exe.sha256').write_text(f'{checksum}  {output.name}\n')
    print(f'{output} {checksum}\n{len(files)} files, {size} bytes, app {commit}, ZIP {expected}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--archive', type=Path, default=ARCHIVE)
    parser.add_argument('--sha256', help='Expected SHA-256, defaults to the build sidecar')
    args = parser.parse_args()
    build(args.archive, args.sha256 or args.archive.with_suffix('.sha256').read_text().split()[0])
