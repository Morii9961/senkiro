# 全国铁道底图与分层区域数据调研（P3.5-W3-S3）

| 项目 | 内容 |
|---|---|
| 派单 | P3.5-W3-S3（第二轮第 6 条，足迹全国大地图） |
| 执行者 | Claude Haiku 5.5 |
| 工作树 / 分支 | `E:\Workteree\SENKIRO\p35v2-national-research` / `feat/p35v2-national-research` |
| 开工基线 | HEAD `5094a31345b80da6f20d49b4f75fd256abc85523`（与 `integration/phase-3.5` 同），工作区干净 |
| 调研日期 | 2026-12-12（下文「访问日期」均为此日） |
| 性质 | 只写文档，未改任何代码；未新增依赖；未提交任何原始数据 |

---

## 第一节 给总控的裁定事项与推荐

### 1.1 推荐结论（逐条附理由与风险）

**R1 · 全国铁道线形来源：采用 N02 最新版 2025 年度版（N02-25），不沿用仓库现用的 N02-24。**
- 理由：国土数値情報站点上，鉄道データ的最新版已是「2025 年度（令和 7 年度）版」，页面更新履历标注「2026 年 4 月：2025 年度版に更新」（[N02 2025 版数据详情页](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html)，访问日期 2026-12-12）。仓库 `packages/data-kansai/src/kansai/catalog.ts:43-55` 记录的是 N02-24（sourceDate 2024-04-01）。
- 授权：该页「使用許諾条件」写「2020 年（令和 2 年）以降：オープンデータ（CC_BY_4.0）」，「上記以外：商用可」。
- 体量：全国单个 GML zip 14.2MB（实测见第三节）。
- 风险：(a) N02 是国交省数据，站点只是线路代表点（仓库 `MUNICIPALITIES.md` 已记录此限制）；(b) 2025 版字段与 N02-24 文件名不同（`UTF-8/N02-25_RailroadSection.geojson`），`packages/data-pipeline/src/ksj-reader.ts:149-152` 把文件名写死为 `N02-24_*`，升级需改读取器（属于写区外，需总控批准）；(c) 仅以国交省基准年度为准，其后新开通线路可能缺失。

**R2 · 行政区边界来源：采用 N03 最新版 2026 年版（行政区域，基准 2026-01-01）。**
- 页面：[N03 2026 版数据详情页](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2026.html)，访问日期 2026-12-12。页面写「データ基準年月日：2026年（令和8年）1月1日時点」，「このデータの使用許諾条件：オープンデータ（CC_BY_4.0）」，字段包括都道府県名、北海道の振興局名、郡名、市区町村名、政令指定都市の行政区名、全国地方公共団体コード。
- 体量：全国 GML zip「N03-20260101_GML.zip」765.94MB（页面 DownLd 标注，未下载）。全国之外另有分县包（如 `_01` 66.42MB、`_02` 6.89MB、`_03` 24.91MB），可按县分片处理。
- 风险：全国 zip 体积大，第二段需分片构建并控制内存与 raw 目录空间；N03 与仓库现用的 e-Stat 2020 国勢調査边界不同源，关西数据若换源需重做市区町村归属（`packages/data-kansai/src/municipalities/` 依赖 e-Stat，N03 未参与派生，见 `index.ts` 注释）。

**R3 · 地方层级：采用总務省/国交省口径的八地方，并标注「地方」不含三大都市圏。**
- 依据：[国交省用語定義「圏域及び地方」](https://www.mlit.go.jp/totikensangyo/totikensangyo_fr4_000163.html)（访问日期 2026-12-12）原文：「『地方』とは、三大都市圏を除く地域をいう。」并逐一列出：北海道地方；東北地方（青森、岩手、宮城、秋田、山形、福島、新潟）；関東地方（茨城・東京圏を除く、栃木、群馬、埼玉・東京圏を除く、千葉・東京圏を除く、東京都・東京圏を除く、神奈川・東京圏を除く、山梨、長野）；北陸地方（富山、石川、福井）；中部地方（岐阜、静岡、愛知・名古屋圏を除く、三重・名古屋圏を除く）；近畿地方（滋賀、京都府・大阪圏を除く、兵庫県・大阪圏を除く、和歌山）；中国地方；四国地方；九州・沖縄地方。
- 注意：国交省原文把北陸单列；常见的「八地方」把北陸并入中部（此并入关系在检索摘要中出现，未在国交省原文中直接确认，第二段前需再核对一手资料）。「关东」与「关西」在 Morii 反馈里是生活语义区域，与「地方」不完全重合——需要在 UI 上另设「三大都市圏」覆盖层，而不是改写「地方」定义。
- 风险：八地方没有法定定义（检索摘要称「法令等での拘束や完全な定義は無く、慣用的」，未在一手页面核实原文；见第五节）。

**R4 · PMTiles 体量与分级：全国线形按「一个全国文件 + 区域高细节包」分层，不把全国 OSM 底图放进第一包。**
- 全国线形估算约 11–23MB（方法见第三节）；仓库现有测试 `packages/data-kansai/tests/pmtiles-archives.test.ts:36,101,124` 把 `kansai-rail.pmtiles`、`kanto-rail.pmtiles` 限在 10MB 以内、`kanto-rail-vertical.odbl.pmtiles` 限在 5MB 以内。全国包很可能超过 10MB，**改阈值属于测试契约改动，需总控裁定**。
- 推荐：全国包只承载线形与行政边界的低细节层级（z≤9 左右的简化几何）；关东、关西的高细节层继续沿用现有 `kansai-rail.pmtiles` / `kanto-rail.pmtiles`。

**R5 · 底图：全国底图用国交省 N02/N03 派生的海岸线与行政界，不在第一段引入全国 OSM。**
- 理由：Geofabrik 日本全境 `japan-latest.osm.pbf` 当前大小 2.4 GB（[Geofabrik 日本页](https://download.geofabrik.de/asia/japan.html)，访问日期 2026-12-12，页面写「File size: 2.4 GB」）；仓库 `packages/data-kansai/src/basemap/metadata.ts` 中关西、关东 OSM 区域包分别为 356,943,109 B、528,969,714 B。全国 OSM 底图体量约是区域的数倍，且 ODbL 要求派生数据库在再分发时保持 ODbL（见第四节）。
- 风险：N02/N03 不含海岸线细节；若需要海岸线，需另找国土地理院或 OSM 派生的海岸线来源，并核对其授权（本次未查）。

**R6 · D4（全国足迹数据范围）：保持总控已裁定的默认做法，并补一条「未收录」判定规则。**
- 完成度分母只算有站点数据的关西、关东；其他地区灰色显示「未收录」（D4 默认做法，与 `docs/dispatch/mvp-revision/` 裁定一致）。
- 补充：N02 全国版可提供每个地区的线路数量（如 N02-25 含 177 个运营会社名称，见第三节），可用于「已收录线路数 / 国交省线路总数」类副指标，但站级完成度分母仍需 N03 空间归属，第一段不具备。

### 1.2 需要总控裁定的问题

| 编号 | 问题 | 本单推荐 | 若不批准的后果 |
|---|---|---|---|
| Q1 | 线形源是否从 N02-24 升到 N02-25 | 升级 | 第二段沿用 2024 基准，全国底图与关西/关东基准不一致 |
| Q2 | 行政区源是否采用 N03-2026（与关西 e-Stat 边界并存） | 采用，关西边界保持 e-Stat，全国另用 N03，并在 UI 标注来源差异 | 全国与关西边界出现接缝 |
| Q3 | 全国 PMTiles 是否允许超过现有 10MB 测试阈值 | 允许，阈值改为按产物分别设定 | 全国包只能拆更多文件或降低细节 |
| Q4 | 八地方口径：采用「北陸并入中部」的常见八地方，还是国交省九分法 | 采用常见八地方并注明北陸归属 | 地方层级的标题与分母口径需二选一 |
| Q5 | 第二段是否允许新增 N03 读取器（GML 解析）及相关依赖 | 允许以现有 `zip-reader` 与纯 TS 解析为主；若必须引入 GML 解析库，需另行请示 | 无法读取 N03 GML |

---

## 第二节 各层来源、授权与体量

| 层级 | 来源 | 版本 / 基准 | 授权（页面原文） | 体量 | 访问日期 |
|---|---|---|---|---|---|
| 全国铁道线形与站点 | 国土数値情報 鉄道データ（N02） | 2025 年度（令和 7 年度）版，2026 年 4 月更新 | 「2020 年以降：オープンデータ（CC_BY_4.0）」「上記以外：商用可」 | 全国 zip `N02-25_GML.zip` 14.2MB（页面标注）；解压后线形 GeoJSON 14.24MB、站点 GeoJSON 3.26MB（本单实测） | 2026-12-12 |
| 全国行政区边界 | 国土数値情報 行政区域（N03） | 2026 年（令和 8 年）版，基准 2026-01-01 | 「オープンデータ（CC_BY_4.0）」 | 全国 zip `N03-20260101_GML.zip` 765.94MB（页面标注，未下载）；分县包 6.89MB–122.62MB 不等 | 2026-12-12 |
| 八地方口径 | 国交省用語定義「圏域及び地方」 | 现行页面 | 政府公开文书（事实定义） | — | 2026-12-12 |
| 站点官方授权框架 | 国土数値情報ダウンロードサイト利用規約 | 2026 年 3 月 23 日施行 | 以公共データ利用規約（PDL1.0）为基础；要求出典，编辑加工须另注明 | — | 2026-12-12 |
| 日本 OSM（对照） | Geofabrik 日本区域包 | 当前 `japan-latest` | ODbL（OSM 贡献者） | 全国 2.4 GB；关西 356.9 MB；关东 529.0 MB（仓库记录） | 2026-12-12 |

### 2.1 出典记载（来自国土数値情報利用規約 §1.1，原文页面 2026-12-12 可核）
- 基本形：「出典：国土交通省国土数値情報ダウンロードサイト（当該ページのURL）」。
- 编辑加工后：「『国土数値情報（○○データ）』（国土交通省）（当該ページのURL）をもとに○○株式会社作成」。
- 注意：编辑加工后「不得以国家制作的方式公布」。

### 2.2 与仓库现有授权记录的对照
- `packages/data-kansai/src/kansai/catalog.ts:43-55`：N02-24，license 写「公共データ利用規約（第1.0版）/ CC BY 4.0 互換」，与站点页面一致，无冲突；升级到 N02-25 时只需更新 sourceDate、retrievedAt、URL 与 attributionText。
- `packages/data-kansai/src/municipalities/index.ts:14-29`：e-Stat 边界（商用 conditional、redistribution conditional）；N03 不在此派生链中。
- `packages/data-kansai/src/basemap/metadata.ts`：OSM 底图 `shareAlike: true`、ODbL；与 N02/N03 的 CC BY 4.0 不同，**若把 OSM 与 N02/N03 派生在同一数据库中再分发，需按 ODbL 处理**（见第四节）。

---

## 第三节 体积实测与估算

### 3.1 N02-25 实测（只读，原始 zip 存于 scratchpad，未进仓库）
| 项目 | 数值 | 方法 |
|---|---|---|
| 线形要素数 | 21,933 条 `LineString` | `python -I` 解析 `UTF-8/N02-25_RailroadSection.geojson` |
| 线形顶点数（全国） | 404,646 | 同上，递归统计坐标 |
| 线形 GeoJSON 体量（解压后） | 14,239,859 B | zip 内文件大小 |
| 站点要素数 | 10,234 条（`LineString`） | 同上，`Station.geojson` |
| 站点顶点数 | 24,863 | 同上 |
| 站点去重：N02_005c（站编码） | 10,154 | 去重计数 |
| 站点去重：N02_005g（駅グループ码） | 9,046 | 去重计数 |
| 站名去重 | 8,503 | 去重计数 |
| 运营会社名（N02_004）种类 | 177 | 去重计数 |
| 关西 bbox 内顶点 | 42,748（3,268 条线形） | bbox 134.7–136.3 E、34.1–35.4 N |
| 关东 bbox 内顶点 | 47,922（4,014 条线形） | bbox 138.8–140.2 E、35.0–36.1 N |

说明：站点要素的几何类型是 `LineString`（与线形相同），不是点。站点坐标若需要点位，需取线段端点或中点，第二段前需约定。

### 3.2 PMTiles 体量标定（仓库已有产物）
| 产物 | 大小（B） | 对应 N02-25 bbox 顶点 | 每顶点字节 |
|---|---|---|---|
| `packages/data-kansai/tiles/kansai-rail.pmtiles` | 2,418,343 | 42,748 | ≈57 |
| `packages/data-kansai/tiles/kanto-rail.pmtiles` | 1,290,464 | 47,922 | ≈27 |

注意：两者的源数据并非 N02-25，关东为预览子集（`kanto-preview`），两个比值只能当作量级标定，不是精确系数。

### 3.3 全国线形 PMTiles 估算（未实测构建）
- 公式：全国顶点 404,646 × 每顶点字节（27–57）≈ **10.9 MB – 23.1 MB**（z6–z15 全部层级，沿用仓库 `pmtiles-writer.ts` 的 tolerance 3 与层级设置）。
- 含义：全国线形很可能超过现有 10MB 阈值的上限（见 R4）；若只保留低细节层，体量会显著减小，但需要真实构建才能确认。
- 未实测：未运行 `build-kansai`/`pmtiles-writer` 对全国数据构建，因此上述范围仅为估算。

### 3.4 全国行政界 PMTiles 估算（未实测）
- N03-2026 全国 GML zip 765.94MB，解压后体量与顶点数本单未取得（未下载全国包）。
- 无可靠的标定值；仓库 `packages/data-kansai/src/municipalities/generated/boundaries-*.ts` 合计约 5.3MB（TypeScript 文本形式、7 府县、20 米保形简化），仅能说明量级，不能直接换算成 PMTiles。
- 结论：**N03 全国 PMTiles 体量在本单无法给出可靠数字**，需第二段用分县包（如 `_02`、6.89MB）做一次真实构建后再外推。

---

## 第四节 授权要点（对第二段的约束）

1. **N02、N03**：CC BY 4.0（2020 年以后数据）。要求出典；编辑加工后另注明加工。无需 ShareAlike。
2. **国土数値情報站点规约**：PDL1.0 框架，2026 年 3 月 23 日施行。注意：站点规约为总框架，个别数据以数据详情页的「使用許諾条件」为准（N02 页面明确）。
3. **OSM（ODbL 1.0）**：派生数据库再分发须保持 ODbL；展示作品（如地图）需注明「© OpenStreetMap contributors」并链接版权页。检索摘要综述（来源见第七节）；**未逐页核对 OSMF 原文**。
4. **混合派生**：若把 OSM 数据与 N02/N03 合并在同一个 PMTiles 中，按 ODbL 整体处理；仓库已用「独立 ODbL 包」隔离（`metadata.ts` 注释），第二段应保持这一隔离。

---

## 第五节 未找到、未核实、未测的内容（不用推测补空）

| 项目 | 状态 | 说明 |
|---|---|---|
| 八地方的法定或统一定义 | **未找到** | 检索摘要称无法律定义（慣用区分）；国交省原文只给出「地方」九分法（北陸单列）。北陸并入中部的常见口径未在一手页面中确认。 |
| 总務省统计局八地方的正式列表 | **未找到** | 检索结果只有 1997 年就業構造基本調査的十区分等其他口径。 |
| N03 2026 版的都道府県数、市区町村数 | **未找到（未统计）** | 页面未给出总数；本单未下载全国包。 |
| 国土数値情報站点规约的 Shift-JIS 旧版约款（www.mlit.go.jp/kokudokeikaku/gis/agreement.html） | **部分核实** | 页面存在且已下载；编码与检索摘要不一致，逐条内容未核对，不作为现行依据。 |
| OSMF 原始 Licence FAQ / Attribution 页面 | **未逐页核对** | 仅有检索结果摘要。 |
| 全国 PMTiles 实际大小 | **未测** | 只给估算区间。 |
| N03 全国顶点数与 PMTiles 体量 | **未测** | 见 3.4。 |
| N03 4.1 仕様書与 2026 版数据的对应关系 | **未核对** | 仕様書 4.1 版（2026 年 3 月）已读；数据页未标注对应仕様書版本，只标注「2026 年版」。 |
| 日本全境 OSM 海岸线可用性 | **未查** | 本单未查全国海岸线派生来源。 |

---

## 第六节 第二段实现需要的数据管线改动清单（只列出，不改代码）

| 序号 | 位置 | 现状 | 需要的改动 | 是否在写区外 |
|---|---|---|---|---|
| 1 | `packages/data-pipeline/src/ksj-reader.ts:30,149-152` | 文件名与路径写死为 `ksj-n02.zip` 与 `UTF-8/N02-24_*.geojson` | 参数化年度（N02-25 文件名为 `UTF-8/N02-25_*.geojson`） | 是，需总控批准 |
| 2 | `packages/data-pipeline/src/ksj-reader.ts:161-201` | 读取 `N02_001`–`N02_005c`、`N02_005g` | N02-25 字段名已核对一致（站点 properties 含 N02_001、002、003、004、005、005c、005g）；无需改字段映射 | 是，需确认 |
| 3 | 新建 N03 读取器 | 仓库无 N03 读取器（`grep` 无命中） | 新增 N03 行政区读取（字段 都道府県名、市区町村名、全国地方公共団体コード） | 是，需请示 |
| 4 | `packages/data-kansai/src/kansai/catalog.ts:43-55` | N02-24 的 `SourceRecord` | 更新为 N02-25 的 id、URL、sourceDate、license、attributionText | 是，属契约/目录，需请示 |
| 5 | `packages/data-kansai/tests/pmtiles-archives.test.ts:36,101,124` | 10MB、5MB 阈值 | 全国包需新阈值（见 R4 / Q3） | 是，测试改动需请示 |
| 6 | `packages/data-kansai/src/basemap/metadata.ts` | 仅 OSM 区域包 | 若引入全国 OSM，必须另建包并保持 ODbL 隔离；第一段不建议 | 是 |
| 7 | 依赖 | 现有 `zip-reader`、纯 TS PMTiles 写入 | 若 N03 GML 必须引入解析库，需单独请示 | 是 |
| 8 | 原始数据目录 | `E:\Workteree\SENKIRO-raw\` 仅有 OSM 文件，未见 `ksj-n02.zip` | 第二段需下载 N02-25 与 N03-2026 分县包到该目录（不入库） | 不入库，属运维 |

---

## 第七节 来源清单（均于 2026-12-12 访问）

1. 国土数値情報 鉄道データ 2025 年度版数据详情页：https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html（定位：「使用許諾条件」「データ基準年月日」「更新履歴」「N02-25_GML.zip 14.2MB」）
2. 国土数値情報 鉄道データ 最新版指针页（N02-2024 页，指向 2025 版）：https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2024.html
3. 国土数値情報 鉄道データ 製品仕様書 3.0 版：https://nlftp.mlit.go.jp/ksj/gml/product_spec/KS-PS-N02-v3_0.pdf（本单 pdftotext 抽取，用于确认版本史）
4. 国土数値情報 行政区域 2026 年版数据详情页：https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2026.html（定位：「データ基準年月日：2026年（令和8年）1月1日時点」「オープンデータ（CC_BY_4.0）」「N03-20260101_GML.zip 765.94MB」）
5. 国土数値情報 行政区域 製品仕様書 4.1 版：https://nlftp.mlit.go.jp/ksj/gml/product_spec/KS-PS-N03-v4_1.pdf（版史：4.1 版「2026 年 3 月」）
6. 国土数値情報ダウンロードサイト 利用規約（2026 年 3 月 23 日施行）：https://nlftp.mlit.go.jp/ksj/other/agreement.html（定位：「1.1 出典の記載について」）
7. 国交省 用語定義「圏域及び地方」：https://www.mlit.go.jp/totikensangyo/totikensangyo_fr4_000163.html（定位：「『地方』とは、三大都市圏を除く地域をいう」以下各地方定义）
8. Geofabrik 日本区域包：https://download.geofabrik.de/asia/japan.html（定位：`japan-latest.osm.pbf`「File size: 2.4 GB」）
9. OpenStreetMap ODbL 与署名：https://wiki.openstreetmap.org/wiki/ODBL 、https://osmfoundation.org/wiki/Licence_and_Legal_FAQ（**检索摘要**，未逐页核对）
10. 仓库内：`packages/data-kansai/src/kansai/catalog.ts:43-55`、`packages/data-kansai/MUNICIPALITIES.md`、`packages/data-kansai/src/basemap/metadata.ts`、`packages/data-kansai/tests/pmtiles-archives.test.ts`、`packages/data-pipeline/src/ksj-reader.ts`、`packages/data-kansai/src/municipalities/index.ts`
11. 派单与 Morii 原话：`docs/dispatch/phase-3.5/round-2/w3-s3-national.md`、`docs/dispatch/mvp-revision/original-round-2.md`、`docs/dispatch/phase-3.5/round-2/README.md`（D4 默认做法）

---

## 第八节 对 D4 的最终推荐（总结）

- 采纳 D4 默认做法：完成度分母只算关西、关东（有站点数据的区域）；其他地区灰色「未收录」。
- 底图与线形：采用 N02-25 + N03-2026（CC BY 4.0），全国包承载低细节层，高细节继续用关西、关东现有包。
- 分层：全国 → 八地方（注明北陸归属）→ 都府県 → 市区町村；另设「三大都市圏」覆盖层，因为国交省「地方」定义排除三大都市圏。
- 需总控批准的五项见 1.2（Q1–Q5）。
