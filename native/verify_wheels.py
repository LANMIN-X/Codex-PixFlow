"""Audit locked wheel bytes, RECORDs and dependency closure against the TUNA simple index."""
import argparse
import email
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import subprocess
from urllib.parse import unquote, urljoin
import zipfile

from packaging.markers import default_environment
from packaging.requirements import Requirement
from packaging.utils import canonicalize_name

LOCKS = Path(__file__).resolve().parents[1] / 'backend/wheels'
MIRROR = 'https://mirrors.tuna.tsinghua.edu.cn/pypi/web'


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.hrefs = []

    def handle_starttag(self, tag, attrs):
        if tag == 'a':
            self.hrefs.append(dict(attrs).get('href', ''))


def download(url):
    return subprocess.check_output(['curl', '--proto', '=https', '--proto-redir', '=https',
                                    '--max-time', '120', '--retry', '2', '-fsSL', url])


def verify(platform, cache):
    lock = json.loads((LOCKS / (platform + '.json')).read_bytes())
    env = dict(default_environment(), python_version='3.13', python_full_version='3.13.17',
               implementation_name='cpython', implementation_version='3.13.17', extra='')
    if platform == 'darwin-arm64':
        env.update(platform_machine='arm64', sys_platform='darwin', os_name='posix', platform_system='Darwin')
    else:
        env.update(platform_machine='AMD64', sys_platform='win32', os_name='nt', platform_system='Windows')
    versions = {canonicalize_name(p['name']): p['version'] for p in lock['packages']}
    records = LOCKS / (platform + '-records.zip')
    if hashlib.sha256(records.read_bytes()).hexdigest() != lock['recordsSHA256']:
        raise ValueError('Unexpected RECORD archive')
    with zipfile.ZipFile(records) as manifest:
        for p in lock['packages']:
            url = MIRROR + '/simple/' + p['name'] + '/'
            links = Links()
            links.feed(download(url).decode())
            expected = MIRROR + p['path'] + '#sha256=' + p['sha256']
            if not any(urljoin(url, unquote(h)) == expected for h in links.hrefs):
                raise ValueError('Missing pinned index entry: ' + p['file'])
            wheel = cache / p['file']
            data = download(MIRROR + p['path'])
            if hashlib.sha256(data).hexdigest() != p['sha256'] or len(data) != p['size']:
                raise ValueError('Wheel checksum differs: ' + p['file'])
            wheel.write_bytes(data)
            with zipfile.ZipFile(wheel) as z:
                record = next(n for n in z.namelist() if n.endswith('.dist-info/RECORD'))
                if z.read(record) != manifest.read(p['name']):
                    raise ValueError('Pinned RECORD differs: ' + p['file'])
                metadata = email.message_from_bytes(z.read(record.replace('/RECORD', '/METADATA')))
                for dep in map(Requirement, metadata.get_all('Requires-Dist', [])):
                    if dep.marker and not dep.marker.evaluate(env):
                        continue
                    version = versions.get(canonicalize_name(dep.name))
                    if not version or not dep.specifier.contains(version):
                        raise ValueError(f'{p["name"]} requires {dep}, got {version}')
            print(platform, p['file'], len(data), p['sha256'], flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('cache', type=Path)
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    for target in ('darwin-arm64', 'windows-x64'):
        verify(target, args.cache)
