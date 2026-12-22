# Dispatch Report — P4-S1（全国车站、市区町村与 PMTiles 管线）

- **Status**: `READY_FOR_MERGE`（合并后需由主控重锁 `pnpm-lock.yaml`，见 §4）
- **Branch**: `feat/p4-japan-pmtiles`
- **Base Commit**: `c21d4c8`
- **Head Commit**: 本报告所在提交；代码终点为 `8210e7a`
- **Model Used**: Claude Opus 5.6

## 1. Owned Paths Check

- 改动全部在 `ownedPaths` 内：`YES`。涉及 `packages/data-japan/**`、`packages/data-pipeline/src/{ksj-national-*,index}.ts`、`packages/data-pipeline/tests/ksj-national*`、`scripts/tiles/**` 和本报告。
- `tiles/japan-national.pmtiles`、`src/generated/national.ts`、`src/index.ts`、`tests/japan-national.test.ts`、`apps/**` 与 `pnpm-lock.yaml` 相对基线没有差异。

## 2. Milestones Completed

- [x] M1 全国车站目录与既有 ID 对照：`be9cf72`
- [x] M2 市区町村、线路属性与仓外 PMTiles：`a9f5bad`
- [x] M3 PostGIS 导入与时刻表适配器：`e55e0ef`，构建修正 `8210e7a`

接手时工作区里的未提交草稿审查后保留。三条人工复核条目和一条源数据修正，都已对照 N02-25 原始记录重新核实。

### 2.1 数量与口径

| 项目 | 数量 | 说明 |
|---|---|---|
| 车站 | 9,515 | 同一运营者、同一站组算一站。东京站的 JR 东日本与 JR 东海分开算 |
| 站组 | 9,046 | N02 的 `N02_005g`：同名且相距 300 m 以内，不分运营者 |
| 站代码 | 10,154 | N02 的 `N02_005c`，每条线路各一个；源记录 10,234 条 |
| 运营者 | 176 | 按 N02 的运营公司名 |
| 线路 | 596 | 按「运营者 + 线路名」。N02 用的是法定或内部线路名（如 `12号線大江戸線`），不等于运行系统 |
| 市区町村 | 1,898 | 见下 |

- 官方口径的市区町村是 1,741（1,718 市町村 + 23 特别区）。N03 把 20 个政令市拆成 171 个区，另含北方四岛 6 村：1,741 − 20 + 171 + 6 = 1,898，完全对上。7 个 `所属未定地` 代码不计入。
- 车站数没有可直接对比的官方总数。换乘站按公司数还是按地点数，结果就在 9,515 与 9,046 之间变化；N02 还包含钢索铁道、单轨、新交通和路面电车。**没有另查铁道统计年报的数字**，引用车站总数时应写明口径。
- 线路的事业者种别：新干线 9、JR 在来线 170、公营 44、民营 277、第三部门 96。

### 2.2 与既有车站 ID 对照

| 目录 | 车站 | 自动匹配 | 人工复核后匹配 | 未匹配 |
|---|---|---|---|---|
| 关西 | 878 | 877 | 1 | 0 |
| 关东 | 482 | 480 | 2 | 0 |
| 合计 | 1,360 | 1,357 | 3 | **0（匹配率 100%）** |

- 自动匹配要求四项同时成立：站代码存在、运营者一致、规范化站名一致、距站台不超过 300 m。实际最大距离 131 m。
- 三条人工复核：
  - `osaka-metro-namba`：N02 写「難波」，目录写「なんば」，三个站代码相同。
  - `toei-oedo-shinjuku` 与 `keio-new-line-shinjuku`：原目录两站都登记了 003708 和 003715。N02 中 003715 属大江户线、003708 属新宿线，据此分开。
- 同名但保留为两站的有一处：JR 武藏小杉。既有 ID `sk:station:kanto:jr-east-musashi-kosugi` 登记的是横须贺线一侧（004301，N02 记作東海道線），南武线站台（004297）在 N02 是另一站组，代表点相距 393 m，得到新 ID `sk:station:jp:ksj-004297`。没有硬并，列在 `STATION_NAMESAKES`。是否视为同一站需要主控或 Morii 决定。
- 对照表：`@senkiro/data-japan/prior-ids`。未匹配表已接好，目前为空。

### 2.3 车站所在市区町村

- 9,292 站判定成功，223 站为 `null`：222 站 50 m 内有另一市区町村，1 站（大井競馬場前）的代表点在运河上，距品川区 1 m。候选代码与距离见 `UNRESOLVED_STATION_MUNICIPALITIES`。
- 223 站中有 218 站的候选都在同一都道府县，因此仍给出都道府县；只有 5 站连都道府县也为 `null`。
- 交叉校验：与 Phase 3.5 关东县表双方都有值的 478 站全部一致。与关西 2020 普查归属双方都有值的 766 站中，762 站一致，4 站不同，均在区界附近：向日町、北伊丹、谷町九丁目、天王寺（Osaka Metro）。边界年份与站点坐标都不同，关西乘车证据仍沿用原目录，没有改动。
- PostGIS 独立复核：9,292 站全部落在所判区域内，且不落在第二个区域内。

### 2.4 瓦片包

`E:\Workteree\SENKIRO-packs\tiles\japan\2026.12.22-1\`，合计约 33.9 MiB。

| 文件 | 字节 | 图层与级别 | 瓦片数 | 最大单瓦片 |
|---|---|---|---|---|
| `japan-rail.pmtiles` | 7,388,461 | `rail` z3–13、`platforms` z11–13、`stations` z6–13 | 11,061 | 159 KB |
| `japan-municipalities.pmtiles` | 13,427,791 | `municipalities` z3–12、`municipality_labels` z7–12 | 11,329 | 62 KB |
| `japan-municipalities.geojsonl.gz` | 14,743,245 | 最细边界，供 PostGIS 导入 | — | — |

- SHA-256 在 `pack-index.json` 与 `src/generated/tile-pack.ts`，两处一致。索引记录的构建提交是 `a9f5bad`，其后没有影响瓦片的改动。
- 市区町村边界分三级简化（约 390 m、55 m、8 m），共用边界只简化一次，相邻区域不会裂缝。
- P4-W0-S1 工作树（`2bf687d`）的 `parseResourcePackIndex` 与 `assertResourcePackFiles` 接受这个包。
- 在内置浏览器用预览页看过全国、大阪、新宿、冲绳四处，控制台无报错。

### 2.5 抽查 31 站

期望的市区町村先按公开地址写下，再与产出比对，全部一致；已固化为测试（`tests/station-samples.ts`）。「判定依据」为 N02-25 站代码加 N03-2026 边界内的点位判定。

| 站名 | 运营者 | 市区町村 | 车站 ID | 站代码 | 覆盖类型 |
|---|---|---|---|---|---|
| 稚内 | 北海道旅客鉄道 | 01214 北海道稚内市 | `sk:station:jp:ksj-000001` | 000001 | 北海道，日本最北的车站 |
| 根室 | 北海道旅客鉄道 | 01223 北海道根室市 | `sk:station:jp:ksj-000140` | 000140 | 北海道，根室本线终点 |
| 函館駅前 | 函館市 | 01202 北海道函館市 | `sk:station:jp:ksj-000458` | 000458, 000459 | 北海道，公营路面电车 |
| 那覇空港 | 沖縄都市モノレール | 47201 沖縄県那覇市 | `sk:station:jp:ksj-010138` | 010138 | 冲绳，跨座式单轨 |
| てだこ浦西 | 沖縄都市モノレール | 47208 沖縄県浦添市 | `sk:station:jp:ksj-010125` | 010125 | 冲绳，2019 年延伸段终点 |
| 広島駅 | 広島電鉄 | 34103 広島県広島市南区 | `sk:station:jp:ksj-008038` | 008038 | 路面电车，政令市的区 |
| はりまや橋 | とさでん交通 | 39201 高知県高知市 | `sk:station:jp:ksj-009117` | 009117, 009118, 009123, 009124 | 路面电车 |
| 長崎駅前 | 長崎電気軌道 | 42201 長崎県長崎市 | `sk:station:jp:ksj-009819` | 009819, 009820 | 路面电车 |
| 芳賀・高根沢工業団地 | 宇都宮ライトレール | 09345 栃木県芳賀町 | `sk:station:jp:ksj-010160` | 010160 | 路面电车，2023 年开业 |
| 久慈 | 三陸鉄道 | 03207 岩手県久慈市 | `sk:station:jp:ksj-000695` | 000695 | 第三部门 |
| 矢島 | 由利高原鉄道 | 05210 秋田県由利本荘市 | `sk:station:jp:ksj-000932` | 000932 | 第三部门 |
| 湯の洞温泉口 | 長良川鉄道 | 21207 岐阜県美濃市 | `sk:station:jp:ksj-004311` | 004311 | 第三部门 |
| 三国港 | えちぜん鉄道 | 18210 福井県坂井市 | `sk:station:jp:ksj-002522` | 002522 | 第三部门，涉及源数据字段修正的线路 |
| 欅平 | 黒部峡谷鉄道 | 16207 富山県黒部市 | `sk:station:jp:ksj-001944` | 001944 | 山岳铁道 |
| 福島 | 東日本旅客鉄道 | 07201 福島県福島市 | `sk:station:jp:ksj-001370` | 001370, 001373, 001374 | 同名异站：福岛县 |
| 福島 | 西日本旅客鉄道 | 27103 大阪府大阪市福島区 | `sk:station:kansai:jr-west-ksj-007091` | 007091, 010170 | 同名异站：大阪 |
| 府中 | 京王電鉄 | 13206 東京都府中市 | `sk:station:jp:ksj-003821` | 003821 | 同名异站：东京 |
| 府中 | 西日本旅客鉄道 | 34208 広島県府中市 | `sk:station:jp:ksj-007677` | 007677 | 同名异站：广岛 |
| 郡山 | 東日本旅客鉄道 | 07203 福島県郡山市 | `sk:station:jp:ksj-001506` | 001506, 001507, 001508, 001509 | 同名异站：福岛县 |
| 郡山 | 西日本旅客鉄道 | 29203 奈良県大和郡山市 | `sk:station:kansai:jr-west-ksj-007433` | 007433 | 同名异站：奈良 |
| 大久保 | 東日本旅客鉄道 | 13104 東京都新宿区 | `sk:station:jp:ksj-003604` | 003604 | 同名异站：东京 |
| 大久保 | 東日本旅客鉄道 | 05211 秋田県潟上市 | `sk:station:jp:ksj-000759` | 000759 | 同名异站：秋田，与东京同属一家公司 |
| 大久保 | 西日本旅客鉄道 | 28203 兵庫県明石市 | `sk:station:kansai:jr-west-ksj-007196` | 007196 | 同名异站：兵库 |
| 大久保 | 近畿日本鉄道 | 26204 京都府宇治市 | `sk:station:kansai:kintetsu-ksj-006378` | 006378 | 同名异站：京都 |
| 白石 | 北海道旅客鉄道 | 01104 北海道札幌市白石区 | `sk:station:jp:ksj-000255` | 000255, 000256 | 同名异站：札幌 |
| 白石 | 東日本旅客鉄道 | 04206 宮城県白石市 | `sk:station:jp:ksj-001269` | 001269 | 同名异站：宫城 |
| 浜松 | 東海旅客鉄道 | 22138 静岡県浜松市中央区 | `sk:station:jp:ksj-007059` | 007059, 007060 | 2024 年行政区重组后的新区 |
| 新宿 | 東日本旅客鉄道 | 13104 東京都新宿区 | `sk:station:kanto:jr-east-shinjuku` | 003693, 003701 | 沿用关东目录 ID |
| 大阪 | 西日本旅客鉄道 | 27127 大阪府大阪市北区 | `sk:station:kansai:jr-west-osaka` | 007068, 007069 | 沿用关西目录 ID |
| 鹿児島中央 | 九州旅客鉄道 | 46201 鹿児島県鹿児島市 | `sk:station:jp:ksj-010047` | 010047, 010048, 010049 | 新干线与在来线同站组 |
| 博多 | 西日本旅客鉄道 | 40132 福岡県福岡市博多区 | `sk:station:jp:ksj-009034` | 009034, 009035 | 九州境内的 JR 西日本车站 |

### 2.6 时刻表适配器

`convertGtfs`（`@senkiro/data-japan/gtfs`）把 GTFS 静态文件转成 `ServiceGraph`，并返回运行日历与问题清单。

- 许可不明、缺署名、或再分发为 `no` / `unknown` 的来源直接拒绝。
- 车站、线路、运营者必须给出显式映射，不按名称猜。
- `trip_id` 不冒充列车番号；近似时刻置 `null`；按间隔运行的班次、时刻倒退的班次整班剔除并列出原因。
- 测试只用 `tests/fixtures/gtfs-synthetic/` 的虚构数据，目录内有说明。没有下载任何真实时刻表。

## 3. Verification Results (Real Runs Only)

以下命令在 `8210e7a` 上运行，之后只增加本报告。Turbo 缓存目录为本工作树的 `.turbo\cache`。

- Command: `pnpm check` → Exit `0`，Biome 无问题，25 个类型检查任务通过。
- Command: `pnpm build` → Exit `0`。首次构建曾因 GTFS 适配器用了 `TextEncoder` 失败（退出 `1`），由 `8210e7a` 修正后重跑通过。
- Command: `pnpm test` → Exit `0`，46 个任务，共 2,129 条测试；其中 `data-japan` 94 条、`data-pipeline` 40 条。原有断言没有改动。

以下命令在各自提交时运行：

- Command: `node --max-old-space-size=8192 scripts/tiles/build.ts pack` → Exit `0`（`a9f5bad`）。
- Command: `node scripts/tiles/verify.ts` → Exit `0`（`a9f5bad`），经 HTTP Range 读回 9,515 站与 1,898 个市区町村，约 7 秒。
- Command: `node --max-old-space-size=6144 scripts/tiles/postgis.ts verify` → Exit `0`（`e55e0ef` 提交前的同一份代码），PGlite + PostGIS 3.7，六张表行数一致，无效边界 0，空间查询全部符合，约 45 秒。
- Command: `node --max-old-space-size=8192 scripts/tiles/build.ts stations municipalities tiles`（空缓存）→ Exit `0`（`e55e0ef`），入库的生成文件与瓦片哈希逐字节不变。

入口包体：`index-*.js` 为 602,352 字节，与 `38ba910` 的构建产物字节数相同；所有网页脚本中都搜不到全国车站数据。

未运行：

- Docker 或真实 PostgreSQL 服务器上的导入（本机没有）。
- R2 上传与线上范围请求；部署说明只对照 Cloudflare 文档核对过命令格式。
- `pnpm test:e2e`：网页代码没有改动。

## 4. Contract Requests

1. **重锁 `pnpm-lock.yaml`**：`packages/data-japan` 新增开发依赖 `@electric-sql/pglite` 0.6.3、`@electric-sql/pglite-postgis` 0.3.3、`pmtiles` ^4.3.0 与 `@senkiro/domain-core`。重锁前 `--frozen-lockfile` 安装会失败。`pglite-postgis` 要求 pglite 正好是 0.6.3，P4-S2 若使用 PGlite 请锁同一版本。
2. **许可知会**：`pglite-postgis` 为 Apache-2.0 与 GPL-2.0-or-later，仅作开发依赖，不进入发布产物。
3. 契约 `ServiceGraph` 没有运行日历字段，适配器另行返回 `calendars`。S 系列要做按日期查询时，需要在契约里补这个类型。

## 5. Open-Source & Honesty Self-Check

- 来源只有 N02-25 与 N03-2026，均为 CC BY 4.0；署名写入瓦片元数据、`pack-index.json`、数据库 `dataset` 表和 `SOURCES.md`。
- 站名、线路名、运营者名按原文保存，没有添加译名。
- 只修正了一条源记录：一段 えちぜん鉄道 三国芦原線 的线路名与运营者写反，见 `src/source-corrections.ts`。
- N02 原始数据的异常照原样保留，例如副都心线新宿三丁目的站台线长 818 m。
- 边界已简化，仅供显示与查找，不是法定界线。

## 6. 偏离派单之处

- 瓦片分成铁路与市区町村两个文件，而不是一个：两者更新周期不同，网页也可以只加载其一。
- 包内多放一份 `geojsonl.gz` 边界数据，供 PostGIS 导入。
- 全国线路 ID（`sk:line:jp:ksj-<哈希>`）是新命名空间，没有覆盖关西、关东的线路 ID：KSJ 线路与运行系统不是一一对应，关系放在 `relatedLineIds`。

## 7. 遗留事项

- JR 武藏小杉两个站组是否合并，见 §2.2。
- 下一版 N02 必须把本目录当作既有目录再做一次对照，因为新增线路可能改变站组的最小站代码。
- 足迹地图尚未接入新瓦片，由 P4-S4 处理。
