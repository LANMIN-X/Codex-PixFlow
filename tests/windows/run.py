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
    if os.environ.get('PIXFLOW_FIXTURE_SITE'):
        from tests.runtime_fixture import setup
        setup(resources, os.environ['PIXFLOW_FIXTURE_SITE'])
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
