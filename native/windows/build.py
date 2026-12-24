"""Build the x64 portable preview from tracked resources and hash-pinned Windows binaries."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import zipfile

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
DIST = ROOT / 'dist'
CACHE = DIST / 'cache'
APP = DIST / 'windows' / 'Codex PixFlow'
RES = APP / 'Resources'
VERSION = (ROOT / 'VERSION').read_text().strip()
NAME = f'Codex-PixFlow-{VERSION}-windows-x64-preview'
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
            archive.extractall(target if path.suffix == '.zip' else target / 'packages')
    # Embeddable CPython ignores user site, PYTHONPATH and the working directory.
    (target / 'python313._pth').write_text('python313.zip\n.\npackages\n..\n', encoding='ascii')


def desktop():
    APP.mkdir(parents=True, exist_ok=True)
    pkg = 'github.com/egoist/mygo'
    flags = (f'-H=windowsgui -s -w -X {pkg}.production=1 '
             f'-X {pkg}.packageIdentifier=local.pixflow.windows.preview -X {pkg}.packageVersion={VERSION}')
    native = ROOT / 'native'
    icon = native / 'pixflow_windows_amd64.syso'
    if icon.exists():
        raise FileExistsError(icon)
    try:
        subprocess.run(['go', 'run', 'github.com/tc-hib/go-winres@v0.3.3', 'simply', '--arch', 'amd64',
                        '--manifest', 'gui', '--icon', 'windows/icon.png', '--out', 'pixflow',
                        '--product-name', 'Codex PixFlow', '--file-description', 'Codex PixFlow Windows Preview',
                        '--product-version', VERSION+'.2', '--file-version', VERSION+'.2'],
                       cwd=native, env=dict(os.environ, GOTOOLCHAIN=GO['GOTOOLCHAIN'], GOSUMDB=GO['GOSUMDB']), check=True)
        subprocess.run(['go', 'build', '-trimpath', '-ldflags', flags, '-o', str(APP / 'Codex PixFlow.exe'), '.'],
                       env=GO, cwd=native, check=True)
    finally:
        icon.unlink(missing_ok=True)
    RES.mkdir(exist_ok=True)
    for mod, filename in [(pkg,'MyGo-LICENSE'), ('github.com/Microsoft/go-winio','go-winio-LICENSE')]:
        dep = subprocess.check_output(['go', 'list', '-m', '-f', '{{.Dir}}', mod], env=GO, cwd=native, text=True).strip()
        shutil.copyfile(Path(dep) / 'LICENSE', RES / filename)
    files = subprocess.check_output(['git','ls-files','-z','--','backend/*.py','frontend','licenses',
                                     'native/brand/*.svg','native/Depth-LICENSE.txt',
                                     'docs/WINDOWS.md','docs/GUIDE.md','docs/V7.md','skills','VERSION','BUILD','server.py'],
                                    cwd=ROOT).decode().split('\0')
    for name in filter(None, files):
        src = ROOT / name
        if src.is_symlink() or not src.is_file():
            raise ValueError('Unexpected source file ' + name)
        dest = RES / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, dest)
    (APP / 'Windows 使用说明.txt').write_text((ROOT / 'docs/WINDOWS.md').read_text(encoding='utf8'), encoding='utf-8-sig')
    resources()


def resources():
    """Check both the immutable resource commit and the client's public URL."""
    snapshot = DIST / 'windows-resources'
    snapshot.mkdir(exist_ok=True)
    commit = '41811a429b64dfb21891b26bcbbe3e3d957ff796'
    expected = {
        'style-catalog-pixflow-3.json': '99c82e6f9bca0ab18a32361aba01a14bd87b3281f2dd236dc22f73cb47b9d1a8',
        'workflows-pixflow-general-2.json': 'f58b2460c3d10b01ff926dc35251a922a1da521dab91bae5da1d0ceda6436dc1',
    }
    # Use the actual packaged modules and definitions, in an isolated data directory.
    with tempfile.TemporaryDirectory() as work:
        os.environ['FLOW_DATA'] = work
        sys.path.insert(0, str(RES))
        from backend import catalog, node_library
        version, definitions = node_library.bundle('pixflow-windows-1')
        for name, sha in expected.items():
            for ref in (commit, 'resources'):
                url = f'https://raw.githubusercontent.com/LANMIN-X/Codex-PixFlow/{ref}/{name}'
                data = subprocess.check_output(['curl', '--proto', '=https', '--retry', '2', '-fsS', url])
                if hashlib.sha256(data).hexdigest() != sha:
                    raise ValueError(f'Unexpected public resource: {ref}/{name}')
            if name == catalog.WORKFLOW_REMOTE:
                catalog.parse_workflows(data)
                if data != (RES / 'frontend/workflows.json').read_bytes():
                    raise ValueError('Bundled templates differ from public resource')
            else:
                catalog.parse_style_gallery(data)
            (snapshot / name).write_bytes(data)
    pack = dict(channel='pixflow-windows-1', api=node_library.API, version=version,
                source='export default ' + definitions)
    subprocess.run(['node', '--input-type=module', '--check'], input=pack['source'].encode(), check=True)
    nodes = snapshot / 'nodes-pixflow-windows-1.json'
    pub = RES / 'native/update.pub'
    subprocess.run(['node', str(HERE / 'preview-nodes.cjs'), str(nodes), str(pub)],
                   input=json.dumps(pack).encode(), check=True)
    shutil.copyfile(pub, snapshot / 'preview.pub')
    metadata = dict(platform='windows-x64', preview=True, applicationUpdates=False,
                    nodeUpdates=False, nodeSigning='ephemeral-test-key', resourcesCommit=commit,
                    sourceCommit=subprocess.check_output(['git','rev-parse','HEAD'], cwd=ROOT, text=True).strip(),
                    nodeVersion=version, nodeChannel=pack['channel'],
                    workflowVersion=json.loads((snapshot / catalog.WORKFLOW_REMOTE).read_bytes())['version'],
                    styleVersion=json.loads((snapshot / catalog.style_gallery.FILENAME).read_bytes())['version'],
                    sha256={**expected, nodes.name:digest(nodes), 'preview.pub':digest(pub)})
    (RES / 'resources-lock.json').write_text(json.dumps(metadata, indent=2)+'\n', encoding='utf8')
    shutil.copyfile(RES / 'resources-lock.json', snapshot / 'resources-lock.json')


def pack():
    path = DIST / (NAME + '.zip')
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED, compresslevel=5) as z:
        for file in sorted(APP.rglob('*')):
            if file.is_file():
                z.write(file, file.relative_to(APP.parent))
    (DIST / (NAME + '.sha256')).write_text(f'{digest(path)}  {path.name}\n')
    print(path, digest(path))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--runtime-only', action='store_true')
    parser.add_argument('--desktop-only', action='store_true', help='Dev iteration, no archive')
    args = parser.parse_args()
    if not args.desktop_only:
        if not args.runtime_only and subprocess.check_output(['git','status','--porcelain','--untracked-files=no'],cwd=ROOT):
            raise ValueError('Commit the reviewed Windows changes before packaging')
        if APP.exists():
            shutil.rmtree(APP)
        runtime(RES / 'runtime')
    if not args.runtime_only:
        desktop()
        if not args.desktop_only:
            pack()
