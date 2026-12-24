"""Prepare independent local resource releases without writing to any remote."""
import argparse
from datetime import datetime
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

from package_resources import ROOT, CATALOG_COMMIT, CATALOG_HASHES, mac_nodes, git


def catalog_file(catalog, name, source, target):
    baseline = subprocess.check_output(['git', 'show', f'{CATALOG_COMMIT}:{name}'], cwd=ROOT)
    if hashlib.sha256(baseline).hexdigest() != CATALOG_HASHES[name]:
        raise ValueError('目录基线校验失败')
    data = source.read_bytes() if source else baseline
    workflows = name == catalog.WORKFLOW_REMOTE
    parse = catalog.parse_workflows if workflows else catalog.parse_style_gallery
    old, new = parse(baseline), parse(data)
    if workflows and not catalog.compatible_workflows(old, new):
        raise ValueError('工作流集合不兼容')
    if data != baseline and catalog.version(new) <= catalog.version(old):
        raise ValueError('修改目录后必须递增版本')
    (target / name).write_bytes(data)


def build(args, target, tmp):
    os.environ['FLOW_DATA'] = str(tmp)
    sys.path.insert(0, str(ROOT))
    from backend import catalog, node_library
    if args.kind in ('resources', 'nodes'):
        mac_nodes(node_library, target, ROOT)
        channel = 'pixflow-windows-1'
        version, definitions = node_library.bundle(channel)
        pack = dict(channel=channel, api=node_library.API, version=version, source='export default ' + definitions)
        file = target / f'nodes-{channel}.json'
        native = ROOT / 'native'
        subprocess.run(['node', native/'windows/sign-nodes.cjs', file, tmp/'windows.pub', 'release'],
                       input=json.dumps(pack).encode(), check=True)
        subprocess.run(['node', native/'verify-nodes.cjs', file, native/'windows/update.pub', channel, version],
                       input=pack['source'].encode(), check=True)
    if args.kind in ('resources', 'workflows'):
        catalog_file(catalog, catalog.WORKFLOW_REMOTE, ROOT/'frontend/workflows.json', target)
    if args.kind in ('resources', 'styles'):
        catalog_file(catalog, catalog.style_gallery.FILENAME, args.styles, target)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('kind', choices=['resources','nodes','workflows','styles'])
    parser.add_argument('--styles', type=Path)
    args = parser.parse_args()
    root = ROOT/'dist/resource-releases'
    root.mkdir(parents=True, exist_ok=True)
    out = root / f"{args.kind}-{git('rev-parse','--short','HEAD')}-{datetime.now():%Y%m%d-%H%M%S-%f}"
    with tempfile.TemporaryDirectory(dir=root) as work:
        stage = Path(work)/'release'
        target = stage/'resources'
        target.mkdir(parents=True)
        build(args, target, Path(work))
        sums = [f'{hashlib.sha256(p.read_bytes()).hexdigest()}  resources/{p.name}\n' for p in sorted(target.iterdir())]
        (stage/'SHA256SUMS').write_text(''.join(sums))
        stage.rename(out)
    print(out)
