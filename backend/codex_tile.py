"""Small, non-persistent parser for Codex JSONL when an actual tile is required."""
import json
import re


class TileCallError(ValueError):
    def __init__(self, code, message):
        super().__init__(message)
        self.code = code


ERRORS = (
    ('moderation', r'moderation|安全审核|安全系统|content[ _.\-]policy|safety[ _.\-]system|safety[ _.\-](?:violation|filter)|content[ _.\-]filter|policy[ _.\-]violation',
     '未通过图像审核'),
    ('refusal', r'\b(?:refusal|refused|declined|content[ _.\-]refused)\b|拒绝(?:请求|生成)|(?:未|不能|无法)协助.{0,12}生成|(?:can(?:not|[’\x27]t)|will not|unable to)\s+(?:help (?:with|to) |assist (?:with|in) )?(?:generate|create|provide|edit)\s+(?:(?:this|that|the|your|an)\s+)?(?:image|picture)',
     'Codex 明确拒绝了这次生成'),
    ('quota', r'insufficient[ _.\-]quota|quota[ _.\-]exceeded|额度不足|额度用尽|usage[ _.\-]?limit|billing[ _.\-]limit|达到.{0,6}(?:用量|额度)限制',
     'Codex 额度不足或已达用量限制'),
    ('rate-limit', r'\b429\b|rate[ _.\-]?limit|too many requests|限速|请求过于频繁',
     'Codex 请求限速'),
    ('timeout', r'生成超过|timed[ _.\-]out|time[ _.\-]?out|等待超时|\b504\b',
     'Codex 出图超时'),
    ('network', r'stream[ _.\-]disconnected|connection[ _.\-](?:reset|failed|closed|refused)|network[ _.\-]error|error sending request|连接中断|网络异常',
     'Codex 连接中断'),
    ('auth', r'\b401\b|unauthoriz(?:ed|ation)|authentication[ _.\-]error|not logged in|codex login|未登录',
     '请检查 Codex 登录状态'),
    ('invalid-image', r'图片不完整|图片格式|裁片无法读取|unsupported[ _.\-]image|invalid[ _.\-]image[ _.\-](?:format|data)',
     'Codex 返回的裁片无法读取'),
    ('no-image', r'returned no (?:usable )?image data|no[ _.\-]image[ _.\-]output|\bempty[ _.\-]image[ _.\-](?:output|data)\b',
     'Codex 生图没有返回图片'),
)

DEFAULTS = {
    'no-image': 'Codex 已结束，但未返回可用裁片',
    'missing-file': 'Codex 报告已出图，但本机未收到可读取的裁片文件',
    'tool-result-unavailable': 'Codex 有生图工具记录，但未返回可读取的裁片；原因未报告',
    'tool-failed': 'Codex 生图工具报告失败，未返回裁片',
    'request-failed': 'Codex 请求异常结束，未返回裁片',
}


def detail(value, depth=0):
    # Only inspect diagnostic-shaped fields. Never retain raw stdout, stderr,
    # prompts, model conversation text, request ids, arbitrary files or secrets.
    if depth > 8:
        return ''
    if isinstance(value, dict):
        return ' '.join(detail(value.get(k), depth + 1) for k in
                        ('type', 'code', 'status', 'status_code', 'statusCode',
                         'message', 'error', 'failure', 'refusal') if k in value)
    if isinstance(value, str):
        value = value.strip()[:1500]
        if value.startswith('{'):
            try:
                parsed = json.loads(value)
            except ValueError:
                pass
            else:
                if isinstance(parsed, dict):
                    return detail(parsed, depth + 1)
        return value
    return str(value) if type(value) is int else ''


def classify(value, *, final=False):
    entries = ERRORS[:2] if final else ERRORS
    text = detail(value)
    if final and re.search(r'\b(?:temporar(?:ily|y)|tool (?:is |was )?unavailable|not enabled|not available|technical (?:error|issue)|authentication|timed out|no image data)\b|暂时|工具(?:不可用|未启用)|无法找到文件', text, re.I):
        # "Unable to generate an image because the tool is unavailable" is an
        # operational error, not a content refusal.
        entries = entries[:1]
    for code, pattern, message in entries:
        if re.search(pattern, text, re.I):
            return TileCallError(code, message)
    return None


def failure(value='', default='no-image'):
    return classify(value) or TileCallError(default, DEFAULTS[default])


IMAGE_ITEMS = frozenset(('image_generation', 'imageGeneration', 'image_generation_call'))
IMAGE_TOOLS = frozenset(('image_generation', 'image_gen', 'image_gen.text2im', 'image_gen/text2im',
                         'imagegen', 'imagegen.generate', 'image_generation.image_generation'))
TERMINAL = frozenset(('item.completed', 'item/completed'))
PROGRESS = TERMINAL | frozenset(('item.started', 'item.updated', 'item/started', 'item/updated'))
DENIED = frozenset(('moderation', 'refusal'))
STATUSES = frozenset(('failed', 'error', 'incomplete', 'cancelled', 'canceled', 'rejected', 'declined', 'refused'))
MAX_INLINE = 45 * 1024 * 1024


def is_image_tool(item):
    kind,tool = item.get('type'),item.get('tool')
    return isinstance(kind, str) and (kind in IMAGE_ITEMS or
        kind == 'tool_call' and isinstance(tool, str) and tool in IMAGE_TOOLS)


class TileResponse:
    def __init__(self, stdout, stderr, exit_code):
        self.completed = False
        self.tool = 'not-observed'
        self.usage_event = None
        self.error = None
        self.paths = []
        self.inline = None
        self.message = ''
        if isinstance(stderr, bytes):
            stderr = stderr[:8192].decode(errors='replace')
        diagnostic = classify(stderr)
        # Codex writes benign debug/warning text to stderr even on success.
        if diagnostic and (exit_code or diagnostic.code in DENIED):
            self.error = diagnostic
        for line in stdout.splitlines():
            try:
                event = json.loads(line)
            except (ValueError, UnicodeError):
                continue
            if not isinstance(event, dict):
                continue
            method = event.get('type') or event.get('method')
            fields = event.get('params') if 'method' in event else event
            if not isinstance(method, str) or not isinstance(fields, dict):
                continue
            item = fields.get('item')
            item = item if isinstance(item, dict) else {}
            if method == 'turn.completed':
                self.completed = True
                self.usage_event = fields
            if method in ('turn.failed', 'error'):
                self._remember(failure(fields, 'request-failed'))
            elif method in TERMINAL and item.get('type') == 'error':
                if known := classify(item):
                    self._remember(known)
            if method in PROGRESS and is_image_tool(item):
                self._observe_image(item, method)
            if method in TERMINAL and item.get('type') in ('agent_message', 'agentMessage'):
                message = item.get('text')
                if isinstance(message, str) and item.get('phase') != 'commentary':
                    self.message = message[:4096]
                    self._remember(classify(message, final=True))
                    if message.lstrip().startswith('{'):
                        self._remember(classify(message))
                if item.get('refusal'):
                    self._remember(TileCallError('refusal', 'Codex 明确拒绝了这次生成'))
        if exit_code and not self.error:
            self.error = failure('', 'request-failed')

    def _remember(self, diagnostic):
        if diagnostic and (self.error is None or self.error.code in ('request-failed', 'tool-failed', 'no-image')
                           or diagnostic.code in DENIED):
            self.error = diagnostic

    def _observe_image(self, item, method):
        if self.tool == 'not-observed':
            self.tool = 'attempted'
        if method not in TERMINAL:
            return
        if item.get('type') == 'tool_call':
            return  # Current codex exec deliberately hides the result/status.
        status = item.get('status')
        if (isinstance(status, str) and status in STATUSES) or any(item.get(k) for k in ('failure','error','refusal')):
            self.tool = 'failed'
            if item.get('refusal') or status in ('refused', 'declined', 'rejected'):
                self._remember(classify(item) or TileCallError('refusal', 'Codex 明确拒绝了这次生成'))
            else:
                self._remember(classify({k:item[k] for k in ('status', 'code', 'error', 'failure') if k in item})
                               or failure('','tool-failed'))
            return
        path = item.get('saved_path') or item.get('savedPath')
        encoded = item.get('result')
        if isinstance(item.get('image'), dict):
            encoded = item['image'].get('result') or encoded
        if status not in (None, 'completed', 'succeeded', 'success'):
            return
        self.tool = 'completed'
        if isinstance(path, str) and len(path) <= 4096:
            self.paths.append(path)
        if isinstance(encoded, str) and 0 < len(encoded) <= MAX_INLINE:
            self.inline = encoded

    def missing(self):
        if self.error:
            return self.error
        return failure('', {'completed':'missing-file', 'attempted':'tool-result-unavailable',
                           'failed':'tool-failed'}.get(self.tool,
                            'no-image' if self.completed else 'request-failed'))

    def receipt(self):
        return dict(turnCompleted=self.completed, imageTool=self.tool)
