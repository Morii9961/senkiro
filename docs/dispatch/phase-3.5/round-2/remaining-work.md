# Phase 3.5 第二轮 · Wave 6 收尾补修派单（规范编号）

2026-12-17 · 统一总控：**Gemini 4 Neon（P3.5-Coord）** · [三单启动词（Gemini 4 Neon）](remaining-prompts.md) · [最新看板](../../../status/PROJECT_STATUS.md) · [总控交接](COORD-HANDOFF.md)

**编号统一说明（2026-12-17 经 Morii 确认）**：原 W5-S4 复核留下的 `E1–E12` 临时编号过于混乱，现按项目统一波次规范正式归并为 **Wave 6（`P3.5-W6-S1` ～ `P3.5-W6-S7`）**，同步体现在 `PROJECT_STATUS.md`、`dashboard.html` 与 **SENKIRO 総合指令盤** 中：

| 规范单号 | 原编号（追溯用） | 内容 | 执行模型 | 状态 | 工作树 / 分支 |
|---|---|---|---|---|---|
| **`P3.5-W6-S1`** | 原 E3 | Route 方案出处溯源 | Codex Sol | **已合入 `242b8ec`** | `p35v2-route-sources` / `feat/p35v2-route-sources` |
| **`P3.5-W6-S2`** | 原 E4、E10 | 关东低缩放标签与手机抽屉手势 | Claude Opus 5.5 → Codex Sol | **已合入 `da81cdb` + `b2a2a51`** | `p35v2-atlas-legibility` / `feat/p35v2-atlas-legibility` |
| **`P3.5-W6-S3`** | 原 E7 | 实乘车型确认与三语许可说明 | Codex Sol | **已合入 `d3141d0`** | `p35v2-vehicle-confirm` / `feat/p35v2-vehicle-confirm` |
| **`P3.5-W6-S4`** | 原 E1 | 跨段连络纪念票与覆盖快照 | Codex Sol | **已合入 `a0c7f00`** | `p35v2-connection-ticket` / `feat/p35v2-connection-ticket` |
| **`P3.5-W6-S5`** | 原 E6 | [单段票详情先显示站名](#w6-s5-单段票详情先显示站名) | **Gemini 4 Neon** | **已合入 `10e0ebe`** | `E:\Workteree\SENKIRO\p35-w6-s5-ticket-names` / `feat/p35-w6-s5-ticket-names` |
| **`P3.5-W6-S6`** | 原 E11 | [车辆筛选范围说明](#w6-s6-车辆筛选范围说明) | **Gemini 4 Neon** | **已合入 `bbbf326`** | `E:\Workteree\SENKIRO\p35-w6-s6-vehicle-filter` / `feat/p35-w6-s6-vehicle-filter` |
| **`P3.5-W6-S7`** | 原 E8 | [英日文控件与服务名](#w6-s7-英日文控件与服务名) | **Gemini 4 Neon** | **已合入 `41e7588`** | `E:\Workteree\SENKIRO\p35-w6-s7-locale-fit` / `feat/p35-w6-s7-locale-fit` |

> **方案 A 收尾边界**：`W6-S5 / W6-S6 / W6-S7` 三单写区完全互斥，全部由 **Gemini 4 Neon** 并行完成后合入 `integration/phase-3.5`，功能线随即封板并与 3D 并行线（`integration/phase-3.5-3d`）汇合进入 **SENKIRO 3D v2**。原 `E5 / E12 / E9 / E2 / WK / 独立 GATE` 全部归档延期或并入最终终验（见文末）。

## 基线与证据

- 源分支 `integration/phase-3.5`（已含 `W6-S1..S4`，验收代码 `a0c7f00b8d458a5b3ee90d270daecc9597e89176`）。发布线仍为 `main@a489c20`。不触碰 `E:\SENKIRO` 主检出与 3D 并行线。
- 最新集成复验 15 包 1,283 项单测通过；四配置 E2E 325 通过、2 项按需票面截图跳过（耗时 52.6 分钟）。
- 原截图索引在 `E:\Workteree\SENKIRO-evidence\2026-12-16\p35v2-exit\shots\INDEX.md`；前序验收记录见 [w5-s4-exit.md](w5-s4-exit.md) 与 [e1-e7-followup.md](e1-e7-followup.md)。

## 每个窗口的共同约定

1. 遵守 [HANDOFF_PROTOCOL.md](../../HANDOFF_PROTOCOL.md)。工作树由总控已预先挂出在 `E:\Workteree\SENKIRO\p35-w6-s*`，先核对路径、分支、干净状态与完整 HEAD；仅在本单工作树运行命令，主检出 `E:\SENKIRO` 只读。
2. 严守各单 `ownedPaths`，只做最小必要改动；写区外、契约、依赖或字体重建需求先停下报总控。不同窗口不共用端口与证据目录。
3. 依赖采用 `pnpm install --frozen-lockfile --ignore-scripts`；Turbo 缓存显式限定在本树目录（`$env:TURBO_CACHE_DIR = "$PWD\.turbo\p35-w6-本单-cache"`），绝不写主树缓存。
4. 浏览器验证在 PowerShell 下进本树 `apps/web` 执行 `pnpm exec vite build`，设置空闲 `$env:SENKIRO_E2E_PORT`，跑对应定点 Playwright 用例并按 1440×900 与 390×844、明暗主题、涉及文案的中日英三语同机位复拍，逐张打开核看；原有超时、预算、断言不放宽。临时截图证据放 `E:\Workteree\SENKIRO-evidence\<日期>\<分支末段>\`，绝不入库。
5. 署名：每笔提交正文后空一行，仅加 `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>` 并用 `git log -1 --format='%(trailers)'` 逐笔核对。完成后回交 `READY_FOR_MERGE`、完整 HEAD、命令与退出码、截图索引及未测边界；不合并、不推送。

## W6-S5 单段票详情先显示站名

- 原编号：E6 · 执行模型：**Gemini 4 Neon**
- 目标分支 `feat/p35-w6-s5-ticket-names`，工作树 `E:\Workteree\SENKIRO\p35-w6-s5-ticket-names`，浏览器端口 27810–27814。
- 交接报告 `docs/dispatch/reports/p35-w6-s5-ticket-names.md`。证据索引 `16-museum-detail-*`。
- **ownedPaths**　报告及 `apps/web/src/features/tickets-museum/{TicketMuseum.tsx,face-messages.ts,museum.module.css}`、`apps/web/tests/tickets-museum/ticket-museum.test.tsx`、`apps/web/tests/e2e/p35v2-tickets.spec.ts`。

1. **M1**　从 `data-actual-stations` 复现，分清单段实乘站名、票面印字和 `W6-S4`（原 E1）连络票覆盖快照。
2. **M2**　单段优先使用既有 `stationLabel` 显示可读站名；无可读名时给三语说明，原站 ID 置于可键盘展开的核对区，禁止编名。保持原票面、导出、海报和存储语义不变。
3. **M3**　单段默认无可见 `sk:station`，展开后精确显示两个原 ID。测缺名、原乘车已删、市内制度起讫不同、历史票及 `W6-S4` 两段连络票；导出前后核对站名、水印和缺值。

- **验收：合入（2026-12-18）**：回交 `3d2ac86bc4ed16bc33fef4dd211ab28269e5ae01`（代码 `95a3c8d`），两笔提交署名核验通过，6 处改动 100% 落于 `ownedPaths`；无冲突 `--no-ff` 合入 `10e0ebe824b67e9eb4965ff1a3a06a2837d52df2`。集成树实测 `fonts:check`（1,809 CJK 100%）、`pnpm check`（Biome 702 文件 + 15/15 typecheck）、票面单测 15/15 与 `@senkiro/web` 构建全绿；工单侧四浏览器 `p35v2-tickets.spec.ts` 20/20 通过（2 按需图集跳过）、18 张三语明暗与展开/连络对照截图零溢出。全仓全量单测与全量 E2E 留待 Wave 6 收尾后随双线终验统一复跑。

## W6-S6 车辆筛选范围说明

- 原编号：E11 · 执行模型：**Gemini 4 Neon**
- 目标分支 `feat/p35-w6-s6-vehicle-filter`，工作树 `E:\Workteree\SENKIRO\p35-w6-s6-vehicle-filter`，浏览器端口 27815–27819。
- 交接报告 `docs/dispatch/reports/p35-w6-s6-vehicle-filter.md`。证据索引 `17-vehicles-*`。
- **ownedPaths**　报告及 `apps/web/src/features/vehicles/{VehicleGallery.tsx,vehicles-messages.ts}`、`apps/web/tests/mvpr-vehicles/vehicles-mvpr.test.tsx`、`apps/web/tests/e2e/p35v2-vehicles.spec.ts`。

1. **M1**　查 `serviceFilterLabel`、服务候选来源及旧文案断言，核实当前可用服务范围。
2. **M2**　用三语短标签和可访问提示说明现有服务筛选仅覆盖关西机场线（若实际数据范围已变则按实际结果描述，不写死错误结论），不改变车型候选逻辑或确认写入。
3. **M3**　空行程与非机场线行程均不暗示已选乘车；切换及清除筛选，检查结果、键盘可达和手机换行；保留 `W6-S3`（原 E7）空选、无关 JR 排除和原许可展示。

- **验收：合入（2026-12-18）**：回交 `7f5df4f186020318d21063a9a2633f7f20e07a28`（代码 `c74fca5`），两笔提交署名核验通过，5 处改动 100% 落于 `ownedPaths`；无冲突 `--no-ff` 合入 `bbbf326784e14fa3ce66edd2caae6f02dd551d5d`。集成树实测 `fonts:check`（1,809 CJK 100%）、`pnpm check`（Biome 702 文件 + 15/15 typecheck）、车辆单测 17/17 与 `@senkiro/web` 构建全绿；工单侧四浏览器 `p35v2-vehicles.spec.ts` 35/35 通过、14 张三语明暗同机位截图零溢出。全仓全量单测与全量 E2E 留待 Wave 6 收尾后随双线终验统一复跑。

## W6-S7 英日文控件与服务名

- 原编号：E8 · 执行模型：**Gemini 4 Neon**
- 目标分支 `feat/p35-w6-s7-locale-fit`，工作树 `E:\Workteree\SENKIRO\p35-w6-s7-locale-fit`，浏览器端口 27820–27824。
- 交接报告 `docs/dispatch/reports/p35-w6-s7-locale-fit.md`。证据索引 `s1/s2/s3/s4-*-en`、`s3-record-ja`。
- **ownedPaths**　报告及 `apps/web/src/features/atlas/journey/{footprint.module.css,atlas-journey.module.css,atlas-journey-messages.ts}`、`apps/web/src/features/journey/{journey.module.css,ride-entry-copy.ts}`、`apps/web/src/shell/CommandDock.module.css`、`apps/web/tests/e2e/{p35v2-footprint,p35v2-entry}.spec.ts`。

1. **M1**　复拍英文 `By line` 箭头、英日文经由站占位、`Display settings` 折行，追溯 Route 的“特急”及站名分别来自 UI、服务记录还是原名回退。
2. **M2**　先处理选框溢出与裁切，保留完整无障碍名称、焦点和文字缩放；设置折行仅在影响使用时修；服务名若属可译 UI 先列出路径报批，数据缺译保留原名并记录来源缺口。
3. **M3**　中日英在半屏和整页均能看清控件、操作下拉、输入经由站，切换语言不丢输入；补 200% 缩放与键盘检查，禁止用隐藏溢出或臆译站名掩盖问题。

- **验收：合入（2026-12-20 · Wave 6 封板）**：回交 `7d32f28e0f1ad848d9e22e1a8bca1defaef7ccd4`（代码 `02076c5`），三笔提交署名核验通过，7 处改动 100% 落于 `ownedPaths`；无冲突 `--no-ff` 合入 `41e7588e5904ba9723d9ce23f77d41b06b299827`。集成树实跑封板校验全绿：`fonts:check`（1,809 CJK 100%）、`pnpm check`（Biome 702 文件 + 15/15 typecheck）、全仓 15 包 `pnpm test` 1,291 项全过、`pnpm build` 15/15 全过；工单侧四浏览器 `p35v2-footprint.spec.ts` + `p35v2-entry.spec.ts` 31/31 通过、52 张三语明暗与 200% 缩放截图零溢出。Route「特急」与缺译站名（日根野、関西空港、`kansai-rail.pmtiles` 非枢纽 `label_en`）保留原名并登记缺口。Wave 6 至此 7/7 全部合入，`integration/phase-3.5` 封板就绪，待 `P3.5-3D-V2-W0-S2` 汇合双线。

## 已延期或并入后续的旧项（方案 A 裁定归档）

- **原 E9（半屏右图联动）**：属新功能增强而非缺陷，正式推至 **Phase 4**。
- **原 E5（站号逐站普查）** 与 **原 E12（半屏滚动脚本疑似遮挡）**：非发版阻塞，归档后续按需核查。
- **原 E2（路线基准并发超时）** 与 **原 WK（WebKit 图库偶发超时）**：复验 1,283 单测与 325/325 E2E 均已全过，留待最终合流终验观察，不单独消耗配额。
- **原独立 GATE（三轮终验）**：因功能线与 3D 并行线不脱钩、合并后统一发布 `main`，取消独立重跑，并入双线汇合后的 **`P3.5-3D-V2-W4`** 最终门控。
