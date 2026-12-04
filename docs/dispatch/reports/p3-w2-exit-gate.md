# Dispatch Report — P3-W2 · Exit Gate 3

- **Status** `READY_FOR_MERGE`
- **Branch** `feat/p3-w2-exit-gate`
- **Base Commit** `de3e26df8fab19b7dfd6c6b2fbcc7fd44589b48b`
- **Head Commit** 交付报告提交的完整 SHA 见交接回复。已验产品提交为 `bb16a22e077581ffb028296d5cbf6af0a79faeb6`。
- **Model Used** Codex
- **工作树** `E:\Workteree\SENKIRO\p3-w2-exit-gate`

## 1. Owned Paths Check

**YES。** 差异落在 `apps/web/**`、本报告和 `pnpm-lock.yaml`。该锁文件由 `pnpm --filter @senkiro/web install --offline --ignore-scripts` 生成，退出 0，Web importer 增加 3 个 workspace 链接共 9 行。截图、下载、日志均在忽略目录中。根检出、其他工作树、集成分支、Lab、raw 和历史会话均维持原状。

<details>
<summary>git diff --name-only 基线…产品 HEAD</summary>

- `apps/web/package.json`
- `apps/web/playwright.config.ts`
- `apps/web/src/app/hooks.ts`
- `apps/web/src/app/router.tsx`
- `apps/web/src/app/search.ts`
- `apps/web/src/features/atlas/journey/AtlasJourneyMap.tsx`
- `apps/web/src/features/atlas/journey/AtlasJourneyPanel.tsx`
- `apps/web/src/features/atlas/journey/atlas-journey-layers.ts`
- `apps/web/src/features/atlas/journey/atlas-journey.module.css`
- `apps/web/src/features/journey/JourneyWorkspace.tsx`
- `apps/web/src/features/journey/ManualRideComposer.tsx`
- `apps/web/src/features/journey/WebJourneyStorage.tsx`
- `apps/web/src/features/journey/WebJourneyViews.tsx`
- `apps/web/src/features/journey/journey-messages.ts`
- `apps/web/src/features/journey/journey-ride-order.ts`
- `apps/web/src/features/journey/manual-segment-builder.ts`
- `apps/web/src/features/journey/web-journey-session.ts`
- `apps/web/src/features/journey/web-journey-state.ts`
- `apps/web/src/features/route/ItineraryDetail.tsx`
- `apps/web/src/features/route/RouteResults.tsx`
- `apps/web/src/features/tickets-museum/TicketMuseum.tsx`
- `apps/web/src/features/tickets-museum/museum.module.css`
- `apps/web/src/features/tickets-museum/ticket-museum-api.ts`
- `apps/web/src/features/vehicles/VehicleGallery.tsx`
- `apps/web/src/i18n/journey-web.ts`
- `apps/web/src/modules/AtlasModule.tsx`
- `apps/web/src/modules/JourneyModule.tsx`
- `apps/web/src/modules/TicketsModule.tsx`
- `apps/web/src/modules/modules.module.css`
- `apps/web/src/shell/AppShell.module.css`
- `apps/web/src/shell/AppShell.tsx`
- `apps/web/src/slots/adapters/local-db-probe.tsx`
- `apps/web/tests/e2e/bundle.spec.ts`
- `apps/web/tests/e2e/exit-gate-3-cases.ts`
- `apps/web/tests/e2e/exit-gate-3-data.spec.ts`
- `apps/web/tests/e2e/exit-gate-3-scan.mjs`
- `apps/web/tests/e2e/exit-gate-3.capture.ts`
- `apps/web/tests/e2e/exit-gate-3.spec.ts`
- `apps/web/tests/journey-vehicles/journey-flow.test.tsx`
- `docs/dispatch/reports/p3-w2-exit-gate.md`
- `pnpm-lock.yaml`

</details>

## 2. Milestones Completed

- [x] S0 `3ca3577`。工作树起点干净，分支与 HEAD 对应派单，`8a8341d`、`7c1718e`、`1155a52` 的 `git merge-base --is-ancestor <sha> HEAD` 均退出 0。正式生产基线 14 包构建通过，入口和静态依赖 180.0 KiB gzip。
- [x] S1 `29c4d52`。正式 Route、Journey、Atlas 足迹、车辆图鉴和 Ticket Museum 接通。关西功能共用一个 SQLite Worker、一个 driver 和一个 JourneyAccess，既有自检探针复用该连接。实乘草稿保留候选腿、方向、来源和频率说明，缺段可手选正式区段补录。正式入口显示实站名，票面与导出经固定渲染器。
- [x] S2 `2add414`。正式页面实测多腿、编辑、撤销、删除、往返、跨社直通、缺段补录、OPFS 重开和占用回退。三格式真实下载并各自恢复到独立库，检验六表、足迹、票面。复查海报时按入库的逐段顺序重排展示投影，保留底层事实。
- [x] S3 `bcd80a2`。四配置选入 Gate 3。Chromium 有完整 SQLite 和下载反例，SwiftShader 实跑闭环、地图和车型，Firefox 和 WebKit 实跑桌面与手机视口。
- [x] S4 `bb16a22`。保留首轮、中间轮与最终复拍。缩放按线路筛选的足迹，增强深浅色点亮对比，去除重复录入入口，并让海报预览整张入框。
- [x] S5 工程与浏览器回归通过，依规范 §8 核对证据后交总控。

文档和海报使用同一目录绑定。轨道目录为 `kansai-track-de3e26d`，对应本单基线的正式关西图；行政区目录为 `estat-a002005212020-v1`（`KANSAI_MUNICIPALITY_VERSION`）。行政证据按实际乘车日查证。缺少历史映射时保留原区段 ID 与营业公里快照；v1 记录如果连线路或端点都无法证实属于关西，继续遵守地区查询边界。

## 3. Verification Results (Real Runs Only)

### 命令和工程基线

PowerShell，运行根为指定工作树。S5 使用 `TURBO_FORCE=true`、`VITEST_MAX_WORKERS=1`。正式 Playwright 由 `vite preview` 启动生产产物。截图选用 27437，最终回归使用 27439。并行试跑曾遇到 Vite 同工作树预览锁，待该轮预览自行退出后顺序执行。

| 命令 | 退出码 | 实测 |
| --- | ---: | --- |
| S0 `pnpm build` | 0 | 14 包；基线正式 Web 构建。 |
| S0 `pnpm exec playwright test --list --reporter=json`（`apps/web`） | 0 | Gate 0 / 1 / 2 与补充用例共 126 个。 |
| S0 `pnpm exec playwright test --project=chromium bundle.spec.ts`（`apps/web`） | 0 | 6/6；180.0 KiB gzip。 |
| `pnpm --filter @senkiro/web install --lockfile-only --frozen-lockfile --offline --ignore-scripts` | 0 | 离线锁定复核通过，工作树干净。 |
| `pnpm check` | 0 | 559 文件，14/14 类型检查，0 缓存。 `commands/check-final.log` |
| `pnpm build` | 0 | 14/14 构建，0 缓存。行政区边界懒加载 chunk 约 5.31 MB，Vite 报体积提示。 `commands/build-final.log` |
| `pnpm exec turbo run test --concurrency=2` | 1 | 首轮既有行政区边界用例触发 5 秒超时。 `commands/test-final.log` |
| `node node_modules/turbo/bin/turbo run test --concurrency=2 -- --testTimeout=20000` | 0 | 同样的 Turbo 版本、并发与 worker 设置，放宽单用例超时。27/27 任务，107 文件、1037/1037 测试，0 缓存。 `commands/test-retry-20s.log` |
| `node node_modules/turbo/bin/turbo run test --concurrency=2 -- --maxWorkers=1 --testTimeout=20000` | 0 | 显式传入单 Vitest worker，兼顾 Turbo 严格环境处理。27/27 任务，107 文件、1037/1037 测试，0 缓存。 `commands/test-one-worker.log` |
| `pnpm --filter @senkiro/web test:e2e` | 0 | 143/143，17.6 分钟，无跳过。Gate 0/1/2 命名用例分别 13/63/34，补充回归 16，Gate 3 新增 17。 `commands/e2e-final.log` |
| `pnpm exec playwright test --project=chromium --output=playwright-report/p3-w2-exit-gate/capture-run-final`（`apps/web`，`SENKIRO_CAPTURE_P3_W2=1`、`SENKIRO_CAPTURE_ROUND=retake`） | 0 | 2/2 主题，各 14 张；28 张均完成目视，记录零控制台错误和零横溢。 `commands/capture-final.log` |
| `node apps/web/tests/e2e/exit-gate-3-scan.mjs` | 0 | QRCode、Aztec、Code128、PDF417 四个阳性对照有效。三款票和海报的 4 份 PNG 零命中，4 份实际 SVG 有可见固定水印且无禁用图元。 `commands/export-scan.log` |

日志、备份、截图与单独打开的 SVG 证据都在 `apps/web/playwright-report/p3-w2-exit-gate/`。Playwright 正式全量回归文件为 `apps/web/test-results/`。以下按各自的验证层次记录。

### 四浏览器矩阵

| 项目 | 基线范围和数量 | Gate 3 策略和数量 | 渲染后端与存储 |
| --- | --- | --- | --- |
| chromium | 默认 `*.spec.ts`；Gate 0/1/2 分别 13/22/12，Atlas、Route、生产包另 16，共 63 | 两个端到端视口，真实三格式恢复、多腿直通、车型及 5 个专项，Gate 3 实跑 10/10，全项目 73/73 | ANGLE / GeForce RTX 4080 Laptop GPU / D3D11。足迹 SVG，车型 WebGL2，受控禁用时为静态 SVG。正常 OPFS，第二标签页实测 `pool-busy` 后回退。 |
| chromium-software | `exit-gate-[12].spec.ts` + `@render`，7/2，共 9 | `exit-gate-[123].spec.ts` + `@render`，Gate 3 实跑 3/3，全项目 12/12 | ANGLE / Vulkan SwiftShader Device (Subzero)，足迹 SVG，车型实际 SwiftShader；OPFS。 |
| firefox | `exit-gate-[12].spec.ts` + `@cross`，17/10，共 27 | `exit-gate-[123].spec.ts` + `@cross`，Gate 3 实跑 2/2，全项目 29/29 | WebGL 调试字符串为 ANGLE / NVIDIA GeForce GTX 980 Direct3D11 或类似型号。足迹 SVG；OPFS。 |
| webkit | `exit-gate-[12].spec.ts` + `@cross`，17/10，共 27 | `exit-gate-[123].spec.ts` + `@cross`，Gate 3 实跑 2/2，全项目 29/29 | WebGL 报告 Apple GPU，足迹 SVG；本次 Windows Playwright WebKit 回退内存。保存、点亮、收藏及保留同标签页数据已验证。 |

首轮只选 Gate 3 的矩阵 `exit-gate-3.spec.ts` 实跑 12/12。最终回归 Gate 3 共 17/17，跳过 0。各核心场景单独监听 `pageerror` 和 `console.error`，渲染后端采用页面 WebGL 实测值，浏览器返回的字符串照录。17 条用例日志均为零意外错误。

### 规范 §8 逐项验收

以下正式浏览器用例均由 `pnpm --filter @senkiro/web test:e2e` 执行。包级测试与 Node SQLite WASM 项包含在上表全仓测试中。

| 项 | 命令及实测 | 证据和未测范围 |
| --- | --- | --- |
| 1 工程与回归 | 上述 S5 命令。生产入口静态 JS 181.6 KiB gzip，入口及静态 JS 未带入 Three.js、MapLibre、PMTiles 或区域轨道数据。 | `commands/check-final.log`、`build-final.log`、`test-one-worker.log`、`e2e-final.log`。行政区几何单独按需加载。 |
| 2 双入口与事务 | 正式 Web 的京阪单腿确认显示 ¥490；跨社换乘两腿各自留空，首腿可记 ¥0；阪急↔Osaka Metro 直通为一腿，边界站不算换乘。真实近铁奈良→尼崎歧义腿呈缺段，空保存被禁用，手选一段并明确用户自述。逆向保存、编辑、撤销、删除通过。真实 Worker 在第二腿触发 SQLite 约束失败，失败后实际导出确认六表均空，原样重试写入两腿、两条日志。追加组件回执丢失测试用真实 Node SQLite WASM，第一次提交成功后让调用层返回失败，重试时同键、同 ID、同时间戳，仅产生原记录。 | `exit-gate-3.spec.ts`、`exit-gate-3-data.spec.ts` 与 `journey-flow.test.tsx`。历史分支目录样本的边界见下一项，设备和浏览器 Worker 的 COMMIT ACK 异常详见 §4。 |
| 3 区段与公里 | 正式京阪路线为 38/39 与 48.6/49.3 km，整个关西目录为 38/908 与 48.6/492.5 km。正式四つ橋线同段往返仍为 1/10，公里分母为零，地图只亮一段。Node SQLite 专用目录算例覆盖 1/5 = 20%、2/5 与 1/4 km、44 个指定 Metro 未知段、跨社归属，以及有据／歧义／过期／未映射历史段。 | `exit-gate-3-data.spec.ts`、[coverage.test.ts](../../../packages/journey-store/tests/coverage.test.ts) 与机位 02、03、12。历史映射算例使用专门目录，正式关西包未提供可用的历史轨道映射清单。 |
| 4 实访、地区、车辆与反污染 | Chromium 同页探针写入后 SQL 备份有两条 ride，Journey 只显示一条，五个足迹读数均一致，候选票仍取合格实乘。京阪 38 段只有两个实访站，行政区为 27128（大阪市中央区）和 26105（京都市东山区），车型未确认时为 0。真实直通途经站写 `passed_through`。Node SQLite 反例覆盖合成站、区、车型、同区首访接替和未知证据。 | `exit-gate-3.spec.ts`、[synthetic-isolation.test.ts](../../../packages/journey-store/tests/synthetic-isolation.test.ts)、[coverage.test.ts](../../../packages/journey-store/tests/coverage.test.ts)，机位 03、04。 |
| 5 持久化与完整恢复 | Chromium OPFS 刷新及关页重开，三票仍在。实际第二标签页产生 `pool-busy` 内存库且可下载。JSON、CSV、SQLite 各下载、各开新浏览器 context、预检后确认替换并导出复比。六表行数 2/38/39/2/3/5，三份恢复的全量导出深等于原始 JSON；足迹读数一致，3×3 票面 SVG 与原件逐字节相同。三个损坏文件分别验证原库完整。用 Node 原生 SQLite 打开真正下载的 SQLite 文件，逐表读取行数。 | `downloads/senkiro-journeys.{json,csv,sqlite}`、Playwright Chromium 恢复用例。故障输入为损坏格式，更多错误引用、非法票面、失败替换和重放由 S1 包测试覆盖。 |
| 6 纪念票与海报 | 三款经正式票册收存、重开、分别下载 PNG 和 SVG，旅程海报同样经固定出口。东海道新干线实站长名在简中、日文、英文页面实测。京阪和新干线缺第 86 条适用证据时显示实站。三款、海报的 PNG/SVG 共八个实际文件逐件打开，底栏固定水印可见。 | `downloads/`、`svg-visual/`、`commands/export-scan.log`、S2 包的 [city-zone.test.ts](../../../packages/ticket-museum/tests/city-zone.test.ts) 和 [export-guard.test.ts](../../../packages/ticket-museum/tests/export-guard.test.ts)。适用第 86 条的区域名正例在包级规则测试，正式 Web 验证证据不足回退。 |
| 7 图鉴与地图 | 归档单测逐一核对 Lab A 3 条、Lab B 10 条的 ID、来源与许可，Lab C E235 去重。指定六系为 JR 223、225、281、京阪 8000、近铁 80000、N700S。Chromium 与 SwiftShader 验证 225 系三档 LOD、显式确认后已乘车型由 0 到 1；禁用 WebGL 的正式入口展示静态车图。GLB 生成、缓存复用与资源释放经包测试。Atlas 区段与行政区证据可查看。 | [S3 逐项资产登记与尺寸来源](p3-journey-vehicles.md)、[archive-inventory.test.ts](../../../packages/rolling-stock/tests/archive-inventory.test.ts)、[glb-cache.test.ts](../../../packages/rolling-stock/tests/glb-cache.test.ts)，机位 02、04、05、12。正式 3D 展示用了 225 代表机位，六系构造由包测试覆盖。 |
| 8 Web MVP 闭环 | 四配置跑桌面及窄屏。正式关西发布数据，界面无账户步骤，票册和海报本地生成。截取 1440×900 和 390×844 共 28 张复拍图。 | 四项目矩阵、`commands/e2e-final.log`、`retake/observations-{light,dark}.json`。手机为 Windows Playwright 模拟视口，未做手机及 Expo 真机验收。 |

### 固定机位逐图观察

使用正式构建、独立浏览器上下文、简体中文。默认日期 2026-12-05，京阪淀屋桥→祇园四条；手机补录为真实近铁奈良→尼崎缺段方案中的手选近铁奈良线区段。车辆机位为 225 系默认展示角度。渲染为 Chromium ANGLE / GeForce RTX 4080 Laptop GPU，个人点亮图为 SVG。以下路径位于本单忽略目录。

| 最终文件 | 操作 | 语言 | 预期 | 实拍观察 |
| --- | --- | --- | --- | --- |
| [01-route-review-1440x900-light.png](../../../apps/web/playwright-report/p3-w2-exit-gate/retake/01-route-review-1440x900-light.png) | 开京阪单腿并点『记录本次乘车』 | zh-CN | 起终实站、频率、报价、确认按钮同屏 | 淀屋桥→祇园四条、¥490、38 段与 12 分班距可读，确认键完整。 |
| [01-route-review-1440x900-dark.png](../../../apps/web/playwright-report/p3-w2-exit-gate/retake/01-route-review-1440x900-dark.png) | 开京阪单腿并点『记录本次乘车』 | zh-CN | 起终实站、频率、报价、确认按钮同屏 | 深色标签、490 与确认键对比清楚，区隔与起终站可读。 |
| [02-atlas-partial-1440x900-light.png](../../../apps/web/playwright-report/p3-w2-exit-gate/retake/02-atlas-partial-1440x900-light.png) | 保存后打开京阪本线足迹 | zh-CN | 已乘亮，未乘灰，范围分母正确 | 朱红轨迹与浅灰底线分离，38/39、48.6/49.3 km 及按钮均在画内。 |
| [02-atlas-partial-1440x900-dark.png](../../../apps/web/playwright-report/p3-w2-exit-gate/retake/02-atlas-partial-1440x900-dark.png) | 保存后打开京阪本线足迹 | zh-CN | 已乘亮，未乘灰，范围分母正确 | 暖橙轨迹可沿线追踪，其他线退暗，范围数字和控件完整。 |
| [03-dual-coverage-1440x900-light.png](../../../apps/web/playwright-report/p3-w2-exit-gate/retake/03-dual-coverage-1440x900-light.png) | 返回 Journey 查看同一趟实乘 | zh-CN | 段数与已知公里分别呈现 | 38/908 与 48.6/492.5 km 同屏，593 个未知段的说明可读。 |
| [03-dual-coverage-1440x900-dark.png](../../../apps/web/playwright-report/p3-w2-exit-gate/retake/03-dual-coverage-1440x900-dark.png) | 返回 Journey 查看同一趟实乘 | zh-CN | 段数与已知公里分别呈现 | 4.2%、9.9% 与未完乘、未知公里说明均有足够对比。 |
| [04-atlas-municipalities-1440x900-light.png](../../../apps/web/playwright-report/p3-w2-exit-gate/retake/04-atlas-municipalities-1440x900-light.png) | 切到市区町村边界 | zh-CN | 仅实访行政区有证据 | 两端行政区有填色，27128 与 26105、日期和来源按钮完整。 |
| [04-atlas-municipalities-1440x900-dark.png](../../../apps/web/playwright-report/p3-w2-exit-gate/retake/04-atlas-municipalities-1440x900-dark.png) | 切到市区町村边界 | zh-CN | 仅实访行政区有证据 | 灰色区界与实访描边可区分，右栏两地与日期清晰。 |
| [05-rolling-stock-1440x900-light.png](../../../apps/web/playwright-report/p3-w2-exit-gate/retake/05-rolling-stock-1440x900-light.png) | 车辆图鉴选 JR 西日本 225 系 | zh-CN | 完整车型、涂装与档位 | 浅底见银灰车体、蓝带和车头，High 1212△、四档操作可见。 |
| [05-rolling-stock-1440x900-dark.png](../../../apps/web/playwright-report/p3-w2-exit-gate/retake/05-rolling-stock-1440x900-dark.png) | 车辆图鉴选 JR 西日本 225 系 | zh-CN | 完整车型、涂装与档位 | 暗底仍能区分车体银灰、窗带、车头与车顶轮廓。 |
| [06-ticket-jnr-seiji-1440x900-light.png](../../../apps/web/playwright-report/p3-w2-exit-gate/retake/06-ticket-jnr-seiji-1440x900-light.png) | 收存并查看青磁纹详情 | zh-CN | 实站名、日期、固定水印完整 | 青磁底纹、起终站及底栏水印完整，日期为 2026-12-05。 |
| [06-ticket-jnr-seiji-1440x900-dark.png](../../../apps/web/playwright-report/p3-w2-exit-gate/retake/06-ticket-jnr-seiji-1440x900-dark.png) | 收存并查看青磁纹详情 | zh-CN | 实站名、日期、固定水印完整 | 青磁票仍保留原色，双框、日期和底栏白字可见。 |
| [07-ticket-showa-b-ticket-1440x900-light.png](../../../apps/web/playwright-report/p3-w2-exit-gate/retake/07-ticket-showa-b-ticket-1440x900-light.png) | 收存并查看昭和 B 型详情 | zh-CN | 剪口、实站名和无效声明 | 和纸、右侧钳口、实站名与底栏水印均可辨。 |
| [07-ticket-showa-b-ticket-1440x900-dark.png](../../../apps/web/playwright-report/p3-w2-exit-gate/retake/07-ticket-showa-b-ticket-1440x900-dark.png) | 收存并查看昭和 B 型详情 | zh-CN | 剪口、实站名和无效声明 | 深底未吞掉剪口边缘，两站名和底栏完整。 |
| [08-ticket-kansai-maroon-1440x900-light.png](../../../apps/web/playwright-report/p3-w2-exit-gate/retake/08-ticket-kansai-maroon-1440x900-light.png) | 收存并查看栗色典藏卡详情 | zh-CN | 金边、实站名和无效声明 | 栗色金边与票面分清，两站、日期和水印无切边。 |
| [08-ticket-kansai-maroon-1440x900-dark.png](../../../apps/web/playwright-report/p3-w2-exit-gate/retake/08-ticket-kansai-maroon-1440x900-dark.png) | 收存并查看栗色典藏卡详情 | zh-CN | 金边、实站名和无效声明 | 深色外栏与栗色票面分层，金边和硬水印可见。 |
| [09-album-1440x900-light.png](../../../apps/web/playwright-report/p3-w2-exit-gate/retake/09-album-1440x900-light.png) | 返回收藏册并对准栗色票 | zh-CN | 可区分收藏条目与票面 | 栗色卡整张入框，水印与详情入口能区分。 |
| [09-album-1440x900-dark.png](../../../apps/web/playwright-report/p3-w2-exit-gate/retake/09-album-1440x900-dark.png) | 返回收藏册并对准栗色票 | zh-CN | 可区分收藏条目与票面 | 栗色卡轮廓、金线、站名与底栏水印保留。 |
| [10-poster-1440x900-light.png](../../../apps/web/playwright-report/p3-w2-exit-gate/retake/10-poster-1440x900-light.png) | 从青磁票打开旅程长图 | zh-CN | 整张预览可入框并显示双水印 | 票面、站点轨迹、统计和外层底栏全部入框，细字以下载原图核对。 |
| [10-poster-1440x900-dark.png](../../../apps/web/playwright-report/p3-w2-exit-gate/retake/10-poster-1440x900-dark.png) | 从青磁票打开旅程长图 | zh-CN | 整张预览可入框并显示双水印 | 深色长图的亮票面和深色统计区可区分，两条水印入框。 |
| [11-mobile-manual-390x844-light.png](../../../apps/web/playwright-report/p3-w2-exit-gate/retake/11-mobile-manual-390x844-light.png) | 近铁奈良→尼崎缺段，进入手动补录并选近铁奈良线一段 | zh-CN | 回显实际选段和应用按钮 | 新大宫→近铁奈良、1.7 km 与『应用补录区段』可读。 |
| [11-mobile-manual-390x844-dark.png](../../../apps/web/playwright-report/p3-w2-exit-gate/retake/11-mobile-manual-390x844-dark.png) | 近铁奈良→尼崎缺段，进入手动补录并选近铁奈良线一段 | zh-CN | 回显实际选段和应用按钮 | 深色选段回显和应用键对比清楚，无横溢。 |
| [12-mobile-footprint-390x844-light.png](../../../apps/web/playwright-report/p3-w2-exit-gate/retake/12-mobile-footprint-390x844-light.png) | 保存补段，回足迹并筛选近铁奈良线 | zh-CN | 该线仅实际补录的一段点亮 | 右侧只见一段朱红，其他线路为灰；选择器与图例完整。 |
| [12-mobile-footprint-390x844-dark.png](../../../apps/web/playwright-report/p3-w2-exit-gate/retake/12-mobile-footprint-390x844-dark.png) | 保存补段，回足迹并筛选近铁奈良线 | zh-CN | 该线仅实际补录的一段点亮 | 右侧暖橙短线清晰，范围外京阪轨迹已退为背景。 |
| [13-mobile-ticket-390x844-light.png](../../../apps/web/playwright-report/p3-w2-exit-gate/retake/13-mobile-ticket-390x844-light.png) | 从手机视口打开栗色典藏卡 | zh-CN | 票面可完整阅读和滚动 | 缩窄后边框、实站、日期和底栏仍在画内。 |
| [13-mobile-ticket-390x844-dark.png](../../../apps/web/playwright-report/p3-w2-exit-gate/retake/13-mobile-ticket-390x844-dark.png) | 从手机视口打开栗色典藏卡 | zh-CN | 票面可完整阅读和滚动 | 深底与票卡边界清楚，白色水印可辨，无横溢。 |
| [14-mobile-fallback-390x844-light.png](../../../apps/web/playwright-report/p3-w2-exit-gate/retake/14-mobile-fallback-390x844-light.png) | 第一标签页占用 OPFS 时新开第二标签页 | zh-CN | 说明原因并仍可下载 | 占用说明完整，三个备份按钮同屏，接下方探针。 |
| [14-mobile-fallback-390x844-dark.png](../../../apps/web/playwright-report/p3-w2-exit-gate/retake/14-mobile-fallback-390x844-dark.png) | 第一标签页占用 OPFS 时新开第二标签页 | zh-CN | 说明原因并仍可下载 | 占用/离开风险文字与三格式下载按钮对比清楚，焦点框可见。 |

首轮 `round-1/` 保留原图。02 的统计标题靠滚动边缘，10 的长图上下截断，12 的深色点亮偏弱。中间轮 `round-2/` 修正了范围缩放、深浅色和长图全览，并把 11 改为真实缺段的补录场景。最终 `retake/` 固定该场景，02 的标题和控件入框，12 只显示筛选线路的亮段。11、13、14 的票面、操作按钮或回退提示完整可读，相邻滚动内容可继续浏览。

| 正式下载物 | PNG 像素 | 目视结果 |
| --- | --- | --- |
| `ticket-jnr-seiji.png` / `.svg` | 1720×920 | 青磁双框、实站、日期与白字水印完整。 |
| `ticket-showa-b-ticket.png` / `.svg` | 1720×880 | 右侧钳口完整，站名没有碰到剪口，深底水印清楚。 |
| `ticket-kansai-maroon.png` / `.svg` | 1720×1000 | 栗色金框、站名、日期、底栏水印保留。 |
| `journey-poster.png` / `.svg` | 2160×2760 | 整张打开后见内票与最下方双水印；两端实站、站点证据、38/908、48.6/492.5 km 与未知公里说明完整。中间站沿用 S2 的缩写 ID。 |

## 4. Contract Requests

- 第 86 条的正式区域名接线需运营商规则计算提供针对具体乘车的资料引用、中心站营业公里和除外条件证明。仅凭当前关西 Route 方案及已保存的区段公里无法得出这些事实，本单使用已验的实站名回退。
- Ticket Museum 的海报中间站当前将 slug 截为 14 字符，若干同前缀站会显示相同的缩写。建议由 S2 包的新输入契约接收可信的本地站名及原 ID，固定导出入口继续负责水印与禁码。本单传入真实站点顺序，起终站全名可读。
- 试验性拦截 SQLite Worker 的底层 COMMIT 成功响应，驱动随后尝试回滚并关闭连接，导致同连接不能导出。未将该故障算作通过。底层事务结果不确定时的重连恢复需 LocalDbDriver 提供明确状态。应用层回执丢失的同载荷重试已在真实 SQLite WASM 验证。

## 5. Open-Source & Honesty Self-Check

- [x] 提交范围内没有密钥、令牌、`.env`、受限 raw 或验收下载。
- [x] 里程、站名和车次来自正式目录或用户确认，缺证据保留 `null` 或实站名。Playwright 操作为验收记录，合成探针不计入个人足迹。
- [x] 三票及长图的下载路径保持固定水印与禁码。视觉轮次及实际下载存放在忽略目录。
- [x] 每个里程碑末尾保留指定 Gemini 共同作者署名。

## 6. Resume Instructions

总控在本地核对交接 SHA、写区和证据后，可用同一套 PowerShell 命令独立复跑。当前工作树交由总控核验与合入。
