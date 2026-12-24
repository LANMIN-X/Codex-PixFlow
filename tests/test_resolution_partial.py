"""The real local runner + a neutral fixture CLI. Nothing is sent to a model."""
import base64
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time
import unittest
from urllib.error import HTTPError
from urllib.request import Request,urlopen
import zipfile

from tests.runtime_fixture import server_args
from tests.test_resolution import FAKE_CLI,ROOT,data_url,scene


class PartialStop(unittest.TestCase):
    def test_accepted_zip_moderation_no_retries_and_restart(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d).resolve()
            data=root/'data'
            # Prevent Finder side effects when exercising the real HTTP export.
            test_server="""import runpy,subprocess
real_run=subprocess.run
def stub(args,*a,**kw):
    if args[:2]==['/usr/bin/open','-R']: return subprocess.CompletedProcess(args,0)
    return real_run(args,*a,**kw)
subprocess.run=stub
runpy.run_path('server.py',run_name='__main__')"""
            cli=root/'codex-fixture'
            cli.write_text(FAKE_CLI.format(python=sys.executable,fixture=str(Path(__file__).with_name('test_resolution.py'))),encoding='utf8')
            cli.chmod(0o700)
            if os.name=='nt':
                import shutil
                cli=Path(shutil.copyfile(os.environ['PIXFLOW_FIXTURE_EXE'],cli.with_suffix('.exe')))
            (root/'same-framing').touch()
            (root/'moderation').write_text('9,10')
            env=dict(os.environ,FLOW_DATA=str(data),FLOW_CODEX=str(cli),CODEX_HOME=str(root/'codex'),
                     NO_BROWSER='1',PORT='0',PYTHONPATH=str(ROOT),PYTHONDONTWRITEBYTECODE='1')

            def start():
                proc=subprocess.Popen(server_args(test_server),env=env,cwd=ROOT,
                    stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL)
                url=proc.stdout.readline().decode().strip()
                self.assertRegex(url,r'^http://127\.0\.0\.1:\d+$')
                def api(p,body=None):
                    req=Request(url+'/'+p,data=json.dumps(body).encode() if body is not None else None,
                                headers={'Origin':url,'Content-Type':'application/json'})
                    with urlopen(req,timeout=45 if os.name=="nt" else 12) as resp:return json.load(resp)
                return proc,api
            def close():
                proc.stdin.close();proc.wait(timeout=8);proc.stdout.close()
            def get(p):
                return next(j for j in api('jobs/'+p)['items'] if j['id']==p)
            def wait(p):
                end=time.monotonic()+75
                while time.monotonic()<end:
                    j=get(p)
                    if j['state'] not in ('running','waiting'):
                        self.assertEqual(j['state'],'error')
                        return j
                    time.sleep(.05)
                self.fail('fixture timed out')
            req=dict(prompt='中性几何测试',alpha=False,refs=[data_url(scene())],resolution=dict(tiles=16,neighborGuide=True),
                     workflow=dict(tabId='00000000-0000-4000-8000-000000000011',nodeId=2,name='几何'))
            proc,api=start()
            try:
                jid=api('run',req)['id']
                job=wait(jid)
                digest=hashlib.sha256(base64.b64decode(req['refs'][0].partition(',')[2])).hexdigest()
                stop=dict(code='moderation',side='3 行 2 列',saved=9,total=16,exportable=True,source=digest)
                self.assertIn('resolutionStop',job,job.get('msg'))
                self.assertEqual(job['resolutionStop'],stop)
                self.assertNotIn('resolutionResume',job)
                self.assertNotIn('image',job)
                self.assertNotIn('private fixture',job['msg'])
                calls=lambda:len((root/'calls').read_text())
                self.assertEqual(calls(),10)
                with self.assertRaises(HTTPError):api('resolution/resume',dict(id=jid,revision='0'*64))
                with self.assertRaises(HTTPError):api('resolution/export-partial',dict(id=jid,path=str(root/'elsewhere.zip')))
                self.assertFalse((root/'elsewhere.zip').exists())
                self.assertEqual(calls(),10)
                saved=api('resolution/export-partial',dict(id=jid))
                again=api('resolution/export-partial',dict(id=jid))
                self.assertEqual(saved['saved'],9)
                self.assertNotEqual(saved['path'],again['path'])
                for path in [saved['path'],again['path']]:
                    expected=[json.loads(row)['sha256'] for row in (root/'fixture-returns.jsonl').read_text().splitlines()]
                    with zipfile.ZipFile(path) as z:
                        note=json.loads(z.read('分块坐标.json'))
                        self.assertEqual((note['savedCount'],note['tileCount'],note['grid']),(9,16,[4,4]))
                        self.assertEqual(len(z.namelist()),10)
                        self.assertEqual(set(z.namelist()),{'分块坐标.json',*(t['file'] for t in note['tiles'])})
                        self.assertEqual([t['sha256'] for t in note['tiles']],expected)
                        for i,t in enumerate(note['tiles']):
                            raw=z.read(t['file'])
                            self.assertEqual(hashlib.sha256(raw).hexdigest(),expected[i])
                            self.assertEqual((t['row'],t['column']),tuple(a+1 for a in divmod(i,4)))
                self.assertEqual(calls(),10)
                close()
                # Signed stop survives restart even if old history lacks per-block failureCode.
                history=data/(jid+'.json')
                record=json.loads(history.read_bytes())
                record['resolution']['blocks'][-1].pop('failureCode')
                history.write_text(json.dumps(record))
                proc,api=start()
                self.assertEqual(get(jid)['resolutionStop'],stop)
                self.assertNotIn('resolutionResume',get(jid))
                with self.assertRaises(HTTPError):api('resolution/resume',dict(id=jid,revision='0'*64))
                with self.assertRaises(HTTPError) as stale:api('run',req)
                self.assertIn('未重新提交',json.loads(stale.exception.read())['error'])
                self.assertEqual(calls(),10)
                # Here the *synthetic* private tile was damaged: no partial ZIP or replacement is published.
                checkpoint=data/'resolution-checkpoints'/jid
                first=next(checkpoint.glob('tile-*'))
                first.write_bytes(b'changed in unit test')
                paths=set(data.glob('*.zip'))
                with self.assertRaises(HTTPError):api('resolution/export-partial',dict(id=jid))
                self.assertEqual(set(data.glob('*.zip')),paths)
                self.assertFalse(list(data.glob('.pixflow-partial-*')))
                # An unrelated neutral first-tile rejection never enables export or resume.
                req['workflow']['nodeId']=7
                req['resolution']['tiles']=4
                new=wait(api('run',req)['id'])
                self.assertEqual(new['resolutionStop']['saved'],0)
                self.assertFalse(new['resolutionStop']['exportable'])
                self.assertNotIn('resolutionResume',new)
                self.assertEqual(calls(),11)
            finally:
                if proc.poll() is None:close()
