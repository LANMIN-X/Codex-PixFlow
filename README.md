# Codex PixFlow Resources

[Codex PixFlow](https://github.com/LANMIN-X/Codex-PixFlow) 从此分支检查和下载资源。请使用 0.5.2 或更新版本，在「关于」中查看可用更新。

| 资源 | 文件 | 更新方式 |
| --- | --- | --- |
| 节点库 | [nodes.json](nodes.json) | 修改主分支 `frontend/nodes/` 的定义并递增 `library.json` 版本，运行 `python3 -m backend.node_library`，发布签名后的 `dist/nodes/nodes.json`。 |
| 工作流 | [新版工作流](workflows-pixflow-general-2.json)、[旧版工作流](workflows.json) | 按客户端支持的目录更新，只影响新打开的模板。 |
| 新版风格预设 | [style-catalog-pixflow-3.json](style-catalog-pixflow-3.json) | 在支持此目录的应用里手动下载。风格词、案例来源和封面校验值在目录中，原图从各自的公开定版仓库读取。 |
| 旧版风格预设 | [catalog.json](catalog.json)、[styles](styles) | 0.5.2–0.6.0 仍直接读取这一目录。保留这些 WebP 原有的地址和署名。 |

## 新版风格素材来源

新版 250 项使用重新撰写的风格描述。目录不会托管或转发第三方图片，不含完整案例提示词；每个条目保留案例出处。用户主动下载时，应用按清单从定版原始地址取回公开预览，核对后才缓存。组图在本机分格，封面不作为生图参考。

- [VaneAi888（153 项）](https://github.com/VaneAi888/vane-gpt-image-skills/tree/82cce89548afd91367e8a5286a2e37495ee27824)：原预览、红包样式组图、动画表情和宠物写真。项目的 MIT 许可不等同于示例图片或第三方角色的使用授权。
- [xianyu110（23 项）](https://github.com/xianyu110/awesome-gpt-images-2.6/tree/a17dfec89e1ef8e1c15c67405fc606bff422f3b6/docs/gallery)：静态画廊的对应原预览。
- [ai-boost（74 项）](https://github.com/ai-boost/awesome-image-video-prompts/tree/093bb86151b692b9801a3261c01342bd22c38080/pages/zh)：中文图像目录的对应原预览。

各图片、人物及品牌不另行授权。出现源文件无法读取时不以其他风格或示意图替代。

## 旧版风格素材来源

「风格预设」可切换原有风格、提示词模板、案例。模板和案例可查看全文及出处，应用后在风格节点中修改占位符，提示词节点填写主体。示例仅供预览，不会上传。需要参考图时请另行连接图片。

新增 [苍何 GPT-Image2 图库](https://gpt-image2.canghe.ai/#templates) 的 546 个案例及[模板文档](https://github.com/freestylefly/awesome-gpt-image-2/blob/a6a9f3f1b2c72b19dc34f7bacf0f275035aadf54/docs/templates.md)的 47 个文本与 JSON 模板，按 13 类整理。缩略图经过压缩，模板使用相关案例配图。项目 © 2026 freestylefly，见 [MIT 许可](Gallery-LICENSE.md)。案例署名与来源见各条详情，签名系列另参考 [@liyue_ai](https://x.com/liyue_ai) 和 [签名提示词](https://github.com/zaizhi-1112/ai-image-extension-playbook/blob/main/signature-image-prompts-gpt-image-2.md)，企业画册参考 [@MrLarus](https://x.com/MrLarus/status/2056974720893939950)。第三方作品权利归原作者，商用前需确认授权。

001–116 的示例图与风格参考来自 acesjohnny 的 [GPT Image Style Atlas](https://github.com/acesjohnny/gpt-image-style-atlas/tree/6a7e4ecae36eb4a9bbe667f7c725072450736ad2/styles)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。示例图已缩小压缩。风格说明已用中文改写，部分名称已调整，去除了固定题材、主体和构图限制。图中展示的是原作者的示例，实际输出会因提示词和模型而变化。分发项目时请保留出处与许可，以及 catalog.json 和 styles 目录。

117–176 的示例图和风格参考来自 © 2026 bthnbdk 的 [AI Art Style Prompt Library](https://github.com/bthnbdk/ai-art-style-prompts)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。选用非 Wiki 条目，示例图转为 384 × 384 WebP，中文名称与提示词由本项目重新编写。

