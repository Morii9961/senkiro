# Dispatch Report — P3.5-R5 · 中文字体瘦身（mvpr-font-subset）

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/mvpr-font-subset`
- **Base Commit**: `f498f418ef597b653f7bdace61e45204663f32db`
- **Code Commit**: `9108bf9ed4a24bcac4cc67891b91a1e173407dc3`
- **Head Commit**: 见本报告提交后的完整 `HEAD`（与最终回执一致）
- **Integration Target**: `integration/phase-3.5`
- **Model Used**: `Gemini 4 Neon`

---

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- `git diff --name-only f498f418ef597b653f7bdace61e45204663f32db...HEAD`（含本报告共 19 个文件）：
  - `apps/web/package.json`（将 4 个 `@fontsource/*` 移至 `devDependencies`，新增 `fonts:subset` / `fonts:check` 脚本）
  - `pnpm-lock.yaml`（仅将上述 4 个包从 `dependencies` 移至 `devDependencies`，24 行对称移动，无新增外部依赖）
  - `apps/web/scripts/fonts/build-cjk-subsets.py`（新建：确定性子集化、合并与覆盖校验脚本）
  - `apps/web/scripts/fonts/run-subset.mjs`（新建：跨平台 Python 探测启动器并自动以 Biome 格式化生成的 CSS/JSON）
  - `apps/web/src/assets/fonts/OFL-1.1.txt`（新建：4 套字体版权声明、源包版本、RFN 核查与 SIL OFL-1.1 全文）
  - `apps/web/src/assets/fonts/fonts-cjk.css`（新建：9 条 `@font-face`，仅引用 `.woff2`）
  - `apps/web/src/assets/fonts/manifest.json`（新建：源版本、字符盘点、9 个子集 `.woff2` 字节数与 SHA-256 清单）
  - `apps/web/src/assets/fonts/noto-sans-sc-{300,400,500}-subset.woff2`（3 个）
  - `apps/web/src/assets/fonts/noto-sans-jp-{300,500}-subset.woff2`（2 个）
  - `apps/web/src/assets/fonts/noto-serif-sc-{600,900}-subset.woff2`（2 个）
  - `apps/web/src/assets/fonts/shippori-mincho-{600,800}-subset.woff2`（2 个）
  - `apps/web/src/fonts-cjk.ts`（改导入为 `./assets/fonts/fonts-cjk.css`，补充子集范围与系统字体回落注释）
  - `apps/web/tests/e2e/bundle.spec.ts`（新增 `.woff2` 文件数与总大小上限、`.woff` 归零、`OFL-1.1.txt` 与全仓 CJK 字覆盖断言）
  - `docs/dispatch/reports/mvpr-font-subset.md`（本报告）
- 未改动 `packages/ui-kit` token、字体族名、字重、`font-display`、`apps/web/src/main.tsx`、`apps/web/vite.config.ts` 或任何其他业务与测试文件。

---

## 2. 方案落地与核心指标前后对比

### 2.1 字符盘点与覆盖策略

- **扫描范围（共 352 个运行时源文件）**：`apps/web/src/**`（含 `i18n/messages.ts`、`i18n/journey-web.ts` 及所有模块文案、枢纽/区域数据）、`apps/web/index.html` 与 `packages/*/src/**`（排除 `data-pipeline`、`tests`、`scripts`、`dist`、`node_modules`），剥离源码注释并解码 `\uXXXX` / `\u{XXXXX}`，另补入 `Intl.NumberFormat` 货币符号及常见中日标点安全集（`￥¥・·—–…※〜～「」『』【】（）〔〕《》〈〉、。，．：；？！`）。
- **盘点结果**：
  - 非 ASCII 字符合计 **1,891** 个，其中 **CJK（汉字 + 假名）1,797 个**（与实扫源码并集 1,887 + 4 个安全集标点对应，且与改前 `dist/assets/*.js` 字符串交叉核对 0 遗漏）；
  - **跨字体覆盖**：1,797 个汉字与假名中，SC 系列覆盖 1,790 个（缺 7 个日文汉字），JP 系列覆盖 1,551 个，**`SC ∪ JP` 覆盖 1,797 / 1,797（100.0%）**；
  - **衬线栈 Basic Latin**：因 `--sk-font-serif` 中 `Noto Serif SC` / `Shippori Mincho` 排在 `Hanken Grotesk Variable` 之前，4 个衬线字重额外保留 `U+0020–U+007E`，共 1,967 / 1,715 码位，保证 `SENKIRO Atlas` / `SENKIRO Route` 等大标题与改前字形一致。
- **子集外字符系统字体回落**：
  - 子集外的生僻字或用户自行输入的文字，按每条 `@font-face` 的精确 `unicode-range` 不匹配后自动交由浏览器回落至 `--sk-font-sans` / `--sk-font-serif` 中的系统字体栈（`"PingFang SC"`, `"Microsoft YaHei"`, `"Hiragino Sans"`, `"Yu Gothic UI"`, `"Hiragino Mincho ProN"`, `"Songti SC"`, `system-ui`, `sans-serif` / `serif`），不会产生 `.notdef` 缺字方块。此说明已同步写入 `apps/web/src/fonts-cjk.ts` 注释。

### 2.2 字体体积、文件数与 CSS 对比

| 字体与字重 | 改前 `.woff2`（文件 / 字节） | 改后 `.woff2`（文件 / 字节 / KiB） | 占改前比例 | 命中源分片 | 包含码位 / 字形 | `hmtx` 差异 |
|---|---:|---:|---:|---:|---:|---:|
| `Noto Sans SC` 300 | 101 / 2,361,308 | 1 / 273,824 (267.4 KiB) | 11.6% | 93 / 101 | 1,872 / 2,196 | 0 |
| `Noto Sans SC` 400 | 101 / 2,410,448 | 1 / 279,896 (273.3 KiB) | 11.6% | 93 / 101 | 1,872 / 2,196 | 0 |
| `Noto Sans SC` 500 | 101 / 2,441,832 | 1 / 283,184 (276.5 KiB) | 11.6% | 93 / 101 | 1,872 / 2,196 | 0 |
| `Noto Sans JP` 300 | 124 / 2,881,040 | 1 / 229,472 (224.1 KiB) | 8.0% | 106 / 124 | 1,645 / 1,980 | 0 |
| `Noto Sans JP` 500 | 124 / 2,967,768 | 1 / 236,196 (230.7 KiB) | 8.0% | 106 / 124 | 1,645 / 1,980 | 0 |
| `Noto Serif SC` 600 | 101 / 3,219,128 | 1 / 377,724 (368.9 KiB) | 11.7% | 93 / 101 | 1,967 / 2,425 | 0 |
| `Noto Serif SC` 900 | 101 / 3,163,144 | 1 / 364,668 (356.1 KiB) | 11.5% | 93 / 101 | 1,967 / 2,425 | 0 |
| `Shippori Mincho` 600 | 122 / 3,777,308 | 1 / 314,600 (307.2 KiB) | 8.3% | 106 / 122 | 1,715 / 2,386 | 0 |
| `Shippori Mincho` 800 | 122 / 3,837,764 | 1 / 320,900 (313.4 KiB) | 8.4% | 106 / 122 | 1,715 / 2,386 | 0 |
| **CJK 9 字重小计** | **997 / 27,059,740 B (25.81 MiB)** | **9 / 2,680,464 B (2.56 MiB)** | **9.9%（-90.1%）** | — | — | **0** |
| **全部 `.woff2`（含 7 个拉丁可变字体）** | **1,004 / 27,335,828 B (26.07 MiB)** | **16 / 2,956,552 B (2.82 MiB)** | **10.8%（-89.2%）** | — | — | — |

| 关联资产指标 | 改前 | 改后 | 变化 |
|---|---:|---:|---|
| `dist/assets/*.woff`（`@fontsource` 旧格式回退） | 997 文件 / 33,664,084 B (32.105 MiB) | **0 文件 / 0 B** | **-100%**（构建目标为 `es2023`，只保留 `.woff2`） |
| `dist/assets` 全部字体文件合计（`.woff2` + `.woff`） | 2,001 文件 / 60,999,912 B (58.17 MiB) | **16 文件 / 2,956,552 B (2.82 MiB)** | **-95.2%** |
| `fonts-cjk-*.css`（异步分包，9 条 `@font-face`） | 914.32 kB raw / `298.8 kB` gzip | **95.55 kB raw / `5.9 kB` gzip**（注：Vite 按 KiB/kB1000 报 `10.02 kB`） | **-98.0% gzip** |
| `[bundle] entry + static chunks` | `191.1 kB` gzip | `191.1 kB` gzip | 不变（上限 200 kB） |
| `[bundle] entry CSS` | `9.3 kB` gzip | `9.3 kB` gzip | 不变 |

### 2.3 首屏字体网络下载量对照（批复条件 4 · `< 2.0×` 门槛）

测量方法：在生产构建 `apps/web/dist` 上起 `vite preview`（端口 `27481`），Playwright Chromium 1440×900 每次新建无缓存 context，等待页面就绪、`document.fonts.ready`、`networkidle` 与 `1500ms`，实测所有 `.woff2` / `.woff` 响应体字节数（改前改后全部页面均 `errors: []`）：

| 页面（URL） | 改前请求数 / 总字节数（CJK 分项） | 改后请求数 / 总字节数（CJK 分项） | 改后 / 改前字节倍率 | 另：`fonts-cjk-*.css` raw |
|---|---:|---:|---:|---:|
| Atlas 首页 `zh-CN` (`/?lang=zh-CN`) | 120 reqs / 2,931,388 B (2,862.7 KiB)（CJK 119 / 2,896,684 B） | **7 reqs / 1,850,196 B (1,806.8 KiB)**（CJK 6 / 1,815,492 B） | **0.631×** | 914,320 B → 95,557 B |
| Atlas 首页 `ja` (`/?lang=ja`) | 81 reqs / 1,204,220 B (1,176.0 KiB)（CJK 80 / 1,169,516 B） | **6 reqs / 1,415,768 B (1,382.6 KiB)**（CJK 5 / 1,381,064 B） | **1.176×** | 914,320 B → 95,557 B |
| Route 页 `zh-CN` (`/?module=route&...&lang=zh-CN`) | 43 reqs / 1,424,692 B (1,391.3 KiB)（CJK 41 / 1,299,884 B） | **7 reqs / 1,704,104 B (1,664.2 KiB)**（CJK 5 / 1,579,296 B） | **1.196×** | 914,320 B → 95,557 B |
| Route 页 `ja` (`/?module=route&...&lang=ja`) | 58 reqs / 874,768 B (854.3 KiB)（CJK 56 / 749,960 B） | **6 reqs / 1,225,976 B (1,197.2 KiB)**（CJK 4 / 1,101,168 B） | **1.401×** | 914,320 B → 95,557 B |

- 结论：4 个页面全部远低于 `2.0×` 门槛（最高 `1.401×`，且若计入 `fonts-cjk-*.css` 从 `914.3 KiB` 降至 `95.6 KiB` 省下的 ~819 KiB CSS，全部 4 页总传输字节实际上均低于或接近改前，HTTP 请求数从 `43–120` 骤降至 `6–7`）。

### 2.4 工具、OFL-1.1 合规、入库理由与复现命令

- **工具与许可证**：`fontTools 4.64.0`（MIT）+ `brotli 1.2.0`（MIT），脚本位于 `apps/web/scripts/fonts/build-cjk-subsets.py` 与 `run-subset.mjs`，未新增任何 npm 运行时依赖。
- **源包与版本**：`@fontsource/noto-sans-sc@5.3.1`、`@fontsource/noto-sans-jp@5.3.1`、`@fontsource/noto-serif-sc@5.3.1`、`@fontsource/shippori-mincho@5.3.0`（均从 `dependencies` 移至 `apps/web/package.json` 的 `devDependencies`）。
- **SIL OFL-1.1 核查**：`Noto Sans SC` / `Noto Sans JP` 仅声明保留字体名 `'Source'`，`Noto Serif SC` 与 `Shippori Mincho` 无 RFN；保留原 CSS `font-family` 名及内嵌 `name` 表（`name_IDs=['*']`），并在 `apps/web/src/assets/fonts/OFL-1.1.txt` 完整留存包级与内嵌 Adobe / Shippori Mincho 版权声明及 SIL OFL-1.1 全文。
- **产物入库理由**：符合 `HANDOFF_PROTOCOL §2 第 4 条`（Zero-Codegen），平时 `pnpm check / build / test` 不要求每台机器预装 Python `fontTools`/`brotli` 且不增加每次构建 50–70s 耗时；产物通过确定性时间戳固定输出与 `manifest.json` SHA-256 锁定。
- **复现与校验命令**：
  - 重新生成：`pnpm --filter @senkiro/web run fonts:subset`
  - 仅校验覆盖与哈希：`pnpm --filter @senkiro/web run fonts:check`

### 2.5 `bundle.spec.ts` 防回退断言

- 保留 R1 全部 CJK 样式表不进入口 CSS/JS 与不内联 `.woff2` 的断言；
- 锁定 `dist/assets/*.woff2` 文件数 `<= 24`（实测 16）、总大小 `<= 4.0 MiB`（实测 2.82 MiB）、`dist/assets/*.woff` 文件数 `=== 0`、`fonts-cjk-*.css` `@font-face` 为 9 条、`OFL-1.1.txt` 存在；
- 新增纯 Node 全仓 CJK 字覆盖检查：实时扫描 UI 文案与全部运行时数据里的每个汉字和假名，核对 `dist/assets/*.woff2` 与 `manifest.json` SHA-256 一致且 5 组字重栈 100% 覆盖（衬线 4 字重另检 `U+0020–U+007E`），缺字或漂移时直接报错并提示 `pnpm --filter @senkiro/web run fonts:subset`。

---

## 3. Verification Results (Real Runs Only)

### 3.1 静态检查、脚本校验、单测与生产构建

| 命令 | 条件与说明 | 结果摘要 | 退出码 |
|---|---|---|---:|
| `pnpm install --frozen-lockfile` | 切入工作树开工基线安装 | 15 workspace projects，复用 207 包，树干净 | `0` |
| `pnpm install --offline` | 调整 `@fontsource/*` 至 `devDependencies` 后刷新锁文件 | `pnpm-lock.yaml` 仅 12+/12- 行对称变动 | `0` |
| `pnpm --filter @senkiro/web run fonts:subset` | 生成 9 个子集 `.woff2`、`fonts-cjk.css`、`manifest.json`、`OFL-1.1.txt` | 9 个 `.woff2` 共 2,680,464 B (2.56 MiB)，1,797 CJK + 94 非 ASCII | `0` |
| `pnpm --filter @senkiro/web run fonts:check` | Python 校验子集 `cmap` 与 `manifest.json` SHA-256 | 9 个子集、1,797 CJK 码位 100% 覆盖 | `0` |
| `pnpm check` | 代码改动完成后（Biome + Turbo typecheck） | Biome 638 文件 0 错误 0 告警，typecheck 14/14 | `0` |
| `pnpm build` | 代码改动完成后（14/14 包生产构建） | `@senkiro/web` 690 modules，16 个 `.woff2` (2.82 MiB)，0 `.woff` | `0` |
| `pnpm --filter @senkiro/web exec playwright test tests/e2e/bundle.spec.ts --project=chromium` | 单独运行包体与覆盖防回退 E2E（`SENKIRO_E2E_PORT=27481`） | **8/8 通过 (3.0s)**；`entry CSS: 9.3 kB`, `fonts-cjk CSS: 5.9 kB`, `woff2: 16 files, 2.82 MiB (woff: 0)` | `0` |
| `pnpm --filter @senkiro/web exec vitest run tests/route-planner.test.tsx tests/route-results.test.tsx tests/mvpr-exit/navigation.test.tsx` | 单跑受 A7 影响的三份 `RoutePage` 单测文件 | **3/3 文件、36/36 用例全部通过** | `0` |
| `pnpm --filter @senkiro/web exec vitest run --maxWorkers=2` | 限并发跑 `@senkiro/web` 全量单测 | **22/22 文件、245/245 用例全部通过** | `0` |
| `pnpm test`（全仓默认并发，5 次均见同一既有抖动 A7） | 根目录全仓单测（27/27 包任务，未修改任何属于 R4 的测试文件） | 26/27 任务通过；`@senkiro/web` 242/245 通过，仅 3 项命中既有并发懒加载超时 A7（`route-planner.test.tsx`、`route-results.test.tsx`、`navigation.test.tsx` 的 `waitFor` 1000ms 超时，归 P3.5-R4 修复，与字体子集无关） | `1` |

### 3.2 全量四配置 E2E（端口 `SENKIRO_E2E_PORT=27485`，首跑与复跑分开记录，未放宽超时或断言）

| 轮次 | 命令与端口 | `chromium` | `chromium-software` | `firefox` | `webkit` | 总计 / 耗时 | 退出码 |
|---|---|---:|---:|---:|---:|---|---:|
| **首跑** | `$env:SENKIRO_E2E_PORT='27485'; pnpm test:e2e` | **83/83** | **12/12** | **29/29（0 字体错误）** | **28/29** | **152/153 (12.2m)**；唯一失败为已知既有问题 A6：`[webkit] exit-gate-1.spec.ts:463`（Umeda hub）偶发 `pageerror: /127.0.0.1:27485/tiles/kansai-rail.pmtiles due to access control checks`（归 R4 处理） | `1` |
| **失败项复跑** | `$env:SENKIRO_E2E_PORT='27485'; pnpm --filter @senkiro/web exec playwright test tests/e2e/exit-gate-1.spec.ts:463 --project=webkit` | — | — | — | **3/3** | **3/3 通过 (1.0m)**（Umeda / Kyoto / Shinjuku 全部 0 错误） | `0` |

### 3.3 两套机位与三语生产实拍（截图均未入库）

| 机位套件 | 端口 | 改前（基准） | 改后（`9108bf9`） | 退出码 |
|---|---|---|---|---:|
| W2 机位 `node apps/web/tests/mvpr-exit/capture.mjs` | 改前 `27482` / 改后 `27486` | 44 张，`failures: 0`、`errors: 0`、`overflow: 0` | **44 张，`failures: 0`、`errors: 0`、`overflow: 0`** | `0` |
| P3.5 UI 机位 `tests/e2e/phase35-ui.capture.ts` | 改前 `27484` / 改后 `27487` | 2/2 测试通过，64 张（light 32 + dark 32） | **2/2 测试通过，64 张（light 32 + dark 32），`failures: 0`、`errors: 0`、`overflow: 0`** | `0` |
| 三语抽查补拍 `capture-i18n.mjs`（`zh-CN` / `ja` / `en`） | 改前 `27483` / 改后 `27488` | 45 张，`errors: 0`、`overflow: 0` | **45 张，`errors: 0`、`overflow: 0`** | `0` |

### 3.4 改前改后逐张打开目检对照清单（共 12 组 / 24 张，全部实际打开看过）

以下 12 组（每组均逐张打开改前与改后两张 PNG 比对，截图保存在本地临时/忽略目录，未进仓库）：

| 组别 | 覆盖维度 | 改前文件 | 改后文件 | 核验结论 |
|---|---|---|---|---|
| 1 | 三语 `zh-CN` · 1440×900 · 浅色 · Route | `scratch/shots-before-i18n/i18n-route-keihan-zh-CN-d-light.png` | `scratch/shots-after-i18n/i18n-route-keihan-zh-CN-d-light.png` | 明朝大标题、站名、黑体正文与窄体数字字形完全一致，无缺字、无系统字体回落 |
| 2 | 三语 `ja` · 1440×900 · 深色 · Atlas 站条目 | `scratch/shots-before-i18n/i18n-atlas-osaka-ja-d-dark.png` | `scratch/shots-after-i18n/i18n-atlas-osaka-ja-d-dark.png` | Shippori Mincho 标题/站名、假名、地图标签与 Noto Sans JP 完全一致，无缺字 |
| 3 | W2 机位 · 1440×900 · 浅色 · `zh-CN` | `playwright-report/mvpr-exit/before/01-route-page-d-light.png` | `playwright-report/mvpr-exit/after/01-route-page-d-light.png` | 标题、淀屋桥/祇园四条站名、运价正文、假名与窄体数字字形完全一致 |
| 4 | W2 机位 · 390×844 · 深色 · `zh-CN` | `playwright-report/mvpr-exit/before/04-journey-record-m-dark.png` | `playwright-report/mvpr-exit/after/04-journey-record-m-dark.png` | 手机窄屏明朝标题、正文/脚注、假名与 `0.0%` 大数字字形及清晰度一致 |
| 5 | W2 机位 · 1440×900 · 深色 · 3D Hub | `playwright-report/mvpr-exit/before/08-station-3d-d-dark.png` | `playwright-report/mvpr-exit/after/08-station-3d-d-dark.png` | 梅田 3D 场景与面板站名/出口标签及底图地名字形一致，无缺字或回落 |
| 6 | W2 机位 · 390×844 · 浅色 · 手机 Atlas | `playwright-report/mvpr-exit/before/10-atlas-station-actions-m-light.png` | `playwright-report/mvpr-exit/after/10-atlas-station-actions-m-light.png` | 手机端大阪站条目、地图线路名与状态标签字形及字重一致 |
| 7 | P3.5 UI 机位 · 1440×900 · 浅色 · 首页 | `scratch/shots-before-p35/01-atlas-home-1440x900-light.png` | `scratch/shots-after-p35/01-atlas-home-1440x900-light.png` | 枢纽快速入口、地图站名及关西市町村地名字形完全一致 |
| 8 | P3.5 UI 机位 · 1440×900 · 深色 · 票册 | `scratch/shots-before-p35/10a-museum-ticket-jnr-seiji-1440x900-dark.png` | `scratch/shots-after-p35/10a-museum-ticket-jnr-seiji-1440x900-dark.png` | 标题、纪念票印刷站名与防冒充水印字体渲染一致，无缺字 |
| 9 | 三语 `ja` · 390×844 · 浅色 · Route | `scratch/shots-before-i18n/i18n-route-keihan-ja-m-light.png` | `scratch/shots-after-i18n/i18n-route-keihan-ja-m-light.png` | 手机端日文站名（淀屋橋/祇園四条）、假名与标题字形、字重完全一致 |
| 10 | 三语 `ja` · 1440×900 · 深色 · Atlas 首页 | `scratch/shots-before-i18n/i18n-atlas-home-ja-d-dark.png` | `scratch/shots-after-i18n/i18n-atlas-home-ja-d-dark.png` | 日文界面文案、假名及地图站名标签字形完全一致 |
| 11 | 三语 `en` · 1440×900 · 浅色 · Atlas 站条目 | `scratch/shots-before-i18n/i18n-atlas-osaka-en-d-light.png` | `scratch/shots-after-i18n/i18n-atlas-osaka-en-d-light.png` | 英文标题/细节、品牌假名与地图日文站名混合排版字形完全一致 |
| 12 | 三语 `en` · 390×844 · 深色 · Route | `scratch/shots-before-i18n/i18n-route-keihan-en-m-dark.png` | `scratch/shots-after-i18n/i18n-route-keihan-en-m-dark.png` | 手机深色英文界面、品牌假名与数字排版完全一致 |

### 3.5 已测与未测边界

- **已测**：生产构建下 16 个 `.woff2` 资产与 0 `.woff` 验证；`bundle.spec.ts` 8 项防回退（含全仓 1,797 个 CJK 码位覆盖与 SHA-256 校验）；`pnpm check` 全仓通过；`@senkiro/web` `--maxWorkers=2` 245/245 全过及全量四配置 E2E（152/153 首跑 + WebKit 复跑 3/3 通过，Firefox 29/29 零字体错误）；4 页首屏字体网络字节数与请求数实测；W2（44 张）+ P3.5 UI（64 张）+ 三语抽查（45 张）共 12 组 24 张改前/改后目检对照。
- **未测 / 既有外部抖动**：实体手机浏览器（iOS Safari / Android Chrome）、Expo WebView 原生端打包与加载未测；根目录全并发 `pnpm test` 触发了既有与本单无关的 A7 并发冷启动 `waitFor` 1000ms 超时（归 P3.5-R4 处理，非本单写区）。

---

## 4. Contract Requests

- None

---

## 5. Open-Source & Honesty Self-Check

- [x] No API keys, tokens, `.env` or `data/raw/` committed
- [x] No fabricated station/fare/schedule facts; unknowns use `null`
- [x] Synthetic data / non-valid tickets explicitly guarded
- [x] All reported file paths, counts, sizes, network bytes, and test results directly observed in this session
