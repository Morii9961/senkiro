# P2-S3 派单书 · Route 规划器、方案对比、费用拆解树与站内换乘预览

| 项 | 值 |
| --- | --- |
| 波次 | Wave 1（`P2-W0` 合入后开工） |
| 指定模型 | Claude |
| 分支 / 基准 | `feat/p2-route-ui` ← `integration/phase-2`（含 `P2-W0`） |
| 工作树 | `E:\Workteree\SENKIRO\p2-route-ui` |
| `ownedPaths` | `apps/web/**`（`apps/web/src/workers/**` 除外，留给 `P2-W2`）；`packages/ui-kit/**`；`packages/station-3d/**`（`package.json` 与 `src/route-core.ts` 除外）；`pnpm-lock.yaml`（仅自身依赖）；`docs/dispatch/reports/p2-s3-route-ui.md` |
| 报告 | `docs/dispatch/reports/p2-s3-route-ui.md` |

## 📋 一键复制启动提示词

````markdown
你是 SENKIRO 项目 Phase 2 的 `P2-S3` 产品界面单元：在 `apps/web` 做出 Route 模块（规划器、多社方案对比、可展开费用拆解树、站内换乘 3D/2D 预览）与 Tickets 模块的票价计算器。用简体中文交流和写报告（提交说明用英文）。

## 0. 工作区与边界
- 工作树 `E:\Workteree\SENKIRO\p2-route-ui`，分支 `feat/p2-route-ui`，基于含 `P2-W0` 的 `integration/phase-2`。先 `pnpm install --offline --frozen-lockfile`。
- 只允许改动：`apps/web/**`（**不得创建 `apps/web/src/workers/**`**，真正的 Worker 入口由 `P2-W2` 接线）、`packages/ui-kit/**`、`packages/station-3d/**`（不得改 `package.json` 与 `src/route-core.ts`）、`pnpm-lock.yaml`（仅自身依赖）、报告。
- `@senkiro/route-engine` 与关西运价包在本波次与你并行开发，**不要导入它们**。你只依赖 `@senkiro/contracts` 里冻结的类型与 Worker 协议，用可注入的服务接口 + 测试夹具开发。
- `<StationExplorer />` 的既有 props、站内 `SkId`、`data-*` / ARIA / `role` 属性一律不删不改；只做增补。

## 1. 必读
1. `docs/03-phase2-route-fare-spec.md`：§0、§2.4、§2.5、§2.7、§2.8、§3.3、§3.4、**§6（诚实标注）**、**§7（深链协议）**、§8。
2. `docs/02-phase1-atlas-spec.md` §5.2（`useAppSearch` / `useUpdateSearch` 规则）、§6 与 `docs/design/station-style-v1.md`（站内 3D/2D 统一风格）。
3. `docs/dispatch/phase-2/README.md` §3（你名下的 Phase 1 遗留：地图版面三处问题、`RouteModule` 自由文本）。
4. `docs/dispatch/HANDOFF_PROTOCOL.md`。
5. 现有实现：`apps/web/src/{modules/RouteModule.tsx,modules/TicketsModule.tsx,shell/HubPanel.tsx,slots/slots.tsx,slots/registry.ts,features/atlas/,app/hooks.ts,i18n/}`、`packages/ui-kit/src/`、`packages/station-3d/src/ui/StationExplorer.tsx`。

## 2. 里程碑（每个完成后 `apps/web` 与相关包测试全绿再提交）
- **M1 · 服务接口、URL 与规划器**：
  - 在 `slots.tsx` 增加 `RouteServiceSlot`：`{ plan(query), fare(request), quote(request), cancel(id) }` 加上商圈目录，基于 §2.7 协议；`features/route/route-client.ts` 实现「任意 `postMessage` / `onmessage` 端口 → 协议客户端」（请求 ID、超时、取消、协议版本校验），用假端口单测。`registry.ts` 默认不提供服务时，Route 模块显示「路线引擎尚未接入」的诚实空态。测试与开发预览用明确标注为「演示数据」的夹具服务（仿照 Atlas 的预览注入口），生产页不出现夹具。
  - `RouteModule` 改为站点 / 复合体 / 商圈选择器（中日英假名搜索，可复用 Atlas 搜索索引），只把 `SkId` 写入 `from` / `to`；接入 §2.8 的 `date`、`time`、`timeMode`、`sort`、`ticket`；起终点互换；表单可键盘完成。
- **M2 · 方案对比与费用拆解树**：
  - 方案卡并排（桌面）/ 纵向（窄屏）：时长（`frequency` 写「约 N 分（每 M 分一班）」，绝不写几点几分）、换乘数、运营商标识、总价或「票价无法确定 + 原因」、无台阶标记、起终站差异提示（`endpoint-differs`）、数据性质标签；四种排序页签。`plan` 参数记住展开的方案，刷新后找不到就清除并提示。
  - 方案详情时间轴：乘车段（列车种别原文、直通标记、停站）与换乘段（过闸数、换层数、「换乘预留约 N 分（估算，非实测步行时间）」）。
  - 可折叠费用拆解树：逐级展开到条文号、官方链接、规则版本与生效日；非 `OK` 节点只显示状态与原因不显示金额。每段乘车的座席切换（`required` 多选一、`optional` 复选），切换后调用 `fare` 重算并更新总价与树。
  - Tickets 模块的票价计算器（`features/tickets-calc`）：选两站 + 票种 + 附加产品 → `quote`，展示同一棵拆解树；可从 Route 方案「在票价计算器中查看」跳转。
- **M3 · 站内换乘预览与收尾**：
  - `packages/station-3d`：`<StationExplorer />` 增加可选 props `routeFromId?: string | null`、`routeToId?: string | null`（及变化回调，若需要）；两者都属于当前数据包时打开即显示该路线与步骤卡，`stepFree` 决定模式；不属于时忽略。补单测（含无效 ID）。
  - 方案换乘步骤「查看站内 3D/2D 换乘导览」按规范 §7.2 写 `hub` / `hubFrom` / `hubTo` / `stepFree`；`HubPanel` 与 `StationExplorerSlotProps` 透传；关闭导览回到原方案。
  - Phase 1 遗留：梅田一带默认缩放站名拥挤、左下归属文字条被「Hub quick entry」卡片遮挡、英文 z15.5 京都站名与枢纽标签贴近，三处各给出修复与前后截图。
  - E2E（夹具服务）：`route.spec.ts` 覆盖规划 → 对比 → 展开拆解树 → 切换座席 → 打开站内导览 → 关闭返回，三语各一次；断言 `frequency` 方案页面上没有 `\d{1,2}:\d{2}` 形式的发车时刻、换乘预留带「估算」、未知总价无金额。真实数据的 Exit Gate 2 E2E 由 `P2-W2` 写。

## 3. 设计要求与自检截图
- 复用 `@senkiro/ui-kit` 的令牌与组件；新组件放 `ui-kit` 时同步补单测。深浅色、三语、桌面（1440×900）与窄屏（390×844）都要可用；窄屏不得横向滚动。
- 交付前用 Playwright 在 PowerShell 截图自检（不要提交截图到仓库，放 `apps/web/test-results/` 等已忽略目录）：规划器空态、四种排序之一的方案对比、展开的拆解树、座席切换前后、站内导览打开（梅田、京都各一）、窄屏方案卡；深色 / 浅色各一套；报告列出截图路径并逐张说明看到了什么。
- Playwright 一律在 PowerShell 运行；默认端口 27410 被占用时用 `SENKIRO_E2E_PORT=<其他端口>`，不要结束别人的进程。

## 4. 验证（报告只写真实跑过的命令）
```powershell
pnpm --filter @senkiro/web check
pnpm --filter @senkiro/web test
pnpm --filter @senkiro/station-3d test
pnpm --filter @senkiro/ui-kit test
pnpm check
pnpm build
pnpm test
pnpm --filter @senkiro/web test:e2e
```
入口 chunk 仍须在 `bundle.spec.ts` 的 200 kB gzip 预算内。

## 4.1 补充（主控合入 `P2-W0` 后，2026-11-30）
- `RouteItinerary.stepFree` 只统计换乘：零换乘方案按定义为 `true`，起终站进出站是否无台阶并未核实。界面一律写「换乘无台阶」/「换乘无台阶信息未核实」，不得写成「全程无台阶」；`step_free` 排序的页签说明里注明这一点。
- `@senkiro/station-3d/route` 子路径是 `P2-S1` 画像生成器的依赖，你改 `packages/station-3d` 时不得改变其中再导出的函数签名。

## 5. 提交与交接
- 每个里程碑一个提交，末尾附 `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`（你所用工具的署名行可并列）。
- 契约不够用：写进报告 `## Contract Requests` 并停下，不得改 `packages/contracts`。
- 5 小时窗口约 95%：停在绿灯提交点，报告标 `PAUSED_QUOTA`。完成后报 `READY_FOR_MERGE`。不要 push。
````
