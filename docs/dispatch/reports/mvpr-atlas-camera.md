# Dispatch Report — P3.5-F3 · Atlas 镜位恢复与站条目跳转（mvpr-atlas-camera）

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/mvpr-atlas-camera`
- **Base Commit**: `550b884bcb1d592ad5c2470c830674005c4e3356`
- **Head Commit**: 代码与测试最后一笔 `09f1e429a7ba3393cccc62b84eca4e1e372ab937`（本报告提交在其上，完整 HEAD 见总控回执）
- **Integration Target**: `integration/phase-3.5`
- **Model Used**: Gemini 4 Neon

## 0. 开工基线

| 项目 | 实测 |
|---|---|
| 路径 | `E:\Workteree\SENKIRO\mvpr-atlas-camera` |
| 分支 / HEAD | `feat/mvpr-atlas-camera` @ `550b884bcb1d592ad5c2470c830674005c4e3356` |
| 集成线 | `integration/phase-3.5` @ `e3c36344aba39b10a5caf0d670cce7e28581bf06`（相对派单点 `550b884` 仅多 `e3c3634` 一笔状态看板文档） |
| 工作区状态 | 干净（`git status --short` 无输出，`node_modules` 初始不存在） |
| 依赖安装 | `pnpm install --frozen-lockfile --offline` → Exit `0`（复用 201 包，下载 0，7.1s，工作区保持干净） |

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- Route 两处 `AtlasMapView` 使用（`features/route/MapEndpointPicker.tsx`、`modules/RouteMapSurface.tsx`）未改动；`apps/web/playwright-report/mvpr-atlas-camera/` 被 `.gitignore` 忽略，未进仓库。
- Output of `git diff --name-only 550b884bcb1d592ad5c2470c830674005c4e3356...HEAD`（含本报告共 10 个文件）：
  - `apps/web/src/features/atlas/AtlasMapLayer.tsx`
  - `apps/web/src/features/atlas/AtlasMapView.tsx`
  - `apps/web/src/features/atlas/atlas-store.ts`
  - `apps/web/src/i18n/journey-web.ts`
  - `apps/web/src/modules/AtlasModule.tsx`
  - `apps/web/src/modules/modules.module.css`
  - `apps/web/tests/e2e/atlas-camera.spec.ts`
  - `apps/web/tests/mvpr-map/atlas-camera.test.tsx`
  - `apps/web/tests/mvpr-map/capture-camera.mjs`
  - `docs/dispatch/reports/mvpr-atlas-camera.md`

## 2. Milestones Completed

- [x] **M1 · Atlas 内存镜位存储与恢复**：
  - `apps/web/src/features/atlas/atlas-store.ts`：新增 `AtlasCamera`（`center: readonly [number, number]`, `zoom: number`）、按地区存储的 `cameras: Readonly<Record<AppRegion, AtlasCamera | null>>` 与 `setCamera`（纯内存 Zustand 状态，不写 URL、不写 `localStorage` / `sessionStorage`）。
  - `apps/web/src/features/atlas/AtlasMapView.tsx`：新增可选 `initialCamera?: AtlasCamera | null` 与 `onCameraChange?: (camera: AtlasCamera) => void`（并 re-export `AtlasCamera`）。未传时开图（`regionBounds`）与选中居中行为完全不变；传入 `initialCamera` 时以 `{ center, zoom }` 开图且不传 `bounds`，并在建图后首次选中居中（含 `index` 异步就绪后的第一次）跳过 `fitBounds`/`easeTo` 一次，不覆盖恢复的镜位；此后新选中正常居中。`moveend` 与 `loaded` 后卸载时通过 `onCameraChange` 上报镜位；换地区时中止旧动画而不误报旧地区坐标，仍 `fitBounds` 到目标地区预设。
  - `apps/web/src/features/atlas/AtlasMapLayer.tsx`：按当前 `region` 读写 `useAtlasUi` 内存镜位并传给 `AtlasMapView`。
- [x] **M2 · 窄屏站条目跳转入口**：
  - `apps/web/src/i18n/journey-web.ts`：三语（`zh-CN` / `ja` / `en`）各新增 `jumpToStationActions` 文案（“跳到车站操作” / “この駅でできることへ移動” / “Jump to station actions”）。
  - `apps/web/src/modules/AtlasModule.tsx`：仅当站条目有效且操作区存在时，在 `AtlasEncyclopedia` 之前渲染 `[data-station-actions-jump]` 按钮，点击后调用操作区 `<h3>` 的 `scrollIntoView({ block: 'start' })` 并将焦点落到该标题（`tabIndex={-1}`, `focus({ preventScroll: true })`）。
  - `apps/web/src/modules/modules.module.css`：仅在末尾追加 `.jumpToActions` 及 `@media (min-width: 768px)` 隐藏规则，未改动既有样式与组件顺序。
- [x] **M3 · 单测、E2E 与 PowerShell 实拍核看**：
  - 新建 `apps/web/tests/mvpr-map/atlas-camera.test.tsx`（8 项单测）、`apps/web/tests/e2e/atlas-camera.spec.ts`（3 项 E2E）、`apps/web/tests/mvpr-map/capture-camera.mjs`（PowerShell 实拍脚本）。

## 3. Verification Results (Real Runs Only)

### 3.1 命令与退出码

均在 `E:\Workteree\SENKIRO\mvpr-atlas-camera` 的 PowerShell 下执行，未放宽任何超时或断言：

| 命令 | 退出码 | 结果摘要 |
|---|---|---|
| `pnpm install --frozen-lockfile --offline` | `0` | 复用 201 包，下载 0，7.1s |
| `pnpm --filter @senkiro/web typecheck`（定向前） | `0` | `@senkiro/web` 类型检查通过 |
| `pnpm --filter @senkiro/web exec vitest run tests/mvpr-map/atlas-camera.test.tsx tests/mvpr-exit/navigation.test.tsx tests/atlas.test.tsx` | `0` | 3 文件 **51/51** 通过（`atlas-camera.test.tsx` 8/8） |
| `pnpm check`（根，最终代码后） | `0` | Biome `631` 文件 0 error / 0 warning；`turbo run typecheck` **14/14** 任务通过 |
| `pnpm build`（根） | `0` | `turbo run build` **14/14** 任务通过 |
| `pnpm test`（根，默认并发） | `1` | 26/27 任务通过；`@senkiro/web` 在 Vitest 22 worker 全核并发抢占 CPU 时偶发既有 Route 懒加载 1000ms `waitFor` 抖动（`navigation.test.tsx:66` 等 1–3 项超时，与 `mvpr-exit.md` §5.1 登记一致；`atlas-camera.test.tsx` 8/8 通过） |
| `pnpm test -- -- --maxWorkers=2`（根，**首跑**冷启动并发） | `1` | `@senkiro/data-kansai` `municipalities.test.ts:109` 命中 Gate 3 已登记的 5s 冷启动超时（81/82），其余包运行中即中止 |
| `pnpm test -- -- --maxWorkers=2`（根，**复跑**） | `0` | **27/27** 任务、14 个包共 **1142 项**全部通过（`@senkiro/web` 22 文件 **241/241**，含 `atlas-camera.test.tsx` 8/8；未修改任何超时或断言） |
| `SENKIRO_E2E_PORT=27463 pnpm --filter @senkiro/web exec playwright test tests/e2e/atlas-camera.spec.ts` | `0` | **3/3** 通过（10.8s）：线路条目后退恢复（`jr-west-kyoto`）、车站条目后退恢复（`jr-west-osaka`）、390×844 窄屏跳转并聚焦操作区标题 + 1440×900 隐藏 |
| `SENKIRO_E2E_PORT=27463 pnpm test:e2e`（改线名前全量四配置首跑） | `1` | 148/149 通过（11.3m）；仅 `[webkit] exit-gate-1.spec.ts:470` 新宿 pmtiles 已知 `access control checks` 抖动（单独复跑 `exit 0`）。随后实拍目检发现 `jr-west-osaka-loop` 不在 `@senkiro/data-kansai` 中，遂改用真实线路 `jr-west-kyoto` 并重跑全量 E2E |
| `SENKIRO_E2E_PORT=27463 pnpm test:e2e`（最终代码全量四配置**首跑**） | `1` | **147/149** 通过（11.3m，四配置：`chromium`、`chromium-software`、`firefox`、`webkit`；`atlas-camera.spec.ts` 3/3 全部通过）。2 项瞬时环境失败：`[chromium] exit-gate-3-data.spec.ts:194`（`net::ERR_NETWORK_CHANGED`）与 `[webkit] exit-gate-1.spec.ts:470`（`kanto-basemap.odbl-...pmtiles due to access control checks`） |
| 最终代码失败两项单独**复跑**（`SENKIRO_E2E_PORT=27463`） | `0` | `[chromium] exit-gate-3-data:194` 1/1 通过（1.2s，`errors=0`）；`[webkit] exit-gate-1:470` 1/1 通过（11.1s，`Apple GPU`） |
| `node apps/web/tests/mvpr-map/capture-camera.mjs`（独立端口 `27464`） | `0` | 生成 2 张浅色实拍截图与 `observations.json`，`errors=[]` |

### 3.2 PowerShell 实拍与逐张核看

截图目录：`apps/web/playwright-report/mvpr-atlas-camera/`（已 `.gitignore`，未进仓库），Chromium 硬件路径、DPR 1、`lang=zh-CN`、`theme=light`：

1. `atlas-back-1440x900-light.png`（`1440×900` 浅色）：
   - 流程：`/?line=sk:line:kansai:jr-west-kyoto&lang=zh-CN&theme=light` 等待地图就绪 → 在右侧画布真实拖拽平移并滚轮缩放（记录 `before = { lng: 135.74411134394904, lat: 34.88707168573292, zoom: 11.038158823156808 }`）→ 点击导航进入 Route 整页（确认 `[data-map-mount]` 数量为 `0`）→ `goBack()` 回 Atlas → 等待就绪并静置 1000ms。
   - 读数：`after = { lng: 135.74411134394904, lat: 34.88707168573292, zoom: 11.038158823156808, isMoving: false }`，`delta = { lng: 0, lat: 0, zoom: 0 }`（严格满足 `< 0.0001` 度、`< 0.01` 缩放），`errors: []`。
   - 人工目检：左侧抽屉完整展示「线路 JR京都线 · 人工核实（42.8 km · 16 个区间合计）」，右侧主图连续高亮显示 JR 京都线及底图道路/区名，镜位停留在离开前平移缩放的位置而未被初始 `fitBounds` 拉回全线。
2. `station-jump-390x844-light.png`（`390×844` 浅色）：
   - 流程：`/?station=sk:station:kansai:jr-west-osaka&lang=zh-CN&theme=light` 打开窄屏站条目。
   - 读数：`jumpVisible: true`，点击 `[data-station-actions-jump]` 后 `jumpOutcome = { focused: true, inDialogViewport: true }`，`errors: []`。
   - 人工目检：底部抽屉中「跳到车站操作」按钮位于「← 返回检索」与「车站 大阪 · 推导」正上方，轮廓清晰、点击区高度充足、无文字裁切或横向溢出。

## 4. Contract Requests

- None.

## 5. Open-Source & Honesty Self-Check

- [x] No API keys, tokens, `.env`, `data/raw/`, or screenshots committed
- [x] No fabricated station/fare/schedule facts; `atlas-camera.spec.ts` and `capture-camera.mjs` verified against published `sk:line:kansai:jr-west-kyoto` and `sk:station:kansai:jr-west-osaka`
- [x] Synthetic data / non-valid tickets explicitly guarded (untouched)

## 6. 已测与未测

- **已测**：
  - `AtlasMapView` 传与不传 `initialCamera`/`onCameraChange` 的开图、首次选中不覆盖、二次选中正常居中、地区切换走预设及 `moveend`/卸载上报（单测 8 项）。
  - 真实生产构建下线路条目（`jr-west-kyoto`）与车站条目（`jr-west-osaka`）平移缩放 → 进 Route 卸载主图 → 后退精确恢复（`< 0.0001°`、`< 0.01` 缩放），以及 390×844 窄屏跳转滚到操作区标题并聚焦、1440×900 隐藏（E2E 3 项 + PowerShell 实拍 2 张人工目检）。
  - 全仓 `pnpm check`（Exit 0）、`pnpm build`（Exit 0）、`pnpm test -- -- --maxWorkers=2`（27/27 任务 1142 项通过）、四配置全量 E2E 首跑 147/149 + 失败 2 项单独复跑 2/2 通过。
- **未测**：
  - 实体手机硬件、系统软键盘与日文 IME、Expo WebView 原生容器（390×844 为 Chromium 视口模拟）。
  - Route 内的两处 `AtlasMapView`（`MapEndpointPicker.tsx`、`RouteMapSurface.tsx`）本单按派单不改动，行为由现有 Route E2E 覆盖。

## 7. 回执（P3.5-F3）

- **状态**：`READY_FOR_MERGE`
- **分支**：`feat/mvpr-atlas-camera`（基线 `550b884bcb1d592ad5c2470c830674005c4e3356`）
- **提交**（均仅署 `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`）：
  - `a7dc289`：Atlas 内存镜位恢复（`atlas-store.ts`、`AtlasMapView.tsx`、`AtlasMapLayer.tsx`）与窄屏站条目跳转（`journey-web.ts`、`AtlasModule.tsx`、`modules.module.css`）
  - `09f1e42`：`atlas-camera.test.tsx`、`atlas-camera.spec.ts`、`capture-camera.mjs`
  - 本报告提交：`docs/dispatch/reports/mvpr-atlas-camera.md`
