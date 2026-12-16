# Codex PixFlow 节点库

这是 [Codex PixFlow](https://github.com/LANMIN-X/Codex-PixFlow) 的节点库更新分支。支持节点库热更新的客户端会自动检查 [nodes.json](nodes.json)。在应用的「关于」中选择节点库，待画布空闲后即可更新，无需重启。

首版 1.0.0 包含 16 个节点，使用接口版本 1。应用内置同版本时无需重复下载。

## 维护

在项目中修改 `frontend/nodes/` 下的节点定义，递增 `library.json` 里的版本。运行测试后，在有发布密钥的机器上执行 `python3 -m backend.node_library`，将生成的 `dist/nodes/nodes.json` 发布到此分支。

客户端用内置公钥校验 Ed25519 签名。直接编辑已签名的包会使签名失效。
