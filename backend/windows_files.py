"""Windows-only filesystem primitives for private state and user-selected archives."""
from contextlib import contextmanager
import ctypes as ct
from ctypes import wintypes as wt
import msvcrt
import os
from pathlib import Path
import stat

kernel = ct.WinDLL('kernel32', use_last_error=True)
crypto = ct.WinDLL('crypt32', use_last_error=True)
kernel.CreateFileW.argtypes = (wt.LPCWSTR, wt.DWORD, wt.DWORD, ct.c_void_p, wt.DWORD, wt.DWORD, wt.HANDLE)
kernel.CreateFileW.restype = wt.HANDLE
kernel.CloseHandle.argtypes = (wt.HANDLE,)
kernel.LocalFree.argtypes = (ct.c_void_p,)


class Blob(ct.Structure):
    _fields_ = [('length', wt.DWORD), ('data', ct.c_void_p)]


def private_bytes(data, *, decrypt=False):
    """Bind secrets to the Windows user via DPAPI, without interactive prompts."""
    buf = ct.create_string_buffer(data)
    src = Blob(len(data), ct.addressof(buf))
    dest = Blob()
    func = crypto.CryptUnprotectData if decrypt else crypto.CryptProtectData
    if not func(ct.byref(src), None, None, None, None, 1, ct.byref(dest)):
        raise ct.WinError(ct.get_last_error())
    try:
        return ct.string_at(dest.data, dest.length)
    finally:
        kernel.LocalFree(dest.data)


def check_path(path, directory):
    info = path.lstat()
    kind = stat.S_ISDIR if directory else stat.S_ISREG
    if not kind(info.st_mode) or info.st_file_attributes & stat.FILE_ATTRIBUTE_REPARSE_POINT:
        raise ValueError('拒绝使用符号链接、目录联接或异常文件')


def _handle(path, directory):
    # Open the entry itself. Deny delete sharing while a directory is in use.
    flags = 0x00200000 | (0x02000000 if directory else 0)  # OPEN_REPARSE_POINT | BACKUP_SEMANTICS
    handle = kernel.CreateFileW(str(path), 0x80 if directory else 0x80000000,
                                3 if directory else 1, None, 3, flags, None)
    if handle == wt.HANDLE(-1).value:
        raise ct.WinError(ct.get_last_error())
    try:
        check_path(path, directory)
        return handle
    except BaseException:
        kernel.CloseHandle(handle)
        raise


@contextmanager
def locked_directory(path, *, create=False):
    path = Path(path)
    if create:
        path.mkdir(mode=0o700, exist_ok=True)
    handle = _handle(path, True)
    try:
        if path.resolve(strict=True) != path:
            raise ValueError('原片目录路径已变更')
        yield path
    finally:
        kernel.CloseHandle(handle)


def read_fd(path):
    handle = _handle(path, False)
    try:
        return msvcrt.open_osfhandle(handle, os.O_RDONLY | os.O_BINARY)
    except BaseException:
        kernel.CloseHandle(handle)
        raise


def peak_rss():
    class Counters(ct.Structure):
        _fields_ = [('size', wt.DWORD), ('faults', wt.DWORD), ('peak', ct.c_size_t),
                    ('other', ct.c_size_t * 7)]
    counters = Counters()
    counters.size = ct.sizeof(counters)
    if not kernel.K32GetProcessMemoryInfo(wt.HANDLE(-1), ct.byref(counters), counters.size):
        raise ct.WinError(ct.get_last_error())
    return counters.peak
