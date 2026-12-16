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

- W5-S1：车型详情两条线路被 `vehicles.module.css` 的 `space-between` 推到两端；多段候选里记号之间的“→”没有被单测或实拍覆盖。（录入组件的线路记号已由 W5-S1 补交 `b3439fb` 完成。）
- W5-S3：从纪念票等页签切到足迹时，足迹整页铺满右页而其他页签仍是 64rem，“半屏”按钮右移约 70px，看是否要统一。
- W4-S6：连络券在真实录入界面上的 E2E。
- 以上的写区在本单开工时由总控按当时的文件归属批给本单。

## 开工批复与独立窗口启动词（2026-12-16）

W5-S2 已合入 `f869acb`。以总控从集成线建立的 `feat/p35v2-exit` 为准。以下内容可直接交给 Claude Opus 5.5 独立窗口。

```text
你负责 SENKIRO Phase 3.5 第二轮 P3.5-W5-S4「原话复核与发布前验收」，用简体中文。先核实执行模型为 Claude Opus 5.5。若不符，开工前报总控。工作树 E:\Workteree\SENKIRO\p35v2-exit，分支 feat/p35v2-exit。若未挂载，可执行 git -C "E:\SENKIRO\worktrees\integration-phase-3.5" worktree add "E:\Workteree\SENKIRO\p35v2-exit" feat/p35v2-exit。不要在 E:\SENKIRO 的 main 检出中写入。核对路径、分支、干净状态和完整 HEAD，确认包含 f869acb。冻结锁文件安装依赖，Turbo 缓存显式限定在任务树内。
先读 docs/dispatch/phase-3.5/round-2/w5-s4-exit.md 全文、同目录 README.md、docs/dispatch/mvp-revision/original-round-2.md、docs/dispatch/HANDOFF_PROTOCOL.md 及 docs/dispatch/reports/p35v2-e2e-unify.md 第 13 节。
按派单逐条复核 9 条原话与原图，实拍 1440×900 和 390×844 两种视口、深浅主题，zh-CN 全部，ja 和 en 各模块抽查。逐张打开核看，记录截图索引和证据，发现问题后同机位复拍。不要将合成数据、截图或自动化通过写成真机或人工签收。
除原 ownedPaths 外，以下范围已获批。车辆详情线路间距只动 apps/web/src/features/vehicles/vehicles.module.css 的配属线路样式。足迹页签切换先实测半屏按钮位移，确需调整时限 apps/web/src/shell/AppShell.module.css 和同目录的 ModulePage.module.css 中与该页标题定位相关的规则，保留足迹整页地图宽度。多段候选线路记号间的箭头和真实录入连络券 E2E 分别只在 apps/web/tests/e2e/p35v2-entry.spec.ts、p35v2-tickets.spec.ts 补覆盖。没有可走通的真实路径就报告阻塞位置，不伪造数据或跳过断言。其他写区、依赖或契约变化先报总控。
统一执行 pnpm --filter @senkiro/web fonts:subset 和 pnpm --filter @senkiro/web fonts:check，核实缺字为零。全部变更提交后，在同一代码提交、同一生产构建上用 PowerShell 设置空闲 SENKIRO_E2E_PORT，四项目全量连续三轮。执行前确认所有项目均在清单内。保留每轮命令、退出码、耗时、通过和跳过原因，失败先定位，不增重试、不放宽超时或断言。逐轮结果、9 条对照、遗留边界写入 docs/dispatch/reports/p35v2-exit.md，截图按派单存放，不入库。
每笔提交正文后空一行，仅加 Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>，核对实际 trailer。完成后向总控回交分支、完整 HEAD、代码基线、报告与截图路径、实测结果及未测项。不要合并、推送或发布。
```
