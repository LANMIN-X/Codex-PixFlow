<div align="center">

<img src="docs/images/app-icon.png" width="96" height="96" alt="Codex PixFlow 图标" />

# Codex PixFlow

### 用 Codex 搭建图像工作流

把提示词、参考图和风格连成工作流，可批量生图、局部重绘，或用「重构分辨率」将分块重绘的细节智能拼成大图。也支持 GIF 和分层 PSD 导出。

默认使用 Codex，也提供 [API 接入](docs/GUIDE.md#切换-api-接入)设置。目前没有可用于实测的 API，仅做过本地模拟测试，真实接口的兼容性和生图效果尚未验证。

<p>
  <img src="https://img.shields.io/badge/macOS-Apple%20Silicon-202429?style=flat-square&logo=apple&logoColor=white" alt="macOS · Apple Silicon" />
  <a href="https://developers.openai.com/codex/cli/"><img src="https://img.shields.io/badge/Codex-CLI-168576?style=flat-square" alt="Codex CLI" /></a>
  <a href="#接入-ai-智能体"><img src="https://img.shields.io/badge/Agent-MCP%20%2B%20Skill-7259B5?style=flat-square" alt="MCP 与 Agent Skill" /></a>
</p>

<p>
  <a href="https://github.com/LANMIN-X/Codex-PixFlow/releases/download/v0.6.8/Codex-PixFlow-0.6.8-darwin-arm64.dmg"><img src="https://img.shields.io/badge/%E4%B8%8B%E8%BD%BD_Mac_%E7%89%88-v0.6.8-137F70?style=for-the-badge&logo=apple&logoColor=white&labelColor=181B20" width="254" alt="下载 Mac 版 v0.6.8（Apple 芯片）" /></a>
  <a href="https://github.com/LANMIN-X/Codex-PixFlow/releases/download/v0.6.8/Codex-PixFlow-0.6.8-windows-x64-Setup.exe"><img src="https://img.shields.io/badge/Windows_x64-v0.6.8-137F70?style=for-the-badge&labelColor=181B20" alt="下载 Windows x64 版 v0.6.8" /></a>
</p>

[🔍 效果对比](#效果对比) · [🖼️ 示例工作流](#示例工作流) · [🧩 节点介绍](#节点介绍) · [🤖 接入智能体](#接入-ai-智能体) · [📖 使用手册](docs/GUIDE.md) · [💬 问题反馈](https://github.com/LANMIN-X/Codex-PixFlow/issues)

<img src="docs/images/flow.webp" width="820" alt="旅行海报工作流，画面要求与复古风格连接到 ImageGen，右侧预览雪山湖畔的日落海报" />

</div>

[Mac 与 Windows 构建说明](docs/BUILD.md) · [Windows x64 使用说明](docs/WINDOWS.md)

<a name="快速开始"></a>

> [!IMPORTANT]
> Mac 版请双击下载的 DMG，将 Codex PixFlow 拖到「应用程序」，推出磁盘映像后从「应用程序」打开。已安装的用户可在「关于」中检查更新。Windows 版请运行安装程序，或完整解压 ZIP 后打开 `Codex PixFlow.exe`。请将程序放在个人可写目录中。两个平台均无需安装 Python。
>
> 使用默认的 Codex 接入时，用 `codex login` 登录有生图权限和可用额度的 ChatGPT 账号。此模式不支持只用 API Key 登录。
>
> 首次打开若提示 **「已损坏，无法打开」**，确认安装包的 SHA-256 与[发布页](https://github.com/LANMIN-X/Codex-PixFlow/releases)一致后，在终端运行以下命令。
>
> ```bash
> xattr -d com.apple.quarantine "/Applications/Codex PixFlow.app" &&
>   open "/Applications/Codex PixFlow.app"
> ```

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

## 效果对比

<table>
  <tr>
    <td align="center" width="50%">
      <a href="docs/images/resolution-reconstruction-comparison.gif"><img src="docs/images/resolution-reconstruction-comparison.gif" width="100%" alt="重构分辨率动画对比：分割线移动时呈现发丝、织纹和肤质的变化" /></a><br />
      <strong>重构分辨率</strong><br />
      <sub>放大发丝与织纹</sub>
    </td>
    <td align="center" width="50%">
      <a href="docs/images/quality-rebuild-comparison.gif"><img src="docs/images/quality-rebuild-comparison.gif" width="100%" alt="画质重建动画对比：分割线移动时呈现火焰、浪花和暗部细节的变化" /></a><br />
      <strong>画质重建</strong><br />
      <sub>对比火焰与浪花</sub>
    </td>
  </tr>
</table>

[高像素合成演示（原尺寸图片）](https://drive.google.com/drive/folders/1MEpYBWmmrg8OLe7bVe5_cPN6XfPzKTIV?usp=sharing) · 原图体积较大，存放于 Google Drive。

## 本地图像处理

图片导入、GIF 合成和分块拼合由桌面应用直接处理。首次使用「画质重建」时，请按提示下载深度模型。模型会保存在本机，后续可复用。在线生图仍需登录 Codex 或配置 API。

## 内置库与风格预设

节点库和工作流库随应用安装，也可在「关于 → 内置库」中检查更新。风格预设首次手动下载，共 250 项；封面来自对应的原始案例，下载后可离线使用。深度模型仍为可选下载。

## 示例工作流

在应用左侧「工作流」直接打开 **26 个内置通用模板**。其中「UI 界面设计」含桌面设计图、移动端设计图、仅用提示词复刻和保留参考图复刻。下表是额外的可下载示例：打开文件后点击 GitHub 的 **Download raw file**，把 JSON 拖到画布上即可打开。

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
> 只想缩放或转换图片格式时，把「加载图片」连到「预览与保存」，在导出设置选择 PNG、JPEG 或 WebP。载入图片后直接下载，无需运行生图任务。

## 节点介绍

从 **提示词 → ImageGen → 预览与保存** 开始。要给一组图统一画风，把同一个「风格预设」节点连到多个 ImageGen 的「风格」端口。

| 节点 | 用法 |
| :--- | :--- |
| **加载图片** | 导入图片，查看尺寸。「图片」传画面，「比例」只传宽高比。 |
| **批量图片** | 直连 ImageGen 的「参考图」时，输入位置跟随生成器的张数（最多 8 张），每轮使用对应位置的一张。 |
| **最近生成** | 复用最近 1–5 张图。按时间顺序反推，预览显示最新一张。 |
| **提示词** | 写下主体、动作和场景，可补充正向和反向提示词。 |
| **提示词列表** | 最多 8 条。每行可单独接参考图，共用图接到 ImageGen。 |
| **反推提示词** | 从图片提取角色、构图或风格描述，输出可编辑的文字。 |
| **合并文本** | 按 A、B 的顺序拼接多段文字，可用换行、逗号或空格分隔。 |
| **风格预设** | 首次使用时在「关于 → 管理内置库」下载 250 项风格和封面。点卡片填入可编辑风格词，封面不参与生图。 |
| **风格迁移与提取** | 选择要提取的风格特征。勾选「配色」后可编辑七色色卡。 |
| **ImageGen** | 根据提示词生成图片或 GIF，接入「参考图」可编辑原图。 |
| **图片处理** | 用箭头或画笔标注修改位置，点「应用」后接到「参考图」。 |
| **画质重建** | 参考原图的滤镜、明暗和轮廓重建细节。比例不符时保留模型输出并提示，工作流继续运行。 |
| **重构分辨率** | 把静态图分块重绘，用 V7 智能拼接为大图。虚焦保护默认开启，可关闭。 |
| **预览与保存** | 点击图片放大查看。导出时可另选格式和尺寸，原图保持不变。 |
| **PSD 拆层** | 分析静态图中的文字、形状和图像图层，补齐素材后导出分层 PSD。 |
| **条件分支** | 从两组文本中选一组，或在 A 为空时自动使用 B。 |
| **便签** | 在画布上记录思路或操作说明。无需连线，内容不参与生成。 |

### 重构分辨率

1. 在画布空白处按 **A** 或双击添加节点，连接「加载图片 → 重构分辨率 → 预览与保存」。
2. 导入一张静态图，选分块数，点击「重绘并拼合」。确认框会显示 Codex 调用上限：各块先调用一次，和邻块对不上的块最多再试两次。
3. 预览随回图逐块补齐，拼合后自动显示成图和实际尺寸。打开大图可点「查看接缝」，标出相邻块的融合区域；默认关闭，不会写进导出的图片。

成图按回片的实际细节和重叠范围拼合，不是把原图直接拉大。尺寸或块数不合适，会在生图前提示；实际回片不合要求时会停下并保留原片，不会改用旧算法。更多细节见[使用手册](docs/GUIDE.md#重构分辨率)。

## 接入 AI 智能体

在桌面版打开「设置 → AI 智能体」，选择一种方式接入，并保持 PixFlow 运行。

| 接入方式 | 操作 |
| --- | --- |
| **CLI + Skill** | 点击「安装 CLI 与技能」。安装后可用 `pixflow tabs` 列出标签，用 `pixflow inspect` 查看当前画布。 |
| **MCP** | 点击「复制 MCP 配置」，将配置合并到支持 `mcpServers` 的客户端。 |

接入后，可以把这段话发给智能体。

```text
用 PixFlow 的「文生图」模板新建一个标签，保留原来的画风。
把画面改成海边灯塔亮起的傍晚，检查提示词、风格和预览的连线。
告诉我改了哪些节点，留给我在画布上确认后再生成。
```

智能体编辑草稿时不会自动生图。具体配置和操作示例见[智能体接入指南](docs/GUIDE.md#接入-ai-智能体)。

## 数据与隐私

- **本机保存**　生成的图片默认保存在 `~/ImageFlow`，可在「设置」中更改。导出的工作流 JSON 可能包含上传的参考图，分享前请检查。
- **模型调用**　生图、反推提示词、提取风格和分析 PSD 图层时，相关图文会发送给当前选择的服务。Codex 接入消耗账号额度；API 接入由对应服务单独计费。
- **智能体权限**　接入的客户端可以读取画布图文、编辑草稿和更改设置。请只连接可信的客户端。

## 致谢

社区：[LINUX DO](https://linux.do/)

[MyGo](https://github.com/egoist/mygo) · [Basecoat](licenses/Basecoat-LICENSE.md) · [ag-psd](licenses/PSD-LICENSE.md) · [Depth Anything V2 Small](native/Depth-LICENSE.txt) · [Bootstrap Icons](licenses/Bootstrap-Icons-LICENSE.md)

现行风格库参考 [VaneAi888](https://github.com/VaneAi888/vane-gpt-image-skills)、[xianyu110](https://github.com/xianyu110/awesome-gpt-images-2.6) 和 [ai-boost](https://github.com/ai-boost/awesome-image-video-prompts)。风格词和案例索引单独下载。封面从对应的原始公开地址下载并缓存到本机，不由 PixFlow 转载或随安装包分发。旧版风格库的来源也保留在[素材来源与许可](docs/GUIDE.md#风格素材来源)。

---

<div align="center">

[使用手册](docs/GUIDE.md) · [全部示例](演示/) · [版本记录](https://github.com/LANMIN-X/Codex-PixFlow/releases) · [反馈问题](https://github.com/LANMIN-X/Codex-PixFlow/issues) · [回到顶部 ↑](#codex-pixflow)

</div>
