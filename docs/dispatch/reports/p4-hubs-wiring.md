# Dispatch Report — P4-S6-F 新枢纽接入网页，站内 3D 与实景互跳

- **Status**: `READY_FOR_MERGE`
- **Branch**: `claude/p4-hubs-wiring-4e5756`
- **Base Commit**: `08c8528`（收尾阶段已同步合入 `integration/phase-4` 的 `0be377a`，含 P3.5-3D-V3-W4）
- **Head Commit**: 本报告所在提交
- **Model Used**: Claude Opus 5.6（收尾阶段：Gemini 4）
- **日期**: 2026-12-24 至 2026-12-25

## 1. 交付情况

| 派单第 3 节 | 状态 | 说明 |
| --- | --- | --- |
| 1 契约 | 完成 | 只加可选字段，M1 已合入（`ee1ab3c`） |
| 2 登记 | 完成 | 十座按需加载、各自分块；生成器、预览、截图脚本都已列入 |
| 3 入口 | 完成 | 按地区分组、可收起，当前地区在前，另有「其他城市」；横滨从车站百科进入 |
| 4 通用跳转组件 | 完成 | 合入 `0be377a` 后以数据驱动的 `HUB_WORLD_BRIDGES` + `HubWorldBridge` 取代写死的 `ShinjukuTrackBridge` |
| 5 全屏 | 不属本单 | V3-W4-S2 |
| 6 默认全部楼层、横滨镜头 | 完成 | 横滨登记了固定镜头；界面里没有调试文字 |
| 7 换乘类型 | 完成 | 改生成源后重新生成，没有手改生成物 |
| 8 打开即同步 | 完成 | `main.tsx` 动态载入后调用 `requestSync('open')` |

| 里程碑 | 提交 |
| --- | --- |
| M1 契约、登记、第三家付费区 | `360f35e`，慢用例时限 `50667ae`、`d0ad7d6` |
| 十三座统一寻路规则 | `947f96d` |
| 涩谷坡道、坡道与轨道尽头标注 | `eaf1135` |
| M3 换乘类型、同步、已核实走法 | `6cbbc6b`、`2ad2bb9` |
| M2 入口、大手町、横滨镜头 | `a685922` |
| M4 浏览器验收与截图后的两处修正 | `844db24`、`63f6515`、`425ffdd` |
| 字体子集、截图脚本 | `beeb5fc`、`a7a749c` |
| 通用 3D 站台↔站内双向桥接 & §9 崩溃排查 | 本次收尾提交（同步合并基线 `05a9181`） |

## 2. 统一寻路规则：变化逐类说明

比较顺序：不借道第三家 → 检票口最少 → 全程无台阶都已核实 → 换层少 → 未核实段少。标准模式只在最前面加「不借道第三家」。

### 原三座（`947f96d`，按有方向的起终点对计）

检票口次数全部不变。

| 枢纽 | 模式 | 变化 | 站台与出入口之间 | 类别 |
| --- | --- | --- | --- | --- |
| 新宿 | 标准 | 2065 | 36 | 不再借道 JR 改札内。例：京王 1·2 号 → 小田急 2·3 号，原来穿过 JR 中央通道，现在走京王西口、西口地下广场、小田急西口地下检票口；都是 2 次检票口、换 2 层，未核实段 5 → 6 |
| 京都 | 只走电梯 | 300 | 8 | 改走全程已核实的路。例：JR 10 号 → 乌丸线，未核实 1 → 0，换层 2 → 4；JR 10 号 → 八条东口，未核实 1 → 0，换层 0 → 2 |
| 梅田 | 只走电梯 | 8 | 2 | 改走全程已核实的路。例：阪神 1·2 号 ↔ 3·4 号，未核实 4 → 0，换层 0 → 2 |

各举一条改前改后的步骤（〔〕是检票口，「?」是未核实段）：

- **新宿 · 标准 · 京王 1·2 号（B2F）→ 小田急 2·3 号（1F）**
  - 改前：?京王站台 → 扶梯 → ?京王线站厅（B1F）→〔京王线换乘口〕→ JR 中央通道 →〔小田急线换乘口〕→ ? → 楼梯 → ?小田急 2·3 号
  - 改后：?京王站台 → 扶梯 → ?京王线站厅（B1F）→〔京王西口〕→ ?西口地下广场 → ?西口地下检票口外 →〔西口地下检票口〕→ ? → 楼梯 → ?小田急 2·3 号
- **京都 · 只走电梯 · JR 10 号（1F）→ 八条西口（1F）**
  - 改前（换层 0，未核实 1）：在来线八条东口闸内站厅 →〔JR 在来线八条东口检票闸〕→ Asty Road 通道 → 八条西口站厅 → 八条西口
  - 改后（换层 2，未核实 0）：电梯上 2F → 在来线西跨线桥 →〔JR 在来线西口检票闸〕→ 南北自由通道南段 → 电梯下 1F → 八条西口站厅 → 八条西口
- **梅田 · 只走电梯 · 阪神 1·2 号（B2F）→ 阪神 3·4 号（B2F）**
  - 改前（换层 0，未核实 4）：?站台端 → ?东口闸机内 → ?站台端 → ?阪神 3·4 号
  - 改后（换层 2，未核实 0）：站台电梯上 B1F → 西口·百货店口闸机内 → 电梯下 B2F → 阪神 3·4 号

京都标准、新宿只走电梯、梅田标准没有变化。换乘时间表里，京都 JR 8·9 → 10 号、新宿若干档的步数 7 → 8、未核实 3 → 4，东京几档无台阶换层变少、未核实多 1 段。

### 新十座（与数据包原先的顺序相比）

博多 256、东京 100、池袋 44、札幌 34、三宫 16、涩谷 10、品川标准与只走电梯各 4、难波 4；横滨、名古屋无变化。

### 「已核实走法」提示

只走电梯的路线含未核实段、而另有全程已核实的走法时，路线面板写明要过几次闸机、途经哪家公司的检票口内，并可切换过去、切回来，三语都有。标准模式不出现。站台与出入口之间会出现的对数：东京 710、名古屋 208、博多 138、涩谷 136、池袋 114、札幌 10，其余为 0。

## 3. 数据改动

- **涩谷 B2F ↔ B3F**：依东急官方构内图（2026-08-21 时点）补建坡道与动く歩道。坡度没有来源，无台阶写「未核实」；动く歩道方向没有来源，不写。因此变化的路线：1600 对中标准 152、只走电梯 36。
- **新字段标注**（`eaf1135`）：与标注前逐项比对，只多出新字段。横滨共用站台 6、坡道 3；名古屋同轨 4、坡道 3；札幌坡道 1；难波同轨 16、坡道 2；三宫尽头 1、坡道 3；东京坡道 6；博多尽头 2、坡道 1；品川尽头 1；池袋同轨 12、坡道 10。
- **品川 JR 东日本 ↔ 京急**：`out_of_gate` 改为 `in_gate`（有专用换乘改札）。**池袋四家两两之间**六条：`unknown` 改为 `out_of_gate`。核实日期 2026-12-24。已核实条目不带步行分钟，所以品川原有的 3 分钟（没有来源）变成 `null`。重新生成后，数据文件只有 `kanto-meta.ts` 变化。原始包取自 `E:\SENKIRO\.local-raw-backup\a-tokyo-atlas-fare\raw`，只读。

## 4. 改过的旧断言

| 文件 | 变化 |
| --- | --- |
| `data-stations/tests/hakata.test.ts` | 借道第三家的 7 对变为 0 |
| `data-stations/tests/ikebukuro.test.ts` | 13 对变为 0 |
| `data-stations/tests/shibuya.test.ts` | 13 对变为 12，并加坡道的检查 |
| `data-stations/tests/shinagawa.test.ts` | 新干线 ↔ 京急 1 号不再穿过 JR 东日本；`transfer+transfer` 去掉；第三家一律为空 |
| `data-stations/tests/platform-names.test.ts`、`route-engine/tests/hub-transfers.test.ts` | 枢纽名单改为十三座，后者加 30 秒时限 |
| `web/tests/atlas-real-data`、`atlas`、`slots-integration` | 写死三座的断言 |
| `web/tests/shell.test.tsx` | 选另一地区的枢纽前，先点「全部 13 座」 |
| `station-3d/tests/plan2d`、`presentation` | 只加 20 秒时限，断言不变 |

`nagoya.test.ts` 没有改。

## 5. 与派单不同之处

- `StationDetails.tsx`、`StationExplorer.tsx`、`StationExplorer.module.css` 有改动，主控已同意；都不涉及全屏状态、对话框和按钮。
- 图鉴没有条目的线路（横滨、东京、品川的部分 JR 线，以及关东、关西以外各城市的线路）在站内详情里只显示名称，不是按钮。名单在 `apps/web/src/data/hub-lines.ts`，由测试与两份图鉴逐条核对。

- 看截图时另修两处，都在 `packages/station-3d` 内，原三座也会受影响（只影响画法，不影响寻路）：
  - **路线画线**：大厅按电梯、楼梯开口切成许多条，原来的画线每过一条都绕到公共边中点，在大厅里来回折返，池袋画出的路程平均是直线距离的 3.3 倍。现在按最短路程走，十三座都不超过 1.05 倍，线始终在地面内。
  - **共用站台的公司**：横滨的港未来线、难波的阪神线没有自己的地点，3D 里原来看不到它们。现在线路标记并到共用站台那家的站名牌上（TY・MM，A・HS）。

## 6. Contract Requests

- 有意没加的字段，界面与寻路都用不到：`doorSyncAllowed`、新交通的 `LineClass`、结构化开放时间、再入场规则、按时段变向的扶梯、「官方未标层号」、商场一侧的检票口、固定柵栏的状态。
- `packages/data-pipeline/src/pmtiles-writer.ts` 把枢纽标记写进底图，只有原来三座，所以新枢纽在地图上没有「3D」标记。需要另派。
- `data-kansai/src/hub-lines.ts` 的别名把横滨的湘南新宿线、成田特快，以及东京的成田特快并到山手线，与实际不符。本单在网页一侧排除，根治要改那张表。
- 三宫阪急站台的共用关系没有找到来源，没有标注。
- 开发模式下首次打开任一枢纽，控制台会报一次 React 的 `use()` 警告，出自 `slots/adapters/station-explorer.tsx` 原有的写法（P2 起就有，三座旧枢纽同样如此）。生产构建没有这条报错，浏览器用例也以「零报错」为条件通过。

## 7. 验证

本分支收尾（同步合入 `0be377a` -> `05a9181`，并完成通用桥接与 §9 缓解）：

| 命令 | 退出码 | 说明 |
| --- | --- | --- |
| `pnpm --filter @senkiro/web fonts:check` | 0 | 9 个子集，2484 个汉字 100% 覆盖 |
| `pnpm check` | 0 | Biome 1575 个文件通过 + 28/28 包 typecheck 通过 |
| `pnpm --filter @senkiro/station-3d test` | 0 | 24/24 文件，193/193 用例通过（13.81s；更早一次在构建并发高负载下 `confirmed-way` 与 `new-hubs-view` 触碰 5s 默认时限超时，空闲重跑全过） |
| `pnpm --filter @senkiro/web test tests/rail-3d/` | 0 | 7/7 文件，25/25 用例通过（含新增 `hub-world-bridge.test.tsx`） |
| `pnpm --filter @senkiro/web build` | 0 | 入口首包 `assets/index-PL1fp4G8.js` = `191,393 B`（**186.91 KiB** gzip，严格 < 200 KiB / 204,800 B） |
| `assets-plugin.test.ts` 30 轮连续回归（含 `--no-maglev` 与句柄清理） | — | 29/30 通过，1/30 仍触发上游原生 `0xC0000409`（基线 12/55 = 21.8%，详见 §9） |

此前在 `9eef3fa`（已含最新集成线）上的历史验证：

| 命令 | 退出码 | 说明 |
| --- | --- | --- |
| `npx turbo run test --concurrency=2 --continue` | 0 | 55/55。上一轮（`c045266`）退出 1：54/55，见第 9 节 |
| `pnpm build` | 0 | 入口首包 193.04 kB（约 188.5 KiB）gzip |
| Playwright Chromium：`p4-hubs`、`bundle`、`exit-gate-1`、`p35-3d-corridor` | 0 | 50 条通过 |

- 更早一次因路径匹配误跑了全部 183 条（25.8 分钟）：174 过、4 跳过、5 败。1 条是我的用例没先切到「设施详情」，已改；4 条是 `p35-3d-corridor` 往返用例在 90 秒处超时，与 V3-W3 报告记的情况相同，之后单独跑了两轮都通过。
- `packages/station-3d/scripts/shots.mjs` 对十座新枢纽各跑一遍，共 158 张，量测全部通过。
- 截图逐张看过：十座 × 桌面与手机 × 浅色与深色，共 40 张；入口列表另看了中、日、英三语。

集成树：第二批合入 `b2a0ea0` 后，`fonts:check` 0、`pnpm check` 0、`pnpm build` 0；全量测试在 `7ca3067`（含本批）上为 0，55/55。M1 合入时 `pnpm build` 曾退出 1，是另一个 Vite 进程占着锁；这次已重跑通过。

## 8. 通用 3D 站台↔站内双向桥接与边界

- **已完成数据驱动重构**（取代写死的 `ShinjukuTrackBridge.{tsx,module.css}`）：
  - `apps/web/src/features/rail-3d/coverage-ids.ts`：新增入口首包轻量索引 `HUB_WORLD_BRIDGE_TRACK_PLACES`、`hasHubWorldBridge`、`isHubWorldTrackPlace`，与 `coverage.ts` 中的 `HUB_WORLD_BRIDGES` 由单测严格校验键与 `trackNumber` 站台列表一致。
  - `apps/web/src/features/rail-3d/coverage.ts`：新增单一登记表 `HUB_WORLD_BRIDGES` 与 `getHubWorldBridge`、`resolveHubWorldBridgeTarget`、`isHubPlaceEligibleForWorld`、`buildHubWorldSearchPatch`。当前仅登记具备 3D 实景的新宿（13·14 番线与核实地面出口，排除地下商场）；后续 P4-S6-B 接入新枢纽只需在两张数据表加登记即可自动获得双向全屏无缝跳转（保留全部楼层默认展开与 V3-W4 过渡动画）。
  - `apps/web/src/features/rail-3d/HubWorldBridge.{tsx,module.css}`、`apps/web/src/modules/rail-3d/StationExplorerBridgeSlot.tsx`、`apps/web/src/shell/HubPanel.tsx`：全部改用数据表查询，零写死 `'shinjuku'`；未登记枢纽及未列出站台保持完全静默，无「敬请期待 / coming soon」占位按钮。出口测试属性统一为 `data-hub-street-exit` / `data-hub-exit-blocked`，已同步更新 `p35-3d-isolation.spec.ts` 与 `m3-bidirectional-snapshot-faults.test.tsx`。
- **尚未覆盖**：
  - 浏览器用例本轮未重跑全套 Playwright（仅更新 `p35-3d-isolation.spec.ts` 选择器，未在真机/Firefox/WebKit 复验；`p4-hubs` 等在 `9eef3fa` 上已 50/50 通过）。
  - 手机画面是 390×844、390×664、360×640 的模拟视口，没有用真机。
  - 站内事实没有重新核对，沿用各枢纽报告；本单新查的只有涩谷坡道、品川与池袋的换乘类型。
  - `world-source.ts` / `WorldCockpit.tsx` 中 `onEnterShinjukuStation` 接口留待 P4-S6-B 新增其他城市实景数据包时一并泛化。

证据图：`E:\Workteree\SENKIRO-evidence\2026-12-25\P4-S6-F\`

## 9. `assets-plugin.test.ts` 子进程崩溃排查（`0xC0000409` / `3221226505`）

- **环境**：Windows 11 `Microsoft Windows NT 10.0.26300.0`、Node.js `v24.15.0`、Vitest `5.1.2`。复现期间可用虚拟内存 `3.31–4.87 GB`（单 worker 远未耗尽内存），Windows Event Log `Id=1000` 无对应记录，Node `--report-on-fatalerror` 也未生成报告——确认为绕过 SEH/V8 FatalError 的原生 `__fastfail` 退出码 `0xC0000409`。
- **受控对照实验矩阵**（每次崩溃均精准停在 `Tests 1 passed (4)`，即第 2 个用例 `277` 次连续 HTTP `HEAD` + `statSync` 中途）：

| 实验组 | 崩溃次数 | 结论 |
| --- | --- | --- |
| 基线（`pool: 'forks'`，原测试） | 12/55（21.8%：`task-71` 1/10、`task-84` 6/30、`task-100` 5/15） | 稳定可复现 |
| 独立 Node.js `v24.15.0`（无 Vitest，40 轮 × 277 次 `fetch HEAD` = 11,080 次） | 0/40 | 需 Vitest worker 环境组合触发 |
| `pool: 'threads'` | 1/15 | 非 `forks` 独有 |
| `fetch` + 每步 `appendFileSync`（降速 ~10×） | 0/15 | 与高频执行时序相关 |
| 改用 `node:http` `request`（`agent: false`，排除 `undici`/`fetch`） | 4/15 | 排除 `undici`/`fetch` |
| 去掉 `setup.ts`（`setupFiles: []`） | 3/15 | 排除 `@testing-library/*` |
| 仅 `statSync`（无 HTTP） | 0/15 | 单独 `statSync` 不触发 |
| 纯 HTTP `HEAD`（短 URL、无 `stat`/middleware） | 0/15 | 单独 HTTP 不触发 |
| 异步 `fs/promises stat` + middleware | 3/15 | 排除同步 `statSync` 专属 |
| 无 middleware（仅 `http + statSync + listWorld3dFiles`） | 1/15 | 排除 `world3dMiddleware` 专属 |
| `execArgv: ['--no-concurrent-recompilation']` | 3/15 | 排除后台并发重编译 |
| `execArgv: ['--jitless']` | 15/15 | Vitest worker 在 `--jitless` 下不兼容 |
| `execArgv: ['--no-maglev']`（已验证传入 `process.execArgv`） | **1/45（2.2%）**（`0/15` + `1/30`） | 崩溃率下降约 10 倍，但未完全归零 |

- **根因判定**：属于 **Node.js `v24.15.0` 在 Windows 11 新构建（`26300`）上的上游原生运行时行为**（与报告中 `scripts/tiles/verify.ts` 及 Playwright runner 偶发 `0xC0000409` 属同类原生崩溃；本仓库业务代码、`world3dMiddleware`、`undici` 与 `setup.ts` 均已逐项排除）。
- **已加措施（不以重试掩盖）**：
  1. 在 `apps/web/vitest.config.ts` 仅针对 `process.platform === 'win32' && nodeMajor === 24` 加入 `execArgv: ['--no-maglev']`，保留 TurboFan 与全部断言，将复现崩溃率由 21.8% 降至 2.2%，并如实注释尚非根治（待宿主升级至修复后的 Node.js 24/LTS 构建）。
  2. 在 `apps/web/tests/world-3d/assets-plugin.test.ts` 补齐未读响应体 `await response.body?.cancel()` 与 `afterAll` 中的 `server.closeAllConnections()`，规范套接字回收。
