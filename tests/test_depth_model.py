import io
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.response import addinfourl

from backend import depth_model


class DepthModelTests(unittest.TestCase):
    def test_failed_setup_leaves_no_model(self):
        with tempfile.TemporaryDirectory() as folder:
            cache = Path(folder)
            with patch.multiple(depth_model, CACHE=cache, MODEL=cache / 'model.mlmodelc'), \
                 patch.object(depth_model.subprocess, 'run') as compile_model, \
                 patch.object(depth_model, 'urlopen') as request:
                events = []
                for data, error in [(b'x' * 617, '校验失败'), (b'x' * 618, '大小异常')]:
                    request.return_value = addinfourl(io.BytesIO(data), None, depth_model.SOURCE)
                    with self.assertRaisesRegex(ValueError, error):
                        depth_model.prepare('PixDepth', lambda done, total: events.append(done))
                request.side_effect = OSError('offline')
                with self.assertRaisesRegex(ValueError, '下载失败'):
                    depth_model.prepare('PixDepth', lambda done, total: events.append(done))
                self.assertEqual(events, [617])
                compile_model.assert_not_called()
                self.assertEqual(list(cache.iterdir()), [])
