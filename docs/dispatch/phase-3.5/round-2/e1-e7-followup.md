# W5-S4 后续 · E1 连络券与 E7 实乘车型

2026-12-17，Morii 指定两个 Codex Sol 窗口独立执行，P3.5-Coord 负责裁定与验收。源分支 `integration/phase-3.5`，共同起点 `3fb17abe1d8c66b3bea62fc56b1db1a10cd7fdac`。沿用[原裁定](w5-s4-exit.md#原反馈与发布范围)、[实拍报告](../../reports/p35v2-exit.md)与[交接协议](../../HANDOFF_PROTOCOL.md)。两项都计入后续会话，原定工单数不变。

## E1 连络券

- 分支 `feat/p35v2-connection-ticket`，任务树 `E:\Workteree\p35v2-connection-ticket\SENKIRO`。
- M1 写区仅 `docs/dispatch/reports/p35v2-connection-ticket.md`。提交 Contract Requests，列出数据流、最小改动、精确写区及反例，等总控书面批复。
- M2 在批复范围内实现。保留逐段乘车，用户明确选择并确认哪些连续乘车共用一张纪念票。只按查实的运营方和券种匹配。仅凭同日、相邻、换乘或同批录入不能合票。拒绝杜撰售价、运营方、联运资格或真实售票凭证。
- M3 用真实录入覆盖起终点、自动选版、保存和恢复。对照单段、独立购票、特急券、未知运营方、断开或重复段、历史票面、编辑、撤销、删除和旧备份。保留水印及禁止条码约束。明确持久化与内存回退实测差异。

### 启动词

```text
Codex Sol 在 E:\Workteree\p35v2-connection-ticket\SENKIRO 的 feat/p35v2-connection-ticket 执行 E1。核对起点 3fb17ab 和任务树状态，读本单、HANDOFF_PROTOCOL、w5-s4-exit 的原裁定与 p35v2-exit §3.3。先做 M1，只写 docs/dispatch/reports/p35v2-connection-ticket.md，报告契约方案后停下等批复。按本单 M2、M3 和批复续作，PowerShell 端口 27721–27726。禁止修改其他工作树、合并、推送、发布。每笔提交正文空一行后仅加 Co-authored-by: Codex <267193182+codex@users.noreply.github.com>，核验后回交。
```

## E7 实乘车型与许可说明

- 分支 `feat/p35v2-vehicle-confirm`，任务树 `E:\Workteree\p35v2-vehicle-confirm\SENKIRO`。
- 写区 `apps/web/src/features/vehicles/**`、`apps/web/tests/journey-vehicles/vehicles-catalog.test.tsx`、`apps/web/tests/mvpr-vehicles/vehicles-mvpr.test.tsx`、`apps/web/tests/e2e/p35v2-vehicles.spec.ts`、`docs/dispatch/reports/p35v2-vehicle-confirm.md`。
- M1 先复现京阪 8000 可选 JR 西大路 → 桂川。区分有依据、明确不符、资料不足。检验切换车型、无匹配、直通及旧确认。禁误选、误写和静默清除历史确认。预览不触发写入。
- M2 单独提交中日英界面许可说明，保留原文、署名、许可名称、来源和链接。禁改动授权含义和外部资料。
- M3 覆盖有据和无关乘车、人工确认与取消、三语详情。对照手机与桌面同机位实拍。

### 启动词

```text
Codex Sol 在 E:\Workteree\p35v2-vehicle-confirm\SENKIRO 的 feat/p35v2-vehicle-confirm 执行 E7。核对起点 3fb17ab 和任务树状态，读本单、HANDOFF_PROTOCOL、原车辆派单及 p35v2-exit §5。按本单 M1–M3 和写区修复，先复现再修，分开提交实乘选择与许可说明。PowerShell 端口 27731–27736。字体先检查，缺字报总控。报告 docs/dispatch/reports/p35v2-vehicle-confirm.md。禁止修改其他工作树、合并、推送、发布。每笔提交正文空一行后仅加 Co-authored-by: Codex <267193182+codex@users.noreply.github.com>，核验后回交。
```

## 共同交付

执行窗口按锁文件冻结安装，仅用任务树隔离缓存。写区外、依赖和契约变更先报总控。交付时记录定点单测、Biome、类型检查、生产构建、四配置定点、原始失败与补修、各命令退出码和未测项。不增加重试，不放宽超时或断言。证据存入 `E:\Workteree\SENKIRO-evidence\2026-12-17\` 下各自任务目录，实拍逐张打开。回交完整 HEAD、代码基线与干净状态。总控核对提交和证据，按单独立合入与验收，发布另行确认。

## E1 · M1 契约批复（2026-12-17）

核过 `075a67f44be52f5b06e9b6ce8bbce539d667ea62`，仅报告，唯一 Codex 署名。批准该版 `docs/dispatch/reports/p35v2-connection-ticket.md` 的方案 A 及“拟批准写区”表逐项文件。可另增 `apps/web/src/features/tickets-museum/ConnectionTicket.tsx` 以隔离组合选票界面。其余变更先报总控。

- **连续性**　用户主动按顺序选择至少两条互异、同日、真实乘车记录，确认同一张普通乘车券覆盖。可取连续子区间。同站或有确切直接换乘证据才视为衔接。区段及方向按乘车日核实，不能用同名、同一复合体或同批录入补齐缺口。
- **匹配**　合并连续相同运营方后，限已核实的一家 JR 与一家私铁之间的一次切换，双向可用。超出范围说明限制，保留单段和原手选。不得把票面匹配写成实际售票证明。无凭据的金额、发行方留空。
- **数据**　保留单段乘车，票面 `rideId=null`，与有序覆盖快照在同一事务内入库。提交时重读，拒绝陈旧和冲突的请求，测同 ID 重放。已有收藏日志保留版本化快照，原段变更或删除后不改历史票面。不增加公共契约字段、不升库或备份版本，不将多段票挂到首段海报。
- **恢复**　当前三种备份保留日志。新标记损坏或与票面冲突时拒绝替换，原库不得受损。旧程序只显示票面。日志若整条移除，无法据票面区分脱离票与组合票，不按样式补配。今后压缩日志前必须保留或迁移覆盖快照。

## E7 · 既有确认用例批复（2026-12-17）

已核对 `apps/web/tests/e2e/exit-gate-3.spec.ts` 的 `formal rolling stock renders three detail levels and assigns one confirmed series`。该用例原本直接点确认，依赖旧版的首条默认选中。仅批准该用例在确认 JR 西日本 225 系前显式选择唯一匹配的西大路 → 桂川记录，核实站名或实际值。保留三档 LOD、渲染后端、徽标、实乘计数、控制台断言和原运行设置。

### E7 · 直通反例

初审 `efbc0fd` 时发现，京阪 8000 系的配属线为京阪本线、鸭东线，京都地铁东西线直通对端为京阪京津线。两者只有运营方相同，不能据此开放跨运营方实乘确认。要求补充能复现该误选的测试。跨运营方例外须核对直通对端和已知配属线的交集。确有直通可能但资料不足时保留人工核实，已有人工确认不得静默更改。

## E7 验收：合入（2026-12-17）

[Sol 回交](../../reports/p35v2-vehicle-confirm.md) `4b4e47839efcb4ad49350968ad164239b639c641`，代码 `19fd13775c3b8535b76a37b833cad489ba16e3c9`，纯合并 `d3141d09fc867fee06dbd88610f66b1210828257`。9 个文件均在原写区及单用例批复内，4 笔提交各有唯一 Codex 署名，纯合并未加共同作者，合并树与预检一致。

- 车型详情不再预选首条乘车。已确认记录留在原车型，可撤销。明确不符不列出，证据不足单列供人工核对。京阪 8000 排除 JR 西大路 → 桂川及仅与京津线直通的地铁东西线。不同车型之间不继承选择。
- 来源标题与许可说明按界面语言显示，保留原题、原文、署名、许可及链接。首次中文译名缺“绍”，改用“车辆简介”后 9 个字体子集覆盖 1,809 个 CJK 码位。Sol 定点单测 13/13，四配置 10/10。总控抽查了手机同机位改前改后、三语和许可末尾复拍，确认默认空选、按钮禁用、原文可查。
- 集成冻结安装、字体、Biome、类型与生产构建通过。首轮并行单测的 E2 路线基准耗时 5,809 ms，超出原 5 秒限制。合并前后路线引擎及包依赖未改。浏览器首跑结束后，用全新本树缓存按默认并行复验，29 个任务均实跑，15 包共 1,272 项通过，基准 3,194 ms。保留间歇超时风险。
- PowerShell 端口 27452，首跑 320 过、2 跳过、1 失败，52.6 分钟。WebKit 第 317 项图库已显示第六款 N700S 的 HIGH，点击“远景”时耗尽整项 90 秒。合并前 `3ff6acf` 独立树与合入后各跑同一原用例 10 次，端口 27453、27454，均 10/10，分别为 38.002–44.084 秒和 38.049–41.747 秒。对照未复现，原因未定。已移除对照树。
- 沿用集成首跑的生产构建、原超时、零重试及原断言，四配置复验 134 / 33 / 78 / 78，共 321 过、2 按需截图跳过，退出 0，52.2 分钟。日志及失败快照在集成树 `docs/status/playwright-report/coord-e7-4b4e478/`。未验证真机、外部链接连通性、线上、非 Windows、其他 GPU 或人工签收。
