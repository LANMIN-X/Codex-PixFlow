"""Local configuration and transport for the OpenAI-compatible Images API."""
import base64
import http.client
import ipaddress
import json
import os
import re
import socket
import ssl
import sys
import tempfile
import time
import threading
import uuid
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

OFFICIAL = 'https://api.openai.com/v1'
MODEL = 'gpt-image-2.6-flare'
QUALITIES = ('auto', 'low', 'medium', 'high', 'xhigh', 'max')
EFFORTS = ('', 'none', 'minimal', 'low', 'medium', 'high', 'xhigh')
MODEL_ID = re.compile(r'[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}')
LIMIT = 64 * 1024 * 1024
_lock = threading.RLock()


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def normalize(value):
    if not isinstance(value, str) or len(value) > 500:
        raise ValueError('Base URL 格式不正确')
    value = value.strip().rstrip('/')
    if not value or value in ('https://api.openai.com', OFFICIAL):
        return ''
    p = urlsplit(value)
    loopback = p.hostname in ('localhost', '127.0.0.1', '::1')
    if (not p.hostname or p.username or p.password or p.query or p.fragment or
        '\\' in value or '%' in p.netloc or any(c.isspace() for c in value) or
        (p.scheme != 'https' and not (loopback and p.scheme == 'http'))):
        raise ValueError('中转地址须为 HTTPS（本机可用 HTTP），不能含账号或查询参数')
    try:
        port = p.port
    except ValueError:
        raise ValueError('中转端口不正确') from None
    if port == 0:
        raise ValueError('中转端口不正确')
    host = p.hostname.lower()
    netloc = f'[{host}]' if ':' in host else host
    if port and port != (443 if p.scheme == 'https' else 80):
        netloc += ':' + str(port)
    path = p.path or '/v1'
    return '' if (p.scheme, netloc, path) == ('https', 'api.openai.com', '/v1') else f'{p.scheme}://{netloc}{path}'


class Settings:
    def __init__(self, folder):
        self.path = Path(folder) / 'images-api.json'

    def _read(self):
        try:
            if os.name == 'nt':
                from .windows_files import private_bytes
                return json.loads(private_bytes(self.path.read_bytes(), decrypt=True))
            with self.path.open('r', encoding='utf-8') as f:
                return json.load(f)
        except FileNotFoundError:
            return {'active': '', 'profiles': {}}
        except (OSError, ValueError):
            raise ValueError('无法读取本机 API 配置') from None

    def _public(self, data):
        return dict(baseUrl=data['active'], profiles={
            url: dict(model=p['model'], quality=p['quality'], textModel=p.get('textModel',''), effort=p.get('effort',''),
                      configured=bool(p.get('key')), revision=p['revision'], health=p.get('health', {}))
            for url, p in data['profiles'].items()
        })

    def public(self):
        with _lock:
            return self._public(self._read())

    def save(self, form):
        if not isinstance(form, dict) or not set(form) <= {'baseUrl', 'model', 'quality', 'key', 'clearKey', 'textModel', 'effort'}:
            raise ValueError('API 配置格式无效')
        url = normalize(form.get('baseUrl', ''))
        raw_model = form.get('model', '')
        model, quality = raw_model.strip() if isinstance(raw_model, str) else '', form.get('quality', 'auto')
        if (model and not MODEL_ID.fullmatch(model)) or quality not in QUALITIES:
            raise ValueError('请填写有效的生图模型和画质')
        key = form.get('key', '')
        clear = form.get('clearKey', False)
        if not isinstance(key, str) or type(clear) is not bool or len(key) > 512 or (key and not re.fullmatch(r'[!-~]+', key)):
            raise ValueError('API Key 格式无效')
        with _lock:
            data = self._read()
            profiles = data['profiles']
            if url not in profiles and len(profiles) >= 16:
                raise ValueError('最多保存 16 个 API 地址')
            old = profiles.get(url, {})
            text_model = form.get('textModel', old.get('textModel',''))
            effort = form.get('effort', old.get('effort',''))
            if not isinstance(text_model,str) or (text_model and not MODEL_ID.fullmatch(text_model)) or effort not in EFFORTS:
                raise ValueError('调度模型或推理强度无效')
            profile = dict(model=model, quality=quality, key='' if clear else key or old.get('key',''),
                           textModel=text_model, effort=effort)
            same = all(old.get(k,'') == v for k, v in profile.items())
            profile['revision'] = old['revision'] if same else uuid.uuid4().hex
            if profile['key'] and profile['key']==old.get('key'):
                health = {}
                if (connection := old.get('health',{}).get('connection')) is not None:
                    health['connection'] = dict(connection, listed=model in connection.get('models', []))
                if all(profile[k]==old.get(k) for k in ('model','quality')):
                    if old.get('health',{}).get('generation'):
                        health['generation'] = old['health']['generation']
                if health:profile['health'] = health
            profiles[url] = profile
            data['active'] = url
            self._write(data)
            return self._public(data)

    def _write(self, data):
        payload = json.dumps(data).encode()
        if os.name == 'nt':
            from .windows_files import private_bytes
            payload = private_bytes(payload)
        fd, name = tempfile.mkstemp(dir=self.path.parent)
        try:
            with os.fdopen(fd, 'wb') as f:
                f.write(payload)
                f.flush()
                os.fsync(f.fileno())
            os.replace(name, self.path)
        finally:
            Path(name).unlink(missing_ok=True)

    def record(self, profile, kind, **values):
        url = '' if profile['official'] else profile['base']
        with _lock:
            data = self._read()
            current = data['profiles'].get(url)
            if not current or current['revision'] != profile['revision']:
                return
            current.setdefault('health', {})[kind] = dict(time=int(time.time()*1000), **values)
            self._write(data)

    def resolve(self, revision=None):
        with _lock:
            data = self._read()
            url = data['active']
            profile = data['profiles'].get(url)
        if not profile or not profile.get('key'):
            raise ValueError('请在「模型 → API 接入」保存 API Key')
        if revision is not None and revision != profile['revision']:
            raise ValueError('API 配置已切换，请重新运行，未发送生图请求')
        return dict(**{k: profile[k] for k in ('model', 'quality', 'key', 'revision')},
                    base=url or OFFICIAL, official=not url, textModel=profile.get('textModel',''), effort=profile.get('effort',''))


def error_text(code):
    return {
        400: '请求参数或图片不被服务接受，请检查模型、尺寸及编辑接口。',
        401: 'API Key 无效，请检查密钥及 Base URL。',
        402: '服务余额不足或需要开通 API 付费。',
        403: '账号没有权限使用该接口或模型。',
        404: '找不到接口或模型，请检查 Base URL 和模型名称。',
        413: '图片或请求太大，请缩小后重试。',
        429: '请求达到限速或额度上限，请检查服务端余额和限额。',
    }.get(code, '服务暂时不可用。' if code >= 500 else '服务拒绝了请求。')


def request(profile, path, body=None, typ='application/json'):
    # Never forward a credential to a redirect or print upstream response bodies.
    headers = {'Authorization': 'Bearer ' + profile['key'], 'Accept': 'application/json'}
    if body is not None:
        headers['Content-Type'] = typ
    req = Request(profile['base'] + path, data=body, headers=headers)
    try:
        with build_opener(NoRedirect()).open(req, timeout=170 if body is not None else 12) as response:
            raw = response.read(LIMIT + 1)
    except HTTPError as exc:
        msg = '服务要求重定向，请直接填写最终 Base URL。' if 300 <= exc.code < 400 else error_text(exc.code)
        raise ValueError(f'API 返回 {exc.code}：{msg}') from None
    except (URLError, OSError, TimeoutError, http.client.HTTPException, ValueError):
        raise ValueError('无法连接 API 服务或响应超时，请检查地址和网络。') from None
    if len(raw) > LIMIT:
        raise ValueError('API 响应超过本机大小限制')
    try:
        parsed = json.loads(raw)
    except (ValueError, UnicodeError):
        raise ValueError('API 没有返回兼容的 JSON') from None
    if not isinstance(parsed, dict) or parsed.get('error'):
        raise ValueError('API 返回错误，请检查服务配置和所选模型')
    return parsed


def check(profile):
    result = request(profile, '/models')
    if not isinstance(result.get('data'), list):
        raise ValueError('服务的 /models 响应不兼容')
    models = sorted({m['id'] for m in result['data'] if isinstance(m,dict) and isinstance(m.get('id'),str)
                     and MODEL_ID.fullmatch(m['id'])})[:500]
    return dict(ok=True, listed=profile['model'] in models, models=models)


def text_result(profile, instruction, refs=(), schema=None, stage='workflow'):
    model, effort = profile['textModel'], profile['effort']
    if not model:
        raise ValueError('请在「模型 → API 接入」选择支持文本处理的调度模型')
    name = re.sub('[^A-Za-z0-9_-]', '_', stage) or 'workflow'
    if profile['official']:
        content = [{'type':'input_text', 'text':instruction}]
        content.extend({'type':'input_image', 'image_url':src, 'detail':'auto'} for src in refs)
        fields = dict(model=model, input=[dict(role='user',content=content)], store=False)
        if effort:fields['reasoning']={'effort':effort}
        if schema:fields['text']={'format':dict(type='json_schema',name=name,schema=schema,strict=True)}
        result = request(profile, '/responses', json.dumps(fields).encode())
        answer = ''.join(part['text'] for item in result.get('output',[]) if item.get('type')=='message'
                         for part in item.get('content',[]) if part.get('type')=='output_text' and isinstance(part.get('text'),str))
        if not answer and isinstance(result.get('output_text'),str):answer=result['output_text']
        usage = result.get('usage') or {}
        extra = usage.get('input_tokens_details') or {}
        counts = dict(input_tokens=usage.get('input_tokens'),output_tokens=usage.get('output_tokens'),
                      cached_input_tokens=extra.get('cached_tokens'))
    else:
        content = [{'type':'text','text':instruction}]
        content.extend({'type':'image_url','image_url':{'url':src}} for src in refs)
        fields = dict(model=model,messages=[dict(role='user',content=content if refs else instruction)])
        if effort:fields['reasoning_effort']=effort
        if schema:
            fields['response_format']={'type':'json_schema','json_schema':dict(name=name,schema=schema,strict=True)}
        result = request(profile, '/chat/completions', json.dumps(fields).encode())
        message = next(iter(result.get('choices') or [{}])).get('message') or {}
        answer = message.get('content') or ''
        if isinstance(answer,list):answer=''.join(p.get('text','') for p in answer if isinstance(p,dict))
        usage=result.get('usage') or {}
        extra=usage.get('prompt_tokens_details') or {}
        counts=dict(input_tokens=usage.get('prompt_tokens'),output_tokens=usage.get('completion_tokens'),
                    cached_input_tokens=extra.get('cached_tokens'))
    if not isinstance(answer,str) or not answer.strip():
        raise ValueError('API 未返回文本，请检查调度模型是否支持此任务')
    return answer.strip(),{k:v for k,v in counts.items() if type(v) is int and v>=0}


def download(url):
    # Output URLs are controlled by the provider. Fetch only public HTTPS, without credentials.
    p = urlsplit(url)
    if p.scheme != 'https' or not p.hostname or p.username or p.password or p.port not in (None, 443):
        raise ValueError('服务返回了不支持的图片链接，请改用 Base64 返回')
    try:
        addresses = socket.getaddrinfo(p.hostname, 443, type=socket.SOCK_STREAM)
        if not addresses or any(not ipaddress.ip_address(a[4][0]).is_global for a in addresses):
            raise ValueError('不读取非公网图片链接')
        host = p.hostname
        conn = http.client.HTTPSConnection(host, timeout=20, context=ssl.create_default_context())
        # Pin the destination checked above; TLS still verifies the original hostname.
        conn._create_connection = lambda *args, **kwargs: socket.create_connection((addresses[0][4][0], 443), 20)
        try:
            conn.request('GET', (p.path or '/') + ('?' + p.query if p.query else ''))
            response = conn.getresponse()
            if response.status != 200:
                raise ValueError('图片链接不可直接下载，请改用 Base64 返回')
            data = response.read(LIMIT + 1)
        finally:
            conn.close()
    except (OSError, http.client.HTTPException):
        raise ValueError('服务返回的图片链接无法下载，请改用 Base64 返回') from None
    if len(data) > LIMIT:
        raise ValueError('API 图片超过本机大小限制')
    return data


def multipart(fields, images):
    boundary = uuid.uuid4().hex
    chunks = []
    for key, value in fields.items():
        chunks.append(f'--{boundary}\r\nContent-Disposition: form-data; name="{key}"\r\n\r\n{value}\r\n'.encode())
    for i, (mime, data) in enumerate(images):
        ext = {'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp'}[mime]
        field = 'image[]' if len(images) > 1 else 'image'
        chunks.extend((f'--{boundary}\r\nContent-Disposition: form-data; name="{field}"; filename="ref-{i}.{ext}"\r\nContent-Type: {mime}\r\n\r\n'.encode(), data, b'\r\n'))
    chunks.append(f'--{boundary}--\r\n'.encode())
    return b''.join(chunks), 'multipart/form-data; boundary=' + boundary


def generate(profile, fields, refs):
    if refs:
        images = []
        for src in refs:
            match = re.fullmatch(r'data:(image/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)', src)
            if not match:
                raise ValueError('API 编辑仅支持 PNG、JPEG 和 WebP 参考图')
            images.append((match[1], base64.b64decode(match[2], validate=True)))
        body, typ = multipart(fields, images)
        result = request(profile, '/images/edits', body, typ)
    else:
        result = request(profile, '/images/generations', json.dumps(fields).encode())
    items = result.get('data')
    if not isinstance(items, list) or not items or not isinstance(items[0], dict):
        raise ValueError('API 响应没有可用的图片')
    item = items[0]
    if isinstance(item.get('b64_json'), str):
        try:
            data = base64.b64decode(item['b64_json'], validate=True)
        except ValueError:
            raise ValueError('API 返回的图片编码无效') from None
    elif isinstance(item.get('url'), str):
        data = download(item['url'])
    else:
        raise ValueError('API 没有返回 Base64 或图片链接')
    return dict(image=base64.b64encode(data).decode(), usage=result.get('usage'))


def main():
    try:
        payload = json.load(sys.stdin)
        if payload.get('op')=='text':
            answer,usage=text_result(payload['profile'],payload['instruction'],payload['refs'],payload.get('schema'),payload.get('stage','workflow'))
            result=dict(answer=answer,usage=usage)
        else:
            result = generate(payload['profile'], payload['fields'], payload['refs'])
    except ValueError as ex:
        result = dict(error=str(ex))
    except Exception:
        result = dict(error='API 生图返回异常，请检查服务兼容性')
    print(json.dumps(result, ensure_ascii=False))


if __name__ == '__main__':
    main()
