# Codex PixFlow Resources

[Codex PixFlow](https://github.com/LANMIN-X/Codex-PixFlow) 从此分支检查和下载资源。请使用 0.5.2 或更新版本，在「关于」中查看可用更新。

| 资源 | 文件 | 更新方式 |
| --- | --- | --- |
| 节点库 | [nodes.json](nodes.json) | 修改主分支 `frontend/nodes/` 的定义并递增 `library.json` 版本，运行 `python3 -m backend.node_library`，发布签名后的 `dist/nodes/nodes.json`。 |
| 工作流 | [workflows.json](workflows.json) | 编辑模板并递增版本。更新只影响新打开的模板。 |
| 风格预设 | [catalog.json](catalog.json)、[styles](styles) | 递增版本。预览图按 WebP 文件的 SHA-256 小写摘要命名，保留旧图和素材署名。 |

## 风格素材来源

「风格预设」可切换原有风格、提示词模板、案例。模板和案例可查看全文及出处，应用后在风格节点中修改占位符，提示词节点填写主体。示例仅供预览，不会上传。需要参考图时请另行连接图片。

新增 [苍何 GPT-Image2 图库](https://gpt-image2.canghe.ai/#templates) 的 546 个案例及[模板文档](https://github.com/freestylefly/awesome-gpt-image-2/blob/a6a9f3f1b2c72b19dc34f7bacf0f275035aadf54/docs/templates.md)的 47 个文本与 JSON 模板，按 13 类整理。缩略图经过压缩，模板使用相关案例配图。项目 © 2026 freestylefly，见 [MIT 许可](Gallery-LICENSE.md)。案例署名与来源见各条详情，签名系列另参考 [@liyue_ai](https://x.com/liyue_ai) 和 [签名提示词](https://github.com/zaizhi-1112/ai-image-extension-playbook/blob/main/signature-image-prompts-gpt-image-2.md)，企业画册参考 [@MrLarus](https://x.com/MrLarus/status/2056974720893939950)。第三方作品权利归原作者，商用前需确认授权。

001–116 的示例图与风格参考来自 acesjohnny 的 [GPT Image Style Atlas](https://github.com/acesjohnny/gpt-image-style-atlas/tree/6a7e4ecae36eb4a9bbe667f7c725072450736ad2/styles)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。示例图已缩小压缩。风格说明已用中文改写，部分名称已调整，去除了固定题材、主体和构图限制。图中展示的是原作者的示例，实际输出会因提示词和模型而变化。分发项目时请保留出处与许可，以及 catalog.json 和 styles 目录。

117–176 的示例图和风格参考来自 © 2026 bthnbdk 的 [AI Art Style Prompt Library](https://github.com/bthnbdk/ai-art-style-prompts)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。选用非 Wiki 条目，示例图转为 384 × 384 WebP，中文名称与提示词由本项目重新编写。

