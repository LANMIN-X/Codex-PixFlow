# Codex PixFlow · Windows x64

双击安装程序，点击「立即安装」。如使用免安装版，将 ZIP 完整解压到本机短路径，例如 C:\PixFlow。打开「Codex PixFlow.exe」，保留旁边的 Resources 文件夹。程序自带 Python 3.13。打开「关于 → 管理内置库 → Python 环境」，默认使用内置 Python，自动复用已有组件，缺少时点击「下载依赖」。选择系统 Python 后若不支持，将自动使用内置 Python。系统需有 Microsoft Edge WebView2 运行时。当前文件没有 Windows 发布者签名。

- 支持 Windows 11，已测环境为 Windows 11 ARM 的 x64 模拟。Intel 和 AMD 实机仍待验证。
- 使用 Codex 时，先在 Windows 的 Codex 应用或 CLI 登录 ChatGPT。支持商店版自带的 CLI、PATH 中的 codex.exe 和默认 npm 全局安装。也可用环境变量 FLOW_CODEX 指定 codex.exe 的完整路径。用自己的 API 时，在「模型」中配置。
- 单击左上角应用图标打开 Windows 系统菜单。双击图标或点击右上角关闭按钮会收进系统托盘。再次打开程序可恢复窗口，完全退出请在托盘菜单选「退出 Codex PixFlow」。
- 图片默认保存在 %LOCALAPPDATA%\Codex PixFlow\Data，隔离候选使用单独的 Codex PixFlow Candidate 目录，可在「设置」切换目录。工作流草稿由 WebView2 在当前 Windows 用户下保存。迁移电脑前先导出工作流，另行备份图片和历史。
- 风格封面按需下载。深度模型随 Python 依赖一并下载，支持断点续传。若模型下载中断，可在「Python 环境」中点击「补齐依赖」。画质重建使用 Depth Anything V2 Small 的 ONNX Community FP16 版本，由 ONNX Runtime 在 CPU 上运行。模型来自 https://huggingface.co/onnx-community/depth-anything-v2-small ，连接失败时尝试 hf-mirror.com 的同一版本，按固定 SHA-256 校验。许可见 Resources\native\Depth-LICENSE.txt。
- 正式版在「关于 → 检查更新」查询 Windows 独立渠道，节点库通过「管理内置库」独立更新。发现新版后点击「下载更新」，签名及文件校验通过后点击「退出并安装」，在安装窗口确认。预览版关闭应用更新。风格和工作流读取现有公开目录。MCP 在「设置」内复制配置，Windows 版暂不自动安装 CLI 和技能链接。

## 开发与测试

在干净的源码检出目录中，使用 Python 3.11+、Go、Node.js、Git 和 curl 运行 python3 native/windows/build.py。构建机需能下载锁定的依赖并读取公开资源。生成的 ZIP、校验值和预览用资源候选位于 dist。构建使用一次性测试密钥核对节点包，不读取正式签名私钥。请勿向正式通道上传这些候选。

构建离线测试用的假 CLI 时在源码目录运行 GOOS=windows GOARCH=amd64 go build -o dist/fixture.exe tests/windows/fixture.go。将源码和测试用的 dist/fixture.exe 提供给 Windows，在解压后的程序目录用 PowerShell 运行以下命令，将源码位置替换成实际路径。

    & .\Resources\runtime\python.exe -I -X utf8 -B 'C:\源码\tests\windows\run.py'

测试在临时目录运行，使用本地几何样例和模拟回片，无需登录，不发起在线生图。
