# 交接报告 · P2-S1 路由引擎

- **Status** `READY_FOR_MERGE (M4)`
- **Branch** `feat/p2-route-engine`
- **Base Commit** `5cbb642`（M4 已快进至包含主控裁定的集成线）。
- **Head Commit** `0757160`（M4 提交前父提交；M1–M3 最近已验证代码提交为 `38d5851`，M4 以单提交合入本分支）。
- **Model Used** GPT-6（Codex，M1–M3）；Gemini（M4）

## 1. 路径核对

相对 `integration/phase-2`（`5cbb642`）的改动限于 `packages/route-engine/**`、`pnpm-lock.yaml` 和本报告。锁文件仅在 M1–M3 增加新包的 importer；M4 仅修改 `packages/route-engine/**` 与本报告，未改动 `@senkiro/contracts`、根配置、`pnpm-lock.yaml` 或任何依赖，也未新增数据字段或轨道区段。运行时依赖只有 `@senkiro/contracts`。画像生成器从三个工作区开发依赖读取数据与纯寻路接口，其中站内路由只经 `@senkiro/station-3d/route` 导入。

## 2. 已完成里程碑

- [x] M1（`58aee38`）构建站点、停靠和换乘 CSR 索引，包含确定性网络版本、运营日历和五类预留规则测试。哈希覆盖序列化网络数据，宿主运营日函数的运行行为不参与哈希。
- [x] M2（`f8ee5aa`）交付四种排序、正反向分轮 RAPTOR、复合体和商圈展开、站对帕累托筛选、直通与运价回调。可达的起点成员优先获得一条方案，最终数量服从 `maxItineraries`。
- [x] M3 生成梅田 342 条、京都 72 条、新宿 156 条换乘画像，逐项比对通过。完成换乘预览、Worker 协议、五项合成冒烟和基准。M3 同时补测了逐班与间隔混合方案的时长范围。
- [x] M4（直通边界交接）在网络构建阶段区分物理无路径与路径歧义：相邻站无区段路径时，仅当两站属于同一已登记 `StationComplex`、所属 `ServicePattern.throughServiceId` 指向的 `ThroughService.boundaryStationId` 为其中之一、两站运营商不同且均在该 `ThroughService.operatorIds` 中，才识别为边界交接。交接沿用相等 `StopOffset`、不生成区段、不计换乘、不加额外时间，并禁止仅跨无区段交接缺口的零区段乘车；`RouteRideLeg` 保留两侧实际停站实体、`segmentIds`、`throughServiceId` 及按乘车顺序排列的 `operatorIds`。无路径但不满足全部条件的模式在网络构建期直接拒绝。

## 3. 实际验证

### M4 实际验证（基线 `5cbb642`，夹具验证）

| 命令 | 实际结果 | 覆盖范围 |
| --- | --- | --- |
| `pnpm --filter @senkiro/route-engine check` | 退出 0 | Biome 检查 27 个文件 0 错 0 警；`tsc -p tsconfig.json --noEmit` 通过。 |
| `pnpm --filter @senkiro/route-engine test` | 退出 0 | 6 个测试文件、47 项测试全部通过（含新增 M4 三类最小夹具测试、四组关西直通双站实体冒烟、既有 40 项含基准与画像漂移守卫）。 |
| `pnpm --filter @senkiro/route-engine build` | 退出 0 | `tsc -p tsconfig.build.json` 构建与 `.d.ts` 生成通过。 |

说明：当前集成基线 `origin/integration/phase-2@5cbb642` 尚未合入 `P2-D1` M2 的真实关西服务模式数据，因此本次 M4 验证全部为**合成夹具验证**。经 `git grep` 核对全仓暂无其他包导入 `@senkiro/route-engine`，未复跑全仓测试套件；真实数据查询与跨包联调待 `P2-D1` M2 合入及 `P2-W2` 集成阶段复测。

### M1–M3 历史实测（供溯源）

| 命令 | 实际结果 |
| --- | --- |
| `pnpm install --offline --frozen-lockfile` | 初始化重试退出 0，离线安装 199 个包。默认沙箱初次尝试报 `EPERM`。 |
| `pnpm install --offline` | M1 更新新包 importer 时退出 0。M3 曾尝试引入现有 Node 类型版本，离线缓存缺传递依赖的解析元数据，已撤回尝试并采用 Node 原生脚本，最终锁文件无该依赖变更。 |
| `pnpm --filter @senkiro/route-engine generate:hub-transfers` | 退出 0，生成三座枢纽的 570 条画像。 |
| `pnpm --filter @senkiro/route-engine check` | 三个里程碑最终均退出 0。最终 Biome 检查 27 个文件，TypeScript 通过。 |
| `pnpm --filter @senkiro/route-engine test` | 三个里程碑分别通过 16、28、40 项。最终 6 个测试文件通过。 |
| `pnpm --filter @senkiro/route-engine bench` | 退出 0，三项预算均达标，见下表。 |
| `pnpm check` | 退出 0，Biome 检查 373 个文件，11 个类型检查任务通过。 |
| `pnpm build` | 退出 0，11 个构建任务通过。 |
| `pnpm test` | 退出 0，19 个任务通过。各包合计 74 个测试文件、659 项通过。 |

全仓三项验收使用 `TURBO_FORCE=true`，0 个缓存命中。Web 测试输出包含 jsdom 的 `Window.scrollTo()` 未实现提示，测试退出码为 0。

基准运行于 Windows、Node v24.15.0、13th Gen Intel(R) Core(TM) i9-13900HX。合成网络含 864 站、36 个服务模式、846 个区段和 34 条换乘记录。两类查询各预热 35 次、测量 200 次，商圈两端各 8 站。测试断言采用规范预算的 4 倍。

| 项目 | 实测 | 规范预算 |
| --- | ---: | ---: |
| 索引构建 | 42.53 ms | ≤ 500 ms |
| 单站查询 p50 / p95 | 0.96 / 1.26 ms | p95 ≤ 25 ms |
| 商圈查询 p50 / p95 | 10.39 / 12.34 ms | p95 ≤ 100 ms |

`integration/phase-2` 核对至 `7115037` 时还未包含 P2-D1 M2。冒烟使用合成站点和服务，覆盖梅田商圈到京都四条、京都站两条查询，各保留 JR 新快速、阪急、京阪和新干线类方案。阪急↔堺筋线、近铁↔乌丸线、京阪京津线↔东西线、阪神↔近铁四组均在夹具中识别为一段乘车。真实数据查询、真实运营网络基准、Web Worker 浏览器接线和 Exit Gate 2 E2E 待 P2-W2 复测。

## Contract Requests

无新增。此前提出的逐班运营日问题已由主控裁定。`RouteNetworkInput.resolveServiceDay` 只有明确返回 `true` 时才启用查询日的逐班班次。缺省、`false` 或 `null` 时按服务模式回退到可用的 `ServiceFrequency`。两者均无的模式不参与路由。共享契约未改动。

## 5. 来源与诚实性

- 节假日来源已登记为 `sk:source:jp:cao-syukujitsu`。核对日期为 2026-11-30。收录 2026–2027 年法定节假日、补假和国民休日的日期，加工为 `YYYY-MM-DD`。内阁府网站条款对未另行注明的内容适用 PDL 1.0，允许商业使用和再分发，要求标明来源及加工，且与 CC BY 4.0 兼容，无相同方式共享义务。年份范围外只按星期分类。[内阁府节假日表](https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html) · [内阁府网站利用条款](https://www.cao.go.jp/notice/rule.html) · [日本数字厅 PDL 1.0](https://www.digital.go.jp/resources/open_data/public_data_license_v1.0)
- 间隔乘车段只输出已核实的所需时分和可用的间隔估计，逐班时刻、班次 ID 和列车番号各为 `null`。区间间隔用中点的一半估计等候，最大值取区间上界。任一间隔未知时，方案的预计时长和最大时长为 `null`。混合模式另用保守时钟界限验证逐班接续，前段最大等候未知时不承诺可赶上的逐班接续。
- `walkingMinutes` 恒为 `null`。商圈未添加成员站之间的换乘边。画像中的无台阶路径如含未核实链接，方案无台阶状态保持 `null`。物理链无法唯一确定时，乘车段的 `segmentIds` 留空，待数据能区分后供计价和行程记录使用。
- 初次请求报价时，每组必选附加产品取数据列出的首项，座席变更走 Worker 的 `fare` 请求。缺计算器时，最便宜排序退化为最快，未定价方案附 `fare-unavailable`。独立 `fare` 和 `quote` 请求返回带原因且无金额的 `UNSUPPORTED` 结果。
- Worker 处理器支持取消仍待处理的请求，已完成的请求保留其原响应。异步加载被取消后不会安装网络。区段索引和计划查询在处理器内同步运行，浏览器无法在这一段执行中插入新的取消消息。
- 仓库未纳入任何密钥、原始时刻表或生产合成运价。逐班时刻、虚构地理关系和合成金额只出现在测试夹具。

## 6. 交接

`P2-W2` 可从包入口导入 `buildRouteNetwork`、`planRoute`、`hubTransferProfiles` 和 `createRouteWorkerHandler`。处理器接收 `unknown` 消息并返回 `Promise<RouteWorkerResponse>`。`loadNetwork(region)` 可以返回网络输入或已构建的索引，两者均可由异步懒加载取得。P2-D1 的数据合入后，用真实关西服务数据复测本报告中的合成验收场景及性能目标。

## 7. M4 恢复说明（2026-12-01）

- [x] M4 直通边界交接及回归测试。已完成 `src/ride-path.ts`、`src/network.ts`、`src/search.ts`、`src/itinerary.ts` 实现及三类最小夹具测试（并补测四组关西直通双站实体冒烟），包级 `check` / `test` / `build` 全部通过。
- `git merge origin/integration/phase-2` 已快进至 `5cbb6425b274ff3948f240aedfb0278ddf693786`。交接前 `git status --short --branch` 干净，`HEAD` 与跟踪引用一致。`38d5851` 是最近一次已通过包级检查、40 项包测试、基准和全仓验收的本分支代码提交。第 3 节为 M1–M3 的历史实测，快进后尚未重跑 M4 验证。
- 主控冻结规则见 [README §6.9](../phase-2/README.md#69-p2-d1-m2-阻塞裁定直通边界的两个车站实体2026-12-01--主控-claude) 和 [Phase 2 规范](../../03-phase2-route-fare-spec.md)。规范正文的「直通边界交接」目前列在 §3.2。P2-D1 M2 在本次基线尚未合入，由数据单元继续交付。

恢复时先查看 `src/network.ts` 的 `rideSections`、`src/ride-path.ts` 的 `betweenStops` / `sections` 和 `src/itinerary.ts` 的 `buildRide`。现有 `betweenStops` 对完全无路径和具有多个可能物理链的情况均返回 `null`，只有前者可尝试边界交接。现有 `sections` 只将缺口记为未知区段，RAPTOR 仍可扫描这段服务，负例须验证不合规断口对应的模式不会出现在查询结果中。现有 `buildRide` 以乘车覆盖线路判定直通，须验证合法交接保留实际区段和按乘车顺序排列的运营商。

### Gemini 启动提示词

```text
你接手 SENKIRO Phase 2 的 P2-S1 M4「直通边界交接」。用简体中文交流和写报告，Git 提交说明用英文。

工作树 E:\Workteree\SENKIRO\p2-route-engine，分支 feat/p2-route-engine。先核对 git status 和日志，阅读 docs/dispatch/reports/p2-s1-route-engine.md 的 M4 恢复说明、docs/dispatch/HANDOFF_PROTOCOL.md、docs/dispatch/phase-2/README.md §6.9，以及 docs/03-phase2-route-fare-spec.md 中的「直通边界交接」裁定。原会话已按要求把 origin/integration/phase-2 快进到 5cbb642，M4 代码尚未改动。若跟踪引用已有新提交，先核对集成线再按派单合入。M1–M3 已交付，无需重做。

在网络构建阶段识别合法交接。模式中相邻两个站实体之间无区段路径，且两站属于同一已登记的 StationComplex，该 ServicePattern 的 throughServiceId 所指记录的 boundaryStationId 是其中之一，两站运营商不同且均在该 ThroughService.operatorIds 中，才视为同一段乘车的边界交接。两站沿用数据提供的相等 StopOffset。保留两个停站实体及两侧实际区段，交接本身不产生区段、换乘或额外时间。跨边界的乘车段保留 throughServiceId 和乘车顺序下的运营商。无路径但不满足条件的模式应拒绝。区分无路径与路径歧义，沿用既有物理区段和普通换乘行为。不要新增数据字段或轨道区段。

新增三类最小夹具测试：合规交接在 maxTransfers=0 时仍为一段 ride，断言停站、运营商顺序、实际区段和时长。同复合体但非该直通边界、不同复合体均不得通过缺口。优先查看 packages/route-engine/src/ride-path.ts、network.ts、itinerary.ts 和 tests/phase2-smoke.test.ts。只改 packages/route-engine/** 和本报告。无需更改共享契约、根配置或依赖。若出现契约缺口，记录到报告 ## Contract Requests 后停下。

执行 pnpm --filter @senkiro/route-engine check 和 pnpm --filter @senkiro/route-engine test。若发现跨包行为风险，再做相应验证。记录实际命令、结果和覆盖范围。若真实 P2-D1 M2 仍未集成，明确标注夹具验证。全绿后将报告状态改为 READY_FOR_MERGE (M4)，完成一个英文 M4 提交，附 Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>。核对提交白名单、工作树和 HEAD，不 push。
```
