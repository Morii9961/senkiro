# P3-S1 · 同构 SQLite 制霸与备份

**开闸条件**　W0 已合入 475cb2b，Wave 1 放行。基准 `integration/phase-3`，目标 `feat/p3-sqlite-journey`，目录 `E:\Workteree\SENKIRO\p3-sqlite-journey`。建议 Codex 独立窗口。

## 一键复制启动提示词

```text
你是 SENKIRO P3-S1，负责同构 SQLite 制霸与备份。请用简体中文，直接实施并验证。仅在 E:\Workteree\SENKIRO\p3-sqlite-journey 的 feat/p3-sqlite-journey 工作；这棵树由总控从 integration/phase-3 创建并离线安装。先核对路径、分支、HEAD 与干净状态，记录 base。开闸条件：W0 已合入 475cb2b，Wave 1 放行。
先读本树 docs/dispatch/reports/p3-w0-contracts.md 的 Wave 1 对接表，再读 docs/dispatch/phase-3/p3-sqlite-journey-brief.md 全文、docs/04-phase3-journey-ticket-spec.md、docs/dispatch/phase-3/README.md、docs/dispatch/HANDOFF_PROTOCOL.md。以本单 S0–S5、反例与验收证据为完成条件。ownedPaths 为 packages/journey-store/**、packages/local-db/**（仅复用 v1 事务、备份与证据维护所需改动），另限本单报告 docs/dispatch/reports/p3-sqlite-journey.md；仅允许 pnpm 自动生成与本单依赖直接相关的锁文件差异。
禁止改根检出、其它工作树、集成分支、历史 Claude 会话、Lab、raw 备份，禁止删工作树/node_modules。Lab 只读 git show。缺跨包契约写 Contract Requests。每个绿灯里程碑提交并在末尾加下面这一整行：
Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>
5 小时窗口接近 95% 时在干净提交点写 PAUSED_QUOTA，列 SHA、已测/未测、下一步，提醒 Morii 切换或 /compact。完成时报告 READY_FOR_MERGE，返回本地分支与实际最终 SHA，由 Morii 转交总控。
```

## 实施与验收

### S0

读取 W0 报告的导入路径与示例；盘点 local-db v1 DDL、RecordRideInput、readFootprint、HLC、备份校验和 driver.transaction。用既有 v1 库建基线。调查多腿事务复用，避免在事务回调内调用重新入队的 driver 方法造成死锁。

### S1

以 journey-store 提供事务写入口，支持单腿/多腿确认、手选段、编辑、撤销、删除。保持现有 caller 行为、历史 ID 与有效期，记录操作 HLC；测试中途失败全回滚、并发提交与同次重试去重。同区最早记录被删/改时能替换触发 ride 外键，保留其他真实到访；旧票失去乘车引用仍保留收藏。

### S2

逐一完成 04 §3 的四个 SQL 聚合与时间轴/Atlas 投影。专门写一个真实 SQLite 集成测试：先写一条用户确认记录，再写一条 provenance.dataNature=synthetic 的探针记录（使用探针前缀，并给两者不同区段、站、地区、车型），逐维断言只出现前者，并断言界面用的计数和点亮 ID 一致。再测无探针前缀的合成行、同区较早探针和真实行共存。不得以删除探针或按 ID 前缀过滤代替。

### S3

以 5 段例子、跨社、同公里不同段、双向乘坐、只途经、未确认车型、零分母与 44 个 null 检查行数、两个分子/分母。对照乘车日目录，历史未知映射仍可在时间轴显示。将新版统计与旧库导入后的结果逐项核对。

### S4

对 JSON、CSV、SQLite 分别做六表 round trip，含日志、长站名、引号/逗号/换行、null/0、重复 ID 及票面；损坏/缺表、坏引用或非法票必须原子拒收。以 Node SQLite 及可运行的 WASM 驱动交叉验证；浏览器完整 OPFS 重开由 W2 从正式 UI 复验。写明调用者如何区分 memory-fallback 并导出。

### S5

运行 journey-store 与受影响 local-db 的 test/typecheck/build，逐例列数字、出口、恢复步骤和未测平台；提交报告、比对白名单，交回最终 SHA。

**交接物**　`docs/dispatch/reports/p3-sqlite-journey.md`，按 [HANDOFF_PROTOCOL](../HANDOFF_PROTOCOL.md) 六节填写。提交报告后在回复给出最终 HEAD，避免报告自引用。
