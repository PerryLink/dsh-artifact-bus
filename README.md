<div align="center">

# dsh-artifact-bus

**面向 DSH 的跨插件内容寻址大载荷总线：用 SHA-256 `artifactId` 与 `<= 8 KB` 流式切片替代对话内联大文件，防止万行表格或长文档撑爆上下文窗口**

> 适配 Digital Staff Hub (DSH) `0.4.x` · Node `^24.22.3 || >=26.13.1` · Cordis ID `perrylink-artifact-bus`

**简体中文** · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

## 核心特性

- **SHA-256 内容寻址与原子落盘**：通过 `artifact_put` 以 `.tmp` + 原子 `rename` 写入本地总线目录，相同内容自动去重，避免重复占盘。
- **有界分页切片读取**：`artifact_read_slice` 按行号或字节偏移流式读取并强制单次返回 `<= 8 KB`，防止大载荷撑爆模型上下文。
- **跨插件服务契约**：通过 `ctx.provide('perrylinkArtifactBus', service)` 与 `./contract` 导出类型，让上下游插件松耦合传递大载荷句柄。
- **TTL 与容量垃圾回收**：`artifact_gc` 按过期时间或容量阈值清理旧产物，默认支持 Dry-Run 预览。

## 快速开始

将插件安装到你的 DSH Profile：

```bash
dsh plugin --profile <name> add dsh-artifact-bus
```

在 DSH 对话中先调用 `artifact_put` 写入大表或长文档获取 `artifactId`，再按需调用 `artifact_get_meta`、`artifact_read_slice` 或 `artifact_gc`。

## 工具清单

| 工具名称 | 权限边界 | 说明 |
| :--- | :--- | :--- |
| `artifact_put` | R1 本地写入 | 将文本或本地文件原子写入总线，返回 `artifactId` 与 SHA-256 元数据 |
| `artifact_get_meta` | R0 本地只读 | 查询指定 `artifactId` 的体积、MIME 类型、哈希、TTL 与标签 |
| `artifact_read_slice` | R0 本地只读 | 按行号或字节偏移安全读取大载荷片段（单次严格 `<= 8 KB`） |
| `artifact_gc` | R1 本地写入 | 按过期时间或容量阈值清理旧产物（支持 Dry-Run 预览） |

## 配置说明

本插件采用零必填配置设计（`cordis.patch.yml` 仅声明插件行 `perrylink-artifact-bus`），无需 API Key 或外部凭据，开箱即用。

## 安全与隔离边界

- **执行隔离（`Plugin Local-Only`）**：插件本身零外联、零原生依赖，所有中间产物均保存在本机目录。
- **端到端数据边界（`Egress: Unknown (Host-Managed)`）**：通过 `artifact_read_slice` 读出的摘要片段会进入宿主 LLM 上下文，取决于宿主机模型端点。
- **非长期归档库**：定位为会话与流水线中间载荷总线，长期归档请导出至正式业务目录。

## 更多文档与许可

- 市场展示文案：[docs/MARKET-zh.md](docs/MARKET-zh.md) · [docs/MARKET-en.md](docs/MARKET-en.md)
- 截图分镜与验收规范：[docs/SCREENSHOT-STORYBOARD.md](docs/SCREENSHOT-STORYBOARD.md)
- 许可协议：[LICENSE](LICENSE)
