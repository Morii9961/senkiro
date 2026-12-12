# Dispatch Report — P3.5-W4-S5 全屏足迹大地图与分层完成度（第一段）

- **Status**: `PAUSED_QUOTA`（第一段功能已完成并提交；验收未做完，额度到 78%+ 时停下。另有 4 项需总控裁定，见 §4）
- **Branch**: `feat/p35v2-footprint`
- **Base Commit**: `5094a31345b80da6f20d49b4f75fd256abc85523`（开工时与 `integration/phase-3.5` 同一提交，工作区干净）
- **Head Commit**: 见本报告所在提交（`git log -1 feat/p35v2-footprint`）；功能提交 `a298074b21eb7f0bdd51312d1a84958fbdc150a6`
- **Model Used**: Claude Opus 5.5（与派单一致）

## 1. Owned Paths Check

`git diff --name-only 5094a31...HEAD`：

- `apps/web/src/features/atlas/journey/FootprintAtlas.tsx`（新）
- `apps/web/src/features/atlas/journey/FootprintMapView.tsx`（新）
- `apps/web/src/features/atlas/journey/footprint-debug.ts`（新）
- `apps/web/src/features/atlas/journey/footprint-messages.ts`（新）
- `apps/web/src/features/atlas/journey/footprint-scopes.ts`（新）
- `apps/web/src/features/atlas/journey/footprint-style.ts`（新）
- `apps/web/src/features/atlas/journey/footprint.module.css`（新）
- `apps/web/src/features/journey/WebJourneyViews.tsx`（改）
- `apps/web/tests/e2e/p35v2-footprint.spec.ts`（新）
- `apps/web/tests/p35v2-footprint.test.tsx`（新）—— **派单 ownedPaths 未列单测文件**，验收要求单测，`vitest.config.ts` 只收 `tests/**`，故新建此文件；不与他单重叠，请总控确认
- `docs/dispatch/reports/p35v2-footprint.md`

除上面单测文件外全部落在 ownedPaths 内。未改任何既有测试、契约、数据包、依赖。

## 2. Milestones

- [x] M1 第一段功能（提交 `a298074`）
  1. 足迹改为全屏 MapLibre 大地图：`position: fixed` 覆盖视口，同时画关西正式目录与关东预览目录（OSM 底图仍是两区各自的 pmtiles）。W4-S1 的半屏/全屏参数到位前先按全屏实现。
  2. 只保留按线路点亮：界面去掉“按公司 / 市区町村”。`AtlasJourneyPanel` 及其模式代码原样保留（未删），现有单测 `tests/journey-vehicles/atlas-journey.test.tsx` 不受影响。
  3. 地区跳转：快捷键“全国 / 关西 / 关东”，分层列表每一行（含 7 个关西府县、7 个关东都县）点击即跳转。跳转框是近似视野（0.05° 取整），界面上写明“不是行政边界”，不参与任何计数。
  4. 分层完成度：全国 → 地方 → 都道府县，每层显示区段完乘与已知营业里程；全国只计入已收录车站数据的关西与关东（D4 默认）。府县归属只按车站的市区町村代码（歧义站若候选同属一府县则取该府县）；跨府县区段两侧都计；两端都无归属的区段只计入地方合计，并在界面注明数量。关东车站没有市区町村数据，所以关东 7 都县显示“未收录”、不出数字；关东地方合计显示 0 / 503（目前只能记录关西乘车，界面已注明）。
  5. 核对证据面板改为地图右上浮层（手机为底部浮层），可关闭；沿用 `AtlasJourneyEvidenceCard`。
  6. 记录按钮、Journey 分区链接移入全屏顶栏；全屏时用 CSS 隐藏被覆盖的页面分区链接，避免同名链接重复（W5 接线 S1 模式参数时一并替换）。
  7. E2E 种数据接缝：仅当测试在加载前设置 `__SENKIRO_FOOTPRINT_DEBUG__` 时，才挂出 `__SENKIRO_FOOTPRINT_SEED__`（走 `confirmRides`）与地图实例，做法同 Atlas 的调试全局。
- [ ] M2 验收（未完成，见 §3、§6）
- [ ] 第二段（等 W3-S3 与 D4 续做词）

## 3. Verification Results (Real Runs Only)

| 命令 | 首跑 | 复跑 | 摘要 |
|---|---|---|---|
| `pnpm install --frozen-lockfile` | 0 | — | 207 包，16 s |
| `pnpm --filter @senkiro/web exec tsc --noEmit -p .` | 1 → 修正后 0 | — | 首跑 1 处类型错（`formatTemplate` 参数需字符串），改后通过 |
| `pnpm exec biome check apps/web/src/features/atlas/journey apps/web/src/features/journey/WebJourneyViews.tsx apps/web/tests/p35v2-footprint.test.tsx apps/web/tests/e2e/p35v2-footprint.spec.ts` | 有格式/告警 → `--write` 与手改后 0 告警 0 错 | — | |
| `vitest run tests/p35v2-footprint.test.tsx`（apps/web） | 0，8/8 | 未复跑 | 分层计算（合成图精确值、正式关西+关东合计、跨界/无归属）、歧义站府县、跳转框嵌套与覆盖（关西各府县 ≥95% 车站在框内、两区全部车站在地区框内）、面板交互 |
| `vite build`（apps/web） | 0 | — | |
| `playwright test p35v2-footprint --project=chromium`（`SENKIRO_E2E_PORT=27532`） | 1 | 未复跑 | 文件过滤没有生效，实际跑了 chromium 全部 85 项：**82 过 3 败**。本单 2 项（全屏/跳转/点亮/证据浮层；390×844 底部面板）均通过。失败见下 |

chromium 失败三项（首跑，未复跑、未细看日志）：

1. `exit-gate-3.spec.ts:41`（S4 的写区）：第 61 行点击“市区町村边界”按钮。派单要求去掉该界面，此失败是预期中的冲突，需该用例改掉第 61–62 行（或由 W5 统一）。
2. `bundle.spec.ts:295`“markers match the lazy engine chunks”（W5 的写区）：推测是足迹新增的 MapLibre 懒加载块不在用例的引擎块白名单里。
3. `bundle.spec.ts:460`“every CJK glyph … covered by subset woff2 faces”（W5 / R5 字体子集）：推测新文案（如“栃”“茨”“埼”“冢”等府县名）不在现有字体子集里，需要重生成子集。

浏览器面板目测（dev server，深色，800×600）：种 5 条乘车后全国 43 / 1411、关西 43 / 908、大阪府 29 / 393；关西跳转、点击点亮区段飞到区段并弹出证据浮层均正常。

**未做**：根目录 `pnpm check` / `pnpm test` / `pnpm build`；四配置 E2E；派单要求的 8 张实拍（全国 / 关西 / 关东 / 大阪府 × 1440×900 与 390×844 × 深浅）。

## 4. Contract / 写区外请求（需总控裁定）

1. **`exit-gate-3.spec.ts:61–62`**：点“市区町村边界”的两步与派单第 2 条冲突，请安排 S4 或 W5 删改。
2. **`playwright.config.ts`**：firefox、webkit、chromium-software 三个项目的 `testMatch` 只匹配 `exit-gate-[123].spec.ts`，新建的 `p35v2-*.spec.ts` 只能在 chromium 跑，派单要求的“四配置”做不到。请总控（或 W5）把 `p35v2-*.spec.ts` 加进去。
3. **`bundle.spec.ts` 两项**（见 §3）：需要 W5 更新引擎块白名单并重生成 CJK 子集；若包体超预算按 README 先请示。
4. **单测文件** `apps/web/tests/p35v2-footprint.test.tsx` 在 ownedPaths 之外（见 §1），请确认。

## 5. Open-Source & Honesty Self-Check

- [x] 没有提交密钥、token、`.env`、`data/raw/`
- [x] 没有编造车站、票价、时刻：府县归属只来自已有市区町村代码，查不到就显示“未收录”或计入“未归属”；跳转框标明是近似视野
- [x] E2E 种数据接缝要先显式设置调试全局才会挂出，正常页面没有

## 6. Resume Instructions

在 `E:\Workteree\SENKIRO\p35v2-footprint`（分支 `feat/p35v2-footprint`）接着做：

1. 先等总控对 §4 的裁定；不要改写区外文件。
2. 根目录分开记录首跑与复跑：`pnpm check`、`pnpm test`、`pnpm build`。
3. 只跑本单 E2E 时，在 `apps/web` 里用 `pnpm exec playwright test tests/e2e/p35v2-footprint.spec.ts --project=chromium`（上次只写文件名，过滤没有生效）。PowerShell 里跑，端口用 `SENKIRO_E2E_PORT=27532`。
4. 实拍：在 PowerShell 用 Playwright，`addInitScript` 设 `__SENKIRO_FOOTPRINT_DEBUG__=true`，打开 `/?module=journey&view=footprint&lang=zh-CN&theme=dark|light`，用 `__SENKIRO_FOOTPRINT_SEED__([{lineId,from,count,travelDate}…])` 种几条（御堂筋 0/12、JR 京都 0/8、阪急神户 0/6、环状 0/10、JR 奈良 0/7），点 `[data-footprint-jump=japan|kansai|kanto]` 和 `[data-footprint-scope=pref-27]`，等地图 `isMoving()` 为 false 后截图；1440×900 与 390×844、深浅各一套，存到 `E:\Workteree\SENKIRO-evidence\2026-12-12\p35v2-footprint\`，每张打开看过再写进报告。
5. 全量 E2E 四配置一次（需要 §4-2 落地），然后把本报告改为 `READY_FOR_MERGE`（第一段检查点），等第二段续做词（W3-S3 与 D4）。
