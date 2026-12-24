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


class PrivateEnvironment(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve()
        self.records = object.__new__(wheels.Records)
        self.records.legacy = {}
        self.records.files = {'demo': {'demo/file.py': (self.records.digest(b'abc'), 3)}}
        self.file = self.root / 'demo/file.py'
        self.file.parent.mkdir()
        self.file.write_bytes(b'abc')

    def test_tree_rejects_changes_extras_and_missing_files(self):
        self.records.verify(self.root)
        extra = self.root / 'extra.py'
        extra.write_bytes(b'abc')
        with self.assertRaisesRegex(ValueError, 'extra.py'):
            self.records.verify(self.root)
        extra.unlink()
        self.file.write_bytes(b'ABC')
        with self.assertRaisesRegex(ValueError, 'file.py'):
            self.records.verify(self.root)
        self.file.unlink()
        with self.assertRaisesRegex(ValueError, '缺少'):
            self.records.verify(self.root)

    def test_tree_rejects_links_even_if_bytes_match(self):
        original = self.file.rename(self.root / 'original')
        try:
            self.file.symlink_to(original)
        except OSError as exc:
            self.skipTest(str(exc))
        self.records.files['demo']['original'] = (self.records.digest(b'abc'), 3)
        with self.assertRaisesRegex(ValueError, '链接'):
            self.records.verify(self.root)

    def test_current_environment_checks_integrity_without_probe_or_restart(self):
        from backend import runtime_env as env
        info = dict(compatible=True, version='3.13.17', arch='win-amd64')
        row = dict(mode='builtin', path='', version=info['version'], arch=info['arch'], generation=self.root.name)
        with (patch.object(env, 'pool', return_value=self.root),
              patch.object(env, 'site_for', return_value=self.root),
              patch.object(env, 'selections', return_value=[row]),
              patch.object(env, 'inspect', return_value=info),
              patch.object(env, 'Records', return_value=self.records),
              patch.object(env.entry, 'CONTEXT', env.context(row, self.root)),
              patch.object(env, 'save_selections') as save,
              patch.object(env, 'probe') as probe,
              patch.object(self.records, 'verify', wraps=self.records.verify) as verify):
            manager = env.Manager()
            manager.prepare(dict(mode='builtin', action='check'))
            verify.assert_called_once()
            manager.update(fallback=True, phase='working')
            manager.prepare(dict(mode='builtin', action='check'))
            verify.assert_called_once()
            save.assert_not_called()
            probe.assert_not_called()
            self.assertEqual(manager.state['phase'], 'ready')

    def test_system_probe_cancels_both_workers_and_builtin_uses_short_path(self):
        from backend import runtime_env as env
        with patch.object(env.subprocess, 'Popen') as start:
            start.return_value.poll.return_value = 0
            start.return_value.returncode = 0
            env.probe(env.BUNDLED, dict(mode='builtin'), lambda: None)
            self.assertEqual(start.call_count, 1)
            self.assertIn('bundled', start.call_args.args[0])
            workers = [Mock(), Mock()]
            for proc in workers:
                proc.poll.return_value = None
            start.side_effect = workers
            with self.assertRaises(wheels.Cancelled):
                env.probe(env.BUNDLED, dict(mode='system'), Mock(side_effect=[None, None, wheels.Cancelled()]))
            for proc in workers:
                proc.kill.assert_called_once()
                proc.wait.assert_called_once()


if __name__ == '__main__':
    unittest.main()
