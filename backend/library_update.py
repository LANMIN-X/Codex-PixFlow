"""A foreground library download can be paused between chunks by its own dialog."""
import re
import threading

from . import catalog, depth_model, generation


class Transfer:
    def __init__(self):
        self.running = threading.Event()
        self.running.set()
        self.cancelled = False

    def control(self, action):
        if action == 'pause':
            self.running.clear()
        elif action in ('resume', 'cancel'):
            self.cancelled = action == 'cancel'
            self.running.set()
        else:
            raise ValueError('更新操作无效')

    def checkpoint(self):
        if not self.running.wait(timeout=300):
            raise ValueError('暂停超过五分钟，请重新下载')
        if self.cancelled:
            raise ValueError('已取消')


lock = threading.Lock()
active = {}


def control(request):
    with lock:
        transfer = active.get(request['id'])
        if not transfer:
            raise ValueError('当前下载已结束')
        transfer.control(request['action'])
    return {}


def update(request, send):
    name, key = request['name'], request['id']
    if name not in (*catalog.LIBRARIES, 'depth') or not re.fullmatch('[a-f0-9-]{36}', key):
        raise ValueError('更新请求无效')
    transfer = Transfer()
    with lock:
        if active:
            raise ValueError('已有内置库正在更新')
        active[key] = transfer

    def progress(done, total, **details):
        transfer.checkpoint()
        send(dict(done=done, total=total, **details))

    try:
        send(dict(started=True))
        if name == 'depth':
            if generation.Image is None:
                raise generation.ImageEnvironmentRequired('画质重建需要图像组件，请先下载依赖')
            if not generation.depth_available():
                raise ValueError('桌面版深度组件缺失，请检查安装包是否完整')
            depth_model.prepare(generation.DEPTH_TOOL, progress)
        else:
            catalog.refresh(name, progress)
    finally:
        with lock:
            del active[key]
    send(dict(complete=True))
