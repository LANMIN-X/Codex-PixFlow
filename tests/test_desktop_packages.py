"""Check the shared packaging contract without downloading runtimes or using signing keys."""
import hashlib
import json
from pathlib import Path
import tempfile
import unittest
import zipfile

from native import package_resources as pkg


class DesktopPackages(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.mac, self.win = Path(tmp.name)/'mac', Path(tmp.name)/'win'
        self.archive = Path(tmp.name)/'win.zip'
        pkg.stage('mac', self.mac)
        pkg.stage('windows', self.win)
        self.preview_key = self.win/'native/update.pub'
        self.preview_key.write_bytes(b'preview-fixture')
        self.lock = self.win/'resources-lock.json'
        self.lock.write_text(json.dumps(dict(
            sha256={**pkg.CATALOG_HASHES, 'preview.pub': hashlib.sha256(self.preview_key.read_bytes()).hexdigest()},
            nodeChannel='pixflow-windows-1', sourceCommit=pkg.git('rev-parse','HEAD'),
            resourcesCommit=pkg.CATALOG_COMMIT, applicationUpdates=False, nodeUpdates=False)))

    def check_packages(self):
        with zipfile.ZipFile(self.archive, 'w') as archive:
            for path in self.win.rglob('*'):
                if path.is_file():
                    archive.write(path, 'Codex PixFlow/Resources/'+path.relative_to(self.win).as_posix())
        pkg.verify(self.mac, self.archive)

    def test_shared_sources_and_target_specific_files(self):
        self.check_packages()
        self.assertTrue((self.win/'backend/windows_depth.py').is_file())
        self.assertFalse((self.mac/'backend/windows_depth.py').exists())
        self.assertTrue((self.mac/'backend/pixflow_mcp.py').stat().st_mode & 0o111)
        self.assertIn('backend/v7/runner.py', pkg.shared_files())
        self.assertIn('frontend/nodes/resolution.js', pkg.shared_files())

    def test_stale_or_changed_shared_files_fail(self):
        for root, name in [(self.win, 'frontend/app.js'), (self.mac, 'backend/generation.py'),
                           (self.mac, 'frontend/workflows.json'), (self.win, pkg.LOCK)]:
            with self.subTest(name=name):
                path = root/name
                original = path.read_bytes()
                path.write_bytes(b'{}')
                with self.assertRaises(ValueError):
                    self.check_packages()
                path.write_bytes(original)

    def test_reject_shared_key_and_windows_updates(self):
        config = json.loads(self.lock.read_bytes())
        for change in (dict(nodeChannel='pixflow-2'), dict(applicationUpdates=True), dict(nodeUpdates=True)):
            self.lock.write_text(json.dumps({**config, **change}))
            with self.assertRaises(ValueError):
                self.check_packages()
        self.preview_key.write_bytes((self.mac/'native/update.pub').read_bytes())
        config['sha256']['preview.pub'] = hashlib.sha256(self.preview_key.read_bytes()).hexdigest()
        self.lock.write_text(json.dumps(config))
        with self.assertRaises(ValueError):
            self.check_packages()
