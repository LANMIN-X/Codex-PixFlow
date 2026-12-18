import io
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.response import addinfourl

from PIL import Image

from backend import depth_model, generation


class ToneProfileTests(unittest.TestCase):
    def test_measurements_and_grid_order(self):
        image = Image.new('RGB', (3, 3))
        image.putdata([(v, v, v) for v in (0, 128, 255, 128, 255, 0, 255, 0, 128)])
        profile = generation.tone_profile(image)
        self.assertIn('平均亮度 127.7，亮度标准差 104.1', profile)
        self.assertIn('平均饱和度（HSV）0.0%', profile)
        self.assertIn('暗部（<32）占 33.3%，高光（≥180）占 33.3%', profile)
        self.assertTrue(profile.endswith('0 128 255 / 128 255 0 / 255 0 128'))

    def test_saturated_red(self):
        profile = generation.tone_profile(Image.new('RGB', (1, 1), 'red'))
        self.assertIn('平均亮度 54.0，亮度标准差 0.0', profile)
        self.assertIn('平均饱和度（HSV）100.0%', profile)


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
