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
        previews = patch.object(catalog, 'LOCAL_PREVIEWS', path / 'private')
        previews.start()
        self.addCleanup(previews.stop)
        self.builtin = catalog.BUNDLED_CATALOG
        override = patch.object(catalog, 'BUNDLED_CATALOG', path / 'no-bundled-catalog.json')
        override.start()
        self.addCleanup(override.stop)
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

    def test_style_catalog_is_bundled_and_keeps_legacy_without_old_updates(self):
        path = catalog.CACHE / 'catalog.json'
        path.write_text(json.dumps(self.data))
        with patch.object(catalog,'BUNDLED_CATALOG',self.builtin):
            with patch.object(catalog,'download',side_effect=AssertionError('network')):
                local = catalog.cached()
                c = local['catalog']
                self.assertEqual(len(c['presets']),250)
                self.assertEqual(len(c['examples']),250)
                self.assertIs(c['originalOnly'],True)
                self.assertEqual(local['missing'],0)
                self.assertEqual(local['legacy'],self.data['presets'])
                self.assertEqual(c['categories'],['海报封面','人像角色','商品静物','插画漫画','图文排版',
                                                 '图标界面','风景建筑','节庆红包','风格改绘'])
                self.assertEqual({x['kind'] for x in c['presets']},set(c['categories']))
                self.assertEqual(sum(p.get('vane') is not None for p in c['presets']),153)
                self.assertEqual(sum(p.get('caseSource','').startswith('xianyu110/') for p in c['presets']),23)
                self.assertEqual(sum(p.get('caseSource','').startswith('ai-boost/') for p in c['presets']),74)
                self.assertEqual({p['model'] for p in c['presets'] if p.get('caseSource')},{'GPT Image 2.6'})
                self.assertEqual([x['slot'] for x in c['presets'][:99]],list(range(1,10))*11)
                with patch.object(catalog,'cached_image',side_effect=AssertionError('originals use private paths')):
                    self.assertEqual(catalog.missing_images(c),[])
            huge_old=dict(self.data,version='999.8.7')
            with patch.object(catalog,'download',return_value=json.dumps(huge_old).encode()):
                self.assertIsNone(catalog.check_update('catalog')['update'])
                with self.assertRaisesRegex(ValueError,'旧风格库'):
                    catalog.refresh()
            with patch.object(catalog,'download',return_value=json.dumps(dict(c,version='999.0.0',originalOnly=False)).encode()):
                self.assertIsNone(catalog.check_update('catalog')['update'])
                with self.assertRaisesRegex(ValueError,'原图策略'):
                    catalog.refresh()
            fixed=dict(c,version='3.0.2')
            with patch.object(catalog,'download',return_value=json.dumps(fixed).encode()):
                self.assertEqual(catalog.check_update('catalog')['update'],'3.0.2')
                catalog.refresh()
                self.assertEqual(catalog.cached()['catalog'],fixed)
            self.assertEqual(json.loads(path.read_text()),self.data)

    def test_untrusted_catalog(self):
        for changes in [dict(image='../x'), dict(url='javascript:alert(1)', author='a'), dict(text=5)]:
            with self.assertRaises(ValueError):
                catalog.parse(json.dumps(dict(self.data, presets=[dict(self.item, **changes)])))
        with self.assertRaises(ValueError):
            catalog.parse(json.dumps(dict(self.data, presets=[self.item, self.item])))
        for categories in (['其他'], ['收藏'], ['Style','Style']):
            with self.assertRaisesRegex(ValueError,'风格分类'):
                catalog.parse(json.dumps(dict(self.data,categories=categories)))
        with self.assertRaisesRegex(ValueError,'风格预览策略'):
            catalog.parse(json.dumps(dict(self.data,originalOnly='true')))

    def test_user_local_originals_overlay_only_existing_items(self):
        with patch.object(catalog,'BUNDLED_CATALOG',self.builtin), patch.object(
                catalog,'download',side_effect=AssertionError('private previews must not use the network')):
            base = catalog.cached()
            default_digest = base['catalog']['presets'][0]['image']
            folder = catalog.LOCAL_PREVIEWS / 'images'
            folder.mkdir(parents=True)
            original = folder / (self.digest + '.webp')
            original.write_bytes(self.image)
            (catalog.LOCAL_PREVIEWS / 'index.json').write_text(json.dumps(dict(
                styles={default_digest:self.digest, 'unlisted':self.digest},
                templates={'01 中央英雄':self.digest, '旅行海报':self.digest},
                groups={'Vane 电影海报':self.digest})))
            self.assertEqual(catalog.cached()['previews'],{default_digest:self.digest})
            self.assertEqual(catalog.cached()['catalog'],base['catalog'])
            self.assertNotIn('previews',catalog.cached('workflows'))
            self.assertEqual(catalog.local_preview(self.digest),self.image)
            self.assertIsNone(catalog.local_preview('../index'))
            original.write_bytes(self.image+b'changed')
            self.assertIsNone(catalog.local_preview(self.digest))
            original.unlink()
            self.assertNotIn('previews',catalog.cached())
            self.assertNotIn('previews',catalog.cached('workflows'))
            community=catalog.LOCAL_PREVIEWS.with_name('Community Style Previews')
            (community/'images').mkdir(parents=True)
            new_digest=next(p['image'] for p in base['catalog']['presets'] if p.get('caseSource'))
            community_image=community/'images'/(self.digest+'.webp')
            community_image.write_bytes(self.image)
            (community/'index.json').write_text(json.dumps(dict(styles={new_digest:self.digest})))
            original.write_bytes(self.image)
            self.assertEqual(catalog.cached()['previews'],{default_digest:self.digest,new_digest:self.digest})
            self.assertEqual(catalog.local_preview(self.digest),self.image)
            original.unlink()
            self.assertEqual(catalog.local_preview(self.digest),self.image)

    def test_bundled_workflows_and_update_checks(self):
        with patch.object(catalog, 'download', side_effect=AssertionError('network')):
            original = catalog.cached('workflows')
        self.assertTrue(original['bundled'])
        self.assertEqual(len(original['catalog']['templates']), 26)
        self.assertEqual(original['catalog']['version'],'1.3.1')
        style_file=Path(__file__).resolve().parents[1]/'frontend'/'style-catalog.json'
        current_styles = {p['name']:p for p in catalog.parse(style_file.read_bytes())['presets']}
        demo_links = [(item,k) for item in original['catalog']['templates'] for k in ('style','compare') if k in item]
        self.assertEqual(len(demo_links),10)
        for item,key in demo_links:
            self.assertEqual(current_styles[item[key]]['text'],item[key+'Fallback'])
        self.assertTrue(catalog.general_workflows(original['catalog']))
        self.assertEqual(sum(item['group']=='UI 界面设计' for item in original['catalog']['templates']),4)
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

    def test_themed_workflows_do_not_return_through_cache_or_update(self):
        original = catalog.cached('workflows')
        base = original['catalog']['templates']
        themed = dict(name='主题',group='Vane 临时旧组',text='下架的同类模板')
        fake = dict(original['catalog'],version='99.0.0',templates=[*base,themed])
        old = catalog.CACHE / 'workflows.json'
        old_data=json.dumps(fake)
        old.write_text(old_data)
        self.assertEqual(catalog.cached('workflows'),original)
        with patch.object(catalog,'download',return_value=old_data.encode()):
            self.assertIsNone(catalog.check_update('workflows')['update'])
            with self.assertRaisesRegex(ValueError,'已下架'):
                catalog.refresh('workflows')
        self.assertEqual(old.read_text(),old_data)
        self.assertEqual(catalog.cached('workflows'),original)

    def test_old_generic_catalog_cannot_override_trimmed_templates(self):
        current = catalog.cached('workflows')
        old = dict(version='99.0.0',templates=[dict(name='日景转夜景',group='批量与串联',text='旧同类模板')])
        path = catalog.CACHE / 'workflows.json'
        raw = json.dumps(old)
        path.write_text(raw)
        self.assertEqual(catalog.cached('workflows'),current)
        with patch.object(catalog,'download',return_value=raw.encode()):
            self.assertIsNone(catalog.check_update('workflows')['update'])
            with self.assertRaisesRegex(ValueError,'旧工作流集合'):
                catalog.refresh('workflows')
        self.assertEqual(path.read_text(),raw)
        self.assertEqual(catalog.cached('workflows'),current)

    def test_workflow_cache_is_independent(self):
        item = dict(group='静态生成', name='海报', text='清晨')
        data = dict(catalog.current('workflows'),templates=[item])
        with patch.object(catalog, 'download', return_value=json.dumps(data).encode()) as download:
            self.assertEqual(catalog.refresh('workflows'), data)
            self.assertEqual(download.call_args.args[0], 'workflows-pixflow-general-2.json')
        self.assertIsNone(catalog.cached()['catalog'])
        for changes in [dict(follow=True), dict(recipe='unknown'), dict(recipe='character'),
                        dict(lines=[1]), dict(roles=['风格']), dict(script='bad'), dict(name=1), dict(styleFallback='无对应预设')]:
            invalid = dict(data, templates=[dict(item, **changes)])
            with patch.object(catalog, 'download', return_value=json.dumps(invalid).encode()):
                with self.assertRaises(ValueError):
                    catalog.refresh('workflows')
        with patch.object(catalog, 'download', side_effect=OSError('offline')):
            with self.assertRaises(OSError):
                catalog.refresh('workflows')
        self.assertEqual(catalog.cached('workflows'), dict(catalog=data, stale=False, bundled=False))
        major, minor, revision = catalog.version(data)
        data['version'] = f'{major}.{minor}.{revision + 1}'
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
