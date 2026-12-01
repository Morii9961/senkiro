# P2-W2 派单书 · Worker 接线、真实数据联调与 Exit Gate 2

| 项 | 值 |
| --- | --- |
| 波次 | Wave 2（`P2-D1`、`P2-S1`、`P2-S2`、`P2-S3` 全部合入后开工） |
| 指定模型 | Gemini |
| 分支 / 基准 | `feat/p2-w2-exit-gate` ← `integration/phase-2`（含 Wave 1 全部） |
| 工作树 | `E:\Workteree\SENKIRO\p2-w2-exit-gate` |
| `ownedPaths` | `apps/web/**`；`packages/local-db/**`（仅 M3 第 1 项）；`pnpm-lock.yaml`；`docs/dispatch/reports/p2-w2-exit-gate.md`。Wave 1 各包若需修缺陷，先在报告写明，经主控逐项特批后才可改 |
| 报告 | `docs/dispatch/reports/p2-w2-exit-gate.md` |

> 本派单书在 Wave 1 合入后由主控按实际合入情况补充「合入时已知问题」一节再发出；下面的提示词是骨架，届时只增不减。

## 合入时已知问题（主控随合入逐条追加）

- `P2-S3`（README §6.7）：商圈目录走主线程 `loadAreas`，接 `kansaiRouteNetwork.areas`；Worker 接线示例见 `docs/dispatch/reports/p2-s3-route-ui.md` §5.1；页脚「Phase 1 预览：票价、时刻与运行情报尚未接入」须改为如实描述。
- `P2-D1`（README §6.6）：Osaka Metro 谷町 / 四つ橋 / 堺筋三线 44 个区段 `operatingKm` 为 `null`（经批准）；涉及这些线路的运价依赖 `P2-S2` 用站对运价计算キロ计价。
- `P2-S1`（README §6.6）：基准只在合成网络上跑过；真实数据路由与性能在 M2 复测。
- `P2-S2`（README §6.8 / §6.11）：Morii 抽查 10 例黄金用例的清单在其报告中；Osaka Metro 站对缺失兜底补丁已合入（`cb88a69`）。
- `P2-D1` / `P2-S1`（README §6.9 / §6.10）：四组直通依赖的 `route-engine` 边界交接规则已合入（`P2-S1` M4 · `9976cce`）；部分服务方向发车间隔未核实，界面须如实显示「间隔未知」。

## 📋 一键复制启动提示词

````markdown
你是 SENKIRO 项目 Phase 2 的 `P2-W2` 收官单元：把路由引擎、关西运价与数据接进 Web Worker，用真实数据跑通 Route / Tickets 全链路，并完成 Exit Gate 2 的多浏览器 E2E。用简体中文交流和写报告（提交说明用英文）。

## 0. 工作区与边界
- 工作树 `E:\Workteree\SENKIRO\p2-w2-exit-gate`，分支 `feat/p2-w2-exit-gate`，基于含 Wave 1 全部合入的 `integration/phase-2`。先 `pnpm install --offline --frozen-lockfile`。
- 只允许改动 `apps/web/**`、`packages/local-db/**`（仅 M3 第 1 项）、`pnpm-lock.yaml` 与报告。`route-engine`、`fare-engine`、`data-kansai`、`station-3d` 等包发现缺陷时，写进报告并等待主控特批，不得直接修改。

## 1. 必读
1. `docs/03-phase2-route-fare-spec.md` 全文，**§7 深链与 §8 Exit Gate 2 是验收标准**。
2. `docs/dispatch/phase-2/README.md`（合入记录 §6 与遗留分拣 §3）及 Wave 1 四份报告 `docs/dispatch/reports/p2-{d1-kansai-data,s1-route-engine,s2-kansai-fares,s3-route-ui}.md`。
3. `docs/dispatch/HANDOFF_PROTOCOL.md`；Phase 1 收官单元的做法可参考 `docs/dispatch/reports/p1-w2-exit-gate.md`。

## 2. 里程碑
- **M1 · Worker 入口**：新建 `apps/web/src/workers/route.worker.ts`：懒加载 `@senkiro/data-kansai`（`kansaiTrackGraph`）与 `@senkiro/data-kansai/route`、`@senkiro/route-engine` 生成的换乘画像，构建网络；用 `@senkiro/fare-engine` 构造关西运价上下文并注入 `fareCalculator` / `quoteCalculator`；挂上 `createRouteWorkerHandler`。在 `slots/registry.ts` 把 `RouteServiceSlot` 接到这个 Worker（`new Worker(new URL(...), { type: 'module' })`），商圈目录取 `kansaiRouteNetwork.areas`。数据与引擎只能出现在 Worker 块与懒加载块中，入口 chunk 预算不变。
- **M2 · 真实数据联调**：逐项走通规范 §8 第 2–6 项；把联调中发现的问题按所属包写进报告（附复现步骤），等待主控处理。
- **M3 · Exit Gate 2 E2E 与收尾**：
  1. Phase 1 遗留 §5.8-1：`packages/local-db` 在预期的跨标签页占用冲突上静默 `NoModificationAllowedError` 控制台日志，E2E 去掉对应放行。
  2. `exit-gate-2.spec.ts`：大阪 / 梅田 → 京都 / 四条与 → 京都站四类方案、四种排序、四组直通分段计费（或诚实 `UNSUPPORTED`）、座席切换前后总价与拆解树、梅田与京都换乘一键打开预填路线的 `<StationExplorer />`（含无台阶模式）并返回、诚实性断言（无几点几分、换乘带「估算」、未知总价无金额、关东不支持）。Chromium 硬件 GPU + SwiftShader、Firefox、WebKit 四种配置全绿。
  3. 从 `RouteItinerary` 生成 `RideRecord` 草稿的纯函数与单测（规范 §8 第 8 项，不落库）。

## 3. 验证（报告只写真实跑过的命令）
```powershell
pnpm check
pnpm build
pnpm test
pnpm --filter @senkiro/route-engine bench
pnpm --filter @senkiro/web test:e2e
```
Playwright 一律在 PowerShell 运行；默认端口 27410 被占用时用 `SENKIRO_E2E_PORT=<其他端口>`，不要结束别人的进程。

## 4. 提交与交接
- 每个里程碑一个提交，末尾附 `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`（你所用工具的署名行可并列）。
- 5 小时窗口约 95%：停在绿灯提交点，报告标 `PAUSED_QUOTA`。完成后报 `READY_FOR_MERGE`。不要 push。
````
