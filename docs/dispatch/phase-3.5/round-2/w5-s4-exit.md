# P3.5-W5-S4 · 原话复核与发布前验收

| 正式单号 | 对应反馈 | 执行模型 | 工作树 / 分支 |
|---|---|---|---|
| P3.5-W5-S4 | 第二轮 9 条原话逐条复核 | Claude Opus 5.5 | `E:\Workteree\SENKIRO\p35v2-exit` / `feat/p35v2-exit` |

**开工条件**　W4-S1 R1、W5-S1、W5-S2、W5-S3 都合入集成线之后，由总控从当时的集成线头建分支并发启动词。

**要做的事**
1. 按 `docs/dispatch/mvp-revision/original-round-2.md` 的 9 条原话逐条对照：每条写出“原话 → 现在的界面 → 截图 → 是否满足”，不满足的列为问题，不在本单私自修大改动。
2. 实拍两套机位：1440×900 与 390×844，深浅两套，zh-CN 全部、ja 与 en 抽查每个模块一张。
3. 字体：各单新增文案之后统一跑一次 `fonts:subset` 并核对 `fonts:check`、缺字为零（字体目录 `apps/web/src/assets/fonts/**` 归本单）。
4. 发布前门禁：四配置全量 E2E 连续三轮全绿（同一提交），每轮记录用例数与用时；任一轮失败先定位，不靠重跑凑数。
5. 小问题可在本单修（文案、间距、字体），涉及其他单写区的先报总控。

**ownedPaths**
- `apps/web/src/assets/fonts/**`；小问题修复先报总控再定写区
- 报告：`docs/dispatch/reports/p35v2-exit.md`（含 9 条对照表与截图索引；截图放 `E:\Workteree\SENKIRO-evidence\<日期>\p35v2-exit\`，不入库）

**验收**　三轮全绿 + 9 条对照表 + 实拍全部看过，交总控发布 `main`。

署名每笔只加 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`。启动词在开工时由总控按上面格式发出。

## 各单转入本单的小问题（总控 2026-12-14）

- W5-S1：Journey 默认录入 `ride-entry-{composer,leg}.tsx` 的线路名仍是文字，换成 `LineSymbol`（只换显示，不动逻辑、`data-*`、ARIA 名称和文案）；车型详情两条线路被 `vehicles.module.css` 的 `space-between` 推到两端。
- W5-S3：从纪念票等页签切到足迹时，足迹整页铺满右页而其他页签仍是 64rem，“半屏”按钮右移约 70px，看是否要统一。
- W4-S6：连络券在真实录入界面上的 E2E。
- 以上的写区在本单开工时由总控按当时的文件归属批给本单。
