# Dispatch Report — P2-S3

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p2-route-ui`
- **Base Commit**: `6ee0bcff3f4228e7809872960b69dce9a8d4ac54`（`integration/phase-2`，含 `P2-W0`）
- **Head Commit**: `252425c`（CR-01 文案提交；本报告随后单独提交）。里程碑：M1 `132e98f`、M2 `6f3d8ba`、M3 `5b8770b`；之后 `241b734`（附加费文案非穷举）、合并 `c58084d`（`origin/integration/phase-2`，含 CR-01 / `P2-S1` / `P2-D1` M1）、`252425c`（ひのとり两档三语文案）
- **Model Used**: Claude Opus 5.5（Claude Code）

## 1. Owned Paths Check

- 改动全部落在 `ownedPaths` 内：`YES`。没有创建 `apps/web/src/workers/**`；没有改 `packages/station-3d/package.json` 与 `src/route-core.ts`；没有改 `packages/contracts`；`pnpm-lock.yaml` 与 `packages/ui-kit` 未改动（无新依赖，现有 ui-kit 组件够用）。
- `git diff --name-only 6ee0bcf..5b8770b`（39 个路径；`241b734` 与 `252425c` 只再改其中的 `route-messages.ts`、`ItineraryDetail.tsx`、`TicketsCalculator.tsx`、`route-results.test.tsx`、`e2e/route.spec.ts`。合并 `c58084d` 带进来的是其他单元已验收的路径，本单元没有改动它们）：
  - `apps/web/src/features/route/`：`route-client.ts`、`route-errors.ts`、`lazy-route-service.ts`、`preview-port.ts`、`route-query.ts`、`route-places.ts`、`route-messages.ts`、`use-route-plan.ts`、`PlacePicker.tsx`、`RoutePlanner.tsx`、`RouteResults.tsx`、`ItineraryCard.tsx`、`ItineraryDetail.tsx`、`FareTree.tsx`、`route.module.css`
  - `apps/web/src/features/tickets-calc/`：`TicketsCalculator.tsx`、`quote-tree.ts`
  - `apps/web/src/`：`features/atlas/atlas-style.ts`、`modules/RouteModule.tsx`、`modules/TicketsModule.tsx`、`shell/AppShell.tsx`、`shell/AppShell.module.css`、`shell/CommandDock.tsx`、`shell/HubPanel.tsx`、`shell/HubQuickEntry.tsx`、`shell/HubQuickEntry.module.css`、`slots/slots.tsx`、`slots/registry.ts`、`slots/adapters/station-explorer.tsx`
  - `apps/web/tests/`：`route-client.test.ts`、`route-planner.test.tsx`、`route-results.test.tsx`、`fixtures/route-scenario.ts`、`e2e/route.spec.ts`、`atlas.test.tsx`、`shell.test.tsx`
  - `packages/station-3d/`：`src/i18n.ts`、`src/ui/StationExplorer.tsx`、`tests/explorer-route-prefill.test.tsx`
  - 报告提交后另加 `docs/dispatch/reports/p2-s3-route-ui.md`

## 2. Milestones Completed

- [x] **M1 · 服务接口、URL 与规划器**（`132e98f`）
  - `slots.tsx`：`RouteService` 槽位 `{ regions, preview?, loadAreas(region), plan(query), fare(request), quote(request), cancel(id) }`，每个调用返回 `{ id, result }`，`id` 即协议 `requestId`；`StationExplorerSlotProps` 增补 `routeFromId` / `routeToId`。
  - `route-client.ts`：任意 `postMessage` / `onmessage` 端口 → 协议客户端。`init`→`ready` 握手后才发请求；协议版本不符（含 v2 的 `ready` 过不了 v1 Schema 的情况）或 `protocol-mismatch` 错误让此后所有调用失败；每个响应都经冻结的 `parseRouteWorkerResponse`（Zod + 诚实守卫）校验，畸形或不诚实的响应直接拒绝、不进界面；超时与取消都会向 Worker 发 `cancel`，迟到的响应被忽略；`dispose()` 拒绝全部挂起调用并 `terminate`。`routeServiceFromPort({ regions, createPort, loadAreas })` 留给 `P2-W2` 接 Worker（每地区懒建一个端口）。
  - 默认 `registry.ts` 不提供路线服务：Route / Tickets 显示「路线引擎尚未接入……也不会编造」。
  - 演示数据注入口（仿 Atlas）：`window.__SENKIRO_ROUTE_PREVIEW__` 放一个 `RouteScenario` 时，应用在页内按 Worker 协议应答（同一个客户端、同一套响应校验），所有界面显示「演示数据……不能用于出行」。场景数据只在 `tests/fixtures/route-scenario.ts`，不进应用包；没有全局变量时生产页没有任何夹具。
  - `RouteModule`：起终点为站点 / 复合体 / 商圈组合框（复用 Atlas 搜索索引，中日英 + 假名 + 站号，商圈排前），只把 `SkId` 写进 `from` / `to`；`date`、`time`、`timeMode`、`sort`、`ticket` 读写 URL；互换；↑↓ / Enter / Esc 全键盘可完成。Phase 1 的自由文本链接（如 `from=梅田`）原样显示在输入框并提示重新选择，不规划。命令坞显示解析后的地名。
- [x] **M2 · 方案对比与费用拆解树**（`6f3d8ba`）
  - 方案卡桌面并排（Route 面板加宽到 `min(46rem, 100vw-2rem)`，卡片网格自动两列）/ 窄屏纵向：「约 N 分（每 M 分一班 / 首段每 M 分一班）」+「按发车间隔估算 min–max 分」，任何地方不出现几点几分；换乘次数；运营商标识（品牌色条）；总价或「票价无法确定」+ 状态 + 原因（不显示部分合计）；「换乘无台阶 / 换乘无台阶信息未核实 / 换乘有台阶」（按 §4.1 补充，从不写「全程无台阶」）；起终站与所选不同时显示「从 ○○ 出发 / 到达 ○○」，有 `endpoint-differs` 警告时高亮并显示警告原文；数据性质标签 + `ProvenanceTag`。
  - 四种排序页签写 `sort`；`step_free` 页签带说明「只统计换乘，起终站进出站是否无台阶并未核实……」。
  - `plan` 记住展开的方案；重算后找不到就 `replace` 清除并提示「方案已变化」。
  - 时间轴：乘车段（列车种别原文、线路、运营商、直通标记、上下车站、「约 N 分（每 M 分一班）」、停站）；换乘段（同站 / 闸内 / 出闸 / 未核实、过闸数、换层数、无台阶状态、「换乘预留约 N 分（估算，非实测步行时间）」+ 推算依据）。
  - 可折叠费用拆解树（「全部展开」）：逐级到条文号、官方链接（仅 http(s)）、规则版本、生效日；非 `OK` 节点只显示状态，不显示金额。
  - 座席切换：`required` 每组单选、`optional` 复选；初始选择从方案运价的附加费组件反推；切换后调用 `fare` 重算，重算期间不显示旧总价，卡片总价与拆解树同步更新；回到初始选择不再请求。
  - `features/tickets-calc`：两站（只接受车站）+ 日期 + 票种 + 附加产品 → `quote`，结果用同一棵拆解树（`quoteToTree`，非 `OK` 时结构上无金额）；方案详情「在票价计算器中查看」跳转并带上实际起终站。
  - 预算：规划器、计算器与演示注入口都改为懒加载块；入口块 gzip **185.7 kB**（预算 200 kB；不懒加载时为 206.5 kB，已超）。`lazyRouteService` 让加载前发出的调用也能取消。
- [x] **M3 · 站内换乘预览与收尾**（`5b8770b`）
  - `<StationExplorer />` 增加可选 `routeFromId` / `routeToId`：两者都是本数据包可作起终点的地点时，打开即显示该路线与步骤（`stepFree` 决定模式）；同一对 ID 不覆盖用户之后的改动，新的一对会替换；不属于本数据包时忽略并显示「链接中的换乘起终点不属于本站模型，已忽略」。新增 `data-route-prefill`（`applied` / `edited` / `ignored`）与导出函数 `routePrefill()`；既有 props、`SkId`、`data-*`、ARIA、`role` 均未删改；`@senkiro/station-3d/route` 未触碰。单测 6 例（含无效 ID、跨数据包 ID、同 ID 自指）。
  - 换乘步骤「查看站内 3D/2D 换乘导览」按 §7.2 写 `hub` / `hubFrom` / `hubTo` / `stepFree`（`module` 保持 `route`）；`HubPanel` → `StationExplorerSlotProps` → 适配器透传；关闭导览清除 `hub` / `hubFrom` / `hubTo`（及 `level` / `selection`），`plan` 不变，回到原方案。
  - Phase 1 遗留 §5.8-4 三处（前后截图见 §5.2）：
    1. 梅田一带默认缩放（z9.43）站名拥挤：3D 枢纽成员站在 z12 以下不单独标注（枢纽标签已经指明该地，被选中时例外）；枢纽标签与「3D」徽标移到站名图层之上先行放置并保留碰撞区；站名改用可变锚点（右 / 左 / 上 / 下），撞到就换位置。用的是瓦片已有的 `complex_id` 属性，不需要改 PMTiles。
    2. 左下归属文字条被「Hub quick entry」卡片遮挡：卡片测量自身高度，壳层据此把 MapLibre 左下控件抬到卡片上方（卡片隐藏时复位）。
    3. 英文 z15.5「Kyoto Station (JR West)」与枢纽标签「Kyoto」贴近：同上的放置顺序 + 可变锚点，JR 西日本站名改放到点的左侧。
  - `tests/e2e/route.spec.ts`（演示服务）：三语各一次「键盘规划 → 排序对比 → 展开方案与拆解树 → 切换座席（A 座席 / 新干线指定席）→ 打开京都站内导览（断言 `applied` 与 `step_free`）→ 关闭返回（`plan` 保留）」；另有梅田导览、计算器跳转、无注入时的空态；断言 `frequency` 方案页面无 `\d{1,2}:\d{2}`、换乘预留带「估算 / 推定 / estimate」、未知总价卡片无金额。

- [x] **CR-01 跟进**（`241b734`、`c58084d`、`252425c`）
  - 附加费文案改为 `Partial<Record<SurchargeType, string>>`，统一经 `surchargeLabel(copy, product)` 读取：有文案显示文案，没有就显示原始产品 ID（不会把 `toString` 之类的继承键当文案）。以后契约再增成员不会类型报错，也不会出现空白选项。
  - 主控合入 CR-01 后 `git merge origin/integration/phase-2`（无冲突），补上 `hinotori_regular` / `hinotori_premium` 三语文案；旧值 `hinotori` 改标「未指定车厢档位」；票价计算器只提供两档，不再提供旧值。
  - 顺带修了一个时序问题：Tickets 计算器单测在懒加载块还没到时就同步查询，偶发失败；改为等待后查询，连跑三次全过。

## 3. Verification Results (Real Runs Only)

均为实际运行（PowerShell，工作树 `E:\Workteree\SENKIRO\p2-route-ui`）。

**最终 Head `252425c`（已合并集成线）**

- `pnpm --filter @senkiro/web check` → Exit `0`，0 错 0 警。
- `pnpm --filter @senkiro/web test` → Exit `0`，11 文件 **161/161**。
- `pnpm check` → Exit `0`，Biome 399 文件 0 错 0 警，turbo typecheck 11/11（含新包 `route-engine`）。
- `pnpm build` → Exit `0`，turbo 11/11。
- `pnpm test` → Exit `0`，turbo 19/19，全仓 **738/738**（contracts 167、route-engine 40、data-kansai 48、station-3d 139、web 161，其余与基线相同）。
- `pnpm --filter @senkiro/web test:e2e` → Exit `0`，**91/91**（4.7 min）：`chromium` 50、`chromium-software`（SwiftShader）7、`firefox` 17、`webkit` 17；`bundle.spec.ts` 实测入口 + 静态块 gzip 179.6 kB（预算 200 kB）。

**M3 Head `5b8770b`（合并前）**

- `pnpm --filter @senkiro/station-3d test` → Exit `0`，19 文件 **139/139**（基线 133，新增 6）。
- `pnpm --filter @senkiro/ui-kit test` → Exit `0`，8 文件 **31/31**（未改动）。
- `pnpm --filter @senkiro/web test` → 160/160；`pnpm check` 10/10；`pnpm build` 10/10，入口块 gzip 185.7 kB；`pnpm test` 18/18，全仓 664/664（基线 619）。
- `pnpm --filter @senkiro/web test:e2e`（默认端口 27410，空闲）→ Exit `0`，**91/91**（5.1 min）：`chromium` 50、`chromium-software`（SwiftShader）7、`firefox` 17、`webkit` 17；即 Phase 1 的 85 例全部仍过，外加 `route.spec.ts` 6 例。
- `241b734` 上：`pnpm check` 10/10、`pnpm test` 18/18（web 161/161）；重新构建后 `playwright test route.spec.ts bundle.spec.ts` → 11/11，入口块 gzip 185.72 kB。

- 未运行：无。

## 4. Contract Requests

- 无。冻结契约够用。两点观察留给 `P2-W2` / 主控，不需要改契约：
  1. 商圈目录不在 Worker 协议里，所以 `RouteService.loadAreas(region)` 走主线程（`P2-W2` 可懒加载 `@senkiro/data-kansai` 的 `kansaiRouteAreas`）。
  2. 座席切换的「当前选择」从方案运价的附加费组件（`kind: 'surcharge'`，`quote.request.surchargeType`，`legIds`）反推。这要求 `P2-S2` 的 `calculateItineraryFare` 为每个已选附加产品产出一个带 `surchargeType` 的组件（规范 §5.4 第 2 条已是这样）。

## 5. Open-Source & Honesty Self-Check

- [x] 未提交 API key、token、`.env`、`data/raw/`；截图未入库。
- [x] 没有编造站点 / 运价 / 时刻事实：演示场景里站点、线路、运营商、站内地点 ID 是真实注册表 ID，所有数字（所要时分、间隔、换乘、运价、条文）都是合成值，`dataNature: 'synthetic'`，规则链接指向 `senkiro.invalid`；界面全程标「演示数据」，生产包不含场景。
- [x] `frequency` 不显示任何几点几分；换乘预留永远写「估算，非实测步行时间」，`walkingMinutes` 从不显示；未知总价只显示「票价无法确定」+ 原因；无台阶只说「换乘」。
- [x] Phase 1 的地图修复只改样式与布局，不改数据与瓦片。

### 5.1 给 `P2-W2` 的接线说明

```ts
import { lazyRouteService } from './features/route/lazy-route-service.ts';
routeService: lazyRouteService({ regions: ['kansai'] }, async () => {
  const { routeServiceFromPort } = await import('./features/route/route-client.ts');
  return routeServiceFromPort({
    regions: ['kansai'],
    createPort: () => new Worker(new URL('./workers/route.worker.ts', import.meta.url), { type: 'module' }),
    loadAreas: () => import('@senkiro/data-kansai').then((m) => m.kansaiRouteAreas),
  });
}),
```

（演示注入口 `lazyPreviewRouteService()` 应继续优先于真实服务，与 Atlas 的预览注入口一致。）

### 5.2 自检截图（未入库；`apps/web/playwright-report/p2-s3/`，该目录已被 `.gitignore` 忽略且不会被 Playwright 清空）

截图用生产构建 + 已发布 Atlas 数据 + 演示路线场景，Chromium，桌面 1440×900、窄屏 390×844。

界面（`ui/`，每张都有 `-dark` / `-light` 两版）：

| 文件 | 看到的内容 |
| --- | --- |
| `01-planner-empty-*.png` | Route 面板：顶部演示数据横幅；起终点组合框（中日英 / 假名 / 站号提示）、互换按钮、日期、时间条件（出发 / 到达 / 不指定时间）、时间输入（不指定时禁用）、票种；「重新规划」禁用；空态「选择起点和终点后开始规划。」 |
| `02-compare-cheapest-*.png` | 梅田商圈 → 四条河原町商圈，「最便宜」页签选中；选择器下显示「商圈 · 4 个车站 · 只表示可选起终点，不表示站间可步行」；首屏露出前两张卡（「约 48 分（每 10 分一班）」「约 56 分（首段每 15 分一班）」及估算区间）；命令坞显示「梅田 / 四条河原町」。 |
| `03-fare-tree-expanded-*.png` | JR + 地铁方案详情底部：注意事项两条；费用拆解合计 790 日元；树展开到「JR 普通运费 570」「京都市营地铁普通运费 220」及子节点的条文号、「官方规则页面」链接、规则版本 demo-2026-12、生效日 2026-10-01；说明与「在票价计算器中查看」。 |
| `04a-seats-before-*.png` / `04b-seats-after-*.png` | 新干线方案：新大阪闸内换乘（过闸 1 次、换层次数未核实、无台阶信息未核实、换乘预留约 6 分（估算…））；ひかり段「必选（多选一）」从「特急·自由席」切到「特急·指定席」；卡片总价 1,660 → 2,080 日元（脚本读取 `data-fare-total` 确认）；京都换乘段带「查看站内 3D/2D 换乘导览」。 |
| `05a-guide-kyoto-*.png` | 京都站内导览在右侧打开：3D 轴测图上 JR 4·5 番线（出发）→ 地下鉄烏丸线（到达）的路线已画出；左侧 Route 面板仍停在同一方案。 |
| `05b-guide-umeda-*.png` | 日语界面，新大阪 → 京都河原町方案：梅田导览打开，JR 7·8 番线（出発）→ 阪急 1 号线（到着）路线已画出；左侧显示「改札外乗換・改札 2 回・階の移動 5 回・乗換は段差なし・乗換の余裕 約 17 分（推定・実測の徒歩時間ではありません）」。Route 面板与站内面板在 1440 宽时部分重叠（站内面板在上层），关闭导览后恢复。 |
| `06-tickets-calc-en-*.png` | 英文 Tickets：演示数据横幅；From「Hankyu Osaka-umeda · Station · Hankyu Railway · HK-01」、To「Kyoto-kawaramachi · HK-86」；计算结果在面板下方（需滚动）。截图拍于 `5b8770b`，CR-01 之后附加产品下拉框的ひのとり项变为两档，界面其余部分未变。 |
| `07-narrow-cards-*.png` | 390 宽：面板为底部抽屉；排序页签换行；第一张卡纵向排列（约 48 分、直达、阪急电铁、410 日元、换乘无台阶、「从 大阪梅田（阪急）出发 / 到达 京都河原町（阪急）」、数据性质、「合成数据」标签、展开按钮）。`document` 横向溢出 0 px（深浅两版都量过）。 |
| `08-narrow-detail-en-*.png` | 390 宽英文详情：京都换乘段（Transfer outside the gates / 2 ticket gates / 2 level changes / Step-free transfers / Transfer allowance about 11 min (estimate, not a measured walking time)）与导览按钮、乌丸线「普通」（种别保留原文）。横向溢出 0 px。 |

地图（`map/`，`before-*` 来自 `6f3d8ba` 的临时构建，`after-*` 来自 `5b8770b`）：

| 文件 | 修复前 → 修复后 |
| --- | --- |
| `before/after-default-zh-CN.png`、`-en.png`、`default-umeda-crop-*.png` | 前：z9.43 梅田徽标周围「新大阪（东海道新干线）」「大阪梅田（阪急）」「大阪·梅田」「大阪难波（阪神）」挤在一起，`HK-01` 压在「3D」徽标上；京都「京都」压着「竹田（近铁）」。后：梅田成员站不再单独标注，`HK-01` 消失，「大阪·梅田」枢纽标签不被压；周边站名（新大阪、天神桥筋六丁目、大阪难波）避开徽标；京都枢纽标签与「竹田」分开。 |
| `before/after-bottom-left-*.png` | 前：归属文字条（y 866–890）从 Hub quick entry 卡片（y 734–884）下面穿过，被遮住一段。后：文字条抬到 y 700–724，完整露出，在卡片上方。 |
| `before/after-kyoto-z155-en.png` | 前：「Kyoto Station (JR West)」在点右侧，紧贴「Kyoto」枢纽标签。后：JR West 站名改到点左侧，和枢纽标签分开；另外近铁「Kyoto Station (Kintetsu)」现在也有位置显示出来。 |

## 6. Resume Instructions

- 不需要（`READY_FOR_MERGE`）。
