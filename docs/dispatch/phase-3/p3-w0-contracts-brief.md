# P3-W0 · 共享投影与关西行政区数据

**开闸条件**　首批放行。基准 `integration/phase-3`，目标 `feat/p3-w0-contracts`，目录 `E:\Workteree\SENKIRO\p3-w0-contracts`。建议 Codex 独立窗口。

## 一键复制启动提示词

```text
你是 SENKIRO P3-W0，负责共享投影与关西行政区数据。请用简体中文，直接实施并验证。仅在 E:\Workteree\SENKIRO\p3-w0-contracts 的 feat/p3-w0-contracts 工作；这棵树由总控从 integration/phase-3 创建并离线安装。先核对路径、分支、HEAD 与干净状态，记录 base。开闸条件：首批放行。
先读本树 docs/dispatch/phase-3/p3-w0-contracts-brief.md 全文、docs/04-phase3-journey-ticket-spec.md、docs/dispatch/phase-3/README.md、docs/dispatch/HANDOFF_PROTOCOL.md。以本单 S0–S5、反例与验收证据为完成条件。ownedPaths 为 packages/contracts/**、packages/data-kansai/**（仅行政区来源、派生数据、专用入口及验证）、docs/01-domain-contract-v1.0.md（只追加 §7.4），另限本单报告 docs/dispatch/reports/p3-w0-contracts.md；仅允许 pnpm 自动生成与本单依赖直接相关的锁文件差异。
禁止改根检出、其它工作树、集成分支、历史 Claude 会话、Lab、raw 备份，禁止删工作树/node_modules。Lab 只读 git show。缺跨包契约写 Contract Requests。每个绿灯里程碑提交并在末尾加下面这一整行：
Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>
5 小时窗口接近 95% 时在干净提交点写 PAUSED_QUOTA，列 SHA、已测/未测、下一步，提醒 Morii 切换或 /compact。完成时报告 READY_FOR_MERGE，返回本地分支与实际最终 SHA，由 Morii 转交总控。
```

## 实施与验收

### S0

在 PowerShell 核对 git worktree list、当前分支和干净状态，记录 base SHA。读 contracts/src/journey.ts、track.ts、local-db/src/{ddl,repository,backup}.ts、data-kansai/package.json、src/kansai/manual/ 下 station-names.ts 与 operating-km.ts。核对 878 个行政码空值、现行 kmRatio、6 张 v1 表。列出本次新增公共出口与消费者。

### S1

审核行政区来源。优先核查官方行政区域数据、版本/时点、下载页和具体许可；记录 SourceRecord、商用/再分发/署名、原始坐标系和站点坐标基准。保留可复现获取与裁剪说明。没有核实的来源先隔离；无法给真实数据时在报告中列阻塞，不让下游误用示意边界。

### S2

按规范 04 §2 增加独立 JourneyCoverage 与跨包接口契约；明确写操作回执、稳定 ID、失败行为、各备份格式、个人足迹和票面之间的数据输入。提供 Node 与 Web 消费者可编译的最小样例。仅追加领域契约 §7.4；以反例测试旧 LineCoverage.kmRatio 和已有票面守卫。不得把 3D、DOM、SQLite 驱动或几何大包拉入 contracts。

### S3

用真实授权数据生成可发布的关西行政区目录、边界与站到区的稳定索引。两站同区、洞/飞地、落边双解、无坐标、跨版本分别验证；逐项列出未归属。至少提供大阪、京都、神户走廊真实代表站及可追溯的地区/府县映射；抽查 Phase 2 可规划线路上的上下车站。代码、输出、来源和署名一同交付，验证独立子路径可加载且根入口不带几何。

### S4

对受影响包运行 pnpm --filter @senkiro/contracts test、pnpm --filter @senkiro/data-kansai test、两包 typecheck/build。用同一输入重跑派生，检查产物无漂移；只读核对受限材料未入库和 44 个 null 未被填补。记录覆盖总数、已映射/歧义/缺失数、抽查站 ID 与数据日期。

### S5

报告中单列“Wave 1 对接表”，逐项列真实导入名、调用示例、输入输出、错误、版本和证明用例，并附 source/license 表。核对三点 diff、署名，交回 READY_FOR_MERGE 和最终 SHA；契约、来源或底座仍缺失时不得放行。

**交接物**　`docs/dispatch/reports/p3-w0-contracts.md`，按 [HANDOFF_PROTOCOL](../HANDOFF_PROTOCOL.md) 六节填写。提交报告后在回复给出最终 HEAD，避免报告自引用。
