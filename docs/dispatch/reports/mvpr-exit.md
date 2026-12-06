# Dispatch Report — P3.5-W2 · 整合导航与全页体验（mvpr-exit）

- **Status**: `READY_FOR_MERGE`（附两项待总控裁定：§4 跨区测试提交、§4 契约冻结）
- **Branch**: `feat/mvpr-exit`
- **Base Commit**: `5be1637b48fb471add3e060b0e245aab6cfdf20a`（W2 放行提交），开工后快进到集成线 `8ff2c3f05fb7ab2e6c6f770b5050be1f7091bfc8`（其后两笔只有总控文档与 ops-viz）
- **Head Commit**: 代码与测试最后一笔 `c2852a8ee97065a838b0817d9ef6be4c3c036e77`；本报告提交在其上，完整 HEAD 见总控回执
- **Model Used**: Claude Opus 5.5（启动词写 Codex；按 HANDOFF_PROTOCOL §2 第 5 条按实际执行者署名，Morii 2026-12-06 在本窗口确认“署 Claude”，见 §1）

## 0. 开工基线

| 项目 | 实测 |
|---|---|
| 路径 | `E:\Workteree\SENKIRO\mvpr-exit`，`git worktree list` 登记为 `[feat/mvpr-exit]` |
| 分支 / HEAD | `feat/mvpr-exit` @ `5be1637`，工作区干净 |
| 集成线 | `integration/phase-3.5` @ `8ff2c3f`，比 `5be1637` 多 `1f1316f`（总控读数）、`8ff2c3f`（workflow atlas），`git merge --ff-only` 快进，无业务代码 |
| 上游合入 | W0-S3 `6c7224d`、W1-S1 `b413d4d`、W1-S2 `e7e3c5f`、W1-S3 `1adb02d`、W1-S4 `d9afcee`、W1-S5 `9f6358c`（W0-S1 `2e0f089`、W0-S2 `f0f5632` 为研究单） |

## 1. Owned Paths Check

- 写区内：`apps/web/src/{app,shell,modules,i18n}/**`、`apps/web/src/features/journey/{WebJourneyViews.tsx,web-journey-session.ts,web-journey-state.ts}`、`apps/web/tests/{e2e,mvpr-exit}/**`、本报告。
- **写区外（单独一笔 `3796ea0`，交总控裁定）**：`apps/web/tests/{render-app.tsx,shell.test.tsx,route-planner.test.tsx,route-results.test.tsx}`。只把 Route / Journey / Profile 的查找从 `dialog` 改为整页 `main`，导航断言改为三项，旧 `module=tickets` 用例改读 Route 内的种子查询区，`renderApp` 按名称等待 Dock 导航；未删除行为断言。若不收，这 4 个文件的 35 项旧断言会在全仓 `pnpm test` 中失败。
- 未改 `packages/**`、共享契约、SQLite、其他单元 `features/**` 业务代码；只引用（不改）`AtlasMapView`、`RoutePlanner` 的 `MapSurface` 注入口、`TicketsCalculator`、`resolveVehicleChoices`。
- `git diff --name-only 8ff2c3f...HEAD`：35 个文件（报告提交后 36 个），提交清单见 §11。
- 署名：每笔提交只有 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`，已用 `git log -1 --format=%(trailers)` 逐笔核对。

## 2. S0 清点

### 2.1 上游可挂载入口

| 上游 | 合入 / 候选 | 正式入口（W2 挂载后） | 返回行为 | 对应原图 |
|---|---|---|---|---|
| W0-S3 站内 3D | `6c7224d` / `4202a5c` | Atlas 枢纽卡与复合体「进入 3D」打开右侧枢纽面板；Route 方案「站内换乘」预填 `hub/hubFrom/hubTo`；面板内「全屏探索车站」 | 全屏 Esc 回原楼层、镜位、入口焦点（本单实测焦点回到「全屏探索车站」，面板保留）；关面板清 `hub*`，Route 保留 `plan` | 图 5 |
| W1-S1 地图 | `b413d4d` / `1211e84` | Atlas 主图（仅 Atlas 挂载）；Route 选端点地图由壳注入 `ShellRouteMapSurface`，`onPick` 与多命中 `onChoose` 都转为 Route 候选 | 选站取消或 Esc 由 Route 关闭，焦点回「从地图选起点/终点」；URL 不变 | 图 1–3、7–9 |
| W1-S2 规划与票价 | `e7e3c5f` / `3926a6b` | `?module=route` 整页；方案内「票价计算器」；旧 `module=tickets` 落到 Route 并展开种子普通运价查询 | 浏览器后退回上一页（Atlas 时恢复站条目和地图）；方案深链保留 `plan` | 图 10 |
| W1-S3 乘车录入 | `1adb02d` / `9595b4e` | Journey「实乘记录」；Atlas 站条目「记录在这里上车的乘车 · 线名」；足迹「手动记录区段」；Route「记录本次乘车」 | 保存后留在 Journey 记录列表；后退逐级回到来源页 | 图 11 |
| W1-S4 票册 | `d9afcee` / `c4b03a4` | Journey「纪念票收藏册」(`view=museum`)；旧 `/ticket-museum`、`module=tickets&view=museum` | 分区为 URL 视图，可直达、刷新、前进后退 | 图 12–14 |
| W1-S5 车型 | `9f6358c` / `fd5537d` | Journey「车辆图鉴」(`view=vehicles&vehicle=`)；旧 `/vehicles?vehicle=` | 同上；详情内「返回图鉴列表」由 W1-S5 自管 | 图 16 |

### 2.2 页面与 URL 对照（当前 → 目标，旧链接实测）

| 旧 / 当前 URL | 目标页面 | 保留参数 | 证据 |
|---|---|---|---|
| `/?module=tickets&from=&to=&date=&ticket=` | Route 整页，顶部展开以链接站点、日期报价的普通运价查询，可「知道了」收起 | `from/to/date/ticket/lang/theme/region` | `navigation.test.tsx`、`route-results.test.tsx` 5 项、E2E `route.spec` 旧直链、`exit-gate-2` 旧 Tickets 链接 |
| `/?module=tickets&view=museum`、`/ticket-museum` | `?module=journey&view=museum` | 主题、语言 | `navigation.test.tsx` |
| `/?view=footprint`（Atlas 默认模块省略）、`/?module=atlas&view=footprint`、`/atlas?view=footprint&line=` | `?module=journey&view=footprint` | `line` 等 | `navigation.test.tsx`、E2E Gate 3 移动用例 |
| `/vehicles?vehicle=<id>` | `?module=journey&view=vehicles&vehicle=<id>` | `vehicle` | `navigation.test.tsx`、E2E Gate 3 数据用例 |
| `/tickets`、`/fares`、`/record`、`/footprint`、`/museum` | 对应 Route / Journey 视图 | 全部 | 路径别名重定向 |
| `?module=profile` | Profile 整页（入口移到「显示设置」） | — | `shell.test.tsx` |

地址栏只改写旧链接（`module=tickets`、Atlas 足迹），其他 URL 原样保留（`e7c8bbb`）。前进 / 后退：Atlas 站条目 → Journey 录入 → 记录列表 → 足迹，三次后退回到 Atlas 大阪站条目，地图重新挂载，站条目与动作区都在（浏览器面板实测，§5.2）。

### 2.3 放行节六项未结事项

1. **票册持久化契约（停下待冻结）**：见 §4 CR-1。本单未改契约和 SQLite，正式页仍不保存券面，按 W1-S4 报告提示回退到 `templateId` 显示。
2. **录入接线**：`createRideEntryDependencies(routeService)`（`web-journey-session.ts`）带 `supportsMixedDates: true`；`quote` 走正式 Route Worker，按实际区段 `actualSegmentIds` 报普通纸票运价，仅 `OK` 返回有据金额，其余返回 `null`；`vehicleCandidates` 走 W1-S5 `resolveVehicleChoices`，W0 服务键映射到台账规则，并按投入日期过滤；`products` 返回空（机场子集无已核实服务模式，不列席别）。复验：A-X02/关空快速与 HARUKA 候选分开、271 无目录 ID 不出候选、2015 年乘车日只剩 225、非 OK 报价无金额（`ride-entry-wiring.test.ts` 6 项）；浏览器面板正式页大阪→京都 JR 京都线报 ¥580，分项与 5 个来源可读，采用报价后保存，OPFS 刷新后仍在。A-X04（旧 HARUKA 范围）由 `routeServiceId: null` 保证不拿京都线 HARUKA 报机场线，跨社合计不分摊、重复附加费仍以 W1-S2 / W1-S3 原单测为准，本单未另造真实跨社录入。
3. **旧 E2E 断言**：`route.spec.ts`「fare calculator quotes from the itinerary jump」改为在 Route 内打开 `[data-route-calculator]`、保留 `plan`，另加旧 Tickets 直链一条。
4. **地图版权框深色**：S5 深色机位核对，见 §6。
5. **已知抖动**：首跑与复跑分列，见 §5.1。
6. **底图体积**：见 §5.1 末段。

## 3. 实施（S1–S3）

- **S1 信息架构**：Dock 只列 Atlas / Route / Journey（`PRIMARY_MODULES`），Profile 移入「显示设置」；Route、Journey、Profile 为整页（`ModulePage`，`<main aria-labelledby>`，h1 接焦点），Dock 变为左侧粘性侧栏，`MapCanvas` 与枢纽快捷卡不挂载。按需视图：Route 选端点地图、站内 3D 面板。三语模块副标题改为「规划与票价」「记录、足迹与收藏」。
- **S1 Atlas 只留上下文动作（反馈 #3）**：Atlas 面板删除「实乘足迹」「手动记录区段」两枚通用按钮；站条目下方「与这座车站有关的操作」只给「从这里出发：规划路线与票价」「到这里去：规划路线与票价」「记录在这里上车的乘车 · <线名>」（每条所属线路一枚，因为 W1-S3 录入先选线路、换线会清空上车站），附一句去向说明。复合体条目不显示个人动作。
- **S2 URL 与接线**：`search.ts` 视图全部归 Journey；`migrateLegacySearch` 统一旧链接；`router.tsx` 路径别名读原始查询（修复 `/vehicles?vehicle=` 别名丢参）；`CanonicalAddress` 改写旧链接地址栏；Route 注入 `MapSurface`；Journey 分区为 URL 链接导航；足迹保留「手动记录区段」（带当前线路）。
- **S3 数据闭环**：见 §5.2 一趟乘车。

## 4. Contract Requests（停下待总控冻结 / 裁定）

- **CR-1 票册三字段（W1-S4 报告 §6，未落地）**。建议冻结如下，批准前本单不改 `packages/contracts` 与 SQLite：

  | 字段 | 类型 | 空值语义 | 旧票显示 | 备份恢复映射 |
  |---|---|---|---|---|
  | `CommemorativeTicket.fareProductKind` | `'jr-fare' \| 'jr-ltd-exp-unreserved' \| 'jr-ltd-exp-reserved' \| 'private-fare' \| null` | `null` = v1 旧票或未记录 | 原 `templateId` 渲染，详情写「未记录票种」 | v1 备份无此键 → `null`；未知枚举 → 拒收该行并报错，不静默改写 |
  | `CommemorativeTicket.face` | `MuseumTicketFace \| null`（发行方、列车名号、发到时刻、车厢、座位、金额，各 `{ value, status, sourceRef }`） | `null` = 无券面 | 按 `templateId` 回退（JR → `jnr-seiji`，私铁 → `kansai-maroon`） | 缺键 → `null`；校验失败经 `sanitizeFaceRecords` 丢弃该 face，票保留 |
  | `CommemorativeTicket.partSet` | `{ setId: string; part: number; partCount: number } \| null` | `null` = 单张 | 单张显示 | 缺键 → `null`；同 `setId` 缺联时各联独立显示，不补造 |

  落地需要：契约版本号、SQLite 加列迁移（三列可空、旧行全 `null`）、JSON/CSV/SQLite 三种备份往返测试、`TicketMuseum` 接 `faceStore`。建议由 W1-S4 原所有者或总控单独放行前置补丁。
- **CR-2 跨区测试提交 `3796ea0`**（§1）：请总控收入或退回；退回时 W2 改为只提交写区内文件，并在报告附 diff。
- **CR-3 `RideEntryStart.destinationStationId` 改可选（W1-S3 写区）**：站条目只知道上车站。本单在 `WebJourneyViews.tsx` 以 `{ originStationId } as unknown as RideEntryStart` 传入，组件运行时按 `?? null` 读空下车站；建议 W1-S3 把类型改为可选后删除此强转。
- **CR-4 Atlas 镜位恢复（W1-S1 写区）**：整页卸载主图后返回 Atlas，URL 中的站 / 线 / 复合体会重新选中并居中，但缩放与中心不精确恢复。建议 `AtlasMapView` 增加 `initialCamera` 与 `onCameraChange`，由壳存在 `atlas-store`。本单未越界修改。

## 5. Verification Results（Real Runs Only）

### 5.1 命令与退出码

均在 PowerShell、本树执行。

| 命令 | 退出码 | 结果 |
|---|---|---|
| `pnpm --filter @senkiro/web typecheck` / `biome check --error-on-warnings .` | 0 / 0 | 每笔提交前各跑一次 |
| `pnpm check`（根） | 0 | 14/14 任务 |
| `pnpm test`（根）**首跑** | 1 | 26/27 任务；`web` 231/232，`route-results`「shows frequency durations…」在 turbo 并发负载下 `waitFor` 1 秒内未等到懒加载 Route 页的 4 张方案卡 |
| `pnpm test`（根）**复跑** | 0 | 27/27 任务、**1127 项**（放行时 1111 + 本单 16：`navigation.test.tsx` 10、`ride-entry-wiring.test.ts` 6）；`web` 232。未放宽超时或断言 |
| `pnpm build`（根） | 0 | 14/14 任务 |
| E2E **首跑** `pnpm test:e2e --reporter=line`（`SENKIRO_E2E_PORT=27451`，四项目） | 1 | **133 通过 / 11 失败 / 144**，25.4 分钟。11 项全在 Gate 3 旧录入用例：`exit-gate-3.spec` 的 :40（4 配置，W1-S3 起报价不再自动填实付）、:88（4 配置）、:384（chromium、chromium-software）与 `exit-gate-3-data` :133（chromium），都在找 W1-S3 已移除的「选择线路」下拉和区段勾选框。合并 W1-S3 时未跑 E2E，属既有破损，与导航改动无关。本次 WebKit 未出现 pmtiles `access control checks` |
| 迁移后 E2E **复跑**：`vite build` + `playwright test exit-gate-0 / exit-gate-2 / exit-gate-3 / exit-gate-3-data / route / bundle / atlas`（四项目） | 1 | **79 通过 / 2 失败 / 81**，8.4 分钟。2 项为车型用例最后一步仍点旧的「实乘记录」按钮（现为 Journey 分区链接），`c2852a8` 改为链接 |
| `playwright test exit-gate-3.spec.ts -g "formal rolling stock"` | 0 | 2/2：chromium（RTX 4080）、chromium-software（SwiftShader），`errors=0` |
| `node apps/web/tests/mvpr-exit/capture.mjs --tag first` / `--tag after` / `--tag after-11 --only 11` | 0 / 0 / 0 | S5 44 + 44 + 4 张，见 §6 |
| `node apps/web/tests/mvpr-station3d/measure.mjs w2-exit normal 27461 umeda web` | 0 | 梅田正式侧栏，RTX 4080、DPR 1、826×557 画布：三轮 p50 14.305 / 14.575 / 14.725 ms，p95 21.690 / 23.175 / 22.500 ms（66–69 FPS），静置 0 帧，重开 241–255 ms；W0-S3 合入时 p95 中位 23.080 ms，门槛 p50 ≤25、p95 ≤40 ms |
| `node apps/web/tests/mvpr-map/verify-basemap-resilience.mjs` | 0 | 联网 / 仅同源 / 底图 404：铁道层都渲染 165 个要素，底图缺失时水系、道路 0、`pageErrors` 0；九段下键盘多命中 3 个候选，Esc 后 URL 不变 |
| 首屏请求（scratch 脚本，Chromium，禁缓存，`networkidle` + 3 秒） | 0 | Atlas `/` 27 个请求、1457 kB；Route 整页 13 个、455 kB；Journey 整页 13 个、539 kB，整页不再请求地图瓦片 |

**Gate 3 telemetry（复跑）**：chromium / chromium-software / firefox 桌面与 390×844 移动均 `opfs-sahpool`、`errors=0`；WebKit 为 `memory-fallback`（Playwright WebKit 无 OPFS 同步句柄，按设计回退并提示）、`errors=0`；恢复用例「OPFS re-open / second tab pool-busy / 3 formats / 6 tables / 3 tickets」`errors=0`。

**入口体积（`bundle.spec`）**：首跑 198.2 kB gzip，Route 页拆成单独懒块后复跑 190.7 kB（预算 200 kB）；`atlas-kansai` 201.8 kB、`AtlasMapView` 277.8 kB gzip 为懒块。两个 ODbL 底图 `kansai-basemap` 12.2 MB、`kanto-basemap` 8.4 MB 按 PMTiles 区间读取，首屏只取用到的瓦片。

**未在最终代码上重跑**：`exit-gate-1.spec.ts`（四项目首跑全部通过，其后 `deb4111` 起的改动只涉及 Route 选站面、站条目动作、地址栏改写范围和标题焦点，Gate 1 未覆盖这些路径）。

### 5.2 一趟乘车（浏览器面板，正式生产构建 `vite build` + `vite preview`，1440×900，Chromium 内核）

1. `/?station=sk:station:kansai:jr-west-osaka`：站条目下列出 2 个 Route 动作和 4 个「记录在这里上车的乘车 · JR神户线 / JR京都线 / 大阪环状线 / JR西日本特急直通系统」。
2. 点 JR京都线 → `?module=journey&view=record`：`data-layout="page"`，无 `[data-map-mount]`，焦点在 h1「SENKIRO Journey」，录入预填「JR京都线」「大阪」。
3. 下车站输入「京都」回车 → 经路 16 区段（大阪→…→京都站），Route 参考报价 ¥580、普通运价分项、5 个来源 ID；点「按此金额记录」→「确认并保存乘车」→ 列表 1 条「大阪→京都站 ¥580 16 段 · 42.8 km」，存储 `opfs-sahpool`。
4. 重新打开 `?module=journey` → 仍 1 条（恢复）。
5. 「实乘足迹」分区 → 区段点亮 16 / 908，无主图，横溢 0。
6. 浏览器后退三次 → 回到 Atlas 大阪站条目，主图重新挂载。
7. 「从这里出发」→ Route 整页，出发=大阪，无主图；「从地图选终点」→ 注入面 `data-route-map-surface="shell"`，点大阪 / 梅田重叠处给出 7 个成员候选（大阪、梅田 M16、大阪梅田 HK-01、大阪梅田 HS-01、东梅田 T20、北新地 JR-H44、西梅田 Y11）；Esc 关闭，焦点回「从地图选终点」，URL 不变。
8. 纪念票保存、SVG/PNG 下载、JSON/CSV/SQLite 备份下载与恢复由 E2E `exit-gate-3.spec.ts`「real SQLite restores actual JSON CSV and SQLite downloads…」与「formal single-leg quote → … Ticket Museum」在四配置实跑（§5.1）。

## 6. S5 逐图放行

首拍 `node apps/web/tests/mvpr-exit/capture.mjs --tag first`，修正后同机位复拍 `--tag after`（44 张，全部通过同样的检查）与 `--tag after-11 --only 11`（PowerShell，`SENKIRO_MVPR_EXIT_DIST` 指向独立构建目录，Playwright Chromium 硬件 GPU，DPR 1）。11 个机位 × 1440×900 / 390×844 × 浅 / 深 = 44 张，全部到达就绪选择器；`checks.json` 逐张记录：整页 22 + 6 + 4 = 32 张 `layout=page`、`[data-map-mount]` 不存在；Atlas / 枢纽 12 张 `layout=map`；横溢全部 0；`pageerror` 与控制台错误全部 0。产物在被忽略的 `apps/web/playwright-report/mvpr-exit/first/`。

| 机位 | 文件前缀 | 逐张核看 | 问题与复拍 |
|---|---|---|---|
| Route 全页 | `01-route-page` | 淀屋桥→祇园四条 1 方案 490 日元、换乘无台阶、展开方案详情；Dock 为侧栏，无底图 | 首拍页标题有大块焦点框（程序化聚焦触发 `:focus-visible`）。`d492e16` 改为首次加载不移焦、标题不画焦点框，同机位复拍见 `after/` |
| 起终地图打开 | `02-route-map-open` | 窄屏选站面在输入下方，地图、取消、候选区同屏可达 | — |
| 地图返回 | `03-route-map-returned` | Esc 后选站面卸载，焦点回触发链接 | — |
| Journey 录入 | `04-journey-record` | 分区导航 4 项（窄屏折两行），统计卡与录入卡完整 | 同 01 焦点框，已复拍 |
| 足迹 | `05-journey-footprint` | 「手动记录区段」上下文按钮 + 足迹面板；无主图 | — |
| 票册 | `06-journey-museum` | 收藏册在 Journey 内，非有效票说明在顶 | 票册自带标题仍为「SENKIRO Tickets • 纪念票收藏册」（W1-S4 写区 `museum-messages.ts`），与 #8 新归属不一致，列为跨区建议 S-1 |
| 车型详情 | `07-vehicle-detail` | 281 系详情整页，「返回图鉴列表 / 上一系 / 下一系」、3D 示意标签可读 | — |
| 3D | `08-station-3d` | 梅田枢纽面板与 3D 视口；面板内「全屏探索车站」可见 | — |
| 2D 回退 | `09-station-2d-no-webgl` | 禁用 WebGL 浏览器，京都自动 2D | — |
| Atlas 站动作 | `10-atlas-station-actions` | 深色主图：连续线路、线上线名（HK 阪急京都本线、A JR京都线等）、道路与区名；版权框收为右上 (i)；站条目动作区窄屏需在抽屉内下滑 | — |
| 旧票价链接 | `11-legacy-tickets` | 旧 `module=tickets` 落到 Route，顶部普通运价查询报 410 日元 | 复拍时发现「票价计算器」标题重复（区块标题 + 计算器自带标题），`497e10e` 去掉区块标题、改用 `aria-label`，同机位复拍 `after-11/` |

**素材许可抽查（#13）**：`docs/mvp-revision-data/references/official-assets.md` 中 JR 西日本、JR 东海、阪急、京阪、近铁、阪神、Osaka Metro、京都市交通局、东京 Metro、都营的线路符号与标志均为「仅参考、署名待批复」或需申请，正式页 Atlas / Route / Journey 一律以文字线名与站号（如 JR-O01、HS 41、M20）显示，未嵌入官方图形，符合主表替代方式；Vehicles 六张实拍为 Wikimedia Commons CC BY-SA 4.0 / CC BY 2.0，署名表由 W1-S5 在详情内展示，本单正式页未改动其渲染。深色主题下文字站号与线色块可辨（`10-…-d-dark`）。

## 7. 13 行验收判定

复核者均为本窗口 Claude Opus 5.5（W2），证据均来自本单正式生产构建。

| 原反馈 / 图 | 结论 | 证据位置 | 浏览器 / 限制 | 复核者 |
|---|---|---|---|---|
| 1 / 图 1 线路断点、线名、底图 | 通过 | S5 `10-atlas-station-actions-d-*`：连续线、线上线名、OSM 底图道路与区名；W1-S1 报告逐图 | Chromium GPU；Firefox / WebKit 以 Gate 1 `@cross` 实跑为准（§5.1） | Claude Opus 5.5（W2） |
| 2 / 图 2–3 复合体一处一名、旁列运营商 | 通过 | 面板实测 `?complex=…osaka-namba`：4 成员（M20/Y15/S16、A01、HS 41、JR-Q17）带运营商；Route 地图点梅田群展开 7 成员候选 | Chromium | Claude Opus 5.5（W2） |
| 3 / 图 4 Atlas 按钮逻辑 | 通过 | Atlas 面板无个人记录按钮；站条目只给「从这里出发 / 到这里去 / 记录在这里上车 · 线名」并附去向说明（`navigation.test.tsx`、面板实测、S5 `10-*`） | 窄屏动作区在抽屉内需下滑 | Claude Opus 5.5（W2） |
| 4 / 图 5 3D 卡顿、全屏 | 通过 | 面板实测「全屏探索车站」→ Esc 焦点回入口、枢纽面板保留；S5 `08/09-*`；同机帧耗时复核三轮 p95 21.7–23.2 ms（§5.1） | 只测 RTX 4080 硬件；SwiftShader 帧时沿用 W0-S3 记录；实体手机、系统独占全屏未测 | Claude Opus 5.5（W2） |
| 5 / 图 6 天王寺 | 通过 | 面板实测天王寺（JR）条目：3 线 3 站号、T-S01–S08 停靠服务带 2026-12-04 时刻表证据 | Chromium | Claude Opus 5.5（W2） |
| 6 / 图 7–9 九段下等 | 通过（检索路径） | 面板实测关东检索「九段下」：复合体「2 站 · 2 社」与 Metro、都营两成员分列可选 | 地图点选多命中以 W1-S1 证据为准；关东无 Route | Claude Opus 5.5（W2） |
| 7 / 图 10 地图选站、展开详情、席别 | 通过 | Route 整页「从地图选终点」→ 注入面多命中候选 → Esc 返回（§5.2 第 7 步、S5 `02/03-*`）；展开详情与分项由 E2E `route.spec` / Gate 2 实跑 | 异价双可售产品仍无真实样例（W1-S2 已登记） | Claude Opus 5.5（W2） |
| 8 / 图 10、12、15 功能归属 | 通过 | 导航三项；旧 `tickets` → Route、Museum → Journey、Atlas 足迹 → Journey（`navigation.test.tsx` 8 项、`route-results` 5 项、E2E 旧直链） | 票册标题文案残留「SENKIRO Tickets」（S-1） | Claude Opus 5.5（W2） |
| 9 / 图 11 手动录入 | 有条件通过 | 上下车站录入、真实 Route 报价 ¥580 与来源、采用报价后保存、刷新恢复（§5.2）；车型候选单测 3 项 | 席别 / 附加券：机场子集无已核实服务模式，正式页不列席别；跨社真实录入未另做 | Claude Opus 5.5（W2） |
| 10 / 图 12–14 票面 | 有条件通过 | 票册在 Journey 正式页；保存、SVG/PNG 导出与备份由 Gate 3 E2E 实跑（§5.1） | 券面持久化待 CR-1 冻结，正式页回退 `templateId` 显示 | Claude Opus 5.5（W2） |
| 11 / 图 15 全屏个人记录 | 通过 | Route / Journey / Profile 整页无主图（S5 32 张 `layout=page`、`map=false`）；后退回 Atlas 恢复站条目（§5.2 第 6 步） | 主图镜位不精确恢复（CR-4） | Claude Opus 5.5（W2） |
| 12 / 图 16 车型 | 通过 | 车型详情整页（S5 `07-*`）、深链 `/vehicles?vehicle=` 别名修复（`navigation.test.tsx`）；首页模型与实拍为 W1-S5 证据 | 无 WebGL 静态图由 Gate 3 数据用例覆盖 | Claude Opus 5.5（W2） |
| 13 / 追加 官方素材 | 通过（文字回退） | §6 素材许可抽查 | 官方图形全部待授权，未使用 | Claude Opus 5.5（W2） |

## 8. Open-Source & Honesty Self-Check

- [x] 未提交密钥、`.env`、`data/raw/`、截图或下载产物（实拍在被忽略的 `apps/web/playwright-report/mvpr-exit/`）。
- [x] 未编造站点、票价、车型事实：报价来自正式 Worker，非 OK 返回 `null`；无证据不列席别；车型候选只取台账规则并按投入日过滤。
- [x] 纪念票水印与非有效票说明未改动（W1-S4 原样）。

## 9. 未测与限制

- 实体手机、系统软键盘与日文 IME、系统独占全屏、Expo WebView：未测（390×844 为 Chromium 视口模拟）。
- Firefox / WebKit 只跑 Playwright 配置中的 `@cross` 用例；WebKit pmtiles `access control checks` 抖动按 §5.1 如实记录。
- 主图镜位精确恢复（CR-4）、券面持久化（CR-1）未做，均为跨区。
- 跨社真实录入（阪神—近铁直通）未在本单另做；以 W1-S3 单测与 Gate 3「multi-leg confirmation … real through service」E2E 为准。
- 浏览器面板实测时控制台有 `opfs: Error initializing OPFS asyncer`（sqlite-wasm 默认 VFS 在面板内核下的初始化报错，存储实际走 `opfs-sahpool`）；Playwright Chromium 的 Gate 3 与 S5 实拍控制台错误均为 0，此条仅面板内核出现。
- 票册标题「SENKIRO Tickets • 纪念票收藏册」（S-1）在 W1-S4 写区，未改。

## 10. 跨区建议（非阻塞）

- **S-1**（W1-S4 `museum-messages.ts`）：票册标题去掉「SENKIRO Tickets」，改为「纪念票收藏册」，与 Journey 归属一致。
- **S-2**（W1-S1）：窄屏 Atlas 站条目内容较长，「与这座车站有关的操作」需在抽屉内下滑才见；可考虑在条目头部给一枚跳转。

## 11. 回执（P3.5-W2）

- **状态**：`READY_FOR_MERGE`；CR-1（票册三字段冻结）与 CR-2（跨区测试 `3796ea0`）待总控裁定，CR-3、CR-4、S-1、S-2 为跨区建议。
- **分支**：`feat/mvpr-exit`，自 `5be1637` 快进到 `8ff2c3f` 后开工。
- **提交**（均只署 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`）：

  | SHA | 内容 |
  |---|---|
  | `2bd0249` | 三模块导航、Route / Journey / Profile 整页、旧链接分流、站条目上下文动作、录入接 Route 报价与车型候选、E2E 跟进 |
  | `3796ea0` | **写区外**：4 个旧单测文件跟随整页（CR-2） |
  | `deb4111` | Route 选站注入面、按线路的录入入口、足迹上下文动作、Gate 3 迁移到站名录入、S5 实拍脚本 |
  | `e7c8bbb` | 地址栏只改写旧链接 |
  | `d492e16` | 首次加载不移焦、页标题不画焦点框 |
  | `3919447` | 无路线服务的区域不显示 Route 动作 |
  | `497e10e` | 去掉旧票价查询重复标题 |
  | `c2852a8` | 车型 E2E 改走 Journey 分区链接 |
  | 本报告提交 | `docs/dispatch/reports/mvpr-exit.md` |

- **已测**：根 check / test（复跑 1127 项）/ build；Web typecheck、biome；E2E 首跑 144 项与迁移后受影响规格四项目复跑；S5 92 张实拍；梅田帧耗时；底图韧性；首屏请求；浏览器面板一趟乘车。
- **未测**：见 §9。
