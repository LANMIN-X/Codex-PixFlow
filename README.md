<h1 align="center">Codex PixFlow</h1>

<p align="center">把提示词、参考图和风格连成工作流，用 Codex 批量生成和编辑图片。</p>

<p align="center">
  <a href="https://github.com/LANMIN-X/Codex-PixFlow/releases/latest">下载 Mac 版</a>　/　<a href="#快速开始">快速开始</a>　/　<a href="#节点介绍">节点介绍</a>　/　<a href="#示例工作流">示例工作流</a>　/　<a href="docs/GUIDE.md">使用手册</a>
</p>

![雪山日出旅行海报工作流](docs/images/flow.webp)

| 风格预设 | 局部重绘 |
| :---: | :---: |
| ![风格库](docs/images/gallery.webp) | ![标注局部修改要求](docs/images/editor.webp) |

## 快速开始

1. 从[发布页](https://github.com/LANMIN-X/Codex-PixFlow/releases/latest)下载 **Apple 芯片 Mac** 版（`darwin-arm64.tar.gz`），解压后将应用拖到「应用程序」。
2. 安装 [Python 3.9+](https://www.python.org/downloads/macos/) 和 [Codex CLI](https://developers.openai.com/codex/cli/)，在终端依次运行 `python3 -m pip install Pillow` 和 `codex login`，登录支持生图的账号。
3. 打开应用，在「工作流」中选择模板，修改提示词，点击「运行工作流」。

图片默认保存到 `~/ImageFlow`，可在「设置」中更改。生成和反推时，相关提示词和图片会发送给 Codex。

**提示「Codex PixFlow 已损坏，无法打开」**

仅在确认安装包来自[官方发布页](https://github.com/LANMIN-X/Codex-PixFlow/releases)且 SHA-256 一致后，在终端运行以下命令移除应用的隔离标记。

```bash
xattr -d com.apple.quarantine "/Applications/Codex PixFlow.app" && open "/Applications/Codex PixFlow.app"
```

## 节点介绍

| 节点 | 用法 |
| --- | --- |
| 加载图片、批量图片、最近生成 | 导入单张或多张图片，也可复用生成结果。只想沿用画幅时，连接「比例」。 |
| 提示词、提示词列表 | 描述一张图，或按行批量生成。每行可单独连接参考图。 |
| 反推提示词、合并文本 | 从图片提取画面描述，再与自己的提示词合并。 |
| 风格预设、风格迁移与提取 | 选用预设，或从图片提取风格和配色，连接到 ImageGen 的「风格」。 |
| ImageGen | 根据提示词生成图片。接入「参考图」可编辑原图。 |
| 图片处理、画质重建 | 标注局部修改区域，或按原图比例重建细节。 |
| 预览与保存、PSD 拆层 | 查看并保存结果，或将图片拆成可编辑的 PSD 图层。 |
| 条件分支、便签 | 在两组文本中选择一路输出。便签只作记录，不参与生成。 |

## 示例工作流

下载示例 JSON，拖入画布即可打开。

[三张参考图统一画风](演示/海岸旅行三图同风格.json)　/　[原图复绘](演示/雪峰湖畔日落复绘.json)　/　[手机 UI 布局对比](演示/手机%20UI%20播放器三种布局对照.json)　/　[画质重建](演示/按比例画质重建.json)

## 致谢

[MyGo](https://github.com/egoist/mygo)　/　[Basecoat](licenses/Basecoat-LICENSE.md)　/　[ag-psd](licenses/PSD-LICENSE.md)　/　[Depth Anything V2 Small](native/Depth-LICENSE.txt)　/　[Bootstrap Icons](licenses/Bootstrap-Icons-LICENSE.md)

风格与案例来自 [acesjohnny](https://github.com/acesjohnny/gpt-image-style-atlas)、[bthnbdk](https://github.com/bthnbdk/ai-art-style-prompts) 和 [苍何 GPT-Image2 图库](licenses/Gallery-LICENSE.md)。图片已压缩，部分提示词已改写，详见[素材来源与许可](docs/GUIDE.md#风格素材来源)。
