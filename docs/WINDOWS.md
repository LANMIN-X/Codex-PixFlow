# Codex PixFlow · Windows x64

双击安装程序，点击「立即安装」。如使用免安装版，将 ZIP 完整解压到本机短路径，例如 C:\PixFlow。打开「Codex PixFlow.exe」，保留旁边的 Resources 文件夹。图片处理和深度推理组件随包提供。系统需有 Microsoft Edge WebView2 运行时。当前文件没有 Windows 发布者签名。

- 目标平台为 Windows 11 x64。ARM 设备需支持 x64 模拟，实际兼容性以对应版本的验收结果为准。
- 使用 Codex 时，先在 Windows 的 Codex 应用或 CLI 登录 ChatGPT。支持商店版自带的 CLI、PATH 中的 codex.exe 和默认 npm 全局安装。也可用环境变量 FLOW_CODEX 指定 codex.exe 的完整路径。用自己的 API 时，在「模型」中配置。
- 单击左上角应用图标打开 Windows 系统菜单。双击图标或点击右上角关闭按钮会收进系统托盘。再次打开程序可恢复窗口，完全退出请在托盘菜单选「退出 Codex PixFlow」。
- 安装版在安装根目录下创建 Data，与 app 并排。免安装版在 EXE 旁创建 Data。图片和动图默认保存在 Data，另选的保存位置继续生效。模型、风格、节点缓存、WebView2 草稿、日志和临时文件也都存放在 Data 内。请使用个人可写目录，无法写入时会提示并停止启动。
- 覆盖安装保留 Data。卸载时默认保留作品、依赖、工作流草稿和设置，只清理日志和临时缓存。勾选「删除生成的图片」会清理默认目录中有记录的生成图片、动图、重构原片、断点和相关记录。勾选「删除依赖」会清理下载的模型、风格和模板。两项都勾选并再次确认后，还会清除工作流草稿、浏览器数据和设置。不会按保存路径到外部目录删除作品，也不会清空整个 Data 目录。已注册的安装版首次启动且没有 Data 时，会复制对应旧版的作品、历史、模型和工作流草稿，保留原文件。旧版共享的浏览器偏好和节点缓存不会跨版本复制。免安装版不自动导入系统用户目录，移动时请退出程序并连同 Data 一起移动。外部 Codex 的登录和自身数据仍由 Codex 管理。
- 风格封面按需下载。首次画质重建时，可点击「下载并继续」安装深度模型。下载中断后可重新发起，已校验的内容会保留。画质重建使用 Depth Anything V2 Small 的 ONNX Community FP16 版本，由 ONNX Runtime 在 CPU 上运行。模型来自 https://huggingface.co/onnx-community/depth-anything-v2-small ，连接失败时尝试 hf-mirror.com 的同一版本，按固定 SHA-256 校验。许可见 Resources\native\Depth-LICENSE.txt。
- 正式版在「关于 → 检查更新」查询 Windows 独立渠道，节点库通过「管理内置库」独立更新。发现新版后点击「下载更新」，签名及文件校验通过后点击「退出并安装」，在安装窗口确认。预览版关闭应用更新。风格和工作流读取现有公开目录。MCP 在「设置」内复制配置，Windows 版暂不自动安装 CLI 和技能链接。

## 开发与测试

在工程根目录运行 `make windows` 生成 x64 预览 ZIP、校验值和对应的资源候选。构建机需要 Go、Node.js、Git、curl 和 make。预览构建使用临时测试密钥，请勿向正式频道上传这些候选。完整命令及离线检查见[构建说明](BUILD.md)。

在 Windows 上验收时，单独解压候选包，使用隔离数据目录和模拟 CLI。检查中文路径导入导出、工作流草稿恢复、MCP、深度模型、V7 拼合及中断恢复。安装器还需要分别检查安装、覆盖、卸载和数据保留。

### 离线服务验收

在 Mac 构建机的工程根目录交叉编译专用程序，保存在工程的验收目录。

```sh
(
  mkdir -p dist/qa/offline-service
  export TMPDIR="$PWD/dist/qa/offline-service" GOTOOLCHAIN=go1.27.5 GOSUMDB=sum.golang.org
  cd native && GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -o ../dist/qa/offline-service/serve.exe ./cmd/serve
)
```

将工程中的 `tests/windows/run.ps1` 和 `dist/qa/offline-service/serve.exe` 按原相对路径放到 Windows 测试目录。解压同一提交的 ZIP，在该测试目录的 PowerShell 中执行以下命令，按实际路径调整资源目录。

```powershell
.\tests\windows\run.ps1 -Resources 'C:\PixFlow\Codex PixFlow\Resources'
```

服务只监听随机分配的本机端口，本次数据写入 `dist\qa\offline-service\offline-*`。检查内容包括成品资源锁、Windows 节点频道、独立公钥、模拟账号和模型、DPAPI、中文路径、参考图转换、深度模型缺失引导、GIF、重复提交、模拟拒绝、压缩包、重启恢复和历史删除。程序仅使用内置模拟 CLI，禁止在线生图。它不启动安装器或桌面窗口，原生窗口、实际 ONNX 推理、完整 V7 拼合和升级流程需单独验收。
