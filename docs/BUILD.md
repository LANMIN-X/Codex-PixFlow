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
