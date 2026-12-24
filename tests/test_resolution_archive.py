"""Actual local output retention and a fourteen-tile resume, without a real model."""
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

from PIL import ImageChops

from backend import resolution, resolution_archive as archive, resolution_checkpoint
from tests.runtime_fixture import server_args
from tests.test_resolution import FAKE_CLI,ROOT,data_url,draw_edit,scene

def digest(data):return hashlib.sha256(data).hexdigest()

class TileArchive(unittest.TestCase):
    def test_immutable_selected_file_and_no_symlink_escape(self):
        image=scene()
        source=resolution.png(image)
        grid,boxes=resolution.split_boxes(image.size,2)
        with tempfile.TemporaryDirectory() as d:
            work=Path(d).resolve()
            out=work/'chosen';out.mkdir()
            external=work/'outside';external.mkdir()
            (out/archive.SUBFOLDER).symlink_to(external,target_is_directory=True)
            checkpoints=resolution_checkpoint.Checkpoints(work)
            jid='de'*16
            manifest=checkpoints.start(jid,dict(resolution=dict(tiles=2,neighborGuide=False)),source,image.size,grid)
            with self.assertRaises(archive.ArchiveError):
                with archive.open_archive(str(out),jid,manifest,source,1):self.fail('followed external path')
            self.assertFalse(list(external.iterdir()))
            (out/archive.SUBFOLDER).unlink()
            frame,crop=resolution.edit_frame(image,boxes[0])
            photo=draw_edit(frame)
            raw=resolution.png(photo)
            block=dict(accepted=True,returnedSize=list(photo.size),selectedAttempt=1,
                       placement='grid',attempts=[dict(endedAt=1000)])
            checkpoints.accept(manifest,0,raw,block)
            where=out/archive.SUBFOLDER/jid
            placed=resolution.grid_tile(frame.size,photo,crop,boxes[0])
            with archive.open_archive(str(out),jid,manifest,source,1) as dest:
                dest.capture(0,raw,block,boxes[0],frame,crop,placed)
                dest.stop('interrupted')
            immutable=next(where.glob('01-*.png'))
            self.assertEqual(immutable.read_bytes(),raw)
            # Same legitimate ID and checksum is idempotent; foreign bytes do
            # not overwrite the saved original or extend into another location.
            current=checkpoints.get(jid)
            with archive.open_archive(str(out),jid,current,source,1) as dest:
                dest.capture(0,raw,block,boxes[0],frame,crop,placed)
                with self.assertRaises(archive.ArchiveError):
                    dest.capture(0,raw+b'tampered',block,boxes[0],frame,crop,placed)
            self.assertEqual(immutable.read_bytes(),raw)

    def test_16_tiles_resume_preserves_exact_originals_and_reproduction_geometry(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d).resolve()
            data=root/'workspace';data.mkdir()
            output=root/'configured-output';output.mkdir()
            other=root/'newly-picked-output';other.mkdir()
            (data/'storage.json').write_text(json.dumps(dict(folder=str(output))))
            cli=root/'local-fixture'
            cli.write_text(FAKE_CLI.format(python=sys.executable,
                fixture=str(Path(__file__).with_name('test_resolution.py'))),encoding='utf8')
            cli.chmod(0o700)
            if os.name=='nt':
                import shutil
                cli=Path(shutil.copyfile(os.environ['PIXFLOW_FIXTURE_EXE'],cli.with_suffix('.exe')))
            (root/'same-framing').touch()
            (root/'disconnect').write_text('2')
            env=dict(os.environ,FLOW_DATA=str(data),FLOW_CODEX=str(cli),CODEX_HOME=str(root/'codex'),
                     NO_BROWSER='1',PORT='0',PYTHONPATH=str(ROOT),PYTHONDONTWRITEBYTECODE='1')
            source=scene()
            p=dict(prompt='离线16块归档',alpha=False,refs=[data_url(source)],resolution=dict(tiles=16,neighborGuide=True))

            def start():
                server=subprocess.Popen(server_args(),
                    cwd=ROOT,env=env,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL)
                url=server.stdout.readline().decode().strip()
                self.assertRegex(url,r'^http://127\.0\.0\.1:\d+$')
                def api(name,payload=None):
                    body=None if payload is None else json.dumps(payload).encode()
                    with urlopen(Request(url+'/'+name,data=body,headers={
                            'Origin':url,'Content-Type':'application/json'}),timeout=45 if os.name=="nt" else 8) as reply:
                        return json.load(reply)
                return server,api

            def close(server):
                server.stdin.close();server.wait(timeout=10);server.stdout.close()

            def wait_finish(api,jid,state):
                for _ in range(4000 if os.name=="nt" else 1500):
                    job=next(record for record in api('jobs/'+jid)['items'] if record['id']==jid)
                    if job['state'] not in ('running','waiting'):
                        self.assertEqual(job['state'],state,job.get('msg'))
                        return job
                    time.sleep(.06)
                self.fail('timed out waiting for isolated mock')

            server,api=start()
            try:
                i=api('run',p)['id']
                partial=wait_finish(api,i,'error')
                self.assertIn('resolutionResume',partial,partial.get('msg'))
                self.assertEqual(partial['resolutionResume']['accepted'],2)
                self.assertEqual(partial['resolution']['blocks'][2]['failureCode'],'network')
                self.assertEqual(len((root/'calls').read_text()),3)
                where=output/archive.SUBFOLDER/i
                index=where/archive.INDEX
                first=json.loads(index.read_bytes())
                self.assertEqual((first['status'],first['savedCount']),('interrupted',2))
                self.assertEqual(first['source']['size'],list(source.size))
                self.assertEqual((where/first['source']['file']).read_bytes(),resolution.png(source))
                snapshots=[((where/t['file']).read_bytes(),(where/t['file']).stat().st_ino) for t in first['tiles']]
            finally:
                close(server)

            # The active app settings may change between attempts; the paused
            # job remains pinned to its originally authorized image directory.
            (data/'storage.json').write_text(json.dumps(dict(folder=str(other))))
            server,api=start()
            try:
                current=wait_finish(api,i,'error')
                self.assertEqual(current['resolutionResume']['remaining'],14)
                plan=current['resolutionResume']
                result=api('resolution/resume',dict(id=i,remaining=14,
                          maxCalls=plan['maxCalls'],revision=current['resolutionResumeRevision']))
                self.assertEqual((result['id'],result['accepted'],result['remaining']),(i,2,14))
                done=wait_finish(api,i,'done')
                self.assertEqual(len((root/'calls').read_text()),17)
                index_data=json.loads(index.read_bytes())
                self.assertEqual(index_data['status'],'complete')
                self.assertEqual((index_data['tileCount'],index_data['savedCount']),(16,16))
                self.assertEqual(index_data['source'],first['source'])
                self.assertFalse((other/archive.SUBFOLDER).exists())
                self.assertEqual(len(list(where.glob('??-r??-c??.png'))),16)
                self.assertFalse((data/'resolution-checkpoints'/i).exists())
                self.assertTrue(done['resolution']['rawArchive']['complete'])
                checks=[json.loads(l) for l in (root/'fixture-returns.jsonl').read_text().splitlines()]
                self.assertEqual([a['call'] for a in checks],[0,1,*range(3,17)])
                self.assertEqual([t['sha256'] for t in index_data['tiles']],[a['sha256'] for a in checks])
                preview=output/done['image']
                self.assertEqual(index_data['output']['sha256'],digest(preview.read_bytes()))
                self.assertEqual(api('storage/usage')['count'],0) # newly picked, empty
                self.assertEqual(list(output.glob('*.png')),[preview]) # not 16 library entries
                placed=[]
                for k,tile in enumerate(index_data['tiles']):
                    file=where/tile['file']
                    raw=file.read_bytes()
                    self.assertEqual(digest(raw),tile['sha256'])
                    if k<2:
                        self.assertEqual((raw,file.stat().st_ino),snapshots[k])
                        self.assertEqual({key:value for key,value in tile.items() if key!='finalPlacement'},first['tiles'][k])
                    self.assertEqual((tile['row'],tile['column']),tuple(a+1 for a in divmod(k,index_data['grid'][0])))
                    im=resolution.read_image(raw)
                    self.assertEqual(tile['returnedSize'],list(im.size))
                    self.assertEqual(tile['filePixelSize'],list(im.size))
                    final=tile['finalPlacement']
                    self.assertEqual(final['kind'],'v7')
                    self.assertEqual(final['sha256'],tile['sha256'])
                # Read only the saved originals + their recorded frame geometry, never the job's output.
                from tests.replay_v7 import replay
                replayed=root/'independent-archive-replay'
                replay(where/archive.INDEX,where/index_data['source']['file'],replayed)
                actual=resolution.read_image(preview.read_bytes())
                reconstructed=resolution.read_image((replayed/'full.png').read_bytes())
                self.assertEqual(list(reconstructed.size),index_data['assembly']['outputSize'])
                self.assertIsNone(ImageChops.difference(actual,reconstructed).getbbox())
                self.assertEqual(index_data['assembly']['assemblyMethod'],'v7')
                self.assertEqual(done['resolution']['seamBands'],index_data['assembly']['seamBands'])
                # A genuinely new task uses the newly selected output path.
                new_id=api('run',dict(p,resolution=dict(tiles=2,neighborGuide=False)))['id']
                new=wait_finish(api,new_id,'done')
                self.assertNotEqual(new_id,i)
                self.assertTrue((other/archive.SUBFOLDER/new_id/archive.INDEX).is_file())
                self.assertFalse((other/archive.SUBFOLDER/i).exists())
                self.assertTrue((other/new['image']).is_file())
            finally:
                close(server)
