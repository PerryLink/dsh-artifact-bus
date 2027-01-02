<div align="center">

# dsh-artifact-bus

**面向 DSH 的跨外掛內容尋址大載荷匯流排：以 SHA-256 `artifactId` 與 `<= 8 KB` 串流切片取代對話內嵌大檔，避免萬行表格或長文撐爆上下文視窗**

> 適配 Digital Staff Hub (DSH) `0.4.x` · Node `^24.22.3 || >=26.13.1` · Cordis ID `perrylink-artifact-bus`

[简体中文](README.md) · [English](README-en.md) · **繁體中文** · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

## 核心特性

- **SHA-256 內容尋址與原子落盤**：透過 `artifact_put` 以 `.tmp` + 原子 `rename` 寫入本機目錄並自動去重。
- **有界分頁切片讀取**：`artifact_read_slice` 依行號或位元組偏移串流讀取並限制單次 `<= 8 KB`。
- **跨外掛服務契約**：透過 `ctx.provide('perrylinkArtifactBus', service)` 與 `./contract` 鬆耦合傳遞大載荷控制代碼。
- **TTL 與容量垃圾回收**：`artifact_gc` 支援依過期時間與配額清理並預設支援 Dry-Run 預覽。

## 快速開始

將外掛安裝到你的 DSH Profile：

```bash
dsh plugin --profile <name> add dsh-artifact-bus
```

在 DSH 對話中先呼叫 `artifact_put` 取得 `artifactId`，再依需要呼叫 `artifact_get_meta`、`artifact_read_slice` 或 `artifact_gc`。

## 工具清單

| 工具名稱 | 權限邊界 | 說明 |
| :--- | :--- | :--- |
| `artifact_put` | R1 本機寫入 | 將文字或本機檔案原子寫入匯流排並回傳 `artifactId` 與 SHA-256 中繼資料 |
| `artifact_get_meta` | R0 本機唯讀 | 查詢指定 `artifactId` 的大小、MIME 類型、雜湊、TTL 與標籤 |
| `artifact_read_slice` | R0 本機唯讀 | 依行號或位元組偏移安全讀取片段（單次嚴格 `<= 8 KB`） |
| `artifact_gc` | R1 本機寫入 | 依過期時間或容量門檻清理舊產物（支援 Dry-Run 預覽） |

## 配置說明

本外掛採零必填配置設計（`cordis.patch.yml` 僅宣告 `perrylink-artifact-bus`），無需 API Key 或外部憑證，開箱即用。

## 安全與隔離邊界

- **執行隔離（`Plugin Local-Only`）**：外掛零外連、零原生相依，所有中間產物皆留在本機目錄。
- **端對端資料邊界（`Egress: Unknown (Host-Managed)`）**：經 `artifact_read_slice` 讀出的摘要片段會進入宿主 LLM 上下文。
- **非長期歸檔庫**：定位為工作階段與管線中間匯流排，長期歸檔請匯出至正式目錄。

## 更多文檔與許可

- 市場展示文案：[docs/MARKET-zh.md](docs/MARKET-zh.md) · [docs/MARKET-en.md](docs/MARKET-en.md)
- 截圖分鏡與驗收規範：[docs/SCREENSHOT-STORYBOARD.md](docs/SCREENSHOT-STORYBOARD.md)
- 授權條款：[LICENSE](LICENSE)
