<h1 align="center">Codex PixFlow</h1>

<p align="center">把提示词、参考图和风格连成工作流，用 Codex 生成、编辑和批量导出图片。</p>

<p align="center">
  <a href="https://github.com/LANMIN-X/Codex-PixFlow/releases/latest">下载 Mac 版</a>　/　<a href="#快速开始">快速开始</a>　/　<a href="#示例工作流">示例工作流</a>　/　<a href="GUIDE.md">使用手册</a>　/　<a href="#macos-桌面版">macOS 桌面版</a>
</p>

![雪山日出旅行海报工作流，画面要求和复古旅行海报风格连接到生成器，右侧为内置示例图](docs/images/flow.webp)

从一张旅行海报开始。把「雪山日出」换成「海边灯塔」，保留原来的风格节点，就能沿用同一套配色和笔触。要做一组海报，可以在提示词列表里为每一行连接不同的参考图。

| 风格预设 | 局部重绘 |
| :---: | :---: |
| [![风格库中的水墨、木版年画和剪纸等预设](docs/images/gallery.webp)](docs/images/gallery.webp) | [![在海报上用两支箭头分别标注太阳和登山者的修改要求](docs/images/editor.webp)](docs/images/editor.webp) |
| 选取风格后，仍可修改提示词 | 用箭头或画笔标出位置，逐处写下修改要求 |

## 快速开始

准备 Python 3.9 或更新版本、Node.js 和 npm。生成图片需要通过 ChatGPT 登录 Codex CLI，账号需有可用的生图权限和额度。

```bash
git clone https://github.com/LANMIN-X/Codex-PixFlow.git
cd Codex-PixFlow
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install Pillow
npm install -g @openai/codex@latest
codex login
python3 server.py
```

浏览器会打开 [本地工作台](http://127.0.0.1:7856)。在「雪山日出旅行海报」里修改画面要求，点击右上角的 **运行工作流**。右侧初始图片是示例，生成完成后会显示你的结果。按 `Ctrl+C` 停止服务。

> 工作台在本机运行。生成或分析时，相关提示词和图片会发送给 Codex。图片默认保存在 `~/ImageFlow`，可在「设置」中更改。分享工作流前，请检查 JSON 中包含的参考图和文字。

## 示例工作流

把 [演示目录](演示) 中的 JSON 拖入画布即可打开。导入后可先查看节点和连线，点击运行才会提交任务。

| 想做什么 | 打开这个示例 |
| --- | --- |
| 三条提示词各配一张参考图，共用一种画风 | [海岸旅行三图同风格](演示/海岸旅行三图同风格.json) |
| 从图片提取描述与配色，再按原构图重绘 | [雪峰湖畔日落复绘](演示/雪峰湖畔日落复绘.json) |
| 对比基础生成、界面规范和智能规划 | [手机 UI 播放器](演示/手机%20UI%20播放器三种布局对照.json) |
| 按原图比例重建细节 | [按比例画质重建](演示/按比例画质重建.json) |

更多用法见 [使用手册](GUIDE.md)，包括文案与排版、GIF 动图、PSD 拆层和批量导出。构图比例用于指导生成，模型返回的像素尺寸可能不同。

## macOS 桌面版

在 [GitHub Releases](https://github.com/LANMIN-X/Codex-PixFlow/releases/latest) 下载 Apple Silicon 版 `.tar.gz`，解压后将应用放入「应用程序」。需要本机安装 Python、Pillow 和已登录的 Codex CLI。桌面版使用系统路径里的 Python，请确保该环境能导入 Pillow。当前构建采用本机签名，未经 Apple 公证。

**应用更新**　启动时检查稳定版，也可以在「关于」里手动检查。确认下载后，应用会验证 Ed25519 签名，退出时安装。浏览器版从源码运行，使用 `git pull --ff-only` 更新并重启服务。

**风格预设**　预设词与缩略图由 [presets 分支](https://github.com/LANMIN-X/Codex-PixFlow/tree/presets) 独立发布。首次使用需要联网，之后优先读取本地缓存。风格库右上角可以手动刷新。已保存的节点保留原有提示词。

### 从源码构建

完成上面的环境准备后，退出浏览器版服务。构建需要 Go、Swift 编译器、macOS 14 或更新的 SDK 和签名工具。构建脚本使用 Go 1.27.5，并将画质重建所需的 Core ML 模型编入应用。

```bash
bash native/build.sh
open "Codex PixFlow.app"
```

也可以双击 `Start.command`，首次运行会自动构建。修改源码后请重新执行构建脚本。

## 开发与测试

```bash
node test_graph.cjs
python3 test_catalog.py
python3 test_server.py
```

测试使用本地模拟的 Codex CLI，不消耗生成额度。提交问题时，请附上复现步骤和脱敏后的工作流。

## 致谢

桌面版使用 [MyGo](https://github.com/egoist/mygo)，界面使用 [Basecoat](Basecoat-LICENSE.md)，PSD 导出使用 [ag-psd](PSD-LICENSE.md)，画质重建使用 [Depth Anything V2 Small](native/Depth-LICENSE.txt)。

风格示例来自 [GPT Image Style Atlas](https://github.com/acesjohnny/gpt-image-style-atlas) 和 [AI Art Style Prompt Library](https://github.com/bthnbdk/ai-art-style-prompts)，模板与案例来自 [苍何 GPT-Image2 图库](Gallery-LICENSE.md)。图片经过压缩，部分描述经过改写，详见[素材来源与许可](GUIDE.md#风格素材来源)。
