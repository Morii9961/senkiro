# Dispatch Report — P4-S5-G（全单完工：Batch 1 已合入；Batch 2 已合入；Batch 3 关东 11 款 + 6 条目录补录）

- **Status**：READY_FOR_MERGE（**全单 P4-S5-G 完工**：28 款席位图齐备；Batch 1 已合入 `e1113d6`，Batch 2 已合入 `4a4a3495`，本轮交付收官 Batch 3）
- **Branch**：`gm/p4-seat-layouts`
- **Base Commit**：`66b3abf`（Batch 1）/ `170aa00`（Batch 2）/ `37b9c59f`（Batch 3 基线）
- **Head Commit**：本报告所在提交（提交前哈希于汇报消息给出）
- **Model Used**：Gemini 4 Neon · High

## 1. Owned Paths Check

YES。全部改动均限定在授权路径内（无 `pnpm-lock.yaml`、根目录配置、`apps/web/**` 或其他包改动）：

- Batch 1（已合入 `e1113d6`）：`kintetsu-80000.ts`、`jr-west-323.ts`、`hankyu-privace.ts`、`hankyu-9300.ts`、`hankyu-2300.ts`、`hanshin-1000.ts`、`osaka-metro-400.ts`、`index.ts`、`seat-layout-data.test.ts`、`p4-seat-layouts-2.md`
- Batch 2（已合入 `4a4a3495`）：`shinkansen-e5-h5.ts`、`jr-central-315.ts`、`meitetsu-2000.ts`、`jr-hokkaido-733-3000.ts`、`hakodate-9600.ts`、`index.ts`、`catalog.ts`（+8 条，18→26）、`archive-inventory.test.ts`、`seat-layout-data.test.ts`、`p4-seat-layouts-2.md`
- Batch 3（本轮收官）：
  - `packages/rolling-stock/src/seat-layout/data/jr-east-green.ts`（新增，E235-1000 / E233-0 / E233-3000 共用 20 m 双层绿色车厢构架）
  - `packages/rolling-stock/src/seat-layout/data/jr-east-e235-1000.ts`、`jr-east-e233-0.ts`、`jr-east-e233-3000.ts`、`jr-east-e259.ts`（新增，**未加进 `catalog.ts`**，归 Claude `P4-S8`）
  - `packages/rolling-stock/src/seat-layout/data/jr-east-e353.ts`、`tokyo-metro-17000.ts`、`tokyo-metro-18000.ts`、`tokyo-metro-2000.ts`、`tokyu-2020.ts`、`odakyu-70000.ts`、`yokohama-y500.ts`（新增）
  - `packages/rolling-stock/src/seat-layout/index.ts`（注册全 **28** 款并按 Biome 排序导入）
  - `packages/rolling-stock/src/catalog.ts`（补录 6 条非 `P4-S8` 关东条目，`tokyo-metro-17000` 原已在库；主打 6 款未动）
  - `packages/rolling-stock/tests/archive-inventory.test.ts`（目录总数断言 `26 → 32`）
  - `packages/rolling-stock/tests/seat-layout-data.test.ts`（`CATALOG_PENDING_IDS` 仅列 4 款 `P4-S8` 车型并补全 Batch 3 校验）
  - `docs/dispatch/reports/p4-seat-layouts-2.md`（本报告）

## 2. Batch 1 Delivered Scope

### 车厢覆盖与核实程度

「官方图」指 `arrangement: 'official-diagram'`，「推定」指 `inferred`。全部文案含中 / 日 / 英三语，沿用 P4-S5-B 的数据格式、校验规则、核实徽章与 `SeatLayoutViewer` SVG 样式（未改共享渲染组件）。

| 车型 | 覆盖 | 排列 | 席号 | 座席数核对（图上 / 公布） | 特殊车厢与设备 |
| --- | --- | --- | --- | --- | --- |
| 近铁 80000（订正） | 6 节与 8 节编组全齐（补上 `サ80300`） | 高级车厢与 `サ80300` 官方图；其余普通车推定 | 高级车厢官方；普通车及 `サ80300` 未查到 | 6 节 `21/52/52/41/52/21`（合 `239`）；8 节 `21/52/52/40/48/41/52/21`（合 `327`） | `サ80300` 名古屋端设洗手台、行李处、男厕、多功能无障碍厕所；客室 10 排 2+2 + D 侧 1 人轮椅优先席与对面 A/B 轮椅空间；`31D` 仅见第三方提及，未在官方订票画面直证，故留 `numbering: 'not-found'` |
| JR 西日本 323 系 | 8 节全有（3 种布局） | 推定 | 本车没有 | `43/49/49/49/49/49/49/35`（合 `372`，定员合 `1,197`，一致） | 全长条席（扉间 10 人 3+4+3；8 号车 8 人 4+4）；4 号车终日女性专用车；2/7 号车弱冷房车；每车 1 处轮椅/婴儿车空间与对面 3 人优先席；无厕所 |
| 阪急 9300 系 | 原半横排 8 节 + PRiVACE 8 节（如 `9304F`） | 一般车推定；4 号车 `C#2359` 官方图 | 一般车没有；PRiVACE 官方 | 原编成 `43/47×6/43`（合 `368`，定员 `1,020`）；PRiVACE 编成 `43/47/47/40/47×3/43`（合 `361`，定员 `931`） | 2 号车弱冷房车；5 号车平日早晨通勤特急女性专用车；4 号车 `C#2359` 为 PRiVACE 2+1 40 席（`9A` 轮椅优先席，左右交错，含共用行李处与轮椅空间） |
| 阪急 2300 系（2 代） | 8 节全有（含 PRiVACE `2350` 形） | 一般车推定；4 号车官方图 | 一般车没有；PRiVACE 官方 | `37/48/48/40/48/48/48/37`（合 `354`，定员 `885`） | 先头车驾驶室扩大、无驾驶室后座席；2 号车弱冷房车；5 号车平日早晨通勤特急女性专用车；4 号车 PRiVACE 复用 `hankyu-privace.ts` |
| 阪神 1000 系 | 6 节基本编成 + 2 节增结编成 | 推定 | 本车没有 | 6 节 `44/50×4/44`（合 `288`，定员 `778`）；2 节 `44/44`（合 `88`，定员 `246`） | 全长条席（扉间 8 人、车端 5 人/轮椅侧 3 人、先头驾驶室后 2+2）；全车设轮椅空间，神户端为优先席；6 节 5 号车弱冷房车；无厕所 |
| 大阪地铁 400 系 | 6 节全有（含 4 号车 `408` 形固定横排） | 4 号车官方图；其余推定 | 本车没有 | **`26※/39/39/27/39/26※`**（公布 `27/39/39/27/39/27`，合 `198`，定员 `807`） | 4 号车 3 处扉间两侧各 3 席固定 1 人横排（共 18 席，左右朝向相反）+ 长田端 3+3 优先席 + 梦洲端 3 席与轮椅空间；先头车（`406/409`）含设备柜/USB 吧台与扉间轮椅空间，因无逐段官方内訳，画 26 席并在 `capacity.difference` 明写与公布 27 席差 1 席；2 号车弱冷房车 |

### 缺失与诚实说明（`gaps` 与边界）

- **近铁 80000 `サ80300`**：仅知第三方无障碍游记与 Q&A 提及轮椅单人席号常编为 `31D`，未在「火鸟」官方订票画面直证，不写席号；毫米坐标按排距 `1,160 mm` 推定。
- **JR 西日本 323 系**：官方未公开逐车席位平面图与门心距；另一端 3 人座是否同为优先席未直证，标 `priority: null`。
- **阪急 9300 系**：近年长座席化改造编成无官方座席图，记入 `gaps` 未画；折叠补助席不计入座席数也不画。
- **阪急 2300 系 / 9300 系 PRiVACE 端席**：`1A/1B/1C/6A/7B/7C/8B/8C/14A/14B/14C` 仅因位于隔板/端壁附近而无饮品架等差异，**正常发售**，故未标 `restricted-sale`（仅写入点选 `note`）。
- **阪急 2300 系**：一般车优先席（含新引入的洋红横排优先席）具体排位未获平面图直证，标 `priority: null`。
- **阪神 1000 系**：无官方平面图；先头车驾驶室后 2+2 与连结端 5+3+轮椅空间为按 `44` 席与全车轮椅空间推定的布局。
- **大阪地铁 400 系**：Osaka Metro 官网返回 HTTP 403，未能直读官方弱冷房车说明与门宽；先头车 `406/409` 公布 27 席、图上排 26 席（差 1 席），不臆造单席补数；车体宽采用维基百科 `2,800 mm`（注记 `2,878–2,880 mm` 别说）。

### 视觉自检截图

- 路径：`E:\Workteree\SENKIRO-evidence\2026-12-26\p4-seat-layouts-kansai\`（不入 Git，不在 C 盘）
- 覆盖：12 个关键视图（`kintetsu-80000-car4`、`jr-west-323-car4`、`jr-west-323-car8`、`hankyu-9300-original-car4`、`hankyu-9300-original-car1`、`hankyu-9300-privace-car4`、`hankyu-2300-car1`、`hankyu-2300-car4`、`hanshin-1000-car1`、`hanshin-1000-car5`、`osaka-metro-400-car1`、`osaka-metro-400-car4`）× `light`（1440 px）、`dark`（1440 px）、`narrow`（390 px）= **36 张 PNG**。
- 实测指标：36 张全部 `docOverflow: false`、`consoleErrors: []`、`pageerror: 0`。
- 初审与修复：
  1. 首轮由只读子代理逐张检查全部 36 张后，发现 **PRiVACE `2350` 形**两处真实问题：一是将正常发售但设施有差异的 11 席误标 `restricted-sale` 导致满黑/满白斜线压过席号文字；二是 `SEAT_LENGTH = 760 mm` 导致 `10C`–`14C` 3 字符席号与双向箭头间距偏紧。已移除 `restricted-sale` 改写点选注记，并将 `SEAT_LENGTH` 放宽至 `860 mm`。
  2. 子代理报告的 `osaka-metro-400-car4.png`「靠背全在左侧」与 `hankyu-2300-car4.png`「缺贯通道」经主会话直接开图复核像素后确认为子代理误读：实际 `400-car4` 上排靠背在右（朝左）、下排靠背在左（朝右），`2300-car4` 两端均有贯通道矩形。
  3. 修复 `hankyu-privace.ts` 后已重截全部 36 张并直接目视复核 `light/hankyu-2300-car4.png` 与 `dark/hankyu-9300-privace-car4.png`：席号留白充裕、无斜线干扰、深浅色对比度清晰、无重叠、无裁切、390 px 无页面横向溢出。
  4. 窄屏备注：8 节编组的车厢条在 390 px 下按既有 `SeatLayoutViewer` 横向滚动设计只显示约 7 节（未撑破页面），6 节编组 1–6 全显。

## 3. Verification Results (Real Runs Only)

全部命令在 `E:\Workteree\SENKIRO\gm-seat-layouts` 实跑，设置 `$env:TURBO_CACHE_DIR = 'E:\Workteree\SENKIRO\gm-seat-layouts\.turbo\cache'`。

| 命令 | 退出码 | 备注 |
| --- | --- | --- |
| `pnpm --filter @senkiro/rolling-stock test` | 0 | 8 个测试文件，77 项通过（含 `seat-layout-data.test.ts` 46 项、`seat-layout-viewer.test.tsx` 11 项及全 12 款车方向键全席可达性测试） |
| `pnpm check` | 0 | Biome 检查 1,601 个文件 0 错误 0 警告；Turbo 28 包 typecheck 全部通过 |
| `pnpm build` | 0 | Turbo 28 包 build 全部通过（26 cached, 28 total） |

未运行：其他包单元测试、`pnpm test:e2e`、真实读屏软件（未改 `apps/web` 或 `station-3d` / `world-3d-*`，仅在 jsdom 测过角色与朗读文案）。

## 4. Batch 2 Delivered Scope（其他 5 款 + `catalog.ts` 8 条补录）

### 车厢覆盖与核实程度

| 车型 | 覆盖 | 排列 | 席号 | 座席数核对（图上 / 公布） | 特殊车厢与设备 |
| --- | --- | --- | --- | --- | --- |
| 新干线 E5 / H5 系 | 10 节全有 | 推定 | 普通车 2–4/6–8 号车与 10 号车官方；1/5/9 号车未查到 | `29/100/85/100/59/100/85/100/55/18`（合 `731`） | 9 号车绿色车厢（`seatClass: 'green'`）；10 号车 Gran Class 2+1 `1A–6C`（复用 `seatClass: 'premium'`）；1/5/9 号车轮椅空间及欠番席号留 `not-found`；注记 723 席行李架改造版与 TRAIN DESK 未另拆编组 |
| JR 东海 315 系 | 0 番台 8 节 + 3000 番台 4 节 | 推定 | 本车没有 | 8 节 `44/56×6/49`（合 `429`，定员 `1,196`）；4 节 `44/56/56/49`（合 `205`，定员 `580`） | 全长条席（扉间 11 人、车端 4 人、8 处橙色优先席）；8 节 2 号车弱冷房车；`bodyLengthMm` 保留 `null`（公开 20,100 mm 为连结面长） |
| 名铁 2000 系（ミュースカイ） | 4 节全有（注记重联 8 节） | 推定 | 未查到 | `44/45/48/44`（合 `181`） | 全车特别车；2 号车设厕所、洗手台、轮椅空间及 1 席轮椅优先席（第三方提及 `12D` 未直证故不标席号）；3 号车设两处行李处 |
| JR 北海道 733 系 3000 番台 | 6 节全有（含 4 号车 u-seat） | 推定 | 普通车无；u-seat 未查到 | `46/52/48/43/52/47`（合 `288`，定员 `821`） | 3 号车大型无障碍厕所；4 号车 u-seat 2+2 11 排减 `11D`（`43` 席）+ 两端行李处 + `x: 15800` 轮椅空间（`1,200 × 980 mm`，已与 `11C` 留出净空）；`roofHeightMm` 保留 `null` |
| 函馆市电 9600 形（らっくる号） | A/B 两节关节电车全有 | 推定 | 本车没有 | 图上 `16 + 15 = 31`（仅公布整列 `31` 席 / 定员 `62`，分节填 `null`） | 车体 `6,150 × 2,340 mm`；单侧前折门 + 双侧中滑门；驾驶室后前向 2 人席；中央关节转盘连结；`2` 处轮椅空间位置与折叠席未细拆 |

### Batch 2 补录 `catalog.ts`（共 8 条）

按 `INBOX.md`（`2026-12-26 18:20` & `2026-12-27 10:05`）授权追加 8 条非主打条目（`featured: false`、`factConfidence: 'representative'`、`modelNature: 'representative'`、`archiveLinks: []`、`retrievedAt: '2026-12-27'`，主打六款未动）：
`sk:vehicle:jp:hankyu-2300`、`sk:vehicle:jp:hanshin-1000`、`sk:vehicle:jp:osaka-metro-400`、`sk:vehicle:jp:shinkansen-e5-h5`、`sk:vehicle:jp:jr-central-315`、`sk:vehicle:jp:meitetsu-2000`、`sk:vehicle:jp:jr-hokkaido-733-3000`、`sk:vehicle:jp:hakodate-9600`。
运营商 ID 均对齐 `packages/data-japan/src/generated/national-rail.ts`（如名铁 `sk:operator:jp:ksj-8fd67facf0`、JR 北海道 `sk:operator:jp:ksj-75fa109132`、函馆市 `sk:operator:jp:ksj-42caba25f8`）。

### Batch 2 缺失与诚实说明（`gaps` 与修复记录）

- **修复记录**：`hakodate-9600.ts` 补导 `factSource`；`jr-hokkaido-733-3000.ts` 将 4 号车 `u-seat` 轮椅空间从 `x: 14730`（与 `row-11C` 重叠）移至 `x: 15800`（`1,200 × 980 mm`），与 `11C` 及右侧行李处完全分离。
- **E5 / H5**：未直读官方逐车 PDF，1/5/9 号车欠番与 723 席行李架改造版、TRAIN DESK 未拆编组。
- **JR 东海 315**：`クハ314` 厕所侧精确席数分配与 3000 番台弱冷房车设置未直证。
- **名铁 2000**：未取得官方 PDF 平面图；正式席号（含 `12D` 提及）与行李架对应车窗常闭排位未直证。
- **JR 北海道 733-3000**：维基百科记单开门宽 `1,150 mm`，`jrrollingstock`（1000 番台）记 `1,200 mm`；u-seat 官方 PDF 与普通车优先席分布未直证。
- **函馆 9600**：官网仅公布整列 `31` 席 / 定员 `62`，分节席数、门宽、优先席与折叠轮椅座椅精确坐标均未公开，图中分节 `capacity` 填 `null`。

### Batch 2 视觉自检截图

- 路径：`E:\Workteree\SENKIRO-evidence\2026-12-26\p4-seat-layouts-other\`（不入 Git，不在 C 盘）
- 覆盖：13 个关键视图（`e5-h5-car1/5/9/10`、`jr-central-315-car1/2/8`、`meitetsu-2000-car2/3`、`jr-hokkaido-733-3000-car1/4`、`hakodate-9600-a/b`）× `light`（1440 px）、`dark`（1440 px）、`narrow`（390 px）= **39 张 PNG**。
- 实测指标：全部 39 张 `docOverflow: false`、`consoleErrors: []`、`pageerror: 0`，座席数与表头及 `metrics.json` 一致。
- 目视结论（只读子代理全量检查 39 张 + 主会话直接复核 `light/e5-h5-car1.png`、`light/e5-h5-car10.png`、`light/jr-hokkaido-733-3000-car4.png`）：
  1. 全部 39 张无元素重叠、无文字裁切、无斜线干扰、无深浅色对比度缺陷、390 px 无页面横向溢出。
  2. `jr-hokkaido-733-3000-car4` 轮椅空间与 `11C`、右侧行李处及车门之间净空清晰；`meitetsu-2000-car2` 单人轮椅优先席、轮椅空间、厕所与门位分离清晰；`hakodate-9600-a/b` 单侧前折门、双侧中滑门、中央关节及驾驶室后前向 2 人席均准确（图例顺序 A/B 略有差异，因 `seats` 首现顺序不同，属正常现象）。
  3. **既有共享组件观察（未改 `SeatPlan.tsx`）**：E5/H5 四节车（25.0 m / 26.5 m）在 1440 px 桌面端内层容器 `1320 px` 下触发横向滚动（`1370/1320` 与 `1451/1320`，静态截图右侧车鼻/服务区/贯通道被容器裁剪），原因与既有 Batch 0 `N700S` 相同（`SeatPlan.tsx` 固定最小比例 `minWidth: totalWidth`）；已列入 `## Contract Requests` 供后续 UI 评估。

## 5. Batch 2 Verification Results (Real Runs Only)

全部命令在 `E:\Workteree\SENKIRO\gm-seat-layouts` 实跑，设置 `$env:TURBO_CACHE_DIR = 'E:\Workteree\SENKIRO\gm-seat-layouts\.turbo\cache'`（已确认 `E:\Workteree\.full-test.lock` 解除静音锁后运行）。

| 命令 | 退出码 | 备注 |
| --- | --- | --- |
| `pnpm install --frozen-lockfile --prefer-offline --ignore-scripts` | 0 | 合入 `170aa00` 后同步缺失依赖（`+6`，3.5s，未改 `pnpm-lock.yaml`） |
| `pnpm --filter @senkiro/rolling-stock test` | 0 | 8 个测试文件，**88 项全过**（含 `seat-layout-data.test.ts` 57 项、`seat-layout-viewer.test.tsx` 11 项、`archive-inventory.test.ts` 4 项） |
| `pnpm check` | 0 | Biome 1,651 文件 0 错误 0 警告；Turbo **28/28** typecheck 全部通过（补装依赖前首次运行曾因缺 `@gltf-transform/core` / `meshoptimizer` 报 `@senkiro/rail-3d-assets` 失败，补装后重跑退出 0） |
| `pnpm build` | 0 | Turbo **28/28** build 全部通过 |
| `pnpm --filter @senkiro/web test` | 1 | 43 文件通过 / 2 失败（427/429 项）：(1) `tests/journey-vehicles/vehicles-catalog.test.tsx:62` 预期 `18` 实收 `26`（因授权补录 8 条目录；禁改 `apps/web/**`）；(2) `tests/atlas-real-data.test.ts:132` 在 45 并发下 30s 超时 |
| `pnpm --filter @senkiro/web exec vitest run tests/atlas-real-data.test.ts` | 0 | 单跑复验 **21/21** 通过（3.6s），确认上述超时为并发抢核所致、非回归 |
| `pnpm --filter @senkiro/web fonts:check` | 1 | 缺 **24 个 CJK 字形**：`减卫吧坞婴宣扩拉拥挤掀术朱杯玫紧臆誌銘钩`（按主控指示**未重新生成字体**） |

## 6. Batch 3 Delivered Scope（关东 11 款 + 6 条 `catalog.ts` 补录）

### 车厢覆盖与核实程度

| 车型 | 覆盖 | 排列 / 席号 | 座席数核对（图上 / 公布） | 特殊车厢与设备 |
| --- | --- | --- | --- | --- |
| E235-1000 | 基本 11 节（F）+ 付属 4 节（J） | 推定 / 普通无、绿车未查到 | 绿车 `90/90`（基本定员 `1,410`，付属 `597`；普通逐车未公布） | 4/5 号车双层绿色车（`810 mm` 单开门、`2,900 mm` 宽）；1/6/增 1 无障碍厕所；每车自由空间；先头驾驶室后 4 人座 |
| E233-0 | 中央线快速 12 节贯通 | 推定 / 普通无、绿车未查到 | 绿车按 90 席结构绘制（改造后逐车未公布填 `null`） | 4/5 号车双层绿色车（**`1,300 mm` 双开门**，4 号车含通过台厕所）；6 号车无障碍厕所与轮椅位；注记未改造 T71 与分割 H 编成 |
| E233-3000 | 基本 10 节 + 付属 5 节 | 推定 / 普通无、绿车未查到 | 绿车按 90 席结构绘制（逐车未公布填 `null`） | 1/2/9/10/14/15 号车半横排 4 人对坐包厢（包厢数未核实故标推定）；4/5 号车双层绿色车（`810 mm` 单开门）；1/10/11 无障碍厕所，6 号车一般厕所 |
| E259 | 成田特快 / しおさい 6 节 | 推定 / 未查到 | `40/56/56/56/54/28`（合 `290`） | 1 号车厕/小便/洗手；2–5 号车三层行李架；5 号车轮椅单人席（2 席折叠补助席未画）；6 号车绿色车含无障碍厕、多目的室与准备室；`935 mm` 单开门 |
| E353 | 基本 9 节（4–12）+ 付属 3 节（1–3） | 推定 / 未查到 | 9 号车绿色车 `30` 席（基本合 `524`，付属合 `150`；普通逐车未公布） | 2/9 号车无障碍厕；10 号车 2 处轮椅位；1/3/5/7/10/12 行李架；单开门宽未公布按 `900 mm` 推定 |
| 东京地铁 17000 | 10 节 + 8 节 | 推定 / 本车没有 | 10 节总定员 `1,518`，8 节 `1,210`（先头 `143` / 中间 `154`，座席数未公布） | 长条席 `460 mm`；每车自由空间；门宽按 `1,300 mm` 推定；优先席与弱冷房车因官网 403 未核实 |
| 东京地铁 18000 | 10 节 | 推定 / 本车没有 | **`44※/51×8/44※`**（公布 `45×2+51×8=498`，总定员 `1,508`） | 先头车对称排 `5+7+7+3` 得 44 席，与公布 45 席差 1 席已写入 `capacity.difference` 不臆造；门宽 `1,300 mm` 推定 |
| 东京地铁 2000 | 丸之内线 6 节 | 推定 / 本车没有 | `36/44×4/36`（座席合 `248`；**`published.total` 留 `null`**） | `18 m` 级 3 门第三轨标准轨无受电弓；每车池袋端自由空间；大圆窗分布未直证；资料记整列 `752` 而单车之和 `122×2+137×4=792`（差 `40` 人），因官网 403 未核实故留 `null` |
| 东急 2020 | 田园都市线 10 节 | 推定 / 本车没有 | 逐车未公布填 `null` | 门宽 `1,300 mm`；车端 3 人全部为优先席；每车 1 处轮椅空间、2 号车 2 处；`bodyLengthMm` 在 `catalog.ts` 保留 `null` |
| 小田急 70000 GSE | 浪漫特快 7 节 | 推定 / 未查到 | `56/60/64/40/64/60/56`（合 `400`） | 1/7 号车前端 **16 席展望席**（驾驶室位于上方二层，一层图不画驾驶室避免遮挡）；2/6 号车女厕与小便间；4 号车无障碍厕、小便间、多目的室、准备室与轮椅位；`900/910 mm` 单开门 |
| 横滨高速 Y500 | 港未来线 8 节 | 推定 / 本车没有 | `48/51/54×4/51/48`（先头 `141` / 中间 `152`） | 门宽 `1,300 mm`；2/7 号车轮椅空间；优先席仅设车端；`bodyLengthMm` 在 `catalog.ts` 保留 `null` |

### Batch 3 补录 `catalog.ts`（+6 条，总计 `26 → 32`）

- 已补录：`sk:vehicle:jp:jr-east-e353`、`tokyo-metro-18000`、`tokyo-metro-2000`（已去掉有争议的 `752` 总定员简述）、`tokyu-2020`、`odakyu-70000`、`yokohama-y500`（`tokyo-metro-17000` 原已在库）。
- **严格未碰** Claude `P4-S8` 的 4 款（仅放入 `seat-layout-data.test.ts` 的 `CATALOG_PENDING_IDS` 豁免）：`jr-east-e235-1000`、`jr-east-e233-0`、`jr-east-e233-3000`、`jr-east-e259`。
- 运营商 ID 均对齐 `national-rail.ts`（东急 `sk:operator:jp:tokyu`、小田急 `sk:operator:jp:odakyu`、东京地铁 `sk:operator:jp:tokyo-metro`、JR 东日本 `sk:operator:jp:jr-east`、横滨高速铁道 `sk:operator:jp:ksj-d2d012d773`）。

### Batch 3 修复记录与视觉自检截图

- **修复记录**：
  1. `tokyo-metro-2000.ts`：单车定员和 `792` vs 资料摘录 `752`，`published.total` 诚实改为 `null` 并在注记与 `gaps` 明写差异；同时将中间车 `free-space` 移至右侧（池袋端）。
  2. Batch 3 全部 11 个文件的 `LayoutGap` 补齐必填 `checked` 核查网址（通过 `tsc -p tsconfig.build.json`）。
  3. `seat-layout/index.ts` 导入按 Biome 规则排序（`tokyo-metro-2000` 排在 `17000` 前）。
  4. **视觉自检重大缺陷修复**：首轮只读子代理审查 60 张 PNG 时发现 `formation.ends` 多写了「方向 / 方面」，与 `messages.ts` 模板 `{end}方向 / {end}方面` 叠加渲染出「**方向方向 / 方面方面**」。已一次性清除全部 11 个 Batch 3 文件中的多余后缀（Batch 0/1/2 经全量检索无此问题），补格式后重截全部 60 张并直接复核。
- **截图路径**：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-seat-layouts-kanto\`（不入 Git，不在 C 盘）
- **覆盖**：20 个关键视图（`e235-1000-car1/4/5`、`e233-0-car4`、`e233-3000-car2/4`、`e259-car1/5/6`、`e353-car9/10`、`metro-17000-car1`、`metro-18000-car1`、`metro-2000-car1/2`、`tokyu-2020-car2`、`odakyu-70000-car1/4`、`yokohama-y500-car1/2`）× `light` / `dark` / `narrow`（390 px）= **60 张 PNG**。
- **实测指标**：60 张全部 `docOverflow: false`、`consoleErrors: []`，桌面端 20 个视图全部 `planScrollW: 1320 / planClientW: 1320`（无横向内滚或裁剪）。
- **目视结论**：只读子代理全检 60 张 + 主会话直接复核首轮 `light/e235-1000-car1.png`、`light/odakyu-70000-car1.png` 及重截后 `light/e235-1000-car1.png`、`narrow/e233-0-car4.png`：`方向方向 / 方面方面` 已完全消除（现显 `← 久里浜 · 逗子方向`、`← 东京方向`）；双层绿色车上下层与楼梯清晰，1,300 mm 双开门与 810 mm 单开门宽度差异一目了然，小田急 70000 16 席展望席完整收容在车鼻内无遮挡，深浅色对比度正常、无重叠裁切、390 px 无页面横向溢出。

## 7. Batch 3 Verification Results (Real Runs Only)

全部命令在 `E:\Workteree\SENKIRO\gm-seat-layouts` 实跑，设置 `$env:TURBO_CACHE_DIR = 'E:\Workteree\SENKIRO\gm-seat-layouts\.turbo\cache'`（均确认 `E:\Workteree\.full-test.lock` 无 `timing run` 后运行）。

| 命令 | 退出码 | 备注 |
| --- | --- | --- |
| `pnpm --filter @senkiro/rolling-stock test` | 0 | 8 文件 / **106 项全过**（含全 28 款校验、三语齐全检查、方向键全席可达性测试；`task-428`） |
| `pnpm build` | 0 | Turbo **28/28** build 全部通过（`task-428`；其后仅改 `jr-east-e233-3000.ts` 单行换行格式） |
| `pnpm check` | 0 | Biome **1,663 文件 0 错误 0 警告**；Turbo **28/28** typecheck 通过（于 `jr-east-e233-3000.ts` 排版修正后实跑通过） |
| `pnpm --filter @senkiro/web test` | 1 | 44 文件通过 / 1 失败（428/429 项）：仅 `tests/journey-vehicles/vehicles-catalog.test.tsx:62` 硬编码 `toHaveLength(18)` 实收 `32`（禁改 `apps/web/**`；`task-428`） |
| `pnpm --filter @senkiro/web fonts:check` | 1 | **未重生字体**（`task-428`）：`Missing 31 CJK codepoints in ('Noto Sans SC', 300) U ('Noto Sans JP', 300): 减卫吧吻坞婴宣徴扩拉拥挤捏掀术朱杯漫献玫`（脚本输出前 20 个字形；累计由 Batch 2 的 24 个增至 31 个） |
| `node .../p4-seat-layouts-kanto/_harness/capture.mjs` | 0 | 60 张 PNG 全部 `overflow=false`、`errors=0`（`task-428` 修复 `方向方向` 后重截） |

## 8. Contract Requests

1. ~~`catalog.ts` 补录 Batch 1 三款~~：已于 Batch 2 完成（连同 Batch 3 共新增 14 条：Batch 2 +8，Batch 3 +6，目录 `18 → 32`）。
2. **`P4-S8` 移交项**：`jr-east-e235-1000`、`jr-east-e233-0`、`jr-east-e233-3000`、`jr-east-e259` 未加进 `catalog.ts`，现仅列于 `seat-layout-data.test.ts` 的 `CATALOG_PENDING_IDS`；待 Claude `P4-S8` 补录并汇合后可移除豁免。
3. **`apps/web/tests/journey-vehicles/vehicles-catalog.test.tsx:62`**（禁改 `apps/web/**`）：硬编码 `toHaveLength(18)`，本分支当前实收 `32`（汇合 `P4-S8` 另加 4 条后由主控统一重算）。
4. **字体子集累计缺字**（`fonts:check` 退出 1，禁自行重生）：`Missing 31 CJK codepoints in ('Noto Sans SC', 300) U ('Noto Sans JP', 300): 减卫吧吻坞婴宣徴扩拉拥挤捏掀术朱杯漫献玫`（脚本仅回显前 20 字，请在汇合后统一跑 `fonts:subset`）。
5. **（可选 UI 优化）`SeatPlan.tsx` 桌面端长车横向滚动提示**：25.0–27.35 m 新干线车（`N700S`、`E5/H5`）在 1320 px 容器下因固定 `minWidth: totalWidth` 出现 50–131 px 横向内滚且静态无渐隐提示，建议后续评估（Batch 3 所有 18–21.43 m 车型桌面端均完整落框无内滚）。

## 9. Open-Source & Honesty Self-Check

- 无新增依赖，无 `pnpm-lock.yaml` 修改。
- 全部 28 款席位图均标注来源网址、取得日期与许可说明；未收录官方席位图原图或第三方照片，图上无商标。
- 无 `.glb` / `.png` / `.jpg` 入库；证据截图全部在 `E:\Workteree\SENKIRO-evidence\`。
- 未查到的分节席数、双层平屋缺席、门宽、优先席、`752/792` 定员矛盾及 `bodyLengthMm` / `roofHeightMm` 均如实标 `null`、`not-found`、`capacity.difference` 或写入 `gaps`（均附 `checked` 网址），未编造数据。
