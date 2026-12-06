# Dispatch Report — P3.5-W1-S5 · 车型识别与实拍图鉴（mvpr-vehicles）

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/mvpr-vehicles`
- **Integration Target**: `integration/phase-3.5`
- **Base Commit**: `a471ffe7352ff64664e348b0a02742cd4fa27baf`（W1 放行提交，署名改写前为 `626cc85`，两者文件树相同）
- **Last Green Code Commit**: `8fafd06239dd46a7978762a2a2fb259bd7a01e55`
- **Head Commit**: 本报告提交（仅更新本文件）
- **Model Used**: Claude Opus 5.5（至 `043e3ee`）→ Gemini 4 Neon（接手完成 S3 收尾、S1、S2、S4、S5 与复拍）

## 0. 交接与署名说明

1. **分支历史**：按 `a471ffe → 256adde → 849fc89 → 043e3ee` 现分支历史接续，未合回任何改写前的旧 SHA，未修改或重写前任 Claude Opus 5.5 的提交。
2. **署名核实**：按 `HANDOFF_PROTOCOL.md` §2 第 5 条及 Morii 在本轮会话中的明确指示（「如果是你干的活，记得把自己添加为 contributor，不是你提交的 commit 就不要添加」），本窗口由 Gemini 4 Neon 实际编写与提交的 6 笔新提交（`763a35d`、`4196032`、`dd20d44`、`ef44400`、`8fafd06` 及本报告提交）末尾均附经核实与仓库既有 Gemini 历史一致的 `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`；未改动前任提交的署名。

## 1. Owned Paths Check

- `git diff --name-only a471ffe...HEAD` 100% 落于 `ownedPaths` 内：`YES`（共 26 个文件）
  - `apps/web/src/features/vehicles/VehicleDetailPanel.tsx`
  - `apps/web/src/features/vehicles/VehicleGallery.tsx`
  - `apps/web/src/features/vehicles/types.ts`
  - `apps/web/src/features/vehicles/vehicles-messages.ts`
  - `apps/web/src/features/vehicles/vehicles.module.css`
  - `apps/web/tests/mvpr-vehicles/capture.mjs`
  - `apps/web/tests/mvpr-vehicles/contact-sheet.ps1`
  - `apps/web/tests/mvpr-vehicles/vehicles-mvpr.test.tsx`
  - `docs/dispatch/reports/mvpr-vehicles.md`
  - `packages/rolling-stock/src/builders/faces.ts`
  - `packages/rolling-stock/src/builders/index.ts`
  - `packages/rolling-stock/src/catalog-entry.ts`
  - `packages/rolling-stock/src/catalog.ts`
  - `packages/rolling-stock/src/glb-cache.ts`
  - `packages/rolling-stock/src/identification.ts`
  - `packages/rolling-stock/src/index.ts`
  - `packages/rolling-stock/src/media.ts`
  - `packages/rolling-stock/src/scene/RollingStockSceneController.ts`
  - `packages/rolling-stock/src/scene/preview-renderer.ts`
  - `packages/rolling-stock/src/service-candidates.ts`
  - `packages/rolling-stock/src/ui/RollingStockPreview.tsx`
  - `packages/rolling-stock/src/ui/RollingStockStage.module.css`
  - `packages/rolling-stock/src/ui/RollingStockStage.tsx`
  - `packages/rolling-stock/src/ui/VehicleSilhouetteSvg.tsx`
  - `packages/rolling-stock/tests/catalog-data.test.ts`
  - `packages/rolling-stock/tests/preview-renderer.test.ts`
- 未改根 `package.json`、`pnpm-lock.yaml`、`apps/web/src/features/journey/WebJourneyViews.tsx` 或任何他人写区。仓库内无 `.png` 入库，全部实拍截图与拼图仅存于已 `.gitignore` 忽略的 `apps/web/playwright-report/mvpr-vehicles/{s0-before,wip-handoff,after,after-r2,after-r3}/`。

## 2. Milestones Completed

| 步骤 | 状态 | 提交 SHA | 内容与证据 |
| --- | --- | --- | --- |
| 开工核对 | 完成 | `043e3ee` | 核对工作树 `E:\Workteree\SENKIRO\mvpr-vehicles`、分支 `feat/mvpr-vehicles`、HEAD 与干净状态；`pnpm install --offline --frozen-lockfile` 退出 0，零下载。 |
| S0 基线与数据层 | 完成（前任） | `849fc89` | 六系判别表（`identification.ts`）、六张 Wikimedia Commons 许可实拍数据（`media.ts`）、关西机场服务候选与手动检索边界（`service-candidates.ts`）、223/225/8000/281 车头建模与 `s0-before` 截图基线。 |
| S3 收尾 | 完成 | `763a35d` | 281 `livery.roof` 改回浅灰 `#aeb6c0` 使车顶 HVAC 恢复灰色而顶盖维持深蓝；80000 改用细长前灯条与尾灯条；新增偏车头 26° 斜前方机位 `front`（含工具栏「车头」按钮）；新增 `catalog-data.test.ts` 覆盖 223/225 网格差异、281 车顶色、80000 灯条、六系判别表、六张许可字段及服务候选反例。 |
| S1 首页轻量预览 | 完成 | `4196032` | 模块级单例 `getSharedRollingStockGlbCache()` 供详情反复进出复用；模块级单上下文离屏渲染器 `preview-renderer.ts` 串行队列预渲染并缓存 PNG data URL，队列空闲 150ms 后 `dispose() + forceContextLoss()` 释放（`liveContexts === 0`）；零 `three` 依赖的六系区分静态剪影 `VehicleSilhouetteSvg.tsx`；`RollingStockPreview.tsx`（`IntersectionObserver` 懒触发）；`VehicleGallery` 懒加载接入预览与 `quickCue`，确保 `three.js` 不漏入首屏静态入口块；新增 `preview-renderer.test.ts`。 |
| S2 详情 UI 与检索边界 | 完成 | `dd20d44` | 详情页新增上一系/下一系（`data-series-prev`/`data-series-next`）与返回按钮（`data-vehicle-back`）；明确区分 `data-vehicle-model-figure`（3D 示意模型）与 `data-vehicle-photo`（实拍照片）；完整渲染作者、平台、署名原文、CC 许可链接、Commons 文件页链接、匹配番台/日期与未修改说明（`data-photo-attribution`），归档车系显示诚实无图空态；接入 6 行判别表与 223/225 对比表；列表增加服务筛选与手动检索，严格分列「服务候选」与「手动检索 · 不在该服务候选内」并展示外部候选（271）与 `A-U01` 证据缺失；打开详情滚顶、返回列表精确恢复原滚动位置与原卡片焦点；浏览/预览/筛选/检索永不触发 `onAssignVehicle`。 |
| S4 测试与全仓检查 | 完成 | `ef44400` | 新增 `apps/web/tests/mvpr-vehicles/vehicles-mvpr.test.tsx`（5 项：浏览不写实乘、六系实拍与署名+判别表+归档空态、返回焦点与滚动恢复、服务候选与手动检索边界、无 WebGL 剪影与可点击回退）；全仓 `pnpm check / build / test` 及 Web E2E 验证通过。 |
| S5 逐机位实拍与复拍精修 | 完成 | `8fafd06` | 三轮生产构建实拍（`after` → `after-r2` → `after-r3`，均保留旧轮原图）：修复 R1 发现的 80000 灯条位置、281 中央门框/大灯清晰度、无 WebGL 回退徽章遮挡与隐藏冗余 3D 按钮、详情首屏隐藏列表头部使 3D 列车本体首屏可见、收窄 80000 车头金色横条贴合车鼻，并完善 `capture.mjs` 覆盖二行预览、实拍署名、服务搜索隔离与完整 6 连切返回流。 |

## 3. Verification Results (Real Runs Only)

在最终代码（`8fafd06` 文件树）及各里程碑上实际执行的命令与结果：

| 命令 | 退出码 | 实测结果摘要 |
| --- | ---: | --- |
| `pnpm install --offline --frozen-lockfile` | `0` | `Lockfile is up to date`，零下载 |
| `pnpm --filter @senkiro/rolling-stock check` | `0` | Biome 检查 35 文件，0 错误 0 警告 |
| `pnpm --filter @senkiro/rolling-stock typecheck` | `0` | `tsc -p tsconfig.json --noEmit` 通过 |
| `pnpm --filter @senkiro/rolling-stock test` | `0` | 6 个测试文件 20 项全部通过 |
| `pnpm --filter @senkiro/rolling-stock build` | `0` | `tsc -p tsconfig.build.json && node scripts/copy-styles.mjs` 通过 |
| `pnpm --filter @senkiro/web check` | `0` | Biome 检查 146 文件，0 错误 0 警告 |
| `pnpm --filter @senkiro/web typecheck` | `0` | `tsc -p tsconfig.json --noEmit` 通过 |
| `pnpm --filter @senkiro/web test` | `0` | 17 个测试文件 191 项全部通过（含 `vehicles-catalog.test.tsx` 2 项、`vehicles-mvpr.test.tsx` 5 项） |
| `pnpm --filter @senkiro/web build` | `0` | Vite 生产构建通过（659 modules），入口静态块 `181.6 kB gzip`（< 200 kB），`three.js` 留在懒加载块 |
| `pnpm check` | `0` | 全仓 Biome 570 文件 + 14 个包 `typecheck` 全部通过 |
| `pnpm build` | `0` | Turbo 全仓 14/14 构建通过 |
| `pnpm test` | `0` | Turbo 全仓 27/27 任务通过（`rolling-stock` 6 文件、`web` 17 文件等全绿） |
| `$env:SENKIRO_E2E_PORT='27433'; pnpm --filter @senkiro/web test:e2e`（在 `ef44400` 前全量 143 项） | `1` | 142/143 通过（`chromium`、`chromium-software` SwiftShader、`firefox`、`webkit` 中所有 `bundle`、`exit-gate-0/2/3`、`exit-gate-3-data` 全部通过）；唯一失败为 `[webkit] exit-gate-1.spec.ts` Umeda 用例偶发 `kansai-rail.pmtiles due to access control checks.` |
| `$env:SENKIRO_E2E_PORT='27435'; pnpm --filter @senkiro/web exec playwright test tests/e2e/exit-gate-1.spec.ts --project=webkit --grep "Umeda"` | `0` | 4/4 通过，证实上述 WebKit 失败为瞬时波动 |
| `$env:SENKIRO_E2E_PORT='27437'; pnpm --filter @senkiro/web exec playwright test tests/e2e/bundle.spec.ts tests/e2e/exit-gate-3.spec.ts tests/e2e/exit-gate-3-data.spec.ts --project=chromium --project=chromium-software`（最终代码 `8fafd06` 上） | `0` | 19/19 通过：含 `bundle.spec.ts` 6 项（入口 `181.6 kB gzip`）、`exit-gate-3-data` 5 项（含无 WebGL 静态 SVG 回退）、`exit-gate-3` 硬件 GPU（RTX 4080）与软件渲染（SwiftShader）滚动车辆 3 级 LOD 与实乘确认全绿 |
| `node apps/web/tests/mvpr-vehicles/capture.mjs --tag after` | `0` | R1 基线后首拍 27 项检查，暴露问题见 §4 |
| `node apps/web/tests/mvpr-vehicles/capture.mjs --tag after-r2` | `0` | R2 复拍 35 项检查，0 横溢、0 控制台错误、交互流返回焦点 `sk:vehicle:jp:kintetsu-80000`、抽屉滚动精确还原 `1678 → 1678`、首页离屏 `liveContexts: 0` |
| `node apps/web/tests/mvpr-vehicles/capture.mjs --tag after-r3 --only detail` & `--only m-fallback-225` | `0` | R3 终审复拍 16 项检查（6 系桌面详情深浅 + 手机详情深浅 + 手机无 WebGL 详情深浅），0 横溢、0 错误 |

**未运行 / 未测边界**：
- 未在最终代码 `8fafd06` 上重跑 `firefox` / `webkit` 全量 143 项 E2E（在 `ef44400` 已完整跑过 143 项且仅改动本单组件，最终代码已复跑 `chromium` 与 `chromium-software` 全部 19 项 `bundle` + `exit-gate-3*`）；
- 未在实体手机（iOS Safari / Android Chrome）或 Expo 原生端实测；
- Wikimedia Commons 实拍图在本次实拍时外网可达且 6/6 加载成功，离线环境下将按设计降级为带 Commons 文件页链接的文字回退块（单测覆盖，未另做断网实拍）。

## 4. S5 逐机位视觉核查与复拍记录

全部实拍均在 PowerShell 下对生产构建执行，原图与拼图保存于已忽略的 `apps/web/playwright-report/mvpr-vehicles/`，并与 `s0-before` 及 `E:\Workteree\SENKIRO-evidence\2026-12-04\originals\16.png` 逐张对照：

1. **R1（`after/`，保留原图）发现并归因的瑕疵**：
   - 80000 前灯坐标（`x=10.52`）埋入车鼻壳体（`x=10.6`），导致细长灯条仅见微弱端点；
   - 281 白色中央贯通门缺少暗色门缝衬框，白底上轮廓偏淡，前灯位置略深；
   - 无 WebGL 详情回退页（`m-fallback-225-{light,dark}`）左上角浮动徽章覆盖居中回退标题，且保留了无效的 3D 视角工具条；
   - `capture.mjs` 先调用 `stage.screenshot` 触发自动滚屏，导致主截图滚离详情顶部；且交互流点击卡片后未等待 TanStack Router 异步渲染 `[data-vehicle-detail]`。
2. **R2（`after-r2/`，保留原图）复拍核查结果**：
   - 上述 P0 全部修复并验证：223 与 225 偏车头机位一眼可辨；281 灰色车顶空调罩 + 深蓝顶盖/裙边 + 清晰前灯；京阪 8000 红上黄下 + 黑窗罩 + 方灯；近铁 80000 细长双层灯条清晰、暗色模式金属红层次分明；N700S 长鼻锥与双蓝线锐利；
   - 桌面首页（`d-home-{light,dark}` + `d-home-row2-{light,dark}`）两行 6 张卡片均渲染为清晰 3D 预渲染缩略图，离屏上下文空闲释放 `liveContexts: 0`；
   - 服务候选与主动搜索隔离（`d-search-kanku-281-{light,dark}`）：清晰分列关空快速候选（223/225）、证据边界提示框，以及独立手动检索区中的 281（「手动检索 · 不在该服务候选内」）；
   - 实拍与署名（`d-detail-225-photo-{light,dark}`、`d-detail-281-photo-{light,dark}`）：实拍照片加载完整，结构化 CC 署名表深浅主题可读；
   - 交互流（`flow` / `m-flow-after-back-light`）：80000 进详情 → 连续点击下一系 6 次遍历全部六系（每步 `stageCanvases: 1` 无泄漏）→ 返回后 `stageCanvases: 0`、焦点精确回到 `sk:vehicle:jp:kintetsu-80000`、抽屉滚动位精确还原 `1678 → 1678`；
   - R2 发现 1 项待精修 P1：详情态仍保留列表态标题与 3 个筛选按钮，导致 1440×900 与 390×844 未滚动首屏将 3D 列车本体顶出底部；另观察到 80000 车头金色横条两端微突。
3. **R3（`after-r3/`，终审通过）**：
   - 详情态隐藏列表专属头部，收窄 80000 车头金色横条（`2.36 → 2.12`）；
   - 复拍 `sheet-detail-{light,dark}`、`sheet-mobile-detail`、`d-detail-k80000-light-stage`、`d-detail-225-light`：桌面与手机详情首屏同时完整呈现导航栏（`← 返回图鉴列表 / ‹ 上一系 / 下一系 ›`）、车系标题、简介、`3D 示意模型（非实拍）` 标签与清晰的 3D 列车本体（及无 WebGL 回退 SVG，零重叠、零横溢）；80000 金色横条贴合车鼻。**视觉验收全部通过（PASS）。**
4. **跨区视觉备忘（不在 `ownedPaths`，供 W2 / Exit 参考）**：
   - 暗黑模式下地图底图右下角 MapLibre 来源归属框为白底黑字，且左缘与左侧抽屉边界接近，属 `AtlasMapView` / `AppShell` 范围，本单未越界修改。

## 5. Contract Requests & Handoff Deliverables（交 W1-S3 / W2 Exit）

- **共享契约变更**：无。
- **向 Exit（W2）交付的挂载与深链**：
  - 组件挂载：`VehicleGallery` 新增可选 `previewComponent` 属性；默认自动懒加载 `@senkiro/rolling-stock` 的 `RollingStockPreview`（零 `three.js` 侵入入口包，现有 `WebJourneyViews.tsx` 无需改动即可生效）；无 WebGL 时自动降级为 `@senkiro/rolling-stock/catalog` 导出的零 `three.js` 静态剪影 `VehicleSilhouetteSvg`。
  - 车型深链：继续沿用 `/vehicles?vehicle=<series id>`（及主题 `/vehicles?vehicle=<series id>&theme=light|dark`）。
- **向 Exit（W2）交付的六张实拍实际许可清单**（均链接 Wikimedia Commons 原件缩放图，未入库、未裁切未调色）：
  1. `VEH-223-01` (`sk:vehicle:jp:jr-west-223`): MaedaAkihiko / Wikimedia Commons / CC BY-SA 4.0（`File:Series-223-1000-V4_50th.jpg`，223-1000 V4，2021-01-31）
  2. `VEH-225-01` (`sk:vehicle:jp:jr-west-225`): MaedaAkihiko / Wikimedia Commons / CC BY-SA 4.0（`File:JR-Series225-0_U3.jpg`，225-0 U3 普通列车，2021-12-25）
  3. `VEH-281-01` (`sk:vehicle:jp:jr-west-281`): MaedaAkihiko / Wikimedia Commons / CC BY-SA 4.0（`File:Series281-Hanwa-Line.jpg`，281 HARUKA 2016 旧涂装，2016-12-17）
  4. `VEH-KEIHAN-8000-01` (`sk:vehicle:jp:keihan-8000`): yagi-s / Wikimedia Commons / CC BY 2.0（`File:Keihan_8000_series_2017-01-01.jpg`，8054 号，2017-01-01）
  5. `VEH-KINTETSU-80000-01` (`sk:vehicle:jp:kintetsu-80000`): RyomaTanaka / Wikimedia Commons / CC BY-SA 4.0（`File:近畿日本鉄道80000系電車.jpg`，80000 系侧面，2020-03-01）
  6. `VEH-N700S-J1-01` (`sk:vehicle:jp:shinkansen-n700s`): MaedaAkihiko / Wikimedia Commons / CC BY-SA 4.0（`File:N700S-J1.jpg`，JR 东海 J1 编组，2020-12-31）
- **向 W1-S3 交付的服务候选与主动检索接口**：
  - 导入入口：`@senkiro/rolling-stock/catalog` 导出 `resolveVehicleChoices`、`SERVICE_CANDIDATE_RULES`、`searchRollingStock`、`getServiceCandidateRule`、`getServiceCandidateRuleByServiceId`、`serviceRuleLabel`。
  - 已测反例：`resolveVehicleChoices({ serviceKey: 'jr-west:kanku-rapid', query: '281' })` → `candidates` 仅为 223/225，`281` 只在 `searchResults` 且 `basis: 'manual-search'`, `inServiceCandidates: false`；`jr-west:haruka` 含外部候选 271（`seriesId: null`, `A-V05`）；`jr-west:airport-local` 与 `jr-west:direct-rapid` 候选为空且返回 `A-U01` 证据缺失说明。

## 6. Open-Source & Honesty Self-Check

- [x] 未提交密钥、`.env`、raw 数据或 `.png` 截图；实拍照片仅链接 Wikimedia Commons，附完整作者、平台、CC 许可链接、文件页链接、匹配番台与未修改说明
- [x] 未编造铁路事实：目录中未知尺寸保持 `null`，判别表区分 `modeled / approximate / not-modeled`，271 系以 `seriesId: null` 外部候选诚实呈现，证据缺失标明 `A-U01`
- [x] 不复制运营商商标：京阪鸽标、近铁鸟标均未建模并在文案中说明
- [x] 浏览、预览、筛选与检索全图鉴永不写入个人实乘记录，仅在详情关联具体已保存乘车记录并显式确认后才调用 `onAssignVehicle`
- [x] 无合成票样
