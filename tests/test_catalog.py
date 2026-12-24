import hashlib
import io
import json
import os
from PIL import Image
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from backend import catalog, node_library, style_gallery


class CatalogTests(unittest.TestCase):
    def test_shared_resource_branch(self):
        with patch.object(catalog, 'urlopen') as request:
            response = request.return_value.__enter__.return_value
            response.geturl.return_value = catalog.REMOTE
            response.headers = {}
            response.read.side_effect = [b'{}', b'', b'', b'']
            nodes = node_library.remote()
            names = [node_library.REMOTE_FILE, style_gallery.FILENAME, catalog.WORKFLOW_REMOTE]
            if (node_library.ROOT / 'runtime-candidate').is_file():
                version, source = node_library.bundle()
                self.assertEqual((nodes['channel'], nodes['version'], nodes['source']),
                                 (node_library.CHANNEL, version, 'export default ' + source))
                names.pop(0)
            catalog.download(catalog.library_filename('catalog'), 1024)
            catalog.download(catalog.library_filename('workflows'), 1024)
            urls = [call.args[0] for call in request.call_args_list]
            self.assertTrue(all(url.isascii() for url in urls))
            self.assertEqual([url.split('/')[-2:] for url in urls],
                             [['resources', name] for name in names])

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
        file=io.BytesIO()
        im=Image.new('RGB',(8,4),'red')
        im.paste((0,0,255),(4,0,8,4))
        im.save(file,'PNG')
        self.image=file.getvalue()
        self.digest=style_gallery.sha(self.image)
        self.legacy_webp=io.BytesIO()
        im.save(self.legacy_webp,'WEBP',lossless=True)
        self.item=dict(name='Example',text='Test',kind='Style',group='Group',image='1'*64)
        self.legacy=dict(version='1.0.0',examples={'demo':'text'},presets=[self.item])
        self.cover=dict(source='vane',path='previews/fixture.png',bytes=len(self.image),size=[8,4],frames=1)
        self.data=dict(self.legacy,version='3.1.0',collection=style_gallery.COLLECTION,gallerySchema=1,originalOnly=True,
                       assets={self.digest:self.cover},
                       presets=[dict(self.item,cover=dict(asset=self.digest,crop=[0,0,4,4])),
                                dict(self.item,name='Second',image='2'*64,cover=dict(asset=self.digest,crop=[4,0,8,4]))])

    def download(self, obj):
        return patch.object(catalog,'download',return_value=json.dumps(obj).encode())

    def install(self, data=None, raw=None):
        with self.download(data or self.data) as download, patch.object(
                style_gallery,'download',return_value=self.image if raw is None else raw) as covers:
            result = catalog.refresh()
        download.assert_called_once()
        self.assertEqual(download.call_args.args[0],style_gallery.FILENAME)
        return result,covers.call_count

    def test_no_gallery_until_download_and_original_cells_are_distinct(self):
        self.assertFalse((catalog.FRONTEND/'style-catalog.json').exists())
        legacy = catalog.CACHE/'catalog.json'
        legacy.write_text(json.dumps(self.legacy))
        with patch.object(catalog,'download',side_effect=AssertionError('must not call network on startup')):
            blank = catalog.cached()
            self.assertIsNone(blank['catalog'])
            self.assertFalse(blank['bundled'])
            self.assertEqual(blank['legacy'],self.legacy['presets'])
            self.assertEqual(blank['coverCount'],0)
        self.assertEqual(self.install(),(self.data,1))
        out = catalog.cached()
        self.assertEqual(out['catalog'],self.data)
        self.assertEqual((out['bundled'],out['coverCount'],out['missing']),(False,2,0))
        for key, color in [('1',(255,0,0)),('2',(0,0,255))]:
            with Image.open(io.BytesIO(style_gallery.image(catalog.CACHE,out['previews'][key*64]))) as cell:
                self.assertEqual((cell.size,cell.convert('RGB').getpixel((0,0))),((4,4),color))
        self.assertEqual(json.loads(legacy.read_text()),self.legacy)
        self.assertEqual(self.install(),(self.data,0))

    def test_transaction_uses_previous_gallery_on_bad_original_and_repairs_corrupt_cover(self):
        self.install()
        before=catalog.cached()
        damaged=style_gallery.cover_path(catalog.CACHE,before['previews']['1'*64])
        damaged.write_bytes(b'broken')
        self.assertEqual(catalog.cached()['missing'],1)
        self.assertIsNone(style_gallery.image(catalog.CACHE,before['previews']['1'*64]))
        changed=dict(self.data,version='3.1.1',presets=[
                     dict(self.data['presets'][0],cover=dict(asset=self.digest,crop=[1,0,4,4])),self.data['presets'][1]])
        with self.download(changed),patch.object(style_gallery,'download',side_effect=ValueError('原图校验失败')):
            with self.assertRaisesRegex(ValueError,'未更换风格库'):
                catalog.refresh()
        self.assertEqual(catalog.cached()['catalog'],before['catalog'])
        self.assertEqual(self.install(),(self.data,1))
        self.assertEqual(catalog.cached(),before)
        index=catalog.CACHE/style_gallery.CACHE_INDEX
        index.write_text('wrong')
        with self.assertRaises(ValueError):catalog.cached()
        self.install()
        self.assertEqual(catalog.cached(),before)

    def test_failed_first_download_stays_empty(self):
        with self.download(self.data),patch.object(style_gallery,'download',side_effect=OSError('offline')):
            with self.assertRaisesRegex(ValueError,'未更换风格库'):
                catalog.refresh()
        self.assertIsNone(catalog.cached()['catalog'])
        self.assertFalse((catalog.CACHE/style_gallery.CACHE_INDEX).exists())

    def test_gallery_updates_keep_legacy_collection_separate(self):
        self.install()
        changed=dict(self.data,presets=[dict(self.data['presets'][0],text='新内容'),self.data['presets'][1]])
        with self.download(changed):
            self.assertEqual(catalog.check_update('catalog'),dict(update='3.1.0',missing=0))
        for bad in (self.legacy,dict(self.data,version='999.0.0',collection='other')):
            with self.download(bad):
                with self.assertRaisesRegex(ValueError,'格式不兼容'):
                    catalog.refresh()
        with self.download(dict(self.data,version='3.0.1')):
            with self.assertRaisesRegex(ValueError,'版本较旧'):
                catalog.refresh()

    def test_unverified_sources_and_corrupt_bytes_are_rejected(self):
        for options in [dict(path='https://example.net/a.png'),dict(path='previews/../a.png'),
                        dict(path='previews/a.png?foo=bar'),dict(path='previews/a.png%2Ffoo'),
                        dict(source='other'),dict(size=[99999,1]),dict(bytes=0)]:
            with self.assertRaises(ValueError):
                style_gallery.validate(dict(self.data,assets={self.digest:dict(self.cover,**options)}))
        invalid=dict(self.data,assets=dict(self.data['assets'], **{'a'*64:self.cover}))
        with self.assertRaisesRegex(ValueError,'未使用原图'):
            style_gallery.validate(invalid)
        active=patch.object(style_gallery,'build_opener')
        opener=active.start()
        self.addCleanup(active.stop)
        response=opener.return_value.open.return_value.__enter__.return_value
        response.headers={'Content-Length':str(len(self.image))}
        response.geturl.return_value=style_gallery.origin(self.cover)
        response.read.return_value=self.image
        self.assertEqual(style_gallery.download(self.cover,self.digest),self.image)
        self.assertNotIn('Authorization',opener.return_value.open.call_args.args[0].headers)
        response.read.side_effect=[self.image[:12],self.image]
        self.assertEqual(style_gallery.download(self.cover,self.digest),self.image)
        response.read.side_effect=None
        response.read.return_value=self.image[:-1]+b'x'
        with self.assertRaisesRegex(ValueError,'校验失败'):
            style_gallery.download(self.cover,self.digest)

    def test_untrusted_catalog(self):
        for changes in [dict(image='../x'), dict(url='javascript:alert(1)', author='a'), dict(text=5)]:
            with self.assertRaises(ValueError):
                catalog.parse(json.dumps(dict(self.legacy, presets=[dict(self.item, **changes)])))
        with self.assertRaises(ValueError):
            catalog.parse(json.dumps(dict(self.legacy, presets=[self.item, self.item])))
        for categories in (['其他'], ['收藏'], ['Style','Style']):
            with self.assertRaisesRegex(ValueError,'风格分类'):
                catalog.parse(json.dumps(dict(self.legacy,categories=categories)))
        with self.assertRaisesRegex(ValueError,'风格预览策略'):
            catalog.parse(json.dumps(dict(self.legacy,originalOnly='true')))

    def test_old_local_originals_do_not_populate_new_library(self):
        folder=catalog.LOCAL_PREVIEWS/'images'
        folder.mkdir(parents=True)
        webp=self.legacy_webp.getvalue()
        digest=style_gallery.sha(webp)
        (folder/(digest+'.webp')).write_bytes(webp)
        (catalog.LOCAL_PREVIEWS/'index.json').write_text(json.dumps({'styles':{'1'*64:digest}}))
        self.assertEqual(catalog.local_preview(digest),webp)
        self.assertEqual(catalog.cached()['previews'],{})
        self.assertIsNone(catalog.cached()['catalog'])

    def test_bundled_workflows_and_update_checks(self):
        with patch.object(catalog, 'download', side_effect=AssertionError('network')):
            original = catalog.cached('workflows')
        self.assertTrue(original['bundled'])
        self.assertEqual(len(original['catalog']['templates']), 26)
        self.assertEqual(original['catalog']['version'],'1.3.1')
        demo_links = [(item,k) for item in original['catalog']['templates'] for k in ('style','compare') if k in item]
        self.assertEqual(len(demo_links),10)
        self.assertTrue(all(item[key+'Fallback'].strip() for item,key in demo_links))
        if 'PIXFLOW_STYLE_MANIFEST' in os.environ:
            style_file=Path(os.environ['PIXFLOW_STYLE_MANIFEST'])
            current_styles={p['name']:p for p in catalog.parse_style_gallery(style_file.read_bytes())['presets']}
            self.assertEqual(len(current_styles),250)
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

    def test_legacy_image_uses_local_bytes_only(self):
        data=self.legacy_webp.getvalue()
        digest=style_gallery.sha(data)
        with patch.object(catalog,'download',side_effect=AssertionError('legacy network is retired in this client')):
            self.assertIsNone(catalog.image(digest))
            path=catalog.CACHE/(digest+'.webp')
            path.write_bytes(data)
            self.assertEqual(catalog.image(digest),data)
            path.write_bytes(b'broken')
            self.assertIsNone(catalog.image(digest))

if __name__ == '__main__':
    unittest.main()
