"""Persistence of the actual, selected bytes of each resolution tile.

This is a long-lived output, not the expiring authenticated resume checkpoint.
There are no downloads from this directory or code paths from a manifest.
"""
import errno
import hashlib
import io
import json
import os
import re
import secrets
import stat
from contextlib import ExitStack,contextmanager
from functools import wraps
from pathlib import Path

from . import resolution_checkpoint as checkpoint

SUBFOLDER = '重构原片'
INDEX = '拼接说明.json'
VERSION = 1
IMAGE = re.compile(r'[0-9]{8}\+?[0-9]{13}\.png\Z')
MAX_MANIFEST = 4 * 1024 * 1024
NOFOLLOW = getattr(os,'O_NOFOLLOW',0)
DIRECTORY = getattr(os,'O_DIRECTORY',0)


class ArchiveError(OSError):
    """The durable output must be recoverable before making more charged calls."""


def _archived(action):
    @wraps(action)
    def checked(*args,**kwargs):
        try:return action(*args,**kwargs)
        except ArchiveError:raise
        except (OSError,ValueError,KeyError,TypeError) as err:
            raise ArchiveError('原片归档不可写、空间不足或清单异常') from err
    return checked


def _sha(data):
    return hashlib.sha256(data).hexdigest()


def _extension(data):
    if data[:8]==b'\x89PNG\r\n\x1a\n' and data.endswith(b'IEND\xaeB\x60\x82'):return 'png'
    if data.startswith(b'\xff\xd8\xff') and data.endswith(b'\xff\xd9'):return 'jpg'
    if data[:4]==b'RIFF' and data[8:12]==b'WEBP' and int.from_bytes(data[4:8],'little')+8==len(data):return 'webp'
    raise ArchiveError('原片编码不支持')


def _encoded_geometry(data):
    # Decode metadata only, never re-encode or rotate a stored original.
    from PIL import Image
    with Image.open(io.BytesIO(data)) as img:
        return dict(filePixelSize=list(img.size),exifOrientation=img.getexif().get(274,1))


@contextmanager
def _base(folder):
    if os.name=='nt':
        from .windows_files import locked_directory
        with locked_directory(folder) as path:
            yield path
        return
    fd=os.open(folder,os.O_RDONLY|DIRECTORY|NOFOLLOW)
    try:yield fd
    finally:os.close(fd)


def _create(fd,name):
    flags=os.O_WRONLY|os.O_CREAT|os.O_EXCL|NOFOLLOW
    if os.name=='nt':return os.open(fd/name,flags|os.O_BINARY,0o600)
    return os.open(name,flags,0o600,dir_fd=fd)


def _unlink(fd,name):
    if os.name=='nt':(fd/name).unlink(missing_ok=True)
    else:
        try:os.unlink(name,dir_fd=fd)
        except FileNotFoundError:pass


def _flush_directory(fd):
    if os.name=='nt':return
    try:
        os.fsync(fd)
    except OSError as err:
        if err.errno not in (errno.EINVAL,errno.ENOTSUP,errno.EOPNOTSUPP,errno.EBADF):
            raise


@contextmanager
def _directory(parent,name):
    if os.name=='nt':
        from .windows_files import locked_directory
        with locked_directory(parent/name,create=True) as path:
            yield path
        return
    try:
        os.mkdir(name,mode=0o700,dir_fd=parent)
    except FileExistsError:
        pass
    else:
        _flush_directory(parent)
    fd=os.open(name,os.O_RDONLY|DIRECTORY|NOFOLLOW,dir_fd=parent)
    try:
        if not stat.S_ISDIR(os.fstat(fd).st_mode):raise ArchiveError('归档路径不是普通文件夹')
        yield fd
    finally:
        os.close(fd)


def _read(fd,name,limit):
    if os.name=='nt':
        from .windows_files import read_fd
        if Path(name).name!=name or ':' in name:raise ArchiveError('归档文件名无效')
        handle=read_fd(fd/name)
    else:handle=os.open(name,os.O_RDONLY|NOFOLLOW|os.O_NONBLOCK,dir_fd=fd)
    with os.fdopen(handle,'rb') as f:
        p=os.fstat(f.fileno())
        if not stat.S_ISREG(p.st_mode) or p.st_size>limit:raise ArchiveError('现有归档文件无效')
        result=f.read(limit+1)
    if not result or len(result)>limit:raise ArchiveError('现有归档文件大小无效')
    return result


def _immutable_publish(fd,temporary,name):
    if os.name=='nt':
        # MoveFileEx without REPLACE_EXISTING fails atomically on a collision.
        return os.rename(fd/temporary,fd/name)
    try:
        os.link(temporary,name,src_dir_fd=fd,dst_dir_fd=fd,follow_symlinks=False)
    except OSError as err:
        if err.errno not in (errno.EPERM,errno.ENOTSUP,errno.EOPNOTSUPP):raise
        # External Mac volumes can support atomic rename without supporting
        # hardlinks. Do not lower this to an overwrite or a partial final file.
        import ctypes
        import sys
        if sys.platform!='darwin':raise
        try:
            rename=ctypes.CDLL(None,use_errno=True).renameatx_np
        except AttributeError:
            raise err
        rename.argtypes=(ctypes.c_int,ctypes.c_char_p,ctypes.c_int,ctypes.c_char_p,ctypes.c_uint)
        rename.restype=ctypes.c_int
        # Darwin stdio.h: RENAME_EXCL disallows overwriting an existing entry.
        if rename(fd,os.fsencode(temporary),fd,os.fsencode(name),0x4):
            e=ctypes.get_errno()
            raise OSError(e,os.strerror(e))


def _write(fd,name,data,*,replace=False):
    temporary='.pixflow-write-'+secrets.token_hex(16)
    try:
        with os.fdopen(_create(fd,temporary),'wb') as f:
            f.write(data)
            f.flush()
            os.fsync(f.fileno())
        if replace:
            if os.name=='nt':os.replace(fd/temporary,fd/name)
            else:os.replace(temporary,name,src_dir_fd=fd,dst_dir_fd=fd)
        else:
            _immutable_publish(fd,temporary,name)
        _flush_directory(fd)
    finally:
        _unlink(fd,temporary)


def _immutable(fd,name,data):
    if len(data)>checkpoint.MAX_BLOB:raise ArchiveError('原片超过单文件安全上限')
    try:
        old=_read(fd,name,checkpoint.MAX_BLOB)
    except FileNotFoundError:
        try:
            _write(fd,name,data)
            return
        except FileExistsError:
            old=_read(fd,name,checkpoint.MAX_BLOB)
    if old!=data:raise ArchiveError('已有原片内容不同，未覆盖')


def _placement(model,entry):
    if entry=='native':
        return dict(kind=entry, outputBounds=list(model.bounds), nativeCrop=list(model.cut))
    return dict(kind=entry,sourceBounds=list(model.bounds),pixelsPerSourcePixel=model.density,
                returnedOrigin=list(model.origin),sourceShift=list(model.shift))


class TileArchive:
    def __init__(self,fd,job_id,current,original,started):
        self.fd=fd
        self.base=dict(version=VERSION,jobId=job_id,createdAt=started,algorithm=current['algorithm'],
                       grid=list(current['grid']),tileCount=current['tiles'],
                       neighborGuide=current['neighborGuide'],source=dict(file='原图.'+_extension(original),**_encoded_geometry(original),**current['source']))
        if len(original)!=current['source']['bytes'] or _sha(original)!=current['source']['sha256']:
            raise ArchiveError('原片归档收到的原图与任务不符')
        if 'focusProtection' in current:self.base['focusProtection']=current['focusProtection']
        self.previous=None
        try:
            self.previous=json.loads(_read(fd,INDEX,MAX_MANIFEST))
        except FileNotFoundError:
            pass
        except (ValueError,TypeError) as err:
            raise ArchiveError('原片清单无效，未覆盖') from err
        if self.previous is not None and (not isinstance(self.previous,dict) or
                any(self.previous.get(key)!=v for key,v in self.base.items()) or
                not isinstance(self.previous.get('tiles'),list) or len(self.previous['tiles'])>current['tiles']):
            raise ArchiveError('同名原片目录里的清单不属于该任务，未覆盖')
        if self.previous is None:
            # Safe to recover our own partially initialized directory, but do
            # not claim some unrelated user files as an archive.
            if any(name!=self.base['source']['file'] and not re.fullmatch(
                    r'\.pixflow-write-[0-9a-f]{32}',name) for name in os.listdir(fd)):
                raise ArchiveError('同名原片目录里有其他文件，未覆盖')
        _immutable(fd,self.base['source']['file'],original)
        self.entries=list(self.previous['tiles']) if self.previous else []
        self.current=current
        if len(self.entries)>len(current['accepted']):
            raise ArchiveError('原片进度与认证记录不符，未覆盖')
        self.state='receiving'
        if self.previous is None:self._save('receiving')

    def _save(self,status,**fields):
        info={**self.base,'status':status,'savedCount':len(self.entries),'tiles':self.entries,**fields}
        data=json.dumps(info,sort_keys=True,ensure_ascii=False,allow_nan=False,indent=2).encode()+b'\n'
        if len(data)>MAX_MANIFEST:raise ArchiveError('原片清单过大')
        _write(self.fd,INDEX,data,replace=self.previous is not None)
        self.previous=info
        self.state=status

    @_archived
    def rejected(self,index,attempt,raw,frame_size,returned,reason):
        # An unsupported original is genuinely received but NOT an accepted donor.
        # Keep its exact bytes and coordinates outside the accepted checkpoint chain.
        resolution_box=self.current['source']['size']
        from . import resolution
        _,boxes=resolution.split_boxes(resolution_box,self.base['tileCount'])
        x,y,w,h=resolution.edit_frame_geometry(resolution_box,boxes[index])
        dg=_sha(raw);stem=f'V7拒收-{index+1:02d}-{attempt}-{dg}'
        filename=stem+'.'+_extension(raw);_immutable(self.fd,filename,raw)
        note=dict(accepted=False,file=filename,sha256=dg,reason=reason,inputFrameOrigin=[x,y],
                  inputFrameSize=list(frame_size),returnedSize=list(returned),index=index,attempt=attempt)
        _immutable(self.fd,stem+'.json',(json.dumps(note,ensure_ascii=False,indent=1)+'\n').encode())

    @_archived
    def capture(self,index,raw,block,box,frame,crop,tile):
        if not 0<=index<len(self.current['accepted']) or index>len(self.entries):
            raise ArchiveError('原片序号与认证记录不符')
        rec=self.current['accepted'][index]
        if not rec['block'].get('accepted') or len(raw)!=rec['bytes'] or _sha(raw)!=rec['sha256']:
            raise ArchiveError('原片与本机检查点内容不符')
        row,column=divmod(index,self.base['grid'][0])
        file=f'{index+1:02d}-r{row+1:02d}-c{column+1:02d}.'+_extension(raw)
        attempt=block['selectedAttempt']
        record=dict(index=index,row=row+1,column=column+1,file=file,bytes=rec['bytes'],sha256=rec['sha256'],
                    sourceBox=list(box),inputFrameSize=list(frame.size),
                    inputFrameOrigin=[box[0]-crop[0],box[1]-crop[1]],inputCrop=list(crop),
                    returnedSize=list(block['returnedSize']),**_encoded_geometry(raw),selectedAttempt=attempt,attemptCount=len(block['attempts']),
                    receivedAt=block['attempts'][attempt-1].get('endedAt'),
                    acceptedPlacement=_placement(tile,block['placement']))
        if index<len(self.entries):
            old=self.entries[index]
            if not isinstance(old,dict) or any(old.get(k)!=v for k,v in record.items()):
                raise ArchiveError('已归档裁片的位置或来源不同，未覆盖')
        _immutable(self.fd,file,raw)
        if index>=len(self.entries):
            self.entries.append(record)
            try:self._save('receiving')
            except BaseException:
                self.entries.pop()
                raise

    @_archived
    def assembled(self,placements,kinds,details):
        if len(self.entries)!=self.base['tileCount'] or len(placements)!=len(self.entries):
            raise ArchiveError('原片不齐，不能标为拼接完成')
        final=[]
        smart=details.get('v7Placements')
        if smart is not None and len(smart)!=len(self.entries):raise ArchiveError('V7 供片数不符')
        for i,(record,tile,kind) in enumerate(zip(self.entries,placements,kinds)):
            placement=dict(kind='v7',**smart[i]) if smart is not None else _placement(tile,kind)
            final.append({**record,'finalPlacement':placement})
        self.entries=final
        self._save('assembled',assembly=dict(outputSize=list(details['outputSize']),borderTrim=list(details['borderTrim']),
            resourceLimited=bool(details['resourceLimited']),seamBands=details.get('seamBands',[]),
            seamPaths=details.get('seamPaths',[]),localSeamMatches=details.get('localSeamMatches',0),
            **{k:details[k] for k in ('assemblyMethod','assemblyVersion','focusProtection','focusTriggered','focusSourceFraction','focusSourceWeighted','fallbackReason') if k in details},
            **({'report':'V7合成报告.json'} if smart is not None else {})))
 
    @_archived
    def finish(self,image,encoded):
        if self.state!='assembled' or not IMAGE.fullmatch(image):
            raise ArchiveError('成图与归档状态不符')
        self._save('complete',assembly=self.previous['assembly'],output=dict(file=image,
                   bytes=len(encoded),sha256=_sha(encoded)))

    @_archived
    def stop(self,status):
        if self.state not in ('assembled','complete'):
            self._save(status)

    def info(self):
        return dict(relativeDir=f"{SUBFOLDER}/{self.base['jobId']}",saved=len(self.entries),
                    total=self.base['tileCount'],complete=self.state=='complete',
                    hasAllSelected=len(self.entries)==self.base['tileCount'])


@contextmanager
def open_archive(folder,job_id,current,original,started):
    if not checkpoint.JOB.fullmatch(job_id) or current['job']!=job_id:
        raise ArchiveError('任务编号无效')
    # Enter and validate the archive separately; a network failure or a
    # cancellation inside the caller is NOT a filesystem error.
    with ExitStack() as stack:
        try:
            canonical=Path(folder)
            if not canonical.is_absolute() or canonical.resolve(strict=True)!=canonical:
                raise ArchiveError('任务的原保存位置不可用')
            base=stack.enter_context(_base(canonical))
            group=stack.enter_context(_directory(base,SUBFOLDER))
            fd=stack.enter_context(_directory(group,job_id))
            archive=TileArchive(fd,job_id,current,original,started)
        except ArchiveError:
            raise
        except (OSError,ValueError,KeyError,TypeError) as err:
            raise ArchiveError('原片归档不可写、空间不足或清单异常') from err
        yield archive
