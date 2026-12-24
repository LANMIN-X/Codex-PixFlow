"""Exercise integrity, interrupted transfers and explicit mirror consent without network."""
import hashlib
import io
from pathlib import Path
import tempfile
import unittest
from unittest.mock import Mock, patch

from backend import runtime_wheels as wheels


class Body(io.BytesIO):
    def __init__(self, data, status=200, headers=None):
        super().__init__(data)
        self.status = status
        self.headers = headers or {}


class Transfers(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.cache = Path(temp.name)
        self.pkg = dict(file='example.whl', size=6, sha256=hashlib.sha256(b'abcdef').hexdigest(),
                        path='/packages/example.whl')
        self.part = self.cache / 'example.whl.part'

    def download(self, responses, official=False):
        opener = Mock()
        opener.open.side_effect = [*responses, OSError("备用镜像离线")]
        with patch.object(wheels, 'build_opener', return_value=opener):
            result = wheels.fetch(self.pkg, self.cache, official, lambda **_: None, lambda: None)
        return result, opener.open.call_args_list

    def test_resume_and_cache(self):
        self.part.write_bytes(b'abc')
        resp = Body(b'def', 206, {'Content-Range': 'bytes 3-5/6'})
        got, calls = self.download([resp])
        self.assertEqual(calls[0].args[0].get_header('Range'), 'bytes=3-')
        self.assertEqual(got.read_bytes(), b'abcdef')
        self.assertEqual(self.download([]), (got, []))

    def test_invalid_range_and_truncated_reply(self):
        self.part.write_bytes(b'abc')
        with self.assertRaisesRegex(ValueError, '续传范围'):
            self.download([Body(b'f', 206, {'Content-Range': 'bytes 5-5/6'})])
        self.assertEqual(self.part.read_bytes(), b'abc')
        with self.assertRaisesRegex(ValueError, '下载中断'):
            self.download([Body(b'abcd')])
        self.assertEqual(self.part.read_bytes(), b'abcd')
        self.assertFalse((self.cache / self.pkg['file']).exists())

    def test_digest_rejection_and_official_opt_in(self):
        with self.assertRaisesRegex(ValueError, 'SHA-256'):
            self.download([Body(b'wrong!')])
        self.assertFalse(self.part.exists())
        got, calls = self.download([OSError('镜像缺少版本'), OSError('备用镜像离线'), Body(b'abcdef')], True)
        self.assertEqual([c.args[0].host for c in calls],
                         ['mirrors.tuna.tsinghua.edu.cn', 'mirrors.bfsu.edu.cn', 'files.pythonhosted.org'])
        self.assertEqual(got.read_bytes(), b'abcdef')


if __name__ == '__main__':
    unittest.main()
