# 一个工程，两个桌面构建

在同一份 Git 检出中开发。画布、节点、模板、样式、生成与恢复、V7 拼接、服务入口及版本文件只有一份。普通功能修改一次，两端共用。平台差异集中在原生窗口、进程与文件接口、Python 运行时、深度推理和更新机制。

| 命令 | 产物 | 用途 |
| --- | --- | --- |
| `make mac` | `dist/Codex PixFlow.app` | Apple Silicon、WebKit、Core ML |
| `make windows` | `dist/Codex-PixFlow-<版本>-windows-x64-preview.zip` | Windows x64、WebView2、ONNX Runtime |
| `make windows-setup` | `dist/windows-release/<版本>-<提交>-<时间>/` | 本地正式版安装程序、ZIP、签名资源与摘要 |
| `make verify-desktop` | 只读检查现有两份成品 | 对照当前提交和源码，检查共享文件、签名公钥、更新频道及 Mac 代码签名 |

在 Apple Silicon Mac 上准备 Git、Go、Python 3.11+、Node.js、curl、Xcode 命令行工具和 make。完整构建前先提交并确认工作树干净。两条命令可单独运行，Windows 交叉构建无需虚拟机，实际运行验收需要 Windows。默认命令仅显示帮助。构建不会安装应用、上传资源或创建 Release。

- 两个平台加载相同的 `frontend/index.html`、脚本与样式。`frontend/platform.js` 优先读取 MyGo 的 `darwin` 或 `win32`，浏览器预览时再用浏览器平台信息。宿主只提供平台接口，不维护第二套页面。
- `native/package_resources.py` 定义共用的文件范围。普通后端 Python 模块、前端与节点自动随 Git 跟踪文件进入两端。Windows 独有模块用 `backend/windows_*.py`。新增公共资源目录时改一处清单，并补充包内容测试。保留 MCP 脚本的执行权限。
- `native/main.go` 负责服务握手、WebView、下载、托盘与生命周期。Go 根据目标选择 `platform_windows.go` 或 `platform_other.go`。Mac 更新服务不参与 Windows 编译。操作系统专用依赖分别由 `native/build.sh` 和 `native/windows/build.py` 准备。
- 两端都带 `shared-resources.json`，记录应用提交、资源提交、风格和模板摘要及共享文件摘要。两份构建须来自同一提交。应用版本和基础构建号来自根目录的 `VERSION` 和 `BUILD`，Windows 预览另有构建后缀。
- Mac 沿用已发布的更新公钥和节点频道。Windows 预览只随整包更新，使用独立节点频道和一次性测试密钥。共享节点定义不代表签名包可互换。构建检查不会修改公开资源，也不替代正式发版的线上签名与兼容验收。
- 基础回归可运行 `python3 -B -m unittest tests.test_desktop_packages`、`node tests/test_graph.cjs`、`node tests/test_node_channel.cjs`。Windows 成品离线回归见 [Windows 说明](WINDOWS.md)。版本发布前还需分别在对应系统实际验收。

## 轻量 Python 候选

用 `PIXF_CANDIDATE=1 make mac` 和 `PIXF_CANDIDATE=1 make windows` 构建隔离候选。候选使用单独的桌面标识、首选端口 17865、MCP 通道和用户数据目录。Mac 候选的节点频道为 pixflow-3，读取同包签名快照。Windows 使用 pixflow-windows-1。两次构建均核对签名、节点源码和风格、模板摘要，资源候选位于 dist/mac-resources 和 dist/windows-resources。正式启用新 Mac 频道之前，须单独验收公开 URL 与同源快照。

随包提供 CPython 3.13、标准库、证书和许可证。「关于 → 管理内置库 → Python 环境」可选择内置或本机同架构 CPython 3.13。两种解释器都使用隔离启动参数和 PixFlow 专用模块目录。系统解释器自动检测，不支持时回到内置。切换只重启本地服务，保留画布，有任务时延后启用。先校验本机旧包与缓存，缺少的依赖由用户点「下载依赖」后从清华镜像下载，失败再试北外镜像。软件不调用 pip 或编译器。安装记录、已校验的 wheel 和续传文件位于 PixFlow 数据目录下的 python 子目录。Mac 常规桌面的缺省位置为用户的 Library/Application Support/Codex PixFlow/Python。

内置解释器的完整 V7 离线拼接在成品验收时执行，安装时核对锁定文件、版本、ABI 和图像组件加载。系统解释器首次选用或切换时另做真实导入与 V7 双块试拼。复用当前正在运行的同一环境只核对文件，不重跑试拼。重启服务仍检查文件完整性，不预载工作进程专用的图像库，也无需等待 Codex 账户状态检查。

backend/wheels 的分平台锁包含文件名、精确版本、大小、SHA-256 和公开下载路径。对应的压缩 RECORD 来自同一批已验 wheel。legacy.json 只补充正式 Mac 包重签名后的二进制摘要。增加依赖或升级时必须重新审核相应平台的完整传递依赖和二进制，确认清华 simple 索引实际列出相同摘要，并复测真实导入和离线 V7。

用构建机的 Python 和 packaging 运行 `python3 native/verify_wheels.py dist/wheel-audit`，可重新从清华索引核对并下载两端全部 wheel，验证摘要、RECORD 和当前平台依赖闭包。

## 一键打包 Windows

在干净的工程目录双击「打包 Windows.command」，或运行 `make windows-setup`。两者调用同一脚本 `native/windows/build.py --release`，完成 Windows x64 宿主编译、Python 本体验证、资源核对、节点签名、ZIP 与 NSIS 安装包生成、文件清单及 SHA-256 校验。每次构建写入独立目录，失败不覆盖旧包。脚本仅在本机生成文件，读取公开目录进行校验，不推送提交、资源或 GitHub Release。

Windows 文件版本取 VERSION 和脚本中的 WINREV。正式版使用 Codex PixFlow、首选端口 17856 及当前用户的标准路径。应用使用整包更新，节点、风格和模板可独立热更新。Windows 节点使用独立 Ed25519 签名，公钥固定在 `native/windows/update.pub`，本机私钥放在 `~/Library/Application Support/Codex PixFlow Windows Signing/nodes.key`，仅当前用户可读写。私钥应单独安全备份，不能放进仓库或分发包。缺少密钥或公钥不匹配会中止正式构建。该签名只用于节点资源。当前 EXE 没有 Windows Authenticode 发布者签名。

在上方开发工具基础上需要 NSIS 3（含 Examples/Plugin SDK）、ImageMagick、librsvg、Zig，实测 NSIS 3.13 和 Zig 0.14.1。可通过 MAKENSIS、NSISDIR 和 ZIG 指定本机路径，也支持用户目录下的 Codex PixFlow Build Tools。安装器与启动页共用品牌 SVG。构建时将 setup_ui.c 编译成 NSIS x86 Unicode 插件，客户端仍是 x64，不要求用户自行安装编译器。

`make windows-candidate` 仍生成隔离安装器。仅复封已验收候选时使用 `python3 -B native/windows/build.py --archive 路径 --sha256 完整摘要`。正式构建不会复用候选 ZIP、测试签名或候选安装路径。

安装前检查 64 位系统和 WebView2。覆盖安装检查应用占用，暂存新文件后切换程序目录。卸载按清单清理，保留用户数据和按需下载的依赖。`/S` 静默安装或卸载，遇占用返回 3，缺少 WebView2 返回 5。验收时比对 payload.json 中全部文件，核实快捷方式、启动、覆盖、卸载和用户数据保留。

## Windows 应用更新

正式构建在安装器旁生成 windows-x64.json，包含四段版本号、大小、SHA-256 和 Windows Ed25519 签名。应用清单使用独立于节点的签名消息格式。每次重打正式包递增 WINREV。客户端只读 LANMIN-X/Codex-PixFlow 的 windows-stable 标签下的 windows-x64.json 和配套的 Codex-PixFlow-版本号-windows-x64-Setup.exe。安装器文件名使用三段 VERSION。禁止把该标签设为 Mac 的最新发布。

发布需单独授权。发布时先放入同批 NSIS 安装器，再放入签名清单。没有清单时客户端显示“Windows 更新尚未发布”。应用核对版本、签名、大小与摘要，用户确认后启动安装器并退出。构建不上传文件，不影响 Mac 或节点热更新。

### 本地制作热更新包

在工程根目录运行 `make nodes`、`make workflows`、`make styles` 可分别生成资源，`make resources` 一次生成全部。产物位于 `dist/resource-releases/`，每批包含独立的 resources 目录和 SHA256SUMS。命令只写本地。工作流和风格的基线取自本地 Git 中锁定的资源提交。

- 节点修改或新增后同步调整 frontend/nodes/library.json 的分组与版本。两端从同一源码分别签名和验签，发布时两份节点 JSON 一起提交到 resources 分支，保留旧频道。Mac 使用 pixflow-3，Windows 正式版从 win.13 使用 pixflow-windows-1。首次上线前，频道返回 404 时使用随包快照。预览版不拉取 Windows 节点。
- 工作流修改 frontend/workflows.json 并递增版本。新版风格目录用 `python3 -B native/build_resources.py styles --styles 新目录.json`。可分别只提交对应目录文件。发布后同步 package_resources.py 的目录提交与摘要、归档签名节点快照到 native/resources，再构建客户端。
- 在「管理内置库」检查并更新。节点按整库替换，兼容修改和新增可即时生效。已有端口、后端接口或宿主能力变动须先发布兼容客户端，必要时开新频道。用户保存的工作流和图片不在发布包内。


### 本机端口

桌面宿主只监听 IPv4 回环地址。首次优先沿用旧版端口，冲突时让系统直接分配空闲端口，并在服务启动成功后把端口号写入当前配置目录的 desktop-port。重启优先复用记录。切换 Python 时，宿主保持对外监听，Python 子进程单独绑定临时端口。不要从占用旧端口的其他服务读取内容。WebView 的 IndexedDB 和 localStorage 按来源隔离，旧端口的草稿不会自动出现在另一个来源下。发生过冲突时，可在「关于 → 恢复之前的工作区」设置下次启动使用之前可用的端口，当前草稿保留。


### Mac 手动安装与在线更新

双击根目录的 `打包 Mac.command` 或运行 `make mac-setup`。脚本以已提交的 HEAD 建独立工作树，读取 VERSION 和 BUILD，在 Apple 芯片 Mac 上编译并核验应用、更新包和 DMG。需要本机已有的签名密钥、构建工具、网络及 Finder。首次运行如系统询问是否允许控制 Finder，请允许脚本布置安装窗口。结果保存在 `dist/mac-release/版本-提交-时间/`，双击运行完成后会打开目录。不会安装、上传、打标签或覆盖旧包。资源快照仅供核对，不能将整个输出目录作为发布附件上传。

仅需单独制作 DMG 时，先构建正式应用并用 `native/release.swift` 生成签名更新清单和对应的 tar.gz，再执行 `make mac-dmg`。脚本从同一份 tar.gz 生成拖拽安装镜像，校验挂载内容、复制后的文件及应用代码签名。也可以运行 `bash native/mac-dmg.sh /绝对路径/发布目录` 复用已发布的原包。制作镜像需要本机 Finder，生成前请推出同名磁盘映像。

手动下载入口指向 DMG，发布时附带同名 .dmg.sha256 文件。保留应用更新器使用的 tar.gz、SHA256SUMS.txt 和 update-darwin-arm64.json，不把更新清单指向磁盘映像。上传完成后复核公开镜像摘要和 Latest 的清单。
