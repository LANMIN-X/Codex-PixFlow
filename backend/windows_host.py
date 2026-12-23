"""Windows desktop integration. Never invoke a shell wrapper with workflow arguments."""
import os
from pathlib import Path
import shutil
import subprocess


def codex_path():
    direct = shutil.which('codex.exe')
    if direct:
        return direct
    # npm exposes a .cmd launcher. Locate the native executable instead.
    npm = Path(os.environ['APPDATA']) / 'npm/node_modules/@openai/codex'
    for arch in ('aarch64', 'x86_64') if os.environ.get('PROCESSOR_ARCHITEW6432') == 'ARM64' else ('x86_64', 'aarch64'):
        triple = arch + '-pc-windows-msvc'
        for root in [npm, *npm.glob('node_modules/@openai/codex-win32-*')]:
            path = root / 'vendor' / triple / 'codex/codex.exe'
            if path.is_file():
                return str(path)
    # Discover only the current user's registered Store package.
    ps = Path(os.environ['SystemRoot']) / 'System32/WindowsPowerShell/v1.0/powershell.exe'
    try:
        result = subprocess.run([ps, '-NoProfile', '-NonInteractive', '-Command',
            '[Console]::OutputEncoding=[Text.Encoding]::UTF8; (Get-AppxPackage OpenAI.Codex).InstallLocation'],
            stdin=subprocess.DEVNULL, capture_output=True, timeout=10, encoding='utf-8', creationflags=subprocess.CREATE_NO_WINDOW)
        folder = Path(result.stdout.strip())
        candidate = folder / 'app/resources/codex.exe'
        if result.returncode == 0 and folder.is_absolute() and candidate.is_file():
            return str(candidate)
    except (OSError, UnicodeError, subprocess.SubprocessError):
        pass
    raise FileNotFoundError('未检测到 Codex CLI，请安装 Codex 应用或设置 FLOW_CODEX 指向 codex.exe')


def stop_tree(proc):
    # Only the generation subprocess and its descendants belong to this task.
    taskkill = Path(os.environ['SystemRoot']) / 'System32/taskkill.exe'
    try:
        subprocess.run([taskkill, '/PID', str(proc.pid), '/T', '/F'], stdin=subprocess.DEVNULL, capture_output=True,
                       timeout=5, creationflags=subprocess.CREATE_NO_WINDOW, check=True)
    except (OSError, subprocess.SubprocessError):
        if proc.poll() is None:
            proc.kill()
