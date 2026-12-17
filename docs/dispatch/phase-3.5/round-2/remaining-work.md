# Phase 3.5 第二轮 · 剩余工作交接

2026-12-17 · [复制对应窗口的启动词](remaining-prompts.md) · [最新看板](../../../status/PROJECT_STATUS.md) · [总控交接](COORD-HANDOFF.md)

**本次只备单，尚未开窗。** 15 张原单已合入。E1、E3、E4、E7、E10 已修复。以下 7 个 E 项中，3 项可以直接修，4 项先取证或设计。另列 WK 图库风险和 GATE 验收，均不计入原单数量。旧单中的“立即开”仅供追溯。

| 建议批次 | 任务 | 放行范围 |
|---|---|---|
| 1 · 可分别交付 | [E6](#e6-单段票详情先显示站名)、[E11](#e11-车辆筛选范围说明)、[E8](#e8-英日文控件与服务名) | 可直接实施，分别提交。紧张时先做 E6、E11 |
| 2 · 调查和设计 | [E5](#e5-站号证据与界面一致性)、[E12](#e12-半屏录入滚动遮挡)、[E9](#e9-半屏右图联动) | 先交报告。E12 记录 E8 前后基线，E9 的共享接线等 E8、E12 边界明确再动 |
| 3 · 稳定性 | [E2](#e2-路线基准间歇超时)、[WK](#wk-webkit-图库偶发超时) | 串开，避开其他构建和浏览器长测。已有对照先读，不必重复 |
| 4 · 收官 | [GATE](#gate-最终候选三轮验收) | 等 Morii 和总控确认范围与冻结提交，回交后再决定发布 |

## 基线与证据

- 源分支 `integration/phase-3.5`。交接前文档基线 `f8fe0f469e9b0658cfda1fa1ec9eaa7b460a872a`，验收代码 `a0c7f00b8d458a5b3ee90d270daecc9597e89176`。从含本交接的新集成头起步，不要退回旧 SHA。发布线仍为 `main@a489c20`。不触碰 3D 并行线。
- 最新集成复验 15 包 1,283 项单测通过。四配置 135 / 34 / 79 / 79，共 325 通过、2 项按需票面截图跳过，耗时 52.6 分钟。WebKit 内存回退时不能证明跨刷新持久化。此为一轮基线，新增用例后按最新清单验，不固定总数。
- [原反馈与原图](../../mvp-revision/original-round-2.md)、[最初实拍 §5](../../reports/p35v2-exit.md)、[逐项裁定](w5-s4-exit.md#原反馈与发布范围)、[E1/E7 验收](e1-e7-followup.md)。原截图索引在 `E:\Workteree\SENKIRO-evidence\2026-12-16\p35v2-exit\shots\INDEX.md`。文件名前缀指向此索引。证据在本机，异机缺失请注明并按同机位复现。
- 集成树 `docs/status/playwright-report/` 下，`coord-e7-4b4e478/` 和 `coord-e1-82d0249/` 各有 `test.log` 与 `test-fresh.log`。路线基准先后为 5,809 → 3,194 ms、6,295 → 3,116 ms。复验均使用新缓存和原并行配置。原因未定。
- E7 目录另有 `webkit-317-error-context.md`、`playwright.log`、`control.json`、`candidate.json`、`playwright-recheck.log`。合入前 `3ff6acf` 和合入后 `d3141d0` 同用例各 10/10 通过，约 38–44 秒，原序复验通过。未证明与旧 GPU 异常同源。

## 每个窗口的约定

1. 使用[交接协议](../../HANDOFF_PROTOCOL.md)。在集成树 `E:\SENKIRO\worktrees\integration-phase-3.5` 先 fetch、检查当前分支、干净状态、远端差异、`git worktree list` 和目标分支。仅当分支和路径均未占用时，从核对过的集成提交执行 `git worktree add -b <目标分支> <本单工作树> <完整 SHA>`。已有同任务先核对归属与进度，不覆盖、不重置。GATE 以冻结 SHA 为准。此后命令仅在本单树中运行。主检出 `E:\SENKIRO` 只读。
2. 写区按下方相对路径，花括号表示列举。只做本单必要改动。报告型任务的 M2/M3 为调查和验收设计，禁止先改工程。写区外、契约、依赖、字体生成、共享配置先写 Contract Requests 等批复。已有提交的作者和署名不变。不同窗口不可共用分支、端口、证据或写区。
3. 需要依赖时冻结安装，工具链可使用 `pnpm install --offline --ignore-scripts --frozen-lockfile --package-import-method=copy`。Turbo 仅用本树独立缓存，如 `pnpm exec turbo run test --cache-dir="$PWD\.turbo\p35r2-本单-本轮" --cache=local:rw`。不得写主树缓存。浏览器仅用 PowerShell，进本树 `apps/web` 后按需 `pnpm exec vite build`，设置 `$env:SENKIRO_E2E_PORT` 为本单空闲端口，执行 `pnpm exec playwright test <用例文件> '--reporter=list,json'`，JSON 通过 `PLAYWRIGHT_JSON_OUTPUT_FILE` 单独落盘。GATE 全量不传用例过滤。
4. 修复单先留失败，按改动跑定点单测、类型、Biome、字体检查与受影响浏览器项目。界面用 1440×900 和 390×844、明暗主题同机位复拍，涉及文案核对中日英，逐张打开。原有超时、预算、断言、重试不放宽。一般执行窗口不重复总控全量。证据放 `E:\Workteree\SENKIRO-evidence\<执行日期>\<本单分支末段>\`，不入库。
5. 每阶段说明基线、实际执行模型、完整代码与报告 SHA、改动范围、失败与复跑、命令和退出码、截图索引、未测、建议及阻塞。报告提交自身 SHA 在回交消息中给出。检查 `git diff --check`、`git status -sb` 和每笔 `git log -1 --format='%(trailers)'`。只向总控回交，不自行合并、推送、发布或派新任务。

## E6 单段票详情先显示站名

- 目标分支 `feat/p35r2-ticket-names`，工作树 `E:\Workteree\p35r2-ticket-names\SENKIRO`，浏览器端口 27810–27814。
- 交接报告 `docs/dispatch/reports/p35r2-ticket-names.md`。证据索引 16-museum-detail-*。
- **ownedPaths**　报告及 `apps/web/src/features/tickets-museum/{TicketMuseum.tsx,face-messages.ts,museum.module.css}`、`apps/web/tests/tickets-museum/ticket-museum.test.tsx`、`apps/web/tests/e2e/p35v2-tickets.spec.ts`。

1. **M1**　从 data-actual-stations 复现，分清单段实乘站名、票面印字和 E1 覆盖快照。
2. **M2**　单段优先使用既有 stationLabel。无可读名时给三语说明，原站 ID 置于可键盘展开的核对区，禁止编名。保持原票、导出、海报和存储语义。
3. **M3**　单段默认无可见 sk:station，展开后精确显示两个原 ID。测缺名、原乘车已删、市内制度起讫不同、历史票及 E1 两段。导出前后核对站名、水印和缺值。

## E11 车辆筛选范围说明

- 目标分支 `feat/p35r2-vehicle-filter`，工作树 `E:\Workteree\p35r2-vehicle-filter\SENKIRO`，浏览器端口 27815–27819。
- 交接报告 `docs/dispatch/reports/p35r2-vehicle-filter.md`。证据索引 17-vehicles-*。
- **ownedPaths**　报告及 `apps/web/src/features/vehicles/{VehicleGallery.tsx,vehicles-messages.ts}`、`apps/web/tests/mvpr-vehicles/vehicles-mvpr.test.tsx`、`apps/web/tests/e2e/p35v2-vehicles.spec.ts`。

1. **M1**　查 serviceFilterLabel、服务候选来源及两处旧文案断言，核实当前可用范围。
2. **M2**　用三语短标签和可访问提示说明现有服务筛选仅覆盖关西机场线。若数据范围已变，按实际结果调整，不写死错误结论。不改变车型候选或确认写入。
3. **M3**　空行程与非机场线行程均不暗示已选乘车。切换及清除筛选，检查结果、键盘可达和手机换行。保留 E7 空选、无关 JR 排除和原许可。

## E8 英日文控件与服务名

- 目标分支 `feat/p35r2-locale-fit`，工作树 `E:\Workteree\p35r2-locale-fit\SENKIRO`，浏览器端口 27820–27824。
- 交接报告 `docs/dispatch/reports/p35r2-locale-fit.md`。证据索引 s1/s2/s3/s4-*-en、s3-record-ja。
- **ownedPaths**　报告及 `apps/web/src/features/atlas/journey/{footprint.module.css,atlas-journey.module.css,atlas-journey-messages.ts}`、`apps/web/src/features/journey/{journey.module.css,ride-entry-copy.ts}`、`apps/web/src/shell/CommandDock.module.css`、`apps/web/tests/e2e/{p35v2-footprint,p35v2-entry}.spec.ts`。

1. **M1**　复拍英文 By line 箭头、英日文经由站占位、Display settings 折行。追溯 Route 的“特急”和日根野、関西空港、心斎橋分别来自 UI、服务记录还是原名回退。
2. **M2**　先处理选框溢出与裁切，保留完整无障碍名称、焦点和文字缩放。设置折行仅在影响使用时修。服务名若属可译 UI，列出确切路径报批后补三语。数据缺译保留原名并列来源缺口。
3. **M3**　中日英在半屏和整页均能看清控件、操作下拉、输入经由站，切换语言不丢输入。补 200% 缩放与键盘检查。不要用隐藏溢出或臆译站名掩盖问题。

## E5 站号证据与界面一致性

- 目标分支 `feat/p35r2-station-codes`，工作树 `E:\Workteree\p35r2-station-codes\SENKIRO`，浏览器端口 27825–27829。
- 交接报告 `docs/dispatch/reports/p35r2-station-codes.md`。证据索引 04-*、08-*，另读 p35v2-symbols-wire.md。
- **ownedPaths**　仅本单报告。只读 `apps/web/src/features/official-symbols/rail-marks.tsx`、`apps/web/tests/p35v2-symbols-wire.test.tsx`、`packages/data-kansai/` 及 Atlas、Route、录入调用点。

1. **M1**　以大阪地铁淀屋桥 M17 为有据对照，心斋桥逐线路独立查证，排除同名站和复合体成员混淆。
2. **M2**　逐行列出站 ID、线 ID、运营方、号码、适用日期、官方 URL 与页内定位、库中值、三处显示和证据等级。查不到须写未知，不从相邻号推算，不擅取素材。
3. **M3**　分清有据未展示、库中缺失、无证据应隐藏。给最小写区和正反例，数据源与生成产物分列。先回交审定，禁止直接改生成文件。

## E12 半屏录入滚动遮挡

- 目标分支 `feat/p35r2-scroll-repro`，工作树 `E:\Workteree\p35r2-scroll-repro\SENKIRO`，浏览器端口 27830–27834。
- 交接报告 `docs/dispatch/reports/p35r2-scroll-repro.md`。证据索引 08/09-record-*-1440-*。
- **ownedPaths**　仅本单报告。只读 `apps/web/src/shell/{AppShell,ModulePage,PaneToggle}.module.css`、`apps/web/src/features/journey/journey.module.css`、`apps/web/tests/e2e/p35v2-layout.spec.ts`。

1. **M1**　1440×900 半屏录入长路线，先记录初始全屏按钮、顶栏及滚动容器位置。单独记录 scrollIntoView 脚本对照。
2. **M2**　分别用真实滚轮、Tab / Shift+Tab、触控滑动复现。记录视口、焦点、滚动位置、按钮边界与命中目标。模拟触控单列，未测真机如实标示。
3. **M3**　滚动后检查完整可见、点击及键盘切换、回半屏保留输入。若仅脚本出现则报告未证实，禁止改布局或删除可达性断言。真实复现才提具体修复路径。

## E9 半屏右图联动

- 目标分支 `feat/p35r2-map-link`，工作树 `E:\Workteree\p35r2-map-link\SENKIRO`，浏览器端口 27835–27839。
- 交接报告 `docs/dispatch/reports/p35r2-map-link.md`。证据索引 05-*、08-*、14-footprint-half-*。
- **ownedPaths**　仅本单报告。只读 `apps/web/src/modules/{RouteMapSurface,RouteModule,JourneyModule}.tsx`、`apps/web/src/features/{route,journey,atlas}/` 与 `apps/web/src/shell/`。

1. **M1**　分别复现 Route 选方案、录入换候选与足迹半屏双图。区分右侧共享 Atlas 和临时选端点地图，记录操作冲突及现有地图实例数。
2. **M2**　提交事件表，逐行说明谁拥有选择、按什么区段画线、何时更新或清除。覆盖反向、切区域、无结果、异步旧响应、全屏往返、切页签、取消、保存、浏览器返回及手动镜位。
3. **M3**　规划现有地图复用和缺几何回退，禁止猜画线路或无证据删除足迹图。保留 E4/E10 镜位、抽屉及足迹整页。列准确文件、测试和回滚点，审定前不改共享状态。

## E2 路线基准间歇超时

- 目标分支 `feat/p35r2-route-bench`，工作树 `E:\Workteree\p35r2-route-bench\SENKIRO`，浏览器端口 27840–27844。
- 交接报告 `docs/dispatch/reports/p35r2-route-bench.md`。证据索引 见本页基线及两份 test.log、test-fresh.log。
- **ownedPaths**　仅本单报告。只读 `packages/route-engine/{tests/benchmark.test.ts,scripts/benchmark.ts}`、包脚本和 Turbo 配置。

1. **M1**　先比对 E7、E1 日志，区分 5 秒测试体时限与构图、站点、区域 p95 三个性能预算。
2. **M2**　同一代码和机器，分时对比包内基准、默认并行根单测与串行诊断。各用不同的本树空缓存，记录实际运行任务、负载、时间及退出码，不计缓存回放。
3. **M3**　给出可重复的触发条件或未定位结论。保留 25、8 的工作量、5 秒时限和 2000/100/400 ms 预算，串行诊断不能替代默认门禁。报最小补丁及反例后停。

## WK WebKit 图库偶发超时

- 目标分支 `feat/p35r2-webkit-gallery`，工作树 `E:\Workteree\p35r2-webkit-gallery\SENKIRO`，浏览器端口 27845–27849。
- 交接报告 `docs/dispatch/reports/p35r2-webkit-gallery.md`。证据索引 见本页基线及 p35v2-e2e-unify.md §13。
- **ownedPaths**　仅本单报告。只读 `apps/web/tests/e2e/{p35v2-vehicles.spec.ts,windows-spec-isolation.ts}`、`apps/web/playwright.config.ts` 与车型渲染入口。

1. **M1**　查 E7 第 317 项错误快照、原序日志和两组 JSON。N700S 已显示 HIGH，随后点远景耗尽整项 90 秒。不同于历史只见 SVG 的故障。
2. **M2**　先用已有证据分解六车型请求、HIGH、远景、车头、返回耗时。若证据不足，独占机器用原生产构建、原项目顺序和失败保留 trace 取证，记录浏览器关闭与控制台时序。
3. **M3**　区别累计耗时、点击稳定性、资源加载和上下文丢失。有证据再归因。不得拆掉累计请求断言、过滤错误、延长时限、加重试或改系统设置。无复现如实报风险，不重复刷绿。

## GATE 最终候选三轮验收

- 目标分支 `feat/p35r2-final-gate`，工作树 `E:\Workteree\p35r2-final-gate\SENKIRO`，浏览器端口 27850–27854。
- 交接报告 `docs/dispatch/reports/p35r2-final-gate.md`。证据索引 原 w5-s4-exit.md 与 p35v2-exit.md。
- **ownedPaths**　仅本单报告。只读所有实现、锁文件、测试和配置。由总控提供冻结的集成 SHA。

1. **M1**　核对冻结 SHA、工作树、字体、根检查、构建、四配置清单与 9 条原话。记录生产入口及关键资源指纹，核对所有新增用例。
2. **M2**　同一代码、同一生产构建、单 worker 依原配置连续三轮全量。逐轮留 list、JSON、退出码、用时、失败、flaky、整项和步骤跳过。首败先保留证据并定位，改代码后重新冻结，不拼轮次。
3. **M3**　逐条对照原图与复拍，核验 E1、E7、各补修以及 E2、WK 风险。区分视口模拟、真机和 Morii 人工签收。只出验收结论，不合并、不发布。

## 总控收件

逐项核对实际模型、署名、完整 SHA、写区、证据与反例。调查结论不等于修复完成。获批实施前先在本页追加精确写区和反例。按 [COORD-HANDOFF §4–5](COORD-HANDOFF.md) 验收，每次回交同步 `phase_3_5_round_2.sessions`，保留 15 个原单的历史。若只交接文档，不据此增加测试通过数或推进 main。
