import hashlib
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import catalog


class CatalogTests(unittest.TestCase):
    def setUp(self):
        root = tempfile.TemporaryDirectory()
        self.addCleanup(root.cleanup)
        path = Path(root.name)
        settings = patch.multiple(catalog, CACHE=path, INDEX=path / 'catalog.json')
        settings.start()
        self.addCleanup(settings.stop)
        self.image = b'RIFF0000WEBPdata'
        self.digest = hashlib.sha256(self.image).hexdigest()
        self.item = dict(name='Example', text='Test', kind='Style', group='Group', image=self.digest)
        self.data = dict(version='1.0.0', examples={'demo': 'text'}, presets=[self.item])

    def test_offline_and_failed_refresh(self):
        self.assertIsNone(catalog.cached()['catalog'])
        with patch.object(catalog, 'download', return_value=json.dumps(self.data).encode()) as download:
            self.assertEqual(catalog.refresh(), self.data)
            download.assert_called_once()  # No thumbnails fetched until requested.
        with patch.object(catalog, 'download', side_effect=OSError('offline')):
            with self.assertRaises(OSError):
                catalog.refresh()
        with patch.object(catalog, 'download', return_value=b'{}'):
            with self.assertRaises(ValueError):
                catalog.refresh()
        self.assertEqual(catalog.cached(), dict(catalog=self.data, stale=False))

    def test_untrusted_catalog(self):
        for changes in [dict(image='../x'), dict(url='javascript:alert(1)', author='a'), dict(text=5)]:
            with self.assertRaises(ValueError):
                catalog.parse(json.dumps(dict(self.data, presets=[dict(self.item, **changes)])))
        with self.assertRaises(ValueError):
            catalog.parse(json.dumps(dict(self.data, presets=[self.item, self.item])))

    def test_image_integrity_and_cache(self):
        with patch.object(catalog, 'download', return_value=self.image) as download:
            with self.assertRaises(ValueError):
                catalog.image('a' * 64)
            self.assertFalse(list(catalog.CACHE.glob('*.webp')))
            self.assertEqual(catalog.image(self.digest), self.image)
            download.reset_mock()
            self.assertEqual(catalog.image(self.digest), self.image)
            download.assert_not_called()
            (catalog.CACHE / (self.digest + '.webp')).write_bytes(b'corrupt')
            self.assertEqual(catalog.image(self.digest), self.image)
            download.assert_called_once()


if __name__ == '__main__':
    unittest.main()
