# P2-W2 派单书 · Worker 接线、真实数据联调与 Exit Gate 2

| 项 | 值 |
| --- | --- |
| 波次 | Wave 2（**必须在 `P2-D1` M3.1 补丁合入 `integration/phase-2` 后开工**） |
| 指定模型 | GPT / Codex（2026-12-02 周额度已重置，建议推理强度 **High** 或 **Extra High**） |
| 分支 / 基准 | `feat/p2-w2-exit-gate` ← `integration/phase-2`（含 Wave 1 全部及 `P2-D1` M3.1） |
| 工作树 | `E:\Workteree\SENKIRO\p2-w2-exit-gate` |
| `ownedPaths` | `apps/web/**`；`packages/local-db/**`（仅 S2 跨标签页 `sahpool` 日志静默）；`pnpm-lock.yaml`（仅 `apps/web` 新增工作区包依赖）；`docs/dispatch/reports/p2-w2-exit-gate.md`。Wave 1 各包若需修缺陷，先在报告写明并停下，经主控逐项特批后才可改 |
| 报告 | `docs/dispatch/reports/p2-w2-exit-gate.md` |

> 本指南在 `P2-D1` M2/M3 合入并发现联调前两项数据缺口后扩充为可复现的 Codex 分步指南（写法参照 `docs/dispatch/phase-1/p1-s3-sol-round3-guide.md`）。启动前请确认 `P2-D1` M3.1 已合入 `origin/integration/phase-2`。

---

## 合入时已知问题（启动必读，逐条写入提示词）

1. **子路径修正（切勿照搬 `P2-S3` 报告 §5.1 旧示例）**：`kansaiRouteAreas` 与 `kansaiRouteNetwork` 位于独立子路径 `@senkiro/data-kansai/route`（根入口 `@senkiro/data-kansai` 仅含 `kansaiTrackGraph` 等 Atlas 数据，保持块隔离）。主线程 `loadAreas` 必须写：`() => import('@senkiro/data-kansai/route').then((m) => m.kansaiRouteNetwork.areas)`。
2. **`apps/web/package.json` 工作区依赖**：`apps/web` 的 `dependencies` 目前只有 `@senkiro/data-kansai`。接线 Worker 需在 `apps/web/package.json` 的 `dependencies` 加入 `"@senkiro/domain-core": "workspace:*"`、`"@senkiro/fare-engine": "workspace:*"`、`"@senkiro/route-engine": "workspace:*"`，随后运行 `pnpm install --offline` 更新根 `pnpm-lock.yaml`（不得引入任何外部第三方依赖）。
3. **商圈查询上限（`route-query.ts`）**：`sk:area:kansai:osaka-umeda` 含 11 个成员站（其中 9 个可达起点站），当前 `DEFAULT_ROUTE_QUERY_OPTIONS.maxItineraries` 为 `8`，会把排在第 9 位的起点成员（如淀屋橋京阪 → 京都站）截掉。在 `apps/web/src/features/route/route-query.ts` 的 `routeQueryOf()` 中，当 `origin.kind === 'area' || destination.kind === 'area'` 时设 `maxItineraries: 12`（规范 §2.4 上限），非商圈查询保持 `8`，并补单测。
4. **新干线票种与日期**：东海道新干线对 `ic_card` 诚实返回 `UNSUPPORTED`；验证与截图「新干线自由席 ↔ 指定席切换」时必须用普通纸票（`ticket=paper` / `ordinary_paper`），日期选在 2026–2027 季节日历内且非全席指定期（推荐 `2026-12-05`）。
5. **页脚与空态文案更新 + 保留演示接缝**：`apps/web/src/i18n/messages.ts` 三语 `phaseNotice` 仍写「Phase 1 预览：票价、时刻与运行情报尚未接入……」，须更新为如实描述（关西多社路线规划、官方标准所要时分 + 发车间隔估算与关西运价已接入；实时运行情报与关东路线规划尚未接入），并同步更新断言旧文案的单元测试。同时**必须保留 `window.__SENKIRO_ROUTE_PREVIEW__` 优先于真实 Worker**（`lazyPreviewRouteService() ?? publishedRouteService`），确保既有 `tests/e2e/route.spec.ts` 6 例演示夹具 E2E 继续全绿。
6. **真实数据已知边界**：
   - Osaka Metro 谷町 / 四つ橋 / 堺筋 44 段 `operatingKm: null` 已由 `fare-engine` 按别表 2 站对表正常计价（缺失站对由 `cb88a69` 补丁诚实返回 `MISSING_DATA`）；
   - 四组跨社直通双站边界交接已由 `route-engine` M4（`9976cce`）识别为 0 换乘单段乘车；
   - 25 个缺一手连续间隔的方向未建 `ServiceFrequency`，部分时段无 `HeadwayBand` 时 `expectedMinutes` / `maxMinutes` 为 `null`（界面须如实显示「间隔未知」）；
   - 阪神快速急行经尼崎—大物平行复线等存在路径歧义时 `segmentIds` 为空、运价诚实返回 `MISSING_DATA`。
7. **跨标签页 OPFS 日志静默（Phase 1 §5.8-1）**：`packages/local-db/src/sqlite.worker.ts` 在安装 `opfs-sahpool` VFS 遇到预期的跨标签页占用冲突（`NoModificationAllowedError` / `createSyncAccessHandle`）并回退 `memory-fallback`（`pool-busy`）时，不得让 SQLite WASM 安装器向控制台打印 `senkiro-journey-sahpool: NoModificationAllowedError`；仅在安装调用期间局部拦截匹配该预期占用冲突的控制台报错并立即恢复原 `console`（不得吞掉其他异常），随后删掉 `apps/web/tests/e2e/exit-gate-1.spec.ts` 第 654 行附近的对应放行正则。

---

## 📋 一键复制启动提示词（`P2-D1` M3.1 合入后发送给 Codex）

````markdown
你是 SENKIRO 项目 Phase 2 的 `P2-W2` 收官单元：把 `@senkiro/route-engine`、`@senkiro/fare-engine` 与 `@senkiro/data-kansai/route` 真实数据接进 Web Worker，跑通 Route / Tickets 全链路，通过截图视觉门槛与四浏览器 Exit Gate 2 E2E，并交付 Phase 3 衔接草稿纯函数。用简体中文交流与写报告，Git 提交说明用英文。

## 0. 工作区、基线与硬边界
- 工作树：`E:\Workteree\SENKIRO\p2-w2-exit-gate`，分支：`feat/p2-w2-exit-gate`，基于含 Wave 1 全部及 `P2-D1` M3.1 的 `integration/phase-2`。
- 先核对工作区与依赖：
  ```powershell
  git status --short --branch
  pnpm install --offline --frozen-lockfile
  ```
- **独占白名单 `ownedPaths`**：
  - `apps/web/**`
  - `packages/local-db/**`（仅限 S2 跨标签页 `sahpool` 预期占用日志静默与单测）
  - `pnpm-lock.yaml`（仅限 `apps/web` 新增工作区包依赖后由 `pnpm install --offline` 更新）
  - `docs/dispatch/reports/p2-w2-exit-gate.md`
- 严禁修改 `packages/contracts/**`、`packages/route-engine/**`、`packages/fare-engine/**`、`packages/data-kansai/**`、`packages/station-3d/**`、根 `package.json`、`turbo.json`、`tsconfig.base.json`、`biome.json`。如果真实数据联调中发现上述包有缺陷，**不要擅自改动**，把复现步骤与根因写进报告后停下（`Status: BLOCKED`）等待主控处理或特批。
- 严禁新增任何外部第三方依赖。截图只放已忽略目录 `apps/web/playwright-report/p2-w2/`，严禁提交 `.png` 到仓库。
- 做法原则：不要停在分析或计划上，按 S0 → S5 顺序推进，每一步绿灯后做一次英文提交，末尾附：
  `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`（你所用工具的署名行可并列）。

## 1. 必读文档
1. `docs/03-phase2-route-fare-spec.md` 全文（重点 §2.5、§2.7、§3.3、§6 诚实性、§7 深链、**§8 Exit Gate 2 八项验收标准**）。
2. `docs/dispatch/phase-2/README.md`（§3 遗留分拣、§6 全部合入记录）与 `docs/dispatch/HANDOFF_PROTOCOL.md`。
3. Wave 1 四份交付报告：`docs/dispatch/reports/p2-{d1-kansai-data,s1-route-engine,s2-kansai-fares,s3-route-ui}.md`。
4. Phase 1 收官参考：`docs/dispatch/reports/p1-w2-exit-gate.md` 与 `apps/web/tests/e2e/{route,bundle,exit-gate-1}.spec.ts`。
5. 现有接口：`apps/web/src/slots/{slots,registry}.tsx`、`apps/web/src/features/route/{route-client,lazy-route-service,route-query}.ts`、`apps/web/src/i18n/messages.ts`、`packages/local-db/src/sqlite.worker.ts`。

## 2. 合入时已知问题（必须逐条消化）
1. **子路径修正**：`kansaiRouteAreas` 与 `kansaiRouteNetwork` 位于 `@senkiro/data-kansai/route`（不要照搬 `P2-S3` 报告 §5.1 的根入口旧写法）。主线程 `loadAreas` 必须写 `() => import('@senkiro/data-kansai/route').then((m) => m.kansaiRouteNetwork.areas)`。
2. **`apps/web` 工作区依赖**：在 `apps/web/package.json` 的 `dependencies` 加入 `@senkiro/domain-core`、`@senkiro/fare-engine`、`@senkiro/route-engine`（均为 `"workspace:*"`），执行 `pnpm install --offline` 刷新 `pnpm-lock.yaml`。
3. **商圈查询上限**：在 `apps/web/src/features/route/route-query.ts` 的 `routeQueryOf()` 中，当 `origin.kind === 'area' || destination.kind === 'area'` 时设 `maxItineraries: 12`（避免 `osaka-umeda` 11 个成员站被默认 `8` 截断），单站/复合体保持 `8`。
4. **新干线票种与日期**：东海道新干线 `ic_card` 返回 `UNSUPPORTED`；验证新干线自由席↔指定席切换用纸票（`ticket=paper` / `ordinary_paper`）和 `date=2026-12-05`。
5. **页脚与演示接缝**：更新 `apps/web/src/i18n/messages.ts` 三语 `phaseNotice` 为如实 Phase 2 状态（同步更新相关单测）；`registry.ts` 保留 `lazyPreviewRouteService() ?? publishedRouteService` 优先顺序，保证原有 `route.spec.ts` 6 例全绿。
6. **真实数据边界**：Osaka Metro 44 段 `operatingKm: null` 由站对表计价（缺站对给 `MISSING_DATA`）；四组直通由 `route-engine` M4 识别为 0 换乘单段；未核实班距时显示间隔未知；平行复线歧义时 `segmentIds` 为空并诚实返回 `MISSING_DATA`。
7. **OPFS 跨标签页日志静默**：修复 `packages/local-db/src/sqlite.worker.ts` 并去掉 `exit-gate-1.spec.ts` 的日志豁免正则。

## 3. 分步实施 S0–S5（每步绿灯后提交一次）

- **S0 · 基线与依赖准备**
  - 在 `apps/web/package.json` 的 `dependencies` 按字母序加入 `"@senkiro/domain-core": "workspace:*"`、`"@senkiro/fare-engine": "workspace:*"`、`"@senkiro/route-engine": "workspace:*"`；运行 `pnpm install --offline`。
  - 跑 `pnpm check && pnpm test`，确认基线全绿后提交。

- **S1 · Worker 入口、槽位接线、商圈上限与页脚文案**
  - 新建 `apps/web/src/workers/route.worker.ts`：
    - 从 `@senkiro/route-engine` 导入 `createRouteWorkerHandler`、`buildRouteNetwork`、`hubTransferProfiles`；从 `@senkiro/domain-core` 导入 `TrackGraphIndex`；从 `@senkiro/fare-engine` 导入 `createFareEngineContext`、`calculateFareQuote`、`calculateItineraryFare`；从 `@senkiro/fare-engine/packs/kansai` 导入 `createKansaiFarePacks`。
    - 在 `loadNetwork(region)` 中仅当 `region === 'kansai'` 时通过动态导入懒加载 `import('@senkiro/data-kansai')`（取 `kansaiTrackGraph`）与 `import('@senkiro/data-kansai/route')`（取 `kansaiRouteNetwork`），构建并缓存 `TrackGraphIndex`、`createKansaiFarePacks(graph)`、`FareEngineContext`、`serviceFareProducts` `Map`（遍历 `kansaiRouteNetwork.serviceGraph.servicePatterns` 收集有 `fareProducts` 的项）与 `RouteNetwork`。
    - 为 `createRouteWorkerHandler` 注入 `fareCalculator: (req) => calculateItineraryFare(req, fareContext)` 与 `quoteCalculator: (req) => calculateFareQuote(req, fareEngineContext)`。
    - 挂载 `self.onmessage = (event) => { void handle(event.data).then((response) => self.postMessage(response)); }`。
    - **完成条件**：关东（`kanto`）请求诚实返回 `unsupported-region` / `UNSUPPORTED_REGION`；不导入任何演示夹具。
  - 修改 `apps/web/src/slots/registry.ts`：定义 `publishedRouteService = lazyRouteService({ regions: ['kansai'] }, ...)`，接上 `new Worker(new URL('../workers/route.worker.ts', import.meta.url), { type: 'module' })` 与 `loadAreas: () => import('@senkiro/data-kansai/route').then((m) => m.kansaiRouteNetwork.areas)`，导出 `DEFAULT_SHELL_SLOTS` 时保持 `lazyPreviewRouteService() ?? publishedRouteService`。
  - 修改 `apps/web/src/features/route/route-query.ts`（商圈两端任一为 `area` 时 `maxItineraries: 12`）并补单测。
  - 更新 `apps/web/src/i18n/messages.ts` 三语 `phaseNotice`（及对应单测）。
  - 运行 `pnpm --filter @senkiro/web check && pnpm --filter @senkiro/web build && pnpm --filter @senkiro/web test`，确认 `dist/assets/index-*.js` gzip ≤ 200 kB 且路由引擎/运价/路由数据只位于 Worker 与懒加载块中；同时运行 `pnpm --filter @senkiro/web exec playwright test tests/e2e/bundle.spec.ts tests/e2e/route.spec.ts` 验证打包预算与演示用例无退化。提交。

- **S2 · Phase 3 衔接草稿纯函数（规范 §8 第 8 项）与 `local-db` 静默修复（§5.8-1）**
  - 新建 `apps/web/src/features/route/ride-draft.ts` 与 `apps/web/tests/ride-draft.test.ts`：
    - 定义并导出纯函数 `itineraryToRideDrafts(itinerary, travelDate)`（不写 SQLite、不引入随机性），为方案中每条拥有非空 `segmentIds` 的 `RouteRideLeg` 产出一个结构化的 Phase 3 `RideRecord` 草稿对象（使用 `@senkiro/contracts` 中的 `RideRecord` 类型，保留 `segmentIds`、`originStationId: leg.boardStationId`、`destinationStationId: leg.alightStationId`、`lineId: leg.railLineIds[0] ?? null`、`trainNumber: leg.trainNumber`、`travelDate`；当整套方案只有一段乘车且 `itinerary.fare?.status === 'OK'` 时填 `farePaidYen: itinerary.fare.totalAmountYen`，否则 `null`）；对于 `segmentIds.length === 0` 的乘车段诚实跳过并返回清晰原因，绝不编造区段。
    - 单测必须在**真实** `@senkiro/route-engine` + `@senkiro/data-kansai/route` + `@senkiro/fare-engine` 规划产出的 `RouteItinerary` 上断言输出结构合法，并覆盖多段换乘与 `segmentIds` 为空的边界用例。
  - 修改 `packages/local-db/src/sqlite.worker.ts`：在调用 `sqlite3.installOpfsSAHPoolVfs` 期间局部过滤匹配 `senkiro-journey-sahpool: NoModificationAllowedError`（或 `createSyncAccessHandle`）的预期占用错误日志并立即在 `finally` 中恢复原 `console` 方法，不吞其他报错；在 `packages/local-db/tests/` 补单测；删除 `apps/web/tests/e2e/exit-gate-1.spec.ts` 第 654 行附近的 `NoModificationAllowedError` 豁免正则。
  - 运行 `pnpm --filter @senkiro/local-db check && pnpm --filter @senkiro/local-db test && pnpm --filter @senkiro/web check && pnpm --filter @senkiro/web test` 后提交。

- **S3 · 真实数据全链路联调与 `apps/web/tests/e2e/exit-gate-2.spec.ts`**
  - 新建 `apps/web/tests/e2e/exit-gate-2.spec.ts`，**全程不注入 `__SENKIRO_ROUTE_PREVIEW__`**，让真实 Web Worker 加载真实关西数据运行，逐条断言规范 §8 第 2–7 项：
    1. **四类方案与差异提示（`@cross`）**：打开 `?module=route&from=sk:area:kansai:osaka-umeda&to=sk:area:kansai:kyoto-shijo&date=2026-12-05&time=12:00&timeMode=depart&ticket=paper` 与 `to=sk:area:kansai:kyoto-station`，等待 Worker 结果渲染，断言出现「新快速」（JR）、「阪急」、「京阪」与「東海道新幹線 / ひかり / こだま / のぞみ」（新干线）四类方案、起终站差异防走错提示（`endpoint-differs`）与非演示数据；依次切换四种排序（`fastest` / `cheapest` / `fewest_transfers` / `step_free`），校验排序结果合理且 `step_free` 无包含 `stepFree === false` 的方案。
    2. **四组直通与拆解树**：在真实数据上验证阪急↔堺筋线（如 `sk:station:kansai:hankyu-kitasenri` → `sk:station:kansai:osaka-metro-tengachaya`）、近铁↔乌丸线（`sk:station:kansai:kyoto-subway-kokusaikaikan` → `sk:station:kansai:kintetsu-shintanabe`）、京阪京津线↔东西线（`sk:station:kansai:kyoto-subway-sanjo-keihan` → `sk:station:kansai:keihan-biwako-hamaotsu`）、阪神↔近铁（`sk:station:kansai:kintetsu-higashi-hanazono` → `sk:station:kansai:hanshin-amagasaki`）各产生 `0` 次换乘、单个乘车段且多运营商，展开费用拆解树可见分社明细、条文号、官方链接与生效期。
    3. **座席切换与 Tickets 计算器**：验证京阪特急可选 `Premium Car` 切换及东海道新干线（纸票）必选 `自由席 ↔ 指定席` 切换后，卡片总价与费用拆解树同步更新；验证 `?module=tickets` 票价计算器在真实两站报价并展示拆解树。
    4. **站内 3D/2D 导览跳转（`@render`）**：梅田换乘方案与京都换乘方案各点击「查看站内 3D/2D 换乘导览」，断言 `<StationExplorer />` 打开且 `data-route-prefill="applied"`（若为无台阶方案打开则为无台阶模式），关闭导览后回到原方案且 `plan` 参数保持不变。
    5. **诚实性铁律**：断言页面不出现 `\d{1,2}:\d{2}` 形式的列车到发时刻、换乘预留含「估算 / 推定 / estimate」、新干线选 `ic_card` 或缺失站对时显示「票价无法确定」且无日元金额数字、切换 `region=kanto` 时诚实提示不支持关东路线规划。
  - 确保四组 Playwright 项目（`chromium`、`chromium-software`（带 `@render`）、`firefox`（带 `@cross`）、`webkit`（带 `@cross`））均覆盖并全绿。运行 `pnpm --filter @senkiro/web test:e2e`（在 PowerShell 运行，如 27410 被占用使用 `SENKIRO_E2E_PORT=27433`）绿灯后提交。

- **S4 · 视觉自检截图硬门槛（深浅色成套，严禁入库）**
  - 在 PowerShell 下对生产构建（不注入任何演示数据）运行 Playwright 截图脚本，输出至 `apps/web/playwright-report/p2-w2/`（已在 `.gitignore` 中，严禁提交 `.png`），要求每张均拍 **`-dark.png` 与 `-light.png`** 两套（桌面 `1440×900`，第 7 组用窄屏 `390×844`）：
    1. `01-compare-shijo-{dark,light}.png`：梅田商圈 → 京都四条商圈，真实四类方案同屏 + 起终站差异提示；
    2. `02-compare-kyoto-station-{dark,light}.png`：梅田商圈 → 京都站商圈，真实四类方案同屏；
    3. `03-fare-tree-expanded-{dark,light}.png`：真实方案费用拆解树展开至条文号、官方链接、生效日；
    4. `04a-seats-before-{dark,light}.png` / `04b-seats-after-{dark,light}.png`：真实座席切换前后（如新干线自由席→指定席或京阪普通→Premium Car，金额与树同步变化）；
    5. `05a-guide-umeda-{dark,light}.png` / `05b-guide-kyoto-{dark,light}.png`：从真实方案点击一键打开梅田、京都 3D 站内换乘导览，预填红线与步骤清晰可见；
    6. `06a-through-hankyu-metro-{dark,light}.png`、`06b-through-kintetsu-karasuma-{dark,light}.png`、`06c-through-keishin-tozai-{dark,light}.png`、`06d-through-hanshin-kintetsu-{dark,light}.png`：四类跨社直通真实 0 换乘方案与分社拆解树；
    7. `07-narrow-390-{dark,light}.png`：`390×844` 窄屏真实方案卡与详情（脚本实测断言 `document.documentElement.scrollWidth <= 390` 无横向溢出）。
  - 逐张亲自查看上述截图，确认无文字截断、无面板错位、无演示横幅、无控制台报错、无缺失主题对比度；在报告中列出每张截图路径与真实观察说明；有瑕疵则修好后同机位重拍，提交代码后跑完整复测。

- **S5 · 全仓清缓存最终验收与交付报告**
  - 在工作树最终代码上依次执行（设置 `$env:TURBO_FORCE = 'true'`）：
    ```powershell
    $env:TURBO_FORCE = 'true'
    pnpm check
    pnpm build
    pnpm test
    pnpm --filter @senkiro/route-engine bench
    pnpm --filter @senkiro/web test:e2e
    git status --short
    ```
  - 确认 `git diff --name-only origin/integration/phase-2...HEAD` 100% 落在 `ownedPaths` 内，无 `.png`/`.zip`/密钥。
  - 按 `docs/dispatch/HANDOFF_PROTOCOL.md` 写出 `docs/dispatch/reports/p2-w2-exit-gate.md`（`Status: READY_FOR_MERGE`，逐条对照规范 §8 八项给出真实命令与数字、打包体积、截图清单与观察说明），提交该报告（不 push）。
  - 如果 5 小时滚动窗口接近 **95%**：停在最近一个绿灯提交点，在报告写 `Status: PAUSED_QUOTA` 与恢复指令，提交报告后停下。
````
