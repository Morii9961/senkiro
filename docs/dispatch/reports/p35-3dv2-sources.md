# Dispatch Report — P3.5-3D-V2-W0-S1 · 东京都心 7 区 PLATEAU 2025 实测源、涩谷/新宿锚点与 CC0 PBR/HDRI 资产台账

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35-3dv2-sources`
- **Base Commit**: `fa87b8f2888c1a34609bee45758a4d236a8464a3`（分支开工时 HEAD，派单发布提交）
- **Milestone Commits**: M1 `24f60c598724209535fc0d8ce86db7b5f94c3c63` · M2 `23b3e264557779eef37f4398e3559b8f8aa9db3b` · M3 `0a928ad31c52b449813a00ad04b8e4931f097852`
- **Head Commit**: 报告提交之后的分支 HEAD，完整 SHA 见回执。
- **Model Used**: `Claude Sonnet 5.5`。派单书与启动词默认写 Haiku 5.5，本窗口实际执行模型为 Sonnet 5.5，**按实际执行者署名**：四笔提交的共同作者行均为 `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`。这是与派单的偏差，请总控按 HANDOFF_PROTOCOL 第 2 节第 5 条核对。

## 0. 基线与偏差

- 工作树 `E:\Workteree\SENKIRO\p35-3dv2-sources` 开工时**不存在**。分支 `feat/p35-3dv2-sources` 已存在（指向 `fa87b8f`），未被其他树占用。按启动词执行 `git -C "E:\SENKIRO\worktrees\integration-phase-3.5-3d" worktree add "E:\Workteree\SENKIRO\p35-3dv2-sources" feat/p35-3dv2-sources` 挂出，开工状态干净。
- 集成线 `integration/phase-3.5-3d` 当前 HEAD 为 `9b91950`，比本分支基线 `fa87b8f` 多一笔纯文档提交（`docs(roadmap): add multi-spec ATOS LED dot-matrix…`）。`fa87b8f` 是 `9b91950` 的祖先，本分支未合入该提交，合并由总控处理。
- `pnpm install --frozen-lockfile --ignore-scripts` 退出码 0（4.5 s）。
- 没有在 `E:\SENKIRO`（main 检出）或 `E:\SENKIRO\worktrees\integration-phase-3.5` 写入。集成树 `integration-phase-3.5-3d` 只读取了派单文档与既有台账。
- `TURBO_CACHE_DIR` 设为 `<工作树>\.turbo\cache`（`.turbo/` 已在 `.gitignore`）。

## 1. 总控需要裁定的问题（含推荐做法）

1. **V2-W1-S1 走直连还是离线编译？** 推荐：**直连流式**。`assets.cms.plateau.reearth.io` 的简单跨域 GET 在真实浏览器里读取成功（见第 4 节）。离线预切分只当性能/离线兜底，不是为了 CORS。
2. **旧台账 `spatial-sources.json` 中新宿区 3 条建筑物 URL 已不在当前目录里。** 它们仍返回 200，但资产哈希目录与 2026-12-19 目录快照不同。推荐 V2 一律以 `v2-tokyo-core-plateau.json` 的 URL 为准，旧三条（`13104-bldg-lod1/lod2/lod2-notex`）不要混用。未改动旧文件（不在 ownedPaths）。
3. **“山手线全环 30 站”在仓内不存在。** 仓内只有 16 个山手线区间（品川→田端），缺 7 个 JY 站，东半周要靠东北线/东海道线区间拼。这直接影响 `V2-W1-S3` 的工作量，建议总控据此调整该单范围。
4. **涩谷/新宿 300 m 景箱中心是本单提议值**（涩谷：核心点东/北包络中点；新宿：CP-06 与 CP-08 连线中点）。Astra 可调整，非官方结论。
5. **盲道与道砟用的是近似材质**：Poly Haven 没有专用 ballast 与日本黄色盲道，台账里标了 `*_proxy`。若要求精确，需要后续自制。

## 2. Owned Paths Check

- 本次修改严格落在 ownedPaths 内：`YES`
- 新增文件仅有 4 个：
  - `docs/3d-research/v2-tokyo-core-plateau.json`
  - `docs/3d-research/v2-hero-anchors-and-corridors.json`
  - `docs/3d-research/v2-pbr-hdri-manifest.json`
  - `docs/dispatch/reports/p35-3dv2-sources.md`（本报告）
- 未修改任何源码、依赖、锁文件或既有台账；未提交任何图片/HDRI/3D Tiles/KTX2 二进制。
- 对仓内代码只做只读 import（`rail-3d-core/src/spatial-frame.ts` 的 `wgs84ToZone9`，`data-kansai` 的 `kanto-segments-*.ts`、`kanto-stations.ts`），临时脚本放在会话临时目录，未入库。

## 3. Milestones Completed

- [x] M1：7 区 60 个 `tileset.json` + 60 个叶子瓦片实测，CORS 实测（`24f60c5`）
- [x] M2：涩谷 12 点 + 新宿补充 10 点 + 8 大枢纽，EPSG:6677 换算，山手线/中央线折线审计（`23b3e26`）
- [x] M3：8 套 CC0 材质 + 4 张四时段 HDRI + 4 个备选，73 个文件 URL 全部 200（`0a928ad`）
- [x] 总报告（本文件）

## 4. PLATEAU 浏览器直连 CORS 实测结论

**结论：可以直连。** 对 `assets.cms.plateau.reearth.io` 的 `tileset.json` 与 `.b3dm/.glb` 的**简单跨域 GET**，响应带 `access-control-allow-origin: *`，真实浏览器 `fetch` 读取成功。

实测环境：Claude 桌面应用内置浏览器（Chromium），页面源 `https://example.com`，跨域请求 `13104_bldg_lod2` 的 tileset 与 `data708.b3dm`。

| 请求 | 结果 |
|---|---|
| `fetch(tileset.json)`（默认） | 200，`response.type = cors`，解析出 `asset.version = "1.0"` |
| `fetch(data708.b3dm)`（默认） | 200，238068 字节，魔数 `b3dm` |
| 带 `Range: bytes=0-1023` | 206（Chromium 放行；Node 直测同样请求得 200 全量，客户端行为不一致，不要依赖） |
| 带自定义头 `X-Test` | **失败**（`Failed to fetch`，预检的 allow-headers 仅 `Content-Type,Content-Encoding`） |
| `credentials: "include"` | **失败**（allow-origin 为通配 `*`，与凭据不兼容） |
| `api.plateauview.mlit.go.jp` 目录 API GET | 200 |
| `…/datacatalog/3dtiles/13104-bldg-lod2-texture-latest/tileset.json` | 200 |

其他实测事实：

- 响应头：`access-control-allow-origin: *`、`cache-control: public,max-age=3600`、`accept-ranges: bytes`、`content-encoding: gzip`、`server: UploadServer`（Google Cloud Storage）。Origin 换成 `localhost:5173`、`https://senkiro.example`、`null` 或不带 Origin，头都一样。
- `access-control-expose-headers` 因对象而异（有的为 `Content-Type,Content-Encoding`，有的是长列表），不影响读取正文。
- OPTIONS 预检：无自定义头的请求返回 allow-origin `*`、allow-methods `GET,POST,PATCH,PUT,HEAD,OPTIONS`、max-age 300；`Access-Control-Request-Headers: range` 的预检返回 200 但不带 CORS 头（Node 测得），浏览器实测 Range 却可用，以浏览器结果为准。
- 目录 API 的 HEAD 返回 404，必须用 GET。
- `latest` 别名端点的叶子内容 URI 解析方式未核（首个叶子 URI 取到空，疑为嵌套外部 tileset），建议 V2-W1-S1 直接用 `datasets[].url`，不要用别名。

给 V2-W1-S1 的加载器约束：`mode:"cors"`、`credentials:"omit"`，不加任何自定义请求头，不靠 Range 做部分读取。若日后 CORS 被收紧，开发期用 Vite `server.proxy` 反代，生产期用离线 256 m 分块，两条兜底方案写在台账 `corsFinding.fallbackIfPolicyChanges`。

## 5. M1 发现：东京都心 7 区 PLATEAU 2025

目录快照：`https://api.plateauview.mlit.go.jp/datacatalog/plateau-datasets`，2026-12-19 取得，7687 个数据集，sha256 与字节数记在台账里。7 区全部为 2025 年度，无需降年。60 个 tileset 与 60 个样本叶子瓦片**全部 HTTP 200**。

| 区 | 实测图层数 | tileset 版本 | 建筑 LOD2 包围盒（西, 南, 东, 北，度） | 瓦片容器 | 目录中缺失的所需图层 |
|---|---|---|---|---|---|
| 13104 新宿区 | 8 | 1.0 | 139.673293, 35.673531, 139.744443, 35.729726 | b3dm | 无 |
| 13113 渋谷区 | 7 | 1.0 / 1.1 | 139.661401, 35.641249, 139.72377, 35.692112 | b3dm | 无 |
| 13101 千代田区 | 8 | 1.0 | 139.730166, 35.669013, 139.782767, 35.705179 | b3dm | 无 |
| 13102 中央区 | 9 | 1.0 | 139.758839, 35.646273, 139.791978, 35.69644 | b3dm | 无 |
| 13103 港区 | 9 | 1.0 | 139.708849, 35.618833, 139.782442, 35.682475 | b3dm | `ubld_lod4` |
| 13116 豊島区 | 7 | 1.0 | 139.677673, 35.712432, 139.75263, 35.745933 | b3dm | 无 |
| 13106 台東区 | 12 | 1.1 / 1.0 | 139.762413, 35.695248, 139.80881, 35.731593 | glb | 无 |

- **版本 1.0 与 1.1 并存**：11 个图层是 1.1（台东区 10 个，加涩谷 `brid_lod2`），内容是 `.glb` + `EXT_mesh_features` / `EXT_structural_metadata`；其余是 1.0 的 `.b3dm`。目录里 7 区 3D Tiles 条目的 `format_version` 都写 1.0，**与实测不符**，以 tileset 内 `asset.version` 为准。渲染器必须同时支持 b3dm 与 glb 内容。
- **Draco**：60 个样本瓦片里 59 个用 `KHR_draco_mesh_compression`（唯一例外是涩谷 `brid_lod2`）。**WebP 纹理**（`EXT_texture_webp`）出现在 17 个带纹理的图层。b3dm 内嵌 glTF 还带 `CESIUM_RTC`。V2 加载器要接 Draco 与 WebP 解码。
- 每个区的 `bldg_lod2 / lod2_no_texture / lod1`、`brid_lod2`、`tran_lod3` 均存在；`ubld_lod4` 只缺港区。台东区额外有 `bldg_lod3/lod4`（含无纹理版）。港区有 `bldg_lod3`。
- 抽样边界：每个数据集只抽 1 个叶子瓦片检查扩展，不代表该数据集全部瓦片。
- 未实测：`tran` 的 MVT 矢量瓦片（只登记了目录条目）；Firefox/Safari 的 CORS 行为。

## 6. M2 发现：双英雄锚点与铁道折线审计

### 6.1 坐标与锚点

- 全部点换算到 **EPSG:6677**（JGD2011 平面直角坐标系 IX 系，`eastM/northM` 命名，与 `TOKYO_CORRIDOR_FRAME` 一致）。换算调用仓内 `wgs84ToZone9`（只读）。我另写了一套 Snyder 椭球 TM 级数做**独立交叉核验**，46 个点最大差异 **4.5 µm**。
- **未核**：国土地理院官方换算 API（`vldb.gsi.go.jp … bl2xy.pl`）从本机和内置浏览器都连不上（TLS 握手失败），所以没有第三方在线参照。
- 涩谷 12 点：十字路口中心、忠犬八公像、八公口检票口、JR 山手线岛式站台中心（由两股 OSM 轨道节点中点派生）、山手线高架桥段、银座线站台与东侧高架、SHIBUYA 109、QFRONT、Scramble Square（SHIBUYA SKY 所在）、道玄坂入口、西口人行天桥。
- 新宿补充 10 点：都厅第一本厅舍、茧塔、歌舞伎町塔、Alta、东口站前广场、思い出横丁南北两端、大ガード桥中心及青梅街道东西下穿口。并把既有 `shinjuku-anchor-control-points.json` 的 9+4+3 个点也换算到 6677 附入。
- 8 大枢纽（新宿/涩谷/东京/秋叶原/上野/池袋/原宿/品川）取 `kanto-stations.ts` 的站标记坐标。
- **所有轨顶标高均为 `null`**，地面 DEM 另存 `groundElevationTpM`（GSI 标高 API，涩谷多在 14–17 m（宫益坂侧升至约 25 m），新宿约 31–41 m，数据源多标为 1 m 激光）。**未编造任何轨高。**
- 坐标来源主要是 OpenStreetMap（Overpass，ODbL，已登记 way/node 编号与署名）。精度级别写在每个点上：节点 ±5 m，建筑轮廓中心 ±15 m，派生点 ±6–8 m。**这是位置参考，不是测量成果。**
- 思い出横丁“北/南口”是取 OSM 轮廓最北/最南点，并非官方入口标识，台账里已标 `derived_outline_extreme_vertex`。

### 6.2 山手线 / 中央快速线折线审计摘要

审计对象：`packages/data-kansai/src/kanto-preview/generated/kanto-segments-1.ts`（联合 `-2.ts` 与 `kanto-stations.ts`），只读。方法：按链路定向各区间，逐顶点算方位角差，≥150° 记折返，并核对端点到站标记的距离、存储顺序与 from/to 是否一致。

**山手线覆盖不全。** 仓内以山手线注册的只有 **16 个区间 / 17 站**（品川→大崎→…→田端）。30 站里缺 7 站：御徒町、鶯谷、西日暮里、高輪ゲートウェイ、田町、浜松町、有楽町。东半周只能靠东北线/东海道线区间拼接（田端→日暮里→上野→秋叶原→神田→东京→新桥→品川）。日暮里→上野、上野→秋叶原、东京→新桥只有 2 个顶点，是直线弦（1.7–1.8 km）。东京、神田、秋叶原、上野、日暮里、新桥的站码在仓内是 JT/JK 码而非 JY 码。

**折返缺陷确实存在，共 10 个折返顶点，分布在 7 个区间**，另有若干接合处表现为同一缺陷：

| 区间 | 折返顶点 | 转角 | 尖刺臂长 |
|---|---|---|---|
| 五反田→目黒 | 第 1、17 | 180° / 180° | 47.8 m / 58.7 m |
| 渋谷→原宿 | 第 1、16 | 180° / 180° | 81.0 m / 73.4 m |
| 代々木→新宿 | 第 8 | **169°** | 268.6 m / 197.8 m |
| 新大久保→高田馬場 | 第 10 | 180° | 52.9 m |
| 四ツ谷→代々木（中央线） | 第 1（反向遍历时为 34） | 180° | 77.6 m |
| 東京→神田（东北线与中央线共用） | 第 1（反向遍历时为 6） | 179.9° | 139.0 m / 304.8 m |
| 新橋→品川（东海道线） | 第 1、54 | 163.3° / 169.0° | 82.1/181.7 m、45.6/65.6 m |

- **成因**：区间端部几何越过站标记点或绕到轨道外再折回标记点（站标记点被强行吸附为端点）。180° 的是重复顶点（折回顶点与前一顶点完全一致）；169° 的是不等臂。
- **新宿**就是旧代代木同类的 169° 缺陷：尖刺顶点 `(139.70004, 35.69167)` 位于新宿站标记点正北约 198 m。山手线 代々木→新宿→新大久保 的接合处转角 168.8°。中央线从新宿出发反向走这一段，同样先走 198 m 再折回。
- 其余指标：所有端点到站标记点距离为 0 m，存储顺序与 from/to 一致。**折线长度与 `operatingKm` 并不总是相符**：折线长度/运营里程之比超出 0.85–1.25 的有 10 处（按链路统计，共用区间重复计入），例如 代々木→新宿 1201.7 m 对 0.7 km（比值 1.72，含 198 m 尖刺）、渋谷→原宿 1848 m 对 1.2 km（1.54）、巣鴨→駒込 998.8 m 对 0.7 km（1.43）、日暮里→上野 1666 m 对 2.2 km（0.76）。每段的 `polylineLengthM` 与 `operatingKm` 都在台账 `corridorAudit` 中，原因（尖刺、运营里程取整、几何取点口径）未逐一查明。中央线新宿→东京经代々木转向四ツ谷，物理上合理（0.7 + 3.0 km ≈ 实际 3.6 km），但仓内没有“新宿→四ツ谷”直连区间。
- 清理清单已写入 `corridorAudit.cleanupChecklistForV2W1S3`：删尖刺、改为沿轨投影站点、补 7 站、替换 2 顶点直线弦、统一站码。

## 7. M3 发现：CC0 材质与 HDRI

来源 Poly Haven（API `api.polyhaven.com`，目录 877 套纹理、1004 张 HDRI）。许可页 `polyhaven.com/license` 实测 200，页面文本含 CC0 字样。**73 个文件 URL（HEAD）与全部资产页均为 HTTP 200**，无失败项。

**材质 8 套**（推荐运行时 2k，盲道近似仅 1k；每套登记 albedo、OpenGL 法线、ARM 打包图、位移图的 URL/大小/MD5）：

| ID | 用途 |
|---|---|
| `asphalt_02` | 道路沥青（磨损开裂） |
| `concrete_pavement` | 人行道混凝土 |
| `gravel_stones` | 碎石道砟（**近似**，Poly Haven 无专用道砟） |
| `concrete_floor_worn_001` | 站台面/高架桥面板（做旧混凝土） |
| `concrete_wall_007` | 桥墩/桥台立面（风化混凝土） |
| `rusty_metal_02` | 大ガード/高架钢桁架（锈蚀涂漆钢） |
| `anti_slip_concrete` | 盲道（**近似**，带凸点防滑混凝土，非日本 JIS 黄色盲道） |
| `granite_tile` | 站厅/出入口石材地砖 |

**HDRI 4 张**（每张登记 1k/2k 的 `.hdr` 与 `.exr` URL，另各有 1 个备选）：

| 时段 | 主选 | 备选 |
|---|---|---|
| 正午晴空 | `kloofendal_43d_clear_puresky` | `wide_street_01` |
| 黄金落日 | `kloppenheim_06_puresky` | `belfast_sunset_puresky` |
| 蓝调黄昏 | `golden_bay`（深蓝暮色 + 暖灯，含水岸/桥地物，建议只作光照反射） | `cedar_bridge_sunset_2` |
| 夜空 | `kloppenheim_02`（月光/星空） | `shanghai_bund`（城市夜景，含外滩地标，不宜作可见背景） |

- KTX2 压制口径（`toktx --t2 …`，albedo 用 ETC1S + sRGB，法线用 UASTC + RDO，ARM 用 ETC1S 线性）是**推荐值，未执行**：本机没有 `toktx`，本单也不生成二进制。HDRI 建议 2k `.hdr` 经 `PMREMGenerator` 预滤波；KTX2 HDR（UASTC HDR）能否被 three.js `KTX2Loader` 直接加载**未核**。

## 8. Verification Results（实际运行）

| 检查 | 命令 / 方法 | 结果 |
|---|---|---|
| 安装 | `pnpm install --frozen-lockfile --ignore-scripts` | 退出码 **0** |
| M1 JSON 校验 | `node validate.cjs <工作树> m1` | `JSON VALIDATION OK (m1)`，退出码 **0** |
| M2 JSON 校验 | `node validate.cjs <工作树> m2` | OK，退出码 **0** |
| M3 JSON 校验 | `node validate.cjs <工作树> m3` | OK，退出码 **0** |
| 全量校验 | `node validate.cjs <工作树> all` | OK，退出码 **0**（见下） |
| 全仓检查 | `$env:TURBO_CACHE_DIR="<工作树>\.turbo\cache"; pnpm check`（M1、M2、M3 三个里程碑提交前各跑一次） | 三次退出码均为 **0**；首次 19/19 任务成功（37.4 s，缓存未命中），后两次因只改文档而 `FULL TURBO` 全缓存命中 |
| 署名 | 每次提交后 `git log -1 '--format=%(trailers)'` | 三笔均为 `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` |

校验脚本检查项：M1 七区全覆盖、每层 HTTP 200、`access-control-allow-origin` 非空、版本为 1.0/1.1、包围盒合理、浏览器验证标记；M2 涩谷与新宿补充点数 ≥8、6677 坐标在合理范围、`railTopElevationM` 必须为 `null`、来源与精度级别齐全；M3 材质 6–8 套、HDRI 恰 4 张、许可为 CC0、全部文件与页面状态为 200。

说明：校验脚本放在会话临时目录，没有入库（ownedPaths 限制）。如总控要复跑，请向我索取，或按上面的检查项自行重写。

## 9. 已核与未核边界

**已核（实测）**：7 区 60 个 tileset 与叶子瓦片均 200；asset.version、包围盒、glTF 扩展；CORS 头与浏览器 `fetch` 行为；Poly Haven 73 个文件 URL 与页面；6677 换算与独立级数的一致性；仓内折线的折返、缺站、端点吸附。

**未核**：
- GSI 官方换算 API 的第三方比对（连不上）；
- Firefox/Safari 的 CORS 行为；
- 每个数据集全部瓦片的扩展组合（只抽 1 个叶子）；
- `latest` 别名端点的叶子 URI 解析；
- MVT 瓦片；
- 涩谷山手线站台编号与方向（未据官方复核，台账未标）；
- OSM 坐标与实地的偏差（精度级别为估计值）；
- 任何轨顶/屋顶标高（全部 `null`）；
- `toktx` 压制命令与 KTX2 HDR 加载（未执行）；
- 总控应知：新宿“北口/南口”与景箱中心均为派生/提议值。

## 10. Contract Requests

无。本单未发现需要变更 `packages/contracts` 或根配置的事项。
