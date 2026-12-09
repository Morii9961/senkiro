# Dispatch Report — P3.5-R1 · 字体加载与包体（mvpr-fonts）

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/mvpr-fonts`
- **Base Commit**: `ceea48cf2e8e8d9795907629fd977257506a1c38`
- **Code Commit**: `5c5f247a8820e430a9395e46c6003ad4b8b96ea8`
- **Head Commit**: 见本报告提交后的完整 `HEAD`（与最终回执一致）
- **Integration Target**: `integration/phase-3.5`
- **Model Used**: `Gemini 4 Neon`

---

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- 实际修改/新建文件清单（含本报告，共 11 个文件；`git diff --name-only ceea48cf2e8e8d9795907629fd977257506a1c38...HEAD`）：
  - `apps/web/src/fonts-cjk.ts`（仅更新顶部注释，未增删字重导入）
  - `apps/web/tests/e2e/console-errors.ts`（新建：统一 E2E 控制台与 `pageerror` 收集器）
  - `apps/web/tests/e2e/exit-gate-0.spec.ts`（仅收拢控制台错误收集）
  - `apps/web/tests/e2e/exit-gate-1.spec.ts`（仅收拢控制台错误收集）
  - `apps/web/tests/e2e/exit-gate-2.spec.ts`（仅收拢控制台错误收集）
  - `apps/web/tests/e2e/exit-gate-3-cases.ts`（仅收拢控制台错误收集）
  - `apps/web/tests/e2e/atlas.spec.ts`（仅收拢控制台错误收集）
  - `apps/web/tests/e2e/atlas-camera.spec.ts`（仅收拢控制台错误收集）
  - `apps/web/tests/e2e/route.spec.ts`（仅收拢控制台错误收集）
  - `apps/web/tests/e2e/bundle.spec.ts`（补充 CJK 字体样式表不进入入口与不内联 woff2 的回归测试）
  - `docs/dispatch/reports/mvpr-fonts.md`（本报告）
- 未改任何组件、样式模块、token、`apps/web/package.json`、`pnpm-lock.yaml`、`playwright.config.ts` 或 `*.capture.ts`。

---

## 2. Milestones Completed & Findings

- [x] **M1（基线核对与 A1/A3 实证诊断）**：完成工作树基线校验、`pnpm install --frozen-lockfile`、改前产物测量、Firefox 快速换页字体中止复现与 Chromium 运行时 `document.fonts` 盘点。
- [x] **M2（A1 修复与 E2E 收集器收拢）**：新建 `apps/web/tests/e2e/console-errors.ts`，收拢 7 个 E2E spec/helper 的控制台错误收集，并完成 11 项正反例单点校验。
- [x] **M3（A3 字重盘点、A2 包体防回归与全量验证）**：确认 9 个 CJK 字重全部被现有 CSS 匹配且 0 删减；更新 `fonts-cjk.ts` 注释与 `bundle.spec.ts`；通过全仓 `check` / `test` / `build` 与三轮全量四配置 E2E。

### 2.1 A1 · Firefox 字体分片下载中止排查与修法理由

#### 根因实证（端口 `27469` 独立复现 `exit-gate-1` 换页路径，8 轮连续跳转）
- **网络响应核查**：全部 `149` 个已完成的 `.woff2` 响应状态码均为 `200`（120 个）或 `304`（29 个缓存命中），**`0` 个 404 / 4xx / 5xx**。
- **中止请求核查**：`73` 个进行中的 `.woff2` 分片请求触发 Playwright `requestfailed`，`errorText` 全部为 `NS_BINDING_ABORTED`。
- **控制台错误逐字实录**：共记录 `98` 条控制台错误，其中：
  - `5` 条为 Playwright Firefox Juggler 自动化层已知日志：`[JavaScript Error: "NS_BINDING_ABORTED: " {file: "chrome://juggler/content/content/WorkerMain.js" line: 6}]`。
  - `93` 条全部为相同格式的中止字体加载日志，逐字原文示例：
    `[JavaScript Error: "downloadable font: download failed (font-family: "Noto Sans SC" style:normal weight:400 width:100 src index:0): status=2152398850 source: http://127.0.0.1:27469/assets/noto-sans-sc-114-400-normal-CZUMxNv_.woff2"]`
    其中十进制状态码 `2152398850` 即 Gecko `0x804B0002`（`NS_BINDING_ABORTED`）。
  - **`0` 条** OTS / sanitizer 拒绝、解码失败、跨域拦截或其他状态码错误。

#### 修法选择与理由
1. **为何未采用产品侧推迟或按语言拆分加载**：`CommandDock.tsx` 在所有页面（包括 `?lang=en`）都会渲染日文品牌名 `<span className={styles.kana} lang="ja">センキロ</span>` 以及日/中双语站名与数据，且用户随时在地图与模块间切换语言和条目。只要浏览器在加载某个字形的 `unicode-range` 分片途中发生路由/页面跳转（尤其是 E2E 快速连续 `page.goto()`），Firefox Gecko 都会把取消的 HTTP 请求报为 `status=2152398850`。即使推迟触发或分语言拆包，也无法消除测试快速换页时的 `NS_BINDING_ABORTED` 竞态，反而会增加首屏字体闪烁或语言切换延迟。
2. **测试侧精确收拢实现（`apps/web/tests/e2e/console-errors.ts`）**：
   - 保留原有 `chrome://juggler/` 过滤。
   - **仅当 `browserName === 'firefox'` 时**，用精确正则匹配本地预览服务的 `downloadable font: download failed (...): status=2152398850 source: http(s)://(127.0.0.1|localhost):<port>/assets/*.woff2` 日志。
   - 其余所有情况——包括非 Firefox 浏览器、非 `2152398850` 状态码（如 `404`）、`rejected by sanitizer` 等字体解码错误、外域资源错误、其他任何 `console.error` 与所有 `pageerror`——**全部照常判失败**（已通过 11 项正反例自测，且第 2 轮全量 E2E 中 WebKit 的 `pmtiles` 跨域 `pageerror` 仍被忠实捕获）。

### 2.2 A3 · CJK 字重盘点与 woff2 前后对比

`packages/ui-kit/src/styles/base.css` 全局设置了 `font-synthesis: none`，浏览器严格按 W3C CSS Fonts Level 4 §5.2 字重回退算法匹配字重，不能合成粗体：
- 字重 `< 400`：先向下查找更细字重；
- 字重 `400–500`：在 `[weight, 500]` 向上查找，再到 `<400` 向下查找；
- 字重 `> 500`：优先向上查找更粗字重，找不到才向下查找。

对 `packages/ui-kit/src`、`apps/web/src`、`packages/station-3d/src`、`packages/rolling-stock/src` 的全量 CSS/组件字重审计，并与 Chromium 8 页面/语言运行时 `document.fonts` 实测（`status === 'loaded'`）交叉印证，结果如下：

| 字体家族 | 字重 | 匹配该字重的 CSS 规则与选择器代表 | CSS Fonts L4 匹配说明 | 运行时实测最高加载分片数 | 产物 woff2 文件数 | 产物占用（字节 / MiB） | 结论 |
|---|---|---|---|---:|---:|---:|---|
| `Noto Sans SC` | `300` | `base.css` `body` (`350`)、`modules.module.css` `.input` (`350`) & `.aboutSummary::before` (`300`)、`CommandDock` `.wordmark`/`.kana` (`300`)、`journey` `.metricValue` (`300`) | `<400` 向下落到 `300` | 19 slices | 101 | 2,361,308 / 2.25 MiB | **保留** |
| `Noto Sans SC` | `400` | `CommandDock` `.navLink` (`400`)、`SegmentedControl` `.item` (`400`)、`modules` `.tab` (`400`)、`MapCanvas` `[data-map-state="ready"] .status strong` (`400`) | 精确命中 `400` | 36 slices | 101 | 2,410,448 / 2.30 MiB | **保留** |
| `Noto Sans SC` | `500` | 10 处显式 `500` + 50+ 处 `600`/`620`–`690`/`700`/`800`（`strong`/`b`/`th`、按钮、徽章、标题、激活态） | 精确命中 `500`，且 `600`–`800` 无更高字重时向下落到 `500` | 39 slices | 101 | 2,441,832 / 2.33 MiB | **保留** |
| `Noto Sans JP` | `300` | `:lang(ja)` 下 `--sk-font-sans` 优先 `Noto Sans JP`，匹配 `body` (`350`)、`.input` (`350`)、`.metricValue` (`300`) 及全站 `CommandDock` `<span lang="ja">センキロ</span>` (`300`) | `300`/`350` 向下落到 `300` | 25 slices | 124 | 2,881,040 / 2.75 MiB | **保留** |
| `Noto Sans JP` | `500` | `:lang(ja)` 下 `400`（`navLink`/`tab`/`SegmentedControl`）、`500` 及 `600`–`800` 全部命中 | `400` 向上落到 `500`；`500`–`800` 命中或向下落到 `500` | 61 slices | 124 | 2,967,768 / 2.83 MiB | **保留** |
| `Noto Serif SC` | `600` | `--sk-font-serif` 下 `HubQuickEntry` `.name` (`600`)、`route` `.heading` (`600`)、`journey` `.routeTitle` (`600`)，以及继承 `350` 的 `CommandDock` `.searchValue`、`route` `.familyHeadline`/`.legStations` | `350` 向上找 `600`；`600` 精确命中 | 5 slices | 101 | 3,219,128 / 3.07 MiB | **保留** |
| `Noto Serif SC` | `900` | `--sk-font-serif` 下 `DrawerPanel` `.title` (`700`)、`StationExplorer` `.header h1` (`700`)、`route` `.fact:first-child` (`700`) / `.category` (`800`) 及 `<h2>`/`<h3>`（UA `700`：`journey` `.workspaceTitle`/`.sectionHeading`、`route` `.detailHeading`） | `>500` 优先向上匹配 `900`（`DESIGN.md` §3 亦注明 `600 / 900（渲染 700）`） | 6 slices | 101 | 3,163,144 / 3.02 MiB | **保留** |
| `Shippori Mincho` | `600` | `:lang(ja)` 下 `--sk-font-serif` 对应的 `350` / `600` 选择器（同上） | `350` 向上落到 `600`；`600` 精确命中 | 7 slices | 122 | 3,777,308 / 3.60 MiB | **保留** |
| `Shippori Mincho` | `800` | `:lang(ja)` 下 `--sk-font-serif` 对应的 `700` / `800` 选择器（同上） | `>500` 优先向上匹配 `800` | 6 slices | 122 | 3,837,764 / 3.66 MiB | **保留** |

另注：入口字体 `@fontsource-variable/hanken-grotesk`（4 个 woff2，65,280 B / 0.06 MiB）和 `@fontsource-variable/archivo`（3 个 woff2，210,808 B / 0.20 MiB）共 7 个 woff2、276,088 B。

#### woff2 文件数与总大小前后对比

| 阶段 | `dist/assets/*.woff2` 总文件数 | 总字节数 | MiB（1024 进制） | MB（1000 进制） | 说明 |
|---|---:|---:|---:|---:|---|
| 改前基线（`ceea48c` build） | 1004 | 27,335,828 | 26.069 MiB | 27.336 MB | CJK 9 个字重（997）+ 拉丁可变字体（7） |
| 改后实测（`pnpm build`） | 1004 | 27,335,828 | 26.069 MiB | 27.336 MB | 9 个 CJK 字重均在 CSS 实际匹配，按派单要求一个未删，0 视觉变化 |

> **给总控的后续离线包备注（非本单改项）**：1004 个 `.woff2` 中 CJK 占 997 个 / 27,059,740 B（~25.81 MiB），因为每个 `@fontsource/*/<weight>.css` 都带有 ~100–124 个 `unicode-range` 分片且 Vite 额外保留对应资产；若未来打包 Expo WebView 或离线安装包需要压缩磁盘体积，可由设计/工程评估将高频/低频站名替换为单一粗细或系统字体栈，或针对 `Noto Serif SC` / `Shippori Mincho` 仅保留站名常用子集，但这需要改动样式/设计定稿，不属于本工程单范围。

### 2.3 A2 · 入口包体与字体样式表隔离复核

已在 `apps/web/tests/e2e/bundle.spec.ts` 新增测试用例 `keeps CJK font stylesheets out of the entry bundle and avoids inlining woff2`，锁定：
1. `index.html` 静态 `<link rel="stylesheet">` 仅含入口样式表（`index-*.css`），其 `@font-face` 规则仅包含 `Hanken Grotesk Variable` 与 `Archivo Variable`（共 7 条），不包含任何 CJK `@font-face` 或 `data:font/woff2`。
2. `index.html` 静态入口 JS 与 `modulepreload` 分片（`index-*.js`）不包含 `@font-face`、不引用 `noto-sans-sc` / `noto-sans-jp` / `noto-serif-sc` / `shippori-mincho`、也不含 `data:font/woff2`。
3. CJK `@font-face` 全部位于动态懒加载的 `fonts-cjk-*.css`（997 条 `@font-face`），按需拉取对应 `.woff2` 分片。

#### `[bundle]` 读数前后对比

| 指标 | 改前（基线 `bundle.spec.ts`） | 改后（终版 `bundle.spec.ts`） | 上限 / 说明 |
|---|---:|---:|---|
| `[bundle] entry + static chunks` | `191.0 kB gzip`（195,569 B；Vite kB1000=197.42 kB） | `191.0 kB gzip`（195,569 B） | 上限 `200 kB`（204,800 B），余量 `9.0 KiB` |
| `[bundle] entry CSS`（`index-*.css`） | `9.0 kB gzip`（raw 48,414 B / gzip 9,184 B） | `9.0 kB gzip` | 仅含设计 token、基础样式与 7 条拉丁可变字体 `@font-face` |
| `[bundle] fonts-cjk CSS`（懒加载） | `298.8 kB gzip`（raw 914,320 B / gzip 305,940 B） | `298.8 kB gzip` | 不进入首屏阻塞 CSS，仅由 `main.tsx` 异步 `import('./fonts-cjk.ts')` 触发 |
| `[bundle] woff2 assets` | 1004 files, `26.07 MiB` | 1004 files, `26.07 MiB` | 未内联进 JS/CSS |
| `[bundle] atlas-kansai` | `1588 kB, 201.8 kB gzip` | `1588 kB, 201.8 kB gzip` | 懒加载区域包 |
| `[bundle] atlas-kanto` | `1012 kB, 122.9 kB gzip` | `1012 kB, 122.9 kB gzip` | 懒加载区域包 |
| `[bundle] AtlasMapView` | `1042 kB, 277.9 kB gzip` | `1042 kB, 277.9 kB gzip` | 懒加载地图视图 |

---

## 3. Verification Results (Real Runs Only)

### 3.1 基础安装、自检、全仓检查、单测与构建

| 命令 / 检查项 | 范围与条件 | 结果摘要 | 退出码 |
|---|---|---|---:|
| `pnpm install --frozen-lockfile` | 开工后工作树全仓安装 | 15 workspace projects，复用 207 包，工作树保持干净 | `0` |
| `node scratch/test-console-errors.ts` | `isIgnoredConsoleError` 11 项正反例断言 | Firefox `2152398850` 本地 woff2 与 `chrome://juggler/` 放过；Chromium/WebKit/undefined、`404`/非2152398850/sanitizer/外域/`TypeError` 全部不放过（11/11 通过） | `0` |
| `pnpm check` | 最后一次代码改动后（`biome check --error-on-warnings . && turbo run typecheck`） | Biome 634 文件通过，typecheck 14/14 通过 | `0` |
| `pnpm test`（首次冷启动） | 最后一次代码改动后首次跑 | 出现 3 例 `@senkiro/web` 并发冷启动 `RoutePage` `waitFor` 1000ms 超时抖动（`route-planner.test.tsx`、`route-results.test.tsx`、`navigation.test.tsx`，240/243） | `1` |
| `pnpm test`（最终复跑） | 无任何修改原命令直接全仓重跑 | 27/27 任务、1144 项单测全部通过（含 `@senkiro/web` 22 文件 243/243） | `0` |
| `pnpm build` | 最后一次代码改动后 | 14/14 构建通过；`@senkiro/web` 698 modules，`index-FGxLqKfe.js` 614.30 kB / gzip 197.42 kB（kB1000），1004 woff2 / 27,335,828 B | `0` |

### 3.2 全量 E2E 四配置连跑三轮（分开记录，未放宽超时或断言）

四配置：`chromium`（80 项）、`chromium-software`（12 项）、`firefox`（29 项）、`webkit`（29 项），每轮共 150 项（含新增 `bundle.spec.ts` 用例）。均通过 `SENKIRO_E2E_PORT` 指定独立端口，未占用 27410。

| 轮次 | 端口 (`SENKIRO_E2E_PORT`) | 命令 | `chromium` | `chromium-software` | `firefox`（字体错误数） | `webkit` | 总计 / 耗时 | 退出码 | `[bundle]` 读数 |
|---|---|---|---:|---:|---:|---:|---|---|---:|---|
| 改后 `bundle.spec.ts` 预跑（参考） | `27461` | `pnpm --filter @senkiro/web exec playwright test tests/e2e/bundle.spec.ts --project=chromium` | 7/7 | — | — | — | 7 passed (2.3s) | `0` | 同下 |
| **第 1 轮** | `27461` | `pnpm test:e2e` | 80/80 | 12/12 | **29/29（0 错误）** | 29/29 | **150/150 (9.7m)** | `0` | `entry+static: 191.0 kB`, `entry CSS: 9.0 kB`, `fonts-cjk CSS: 298.8 kB`, `woff2: 1004 / 26.07 MiB` |
| **第 2 轮** | `27462` | `pnpm test:e2e` | 80/80 | 12/12 | **29/29（0 错误）** | 28/29 | **149/150 (10.9m)** | `1` | 同上；失败 1 项为 WebKit `exit-gate-1.spec.ts:463`（Umeda hub）已知 `pmtiles` 跨域 `pageerror` 抖动：`pageerror: /127.0.0.1:27462/tiles/kansai-rail.pmtiles due to access control checks.` |
| 第 2 轮失败项复跑 | `27462` | `pnpm --filter @senkiro/web exec playwright test tests/e2e/exit-gate-1.spec.ts:463 --project=webkit` | — | — | — | 3/3 | 3 passed (44.3s) | `0` | 单独复跑全过（Umeda/Kyoto/Shinjuku） |
| **第 3 轮** | `27463` | `pnpm test:e2e` | 80/80 | 12/12 | **29/29（0 错误）** | 29/29 | **150/150 (10.0m)** | `0` | `entry+static: 191.0 kB`, `entry CSS: 9.0 kB`, `fonts-cjk CSS: 298.8 kB`, `woff2: 1004 / 26.07 MiB` |

- 三轮全量中 Firefox 合计 `87/87` 通过，**`0` 次字体下载错误**。
- 第 2 轮 WebKit 的 `pageerror` 未被 `collectPageErrors` 误放过，证明错误收集器只在 Firefox 精确放过 `status=2152398850` 的 `.woff2` 中止报错。

### 3.3 已测与未测边界
- **已测**：桌面与移动端视口下的 `chromium`（硬件/默认 WebGL）、`chromium-software`（SwiftShader）、`firefox`（`@cross`）、`webkit`（`@cross`）；静态 CSS 与运行时 `document.fonts` 9 字重加载核实；生产包体拆分与 gzip 读数。
- **未测**：实体手机浏览器（iOS Safari / Android Chrome）、Expo WebView 原生端打包体与字体加载、以及 UI 视觉微调（本单严禁改样式/组件）。

---

## 4. Contract Requests

- None

---

## 5. Open-Source & Honesty Self-Check

- [x] No API keys, tokens, `.env` or `data/raw/` committed
- [x] No fabricated station/fare/schedule facts; unknowns use `null`
- [x] Synthetic data / non-valid tickets explicitly guarded
- [x] All reported file paths, counts, sizes, and test results directly observed in this session
