import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from backend import pixflow_mcp as mcp


class AgentTests(unittest.TestCase):
    def test_stdio(self):
        requests = [
            dict(id=1, method="initialize", params=dict(protocolVersion="2025-06-18")),
            dict(method="notifications/initialized"),
            dict(id=2, method="tools/list"),
            dict(id=3, method="tools/call", params=dict(name="no_such_tool")),
            dict(id=4, method="ping"),
        ]
        data = ''.join(json.dumps(dict(item, jsonrpc='2.0')) + '\n' for item in requests)
        lines = subprocess.check_output([sys.executable, mcp.__file__, "mcp"], input=data, text=True).splitlines()
        init, tools, error, ping = map(json.loads, lines)
        self.assertEqual(init['result']['protocolVersion'], '2025-06-18')
        self.assertEqual([t['name'] for t in tools['result']['tools']], ['pixflow_discover', 'pixflow_call'])
        self.assertTrue(error['result']['isError'])
        self.assertEqual(ping['id'], 4)

    def test_forward_and_image(self):
        with patch.object(mcp, 'call_app', return_value={'nodes': []}) as call:
            mcp.tool({'name': 'pixflow_discover'})
            call.assert_called_once_with({'action': 'schema'})
            image = dict(type='image', data='AA==', mimeType='image/png')
            call.return_value = image
            args = dict(action='node.image', params=dict(id=1))
            self.assertEqual(mcp.tool(dict(name='pixflow_call', arguments=args))['content'], [image])
            call.assert_called_with(args)

    def test_install_no_overwrite(self):
        with tempfile.TemporaryDirectory() as home, patch.dict(os.environ, HOME=home):
            cli = Path(home) / '.local/bin/pixflow'
            skill = Path(home) / '.agents/skills/pixflow'
            self.assertFalse(mcp.installed())
            skill.mkdir(parents=True)
            with self.assertRaisesRegex(ValueError, '未覆盖'):
                mcp.install()
            self.assertFalse(cli.exists())
            skill.rmdir()
            self.assertEqual(mcp.install(), mcp.install())
            self.assertEqual(cli.resolve(), Path(mcp.__file__))
            self.assertTrue((skill / 'SKILL.md').is_file())
            self.assertTrue(mcp.installed())
            skill.unlink()
            self.assertFalse(mcp.installed())
            mcp.install()
            cli.unlink()
            self.assertFalse(mcp.installed())
            cli.symlink_to(sys.executable)
            self.assertFalse(mcp.installed())

    def test_uninstall_only_owned_links(self):
        with tempfile.TemporaryDirectory() as home, patch.dict(os.environ, HOME=home):
            mcp.install()
            cli, skill = mcp.agent_links()
            skill.unlink()
            skill.write_text('keep')
            with self.assertRaisesRegex(ValueError, '未卸载'):
                mcp.uninstall()
            self.assertEqual(skill.read_text(), 'keep')
            self.assertTrue(cli.is_symlink())
            skill.unlink()
            skill.symlink_to(sys.executable)
            with self.assertRaisesRegex(ValueError, '未卸载'):
                mcp.uninstall()
            self.assertEqual(skill.readlink(), Path(sys.executable))
            skill.unlink()
            mcp.install()
            subprocess.check_call([str(cli), 'uninstall-agent'], stdout=subprocess.DEVNULL)
            self.assertFalse(cli.is_symlink())
            self.assertFalse(skill.is_symlink())
            self.assertFalse(mcp.installed())
            mcp.install()
            self.assertTrue(mcp.installed())
