<h1 align="center">Codex PixFlow</h1>

<p align="center">把提示词、参考图和风格连成工作流，用 Codex 生成、编辑和批量导出图片。</p>

<p align="center">
  <a href="https://github.com/LANMIN-X/Codex-PixFlow/releases/latest">下载 Mac 版</a>　/　<a href="#快速开始">快速开始</a>　/　<a href="#示例工作流">示例工作流</a>　/　<a href="docs/GUIDE.md">使用手册</a>　/　<a href="#首次打开遇到提示">打不开应用</a>
</p>

![雪山日出旅行海报工作流，画面要求和复古旅行海报风格连接到生成器，右侧为内置示例图](docs/images/flow.webp)

从一张旅行海报开始。把「雪山日出」换成「海边灯塔」，保留原来的风格节点，就能沿用同一套配色和笔触。要做一组海报，可以在提示词列表里为每一行连接不同的参考图。

| 风格预设 | 局部重绘 |
| :---: | :---: |
| [![风格库中的水墨、木版年画和剪纸等预设](docs/images/gallery.webp)](docs/images/gallery.webp) | [![在海报上用两支箭头分别标注太阳和登山者的修改要求](docs/images/editor.webp)](docs/images/editor.webp) |
| 选取风格后，仍可修改提示词 | 用箭头或画笔标出位置，逐处写下修改要求 |

## 可以用它做什么

- **批量出图**　给提示词列表的每一行连接不同的参考图，共用一个风格节点，一次生成整组图片。
- **沿用原图设计**　从图里提取配色、角色或文字排版，按需连接到生成器。只想改局部时，可以直接在图上标注。
- **继续编辑**　把画面拆层导出为 PSD，或把分帧图合成 GIF。做画质重建时，构图比例自动跟随原图。

## 快速开始

目前提供 **Apple 芯片 Mac** 版。点击屏幕左上角的苹果菜单 →「关于本机」，可查看芯片型号。

1. 从 [最新版本](https://github.com/LANMIN-X/Codex-PixFlow/releases/latest) 的 **Assets** 下载文件名以 `darwin-arm64.tar.gz` 结尾的安装包。双击解压，将 **Codex PixFlow.app** 拖到「应用程序」。
2. 准备 [Python 3.9 或更新版本](https://www.python.org/downloads/macos/) 和 [Codex CLI](https://developers.openai.com/codex/cli/)。在「终端」运行 `codex login`，选择 ChatGPT 登录。账号需要有图片生成权限和可用额度。
3. 在「终端」运行 `python3 -m pip install Pillow`，启用参考图处理、画质重建和本地动图合成。已装好 Pillow 的用户可以跳过。
4. 首次打开 Codex PixFlow，点击「立即更新」下载风格预设。深度模型可留到首次画质重建时再下载。若选择「稍后更新」，可在「关于」里点击「继续更新内置库」。
5. 点击「进入画布」，在「雪山日出旅行海报」的「画面要求」里输入自己的主题，点击右上角 **运行工作流**。右侧初始图片是示例，完成后会换成你的结果。

图片默认保存到 `~/ImageFlow`。在「设置」中点击文件夹图标可打开目录，点击「浏览」可更改保存位置。

> 工作台在本机运行。生成或分析时，相关提示词和图片会发送给 Codex。分享工作流前，请检查 JSON 中的参考图和文字。

## 首次打开遇到提示

Mac 版采用本地临时签名，尚未通过 Apple 开发者 ID 签名和公证。请先确认安装包来自本项目的 [GitHub Releases](https://github.com/LANMIN-X/Codex-PixFlow/releases)。

**提示「无法验证开发者」或「Apple 无法检查是否包含恶意软件」**

尝试打开一次后，前往「系统设置」→「隐私与安全性」，在「安全性」中找到 Codex PixFlow，确认来源可信后点击「仍要打开」，再点「打开」。[查看 Apple 的说明](https://support.apple.com/zh-cn/guide/mac-help/mh40616/mac)

<details>
<summary><strong>提示「Codex PixFlow 已损坏，无法打开」</strong></summary>

这个提示也可能意味着文件真的损坏或被改动。先删除可疑副本，从官方发布页重新下载。若系统提示「将损坏你的电脑」或检测到恶意软件，请停止安装。[了解不同的 macOS 安全提示](https://support.apple.com/zh-cn/102445)

以 **0.5.0** 为例，假设压缩包在「下载」目录，在「终端」核对原始压缩包的 SHA-256。

```bash
shasum -a 256 "$HOME/Downloads/Codex-PixFlow-0.5.0-darwin-arm64.tar.gz"
```

请将结果与[对应版本发布页](https://github.com/LANMIN-X/Codex-PixFlow/releases)列出的 SHA-256 逐位核对。数值不一致或无法确认时请停止。

将已核对的压缩包重新解压，把应用移到「应用程序」，检查应用完整性。

```bash
codesign --verify --deep --strict --verbose=2 "/Applications/Codex PixFlow.app"
```

若校验报错，请停止安装。仅当以上两项校验均通过、你信任来源且仍遇到「已损坏」提示时，才可用以下命令移除这一个应用的下载隔离标记并打开。此操作会跳过该应用的首次下载检查。

```bash
xattr -d com.apple.quarantine "/Applications/Codex PixFlow.app" && open "/Applications/Codex PixFlow.app"
```

</details>

## 示例工作流

在「工作流」面板的 **内置工作流** 下搜索模板，点击名称即可在新标签中打开。需要上传的素材数量会显示在模板右侧。

打开下方示例链接，点击 GitHub 文件页右上角的「Download raw file」下载 JSON，再把文件拖入画布。导入后可先查看节点和连线，点击运行才会提交任务。

| 想做什么 | 打开这个示例 |
| --- | --- |
| 三条提示词各配一张参考图，共用一种画风 | [海岸旅行三图同风格](演示/海岸旅行三图同风格.json) |
| 从图片提取描述与配色，再按原构图重绘 | [雪峰湖畔日落复绘](演示/雪峰湖畔日落复绘.json) |
| 对比基础生成、界面规范和智能规划 | [手机 UI 播放器](演示/手机%20UI%20播放器三种布局对照.json) |
| 按原图比例重建细节 | [按比例画质重建](演示/按比例画质重建.json) |

更多用法见 [使用手册](docs/GUIDE.md)，包括文案与排版、GIF 动图、PSD 拆层和批量导出。构图比例用于指导生成，模型返回的像素尺寸可能不同。

## 在线更新

- **节点库**　应用内置 16 种节点。打开「关于」检查内置库更新，等画布任务结束后即可整包更新，无需重启。签名或端口兼容性检查失败时保留原版。
- **应用**　打开「关于」查看版本。有新版本时点击「立即更新」，下载并校验完成后点击「重启并更新」。请先等正在运行的任务完成。
- **工作流**　应用自带 38 个模板，离线也能打开。发现新内容时，点击「工作流」中的「热更新」即可使用新版模板，无需重启。已打开和保存的工作流保持不变。
- **风格预设**　首次下载会同时缓存提示词和预览图，之后可离线浏览。在「关于」的「内置库」旁点击刷新，可一次检查并更新风格预设和工作流模板，无需重启。
- **画质重建**　若本机没有深度模型，点击「下载并继续」下载约 50 MB 的模型，安装后自动继续重建。缓存后可离线完成深度估计，Codex 生成图片仍需联网。

## 致谢

桌面版使用 [MyGo](https://github.com/egoist/mygo)，界面使用 [Basecoat](licenses/Basecoat-LICENSE.md)，PSD 导出使用 [ag-psd](licenses/PSD-LICENSE.md)，画质重建使用 [Depth Anything V2 Small](native/Depth-LICENSE.txt)。

风格示例来自 [GPT Image Style Atlas](https://github.com/acesjohnny/gpt-image-style-atlas) 和 [AI Art Style Prompt Library](https://github.com/bthnbdk/ai-art-style-prompts)，模板与案例来自 [苍何 GPT-Image2 图库](licenses/Gallery-LICENSE.md)。图片经过压缩，部分描述经过改写，详见[素材来源与许可](docs/GUIDE.md#风格素材来源)。
