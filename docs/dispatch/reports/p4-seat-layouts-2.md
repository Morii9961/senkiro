# Dispatch Report — P4-S5-G（Batch 1：关西 5 款 + 近铁 80000 订正）

- **Status**：READY_FOR_MERGE（Batch 1：关西 5 款 + 近铁 80000 `サ80300` 订正）
- **Branch**：`gm/p4-seat-layouts`
- **Base Commit**：`66b3abf`
- **Head Commit**：本报告所在提交（提交前哈希于汇报消息给出）
- **Model Used**：Gemini 4 Neon · High

## 1. Owned Paths Check

YES。仅修改或新建以下允许路径内的文件（无 `pnpm-lock.yaml`、根目录配置、`catalog.ts` 或其他包改动）：

- `packages/rolling-stock/src/seat-layout/data/kintetsu-80000.ts`（订正）
- `packages/rolling-stock/src/seat-layout/data/jr-west-323.ts`（新增）
- `packages/rolling-stock/src/seat-layout/data/hankyu-privace.ts`（新增，2300 与 9300 共用 PRiVACE `2350` 形布局）
- `packages/rolling-stock/src/seat-layout/data/hankyu-9300.ts`（新增）
- `packages/rolling-stock/src/seat-layout/data/hankyu-2300.ts`（新增）
- `packages/rolling-stock/src/seat-layout/data/hanshin-1000.ts`（新增）
- `packages/rolling-stock/src/seat-layout/data/osaka-metro-400.ts`（新增）
- `packages/rolling-stock/src/seat-layout/index.ts`（注册新增 5 款）
- `packages/rolling-stock/tests/seat-layout-data.test.ts`（更新近铁 80000 断言并补充关西 5 款校验；对尚未入库 `catalog.ts` 的 3 款显式列于 `CATALOG_PENDING_IDS`）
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

## 4. Contract Requests

请 Claude 主控 / 车型目录负责人将以下 3 款关西车型补录进 `packages/rolling-stock/src/catalog.ts`（本单写区禁改该文件）：

1. `sk:vehicle:jp:hankyu-2300`（阪急電鉄 2300 系，2 代）
2. `sk:vehicle:jp:hanshin-1000`（阪神電気鉄道 1000 系）
3. `sk:vehicle:jp:osaka-metro-400`（Osaka Metro 400 系）

补录后可移除 `packages/rolling-stock/tests/seat-layout-data.test.ts` 中的 `CATALOG_PENDING_IDS` 豁免集合，恢复对全部席位图车型的目录强校验。

## 5. Open-Source & Honesty Self-Check

- 无新增依赖，无 `pnpm-lock.yaml` 修改。
- 全部新增来源均标注网址、取得日期（`2026-12-26`）与许可说明。
- 未收录任何官方席位图原图或第三方照片，图上无商标。
- 无 `.glb` / `.png` / `.jpg` 入库；证据截图全部在 `E:\Workteree\SENKIRO-evidence\2026-12-26\p4-seat-layouts-kansai\`。
- 未查到的优先席、门宽、逐段席数均如实标 `null` 或 `capacity.difference`，未编造席号。
