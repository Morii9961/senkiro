# Dispatch Report — P3.5-R3 · mvpr-design-refine（新界面设计收尾）

- **Status**: `READY_FOR_MERGE`
- **Unit**: `P3.5-R3`（新界面设计收尾，集成目标 `integration/phase-3.5`）
- **Branch**: `feat/mvpr-design-refine`
- **Base Commit**: `ceea48cf2e8e8d9795907629fd977257506a1c38`
- **Head Commit**: 代码基线 `2a0a69d333415cb6169e085045a4e3f5a9b9db7f`（已纯合并 `a259ec2`，本报告紧随其上提交，最终 HEAD SHA 见回执）
- **Model Used**: `Gemini 4 Neon`（依据 `HANDOFF_PROTOCOL.md §2 第 5 条`，全部提交仅署 Gemini 共同作者行）

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- 相对于基线 `ceea48cf2e8e8d9795907629fd977257506a1c38` 的全部 20 个改动文件（`git diff --name-only ceea48cf2e8e8d9795907629fd977257506a1c38...HEAD`）：
  - `DESIGN.md`
  - `apps/web/src/features/atlas/atlas.module.css`
  - `apps/web/src/features/atlas/journey/atlas-journey.module.css`
  - `apps/web/src/features/journey/journey.module.css`
  - `apps/web/src/features/journey/ride-entry-composer.tsx`
  - `apps/web/src/features/journey/ride-entry-leg.tsx`
  - `apps/web/src/features/journey/ride-entry-search.tsx`
  - `apps/web/src/features/route/route.module.css`
  - `apps/web/src/features/tickets-museum/museum.module.css`
  - `apps/web/src/features/vehicles/vehicles.module.css`
  - `apps/web/src/modules/modules.module.css`
  - `apps/web/src/shell/AppShell.module.css`
  - `apps/web/src/shell/CommandDock.module.css`
  - `apps/web/src/shell/MapCanvas.module.css`
  - `apps/web/src/shell/ModulePage.module.css`
  - `apps/web/tests/e2e/phase35-ui.capture.ts`
  - `docs/design-decisions.md`
  - `docs/dispatch/reports/mvpr-design-refine.md`
  - `packages/station-3d/src/ui/StationExplorer.module.css`
  - `packages/ui-kit/src/components/DrawerPanel.module.css`
- 禁止越界文件零改动：未触碰 `main.tsx`、`fonts-cjk.ts`、`vite.config.ts`、`package.json`、`pnpm-lock.yaml`、`AtlasMapView.tsx`、`AtlasMapLayer.tsx`、`atlas-store.ts`、`*.spec.ts`、`i18n/**` 或任何逻辑代码；未提交任何截图产物。

## 2. Milestones Completed & B1–B7 前后对照（附截图文件名）

已完成全部设计收尾与机位重写并分段提交：
- [x] **M1（B1–B3）**：`411e07f427d1c814c69c7319eb64d3d38efc215a` — 整页 `[data-layout="page"]` 左右贴合排布、390×844 手机端 Atlas 高度分配、全站主标题/站名衬线体统一。
- [x] **M2（B4–B7）**：`8468f04145cb96f17d2d5e3f32fc04650b605181` — P3.5 新界面（录入/搜站/选站/票券馆/车型详情/足迹）、地图版权框、`Journey` 页签与可展开票价计算器收尾。
- [x] **M3（A4）**：`039bf8978821e724ef7d58f5636867d9527e32bf` — 重写 `apps/web/tests/e2e/phase35-ui.capture.ts`，覆盖 P3.5 路由与双主题/双视口全套机位。
- [x] **M4（视觉巡检返修与文档更新）**：`0f4114eaaaf78d3aa65a104d7d8716980a8af014` — 修复版权按钮 `i` 居中偏移、`Route` 选站 `<legend>` 贯穿线及桌面 Hub 3D 视口底栏裁切，并同步更新 `DESIGN.md` 与 `docs/design-decisions.md`。

### B1–B7 前后对照与实拍截图索引

- 改前基线目录（W2 `ui-merge`）：`E:\Workteree\SENKIRO\mvpr-ui-merge\apps\web\playwright-report\mvpr-exit\ui-merge\`
- 改后实拍目录 1（W2 `r3-refine`，44 张）：`apps/web/playwright-report/mvpr-exit/r3-refine/`
- 改后实拍目录 2（P3.5 `phase35-r3`，64 张）：`apps/web/playwright-report/phase35-r3/`

| 项目 | 改前现象与基线截图（`ui-merge/`） | 改后效果与验证截图（`r3-refine/` 与 `phase35-r3/`） |
| --- | --- | --- |
| **B1 · 整页布局** | 左侧控制栏停在约 `245px` 高度，下方留下约 `640px` 空白；右侧主体被外层 `1px` 悬浮卡片框与外边距包裹；`Route` 单方案仅占约 `52%` 宽度（`auto-fill`）；`ModulePage` 内部分辅助强调误透出朱红。见 `01-route-page-d-{light,dark}.png`、`04-journey-record-d-{light,dark}.png`、`05-journey-footprint-d-{light,dark}.png`、`06-journey-museum-d-{light,dark}.png`、`07-vehicle-detail-d-{light,dark}.png`。 | 左侧改为 `100dvh` 满高粘滞导览栏（`clamp(18rem, 24vw, 22rem)` + `1px solid var(--sk-color-rule)` 竖线分隔），右侧去卡化成为连续展板纸面（内容列 `max-width: 64rem`、顶栏 `2px` 墨线分隔，`--sk-color-accent` 收回墨色）；`Route` 单卡使用 `auto-fit` 铺满栏宽，常驻地图仍保持不挂载。见 `r3-refine/01-route-page-d-{light,dark}.png`、`04-journey-record-d-{light,dark}.png`、`05-journey-footprint-d-{light,dark}.png`、`06-journey-museum-d-{light,dark}.png`、`07-vehicle-detail-d-{light,dark}.png`；`phase35-r3/05a-route-compare-1440x900-{light,dark}.png`、`07-journey-record-1440x900-{light,dark}.png`、`11-profile-1440x900-{light,dark}.png`。 |
| **B2 · 手机端 Atlas 条目（390×844）** | 顶部控制栏约 `235–245px`、底部抽屉约 `607px`（`72dvh`），两者夹缝只剩约 `15–20px` 地图狭缝，右上角版权 `i` 按钮被底栏遮挡裁切。见 `ui-merge/10-atlas-station-actions-m-{light,dark}.png`。 | 顶部控制栏压缩为单行双列 `出发`/`到达`（高约 `160–170px`），Atlas 手机抽屉限定 `min(50dvh, calc(100dvh - var(--sk-dock-bottom) - 10rem))`；地图可视区恢复至约 `235–260px`，右上角 `i` 完整无遮挡，同时抽屉内首屏保留 F3 `跳到车站操作` 按钮、站名 `大阪`、运营方与站号（`atlas-camera.spec.ts` 通过）。见 `r3-refine/10-atlas-station-actions-m-{light,dark}.png`、`phase35-r3/13-mobile-atlas-station-390x844-{light,dark}.png`。 |
| **B3 · 标题字体** | `SENKIRO Route` / `SENKIRO Journey` 及站条目主标题（`大阪`）回落到无衬线粗体，与 `SENKIRO Atlas` 衬线字相不一致。见 `ui-merge/01-route-page-d-light.png`、`04-journey-record-d-light.png`、`10-atlas-station-actions-d-light.png`。 | 全站主品牌、模块标题、站条目与页面主标题统一收敛为既有的 `var(--sk-font-serif)` 700，未新增字体或字重。见 `r3-refine/01-route-page-{d,m}-{light,dark}.png`、`04-journey-record-{d,m}-{light,dark}.png`、`07-vehicle-detail-{d,m}-{light,dark}.png`、`10-atlas-station-actions-{d,m}-{light,dark}.png`；`phase35-r3/02c-atlas-station-1440x900-{light,dark}.png`、`11-profile-1440x900-{light,dark}.png`。 |
| **B4 · P3.5 新增界面** | 乘车录入为盒装灰框且输入框缺少占位提示、禁用态反差过强；地图选站 `候选车站` `<legend>` 被横线贯穿、禁用朱红按钮泛白、按钮出现单字换行 `定`；票券馆主按钮黑底白字且状态芯片 `999px` 圆角；车型详情标签边框不一且插图双层嵌套；足迹工具栏混用圆角按钮与下拉框。见 `ui-merge/02-route-map-open-d-{light,dark}.png`、`04-journey-record-d-{light,dark}.png`、`05-journey-footprint-d-{light,dark}.png`、`06-journey-museum-d-{light,dark}.png`、`07-vehicle-detail-d-{light,dark}.png`。 | 统一去卡化横线时刻表排布（全站 `0px` 方角）；在 JSX 仅按表现层透传既有 `JOURNEY_MESSAGES`/`MESSAGES` 占位文案（`选择线路`、`站名 · 假名 · English · 站号`，零新增文案/i18n 改动）；录入与票券馆主 CTA 采用朱红印章 `--sk-color-seal`，禁用态在双主题下改为清晰可辨的暗墨低对比态；消除 `<fieldset>` `<legend>` 贯穿线与按钮断字；车型详情统一 `0px` 细线标签与单层框图；足迹统计改为刻度标尺与细线页签工具栏。见 `r3-refine/02-route-map-open-{d,m}-{light,dark}.png`、`04-journey-record-{d,m}-{light,dark}.png`、`05-journey-footprint-{d,m}-{light,dark}.png`、`06-journey-museum-{d,m}-{light,dark}.png`、`07-vehicle-detail-{d,m}-{light,dark}.png`；`phase35-r3/05c-route-map-picker-1440x900-{light,dark}.png`、`07-journey-record-1440x900-{light,dark}.png`、`08a-journey-footprint-1440x900-{light,dark}.png`、`09-journey-vehicles-225-1440x900-{light,dark}.png`、`10a..10e-museum-*`、`15b-mobile-journey-record-390x844-{light,dark}.png`。 |
| **B5 · 版权框（保留右上角，纯 CSS）** | 暗色模式 `MapCanvas.module.css` 使用 `filter: invert(0.9)`，使 MapLibre SVG 圆底变成刺眼亮白圆圈；Route `.pickMap` 缺少深色样式；手机端 `i` 被底栏截断。见 `ui-merge/02-route-map-open-d-dark.png`、`10-atlas-station-actions-{d,m}-dark.png`。 | 位置严格保留 `top-right`，未触碰 `AtlasMapView.tsx`；仅以 CSS 改为 `26×26px` `0px` 方角贴纸（`box-sizing: border-box`、`padding: 0`、`(0,4,0)` 选择器居中斜体衬线 `i`），主图与 `Route` 选站地图均随 `--sk-color-surface` / `--sk-color-text-muted` 自适应深浅主题，手机端完全无遮挡。见 `r3-refine/02-route-map-open-{d,m}-{light,dark}.png`、`10-atlas-station-actions-{d,m}-{light,dark}.png`；`phase35-r3/01-atlas-home-1440x900-{light,dark}.png`、`05c-route-map-picker-1440x900-{light,dark}.png`、`13-mobile-atlas-station-390x844-{light,dark}.png`。 |
| **B6 · Journey 页签** | 文字页签配 `2px solid --sk-color-rule` 墨线指示器，符合 `DESIGN.md` §2 朱红克制原则，但手机端需确保单行横向不折行。见 `ui-merge/04-journey-record-*`..`07-vehicle-detail-*`。 | 保持 `0px` 文字页签与 `2px` 墨线底边选中态，收敛间距并在手机端启用单行横向可滚动排布，桌面与手机均不折行、不溢版。见 `r3-refine/04-*`..`07-*`；`phase35-r3/07-*`、`08a-*`、`09-*`、`10d-*`、`15b-*`、`16a-*`。 |
| **B7 · 票价计算器** | `.calc .fareLine` 继承 `.card` 的 `max-width: 12rem; text-align: right;`，导致 `410 日元` 悬浮于卡片中偏右；且此前未拍到 `Route` 内可展开的计算器状态。见 `ui-merge/11-legacy-tickets-{d,m}-light.png`。 | 桌面改回起点/终点双列、手机单列，取消误继承的右对齐限宽，恢复左对齐 Archivo 大号数字加小号单位（`410 日元` / `490 日元`），修齐日期宽度与 `<legend>` 横线；在 `1440×900` 与 `390×844` 深浅四态均已展开实拍验证。见 `r3-refine/11-legacy-tickets-{d,m}-{light,dark}.png`；`phase35-r3/05d-route-calculator-1440x900-{light,dark}.png`、`14b-mobile-route-calculator-390x844-{light,dark}.png`。 |

### A4（`phase35-ui.capture.ts` 重写）与巡检补修说明

- **A4 重写**：`apps/web/tests/e2e/phase35-ui.capture.ts` 完整对齐 P3.5 URL（`/atlas`、`/route`、`/journey`、`/profile`）、`main` 地标、Atlas 站条目与 3D Hub 抽屉、`Route` 地图选站与可展开票价计算器、`Journey` 四枚 `[data-journey-tab]` 页签、`Profile` 及手机端全套机位；设置 `page.setDefaultTimeout(20_000)` 以按单机位快速失败、避免单点卡死，深浅双主题共 64 张（32 机位 × light/dark）耗时 2.1 分钟全量通过。
- **巡检补修（`0f4114e`）**：在首轮全量目视检查中发现三个细节问题并立即修复复拍：
  1. 版权方格 `i` 受 `maplibre-gl.css` 自身 `(0,3,0)` 选择器与 `box-sizing: content-box` 影响偏左上角 → 已在 `atlas.module.css` 用 `box-sizing: border-box` 与更高权重选择器修正为视觉绝对居中；
  2. `Route` 选站与计算器的 `<fieldset><legend>` 被父边框贯穿 → 移至 `legend` 顶边横线；
  3. `StationExplorer.module.css` 在桌面窄容器断点下 `.viewport` 高度 `min(62vh, 560px)` 略超 `DrawerPanel` 内容区导致底部 3D 工具栏贴底裁切 → 调整为 `clamp(20rem, calc(100dvh - 24rem), 31rem)`，复拍 `03-hub-kyoto-3d`、`03b-hub-umeda-3d`、`08-station-3d-d` 等全部 26 张关联图均完整露出。
- **越界保留说明（按实报告，未修改）**：目视核查时注意到 `packages/station-3d/src/plan2d/PlanPanel.tsx:133` 的 2D 平面图外框带有内联 `borderRadius: 8`；因该文件不在 P3.5-R3 `ownedPaths` 内，按规程未作越界修改。

## 3. Verification Results (Real Runs Only)

- **开工基线核对**：路径 `E:\Workteree\SENKIRO\mvpr-design-refine`，分支 `feat/mvpr-design-refine`，初始 `HEAD` 为 `ceea48cf2e8e8d9795907629fd977257506a1c38`，工作区干净。
- `pnpm install --frozen-lockfile` → Exit `0`（207 个包完成校验，`pnpm-lock.yaml` 无改动）。
- `pnpm check`（最终代码定稿后运行） → Exit `0`（Biome 检查 633 个文件 0 错误 0 警告；`turbo run typecheck` 14/14 包全部通过）。
- `pnpm test`（最终代码定稿后运行） → Exit `0`（27/27 任务、**1,144** 项测试全部通过：contracts 171、local-db 33、ticket-museum 44、domain-core 47、ui-kit 31、rolling-stock 20、fare-engine 224、data-pipeline 16、route-engine 47、journey-store 23、station-3d 140、data-kansai 82、data-stations 23、web 243）。
- `pnpm build`（最终代码定稿后运行） → Exit `0`（14/14 包构建通过；`index-*.js` 614.30 kB / gzip 197.41 kB；E2E `bundle.spec.ts` 实测首屏 entry + static chunks 合计 `191.0 kB gzip`，与合入基线一致）。
- **全量 E2E 四配置（未放宽任何超时与断言）**：
  - 命令：`SENKIRO_E2E_PORT=27481 pnpm test:e2e`（`SENKIRO_CAPTURE_P35` 未设置；默认示例端口 `27463` 已被本地其他进程占用，故另指空闲端口 `27481`）。
  - **首跑（First run）**：Exit `0`，**149/149 全部通过（耗时 9.3m）**，覆盖 `chromium`、`chromium-software`、`firefox`、`webkit` 四个配置，0 失败、0 console/page 错误。
  - **复跑（Rerun）**：无需复跑（首跑全绿 0 失败）。
- **生产构建实拍 1（W2 `capture.mjs`）**：
  - 命令：`SENKIRO_MVPR_EXIT_PORT=27473 node apps/web/tests/mvpr-exit/capture.mjs --tag r3-refine`
  - 结果：Exit `0`，**44/44 张成功**（11 机位 × 桌面 `1440×900` 与手机 `390×844` × 浅色与深色），`failure: null`，`errors: []`，全部 `overflowX: 0`。全部 44 张均已逐一打开目视检查。
- **生产构建实拍 2（重写后的 `phase35-ui.capture.ts`）**：
  - 命令：`SENKIRO_CAPTURE_P35=1 SENKIRO_E2E_PORT=27464 SENKIRO_SHOT_DIR=E:\Workteree\SENKIRO\mvpr-design-refine\apps\web\playwright-report\phase35-r3 pnpm --filter @senkiro/web exec playwright test --project=chromium`
  - 结果：Exit `0`（总耗时 2.1m，浅色 1.0m / 深色 1.0m），**64/64 张成功**（32 机位 × 浅色与深色，覆盖 `1440×900` 与 `390×844`），`failures: []`，`errors: []`，全部 `overflowX: false`。全部 64 张均已逐一打开目视检查（`0f4114e` 修复后受影响的 26 张截图亦已重新逐张打开核验通过）。
- **未测项（Untested）**：实体手机真机（iOS/Android 触控交互与系统输入法弹出态）、Expo WebView 原生容器内嵌表现、系统独占全屏模式。

## 4. Contract Requests

- None

## 5. Open-Source & Honesty Self-Check

- [x] No API keys, tokens, `.env` or `data/raw/` committed
- [x] No fabricated station/fare/schedule facts; unknowns use `null`
- [x] Synthetic data / non-valid tickets explicitly guarded

## 第一轮退回修复

### 1. 合入集成基线

- 在本分支执行纯合并：`git merge --no-ff a259ec2 -m "Merge integration/phase-3.5 (a259ec2: P3.5-R1, P3.5-R2) into feat/mvpr-design-refine"` → 合并提交 `1346ced99b76a1573c1e9c8e9ebff42860f2ef85`（无共同作者行），将 P3.5-R1、P3.5-R2 纳入本地基线后统一修复并全量验证。
- 修复后 `git diff --name-only a259ec2...HEAD` 仍为上述 20 个 `ownedPaths` 文件，零越界修改。

### 2. 根因定位

- 在原候选头 `2f97608` 下以 `390×844` WebKit 复测 `exit-gate-3.spec.ts:92`（`--repeat-each=2`），2/2 次稳定复现 `pageerror: ResizeObserver loop completed with undelivered notifications.`。
- 对 `window.ResizeObserver` 加桩追踪各步骤尺寸，定位报错精确发生在从 `footprint` 点击进入 `museum` 页签的瞬间（URL `/?module=journey&line=sk%3Aline%3Akansai%3Ajr-west-kyoto&view=museum`）：此时 `<CommandDock>`（`position: static; width: 390px`）的高度在同一帧内连续跳变为 `178.0px` → `336.0px` → `255.3px` → `274.3px` → `178.0px`。
- 机理：R3 初版（`411e07f`）在 [apps/web/src/shell/AppShell.module.css](../../apps/web/src/shell/AppShell.module.css) 将整页容器 `.shell[data-layout="page"]` 的 `align-items` 由 `start` 改为 `stretch`（以配合桌面端双列 `100dvh` 满高粘滞左侧栏），但在 `@media (max-width: 767px)` 下未重置行高与垂直对齐。由于 `.shell` 具有 `min-height: 100dvh`（`844px`），且网格两行默认为 `auto`，当手机端切换到内容总高短于视口的整页界面（如纪念票收藏册空态与新建表单切换过程）时，CSS Grid 按 `align-items: stretch` 拉伸第一行 `<CommandDock>` 以填补剩余高度；该高度变化立刻触发 `AppShell.tsx` 中 `useDockBottom` 的 `ResizeObserver` 在同帧回调里向网格容器 `.shell` 写回 `--sk-dock-bottom`，从而在 WebKit 中抛出 `ResizeObserver loop completed with undelivered notifications.`。

### 3. 改动说明（纯 CSS 修复）

- **唯一代码改动**：[apps/web/src/shell/AppShell.module.css](../../apps/web/src/shell/AppShell.module.css) 第 31–39 行（`@media (max-width: 767px)` 下的 `.shell[data-layout="page"]`）追加 `grid-template-rows: auto 1fr;` 与 `align-items: start;`，使手机端整页顶部栏始终保持内容固有高度 `auto`（约 `178px`），剩余视口交给内容区 `1fr`。
- 未改动 `AppShell.tsx`，未过滤任何 `pageerror`/`ResizeObserver` 错误；桌面端（`>= 768px`）B1 满高左栏与地图模式（`data-layout="map"`）B2 手机端 Atlas 抽屉高度分配均保持原样。
- 修复提交：`2a0a69d333415cb6169e085045a4e3f5a9b9db7f`（`fix(web): lock mobile full-page dock row to auto height to stop WebKit ResizeObserver loop`，仅署 Gemini 共同作者行）。

### 4. 修复后验证结果（真实运行记录，未放宽超时与断言）

- `pnpm check` → Exit `0`（Biome 检查 635 个文件 0 错误 0 警告；`turbo run typecheck` 14/14 包通过）。
- `pnpm test` → Exit `0`（27/27 任务，**1,146** 项测试全过；合入 R1/R2 后 `@senkiro/web` 由 243 增至 245 项）。
- `pnpm build` → Exit `0`（14/14 包通过）。
- **WebKit 专项回归 10 次连续复测**：
  - 命令：`$env:SENKIRO_E2E_PORT='27485'; pnpm --filter @senkiro/web exec playwright test tests/e2e/exit-gate-3.spec.ts -g "mobile Atlas entry" --project=webkit --repeat-each=10`
  - 结果：Exit `0`，**10/10 全部通过（2.0m）**，10 次均记录 `errors=0`。
- **全量 E2E 四配置（152 项，首跑与复跑分开记录）**：
  - **首跑（First run）**：`$env:SENKIRO_E2E_PORT='27486'; pnpm test:e2e` → Exit `1`，**151/152 通过（12.0m）**；WebKit 全量（含 `exit-gate-3.spec.ts:92` 12.3s、`errors=0`）全部通过。唯一失败项为 `[chromium] exit-gate-3.spec.ts:193`（导出 SQLite 备份步骤等待 `download` 事件触及 180s 超时）；立即单跑复核该用例（`$env:SENKIRO_E2E_PORT='27487'; pnpm --filter @senkiro/web exec playwright test tests/e2e/exit-gate-3.spec.ts -g "real SQLite" --project=chromium`）→ Exit `0`，`13.6s` 通过（`errors=0`），确认为偶发超时波动。
  - **复跑（Rerun）**：`$env:SENKIRO_E2E_PORT='27488'; pnpm test:e2e` → Exit `0`，**152/152 全部通过（9.1m）**，覆盖 `chromium`、`chromium-software`、`firefox`、`webkit` 全部四套配置，0 失败。
- **生产构建双套复拍与目视核查**：
  - W2 复拍：`SENKIRO_MVPR_EXIT_PORT=27475 node apps/web/tests/mvpr-exit/capture.mjs --tag r3-refine-fix` → Exit `0`，**44/44 张成功**（`overflow=0 errors=0`）。
  - P3.5 复拍：`SENKIRO_CAPTURE_P35=1 SENKIRO_E2E_PORT=27466 SENKIRO_SHOT_DIR=E:\Workteree\SENKIRO\mvpr-design-refine\apps\web\playwright-report\phase35-r3-fix pnpm --filter @senkiro/web exec playwright test --project=chromium` → Exit `0`（2.0m），**64/64 张成功**（浅色 32 张 + 深色 32 张，`failures: []`、`errors: []`、`overflowX: false`）。
  - 目视核查（已逐张打开确认）：
    - 手机端 Atlas 机位 `r3-refine-fix/10-atlas-station-actions-m-{light,dark}.png` 与 `phase35-r3-fix/13-mobile-atlas-station-390x844-{light,dark}.png`：顶部栏紧凑（约 `178px`），上方露出约 `240–250px` 地图，右上角 `i` 版权贴纸完整无遮挡，F3 `跳到车站操作`、站名 `大阪`、运营商及站号清晰可见，B2 无任何退化。
    - 手机端整页短页与路线页 `r3-refine-fix/06-journey-museum-m-{light,dark}.png`、`01-route-page-m-light.png` 与 `phase35-r3-fix/16a-mobile-footprint-390x844-light.png`：顶部栏固定约 `178px` 不再拉伸；桌面端 `r3-refine-fix/01-route-page-d-light.png` 左栏仍保持满高贴合（B1 无退化）。
- **未测项**：实体手机真机（iOS/Android 触控与系统输入法）、Expo WebView 原生容器、系统独占全屏。
