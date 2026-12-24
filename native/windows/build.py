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
sys.path.insert(0, str(HERE.parent))
from package_resources import ROOT, CATALOG_COMMIT, CATALOG_HASHES, stage, catalog_snapshot, verify_nodes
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
            archive.extractall(target)
    # Embeddable CPython ignores user site, PYTHONPATH and the working directory.
    (target / 'python313._pth').write_text('python313.zip\n.\n..\n', encoding='ascii')


def desktop():
    APP.mkdir(parents=True, exist_ok=True)
    pkg = 'github.com/egoist/mygo'
    flags = (f'-H=windowsgui -s -w -X {pkg}.production=1 '
             f'-X {pkg}.packageIdentifier=local.pixflow.windows.preview -X {pkg}.packageVersion={VERSION}')
    if os.environ.get('PIXF_CANDIDATE') == '1':
        flags = flags.replace('local.pixflow.windows.preview', 'local.pixflow.windows.runtime-candidate') + ' -X main.candidate=1'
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
    stage('windows', RES)
    (APP / 'Windows 使用说明.txt').write_text((ROOT / 'docs/WINDOWS.md').read_text(encoding='utf8'), encoding='utf-8-sig')
    resources()


def resources():
    """Check both the immutable resource commit and the client's public URL."""
    snapshot = DIST / 'windows-resources'
    snapshot.mkdir(exist_ok=True)
    commit, expected = CATALOG_COMMIT, CATALOG_HASHES
    # Use the actual packaged modules and definitions, in an isolated data directory.
    with tempfile.TemporaryDirectory() as work:
        os.environ['FLOW_DATA'] = work
        sys.path.insert(0, str(RES))
        from backend import catalog, node_library
        version, definitions = node_library.bundle('pixflow-windows-1')
        catalog_snapshot(RES, snapshot)
        catalog.parse_workflows((snapshot / catalog.WORKFLOW_REMOTE).read_bytes())
        catalog.parse_style_gallery((snapshot / catalog.style_gallery.FILENAME).read_bytes())
    pack = dict(channel='pixflow-windows-1', api=node_library.API, version=version,
                source='export default ' + definitions)
    subprocess.run(['node', '--input-type=module', '--check'], input=pack['source'].encode(), check=True)
    nodes = snapshot / 'nodes-pixflow-windows-1.json'
    pub = RES / 'native/update.pub'
    subprocess.run(['node', str(HERE / 'preview-nodes.cjs'), str(nodes), str(pub)],
                   input=json.dumps(pack).encode(), check=True)
    verify_nodes(RES, nodes, pack['channel'], version, definitions)
    shutil.copyfile(nodes, RES / nodes.name)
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
