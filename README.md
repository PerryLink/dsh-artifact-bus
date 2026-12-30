# dsh-artifact-bus

[![npm version](https://img.shields.io/npm/v/dsh-artifact-bus?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-artifact-bus)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE)
[![dshfind downloads](https://dshfind.com/api/badge/PerryLink/dsh-artifact-bus?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-artifact-bus?ref=badge)

简体中文 | [English](README-en.md)

**面向 DeepSeek Harness 的跨插件内容寻址大载荷总线：用 SHA-256 `artifactId` 与流式切片替代对话内联大文件，彻底防止万行表格或长文档撑爆上下文窗口。**

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0`（兼容 `0.4.1-alpha.1` PTC 默认模式） · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Zero native deps
<!-- /automd:compat -->

> **双轴隐私边界**：轴1 执行隔离：`Plugin Local-Only`（插件本身零外联，所有载荷均存放在本机目录）；轴2 端到端数据边界：`Egress: Unknown (Host-Managed)`（通过 `artifact_read_slice` 读出的摘要切片会进入宿主 LLM 上下文，取决于宿主机模型端点）。

## 简介

`dsh-artifact-bus`（Cordis 行 ID `perrylink-artifact-bus`，服务名 `perrylinkArtifactBus`）是 PerryLink 29 个新插件矩阵的通用数据总线底座。下游数据、财税、科研或文档类插件可将超过 8 KB 的中间结果原子落盘并注册为内容寻址的 `artifactId`，向模型仅返回轻量句柄与元数据；后续插件或用户按需通过行号/字节偏移分页切片读取，并支持基于 TTL 与总容量上限的垃圾回收。

## 快速上手

1. 在 DSH 工作区安装插件：

```bash
dsh plugin --profile <name> add dsh-artifact-bus
```

2. 确认 profile 中已挂载 `perrylink-artifact-bus`：

```powershell
dsh --profile <name> --dump-config | Select-String 'perrylink-artifact-bus'
```

### 装完后第一句试试

> 把 `./output/monthly-detail.csv` 写入本地 artifact 总线，给我返回 artifactId 和 SHA-256 元数据，然后只读取前 20 行预览。

卸载请执行 `dsh plugin --profile <name> remove dsh-artifact-bus`。


### 从 DSH Desktop 市场安装

所有 PerryLink 插件均可在 DSH Desktop 内置市场中浏览：**市场 → 来源 → 添加来源 → 粘贴** `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json` **→ 选中**。安装仍需通过市场的 npm 身份校验与你的确认。

## 核心能力

- **内容寻址幂等去重**：按字节 SHA-256 生成唯一 `artifactId`，同一份大文件重复写入不翻倍占盘。
- **有界分页切片读取**：`artifact_read_slice` 强制限制单次返回字节数 `<= 8 KB`，彻底避免大表/长文冲垮上下文。
- **跨插件服务契约**：通过 `ctx.provide('perrylinkArtifactBus', service)` 与 `./contract` 导出类型，让上下游插件松耦合传递大载荷。
- **TTL 与容量垃圾回收**：`artifact_gc` 支持按过期时间与磁盘配额清理过期中间产物，默认支持 Dry-Run 预览。

## 工作原理

文件写入采用 `.tmp` 临时文件加原子 `rename` 落盘至总线目录，同时更新轻量 JSON 索引记录 `sha256`、`mimeType`、`bytes`、`ttlSeconds` 与来源标签。读取切片时按行或字节窗口流式截断，保证返回体始终低于 8 KB 护栏。

## 命令、工具与界面

插件注册 4 个核心工具，无独立 Web UI：

| 工具名 | 权限/风险 | 用途 |
| --- | --- | --- |
| `artifact_put` | R1（本地写入） | 将文本或本地文件原子写入总线，返回 `artifactId` 与 SHA-256 元数据 |
| `artifact_get_meta` | R0（只读） | 查询指定 `artifactId` 的体积、MIME 类型、哈希、TTL 与标签 |
| `artifact_read_slice` | R0（只读） | 按行号或字节偏移安全读取大载荷片段（单次 `<= 8 KB`） |
| `artifact_gc` | R1（本地写入） | 按过期时间或容量阈值清理旧产物（支持预览模式） |

## 配置

```yaml
- insert:
    - id: perrylink-artifact-bus
      name: 'dsh-artifact-bus'
```

## 安全边界、权限与已知限制

- **纯本地零外联**：不发起任何网络请求，不上传任何中间文件。
- **单次输出上限**：工具返回值严格控制在 `<= 8 KB`，防止上下文溢出。
- **非持久化归档库**：定位为会话与流水线中间总线，长期归档请导出到正式业务目录。

## 兼容性

- **DeepSeek Harness**：`>=0.4.0-rc.1 <0.5.0-0`（兼容 `0.4.1-alpha.1` PTC 默认模式）
- **Node.js**：`^24.22.3 || >=26.13.1`
- **Peer Dependencies**：`@deepseek-ai/dsh-tools >=0.4.0-rc.1 <0.5.0-0`、`@deepseek-ai/cordis >=4.0.5 <5.0.0`

## FAQ

- **不装 `dsh-artifact-bus`，其他 28 个插件还能用吗？**
  可以。所有业务插件均采用松耦合设计，未安装本总线时自动回退为普通本地文件路径读写。
- **大文件会被直接塞进提示词吗？**
  不会。`artifact_put` 只返回元数据句柄，只有显式调用 `artifact_read_slice` 才会返回受控片段。
- **需要原生 C++ 编译或 Docker 吗？**
  不需要。纯 TypeScript + Node 24 内置模块，零 `postinstall`。

## 生态与互操作

可与 `dsh-ecom-recon`、`dsh-review-miner`、`dsh-bi-canvas`、`dsh-expense-pack` 等所有大数据与文档类插件无缝协同，通过 `./contract` 复用句柄契约。

## 开发与许可证

```bash
pnpm install
pnpm run check
```

基于 Apache-2.0 许可证发布。

<!-- automd:footer -->
© PerryLink · Apache-2.0 · `dsh-artifact-bus`
<!-- /automd:footer -->
