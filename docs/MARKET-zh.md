# 跨插件大载荷总线（`dsh-artifact-bus`）

> **SHA-256 内容寻址 · 单次切片 `<= 8 KB` 护栏 · 纯本地零外联跨插件句柄传递**

`dsh-artifact-bus`（Cordis 行 ID `perrylink-artifact-bus`，服务名 `perrylinkArtifactBus`）为 DeepSeek Harness（DSH）提供无头、类型化的大载荷总线底座。万行表格、长文档或中间产物可直接原子落盘并注册为内容寻址 `artifactId`，向模型仅返回轻量句柄与元数据，下游插件按需通过行号或字节偏移安全切片读取。

## 解决什么问题

- **大载荷撑爆上下文**：超过 8 KB 的中间产物不再直接内联进对话，`artifact_read_slice` 强制限制单次返回 `<= 8 KB`。
- **跨插件重复拷贝占盘**：按字节 SHA-256 内容寻址去重，通过 `ctx.provide('perrylinkArtifactBus', service)` 与 `./contract` 实现松耦合跨插件传递。
- **中间文件无人清理**：`artifact_gc` 支持按 TTL 与总容量上限回收旧产物，默认支持 Dry-Run 预览。

## 核心能力（4 个工具）

1. `artifact_put`（R1 本地写入）：将文本或本地文件经 `.tmp` + 原子 `rename` 写入总线，返回 `artifactId` 与 SHA-256 元数据。
2. `artifact_get_meta`（R0 只读）：查询指定 `artifactId` 的体积、MIME 类型、哈希、TTL 与标签。
3. `artifact_read_slice`（R0 只读）：按行号或字节偏移流式分页读取片段（单次严格 `<= 8 KB`）。
4. `artifact_gc`（R1 本地写入）：按过期时间或容量阈值清理旧产物（支持预览模式）。

## 双轴隐私与安全边界

- **执行隔离（`Plugin Local-Only`）**：插件零外联、零原生依赖，所有载荷均保存在本机总线目录。
- **端到端数据边界（`Egress: Unknown (Host-Managed)`）**：经 `artifact_read_slice` 读取出的摘要片段会进入宿主 LLM 上下文，取决于宿主机模型端点。
- **定位说明**：面向会话与流水线中间产物传递，长期正式归档请导出至业务目录。

## 快速安装

```bash
dsh plugin --profile <name> add dsh-artifact-bus
```
