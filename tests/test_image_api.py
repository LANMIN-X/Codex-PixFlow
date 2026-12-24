"""Offline transport + PixFlow queue smoke test; uses no live credentials."""
import base64
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from PIL import Image
from backend import image_api

ROOT = Path(__file__).resolve().parents[1]
API_KEY = 'fixture-compatible-key'
OFFICIAL_KEY = 'fixture-official-key'
BUF = io.BytesIO()
Image.new('RGB', (8, 8), 'red').save(BUF, 'PNG')
PNG = base64.b64encode(BUF.getvalue()).decode()


class Fixture(BaseHTTPRequestHandler):
    calls = []

    def log_message(self, *_):
        pass

    def respond(self, data):
        body = json.dumps(data).encode()
        self.send_response(200)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        self.calls.append((self.path, self.headers.get('Authorization'), b''))
        if self.path == '/redirect/models':
            self.send_response(302)
            self.send_header('Location', '/v1/models')
            self.end_headers()
        else:
            self.respond({'data': [{'id': 'my-image-model'}, {'id': 'my-text-model'}]})

    def do_POST(self):
        data = self.rfile.read(int(self.headers['Content-Length']))
        self.calls.append((self.path, self.headers.get('Authorization'), data))
        if self.path.endswith('/chat/completions'):
            r=json.loads(data)
            name=r.get('response_format',{}).get('json_schema',{}).get('name')
            text=json.dumps(dict(action='keep',text='')) if name=='review' else (
                 json.dumps(dict(description='透明水彩、轻柔暖光'),ensure_ascii=False) if name=='style' else 'A red square on white paper')
            if name=='describe':
                schema=r['response_format']['json_schema']['schema']
                assert set(schema['required'])=={'appearance','design','modules','flatPlan'}
                assert len(r['messages'][0]['content'])==2
                design=dict(typography=[dict(scope='副说明',size=12,lineHeight=16,weight=400,color='#808894',lines=1,overflow='省略')],
                            spacing=[],iconBoxes=[dict(scope='图标',width=40,height=40,align='居中')])
                text=json.dumps(dict(appearance='浅色界面',design=design,flatPlan=dict(supported=False,background='#FFFFFF',items=[]),modules=[
                    dict(name='应用卡',box=dict(left=50,top=50,right=950,bottom=950),rows=2,cols=2,detail='',
                         cells=[dict(row=2,col=2,detail='细字',text=['Claude(海外)','指尖流转'])])]))
            if name=='ui-flat':
                prompt=r['messages'][0]['content']
                assert '字号 19' in prompt and '平台规则只补未指定项' in prompt
                text=json.dumps(dict(supported=True,background='#FCFCFC',items=[
                    dict(kind='text',x=70,y=70,w=800,h=140,color='#234567',radius=0,text='今日',size=19,
                         weight=700,align='left',ellipsis=False)]))
            return self.respond(dict(choices=[dict(message=dict(content=text))],usage=dict(prompt_tokens=12,completion_tokens=4)))
        self.respond(dict(data=[dict(b64_json=PNG)], usage=dict(input_tokens=15, output_tokens=3)))


class ImagesTests(unittest.TestCase):
    def test_detail_reference_is_opt_in_on_api_transport(self):
        from backend import generation
        colors = [(20,30,40), (50,60,70), (80,90,100), (110,120,130)]

        def guides(data, root, job, levels, preserve_detail):
            paths = []
            for i,color in enumerate(colors if preserve_detail else colors[:3]):
                path = root/f'guide-{i}.png'
                Image.new('RGB', (8,8), color).save(path)
                paths.append(path)
            return paths, 'fixture tone'

        ref='data:image/png;base64,'+PNG
        profile=dict(model='fixture-image',official=True,quality='auto')
        request=dict(_image_api=profile,refs=[ref],prompt='repair',alpha=False,
                     rebuild='depthImage',depthLevels=dict(blur=5,outline=5))
        with (patch.object(generation,'depth_guides',side_effect=guides),
              patch.object(generation,'depth_analysis',return_value='analysis'),
              patch.object(generation,'api_job',return_value=dict(image=PNG)) as submit,
              patch.object(generation,'complete_image',return_value=True),
              patch.object(generation,'save_result')):
            for opt,expected in [({},colors[:3]),(dict(preserveDetail=True),colors)]:
                generation.run_image_api({},dict(request,**opt),[])
                payload=submit.call_args.args[1]
                pixels=[]
                for guide in payload['refs']:
                    with Image.open(io.BytesIO(base64.b64decode(guide.split(',')[1]))) as image:
                        pixels.append(image.getpixel((0,0)))
                self.assertEqual(pixels,expected)
                self.assertEqual('图 4 是与图 1 对齐' in payload['fields']['prompt'],len(expected)==4)

    def test_official_text_uses_responses_and_distinct_model(self):
        from backend.studio import ui_recreate_schema
        profile=dict(official=True,textModel='text-fixture',effort='high')
        result=dict(output=[dict(type='message',content=[dict(type='output_text',text='Result')])],
                    usage=dict(input_tokens=10,output_tokens=2))
        with patch.object(image_api,'request',return_value=result) as call:
            answer,usage=image_api.text_result(profile,'Prompt',['data:image/png;base64,'+PNG],ui_recreate_schema(),'describe')
        self.assertEqual(answer,'Result')
        self.assertEqual(usage,dict(input_tokens=10,output_tokens=2))
        args=call.call_args.args
        self.assertEqual(args[1],'/responses')
        body=json.loads(args[2])
        self.assertEqual(body['model'],'text-fixture')
        self.assertEqual(body['reasoning'],{'effort':'high'})
        self.assertEqual(body['input'][0]['content'][1]['type'],'input_image')
        self.assertEqual(set(body['text']['format']['schema']['required']),{'appearance','design','modules','flatPlan'})
        self.assertFalse(body['store'])

    def test_settings_separate_keys_and_reject_redirects(self):
        with tempfile.TemporaryDirectory() as folder:
            settings = image_api.Settings(folder)
            official = settings.save(dict(baseUrl='', key=OFFICIAL_KEY, model=image_api.MODEL))
            compatible = settings.save(dict(baseUrl='https://proxy.example', key=API_KEY, model='my-image-model'))
            self.assertEqual(compatible['baseUrl'], 'https://proxy.example/v1')
            self.assertNotIn(API_KEY, json.dumps(compatible))
            self.assertNotIn(OFFICIAL_KEY, json.dumps(official))
            self.assertEqual(settings.path.stat().st_mode & 0o777, 0o600)
            with self.assertRaisesRegex(ValueError, '切换'):
                settings.resolve(official['profiles']['']['revision'])
            self.assertEqual(settings.resolve()['key'], API_KEY)
            profile = settings.resolve()
            settings.record(profile, 'connection', ok=True, listed=True)
            self.assertTrue(settings.public()['profiles'][compatible['baseUrl']]['health']['connection']['listed'])
            settings.save(dict(baseUrl=compatible['baseUrl'], model='my-image-model'))
            self.assertTrue(settings.public()['profiles'][compatible['baseUrl']]['health'])
            settings.save(dict(baseUrl=compatible['baseUrl'], model='other-model'))
            settings.record(profile, 'generation', ok=True)
            self.assertNotIn('generation',settings.public()['profiles'][compatible['baseUrl']]['health'])
            settings.save(dict(baseUrl='', model=image_api.MODEL))
            self.assertEqual(settings.resolve()['key'], OFFICIAL_KEY)
            settings.save(dict(baseUrl='', model=image_api.MODEL, clearKey=True))
            with self.assertRaisesRegex(ValueError, '保存 API Key'):
                settings.resolve()
            with self.assertRaises(ValueError):
                settings.save(dict(baseUrl='https://secret@proxy.example/v1', model='test'))
            egress = ThreadingHTTPServer(('127.0.0.1', 0), Fixture)
            thread = threading.Thread(target=egress.serve_forever, daemon=True)
            thread.start()
            try:
                settings.save(dict(baseUrl=f'http://127.0.0.1:{egress.server_port}/redirect', key=API_KEY, model='test'))
                before = len(Fixture.calls)
                with self.assertRaisesRegex(ValueError, '重定向'):
                    image_api.check(settings.resolve())
                self.assertEqual(len(Fixture.calls), before + 1)
            finally:
                egress.shutdown()
                egress.server_close()

    def test_check_draft_only_lists_models_and_preserves_saved_key(self):
        with ThreadingHTTPServer(('127.0.0.1', 0), Fixture) as service, tempfile.TemporaryDirectory() as folder:
            threading.Thread(target=service.serve_forever, daemon=True).start()
            env = dict(os.environ, PORT='0', FLOW_DATA=folder, NO_BROWSER='1',
                       FLOW_CODEX='/nonexistent', CODEX_HOME=folder+'/codex')
            with subprocess.Popen([sys.executable, '-B', 'server.py', '--desktop'], cwd=ROOT,
                                  env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                  stderr=subprocess.DEVNULL, text=True) as proc:
                try:
                    local = proc.stdout.readline().strip()
                    def call(path, data=None):
                        request = Request(local+'/image-api/'+path, headers={'Origin':local,'Content-Type':'application/json'},
                                          data=json.dumps(data).encode() if data else None)
                        with urlopen(request, timeout=5) as response:
                            return json.load(response)
                    base = f'http://127.0.0.1:{service.server_port}/v1'
                    saved = call('settings', dict(baseUrl=base, key=API_KEY, model='my-image-model'))
                    before = len(Fixture.calls)
                    result = call('check', dict(baseUrl=base, key='fixture-draft', model='my-image-model'))
                    self.assertTrue(result['listed'])
                    self.assertEqual(call('settings'), saved)
                    self.assertNotIn(API_KEY, json.dumps(saved))
                    call('check', dict(revision=saved['profiles'][base]['revision']))
                    self.assertEqual(Fixture.calls[before:], [
                        ('/v1/models', 'Bearer fixture-draft', b''), ('/v1/models', 'Bearer '+API_KEY, b'')])
                finally:
                    proc.stdin.close()
                    service.shutdown()
                    proc.wait(timeout=8)

    def test_generate_and_edit_through_existing_queue(self):
        egress = ThreadingHTTPServer(('127.0.0.1', 0), Fixture)
        threading.Thread(target=egress.serve_forever, daemon=True).start()
        with tempfile.TemporaryDirectory() as folder:
            env = dict(os.environ, PORT='0', FLOW_DATA=folder, NO_BROWSER='1', FLOW_CODEX='/usr/bin/false',
                       CODEX_HOME=folder+'/codex')
            with subprocess.Popen([sys.executable, '-B', 'server.py'], cwd=ROOT, env=env,
                                  stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True) as proc:
                try:
                    local = proc.stdout.readline().strip()
                    def api(path, body=None):
                        req = Request(local+'/'+path, headers={'Origin': local, 'Content-Type': 'application/json'},
                                      data=None if body is None else json.dumps(body).encode())
                        with urlopen(req, timeout=5) as response:
                            return json.load(response)
                    base = f'http://127.0.0.1:{egress.server_port}/v1'
                    prefs = api('image-api/settings', dict(baseUrl=base, key=API_KEY, model='my-image-model'))
                    revision = prefs['profiles'][base]['revision']
                    self.assertTrue(api('image-api/check', dict(revision=revision))['listed'])
                    health = api('image-api/settings')['profiles'][base]['health']
                    self.assertTrue(health['connection']['listed'])
                    self.assertNotIn('generation', health)
                    for reference in ([], ['data:image/png;base64,'+PNG, 'data:image/png;base64,'+PNG]):
                        job_id = api('run', dict(provider='api', apiRevision=revision,
                                                 refs=reference, alpha=False, prompt='Local offline test'))['id']
                        for _ in range(125):
                            job = api('jobs/'+job_id)['items'][0]
                            if job['state'] not in ('waiting', 'running'):
                                break
                            time.sleep(.04)
                        self.assertEqual(job['state'], 'done', job)
                        self.assertEqual(job['usage']['input_tokens'], 15)
                        self.assertEqual(job['imageModel'], 'my-image-model')
                        self.assertTrue(api('image-api/settings')['profiles'][base]['health']['generation']['ok'])
                        self.assertNotIn(API_KEY, json.dumps(job))
                        self.assertEqual(Path(folder, job['image']).read_bytes(), BUF.getvalue())
                        path, auth, data = Fixture.calls[-1]
                        self.assertEqual(auth, 'Bearer '+API_KEY)
                        if reference:
                            self.assertTrue(path.endswith('/edits'))
                            self.assertEqual(data.count(b'name="image[]"'), 2)
                        else:
                            self.assertTrue(path.endswith('/generations'))
                            self.assertEqual(json.loads(data)['model'], 'my-image-model')
                    for wrong in (dict(apiRevision='f'*32), dict(contentReview=True)):
                        body = dict(provider='api', apiRevision=revision, refs=[], alpha=False, prompt='Test')
                        body.update(wrong)
                        with self.assertRaises(HTTPError) as ex:
                            api('run', body)
                        self.assertEqual(ex.exception.code, 400)
                    prefs=api('image-api/settings',dict(baseUrl=base,model='my-image-model',textModel='my-text-model',effort='low'))
                    revision=prefs['profiles'][base]['revision']
                    common=dict(provider='api',apiRevision=revision)
                    result=api('assist',dict(**common,mode='polish',text='red square'))
                    self.assertEqual(result['text'],'A red square on white paper')
                    path,auth,data=Fixture.calls[-1]
                    self.assertTrue(path.endswith('/chat/completions'))
                    self.assertEqual(auth,'Bearer '+API_KEY)
                    self.assertEqual(json.loads(data)['reasoning_effort'],'low')
                    result=api('assist',dict(**common,mode='style',src='data:image/png;base64,'+PNG,scope=['媒介']))
                    self.assertIn('水彩',result['text'])
                    self.assertEqual(json.loads(Fixture.calls[-1][2])['messages'][0]['content'][1]['type'],'image_url')
                    ui_input=io.BytesIO()
                    Image.new('RGB',(1920,1032),'white').save(ui_input,'PNG')
                    ui_src='data:image/png;base64,'+base64.b64encode(ui_input.getvalue()).decode()
                    key='f'*32
                    calls=len(Fixture.calls)
                    self.assertEqual(api('describe',dict(**common,id=key,describeMode='UI 复刻',describeUiType='手机 App · iOS',src=ui_src))['state'],'running')
                    for _ in range(125):
                        recreate=api('describe/'+key)
                        if recreate['state']!='running':break
                        time.sleep(.04)
                    self.assertEqual(recreate['state'],'done',recreate)
                    self.assertEqual(len(Fixture.calls)-calls,1)
                    self.assertEqual(recreate['uiDraft']['uiType'],'手机 App')
                    prompt=json.loads(Fixture.calls[-1][2])['messages'][0]['content'][0]['text']
                    self.assertIn('UI 类型提示：手机 App。',prompt)
                    self.assertNotIn('手机 App · iOS',prompt)
                    self.assertIn('类型和原图冲突时以原图为准',prompt)
                    self.assertNotIn('UI 类型提示',recreate['text'])
                    self.assertIn('2 行 × 2 列',recreate['text'])
                    self.assertIn('Claude(海外)',recreate['text'])
                    self.assertIn('指尖流转',recreate['text'])
                    self.assertIn('字号约 12px，行高约 16px，字重约 400，文字色约 #808894，单行不换行',recreate['text'])
                    self.assertIn('框约 40×40px',recreate['text'])
                    self.assertIn('1920×1032px，不是输出尺寸',recreate['text'])
                    job_id=api('run',dict(**common,prompt=recreate['text'],refs=[],alpha=False,targetRatio=[13,7]))['id']
                    for _ in range(125):
                        job=api('jobs/'+job_id)['items'][0]
                        if job['state'] not in ('waiting','running'):break
                        time.sleep(.04)
                    self.assertEqual(job['state'],'done',job)
                    self.assertEqual(job['referenceCount'],0)
                    self.assertIn('13:7',job['generationPrompt'])
                    self.assertTrue(Fixture.calls[-1][0].endswith('/images/generations'))
                    submitted=json.loads(Fixture.calls[-1][2])
                    self.assertIn('指尖流转',submitted['prompt'])
                    self.assertLess(submitted['prompt'].index('【原图设计规范】'),submitted['prompt'].index('1. 应用卡'))
                    self.assertNotEqual(submitted.get('size'),'1920x1032')
                    start=len(Fixture.calls)
                    ui=dict(width=390,height=844,sizes=[28,20,17,13],labels=['今日'],limit=None)
                    job_id=api('run',dict(**common,prompt='平台规则只补未指定项',uiSource='今日应用，字号 19，粗体',
                                          refs=[],alpha=False,uiExact=True,uiTask=dict(kind='design',profile='手机网页'),uiLayout=ui))['id']
                    for _ in range(125):
                        precise=api('jobs/'+job_id)['items'][0]
                        if precise['state'] not in ('waiting','running'):break
                        time.sleep(.04)
                    self.assertEqual(precise['state'],'done',precise)
                    self.assertTrue(precise['uiPrecision'])
                    self.assertEqual(precise['referenceCount'],0)
                    self.assertEqual(precise['imageSize'],[390,844])
                    self.assertEqual([x[0] for x in Fixture.calls[start:]],['/v1/chat/completions'])
                    job_id=api('run',dict(**common,prompt='A square',refs=[],alpha=False,contentReview=True))['id']
                    for _ in range(125):
                        job=api('jobs/'+job_id)['items'][0]
                        if job['state'] not in ('waiting','running'):break
                        time.sleep(.04)
                    self.assertEqual(job['state'],'done',job)
                    self.assertEqual([s['model'] for s in job['usageSteps']],['my-text-model','my-image-model'])
                finally:
                    proc.terminate()
        egress.shutdown()
        egress.server_close()


if __name__ == '__main__':
    unittest.main()
