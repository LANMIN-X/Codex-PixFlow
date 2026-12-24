# 一个工程，两个桌面构建

在同一份 Git 检出中开发。画布、节点、模板、样式、生成与恢复、V7 拼接、服务入口及版本文件只有一份。普通功能修改一次，两端共用。平台差异集中在原生窗口、进程与文件接口、Python 运行时、深度推理和更新机制。

| 命令 | 产物 | 用途 |
| --- | --- | --- |
| `make mac` | `dist/Codex PixFlow.app` | Apple Silicon、WebKit、Core ML |
| `make windows` | `dist/Codex-PixFlow-<版本>-windows-x64-preview.zip` | Windows x64、WebView2、ONNX Runtime |
| `make verify-desktop` | 只读检查现有两份成品 | 对照当前提交和源码，检查共享文件、签名公钥、更新频道及 Mac 代码签名 |

在 Apple Silicon Mac 上准备 Git、Go、Python 3.11+、Node.js、curl、Xcode 命令行工具和 make。完整构建前先提交并确认工作树干净。两条命令可单独运行，Windows 交叉构建无需虚拟机，实际运行验收需要 Windows。默认命令仅显示帮助。构建不会安装应用、上传资源或创建 Release。

- 两个平台加载相同的 `frontend/index.html`、脚本与样式。`frontend/platform.js` 优先读取 MyGo 的 `darwin` 或 `win32`，浏览器预览时再用浏览器平台信息。宿主只提供平台接口，不维护第二套页面。
- `native/package_resources.py` 定义共用的文件范围。普通后端 Python 模块、前端与节点自动随 Git 跟踪文件进入两端。Windows 独有模块用 `backend/windows_*.py`。新增公共资源目录时改一处清单，并补充包内容测试。保留 MCP 脚本的执行权限。
- `native/main.go` 负责服务握手、WebView、下载、托盘与生命周期。Go 根据目标选择 `platform_windows.go` 或 `platform_other.go`。Mac 更新服务不参与 Windows 编译。操作系统专用依赖分别由 `native/build.sh` 和 `native/windows/build.py` 准备。
- 两端都带 `shared-resources.json`，记录应用提交、资源提交、风格和模板摘要及共享文件摘要。两份构建须来自同一提交。应用版本和基础构建号来自根目录的 `VERSION` 和 `BUILD`，Windows 预览另有构建后缀。
- Mac 沿用已发布的更新公钥和节点频道。Windows 预览只随整包更新，使用独立节点频道和一次性测试密钥。共享节点定义不代表签名包可互换。构建检查不会修改公开资源，也不替代正式发版的线上签名与兼容验收。
- 基础回归可运行 `python3 -B -m unittest tests.test_desktop_packages`、`node tests/test_graph.cjs`、`node tests/test_node_channel.cjs`。Windows 成品离线回归见 [Windows 说明](WINDOWS.md)。版本发布前还需分别在对应系统实际验收。

## 轻量 Python 候选

用 `PIXF_CANDIDATE=1 make mac` 和 `PIXF_CANDIDATE=1 make windows` 构建隔离候选。候选使用单独的桌面标识、端口 17865、MCP 通道和用户数据目录。Mac 候选的节点频道为 pixflow-3，读取同包签名快照。Windows 使用 pixflow-windows-1。两次构建均核对签名、节点源码和风格、模板摘要，资源候选位于 dist/mac-resources 和 dist/windows-resources。正式启用新 Mac 频道之前，须单独验收公开 URL 与同源快照。

随包提供 CPython 3.13、标准库、证书和许可证。「关于 → 管理内置库 → Python 环境」可选择内置或本机同架构 CPython 3.13。两种解释器都使用隔离启动参数和 PixFlow 专用模块目录。系统解释器自动检测，不支持时回到内置。切换只重启本地服务，保留画布，有任务时延后启用。先校验本机旧包与缓存，缺少的依赖由用户点「下载依赖」后从清华镜像下载，失败再试北外镜像。软件不调用 pip 或编译器。安装记录、已校验的 wheel 和续传文件位于 PixFlow 数据目录下的 python 子目录。Mac 常规桌面的缺省位置为用户的 Library/Application Support/Codex PixFlow/Python。

backend/wheels 的分平台锁包含文件名、精确版本、大小、SHA-256 和公开下载路径。对应的压缩 RECORD 来自同一批已验 wheel。legacy.json 只补充正式 Mac 包重签名后的二进制摘要。增加依赖或升级时必须重新审核相应平台的完整传递依赖和二进制，确认清华 simple 索引实际列出相同摘要，并复测真实导入和离线 V7。

用构建机的 Python 和 packaging 运行 `python3 native/verify_wheels.py dist/wheel-audit`，可重新从清华索引核对并下载两端全部 wheel，验证摘要、RECORD 和当前平台依赖闭包。

## Windows 候选安装程序

在 Apple Silicon Mac 上安装 NSIS 3（含 Examples/Plugin SDK）、ImageMagick、librsvg 和 Zig（实测 0.14.1）。Homebrew 包名为 `makensis`、`imagemagick`、`librsvg`、`zig`。可用 `ZIG` 指定编译器的绝对路径。`make windows-setup` 先构建隔离 Windows ZIP，再生成中文单用户安装程序和 SHA-256 文件。原有 `make windows` 保留 ZIP 构建方式。构建无须在 Windows 上安装编译器。

如需封装已经验收的 ZIP，运行 `python3 -B native/windows/installer.py --archive 路径 --sha256 已验收的完整摘要`。不传参数时使用 dist 下的 Windows ZIP 及同名 .sha256 文件。只接受带候选标记和独立资源锁的包。安装器的应用版本和源码提交来自实际输入包。单独封装不会修改应用或重新生成节点签名。使用本地 NSIS 时可以设置 MAKENSIS 为编译器的绝对路径，NSISDIR 指向 share/nsis。

安装界面与启动页共用 `native/brand` 的两个 SVG。构建时将其栅格化，用 Zig 编译 `setup_ui.c` 为 NSIS 的 x86 Unicode 插件，随安装器及卸载器一起封装。客户端仍为 x64。界面直接读取 NSIS 文件进度，静默模式跳过界面。

安装器使用当前用户的本地应用目录，桌面、开始菜单和卸载项均带「候选版」。安装前检查 64 位系统和 WebView2，缺少 WebView2 时仅经确认打开微软官方页面。覆盖安装会检查正在运行的应用、暂存新文件并切换程序目录。卸载按打包文件清单清理，保留用户数据和按需安装的依赖。使用 `/S` 可静默安装或卸载，遇到占用时返回 3，缺少 WebView2 时返回 5。验证时确认安装目录的所有文件与输入 ZIP 一致，使用隔离数据目录检验快捷方式、首次启动、覆盖、卸载及用户文件保留。候选构建不签署 Windows 发布者证书，不发布到线上。
