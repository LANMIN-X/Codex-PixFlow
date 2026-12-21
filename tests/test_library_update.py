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
