# Dispatch Report — P3.5-W5-S1 线路记号与站号徽标接线

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35v2-symbols-wire`
- **Base Commit**: `3df1e0ccbde68024ca3601489c6e1f30a012021c`
- **Head Commit**: 见回执（本报告所在提交）
- **Model Used**: Claude Opus 5.5（与派单一致；每笔提交只署 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`）

依据：派单 `docs/dispatch/phase-3.5/round-2/w5-s1-symbols-wire.md`；Morii 第二轮原话第 2 条（“多用官方的素材……线路直接使用对应的图标……站号图标”）；W4-S2 报告第 7 节。

## 1. Owned Paths Check

- 改动全部在 ownedPaths 内：`YES`
- `git diff --name-only 3df1e0c...HEAD`：
  - `apps/web/src/features/route/{ItineraryCard,ItineraryDetail,AreaComparison,PlacePicker}.tsx`、`route.module.css`、`route-messages.ts`（只加方案卡线路条的可访问名 `card.lines` 三语）
  - `apps/web/src/features/journey/{JourneyTimeline,ManualRideComposer}.tsx`、`journey.module.css`
  - `apps/web/src/features/journey/{ride-entry-composer,ride-entry-leg}.tsx`：总控 2026-12-14 批入写区（只换线路显示，不动逻辑、`data-*`、ARIA 名称和文案）
  - `apps/web/src/features/atlas/journey/AtlasJourneyEvidenceCard.tsx`
  - `apps/web/src/features/vehicles/VehicleDetailPanel.tsx`
  - `apps/web/src/modules/AtlasModule.tsx`：数据状态区内新增“线路记号署名”一节；文件头另加两行 import（署名数据与样式），其他部分未动
  - 新建 `apps/web/src/features/official-symbols/`：`rail-marks.tsx`（共享组件与站号逻辑）、`official-symbols-messages.ts`（三语文案）、`official-symbols.module.css`（署名链接样式）
  - `packages/ui-kit/src/components/LineSymbol.tsx`：只加可选 `lineId` 属性，输出为 `data-line-id`，方便定位和测试；外观不变
  - 新建 `apps/web/tests/p35v2-symbols-wire.test.tsx`、`apps/web/tests/e2e/p35v2-symbols-wire.spec.ts`
  - 本报告
- 未动：`shell/**`、`app/**`、`JourneyModule.tsx`、足迹其他文件、`playwright.config.ts`、`bundle.spec.ts`、`public/official-symbols/` 下的素材文件（`git diff` 无此目录）。已有 `route-*`、`atlas*` 等单测一条未改，全部照常通过。
- 来源表 `features/atlas/official-symbols.ts` 没有挪位置（派单第 4 条为可选）：Route、Journey 直接从原路径读，新共享代码放在 `features/official-symbols/`。

## 2. 做了什么

所有位置都通过 `rail-marks.tsx` 的 `RailLineSymbol` 取记号：按线路 ID 查 W4-S2 的来源表，官方文件 → Commons 重画 → SENKIRO 色条回退，与 Atlas 完全一致。站号用 `StationNumberMarks`：只显示核实过的站号（per-line 站号表优先，否则车站自身站号且前缀与该线一致）；没有站号的站什么都不渲染，不出现“?”。

| 位置 | 改动 |
|---|---|
| Route 方案卡 `ItineraryCard` | 新增“乘坐线路”条：按顺序列出所乘线路的记号（`[data-itinerary-lines]`，换乘间用 → 连接）。原运营商列表保留 |
| Route 方案详情 `ItineraryDetail`（费用拆解所在的展开区） | 每段乘车的线名文字改为线路记号（直通运营时列出各条线）；上车站、下车站旁加站号徽标，模板语序不变（“{station} 上车”） |
| Route 四类对比 `AreaComparison` | 每类方案标题前加该段线路记号；运营商色条保留 |
| Route 地点选择 `PlacePicker` | 车站候选与已选提示显示站号徽标；徽标已显示的站号不再在文字里重复 |
| Journey 时间线 `JourneyTimeline` | `LineBadge` → 线路记号；起讫站旁加该线站号徽标 |
| Journey 录入 `ManualRideComposer` | 线路下拉框下方显示所选线路记号；Route 草稿复核里每段标题改为记号、起讫站加徽标；“涉及线路”回显改为记号 |
| Journey 新版录入 `RideEntryComposer`（总控批入） | 候选经由与所选分段标题里的线名改为线路记号（多段之间用 →）。原线名文字保留为视觉隐藏文本，单选框和分段区域的可访问名不变；记号区 `aria-hidden`。经由下拉框里的选项仍是文字（`<option>` 不能放图） |
| 足迹证据卡 `AtlasJourneyEvidenceCard` | `LineBadge` → 线路记号 |
| 车型详情 `VehicleDetailPanel` | “代表关联线路” `LineBadge` → 线路记号 |
| Atlas 数据状态区 | 新增“线路记号署名 / 路線記号のクレジット / Line symbol credits”。数据用 `symbolAttributions()`（与条目底部、地图出典控件同一份），文案用 Atlas 的 `symbolCredit` 模板；同一作者与许可的文件合并成一行，后面逐个列出 Commons 文件链接 |

`apps/web/src` 里已不再使用 `LineBadge`。

## 3. 与派单的出入（总控 2026-12-14 已批复）

1. **“费用树”**：`FareTree.tsx` 本身不显示线路，也不在写区。总控同意按费用拆解所在的方案详情 `ItineraryDetail` 处理（乘车段的线路记号与站号徽标）。
2. **来源表不挪目录**：总控同意。`features/atlas/official-symbols.ts` 原地不动，共享组件、三语文案和署名样式放在新建的 `features/official-symbols/`。
3. **新版录入**：Journey 默认的“新增乘车”走 W4-S4 的 `RideEntryComposer`。开工时请示，总控批准把 `ride-entry-composer.tsx`、`ride-entry-leg.tsx` 里显示线路名的地方加入写区，已接入（见第 2 节）。`journey.module.css` 里 `.entryPathChoice span { display: grid }` 会连带改掉记号组件内部的 span，改为只作用于直接子元素 `.entryPathChoice > span`，原来就只有这一层 span，外观不变。`apps/web/tests/mvpr-journey/**`、`exit-gate-3*` 的断言未改。

## 4. Verification Results (Real Runs Only)

最终代码 `b6d5d36`（新版录入接线之后）上运行。首跑与复跑分开记录，均加 `--force` 不走 turbo 缓存；超时和断言都没有放宽。Playwright 在 PowerShell 里跑，`SENKIRO_E2E_PORT=27455`。

| 命令（仓库根目录） | 首跑 | 复跑 |
|---|---|---|
| `pnpm install --frozen-lockfile`（开工） | Exit 0 | — |
| `pnpm check --force` | Exit 0，15/15，0 命中缓存 | Exit 0，15/15，0 命中缓存 |
| `pnpm test --force` | Exit 0，29/29，0 命中缓存；web 319 项（含新增 15 项）、ui-kit 38 项 | Exit 0，同首跑 |
| `pnpm build --force` | Exit 0，15/15，0 命中缓存 | Exit 0，15/15，0 命中缓存 |
| `pnpm test:e2e`（chromium、chromium-software、firefox、webkit 全量） | Exit 1：201 项中 198 过、2 跳过、1 败，11.6 分钟，无 flaky。唯一失败与第一次回交相同：WebKit `exit-gate-3.spec.ts:92`（mobile Atlas entry → reverse segment → save and collect），`pageerror: ResizeObserver loop completed with undelivered notifications.`，见下文。chromium 含本单新增 5 项，全过 | 按派单只跑一次 |
| `pnpm --filter @senkiro/web run fonts:check` | Exit 0，1809 个 CJK 码位全覆盖（新文案无缺字，未跑 `fonts:subset`） | — |

第一次回交（`5c44302`，录入接线之前）的记录，供对照：check、test（web 317）、build 首跑与复跑都退出 0；四配置全量 E2E 一次 Exit 1，200 项中 197 过、2 跳过、1 败（WebKit `exit-gate-3.spec.ts:92`，见下文），23.7 分钟。

开发中途另跑过（不计入上表）：新单测单独跑；新 E2E 与 `p35v2-entry.spec.ts` 一起在 Chromium 上跑 6/6。中途一次 web 全量单测里有 4 条既有用例超时（`p35v2-footprint`、`atlas-journey` ×2、`atlas-camera`，均为 5 s 超时，非断言失败），三份文件单独复跑 21/21 通过，此后四次正式全量单测都全过。这几条在负载高时偶发超时，与本单改动无关，供 W5-S2 参考。

### WebKit `exit-gate-3.spec.ts:92` 的归属

WebKit `exit-gate-3.spec.ts:92` 的 ResizeObserver 页面错误就是 `w4-s1-layout.md`「R1 退回」记录的 W4-S1 回归（总控 A/B：合前 10/10，合后 6/7 失败）。修复 `5d88b24`（`keepJourneyPane()`）在本单基线 `3df1e0c` 之后才合入集成线，本分支不含（`git merge-base --is-ancestor 5d88b24 HEAD` 为否）。该用例走的是 Atlas 条目 → 新版录入 → 足迹 → 纪念票，本单改动的组件里只有时间线在这条路径上，且失败点是窗格切换时的 ResizeObserver，不是记号或徽标。没有为此重跑或改测试；合入集成线（已含修复）后请总控门禁复核。

### 单测 `p35v2-symbols-wire.test.tsx`（15 项，真实关西数据）

样本：官方 = 近铁难波线（`kintetsu/icon_line_a.svg`）、大阪难波 A01；Commons = 阪急神户本线（CC0 HK 记号）、十三 HK-03、神户三宫 HK-16；回退 = 阪急千里线（支线，无文件）、淡路 HK-63（只显示站号环）；无站号 = JR 大阪。

- 来源表假设：三条样本线分别是 official / commons / 回退登记。
- 站号逻辑：只取与该线相符的站号；十三的 HK 站号不会挂到近铁线上；JR 大阪无站号 → 空。
- 方案卡、方案详情、时间线、录入（三种线路各渲染一次）、证据卡、车型详情：每处断言官方、Commons、回退各一条（`data-symbol-source` 与 `img src`），且无“?”。
- 方案详情、时间线：A01（官方记号）、HK-03 / HK-16（Commons）、HK-63（回退文字环）徽标；JR 大阪无徽标；可访问名“Station number A01”“駅ナンバー A01”。
- 四类对比：新干线回退，其余三类为 Commons 记号。地点选择：大阪难波有 A01 徽标且文字不重复；JR 大阪无徽标。
- 新版录入（`JourneyWorkspace` + `RideEntryComposer`，W4-S4 夹具）：环状线起讫的每个候选经由里，`data-entry-line-ids` 中每条线都有对应记号且来源与来源表一致；单选框的可访问名仍包含线名文字；记号区 `aria-hidden`；无“?”。关西机场→日根野自动选中后，分段标题里的记号来源与来源表一致。
- 数据状态署名（zh-CN / ja / en）：标题文案；每个 CC BY / BY-SA 文件一个链接，顺序与 `symbolAttributions()` 一致，链接到 Commons 页面；所在行文字与条目底部模板一致；与地图出典文字一致；相同署名不重复成行。

### E2E `p35v2-symbols-wire.spec.ts`（Chromium，5 项，生产构建）

- Route 大阪难波→近铁奈良：方案卡上近铁官方记号以 HTTP 200 加载并解码；展开后大阪难波 A01 徽标为官方记号、可访问名“站号 A01”。
- Route 大阪梅田→京都河原町：阪急 Commons HK 记号解码；新大阪→京都（新干线）为回退色条，无图片，无“?”。
- 车型详情（京阪 8000）：京阪各线为 Commons 记号并解码。
- 新版录入 JR 京都→JR 大阪：候选经由里 JR 京都线为 Commons 记号并解码，单选框可访问名含“京都线”；选中后分段标题显示同一记号；无“?”。
- Atlas 数据状态：“线路记号署名”标题、文件链接指向 Commons、每行文字格式正确。
- 每项都断言无页面错误，所有 `/official-symbols/` 请求为 200。

### 实拍

PowerShell + Playwright（系统 Chrome，生产构建），1440×900 与 390×844，深浅两套，共 44 张，逐张打开看过。证据目录（仓库外）：`E:\Workteree\SENKIRO-evidence\p35v2-symbols-wire\shots`。

- Route：近铁方案卡与详情（`route-card-*`、`route-detail-*`）、阪急方案卡与详情（`route-hankyu-*`）、新干线回退方案卡（`route-shinkansen-card-*`）。
- Journey：Route 草稿复核录入（`journey-entry-*`）、确认后的时间线（`journey-timeline-*`）、新版录入的候选经由与分段（`entry-candidates-*`、`entry-leg-*`，JR 京都→JR 大阪）。
- 车型详情（`vehicle-detail-*`）、Atlas 数据状态署名（`atlas-credits-*`）。

看到的结果：近铁 A/D、阪急 HK、京阪 KH 记号在深浅两套下都清楚；徽标为“记号 + 编号”（A01、A28、HK01、HK86）；新干线只有色条和线名；无站号的站（JR 东海新大阪、京都）没有徽标；全程没有“?”。第一轮实拍发现署名区是浏览器默认蓝色链接，且 Hide1228 / Syohei Arai 两行文字相同，已改为合并成一行并用低调链接样式，然后重拍全部 36 张；新版录入的 8 张在接线后另拍。

## 5. Contract Requests

- None。无新依赖，未改契约、根配置和 lockfile。

## 6. Open-Source & Honesty Self-Check

- [x] 没有提交密钥、token、`.env` 或 `data/raw/`
- [x] 没有编造站号：只显示 per-line 核实站号或车站自身站号（前缀与线路相符）；拿不准的不显示
- [x] 素材文件逐字节未动（`public/official-symbols/` 无 diff）

## 7. 未测与说明

- 新版录入经由下拉框（`<option>`）里的线名仍是文字，原生下拉不能放图片。实拍的 JR 京都→JR 大阪只有一个候选；单测用的环状线候选也都是单线，多段候选里记号之间的 → 分隔没有被测试或实拍覆盖。
- 车型详情“代表关联线路”只有两条时被 `vehicles.module.css` 原有的 `justify-content: space-between` 推到两端（换组件前的 `LineBadge` 也是这样），该 CSS 不在写区，未改。
- Route、Journey、车型里用到的 CC BY / BY-SA 记号（如京阪 KH）在这些页面本身不另写署名，署名集中在 Atlas 数据状态区（以及条目底部和地图出典），与派单第 3 条一致。
- 实拍只拍 zh-CN；ja、en 的署名标题和徽标可访问名由单测覆盖。
- Kanto 预览区的线路没有单独实拍；组件与来源表同一套，Atlas 第二段已实拍过关东记号。
