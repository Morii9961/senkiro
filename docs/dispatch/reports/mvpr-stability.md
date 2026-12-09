# Dispatch Report — P3.5-R4 · 测试稳定性与平面图圆角（mvpr-stability）

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/mvpr-stability`
- **Base Commit**: `f498f418ef597b653f7bdace61e45204663f32db`
- **Code Commit**: `22bfef0098f997e057052d680920d9ac08fb8911`
- **Head Commit**: 见本报告提交后的完整 `HEAD`（与回执一致）
- **Integration Target**: `integration/phase-3.5`
- **Model Used**: `Claude Opus 5.5`。接手自 Gemini 4 Neon（额度用尽）留在本工作树里的未提交改动，Gemini 没有提交过。两笔提交按总控接手词只署 Claude 行，Gemini 的贡献在第 2 节逐项写明。

---

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- `git diff --name-only f498f41...HEAD`（8 个文件）：
  - `apps/web/tests/e2e/console-errors.ts`（A6）
  - `apps/web/tests/e2e-console-errors.test.ts`（新建，A6 收集器的单测）
  - `apps/web/tests/e2e/atlas-camera-reselect.spec.ts`（A8）
  - `apps/web/tests/route-planner.test.tsx`、`apps/web/tests/route-results.test.tsx`、`apps/web/tests/mvpr-exit/navigation.test.tsx`（A7）
  - `packages/station-3d/src/plan2d/PlanPanel.tsx`（B8）
  - `docs/dispatch/reports/mvpr-stability.md`（本报告）
- 没有改产品代码（A6 经查无法在产品侧处理，见 2.1）、`vite.config.ts`、`package.json`、锁文件、`bundle.spec.ts`、`playwright.config.ts`。没有改任何断言、超时或全局默认值。
- `e2e-console-errors.test.ts` 放在 `apps/web/tests/` 根下，会被 `apps/web/vitest.config.ts` 的 `tests/**/*.test.{ts,tsx}` 收进 `@senkiro/web` 单测（5 项），不在 `tests/e2e/` 里，所以不会被 Playwright 当用例跑。它只导入 `console-errors.ts`，后者对 `@playwright/test` 只有类型导入。

## 2. 接手审读与各项改法

| 文件 | Gemini 原改动 | 处理 |
|---|---|---|
| `console-errors.ts` | 新增 `isIgnoredPageError`，WebKit 下放过本地 `.pmtiles` 和 blob UUID 的“access control checks”，分“拆开形式”和“完整形式”两种 | **改了**：根因查清后收紧（见 2.1）。删掉“完整形式”（`name` 为 `TypeError`/`Error`、消息为完整原文），那种形状只会来自真抛出的异常，不是加载器日志；blob 形式另外要求调用栈指向 `AtlasMapView-*.js` 里 MapLibre 的 `acquire`；pmtiles 只认 `http` 拆分名。注释重写为实测机理 |
| `e2e-console-errors.test.ts` | 新建，正反例 | **改了**：字体部分沿用；pageerror 部分改用实测原文（含调用栈），反例补上“完整形式不放过”“无栈/栈不在 Atlas 包不放过”“`Unhandled Promise Rejection` 不放过” |
| `atlas-camera-reselect.spec.ts` | 改用 `collectPageErrors` | **沿用**。原自带收集器只放过 `chrome://juggler/`，共用收集器同样放过，其余规则更严 |
| 三个 Route 单测 | `beforeAll` 预加载 `RoutePage.tsx` | **沿用**，补了实测依据（2.2） |
| `PlanPanel.tsx` | `borderRadius: 8` → `0` | **沿用**，其他样式未动 |

另：工作区里这些文件原为 CRLF，已按仓库 `.gitattributes`（`eol=lf`）统一为 LF。

### 2.1 A6 · WebKit “… due to access control checks” 的来源

**结论：** 不是被中止的请求变成了未处理的 Promise 拒绝。第二次 `page.goto()` 发出后、新页面提交前，旧的 Atlas 页面还在运行；这段时间里旧页新发起的请求会被 WebKit 的加载器直接拒绝，并以 JavaScript 来源、error 级别写一条控制台日志。Playwright 的 WebKit 后端把这类日志一律报成 `pageerror`。这是一条日志，不是异常，页面代码接不住。

**证据：**
1. Playwright 1.64.1 `coreBundle.js` 的 WebKit `_onConsoleMessage`：`if (level === "error" && source === "javascript")` 时调用 `splitErrorMessage(text)` 后 `addPageError`，不发 `console` 事件。`splitErrorMessage` 在第一个 `:` 处切开、跳过两个字符，所以 `Cannot load blob:http://…` 变成 `name="Cannot load blob"`、`message="ttp://…"`，`Fetch API cannot load http://…` 变成 `name="Fetch API cannot load http"`、`message="/127.0.0.1:…"`。派单里的 `…http://127.0.0.1:<端口>/<UUID>` 就是前一种。
2. 用临时诊断用例（WebKit，端口 27491，未提交）复现。照原用例先开复合体页、等条目出现，然后用 `page.route` 把第二次导航的 `?hub=` 文档响应扣住 3 秒，模拟机器忙时导航变慢：
   - 只扣导航：三个 Hub 各重复 3 次，梅田、京都每次 1 条 `pageerror`，新宿 0 条（它的地图在条目出现前已经起好工作线程）；再把 pmtiles 响应各放慢 400ms：三个 Hub 各重复 2 次，每次 1 条。15 次运行共 12 条，全部是
     `Cannot load blob:http://127.0.0.1:27491/<UUID> due to access control checks.`，出现在第二次导航开始后 150–190ms，调用栈第一帧都是 `at acquire (…/assets/AtlasMapView-o7HK27eR.js:1:499384)`，即 MapLibre `WorkerPool.acquire()` 里的 `new Worker(blob:…)`。
   - 原因：复合体条目（百科面板）比地图先出现，用例一看到条目就跳走，`AtlasMapView` 这时才创建地图、拉起 3 个 blob 工作线程。
   - 同一批运行里没有任何 `Unhandled Promise Rejection` 或别的 pageerror；导航开始时正在下载的 pmtiles 和字体请求都正常报 `Load request cancelled`，不产生 pageerror。
   - 不扣导航时，三个 Hub 各重复 8 次全部干净，新宿的第二次导航距地图起工作线程只有约 100ms，导航从开始到提交约 30ms，所以机器越忙越容易撞上。
3. pmtiles 形式这次没有复现出来（本地响应太快，导航开始时请求都已发出并被正常取消）。它的原文来自 R1 报告第 2 轮：`pageerror: /127.0.0.1:27462/tiles/kansai-rail.pmtiles due to access control checks.`，即同一机理下 pmtiles 协议在挂起窗口里新发的范围请求。

**为什么不在产品侧修：** 日志在请求被拒绝时由浏览器写出，先于也独立于任何 Promise，`catch` 不掉；页面也无法知道浏览器发起的导航正在挂起（`pagehide` 在新页提交时才触发，`beforeunload` 不适合用来停地图）。真实用户离开页面时这条日志不影响任何功能。

**测试侧改法（`console-errors.ts`）：** 只在 `browserName === 'webkit'` 时，只放过两种精确形状：
- `name === 'Cannot load blob'`，消息为 `ttp://(127.0.0.1|localhost)[:端口]/<UUID> due to access control checks.`，且调用栈含 `at acquire (…/assets/AtlasMapView-*.js:行:列)`；
- `name === 'Fetch API cannot load http'`，消息为 `/(127.0.0.1|localhost)[:端口]/(tiles|assets)/<名>.pmtiles due to access control checks.`。

其他浏览器、其他主机、其他资源、无栈或栈不在 Atlas 包里的 blob、真正抛出的 `TypeError`、`Unhandled Promise Rejection` 以及所有别的 pageerror 照常判失败（单测 5 项覆盖正反例）。用同一诊断复现再跑 9 次：原始 pageerror 6 条，经 `collectPageErrors` 后剩 0 条。

### 2.2 A7 · RoutePage 单测冷启动超时

`RouteModule` 用 `lazy(() => import('./RoutePage.tsx'))`。三个文件里第一个渲染 Route 的用例要在 `findByRole` + 默认 1000ms 的 `waitFor` 里等这次动态导入，而 Vitest 首次导入要现转换 RoutePage 的整张模块图。临时打点实测：根目录 `pnpm test --force`（27 个任务并发）下，三个文件的冷导入分别为 556、562、560ms，再加渲染就贴着 1000ms，机器忙时超时。是懒加载在冷启动下慢，不是测试写法问题。

改法沿用 Gemini：三个文件各加一个 `beforeAll` 先 `await import(RoutePage.tsx)`。这笔时间落在钩子里（Vitest 默认 10s 钩子上限），之后 `lazy` 命中模块缓存。未改全局默认值、`waitFor` 上限或任何断言。

### 2.3 A8、B8

- A8：`atlas-camera-reselect.spec.ts` 的 `beforeEach` 改为 `errorsByPage.set(page, collectPageErrors(page))`，`afterEach` 断言不变。
- B8：`PlanPanel.tsx` 外框 `borderRadius: 8` 改为 `0`。

## 3. Verification Results (Real Runs Only)

全部在代码提交 `22bfef0` 上，由一个 PowerShell 脚本按顺序跑完（2026-12-09 17:14–17:44，+08:00）。

| 命令 | 范围 / 条件 | 结果 | 退出码 |
|---|---|---|---:|
| `pnpm test --force`（第 1 次） | 根目录，turbo 0/27 命中缓存 | 27/27 任务，单测共 1151 项全过；`@senkiro/web` 23 个文件 250 项 | `0` |
| `pnpm test --force`（第 2 次） | 同上 | 1151 项全过；`@senkiro/web` 250 项 | `0` |
| `pnpm test --force`（第 3 次） | 同上 | 1151 项全过；`@senkiro/web` 250 项 | `0` |
| `pnpm check` | 根目录 | Biome 636 个文件通过，typecheck 14/14 | `0` |
| `pnpm build` | 根目录 | 14/14（命中缓存：输入与本工作树此前构建一致；E2E 每轮的 `vite build` 另外重建） | `0` |
| `playwright test tests/e2e/exit-gate-1.spec.ts -g 'in-station hubs' --project=webkit --repeat-each=10` | `apps/web`，`SENKIRO_E2E_PORT=27481` | 梅田、京都、新宿各 10 次，30/30 通过（4.5 分钟） | `0` |
| `pnpm test:e2e` 第 1 轮 | `SENKIRO_E2E_PORT=27482` | 152/152：chromium 82、chromium-software 12、firefox 29、webkit 29（8.0 分钟） | `0` |
| `pnpm test:e2e` 第 2 轮 | `SENKIRO_E2E_PORT=27483` | 152/152：82 / 12 / 29 / 29（8.0 分钟） | `0` |
| `pnpm test:e2e` 第 3 轮 | `SENKIRO_E2E_PORT=27484` | 152/152：82 / 12 / 29 / 29（8.1 分钟） | `0` |
| `vitest run tests/e2e-console-errors.test.ts` | `apps/web`，收拢后单跑 | 5/5 | `0` |

- `@senkiro/web` 从 245 项（集成线 1146 项时）变为 250 项，增加的 5 项就是 `e2e-console-errors.test.ts`。
- 三轮 `[bundle]` 读数一致：入口加静态分片 191.1 kB gzip，入口 CSS 9.3 kB gzip（本分支不含 R5）。
- 没有放宽任何超时或断言；端口未用 27410、27452。

**未测 / 限制：**
- 这几轮机器较闲（每轮 8 分钟），A6 在正常流程里本来就难出现；放过规则的有效性靠 2.1 的强制复现证明（原始 6 条 → 收集后 0 条），不是靠“这三轮没出现”。
- A6 的 pmtiles 形式没能在本会话复现，规则按 R1 报告里的原文写，形状和 blob 形式同源。
- 本分支不含 R5（字体子集）。合入集成线后由总控在合并树上复跑。
- 实体 iOS Safari 未测。

## 4. Contract Requests

- None

## 5. Open-Source & Honesty Self-Check

- [x] No API keys, tokens, `.env` or `data/raw/` committed
- [x] No fabricated station/fare/schedule facts; unknowns use `null`
- [x] Synthetic data / non-valid tickets explicitly guarded
- [x] 报告里的计数、耗时和原文都来自本会话实际运行；诊断用例和打点都是临时的，已删除，未提交
