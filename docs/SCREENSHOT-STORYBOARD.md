# `dsh-artifact-bus` 截图分镜与本机实拍计划

> **状态**：分镜草案已就绪（待本机实拍）。在真实 `1440×900` PNG 落盘前，11 语 README 严禁嵌入占位 `<img>`。

## 实拍归档路径（`C:\dshcap\`）

- 输出目录：`C:\dshcap\dsh-artifact-bus\`
- 分辨率与格式：`1440×900` PNG（使用脱敏合成 CSV 样本，不含真实业务数据或绝对用户路径）

## 3 幕核心分镜

| 序号 | 目标文件名 | 场景与镜头焦点 | 脱敏与验收要点 |
| :---: | :--- | :--- | :--- |
| 01 | `01-artifact-put-dedup.png` | 在 DSH 对话中调用 `artifact_put` 写入合成大表 CSV，展示返回的 `artifactId`、`sha256`、`bytes` 与幂等去重提示 | 仅展示合成示例路径与元数据句柄 |
| 02 | `02-bounded-slice-read.png` | 调用 `artifact_read_slice` 分页读取前 20 行，突出单次 `<= 8 KB` 截断护栏与偏移游标 | 确认无整表倾倒进对话窗口 |
| 03 | `03-artifact-gc-dryrun.png` | 调用 `artifact_gc` 的 Dry-Run 预览模式，展示 TTL 过期项统计与释放空间预估 | 清晰区分预览与实际删除 |
