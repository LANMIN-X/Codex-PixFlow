"""Build one node module from the bundled definitions. Remote code is verified in the WebView."""
import json
import re
import sys
import subprocess
from pathlib import Path
from urllib.error import HTTPError

from .catalog import download

ROOT = Path(__file__).resolve().parents[1]
DIRECTORY = ROOT / 'frontend' / 'nodes'
API = 1
# This channel requires the 17-kind host (including resolution) and signs its own envelope.
# Older clients continue to use resources/nodes.json with the earlier signature format.
CHANNEL = 'pixflow-windows-1' if sys.platform == 'win32' else (
    'pixflow-3' if (ROOT / 'nodes-pixflow-3.json').is_file() else 'pixflow-2')
REMOTE_FILE = f'nodes-{CHANNEL}.json'


def bundle(channel=CHANNEL):
    manifest = json.loads((DIRECTORY / 'library.json').read_text(encoding='utf-8'))
    ids = [key for _, _, group in manifest['groups'] for key in group]
    if len(set(ids)) != len(ids) or set(ids) != {p.stem for p in DIRECTORY.glob('*.js')}:
        raise ValueError('节点文件与分组清单不一致')
    if not re.fullmatch(r'\d+\.\d+\.\d+', manifest['version']):
        raise ValueError('节点库版本无效')
    definitions = []
    for key in ids:
        if not re.fullmatch('[a-z][A-Za-z0-9]*', key):
            raise ValueError('节点标识无效')
        source = (DIRECTORY / (key + '.js')).read_text(encoding='utf-8').strip()
        definitions.append(f'{key}:{source}')
    metadata = json.dumps(dict(manifest, api=API, channel=channel), ensure_ascii=False)
    return manifest['version'], '({...' + metadata + ',nodes:{\n' + ',\n'.join(definitions) + '\n}})'


def updates_enabled():
    return sys.platform != 'win32' or (ROOT / 'windows-release').is_file()


def builtin_script():
    key = (ROOT / 'native' / 'update.pub').read_text().strip()
    return f'const nodeUpdatesEnabled={json.dumps(updates_enabled())},nodePublicKey={json.dumps(key)},bundledNodes={bundle()[1]};'.encode()


def remote():
    if not updates_enabled():
        raise ValueError('Windows 版仅使用内置节点库')
    if (ROOT / 'runtime-candidate').is_file():
        return json.loads((ROOT / REMOTE_FILE).read_bytes())
    try:
        pack = json.loads(download(REMOTE_FILE, 1024 * 1024))
    except HTTPError as exc:
        # A new desktop channel can ship locally before its first publication.
        # Never substitute the incompatible pixflow-2 channel or mask other errors.
        local = ROOT / REMOTE_FILE
        if exc.code != 404 or CHANNEL not in ('pixflow-3', 'pixflow-windows-1') or not local.is_file():
            raise
        exc.close()
        pack = json.loads(local.read_bytes())
        version, source = bundle()
        if pack['version'] != version or pack['source'] != 'export default ' + source:
            raise ValueError('节点快照与当前内置库不一致')
        return dict(pack, localSnapshot=True)
    pack.pop('localSnapshot', None)
    return pack


if __name__ == '__main__':
    subprocess.run(['make', 'nodes'], cwd=ROOT, check=True)
