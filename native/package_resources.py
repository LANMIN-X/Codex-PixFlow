"""One allowlist for both desktop packages. Never copy a whole working directory."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[1]
COMMON = ('VERSION', 'BUILD', 'server.py', 'backend/*.py', 'backend/wheels', 'frontend', 'skills',
          'licenses', 'native/brand/*.svg', 'docs/GUIDE.md', 'docs/V7.md')
CATALOG_COMMIT = 'e6a98631d4ee511fe4f469e3f1b76242b2fb54b0'
CATALOG_HASHES = {
    'style-catalog-pixflow-3.json': '99c82e6f9bca0ab18a32361aba01a14bd87b3281f2dd236dc22f73cb47b9d1a8',
    'workflows-pixflow-general-2.json': 'f58b2460c3d10b01ff926dc35251a922a1da521dab91bae5da1d0ceda6436dc1',
}
LOCK = 'shared-resources.json'


def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT).decode().strip('\n')


def shared_files():
    paths = git('ls-files', '-z', '--', *COMMON).split('\0')
    return [p for p in paths if p and not p.startswith('backend/windows_')]


def manifest(files):
    hashes = {name: hashlib.sha256((ROOT / name).read_bytes()).hexdigest() for name in files}
    if hashes['frontend/workflows.json'] != CATALOG_HASHES['workflows-pixflow-general-2.json']:
        raise ValueError('Bundled workflows differ from the pinned catalog')
    return dict(sourceCommit=git('rev-parse', 'HEAD'), resourcesCommit=CATALOG_COMMIT,
                catalogs=CATALOG_HASHES, files=hashes)


def stage(target, destination):
    files = shared_files()
    if target == 'mac':
        extra = ['README.md', 'native/update.pub']
    elif target == 'windows':
        extra = ['docs/WINDOWS.md', *git('ls-files', '--', 'backend/windows_*.py').splitlines()]
    else:
        raise ValueError(target)
    for name in files + extra:
        src = ROOT / name
        if not src.is_file() or src.resolve() != src:
            raise ValueError('Unexpected source file ' + name)
        dest = destination / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy(src, dest)
    if os.environ.get('PIXF_CANDIDATE') == '1':
        (destination / 'runtime-candidate').write_text('Python runtime candidate\n')
    license_path = 'Depth-LICENSE.txt' if target == 'mac' else 'native/Depth-LICENSE.txt'
    shutil.copyfile(ROOT / 'native/Depth-LICENSE.txt', destination / license_path)
    (destination / LOCK).write_text(json.dumps(manifest(files), sort_keys=True, indent=2) + '\n')


def catalog_snapshot(resources, snapshot):
    snapshot.mkdir(parents=True, exist_ok=True)
    for name, expected in CATALOG_HASHES.items():
        for ref in (CATALOG_COMMIT, 'resources'):
            url = f'https://raw.githubusercontent.com/LANMIN-X/Codex-PixFlow/{ref}/{name}'
            data = subprocess.check_output(['curl', '--proto', '=https', '--proto-redir', '=https',
                                           '--max-time', '45', '--retry', '2', '-fsSL', url])
            if hashlib.sha256(data).hexdigest() != expected:
                raise ValueError(f'Public catalog differs from package lock: {ref}/{name}')
        if name.startswith('workflows-') and data != (resources / 'frontend/workflows.json').read_bytes():
            raise ValueError('Bundled workflow catalog differs')
        (snapshot / name).write_bytes(data)


def verify_nodes(resources, nodes, channel, version, source):
    subprocess.run(['node', str(ROOT / 'native/verify-nodes.cjs'), str(nodes),
                    str(resources / 'native/update.pub'), channel, version],
                   input=source.encode(), check=True)


def node_pack(resources, channel):
    # Run the host tool even when cross-compiling the Windows package.
    env = dict(os.environ, GOTOOLCHAIN='go1.27.5', GOSUMDB='sum.golang.org')
    for key in ('GOOS', 'GOARCH'):
        env.pop(key, None)
    return json.loads(subprocess.check_output(
        ['go', 'run', './cmd/nodebundle', str(resources.resolve()), channel], cwd=ROOT/'native', env=env))


def mac_nodes(snapshot, resources):
    channel = 'pixflow-3'
    pack = node_pack(resources, channel)
    version, source = pack['version'], pack['source']
    nodes = snapshot / f'nodes-{channel}.json'
    baseline = ROOT / 'native/resources' / nodes.name
    old = json.loads(baseline.read_bytes())
    if version == old['version']:
        shutil.copyfile(baseline, nodes)
    else:
        if tuple(map(int, version.split('.'))) <= tuple(map(int, old['version'].split('.'))):
            raise ValueError('节点库版本回退')
        subprocess.run(['node', '--input-type=module', '--check'], input=source.encode(), check=True)
        message = f"Codex PixFlow nodes\n{channel}\n{pack['api']}\n{version}\n{source}"
        signature = subprocess.check_output(['swift', 'release.swift', 'nodes'], cwd=ROOT/'native',
                                            input=message.encode()).decode().strip()
        pack['signature'] = signature
        nodes.write_text(json.dumps(pack, ensure_ascii=False) + '\n', encoding='utf-8')
    verify_nodes(resources, nodes, channel, version, source)
    return nodes, version


def mac_snapshot(resources):
    snapshot = ROOT / 'dist/mac-resources'
    catalog_snapshot(resources, snapshot)
    channel = 'pixflow-3'
    nodes, version = mac_nodes(snapshot, resources)
    shutil.copyfile(nodes, resources / nodes.name)
    metadata = dict(sourceCommit=git('rev-parse','HEAD'), resourcesCommit=CATALOG_COMMIT,
                    nodeChannel=channel, nodeVersion=version, sha256={**CATALOG_HASHES,
                    nodes.name: hashlib.sha256(nodes.read_bytes()).hexdigest()})
    (resources / 'resources-lock.json').write_text(json.dumps(metadata, indent=2) + '\n')
    shutil.copyfile(resources / 'resources-lock.json', snapshot / 'resources-lock.json')


def verify(mac, archive):
    files = shared_files()
    expected = manifest(files)
    with zipfile.ZipFile(archive) as win:
        prefix = 'Codex PixFlow/Resources/'
        if len(set(win.namelist())) != len(win.namelist()):
            raise ValueError('Duplicate ZIP entries')
        def read_win(name):
            return win.read(prefix + name)
        if json.loads((mac / LOCK).read_bytes()) != expected or json.loads(read_win(LOCK)) != expected:
            raise ValueError('Shared manifest or source commit differs')
        for name in files:
            data = (ROOT / name).read_bytes()
            if (mac / name).read_bytes() != data or read_win(name) != data:
                raise ValueError('Shared resource differs: ' + name)
        public = (ROOT / 'native/update.pub').read_bytes()
        preview = json.loads(read_win('resources-lock.json'))
        key = read_win('native/update.pub')
        if ((mac / 'native/update.pub').read_bytes() != public or key.strip() == public.strip()
                or hashlib.sha256(key).hexdigest() != preview['sha256']['preview.pub']
                or preview['applicationUpdates'] or preview['nodeUpdates']
                or preview['nodeChannel'] != 'pixflow-windows-1'
                or preview['sourceCommit'] != expected['sourceCommit']
                or preview['resourcesCommit'] != CATALOG_COMMIT
                or any(preview['sha256'][k] != v for k, v in CATALOG_HASHES.items())):
            raise ValueError('Unexpected update key, channel or resource lock')
        if list((mac / 'backend').glob('windows_*.py')) or (mac / 'runtime/python.exe').exists():
            raise ValueError('Windows files in macOS package')
        if any(n.endswith(('.dylib', 'PixDepth', 'update-darwin-arm64.json')) for n in win.namelist()):
            raise ValueError('macOS files in Windows package')
    print(f"{len(files)} shared files verified at {expected['sourceCommit']}")


if __name__ == '__main__':
    if sys.argv[1:] == ['verify']:
        dist = ROOT / 'dist'
        version = (ROOT / 'VERSION').read_text().strip()
        verify(dist / 'Codex PixFlow.app/Contents/Resources',
               dist / f'Codex-PixFlow-{version}-windows-x64-preview.zip')
    else:
        stage(sys.argv[1], Path(sys.argv[2]))
        if sys.argv[1] == 'mac':
            mac_snapshot(Path(sys.argv[2]))
