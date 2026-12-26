import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.response import addinfourl
from uuid import uuid4

from backend import catalog, library_update


class LibraryUpdateTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        cache = patch.object(catalog, 'CACHE', Path(folder.name))
        cache.start()
        self.addCleanup(cache.stop)
        self.request = dict(name='workflows', id=str(uuid4()))
        self.content = json.dumps(dict(catalog.current('workflows'), templates=[
            dict(name='demo', group='group', text='image')
        ])).encode() + b' ' * 100000

    def stream(self, events, content=None):
        data = self.content if content is None else content
        response = addinfourl(io.BytesIO(data), {'Content-Length': len(data)}, catalog.REMOTE)
        with patch.object(catalog, 'urlopen', return_value=response) as fetch:
            try:
                library_update.update(self.request, events)
            finally:
                self.assertEqual(fetch.call_args.args[0], catalog.REMOTE+'workflows-pixflow-general-2.json')

    def test_progress_and_validation_before_completion(self):
        messages = []
        self.stream(messages.append)
        self.assertEqual(messages, [dict(started=True), dict(done=65536, total=len(self.content)),
                                    dict(done=len(self.content), total=len(self.content)), dict(complete=True)])
        messages.clear()
        with self.assertRaises(ValueError):
            self.stream(messages.append, b'{}')
        self.assertFalse(any(m.get('complete') for m in messages))
        self.assertEqual(catalog.cached('workflows')['catalog'], json.loads(self.content))

    def test_cancel_between_chunks_does_not_publish(self):
        def receive(event):
            if 'done' in event:
                library_update.control(dict(self.request, action='cancel'))
        with self.assertRaisesRegex(ValueError, '已取消'):
            self.stream(receive)
        self.assertTrue(catalog.cached('workflows')['bundled'])
        self.assertFalse((catalog.CACHE / 'workflows.json').exists())
        self.assertFalse(library_update.active)
        with self.assertRaises(ValueError):
            library_update.control(dict(self.request, action='resume'))

    def test_only_known_resources(self):
        with self.assertRaises(ValueError):
            library_update.update(dict(self.request, name='../../bad'), self.fail)


class ImageEnvironmentTests(unittest.TestCase):
    def test_missing_dependencies_are_distinct_from_invalid_input(self):
        from backend import ImageEnvironmentRequired, generation, resolution_v7
        with patch.object(generation, 'Image', None):
            for features in ([], ['v7'], ['depth']):
                with self.assertRaises(ImageEnvironmentRequired):
                    generation.require_image_environment(features)
            with self.assertRaisesRegex(ValueError, '参数无效'):
                generation.require_image_environment(['other'])
        with patch.object(generation, 'Image', object()), patch.object(resolution_v7, 'runtime_reason', return_value='依赖不可用'):
            generation.require_image_environment([])
            with self.assertRaises(ImageEnvironmentRequired):
                generation.require_image_environment(['v7'])
            with self.assertRaises(ImageEnvironmentRequired):
                resolution_v7.require_plan((1024, 1024), 2)
            with self.assertRaises(ValueError) as error:
                resolution_v7.require_plan((5000, 3000), 32)
            self.assertNotIsInstance(error.exception, ImageEnvironmentRequired)

    def test_depth_worker_missing_vs_desktop_tool_missing(self):
        from backend import ImageEnvironmentRequired, generation
        with patch.object(generation, 'Image', object()), patch.object(generation, 'depth_available', return_value=False):
            with self.assertRaisesRegex(ValueError, '安装包') as error:
                generation.require_image_environment(['depth'])
            self.assertNotIsInstance(error.exception, ImageEnvironmentRequired)
        with patch.object(generation.subprocess, 'run') as run:
            generation.require_windows_depth_runtime.cache_clear()
            run.return_value.returncode = 1
            with self.assertRaises(ImageEnvironmentRequired):
                generation.require_windows_depth_runtime()
            run.side_effect = OSError('worker unavailable')
            with self.assertRaisesRegex(ValueError, '无法检查') as error:
                generation.require_windows_depth_runtime()
            self.assertNotIsInstance(error.exception, ImageEnvironmentRequired)

    def test_library_stream_preserves_dependency_error(self):
        from backend import ImageEnvironmentRequired, generation
        from server import Handler
        from types import SimpleNamespace
        from backend import style_gallery
        with patch.dict('sys.modules', {'PIL': None}), self.assertRaises(ImageEnvironmentRequired):
            style_gallery.prepare('unused', {}, [])
        body = io.BytesIO()
        handler = SimpleNamespace(send_response=lambda *_: None, send_header=lambda *_: None,
                                  end_headers=lambda: None, wfile=body)
        with patch.object(generation, 'Image', None):
            Handler.update_library(handler, dict(name='depth', id=str(uuid4())))
        events = [json.loads(line) for line in body.getvalue().splitlines()]
        self.assertEqual(events[-1]['code'], ImageEnvironmentRequired.code)
        self.assertNotIn('complete', events[-1])

    def test_repair_skips_broken_active_environment(self):
        from backend import runtime_env as env
        import sys
        rows = [dict(generation='bad'), dict(generation='backup')]
        manager = env.Manager()
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        with patch.object(env.entry, 'CONTEXT', rows[0]), \
             patch.object(env, 'selections', return_value=rows), \
             patch.object(env, 'pool', return_value=Path(tmp.name)), \
             patch.object(env, 'interpreter', return_value=Path(sys.executable)), \
             patch.object(env.entry, 'info', return_value=dict(compatible=True, version='3.13', arch='arm64')), \
             patch.object(env, 'Records'), patch.object(env, 'site_for', return_value=Path('backup')) as site, \
             patch.object(manager, 'test_environment') as check, patch.object(manager, 'commit') as commit:
            manager.prepare(dict(action='repair', mode='builtin'))
        site.assert_called_once_with(rows[1])
        check.assert_called_once()
        self.assertEqual(commit.call_args.args[0]['generation'], 'backup')

    def test_repair_belongs_to_active_service_and_cancelled_check_never_activates(self):
        from backend import ImageEnvironmentRequired, generation, runtime_env as env
        manager = env.Manager()
        row = dict(mode='builtin', generation='new', path='')
        active = dict(row, generation='old', site='existing')
        with patch.object(env.entry, 'CONTEXT', active), patch.object(env, 'selections', return_value=[row]), \
             patch.object(env.depth_model, 'cached', return_value=False):
            manager.dependency_error(generation.DepthModelRequired('missing model'))
            self.assertFalse(manager.status()['repairNeeded'])
            manager.dependency_error(ImageEnvironmentRequired('broken module'))
            self.assertTrue(manager.status()['repairNeeded'])
            self.assertFalse(env.Manager().status()['repairNeeded'])
            for phase in ('working', 'missing', 'error', 'cancelled'):
                manager.update(phase=phase)
                self.assertFalse(manager.status()['restart'])
            manager.update(phase='ready')
            self.assertTrue(manager.status()['restart'])
            manager.update(phase='working')
            manager.cancel()
            with self.assertRaises(env.Cancelled):
                manager.update(phase='ready')

    def test_v7_refresh_invalidates_stale_success_without_treating_timeout_as_missing(self):
        from backend import generation, resolution_v7, ImageEnvironmentRequired
        with patch.object(generation, 'Image', object()), patch.object(resolution_v7, '_PROBE_OK', True), \
             patch.object(resolution_v7.subprocess, 'run') as run:
            run.return_value.returncode = 1
            with self.assertRaises(ImageEnvironmentRequired):
                generation.require_image_environment(['v7'], refresh=True)
            self.assertFalse(resolution_v7._PROBE_OK)
            run.side_effect = resolution_v7.subprocess.TimeoutExpired('probe', 15)
            with self.assertRaisesRegex(ValueError, '重试') as failure:
                generation.require_image_environment(['v7'], refresh=True)
            self.assertNotIsInstance(failure.exception, ImageEnvironmentRequired)
