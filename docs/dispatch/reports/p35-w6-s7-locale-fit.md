# Dispatch Report — P3.5-W6-S7

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35-w6-s7-locale-fit`
- **Worktree**: `E:\Workteree\SENKIRO\p35-w6-s7-locale-fit`
- **Base Commit**: `75e8da35ae7dc0c1d08c92c72af3018a2802c739`
- **Code Commit**: `02076c5b75340c10612f612be9072fa518f6f03d`
- **Head Commit**: 见提交 `docs(dispatch): submit P3.5-W6-S7 locale fit handoff report`（由主控以 `git rev-parse HEAD` 核验）
- **Model Used**: `Gemini 4 Neon`
- **Local Evidence**: [P3.5-W6-S7 证据目录](E:/Workteree/SENKIRO-evidence/2026-12-18/p35-w6-s7-locale-fit/) · [复拍截图索引（52 张）](E:/Workteree/SENKIRO-evidence/2026-12-18/p35-w6-s7-locale-fit/INDEX.md)

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- Output of `git diff --name-only 75e8da35ae7dc0c1d08c92c72af3018a2802c739...HEAD` (before committing this report):
  - `apps/web/src/features/atlas/journey/atlas-journey.module.css`
  - `apps/web/src/features/atlas/journey/footprint.module.css`
  - `apps/web/src/features/journey/journey.module.css`
  - `apps/web/src/shell/CommandDock.module.css`
  - `apps/web/tests/e2e/p35v2-entry.spec.ts`
  - `apps/web/tests/e2e/p35v2-footprint.spec.ts`
- Report added in its own commit:
  - `docs/dispatch/reports/p35-w6-s7-locale-fit.md`
- 未修改 `atlas-journey-messages.ts`、`ride-entry-copy.ts`、契约、依赖、锁文件、字体或任何写区外文件。

## 2. Milestones Completed

### 提交记录

| 提交 | 内容 |
| --- | --- |
| `e3b110cf5268aa59ccdfabeac6375c8364fff4eb` | 修复足迹 `By line`（及 `atlas-journey` 同类 `.filterSelect`）下拉溢出、录入经由站占位裁切及整页侧栏 `Display settings` 在 200% 缩放下溢出与 SVG 挤压。 |
| `02076c5b75340c10612f612be9072fa518f6f03d` | 新增 `p35v2-footprint.spec.ts` 与 `p35v2-entry.spec.ts` 的三语 × 半屏/整页/手机/200% 缩放 `@cross` 覆盖，并修补窄栏 390px 下英文双行顶栏与 `+` 缩放按钮的重叠（`top: 4.5rem` → `6rem`）。 |

### M1 · 基线复现与来源溯源

- **工作树异常说明（已报总控并恢复）**：首次 `Set-Location` 因目录暂不存在未切换目录，导致一次 `pnpm install --frozen-lockfile --ignore-scripts` 误在 `E:\SENKIRO` 执行（未改动任何跟踪文件）。总控重挂 `E:\Workteree\SENKIRO\p35-w6-s7-locale-fit` 后，后续全部命令均启用 `$ErrorActionPreference = 'Stop'` 并校验绝对路径。
- **基线 DOM 几何复现**（端口 `27820`，证据 `baseline/metrics.json` 与 9 张基线图）：
  1. **英文 `By line` 下拉箭头溢出**：关东目录异步加载完成后（共 104 个 option，最长为 58 字符的 `Tohoku Branch / Saikyo Line (Akabane–Omiya via Toda-Koen)`），原生 `<select>` 超出 `[data-footprint-panel]` 右边界，箭头被容器裁切且不可点击（`arrowPointHit = false`）：
     - `1440×900` 整页：`<select>` 宽 `402px` vs 面板宽 `384px`，右溢出 **`+35px`**；
     - `390×844` 整页：`<select>` 宽 `402px` vs 面板宽 `332px`，右溢出 **`+87px`**；
     - `1440×900` 200% 缩放：`<select>` 宽 `781px` vs 面板宽 `714.8px`，右溢出 **`+99.2px`**。
  2. **英/日文经由站占位裁切**：`.entryStops` 最小列宽仅 `11rem`，且空输入框仍固定保留 `padding-inline-end: 2.75rem`（44px）。按真实可用文本宽公式 `rect.width - borderL - borderR - paddingL - paddingR` 核算（`baseline/metrics.json` 原记录误用 `clientWidth - padding`，在 Chromium `<input>` 上重复扣减了 padding，已在本报告及 `after/metrics.json` 与 E2E 用例中修正）：
     - `1440×900` 半屏 3 列：每列宽约 `227.7px`，扣除 `padding-left: 10px` 与 `padding-right: 44px` 后仅剩约 **`173.7px`**，而英文占位 `Name · kana · 中文 · station number` 需 **`207.4px`**（裁切约 **`33.7px`**），日文占位 `駅名・かな・English・駅ナンバー` 需 **`196.5px`**（裁切约 **`22.8px`**）；
     - `1440×900` 整页（约 `248.6px` 可用）与 `390×844` 半屏（约 `304px` 可用）基线已可完整显示。
  3. **整页侧栏 `Display settings` 折行与 200% 缩放溢出**：
     - `1440×900` 整页左栏（100%）：文字折为 2 行、无重叠与越界，但滑块 SVG 被压缩至 **`12px × 16px`**；
     - `1440×900` 整页左栏（200% 缩放）：文字折为 2 行且右溢出 `.dock` **`+21.9px`**，滑块 SVG 被进一步压缩至 **`8.6px × 16px`**。
  4. **390px 英文足迹顶栏与地图 `+` 缩放按钮重叠**（复拍排查发现）：英文 `"Rail footprint map"` + `"Record a segment manually"` 在窄栏折为两行，与写死 `top: 4.5rem` 的 `.maplibregl-ctrl-bottom-right` 发生右下角重叠。
- **Route「特急」与缺译站名溯源（经 P3.5-Coord 核准，均不修改写区外文件、不臆译）**：

| 现象 | 实际来源与路径 | 性质与处置 |
| --- | --- | --- |
| Route 详情显示「特急」（`s2-route-detail-en`） | 契约：`docs/01-domain-contract-v1.0.md:180`、`docs/03-phase2-route-fare-spec.md:198`、`packages/contracts/src/service.ts:49-50`、`packages/contracts/src/route.ts:75`（`serviceCategory: string`，注释为运营方原文）；数据：`packages/data-kansai/src/kansai/route-services.ts:216`（`hankyu-kyoto-limited-express`）；渲染（写区外）：`apps/web/src/features/route/ItineraryDetail.tsx:239-241`、`AreaComparison.tsx:86` | 运营方原文数据字段，非本单可改 UI 文案；保持原文并记录路径供后续决定是否引入种别本地化映射。 |
| 录入与候选显示 `日根野`、`関西空港`（`s3-record-en`） | `packages/data-kansai/src/kansai/generated/kansai-stations.ts:12603-12608`（`sk:station:kansai:jr-west-ksj-007958`）与 `:12771-12776`（`sk:station:kansai:jr-west-ksj-008072`）的 `names.en/zh` 均为 `null`，`manual/station-names.ts` 无补录；`ride-entry-data.ts` 仅含检索别名 `stationSearchTerms` | 数据缺译后的诚实原名回退；禁止臆译。 |
| 英文地图标注 `心斎橋` 而左侧详情显示 `Shinsaibashi`（`s1-atlas-station-en`） | `packages/data-kansai/src/kansai/manual/station-names.ts:1800-1804` 已录 `en: 'Shinsaibashi'`（运行时合并至 `kansaiTrackGraph` 供详情面板使用）；预构建瓦片 `kansai-rail.pmtiles` 非枢纽站 `label_en` 为空，`atlas-style.ts:184` 回退至 `label_ja` | 瓦片管线与运行时词表不一致；记录来源缺口，本单不动瓦片。 |

### M2 · 最小必要 CSS 修复（不使用 `overflow: hidden` 掩盖）

- `apps/web/src/features/atlas/journey/footprint.module.css`：
  - `.field` 增加 `grid-template-columns: minmax(0, 1fr); min-width: 0;`；
  - `.select` 增加 `display: block; width: 100%; max-width: 100%; min-width: 0; box-sizing: border-box; text-overflow: ellipsis;`，保留完整无障碍名、`:focus-visible` 焦点环与原生下拉箭头；
  - `@container footprint (width < 48rem)` 下 `.mapFrame :global(.maplibregl-ctrl-bottom-right)` 由 `top: 4.5rem` 调为 `top: 6rem`，避开 390px 英文双行顶栏（`Record a segment manually`）且不侵占底部抽屉空间。
- `apps/web/src/features/atlas/journey/atlas-journey.module.css`：
  - 同类 `.filterSelect` 补齐 `max-width: 100%; min-width: 0; box-sizing: border-box; text-overflow: ellipsis;` 与 `:focus-visible`。
- `apps/web/src/features/journey/journey.module.css`：
  - 拆分 `.entryStops`（`minmax(min(100%, 17.5rem), 1fr)`）与 `.entryFields`（保留 `11rem`），使 1440 半屏自动排为 2+1、1440 整页保持 3 列、390 手机与 200% 缩放自动单列；
  - 将 `padding-inline-end: 2.75rem;` 移至 `.entrySearchInput:has(.entryClear) .input`，空输入框不再白占 44px 按钮宽度。
- `apps/web/src/shell/CommandDock.module.css`：
  - `.sign` 与 `.brand` 允许 `flex-wrap: wrap`（`.brand` 加 `min-width: 0`）；
  - `.prefsButton` 加 `max-width: 100%; margin-left: auto;`，`.prefsButton svg` 加 `flex: none;`，消除整页窄栏 200% 缩放溢出与图标挤压，不影响 400px 地图栏、760px 半屏栏与 390px 图标按钮布局。

### M3 · 跨浏览器回归与三语复拍验收

- `apps/web/tests/e2e/p35v2-footprint.spec.ts`：新增 2 条 `@cross` 用例，覆盖 `zh-CN / ja / en` × `full / half` × `1440×900 / 390×844` × `200%` 缩放，等待关东目录加载完后断言无障碍名、`select` 严控在面板内、箭头区域 `elementFromPoint` 可点击、键盘聚焦切换线路、`Display settings` 不溢出不重叠且 SVG 宽 `>= 15px`。
- `apps/web/tests/e2e/p35v2-entry.spec.ts`：新增 2 条 `@cross` 用例，覆盖 `zh-CN / ja / en` × `half / full` × `1440×900 / 390×844` × `200%` 缩放的 Canvas-2D 占位宽度不裁切断言、键盘选经由站（`ArrowDown` + `Enter`）与清除按钮按需留白断言，以及通过 `CommandDock` 切换 `en → ja → zh-CN → en` 不丢失已选上车站/下车站/经由站的断言。

## 3. Verification Results (Real Runs Only)

所有根目录/包命令均显式设置 `$env:TURBO_CACHE_DIR = "E:\Workteree\SENKIRO\p35-w6-s7-locale-fit\.turbo\p35-w6-s7-locale-fit-cache"` 与 `$ErrorActionPreference = 'Stop'`。

| 命令 / 运行 | 退出码 | 结果摘要 |
| --- | --- | --- |
| `pnpm install --frozen-lockfile --ignore-scripts` | `0` | 16 workspace projects，锁文件一致，耗时 16s。 |
| 基线 `apps/web` `pnpm exec vite build` | `0` | 740 modules，耗时 3.03s。 |
| 基线实拍 `capture.mjs --mode baseline --port 27820` | `0` | 采集 9 张基线截图与 `baseline/metrics.json`，耗时 37s。 |
| M2 `pnpm check` | `0` | Biome 702 files clean；Turbo typecheck 15/15 packages（34.468s）。 |
| M2 定点单测（5 文件） | `0` | `p35v2-footprint.test.tsx`、`atlas-journey.test.tsx`、`ride-entry.test.tsx`、`ride-entry-candidates.test.ts`、`ride-entry-wiring.test.ts` 共 **30/30 passed**（10.93s）。 |
| M3 首跑 `pnpm check`（新增 E2E 后） | `1` | 2 个新增 spec 存在 Biome 格式差异；执行 `biome format --write` 仅格式化该 2 文件。 |
| M3 复跑 `pnpm check`（补齐 `data-map-status="ready"` 后） | `0` | Biome 702 files clean；Turbo typecheck 15/15 packages（10.629s）。 |
| M3 首跑 `pnpm exec playwright test p35v2-footprint.spec.ts p35v2-entry.spec.ts`（端口 `27821`） | `1` | 30 passed, 1 failed（8.0m）。WebKit 第 30 项在循环 `goto` 时中止未完成的 `japan-national-*.pmtiles` 请求触发 WebKit `due to access control checks.`；已改为等待 `data-map-status="ready"` 并复用仓库标准 `collectPageErrors`。 |
| M3 复跑 Playwright 四配置（端口 `27821`，修复 `footprint.module.css` 前） | `0` | **31/31 passed**（8.7m；`chromium` 9、`chromium-software` 4、`firefox` 9、`webkit` 9）。 |
| 最终 `pnpm check`（`top: 6rem` 修改后） | `0` | Biome 702 files clean；Turbo typecheck 15/15 packages（10.236s）。 |
| 最终定点单测（5 文件） | `0` | **30/30 passed**（16.16s）。 |
| 最终 `pnpm --filter @senkiro/web fonts:check` | `0` | `9 subsets, 1809 CJK codepoints covered 100%`。 |
| 最终 `apps/web` `pnpm exec vite build` | `0` | 740 modules，耗时 5.85s。 |
| 最终仓外复拍 `capture.mjs --mode after --port 27822` | `0` | 采集 **52 张**截图及 `INDEX.md`（耗时 3m11s）；52/52 无横向溢出、0 控制台错误；全部足迹 `selectInPanel=true`、`arrowHit=true`、`deltaR=-17px`（200% 缩放 `-33px`）、`prefsOverlap=false`、`prefsLines=1`（390px 隐藏文字为 `0`）；全部录入 `viaClips=false`、`boardClips=false`（`viaMargin` `+74.8px` ～ `+193.9px`）。 |
| 最终 Playwright 四配置（端口 `27821`，`top: 6rem` 修改后） | `0` | **31/31 passed**，0 failed，0 skipped，0 retries（8.8m；`chromium` 9、`chromium-software` 4、`firefox` 9、`webkit` 9）。 |

注：中途一次合并命令中的 `vite build` 因服务端重启被中断（退出码 `1073807364`，其前单测 30/30 与 `fonts:check` 均已通过），已在后续独立命令中完整重跑绿灯。

### 截图逐张核看摘要

已分批打开核看全部 52 张 `after/*.png`（并在调整 `top: 6rem` 及经由站滚动聚焦后复检了 18 张重点更新机位）：
- 全部足迹图（中/日/英 × 半屏/整页 × 1440/390 × 明/暗 + 200% 缩放）：下拉选框与右侧箭头完整位于面板内；`显示设置` / `表示設定` / `Display settings` 图标完整、无挤压、无重叠；200% 缩放下自动换至品牌行下方独立一行。
- 390px 英文足迹图（`footprint-en-full/half-390-light/dark.png`）：调整 `top: 6rem` 后，`+` 缩放按钮与双行 `"Record a segment manually"` 顶栏之间有清晰间距，零重叠。
- 全部录入图（中/日/英 × 半屏/整页 × 1440/390 × 明/暗 + 200% 缩放）：所有视口内可见的 Boarding / Alighting / Via 占位符均完整显示、无裁切。
- 附带观察到的**写区外既有表现**（本单未越界修改）：
  1. 200% 缩放半屏下，抽屉顶部副标题 `J Rides, footprint & collections` 与右侧 `Full screen` 按钮相接裁切（属于 `DrawerPanel` / `AppShell.module.css` 写区外）；
  2. 390px 半屏滚动时，吸顶的 `CommandDock` 会在滚动经过时遮挡页签或表单顶部像素（属既有吸顶滚动行为，写区外）。

## 4. Contract Requests (if any)

- 本单实现无需契约或依赖变更。
- 写区外后续备忘（已向总控报备、本单不修改）：
  1. **Route 服务种别（如「特急」）本地化**：涉及 `packages/contracts/src/service.ts`、`packages/contracts/src/route.ts`、`packages/data-kansai/src/kansai/route-services.ts`、`apps/web/src/features/route/ItineraryDetail.tsx`、`apps/web/src/features/route/AreaComparison.tsx`。
  2. **缺译站名与地图瓦片一致性**：`packages/data-kansai/src/kansai/generated/kansai-stations.ts`（`日根野`、`関西空港` 缺 `en/zh`）与预构建 `kansai-rail.pmtiles`（非枢纽站 `label_en` 为空）。

## 5. Open-Source & Honesty Self-Check

- [x] No API keys, tokens, `.env` or `data/raw/` committed
- [x] No screenshots or capture scripts committed (all stored under `E:\Workteree\SENKIRO-evidence\2026-12-18\p35-w6-s7-locale-fit\`)
- [x] No fabricated station/fare/schedule facts; missing station translations keep original Japanese fallback honestly
- [x] No relaxed E2E timeouts, retries, or assertions; no `overflow: hidden` masking

### 未测边界

- 全部浏览器实测与截图均基于 Windows 桌面环境（Chromium、SwiftShader 软件渲染 Chromium、Firefox、WebKit 模拟视口），未在真机手机、非 Windows 操作系统或线上部署环境测试。
- 仅运行本单相关定点单测与 `p35v2-footprint.spec.ts` / `p35v2-entry.spec.ts`，未重跑全仓库 15 包单测或全量 E2E 套件。
- 尚未经 Morii 人工目视签收；未合并、未推送。
