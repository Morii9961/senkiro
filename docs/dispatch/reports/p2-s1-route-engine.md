# 交接报告 · P2-S1 路由引擎

- **Status** `READY_FOR_MERGE`
- **Branch** `feat/p2-route-engine`
- **Base Commit** `b763646`（含 P2-W0 和主控逐班运营日裁定，通过 `d499093` 合入）。
- **Head Commit** 包含本报告的 M3 提交 `feat(route-engine): add transfer profiles and worker handling`。
- **Model Used** GPT-6（Codex）

## 1. 路径核对

相对 `integration/phase-2` 的改动限于 `packages/route-engine/**`、`pnpm-lock.yaml` 和本报告。锁文件只增加新包的 importer。运行时依赖只有 `@senkiro/contracts`。画像生成器从三个工作区开发依赖读取数据与纯寻路接口，其中站内路由只经 `@senkiro/station-3d/route` 导入。

## 2. 已完成里程碑

- [x] M1（`58aee38`）构建站点、停靠和换乘 CSR 索引，包含确定性网络版本、运营日历和五类预留规则测试。哈希覆盖序列化网络数据，宿主运营日函数的运行行为不参与哈希。
- [x] M2（`f8ee5aa`）交付四种排序、正反向分轮 RAPTOR、复合体和商圈展开、站对帕累托筛选、直通与运价回调。可达的起点成员优先获得一条方案，最终数量服从 `maxItineraries`。
- [x] M3 生成梅田 342 条、京都 72 条、新宿 156 条换乘画像，逐项比对通过。完成换乘预览、Worker 协议、五项合成冒烟和基准。M3 同时补测了逐班与间隔混合方案的时长范围。

## 3. 实际验证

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
