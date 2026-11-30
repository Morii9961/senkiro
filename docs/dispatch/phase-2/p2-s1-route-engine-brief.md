# P2-S1 派单书 · `packages/route-engine`（RAPTOR 双时间模型 + Worker 处理器）

| 项 | 值 |
| --- | --- |
| 波次 | Wave 1（`P2-W0` 合入后开工） |
| 推荐模型 | GPT / Codex |
| 分支 / 基准 | `feat/p2-route-engine` ← `integration/phase-2`（含 `P2-W0`） |
| 工作树 | `E:\Workteree\SENKIRO\p2-route-engine` |
| `ownedPaths` | `packages/route-engine/**`（新包）；`pnpm-lock.yaml`（仅新包依赖）；`docs/dispatch/reports/p2-s1-route-engine.md` |
| 报告 | `docs/dispatch/reports/p2-s1-route-engine.md` |

## 📋 一键复制启动提示词

````markdown
你是 SENKIRO 项目 Phase 2 的 `P2-S1` 核心算法单元：新建 `@senkiro/route-engine`。用简体中文交流和写报告（提交说明用英文）。

## 0. 工作区与边界
- 工作树 `E:\Workteree\SENKIRO\p2-route-engine`，分支 `feat/p2-route-engine`，基于含 `P2-W0` 的 `integration/phase-2`。先 `pnpm install --offline --frozen-lockfile`。
- 只允许改动：`packages/route-engine/**`（新建）、`pnpm-lock.yaml`（新包依赖自动更新）、报告。根 `package.json`、`turbo.json`、`tsconfig.base.json`、`biome.json` 不改（`packages/*` 已被工作区、Turborepo 与根 Vitest 自动收录）。
- 依赖：运行时只依赖 `@senkiro/contracts`。`@senkiro/station-3d`（**只能经子路径 `@senkiro/station-3d/route`**）、`@senkiro/data-stations`、`@senkiro/data-kansai` 只作 `devDependencies`，用于画像生成脚本与测试。不依赖 `@senkiro/fare-engine`（运价由调用方注入）。不引入其他第三方运行时依赖。
- 新包的 `package.json`、`tsconfig*.json`、`vitest.config.ts` 仿照 `packages/fare-engine` 的写法（`type: module`、`sideEffects: false`、`exports` + `publishConfig.exports`、`check` / `typecheck` / `build` / `test` 四个脚本）。

## 1. 必读
1. `docs/03-phase2-route-fare-spec.md`：§0、§2.3–§2.7（你消费与产出的全部类型）、**§3（你的需求）**、§4.3–§4.4、§6、§8 第 2、3、6 项。
2. `docs/01-domain-contract-v1.0.md` §1、§5.2、§5.3、§7.3。
3. `docs/dispatch/HANDOFF_PROTOCOL.md`。
4. 参考实现：`packages/domain-core/src/{track-graph,service-graph}.ts`、`packages/station-3d/src/route/search.ts`（经 `./route` 子路径使用）、`packages/data-kansai/src/hub-lines.ts`、`packages/contracts/src/route.ts`。

## 2. 里程碑（每个完成后包级测试全绿再提交）
- **M1 · 网络索引与日历**：`buildRouteNetwork(input: RouteNetworkInput)` 把站点、服务模式、停站偏移、换乘边压成 `Int32Array` / `Float64Array` CSR；`networkVersion` 为输入的确定性哈希；只收录 `ServiceFrequency` 中偏移非 `null` 的停站。日历：内阁府「国民の祝日」2026–2027 年数据（先核对许可文本并写进报告与 `SourceRecord`），`dayTypeOf(date)` → `weekday | saturday | holiday`，与 `HeadwayBand.dayType`（含 `saturday_holiday`、`daily`）匹配。换乘规则 `sk-transfer-allowance-v1` 按规范 §3.4 实现为纯函数并单测每一行。全部用手写夹具网络测试（ID 用 `sk:station:test:*`），不依赖真实数据。
- **M2 · RAPTOR 与方案组装**：分轮 RAPTOR，`timetable` 与 `frequency` 两种时间模型（§3.2）；直通识别（跨 `ThroughService` 的同一服务模式算一段乘车）；商圈 / 复合体展开与「每个起点成员至少一条」规则；帕累托去支配；四种排序（§3.3，`cheapest` 用注入的 `fareCalculator`，未注入时退化并写明原因）；输出过 `assertRouteItinerary` 的 `RoutePlanResult`，`warnings` 按 §2.4 代码生成。夹具测试必须覆盖：直通不计换乘；`frequency` 段无时刻无列车番号；间隔未知时 `expectedMinutes` / `maxMinutes` 为 `null`；`step_free` 剔除 `stepFree === false` 的方案并把 `null` 排后；`maxTransfers` 上限；关东查询返回 `UNSUPPORTED_REGION`；无路时 `NO_ROUTE`。
- **M3 · 换乘画像、Worker 处理器、基准**：
  - 画像生成脚本（`scripts/generate-hub-transfers.ts`）：经 `@senkiro/station-3d/route` 与 `@senkiro/data-stations` 为梅田、京都、新宿生成 `HubTransferProfile[]`（标准与无台阶两套指标，§3.6），写入 `src/generated/hub-transfers.ts`；新宿线路经 `@senkiro/data-kansai/hub-lines` 别名换算。漂移守卫单测：重新生成并与入库文件逐项一致。生成 `RouteTransferLeg.preview`（有画像时）。
  - `createRouteWorkerHandler({ loadNetwork, fareCalculator?, quoteCalculator? })`：纯函数消息处理器，实现 §2.7 全部消息与规则（每请求恰好一个响应、`cancel`、未初始化、协议版本不符、非法消息），用 `parseRouteWorkerRequest` 校验输入。不创建真正的 `Worker`（Worker 入口由 `P2-W2` 在 `apps/web` 接线）。
  - 真实数据冒烟（若 `P2-D1` M2 已合入 `integration/phase-2`，先 merge 再跑）：`sk:area:kansai:osaka-umeda` → `sk:area:kansai:kyoto-shijo` / `kyoto-station` 出现 JR、阪急、京阪、新干线或はるか方案；四组直通各识别为一段乘车。若 `P2-D1` 尚未合入，用夹具完成本项并在报告中说明待 `P2-W2` 复测。
  - 基准脚本 `pnpm --filter @senkiro/route-engine bench`：报告 CPU 型号、索引构建耗时、单站查询与商圈查询的 p50 / p95（目标见 §3.5）；单测中的断言放宽 4 倍。

## 3. 验证（报告只写真实跑过的命令）
```powershell
pnpm --filter @senkiro/route-engine check
pnpm --filter @senkiro/route-engine test
pnpm --filter @senkiro/route-engine bench
pnpm check
pnpm build
pnpm test
```

## 4. 诚实性
- `frequency` 模式绝不生成「几点几分」的出发 / 到达时刻或列车番号；时长输出 `[min, expected, max]`。
- `walkingMinutes` 恒为 `null`；换乘时间只来自 §3.4 规则并标 `allowancePolicy`。
- 没有 `ServiceFrequency` 的线路不参与路由，不得用平均速度等方式推算所要时分。
- 商圈只表示「可选起点」，不生成成员站之间的步行换乘。

## 5. 提交与交接
- 每个里程碑一个提交，末尾附 `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`（你所用工具的署名行可并列）。
- 契约不够用：写进报告 `## Contract Requests` 并停下，不得改 `packages/contracts`。
- 5 小时窗口约 95%：停在绿灯提交点，报告标 `PAUSED_QUOTA`。完成后报 `READY_FOR_MERGE`。不要 push。
````
