"""Local WebView and browser service for ImageFlow."""
import studio, pricing, catalog
import json,os,plistlib,re,subprocess,sys,threading,time,webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryFile
from urllib.parse import urlparse
from generation import depth_preview,DATA,account_info,model_list,active,enqueue,jobs,lock,persist,status,stop,worker,storage,storage_usage,set_folder,open_storage_folder,image_path,DATED_IMAGE

ROOT=Path(__file__).resolve().parent
APP_VERSION=None
if ROOT.name=='Resources' and ROOT.parent.name=='Contents':
    with (ROOT.parent/'Info.plist').open('rb') as info:
        APP_VERSION=plistlib.load(info)['CFBundleShortVersionString']
ANALYSIS_RULES=dict(ignored=studio.ANALYSIS_IGNORED,blocked=studio.ANALYSIS_BLOCKED.pattern,error=studio.ANALYSIS_ERROR)

# Keep completed results briefly so a reloaded WebView can reconnect by ID.
descriptions={}
def describe_task(key,request):
    try:
        result=dict(state='done',**studio.assist(request))
    except subprocess.TimeoutExpired as exc:
        result=dict(state='error',error=f'反推超过 {exc.timeout} 秒，请降低思考强度后重试')
    except Exception as exc:
        result=dict(state='error',error=str(exc))
    with lock:
        descriptions[key]=(time.monotonic(),result)

def start_description(request):
    key=request.get('id')
    if not isinstance(key,str) or not re.fullmatch('[a-f0-9]{32}',key):
        raise ValueError('反推任务编号无效')
    with lock:
        cutoff=time.monotonic()-3600
        for old,(finished,_) in list(descriptions.items()):
            if finished and finished<cutoff:
                del descriptions[old]
        if key not in descriptions:
            request['mode']='describe'
            descriptions[key]=(None,dict(state='running'))
            threading.Thread(target=describe_task,args=(key,request),daemon=True).start()
        return descriptions[key][1]

class Handler(BaseHTTPRequestHandler):
    def reply(self,data,typ='application/json',code=200,cache='no-store'):
        if typ=='application/json':data=json.dumps(data).encode()
        self.send_response(code)
        self.send_header('Content-Type',typ)
        self.send_header('Content-Length',str(len(data)))
        self.send_header('Cache-Control',cache)
        self.send_header('X-Frame-Options','DENY')
        self.send_header('X-Content-Type-Options','nosniff')
        self.end_headers();self.wfile.write(data)
    def allowed(self):
        return self.headers.get('Host')==self.server.host
    def do_GET(self):
        if not self.allowed(): return self.send_error(403)
        path=urlparse(self.path).path[1:] or 'index.html'
        if path=='catalog' or path.startswith('styles/'):
            try:
                if path=='catalog':return self.reply(catalog.cached())
                match=re.fullmatch(r'styles/([0-9a-f]{64})\.webp',path)
                if not match:return self.send_error(404)
                return self.reply(catalog.image(match[1]),'image/webp',cache='private, max-age=31536000, immutable')
            except (OSError,ValueError) as exc:
                return self.reply(dict(error=str(exc)),code=503)
        if path=='analysis-rules.js':
            return self.reply(('const analysisRules='+json.dumps(ANALYSIS_RULES)).encode(),'text/javascript')
        if path.startswith('describe/'):
            with lock:task=descriptions.get(path.split('/',1)[1])
            if not task:return self.reply(dict(error='未找到反推任务，请重新反推'),code=404)
            return self.reply(task[1])
        if path=='image2-prices' or path.startswith('job-price/'):
            try:
                if path=='image2-prices':return self.reply(pricing.image2_rates())
                with lock:job=jobs.get(path.split('/',1)[1])
                if not job:return self.reply(dict(error='未找到生成记录'),code=404)
                return self.reply(pricing.quote(job.get('usageSteps',[])))
            except ValueError as ex:return self.reply(dict(error=str(ex)),code=503)
            except OSError:return self.reply(dict(error='无法获取 OpenAI 实时价格'),code=503)
        if path=='status':return self.reply(dict(status(),appVersion=APP_VERSION))
        if path=='models':
            try:return self.reply(model_list())
            except (OSError,ValueError,KeyError,subprocess.SubprocessError):
                return self.reply(dict(error='无法读取 Codex 模型列表，请刷新重试'),code=503)
        if path=='account':
            try:info=account_info()
            except (OSError,ValueError,KeyError,subprocess.SubprocessError):
                return self.reply(dict(error='无法读取 Codex 账号信息'),code=503)
            return self.reply(info)
        if path in ('storage','storage/usage'):
            try:return self.reply(storage() if path=='storage' else storage_usage())
            except (OSError,ValueError,KeyError) as e:return self.reply(dict(error=str(e)),code=500)
        if path=='jobs':
            with lock:data=list(jobs.values())[::-1]
            return self.reply(data)
        if path in ['index.html','psd.js','psd-writer.js','studio.js','studio.css','templates.js','catalog.js','app.js','style.css','basecoat.min.css','basecoat.min.js','basecoat-select.min.js','sample.png','native/brand/mark.svg','native/brand/wordmark.svg']:f=ROOT/path
        elif DATED_IMAGE.fullmatch(path) or re.fullmatch('[0-9a-f]{32}\\.(png|jpg|webp|gif)',path):
            with lock:
                job=next((j for j in jobs.values() if j.get('image')==path),None)
                if not job:return self.send_error(404)
                f=image_path(job)
                if f.is_symlink():return self.send_error(404)
        else:return self.send_error(404)
        if not f.exists():return self.send_error(404)
        self.reply(f.read_bytes(),{'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.gif':'image/gif'}[f.suffix])
    def do_POST(self):
        if not self.allowed() or self.headers.get('Origin')!='http://'+self.server.host:return self.send_error(403)
        types=('image/png','image/jpeg','image/webp') if self.path=='/reference-image' else ('application/json',)
        if self.headers.get_content_type() not in types:return self.send_error(403)
        try:
            size=int(self.headers['Content-Length'])
            if self.path=='/reference-image':
                if size<=0:raise ValueError('图片文件为空')
                # Pillow needs a seekable input. Avoid buffering the whole upload in RAM.
                with TemporaryFile() as source:
                    while size:
                        chunk=self.rfile.read(min(size,1024*1024))
                        if not chunk:raise ValueError('图片上传不完整，请重新载入')
                        source.write(chunk)
                        size-=len(chunk)
                    source.seek(0)
                    return self.reply(studio.reference_webp(source),'image/webp')
            if not 0<size<=64000000:raise ValueError('请求过大，请减少参考图')
            r=json.loads(self.rfile.read(size))
            if self.path=='/psd-error':
                studio.log_psd_error(r['detail'])
                return self.reply({})
            if self.path=='/describe':return self.reply(start_description(r))
            if self.path=='/assist':return self.reply(studio.assist(r))
            if self.path=='/archive':return self.reply(studio.archive(r),'application/zip')
            if self.path=='/catalog':return self.reply(catalog.refresh())
            if self.path=='/storage':return self.reply(set_folder(r['folder']))
            if self.path=='/storage/open':
                if r!={}:raise ValueError('只能打开当前保存目录')
                return self.reply(open_storage_folder())
            if self.path=='/depth-preview':return self.reply(depth_preview(r))
            if self.path=='/run':return self.reply(enqueue(r))
            with lock:
                j=jobs[r['id']]
                if self.path=='/cancel' and j['state'] in ('waiting','running'):
                    j.update(state='cancel',msg='已取消')
                    if j['id'] in active:stop(active[j['id']])
                    persist(j)
                elif self.path=='/delete' and j['state'] not in ('waiting','running'):
                    if j.get('image'):image_path(j).unlink(missing_ok=True)
                    (DATA/(j['id']+'.json')).unlink(missing_ok=True)
                    del jobs[j['id']]
                else:raise ValueError('任务状态已变化')
            self.reply({})
        except Exception as e:self.reply(dict(error=str(e)),code=400)
def watch_parent(server):
    # Closing the app also closes the pipe, even after a crash.
    sys.stdin.buffer.read(1)
    server.shutdown()

if __name__=='__main__':
    desktop='--desktop' in sys.argv
    port=int(os.getenv('PORT','7856'))
    # A gallery viewport can request many thumbnails at once.
    ThreadingHTTPServer.request_queue_size=64
    with ThreadingHTTPServer(('127.0.0.1',port),Handler) as s:
        s.host='127.0.0.1:'+str(s.server_port)
        url='http://'+s.host
        threading.Thread(target=worker,daemon=True).start()
        if desktop:
            threading.Thread(target=watch_parent,args=(s,),daemon=True).start()
        print(url,flush=True)
        if not desktop and not os.getenv('NO_BROWSER'):webbrowser.open(url)
        try:s.serve_forever()
        except KeyboardInterrupt:pass
        finally:
            with lock:
                for p in active.values():stop(p)
