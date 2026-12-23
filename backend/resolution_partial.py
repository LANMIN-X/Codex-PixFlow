"""Local-only export of accepted tiles from a stopped reconstruction.

No provider calls, original source image, rejected returns, prompts, or inferred
replacement pixels. Export is a new file; neither the job nor its archive is edited.
"""
import json
import os
import secrets
import zipfile
from pathlib import Path

from . import resolution, resolution_archive as archive


def export(folder, store, manifest):
    have, total = len(manifest['accepted']), manifest['tiles']
    if not 0 < have < total:
        raise ValueError('没有可导出的部分分块')
    folder = Path(folder)
    if not folder.is_absolute() or folder.resolve(strict=True) != folder:
        raise ValueError('原保存目录不可用')
    size = manifest['source']['size']
    grid, boxes = resolution.split_boxes(size, total)
    if tuple(grid) != tuple(manifest['grid']):
        raise ValueError('归档网格不一致，未导出')
    fd = os.open(folder, os.O_RDONLY | archive.DIRECTORY | archive.NOFOLLOW)
    tmp = '.pixflow-partial-' + secrets.token_hex(16)
    try:
        out = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_EXCL | archive.NOFOLLOW, 0o600, dir_fd=fd)
        try:
            rows = []
            with os.fdopen(out, 'wb') as stream:
                with zipfile.ZipFile(stream, 'w', compression=zipfile.ZIP_STORED) as z:
                    for i, entry in enumerate(manifest['accepted']):
                        # Reads and checks the signed byte count and digest before writing each entry.
                        raw = store.tile(manifest, i)
                        r,c = divmod(i,grid[0])
                        name = f'{i+1:02}-r{r+1:02}-c{c+1:02}.' + archive._extension(raw)
                        x,y,w,h = resolution.edit_frame_geometry(size,boxes[i])
                        rows.append(dict(file=name, row=r+1, column=c+1, sourceBox=boxes[i],
                                         frameOrigin=[x,y], frameSize=[w,h], returnedSize=entry['block']['returnedSize'],
                                         bytes=len(raw), sha256=entry['sha256']))
                        z.writestr(name, raw)
                        del raw
                    note = dict(status='partial', sourceSize=size, grid=grid, savedCount=have, tileCount=total, tiles=rows)
                    z.writestr('分块坐标.json', json.dumps(note,ensure_ascii=False,indent=2).encode('utf-8'))
                stream.flush()
                os.fsync(stream.fileno())
            stem = f'重构分块-{have}of{total}-' + manifest['job'][:12]
            for seq in range(1,1001):
                name = stem + (f'-{seq}' if seq>1 else '') + '.zip'
                try:
                    archive._immutable_publish(fd,tmp,name)
                except FileExistsError:
                    continue
                archive._flush_directory(fd)
                return folder/name
            raise ValueError('同名导出文件过多，请整理保存目录后再试')
        finally:
            try: os.unlink(tmp, dir_fd=fd)
            except FileNotFoundError: pass
    finally:
        os.close(fd)
