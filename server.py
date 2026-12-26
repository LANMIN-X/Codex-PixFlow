"""Local WebView and browser service for ImageFlow."""
from backend import runtime_env
from backend import studio, pricing, catalog, generation, depth_model, library_update, node_library, pixflow_mcp, image_api
import json,os,plistlib,re,subprocess,sys,threading,time,webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryFile
from urllib.parse import urlparse
from backend.generation import depth_preview,DATA,account_info,model_list,active,enqueue,jobs,lock,status,stop,worker,storage,storage_usage,set_folder,open_storage_folder,image_path,DATED_IMAGE

ROOT=Path(__file__).resolve().parent
APP_VERSION=APP_BUILD=None
if ROOT.name=='Resources' and ROOT.parent.name=='Contents':
    with (ROOT.parent/'Info.plist').open('rb') as info:
        bundle_info=plistlib.load(info)
        APP_VERSION=bundle_info['CFBundleShortVersionString'];APP_BUILD=bundle_info.get('CFBundleVersion')
if os.name=='nt' and ROOT.name=='Resources':
    release=(ROOT/'windows-release').is_file()
    APP_VERSION=(ROOT/'VERSION').read_text().strip()+('' if release else ' Windows 预览版')
    APP_BUILD=(ROOT/'BUILD').read_text().strip()+'-win.'+((ROOT/'windows-release').read_text().strip() if release else '2')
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
        self.reply_headers(code,typ,len(data),cache)
        self.wfile.write(data)
    def reply_headers(self,code,typ,size,cache='no-store'):
        self.send_response(code)
        self.send_header('Content-Type',typ)
        self.send_header('Content-Length',str(size))
        self.send_header('Cache-Control',cache)
        self.send_header('X-Frame-Options','DENY')
        self.send_header('X-Content-Type-Options','nosniff')
        self.end_headers()
    def allowed(self):
        return self.headers.get('Host')==self.server.host
    def do_GET(self):
        if not self.allowed(): return self.send_error(403)
        path=urlparse(self.path).path[1:] or 'index.html'
        if path in catalog.LIBRARIES or path.startswith(('styles/','local-previews/','style-covers/')):
            try:
                if path in catalog.LIBRARIES:return self.reply(catalog.cached(path))
                match=re.fullmatch(r'(styles|local-previews|style-covers)/([0-9a-f]{64})\.webp',path)
                if not match:return self.send_error(404)
                if match[1]=='style-covers':image=catalog.style_gallery.image(catalog.CACHE,match[2])
                elif match[1]=='local-previews':image=catalog.local_preview(match[2])
                else:image=catalog.image(match[2])
                if image is None:return self.send_error(404)
            except (OSError,ValueError) as exc:
                return self.reply(dict(error=str(exc)),code=503)
            try:
                return self.reply(image,'image/webp',cache='private, max-age=31536000, immutable')
            except (BrokenPipeError,ConnectionResetError):
                # Closing the gallery can cancel a thumbnail after the response starts.
                self.close_connection=True
                self.log_message('Thumbnail request cancelled by client')
                return
        if path=='bundled-nodes.js':return self.reply(node_library.builtin_script(),'text/javascript')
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
                if job.get('provider')=='api':raise ValueError('API 任务以对应服务的账单为准')
                return self.reply(pricing.quote(job.get('usageSteps',[])))
            except ValueError as ex:return self.reply(dict(error=str(ex)),code=503)
            except OSError:return self.reply(dict(error='无法获取 OpenAI 实时价格'),code=503)
        if path=='agent/status':
            try:return self.reply(dict(installed=pixflow_mcp.installed()))
            except (OSError,RuntimeError) as exc:return self.reply(dict(error=str(exc)),code=500)
        if path=='python/status':return self.reply(runtime_env.manager.status())
        if path=='image-api/status':
            return self.reply(dict(appVersion=APP_VERSION,appBuild=APP_BUILD,strictResolutionEngine=generation.resolution_v7.ENGINE,localGif=generation.Image is not None,
                                   depthRebuild=generation.depth_available(),uiPlanning=generation.Image is not None))
        if path=='image-api/settings':
            try:return self.reply(generation.IMAGE_API.public())
            except ValueError as ex:return self.reply(dict(error=str(ex)),code=400)
        if path=='status':return self.reply(dict(status(),appVersion=APP_VERSION,appBuild=APP_BUILD,strictResolutionEngine=generation.resolution_v7.ENGINE))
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
        if path.startswith('resolution-preview/'):
            match=re.fullmatch(r'resolution-preview/([a-f0-9]{32})/(0|[1-9][0-9]?)\.jpg',path)
            if not match or int(match[2])>=max(generation.resolution.TILE_COUNTS):return self.send_error(404)
            with lock:
                draft=generation.resolution_previews.get(match[1])
                image=draft['images'].get(int(match[2])) if draft else None
            if image is None:return self.send_error(404)
            try:
                return self.reply(image,'image/jpeg')
            except (BrokenPipeError,ConnectionResetError):
                self.close_connection=True
                return
        if path=='jobs':
            with lock:data=[generation.job_snapshot(j) for j in reversed(jobs.values())]
            return self.reply(data)
        if path.startswith('jobs/'):
            # Include the watched result after it leaves the queue, even if the POST response was lost.
            watch=path.split('/',1)[1]
            if not re.fullmatch(r'active|[a-f0-9]{32}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}',watch):
                return self.reply(dict(error='任务编号无效'),code=400)
            with lock:
                items=[generation.job_snapshot(j) for j in reversed(jobs.values()) if j['state'] in ('waiting','running')
                       or j['id']==watch or j.get('requestId')==watch]
                total=len(jobs)
            return self.reply(dict(items=items,total=total))
        self.serve_file(path)
    def do_HEAD(self):
        if not self.allowed():return self.send_error(403)
        self.serve_file(urlparse(self.path).path[1:] or 'index.html')
    def serve_file(self,path):
        if path in ('index.html','platform.js','app.js','actions.js','settings.js','style.css','catalog.js','templates.js','libraries.js','python-env.js','node-library.js','studio.js','studio.css','psd.js','sample.png',
                    'vendor/basecoat.min.css','vendor/basecoat.min.js','vendor/basecoat-select.min.js','vendor/psd-writer.js'):
            f=ROOT/'frontend'/path
        elif re.fullmatch(r'example-inputs/[a-z-]+\.(jpg|png|gif)',path):
            f=ROOT/'frontend'/path
        elif path in ('native/brand/mark.svg','native/brand/wordmark.svg'):
            f=ROOT/path
        elif DATED_IMAGE.fullmatch(path) or re.fullmatch('[0-9a-f]{32}\\.(png|jpg|webp|gif)',path):
            with lock:
                job=next((j for j in jobs.values() if j.get('image')==path),None)
                if not job:return self.send_error(404)
                f=image_path(job)
                if f.is_symlink():return self.send_error(404)
        else:return self.send_error(404)
        if not f.is_file():return self.send_error(404)
        typ={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.gif':'image/gif'}[f.suffix]
        try:
            with f.open('rb') as stream:
                if self.command=='HEAD':return self.reply_headers(200,typ,os.fstat(stream.fileno()).st_size)
                data=stream.read()
        except FileNotFoundError:return self.send_error(404)
        except OSError:return self.send_error(500)
        self.reply(data,typ)
    def update_library(self, request):
        # HTTP/1.0 closes the stream. Only a final complete record means success.
        self.send_response(200)
        self.send_header('Content-Type','application/x-ndjson')
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.end_headers()
        def send(data):
            self.wfile.write((json.dumps(data)+'\n').encode())
            self.wfile.flush()
        try:
            library_update.update(request,send)
        except generation.ImageEnvironmentRequired as exc:
            send(runtime_env.manager.dependency_error(exc))
        except Exception as exc:
            send(dict(error=str(exc)))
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
                    limit=int(self.headers.get('X-Image-Limit','2000'))
                    return self.reply(studio.reference_webp(source,limit),'image/webp')
            if not 0<size<=64000000:raise ValueError('请求过大，请减少参考图')
            r=json.loads(self.rfile.read(size))
            if self.path=='/python/require':
                generation.require_image_environment(r, refresh=True)
                return self.reply({})
            if self.path=='/python/discover':return self.reply(runtime_env.discover())
            if self.path=='/python/start':return self.reply(runtime_env.manager.start(r))
            if self.path=='/python/cancel':return self.reply(runtime_env.manager.cancel())
            if self.path=='/nodes/check':return self.reply(node_library.remote())
            if self.path in ('/workflows/check','/catalog/check'):return self.reply(catalog.check_update(self.path.split('/')[1]))
            if self.path=='/libraries/update':return self.update_library(r)
            if self.path=='/libraries/control':return self.reply(library_update.control(r))
            if self.path=='/libraries/size':
                if r['name']=='depth':
                    return self.reply(dict(bytes=depth_model.TOTAL,cached=depth_model.cached(),available=generation.depth_available()))
                return self.reply(dict(bytes=catalog.remote_size(r['name'])))
            if self.path=='/psd-error':
                studio.log_psd_error(r['detail'])
                return self.reply({})
            if self.path=='/describe':return self.reply(start_description(r))
            if self.path=='/assist':return self.reply(studio.assist(r))
            if self.path=='/archive':return self.reply(studio.archive(r),'application/zip')
            if self.path[1:] in catalog.LIBRARIES:return self.reply(catalog.refresh(self.path[1:]))
            if self.path=='/storage':return self.reply(set_folder(r['folder']))
            if self.path=='/storage/open':
                if r!={}:raise ValueError('只能打开当前保存目录')
                return self.reply(open_storage_folder())
            if self.path=='/depth-preview':return self.reply(depth_preview(r))
            if self.path=='/image-api/settings':return self.reply(generation.IMAGE_API.save(r))
            if self.path=='/image-api/check':
                if set(r)=={'baseUrl','key','model'}:
                    # Check a newly entered key without changing the saved profile.
                    if not isinstance(r['key'],str) or not re.fullmatch(r'[!-~]{1,512}',r['key']):
                        raise ValueError('请填写有效的 API Key')
                    base=image_api.normalize(r['baseUrl']) or image_api.OFFICIAL
                    return self.reply(image_api.check(dict(base=base,key=r['key'],model=r['model'])))
                if set(r)!={'revision'} or not isinstance(r['revision'],str):raise ValueError('请先保存 API 配置')
                profile=generation.IMAGE_API.resolve(r['revision'])
                try:
                    result=image_api.check(profile)
                except ValueError as ex:
                    generation.IMAGE_API.record(profile,'connection',ok=False,error=str(ex))
                    raise
                generation.IMAGE_API.record(profile,'connection',**result)
                return self.reply(result)
            if self.path=='/run':return self.reply(enqueue(r))
            if self.path=='/resolution/preflight':
                if set(r)!={'size','tiles'}:raise ValueError('预检只接收原图尺寸和块数')
                plan=generation.resolution_v7.preflight(r['size'],r['tiles'])
                if plan['runtimeMissing']:raise generation.ImageEnvironmentRequired(plan['reason'])
                return self.reply(plan)
            if self.path=='/resolution/export-partial':return self.reply(generation.export_resolution_partial(r))
            if self.path=='/resolution/resume':return self.reply(generation.enqueue_resolution_resume(r))
            if self.path=='/history/folder':
                with lock:job=jobs[r['id']]
                if not job.get('image'):raise ValueError('任务没有原图')
                return self.reply(open_storage_folder(job))
            with lock:
                j=jobs[r['id']]
                if self.path=='/cancel' and j['state'] in ('waiting','running') and not j.get('saving'):
                    j.update(state='cancel',msg='已取消')
                    generation.resolution_previews.pop(j['id'],None)
                    if j['id'] in active:stop(active[j['id']])
                    generation.save_history(j)
                elif self.path=='/history/save' and j.get('historyError'):
                    if not generation.save_history(j):raise ValueError(j['historyError'])
                elif self.path=='/delete' and j['state'] not in ('waiting','running'):
                    if j.get('image'):image_path(j).unlink(missing_ok=True)
                    if j.get('resolution'):generation.resolution_checkpoints.remove(j['id'])
                    (DATA/(j['id']+'.json')).unlink(missing_ok=True)
                    del jobs[j['id']]
                else:raise ValueError('任务状态已变化')
            self.reply({})
        except generation.ImageEnvironmentRequired as e:
            self.reply(runtime_env.manager.dependency_error(e),code=400)
        except generation.ResolutionResumeConflict as e:
            self.reply(dict(error=str(e),code='resolution-resume-stale'),code=409)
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
