# P2-W0 派单书 · Phase 2 契约与 `station-3d/route` 子路径

| 项 | 值 |
| --- | --- |
| 波次 | Wave 0（合入后放行 Wave 1） |
| 推荐模型 | GPT / Codex 或 Claude |
| 分支 / 基准 | `feat/p2-w0-contracts` ← `integration/phase-2` |
| 工作树 | `E:\Workteree\SENKIRO\p2-w0-contracts` |
| `ownedPaths` | `packages/contracts/**`；`packages/station-3d/package.json`；`packages/station-3d/src/route-core.ts`（新建）；`packages/station-3d/tests/route-core.test.ts`（新建）；`docs/dispatch/reports/p2-w0-contracts.md` |
| 报告 | `docs/dispatch/reports/p2-w0-contracts.md` |

## 📋 一键复制启动提示词

````markdown
你是 SENKIRO 项目 Phase 2 的 `P2-W0` 工作单元：实现 Phase 2 冻结契约。用简体中文写报告与提交说明以外的交流（提交说明用英文）。

## 0. 工作区
- 仓库工作树：`E:\Workteree\SENKIRO\p2-w0-contracts`，分支 `feat/p2-w0-contracts`，基于 `integration/phase-2`。先 `pnpm install --offline --frozen-lockfile`（失败再去掉 `--offline`）。
- 只允许改动：`packages/contracts/**`、`packages/station-3d/package.json`、新建 `packages/station-3d/src/route-core.ts`、新建 `packages/station-3d/tests/route-core.test.ts`、报告 `docs/dispatch/reports/p2-w0-contracts.md`。其他任何文件（含根 `package.json`、`docs/` 其余文件、别的包）一律不改；发现需要改，写进报告的 `## Contract Requests` 后停下。
- 不新增任何依赖。

## 1. 必读
1. `docs/03-phase2-route-fare-spec.md` §0–§2（**§2 是你的全部需求，字段名、可选性、联合成员必须逐字一致**）、§6。
2. `docs/01-domain-contract-v1.0.md` §1（诚实性铁律）、§3、§5.3、§5.4、§6、§7（增补记录，含 §7.3 本次清单）。
3. `docs/dispatch/HANDOFF_PROTOCOL.md`（报告模板、95% 停机规程）。
4. 现有实现：`packages/contracts/src/{ids,fare,service,station,app-search-params,guards,index}.ts` 与 `packages/contracts/tests/`；`packages/station-3d/src/{graph,route}/` 与 `package.json`。

## 2. 里程碑（每个完成后包级测试全绿再提交）
- **M1 · ID、枚举、服务增补**：`ids.ts` 增加 `area` 前缀（正则、`EntityIdPrefix`）；`fare.ts` 的 `SurchargeType` 增加 `'a_seat'`；`service.ts` 增加 `HeadwayBand`、`StopOffset`、`ServiceFrequency`、`ServiceFareProducts`、`ServicePattern.fareProducts?`、`ServiceGraph.frequencies?` 与守卫 `assertServiceFrequency`。随后跑**全仓** `pnpm typecheck`，确认 `'a_seat'` 没有让其他包的穷举 `switch` 报错（报错就停下写 Contract Request，不要去改别的包）。单测：ID 正反例、`assertServiceFrequency` 的站序不一致 / 偏移倒退 / 间隔 min>max / 空 `sourceIds` 四类拒绝。
- **M2 · 路由与方案运价**：新建 `route.ts`（§2.4 全部类型、`ROUTE_SORT_STRATEGIES`、`DEFAULT_ROUTE_QUERY_OPTIONS`、`parseRoutePlaceRef`、`isItineraryId`、`assertRouteItinerary`）；`fare.ts` 增加 §2.5 方案运价类型、`createUnpricedItineraryFare`、`assertHonestItineraryFare`；`station.ts` 增加 §2.6 `HubTransferMetrics`、`HubTransferProfile`。单测必须覆盖：非 `OK` 方案运价带金额被拒、`OK` 但组件之和不等被拒、组件含非 `OK` 却标 `OK` 被拒、树节点非 `OK` 带金额被拒；`assertRouteItinerary` 拒绝首尾为 transfer、腿不交替、`frequency` 段带时刻或列车番号、`stepFree` / `gatePasses` 汇总与腿不一致；`walkingMinutes` 在类型上只能是 `null`（用 `// @ts-expect-error` 断言）。
- **M3 · Worker 协议、URL、子路径**：新建 `route-worker.ts`（§2.7 类型与 `parseRouteWorkerRequest` / `parseRouteWorkerResponse`，用 Zod，非法输入返回 `null`、从不抛异常）；`app-search-params.ts` 增加 §2.8 八个可选参数（逐项回退、`serialize` 往返一致；既有 `from` / `to` 解析不变）；`index.ts` 导出新模块。`packages/station-3d/package.json` 增加 `"./route"` 出口（开发与 `publishConfig` 两处，仿照现有写法）指向新建的 `src/route-core.ts`，该文件只再导出 `graph/build`、`graph/policy`、`route/search`、`route/transfers` 的纯函数与类型；`tests/route-core.test.ts` 递归检查 `route-core.ts` 的导入图，断言不含 `react`、`react-dom`、`three`，并用现有夹具跑一次 `findStationRoute`。

## 3. 验证（报告里只写真实跑过的命令与结果）
```powershell
pnpm --filter @senkiro/contracts check
pnpm --filter @senkiro/contracts test
pnpm --filter @senkiro/station-3d test
pnpm check
pnpm build
pnpm test
```
全仓 `pnpm test` 的总数与合入前基线（544）相比只能增加。

## 4. 诚实性
- 本单元只写类型、守卫与单测，不写任何铁路事实。测试夹具里的站名、金额用明显虚构的 ID（如 `sk:station:test:a`）并在注释标明是夹具。
- 守卫必须「失败即拒」：任何无法证明诚实的输入都拒绝。

## 5. 提交与交接
- 每个里程碑一个提交，提交说明末尾附：
  `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`（你所用工具自己的署名行可并列）。
- 完成后写报告（模板见交接规程 §4），`Status: READY_FOR_MERGE`，列出 `git diff --name-only integration/phase-2...HEAD`。
- 5 小时窗口用到约 95%：停在绿灯提交点，报告标 `PAUSED_QUOTA`，写清最新 SHA、已完成里程碑、下一步。
- 不要 push，不要合并任何分支；交给主控核验。
````
