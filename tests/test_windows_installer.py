"""Test ZIP admission and NSIS removal scopes without a Windows host."""
import hashlib
import json
from pathlib import Path, PurePosixPath
import tempfile
import unittest
import zipfile

from native.windows import installer


class WindowsInstaller(unittest.TestCase):
    def setUp(self):
        work = tempfile.TemporaryDirectory()
        self.addCleanup(work.cleanup)
        self.root = Path(work.name)
        self.archive = self.root / 'candidate.zip'

    def fixture(self, extra=None):
        sha = hashlib.sha256(b'fixture').hexdigest()
        files = {
            'Codex PixFlow.exe': b'fixture',
            'Resources/runtime/python.exe': b'fixture',
            'Resources/runtime-candidate': b'fixture',
            'Resources/native/update.pub': b'fixture',
            'Resources/nodes-pixflow-windows-1.json': b'fixture',
            'Resources/VERSION': installer.VERSION,
            'Resources/shared-resources.json': json.dumps(dict(
                sourceCommit='a' * 40, files={'runtime/python.exe': sha})),
            'Resources/resources-lock.json': json.dumps(dict(
                sourceCommit='a' * 40, preview=True, nodeChannel='pixflow-windows-1',
                sha256={'nodes-pixflow-windows-1.json': sha, 'preview.pub': sha})),
        }
        files.update(extra or {})
        with zipfile.ZipFile(self.archive, 'w') as z:
            for name, data in files.items():
                if data is not None:
                    z.writestr('Codex PixFlow/' + name, data)
        return installer.digest(self.archive)

    def test_verified_payload_and_non_recursive_removal(self):
        files, commit = installer.extract(self.archive, self.fixture(), self.root / 'ok')
        self.assertIn(PurePosixPath('Codex PixFlow.exe'), files)
        self.assertEqual(commit, 'a' * 40)
        cleanup = installer.removal_script(files)
        self.assertIn('CheckFolder "${BASE}\\Resources\\runtime"', cleanup)
        self.assertNotIn('RMDir /r', cleanup)
        self.assertNotIn('$LOCALAPPDATA', cleanup)
        self.assertNotIn('*', cleanup)
        self.assertLess(cleanup.index('Delete "${BASE}\\Resources\\runtime\\python.exe"'),
                        cleanup.index('RMDir "${BASE}\\Resources\\runtime"'))

    def test_changed_archive_is_refused_before_extracting(self):
        self.fixture()
        with self.assertRaisesRegex(ValueError, 'checksum'):
            installer.extract(self.archive, '0' * 64, self.root / 'bad')
        self.assertFalse((self.root / 'bad').exists())

    def test_reject_wrong_channel_and_conflicting_paths(self):
        for i, update in enumerate([{'Resources/runtime-candidate': None}, {'../outside': b'x'},
                                    {'Resources/runtime/python.exe': b'changed'},
                                    {'Resources/native/update.pub': b'wrong key'},
                                    {'codex pixflow.exe': b'duplicate'}, {'$INSTDIR': b'text'},
                                    {'Resources/runtime/packages/x': b'old site'}]):
            with self.subTest(i=i), self.assertRaises(ValueError):
                installer.extract(self.archive, self.fixture(update), self.root / str(i))
        self.assertFalse((self.root / 'outside').exists())
