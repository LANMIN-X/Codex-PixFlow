"""Offline checks against the extracted preview, including Win32 file semantics."""
import hashlib
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from PIL import Image
from backend import generation, image_api, node_library, resolution_archive, style_gallery, ui_layout


@unittest.skipUnless(os.name == 'nt', 'Windows packaged runtime')
class WindowsHost(unittest.TestCase):
    def test_resource_isolation(self):
        root = Path(sys.executable).resolve().parents[1]
        lock = json.loads((root / 'resources-lock.json').read_bytes())
        self.assertFalse(lock['applicationUpdates'] or lock['nodeUpdates'])
        self.assertEqual(node_library.CHANNEL, 'pixflow-windows-1')
        self.assertEqual(node_library.bundle()[0], lock['nodeVersion'])
        self.assertIn(b'pixflow-windows-1', node_library.builtin_script())
        self.assertEqual(hashlib.sha256((root/'native/update.pub').read_bytes()).hexdigest(), lock['sha256']['preview.pub'])
        self.assertEqual(hashlib.sha256((root/'frontend/workflows.json').read_bytes()).hexdigest(),
                         lock['sha256']['workflows-pixflow-general-2.json'])
        with self.assertRaises(ValueError):
            node_library.remote()

    def test_dpapi_and_unicode_folder(self):
        with tempfile.TemporaryDirectory(prefix='本地 测试') as tmp:
            folder = Path(tmp).resolve()
            profile = image_api.Settings(folder)
            dummy = 'local-only-fixture'
            profile.save(dict(key=dummy, model='test'))
            self.assertNotIn(dummy.encode(), profile.path.read_bytes())
            self.assertEqual(image_api.Settings(folder).resolve()['key'], dummy)
            profile.path.write_bytes(b'broken')
            with self.assertRaises(ValueError):
                profile.public()
            self.assertEqual(generation.check_folder(str(folder)), folder)
            with resolution_archive._base(folder) as fd:
                resolution_archive._immutable(fd, '第一块.png', b'original')
                with self.assertRaises(resolution_archive.ArchiveError):
                    resolution_archive._immutable(fd, '第一块.png', b'wrong')
                self.assertEqual((folder / '第一块.png').read_bytes(), b'original')

    def test_junction_is_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            parent = Path(tmp).resolve()
            outside = parent/'outside'
            outside.mkdir()
            alias = parent/'alias'
            subprocess.run(['cmd.exe','/d','/c','mklink','/J',str(alias),str(outside)],
                           check=True, capture_output=True)
            with self.assertRaises((OSError, ValueError)):
                with resolution_archive._directory(parent, 'alias'):
                    self.fail('junction followed')
            self.assertEqual(list(outside.iterdir()), [])

    def test_svg_and_fonts(self):
        svg = b'<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><circle cx="8" cy="8" r="7" fill="#123456"/></svg>'
        png = style_gallery.raster_svg(svg, [16,16])
        with Image.open(io.BytesIO(png)) as image:
            self.assertEqual(image.getpixel((8,8))[:3], (18,52,86))
        self.assertGreater(ui_layout._font(16, True).getlength('工作流'), 0)
