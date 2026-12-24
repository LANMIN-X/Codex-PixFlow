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


def builtin_script():
    key = (ROOT / 'native' / 'update.pub').read_text().strip()
    return f'const nodePublicKey={json.dumps(key)},bundledNodes={bundle()[1]};'.encode()


def remote():
    if sys.platform == 'win32':
        raise ValueError('Windows 版仅使用内置节点库')
    if (ROOT / 'runtime-candidate').is_file():
        return json.loads((ROOT / REMOTE_FILE).read_bytes())
    try:
        pack = json.loads(download(REMOTE_FILE, 1024 * 1024))
    except HTTPError as exc:
        # The new Mac channel can ship locally before its first publication.
        # Never substitute the incompatible pixflow-2 channel or mask other errors.
        local = ROOT / REMOTE_FILE
        if exc.code != 404 or CHANNEL != 'pixflow-3' or not local.is_file():
            raise
        exc.close()
        pack = json.loads(local.read_bytes())
        version, source = bundle()
        if pack['version'] != version or pack['source'] != 'export default ' + source:
            raise ValueError('节点快照与当前内置库不一致')
        return dict(pack, localSnapshot=True)
    pack.pop('localSnapshot', None)
    return pack


def release():
    if sys.platform == 'win32':
        raise ValueError('Windows 版使用独立的构建与校验流程')
    version, source = bundle()
    source = 'export default ' + source
    subprocess.run(['node', '--input-type=module', '--check'], input=source.encode(), check=True)
    message = f'Codex PixFlow nodes\n{CHANNEL}\n{API}\n{version}\n{source}'.encode()
    signature = subprocess.check_output(['swift', 'release.swift', 'nodes'], cwd=ROOT / 'native',
                                        input=message).decode().strip()
    target = ROOT / 'dist' / 'nodes' / REMOTE_FILE
    target.parent.mkdir(parents=True, exist_ok=True)
    package = dict(version=version, api=API, channel=CHANNEL, source=source, signature=signature)
    target.write_text(json.dumps(package, ensure_ascii=False) + '\n', encoding='utf-8')
    print(target)


if __name__ == '__main__':
    release()
