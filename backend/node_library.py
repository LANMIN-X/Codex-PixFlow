"""Build one node module from the bundled definitions. Remote code is verified in the WebView."""
import json
import re
import subprocess
from pathlib import Path

from .catalog import download_url

ROOT = Path(__file__).resolve().parents[1]
DIRECTORY = ROOT / 'frontend' / 'nodes'
REMOTE = 'https://raw.githubusercontent.com/LANMIN-X/Codex-PixFlow/nodes/nodes.json'
API = 1


def bundle():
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
    metadata = json.dumps(dict(manifest, api=API), ensure_ascii=False)
    return manifest['version'], '({...' + metadata + ',nodes:{\n' + ',\n'.join(definitions) + '\n}})'


def builtin_script():
    key = (ROOT / 'native' / 'update.pub').read_text().strip()
    return f'const nodePublicKey={json.dumps(key)},bundledNodes={bundle()[1]};'.encode()


def remote():
    return json.loads(download_url(REMOTE, 1024 * 1024))


def release():
    version, source = bundle()
    source = 'export default ' + source
    subprocess.run(['node', '--input-type=module', '--check'], input=source.encode(), check=True)
    message = f'Codex PixFlow nodes\n{API}\n{version}\n{source}'.encode()
    signature = subprocess.check_output(['swift', 'release.swift', 'nodes'], cwd=ROOT / 'native',
                                        input=message).decode().strip()
    target = ROOT / 'dist' / 'nodes' / 'nodes.json'
    target.parent.mkdir(parents=True, exist_ok=True)
    package = dict(version=version, api=API, source=source, signature=signature)
    target.write_text(json.dumps(package, ensure_ascii=False) + '\n', encoding='utf-8')
    print(target)


if __name__ == '__main__':
    release()
