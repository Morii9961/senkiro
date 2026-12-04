# 本轮 Git 起点与退役记录

2026-12-04。GitHub 的 `main@65507f8` 包含 Gate 3。集成线从 `76e88d0` 快进到该主线后发布本轮派单。以下均为启动 Wave 0 之前的盘点。

- 对全部本地分支与 GitHub 分支做了可达性比较。P2、P3 与 ops 交付均可从远端 main 找回。唯一此前无远端引用的对象是历史合并 `35a8590`，已通过独立标签 `archive/local-merge-35a8590` 上传并回读，Lab 原分支指向保持原值。
- 从远端移除已合入的 `integration/phase-0@3de7368`、`integration/phase-1@214ab50`、`integration/phase-2@169782a`。按旧 SHA 租约原子删除，提交仍可由 main 追溯。远端 feature 分支数为零。保留 main、当前集成线、Lab 及四个历史 Claude 分支。
- 已关闭并移除下表 13 棵工作树与对应的本地分支。逐棵核对工作树根、已进远端 main、干净状态、占用与归档。Git for Windows 在注销工作树后报目录非空，随后用原生 PowerShell 在已核对的绝对路径上清除残余并验空。个人根检出、当前集成树、历史 Claude 与保护清单中的其他路径继续保留。
- 本地证据目录为 `E:\Workteree\SENKIRO-evidence\2026-12-04\retired`。13 个 ZIP 共 214,761,070 字节，包含 Git 忽略的非依赖文件（含截图、下载物、日志与构建产物）。每包记录原分支、完整提交和文件 SHA-256，归档后逐文件读回并通过 ZIP CRC。旧报告里的已忽略文件可按原树名与仓内相对路径在 ZIP 中找到。需要回放独立指令盘历史生成器时可另建临时只读检出，使用原基准 `169782a`。

| 原树 | 已发布的 HEAD |
|---|---|
| ops-workflow-atlas | a1eaca4 |
| p2-d1-kansai-data | 1aca694 |
| p2-kansai-fares | 4cf980d |
| p2-route-engine | 94729f8 |
| p2-route-ui | 6f68461 |
| p2-w0-contracts | 692b970 |
| p2-w2-exit-gate | ae2ec36 |
| integration-phase-2 | 169782a |
| p3-w0-contracts | 1dd6a4c |
| p3-sqlite-journey | 3808a4c |
| p3-journey-vehicles | e1b8797 |
| p3-ticket-museum | 4b1b126 |
| p3-w2-exit-gate | be684ab |
