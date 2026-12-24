"""Run under the extracted app's embedded interpreter. Never touch real accounts or history."""
from pathlib import Path
import os
import sys
import tempfile
import unittest

source = Path(__file__).resolve().parents[2]
sys.path.append(str(source))
resources = Path(sys.executable).resolve().parents[1]
assert (resources / 'server.py').is_file() and sys.platform == 'win32'
with tempfile.TemporaryDirectory(prefix='PixFlow-离线 ') as work:
    os.environ.update(FLOW_DATA=work, CODEX_HOME=str(Path(work)/'codex'),
                      FLOW_CODEX=str(Path(work)/'missing.exe'),
                      PIXFLOW_FIXTURE_PYTHON=sys.executable,
                      PIXFLOW_FIXTURE_EXE=str(source/'dist/fixture.exe'))
    from backend.runtime_wheels import Records
    from backend.runtime_env import load_lock, PLATFORM, lock_id
    from tests.runtime_fixture import setup
    location = Path(os.environ['LOCALAPPDATA']) / 'Codex PixFlow Candidate/Data/python'
    pool = location / (PLATFORM + '-cp313-' + lock_id())
    site = os.environ.get('PIXFLOW_FIXTURE_SITE')
    if not site:
        import json
        import re
        selection = pool / 'selection.json'
        if not selection.is_file():
            sys.exit('请先在候选应用的「管理内置库」中下载依赖')
        key = json.loads(selection.read_bytes())[0]['generation']
        assert re.fullmatch('[a-f0-9]{12}', key)
        site = pool / key
    Records(load_lock()).verify(Path(site))
    setup(resources, site)
    from tests import test_resolution_partial, test_resolution_archive
    from backend import generation
    assert Path(generation.__file__).resolve().parents[1] == resources
    test_resolution_partial.ROOT = test_resolution_archive.ROOT = resources
    tests = sys.argv[1:] or ['tests.windows.test_host', 'tests.test_resolution_partial',
        'tests.test_resolution_archive.TileArchive.test_16_tiles_resume_preserves_exact_originals_and_reproduction_geometry',
        'tests.test_v7']
    suite = unittest.defaultTestLoader.loadTestsFromNames(tests)
    verdict = unittest.TextTestRunner(stream=sys.stdout, verbosity=2).run(suite)
    if not verdict.wasSuccessful():
        sys.exit(1)
