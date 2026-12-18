<h1 align="center">
  <img src="docs/images/app-icon.png" width="56" height="56" align="absmiddle" alt="">
  Codex PixFlow
</h1>

<p align="center">在画布上连接提示词、参考图和风格，用 Codex 批量出图、局部重绘或导出分层 PSD。</p>

<p align="center">
  <a href="https://github.com/LANMIN-X/Codex-PixFlow/releases/latest"><strong>下载 Mac 版</strong></a>　<a href="#快速开始">快速开始</a>　<a href="#节点介绍">节点介绍</a>　<a href="#示例工作流">示例</a>　<a href="docs/GUIDE.md#接入-ai-智能体">接入 MCP</a>
</p>

![旅行海报工作流](docs/images/flow.webp)

| 选择风格预设 | 标注局部修改 |
| :---: | :---: |
| ![在风格库里浏览不同画风](docs/images/gallery.webp) | ![用箭头分别标注太阳和登山者的修改要求](docs/images/editor.webp) |

## 快速开始

1. **安装应用**　从[发布页](https://github.com/LANMIN-X/Codex-PixFlow/releases/latest)下载 Apple 芯片 Mac 版（`darwin-arm64.tar.gz`），解压后拖到「应用程序」。
2. **登录 Codex**　安装 [Python 3.9+](https://www.python.org/downloads/macos/) 和 [Codex CLI](https://developers.openai.com/codex/cli/)，在终端依次运行 `python3 -m pip install Pillow` 和 `codex login`，登录支持生图的账号。
3. **生成第一张图**　在「工作流」中打开「旅行海报」，把「画面要求」改成「海边灯塔」，点击「运行工作流」。

图片默认保存在 `~/ImageFlow`，可在「设置」中更改。生成和反推时，相关提示词和图片会发送给 Codex。

<details>
<summary><strong>提示「Codex PixFlow 已损坏，无法打开」</strong></summary>

仅在确认安装包来自[官方发布页](https://github.com/LANMIN-X/Codex-PixFlow/releases)且 SHA-256 一致后，在终端运行以下命令移除应用的隔离标记。

```bash
xattr -d com.apple.quarantine "/Applications/Codex PixFlow.app" && open "/Applications/Codex PixFlow.app"
```

</details>

## 节点介绍

先连接 **提示词 → ImageGen → 预览与保存**。想统一画风，再把「风格预设」接到 ImageGen。

| 节点 | 用法 |
| :--- | :--- |
| <img src="docs/images/nodes/image.svg" width="22" align="absmiddle" alt=""> **加载图片** | 导入图片，查看尺寸。「图片」传画面，「比例」只传宽高比。 |
| <img src="docs/images/nodes/image.svg" width="22" align="absmiddle" alt=""> **批量图片** | 最多载入 8 张图。直连 ImageGen 的「参考图」，每轮按顺序使用一张。 |
| <img src="docs/images/nodes/clock.svg" width="22" align="absmiddle" alt=""> **最近生成** | 复用最近 1–5 张图。按时间顺序反推，预览显示最新一张。 |
| <img src="docs/images/nodes/text.svg" width="22" align="absmiddle" alt=""> **提示词** | 写下主体、动作和场景，可补充正向和反向提示词。 |
| <img src="docs/images/nodes/text.svg" width="22" align="absmiddle" alt=""> **提示词列表** | 最多 8 条。每行可单独接参考图，共用图接到 ImageGen。 |
| <img src="docs/images/nodes/text.svg" width="22" align="absmiddle" alt=""> **反推提示词** | 从图片提取角色、构图或风格描述，输出可编辑的文字。 |
| <img src="docs/images/nodes/plus.svg" width="22" align="absmiddle" alt=""> **合并文本** | 按 A、B 的顺序拼接多段文字，可用换行、逗号或空格分隔。 |
| <img src="docs/images/nodes/style.svg" width="22" align="absmiddle" alt=""> **风格预设** | 选好画风后接到 ImageGen 的「风格」。示例图仅供预览。 |
| <img src="docs/images/nodes/style.svg" width="22" align="absmiddle" alt=""> **风格迁移与提取** | 提取画风和七色色卡。勾选「媒介」可区分 2D 插画与 3D 渲染。 |
| <img src="docs/images/nodes/gen.svg" width="22" align="absmiddle" alt=""> **ImageGen** | 根据提示词生成图片或 GIF，接入「参考图」可编辑原图。 |
| <img src="docs/images/nodes/image.svg" width="22" align="absmiddle" alt=""> **图片处理** | 用箭头或画笔标注修改位置，点「应用」后接到「参考图」。 |
| <img src="docs/images/nodes/refresh.svg" width="22" align="absmiddle" alt=""> **画质重建** | 参考原图的滤镜、明暗和轮廓重建细节。比例不符时提示并保存原图，工作流继续运行。 |
| <img src="docs/images/nodes/image.svg" width="22" align="absmiddle" alt=""> **预览与保存** | 点击图片放大查看。导出时可另选格式和尺寸，原图保持不变。 |
| <img src="docs/images/nodes/download.svg" width="22" align="absmiddle" alt=""> **PSD 拆层** | 分析静态图中的文字、形状和图像图层，补齐素材后导出分层 PSD。 |
| <img src="docs/images/nodes/plus.svg" width="22" align="absmiddle" alt=""> **条件分支** | 从两组文本中选一组，或在 A 为空时自动使用 B。 |
| <img src="docs/images/nodes/note.svg" width="22" align="absmiddle" alt=""> **便签** | 在画布上记录思路或操作说明。无需连线，内容不参与生成。 |

[查看完整使用手册 →](docs/GUIDE.md)

## 示例工作流

下载示例 JSON，拖入画布即可打开。

| 示例 | 适合用来学习 |
| :--- | :--- |
| [海岸旅行三图同风格](演示/海岸旅行三图同风格.json) | 给三条提示词分别连接参考图，共用一种画风。 |
| [雪峰湖畔日落复绘](演示/雪峰湖畔日落复绘.json) | 从原图提取描述和配色，再按原构图重绘。 |
| [手机 UI 布局对比](演示/手机%20UI%20播放器三种布局对照.json) | 对比基础生成、界面规范和智能规划的效果。 |
| [按比例画质重建](演示/按比例画质重建.json) | 保留画幅，重建图片细节。 |
| [只传比例生成新图](演示/只传比例生成新图.json) | 让新图沿用重建结果的宽高比，不传递图片内容。 |

## 致谢

[MyGo](https://github.com/egoist/mygo)　/　[Basecoat](licenses/Basecoat-LICENSE.md)　/　[ag-psd](licenses/PSD-LICENSE.md)　/　[Depth Anything V2 Small](native/Depth-LICENSE.txt)　/　[Bootstrap Icons](licenses/Bootstrap-Icons-LICENSE.md)

风格与案例来自 [acesjohnny](https://github.com/acesjohnny/gpt-image-style-atlas)、[bthnbdk](https://github.com/bthnbdk/ai-art-style-prompts) 和 [苍何 GPT-Image2 图库](licenses/Gallery-LICENSE.md)。图片已压缩，部分提示词已改写，详见[素材来源与许可](docs/GUIDE.md#风格素材来源)。
