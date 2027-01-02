<div align="center">

# dsh-artifact-bus

**DSH 向け SHA-256 コンテンツアドレス型アーティファクトバス：大規模ファイルの直接貼り付けを `artifactId` と `<= 8 KB` スライス読取に置き換え、コンテキスト溢れを防止**

> Digital Staff Hub (DSH) `0.4.x` 対応 · Node `^24.22.3 || >=26.13.1` · Cordis ID `perrylink-artifact-bus`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · **日本語** · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

## 主な機能

- **SHA-256 コンテンツアドレスと原子的保存**：`artifact_put` が `.tmp` + 原子 `rename` でローカル保存し重複を排除します。
- **上限付きページング読取**：`artifact_read_slice` は行番号・バイト位置でストリーム読取し、1 回 `<= 8 KB` に制限します。
- **プラグイン間サービス契約**：`ctx.provide('perrylinkArtifactBus', service)` と `./contract` で疎結合にハンドルを受け渡せます。
- **TTL・容量ガベージコレクション**：`artifact_gc` で期限切れ・容量超過データを Dry-Run 確認付きで整理できます。

## クイックスタート

DSH プロファイルにプラグインをインストールします：

```bash
dsh plugin --profile <name> add dsh-artifact-bus
```

DSH セッションで `artifact_put` により `artifactId` を発行し、必要に応じて `artifact_get_meta`、`artifact_read_slice`、`artifact_gc` を呼び出します。

## ツール一覧

| ツール名 | 権限境界 | 説明 |
| :--- | :--- | :--- |
| `artifact_put` | R1 ローカル書き込み | テキストやローカルファイルを原子的に保存し `artifactId` と SHA-256 を返却 |
| `artifact_get_meta` | R0 ローカル読み取り専用 | 指定 `artifactId` のサイズ・MIME・ハッシュ・TTL・タグを取得 |
| `artifact_read_slice` | R0 ローカル読み取り専用 | 行またはバイト位置で安全に断片読取（1 回 `<= 8 KB`） |
| `artifact_gc` | R1 ローカル書き込み | 期限切れまたは容量超過の古い成果物を整理（Dry-Run 対応） |

## 設定

本プラグインは必須設定ゼロ（`cordis.patch.yml` に `perrylink-artifact-bus` を登録するのみ）で、API キーや外部認証は不要です。

## セキュリティと分離

- **実行分離（`Plugin Local-Only`）**：外部通信ゼロ・ネイティブ依存ゼロで、すべてのデータはローカルに保持されます。
- **エンドツーエンド境界（`Egress: Unknown (Host-Managed)`）**：`artifact_read_slice` が返した断片はホスト LLM のコンテキストに入ります。
- **中間バス用途**：長期保存が必要な成果物は正式な業務ディレクトリへエクスポートしてください。

## ドキュメントとライセンス

- マーケット掲載文：[docs/MARKET-en.md](docs/MARKET-en.md) · [docs/MARKET-zh.md](docs/MARKET-zh.md)
- スクリーンショット構成案：[docs/SCREENSHOT-STORYBOARD.md](docs/SCREENSHOT-STORYBOARD.md)
- ライセンス：[LICENSE](LICENSE)
