<div align="center">

<img src="docs/images/app-icon.png" width="96" height="96" alt="Codex PixFlow 图标" />

# Codex PixFlow

### 在 Mac 上用 Codex 搭建图像工作流

把提示词、参考图和风格连到 ImageGen，批量生成系列图、标注局部修改，或导出分层 PSD。

<p>
  <img src="https://img.shields.io/badge/macOS-Apple%20Silicon-202429?style=flat-square&logo=apple&logoColor=white" alt="macOS · Apple Silicon" />
  <a href="https://www.python.org/downloads/macos/"><img src="https://img.shields.io/badge/Python-3.9%2B-3776AB?style=flat-square&logo=python&logoColor=white" alt="Python 3.9+" /></a>
  <a href="https://developers.openai.com/codex/cli/"><img src="https://img.shields.io/badge/Codex-CLI-168576?style=flat-square" alt="Codex CLI" /></a>
  <a href="#接入-ai-智能体"><img src="https://img.shields.io/badge/Agent-MCP%20%2B%20Skill-7259B5?style=flat-square" alt="MCP 与 Agent Skill" /></a>
</p>

<p>
  <a href="https://github.com/LANMIN-X/Codex-PixFlow/releases/download/v0.6.0/Codex-PixFlow-0.6.0-darwin-arm64.tar.gz"><img src="https://img.shields.io/badge/%E4%B8%8B%E8%BD%BD_Mac_%E7%89%88-v0.6.0-137F70?style=for-the-badge&logo=apple&logoColor=white&labelColor=181B20" width="254" alt="下载 Mac 版 v0.6.0（Apple 芯片）" /></a>
</p>

[🚀 快速开始](#快速开始) · [🖼️ 示例工作流](#示例工作流) · [🧩 节点介绍](#节点介绍) · [🤖 接入智能体](#接入-ai-智能体) · [📖 使用手册](docs/GUIDE.md) · [💬 问题反馈](https://github.com/LANMIN-X/Codex-PixFlow/issues)

<img src="docs/images/flow.webp" width="820" alt="旅行海报工作流，画面要求与复古风格连接到 ImageGen，右侧预览雪山湖畔的日落海报" />

</div>

## 快速开始

1. **安装 Mac 版**　从[最新发布页](https://github.com/LANMIN-X/Codex-PixFlow/releases/latest)下载以 `darwin-arm64.tar.gz` 结尾的安装包，解压后把 `Codex PixFlow.app` 拖入「应用程序」。当前发行包适用于 Apple 芯片 Mac。
2. **准备生图环境**　安装 [Python 3.9+](https://www.python.org/downloads/macos/) 和 [Codex CLI](https://developers.openai.com/codex/cli/)。在终端运行以下两条命令，登录时选择 ChatGPT。

   ```bash
   python3 -m pip install Pillow
   codex login
   ```

3. **生成第一张海报**　打开「工作流 → 静态生成 → 旅行海报」，把「画面要求」改成下面这段话，保留「复古旅行海报」风格。点击「运行工作流」或按 <kbd>⌘</kbd> + <kbd>Enter</kbd>，在右侧查看结果。

   > 傍晚的海边灯塔刚刚亮起。画面下方是深蓝色礁石，一艘白帆船驶过橙红色的落日。天空留出大片空白，不加文字。

> [!IMPORTANT]
> 生图需要有图像生成权限和可用额度的 ChatGPT 账号。PixFlow 通过 Codex CLI 调用生图工具，不支持单独填写 API Key。

<details>
<summary><strong>首次打开提示「Codex PixFlow 已损坏，无法打开」</strong></summary>

请先确认安装包来自[本项目发布页](https://github.com/LANMIN-X/Codex-PixFlow/releases)。在下载目录运行 `shasum -a 256 文件名`，将文件名换成实际下载的压缩包名。仅在结果与该版本发布页上的 SHA-256 一致时，才运行以下命令移除隔离标记。

```bash
xattr -d com.apple.quarantine "/Applications/Codex PixFlow.app" && open "/Applications/Codex PixFlow.app"
```

</details>

## 界面一览

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/images/gallery.webp" width="100%" alt="风格预设中的插画、版画和绘本画风" /><br />
      <strong>风格预设</strong><br />
      <sub>浏览示例，选中画风后继续修改风格词。</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/images/editor.webp" width="100%" alt="用箭头分别标出太阳和登山者，在右侧填写两条修改要求" /><br />
      <strong>图像编辑</strong><br />
      <sub>用箭头或画笔标出位置，逐处写下修改要求。</sub>
    </td>
  </tr>
</table>

## 示例工作流

应用内置 **38 个工作流模板**。想看看一组图如何共用风格，或同一份文案如何生成不同布局，可以从下面选一个示例。打开文件后点击 GitHub 的 **Download raw file**，把下载的 JSON 拖到画布上即可新建标签。

| 想做什么 | 打开示例 | 试试看 |
| --- | --- | --- |
| 画一组旅行插画 | [海岸旅行三图同风格](演示/海岸旅行三图同风格.json) | 放入三张参考图，改一次共用的绘本风格，再生成三张插画。 |
| 复绘一张照片 | [雪峰湖畔日落复绘](演示/雪峰湖畔日落复绘.json) | 分别调整画面描述和七色色卡，观察构图与配色的变化。 |
| 比较两种画风 | [山湖双海报分支与批量生成](演示/山湖双海报分支与批量生成.json) | 在版画和水彩之间切换，分别生成无字版和题字版。 |
| 设计角色动作 | [狮子老虎河马六姿势设定](演示/狮子老虎河马六姿势设定.json) | 让三个角色共用姿势参考和材质描述，分别出图。 |
| 比较界面布局 | [手机 UI](演示/手机%20UI%20播放器三种布局对照.json) · [电脑 UI](演示/电脑%20UI%20播放器三种布局对照.json) | 用同一份播放器需求对比基础生成、界面规范和智能规划。 |
| 重建画面细节 | [按比例画质重建](演示/按比例画质重建.json) | 导入静态图，预览轮廓与模糊程度，再按原图比例重建。 |
| 沿用画幅 | [只传比例生成新图](演示/只传比例生成新图.json) | 只连接「比例」端口，沿用宽高比，画面内容由新提示词决定。 |

> [!TIP]
> 只想缩放或转换图片格式时，打开「工作流 → 本地导出」，选中 PNG、JPEG 或 WebP 模板。载入图片后直接下载，无需运行生图任务。

## 节点介绍

从 **提示词 → ImageGen → 预览与保存** 开始。要给一组图统一画风，把同一个「风格预设」节点连到多个 ImageGen 的「风格」端口。

<details>
<summary><strong>展开查看全部 16 个节点及用法</strong></summary>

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
| <img src="docs/images/nodes/style.svg" width="22" align="absmiddle" alt=""> **风格迁移与提取** | 选择要提取的风格特征。勾选「配色」后可编辑七色色卡。 |
| <img src="docs/images/nodes/gen.svg" width="22" align="absmiddle" alt=""> **ImageGen** | 根据提示词生成图片或 GIF，接入「参考图」可编辑原图。 |
| <img src="docs/images/nodes/image.svg" width="22" align="absmiddle" alt=""> **图片处理** | 用箭头或画笔标注修改位置，点「应用」后接到「参考图」。 |
| <img src="docs/images/nodes/refresh.svg" width="22" align="absmiddle" alt=""> **画质重建** | 参考原图的滤镜、明暗和轮廓重建细节。比例不符时保留模型输出并提示，工作流继续运行。 |
| <img src="docs/images/nodes/image.svg" width="22" align="absmiddle" alt=""> **预览与保存** | 点击图片放大查看。导出时可另选格式和尺寸，原图保持不变。 |
| <img src="docs/images/nodes/download.svg" width="22" align="absmiddle" alt=""> **PSD 拆层** | 分析静态图中的文字、形状和图像图层，补齐素材后导出分层 PSD。 |
| <img src="docs/images/nodes/plus.svg" width="22" align="absmiddle" alt=""> **条件分支** | 从两组文本中选一组，或在 A 为空时自动使用 B。 |
| <img src="docs/images/nodes/note.svg" width="22" align="absmiddle" alt=""> **便签** | 在画布上记录思路或操作说明。无需连线，内容不参与生成。 |

</details>

## 接入 AI 智能体

在桌面版打开「设置 → AI 智能体」，选择一种方式接入，并保持 PixFlow 运行。

| 接入方式 | 操作 |
| --- | --- |
| **CLI + Skill** | 点击「安装 CLI 与技能」。安装后可用 `pixflow tabs` 列出标签，用 `pixflow inspect` 查看当前画布。 |
| **MCP** | 点击「复制 MCP 配置」，将配置合并到支持 `mcpServers` 的客户端。 |

接入后，可以把这段话发给智能体。

```text
用 PixFlow 的「旅行海报」模板新建一个标签，保留原来的画风。
把画面改成海边灯塔亮起的傍晚，检查提示词、风格和预览的连线。
告诉我改了哪些节点，留给我在画布上确认后再生成。
```

智能体编辑草稿时不会自动生图。具体配置和操作示例见[智能体接入指南](docs/GUIDE.md#接入-ai-智能体)。

## 数据与隐私

- **本机保存**　生成的图片默认保存在 `~/ImageFlow`，可在「设置」中更改。导出的工作流 JSON 可能包含上传的参考图，分享前请检查。
- **模型调用**　生图、反推提示词、提取风格和分析 PSD 图层时，相关图文会发送给 Codex，并消耗账号额度。
- **智能体权限**　接入的客户端可以读取画布图文、编辑草稿和更改设置。请只连接可信的客户端。

## 致谢

[MyGo](https://github.com/egoist/mygo) · [Basecoat](licenses/Basecoat-LICENSE.md) · [ag-psd](licenses/PSD-LICENSE.md) · [Depth Anything V2 Small](native/Depth-LICENSE.txt) · [Bootstrap Icons](licenses/Bootstrap-Icons-LICENSE.md)

风格与案例来自 [acesjohnny](https://github.com/acesjohnny/gpt-image-style-atlas)、[bthnbdk](https://github.com/bthnbdk/ai-art-style-prompts) 和 [苍何 GPT-Image2 图库](licenses/Gallery-LICENSE.md)。图片已压缩，部分提示词已改写，详见[素材来源与许可](docs/GUIDE.md#风格素材来源)。

---

<div align="center">

[使用手册](docs/GUIDE.md) · [全部示例](演示/) · [版本记录](https://github.com/LANMIN-X/Codex-PixFlow/releases) · [反馈问题](https://github.com/LANMIN-X/Codex-PixFlow/issues) · [回到顶部 ↑](#codex-pixflow)

</div>
