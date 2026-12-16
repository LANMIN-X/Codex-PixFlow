import hashlib
import io
import zipfile
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from backend import catalog, node_library


class CatalogTests(unittest.TestCase):
    def test_shared_resource_branch(self):
        with patch.object(catalog, 'urlopen') as request:
            response = request.return_value.__enter__.return_value
            response.geturl.return_value = catalog.REMOTE
            response.headers = {}
            response.read.side_effect = [b'{}', b'', b'', b'']
            node_library.remote()
            catalog.download('catalog.json', 1024)
            catalog.download('workflows.json', 1024)
            urls = [call.args[0] for call in request.call_args_list]
            self.assertTrue(all(url.isascii() for url in urls))
            self.assertEqual([url.split('/')[-2:] for url in urls],
                             [['resources', name + '.json'] for name in ('nodes', 'catalog', 'workflows')])
        self.assertTrue(catalog.ARCHIVE.endswith('/refs/heads/resources'))

    def setUp(self):
        root = tempfile.TemporaryDirectory()
        self.addCleanup(root.cleanup)
        path = Path(root.name)
        settings = patch.object(catalog, 'CACHE', path)
        settings.start()
        self.addCleanup(settings.stop)
        self.image = b'RIFF0000WEBPdata'
        self.digest = hashlib.sha256(self.image).hexdigest()
        self.item = dict(name='Example', text='Test', kind='Style', group='Group', image=self.digest)
        self.data = dict(version='1.0.0', examples={'demo': 'text'}, presets=[self.item])

    def test_offline_and_failed_refresh(self):
        self.assertIsNone(catalog.cached()['catalog'])
        with patch.object(catalog, 'download', side_effect=[json.dumps(self.data).encode(), self.image]) as download:
            self.assertEqual(catalog.refresh(), self.data)
            self.assertEqual(download.call_count, 2)
            self.assertEqual(catalog.image(self.digest), self.image)
        with patch.object(catalog, 'download', side_effect=OSError('offline')):
            with self.assertRaises(OSError):
                catalog.refresh()
        with patch.object(catalog, 'download', return_value=b'{}'):
            with self.assertRaises(ValueError):
                catalog.refresh()
        self.assertEqual(catalog.cached(), dict(catalog=self.data, missing=0))

    def test_incremental_images_and_same_version_check(self):
        path = catalog.CACHE / 'catalog.json'
        path.write_text(json.dumps(self.data))
        self.assertEqual(catalog.cached()['missing'], 1)
        updated = dict(self.data, presets=[self.item, dict(self.item, name='Same image')])
        data = json.dumps(updated).encode()
        with patch.object(catalog, 'download', return_value=data):
            self.assertEqual(catalog.check_update('catalog'), dict(update='1.0.0', missing=1))
            with self.assertRaisesRegex(ValueError, '图片校验失败'):
                catalog.refresh()
            self.assertEqual(catalog.cached()['catalog'], self.data)
        with patch.object(catalog, 'download', side_effect=[data, self.image]):
            catalog.refresh()
        with patch.object(catalog, 'download', return_value=data) as request:
            self.assertEqual(catalog.check_update('catalog'), dict(update=None, missing=0))
            request.reset_mock()
            catalog.refresh()
            request.assert_called_once()
        older = json.dumps(dict(updated, version='0.9.0')).encode()
        with patch.object(catalog, 'download', return_value=older):
            self.assertIsNone(catalog.check_update('catalog')['update'])
            with self.assertRaisesRegex(ValueError, '版本较旧'):
                catalog.refresh()

    def test_bulk_cache_checks_each_image_before_publishing(self):
        items = []
        def archive(corrupt):
            out = io.BytesIO()
            with zipfile.ZipFile(out, 'w') as z:
                for number in range(25):
                    data = self.image + bytes([number])
                    digest = hashlib.sha256(data).hexdigest()
                    items.append(dict(self.item, image=digest, name=str(number)))
                    z.writestr('Codex-PixFlow-resources/styles/' + digest + '.webp',
                               b'bad' if corrupt and number == 1 else data)
            return out.getvalue()
        bad = archive(True)
        index = json.dumps(dict(self.data, presets=items)).encode()
        with patch.object(catalog, 'download', side_effect=[index, bad]):
            with self.assertRaisesRegex(ValueError, '图片校验失败'):
                catalog.refresh()
        self.assertIsNone(catalog.cached()['catalog'])
        items.clear()
        good = archive(False)
        events = []
        with patch.object(catalog, 'download', side_effect=[index, good]) as request:
            catalog.refresh(progress=lambda done,total,**kw: events.append((done, total, kw)))
            self.assertEqual(request.call_args.args[0], catalog.ARCHIVE)
            self.assertEqual(catalog.cached()['missing'], 0)
            self.assertTrue(all(catalog.image(item['image']) for item in items))
        size = len(index) + len(good)
        self.assertEqual(events[-1], (size, size, dict(images=24, count=24)))

    def test_untrusted_catalog(self):
        for changes in [dict(image='../x'), dict(url='javascript:alert(1)', author='a'), dict(text=5)]:
            with self.assertRaises(ValueError):
                catalog.parse(json.dumps(dict(self.data, presets=[dict(self.item, **changes)])))
        with self.assertRaises(ValueError):
            catalog.parse(json.dumps(dict(self.data, presets=[self.item, self.item])))

    def test_bundled_workflows_and_update_checks(self):
        with patch.object(catalog, 'download', side_effect=AssertionError('network')):
            original = catalog.cached('workflows')
        self.assertTrue(original['bundled'])
        self.assertEqual(len(original['catalog']['templates']), 38)
        current = original['catalog']
        def remote(data):
            return patch.object(catalog, 'download', return_value=json.dumps(data).encode())
        with remote(current):
            self.assertIsNone(catalog.check_update('workflows')['update'])
        changed = dict(current, templates=[dict(current['templates'][0], text='新内容')])
        with remote(changed):
            self.assertEqual(catalog.check_update('workflows')['update'], current['version'])
            self.assertEqual(catalog.cached('workflows'), original)
            catalog.refresh('workflows')
            self.assertIsNone(catalog.check_update('workflows')['update'])
        with remote(dict(changed, version='0.0.1')):
            self.assertIsNone(catalog.check_update('workflows')['update'])
            with self.assertRaisesRegex(ValueError, '版本较旧'):
                catalog.refresh('workflows')
        self.assertEqual(catalog.cached('workflows')['catalog'], changed)
        path = catalog.CACHE / 'workflows.json'
        path.write_text('invalid')
        recovered = catalog.cached('workflows')
        self.assertIn('warning', recovered)
        self.assertEqual(recovered['catalog'], current)
        path.write_text(json.dumps(dict(changed, version='0.0.1')))
        self.assertEqual(catalog.cached('workflows'), original)

    def test_workflow_cache_is_independent(self):
        item = dict(group='静态生成', name='海报', text='清晨')
        data = dict(version=catalog.current('workflows')['version'], templates=[item])
        with patch.object(catalog, 'download', return_value=json.dumps(data).encode()) as download:
            self.assertEqual(catalog.refresh('workflows'), data)
            self.assertEqual(download.call_args.args[0], 'workflows.json')
        self.assertIsNone(catalog.cached()['catalog'])
        for changes in [dict(follow=True), dict(recipe='unknown'), dict(recipe='character'),
                        dict(lines=[1]), dict(roles=['风格']), dict(script='bad'), dict(name=1)]:
            invalid = dict(data, templates=[dict(item, **changes)])
            with patch.object(catalog, 'download', return_value=json.dumps(invalid).encode()):
                with self.assertRaises(ValueError):
                    catalog.refresh('workflows')
        with patch.object(catalog, 'download', side_effect=OSError('offline')):
            with self.assertRaises(OSError):
                catalog.refresh('workflows')
        self.assertEqual(catalog.cached('workflows'), dict(catalog=data, stale=False, bundled=False))
        data['version'] = '1.0.1'
        item['text'] = '日落'
        with patch.object(catalog, 'download', return_value=json.dumps(data).encode()):
            catalog.refresh('workflows')
        self.assertEqual(catalog.cached('workflows')['catalog'], data)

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
