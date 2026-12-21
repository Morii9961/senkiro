# Dispatch Report — P3.5-3D-V3-W0 · 多城市通用 19 带空间与 CityPack 契约 + 真拍 PBR/HDRI 落盘硬门禁（p35-3dv3-foundation）

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35-3dv3-foundation`
- **Base Commit**: `eced5e05e83e0f1d45b1de09c75f45714d534b81`（`integration/phase-3.5-3d`）
- **Code Commits**:
  - M1 `a0aca5c1db22755ec29dff800cfd5f79fbbf07ec` — `@senkiro/city-3d-core`
  - M2 `3142d1b83f6c35dc3246785cac9534d431a5b849` — `@senkiro/world-3d-assets` + 真拍资产落盘
  - M3 `82478554eaab19c19bbc9cf631280748fdf275d7` — 全仓扇出下的测试负载收紧（见 §3.3）
- **Head Commit**: 本报告提交后的完整 `HEAD`（与回执一致）
- **Integration Target**: `integration/phase-3.5-3d`
- **Model Used**: `Claude Opus 5.5`。每笔提交只署 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`，提交后均用 `git log -1 --format=%(trailers)` 核对，只有这一行。

---

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- `git diff --name-only eced5e0...HEAD`：70 个文件，全部在写区内。
  - `packages/city-3d-core/**`：20 个（源码 7、城市配置 JSON 3、测试 5、`package.json`/`tsconfig*`/`vitest.config.ts`/`README.md`）
  - `packages/world-3d-assets/**`：49 个（源码 6、脚本 1、测试 2、配置与 `README.md`/`.gitattributes` 6、`assets/` 下 30 张 JPG + 3 张 `.hdr` + `pbr-hdri-manifest.json`）
  - `pnpm-lock.yaml`：+31 行，纯新增（两个新 importer 块 + `jpeg-js@0.4.4`），没有改动、升级或删除任何既有条目
  - `docs/dispatch/reports/p35-3dv3-foundation.md`（本报告）
- 没碰 `packages/rail-3d-assets/**`、`packages/rail-3d-core/**`、`packages/rail-3d-scene/**`、`apps/web/**`、根 `package.json`/`biome.json`/`turbo.json`/`tsconfig.base.json`/`vitest.config.ts`/`pnpm-workspace.yaml`（`packages/*` 已通配）。没有合并，没有推送，没有在 `E:\SENKIRO` 或 `integration-phase-3.5-3d` 里操作。

## 2. Milestones Completed

- [x] **M1 · `@senkiro/city-3d-core`**（`a0aca5c`）
- [x] **M2 · `@senkiro/world-3d-assets`**（`3142d1b`）
- [x] **M3 · 全仓校验、构建与交接**（`8247855` + 本报告）

### 2.1 M1 交付要点（下游 W1-S1/S2/S3 直接消费）

**日本平面直角坐标系 I–XIX（`src/jprcs.ts`）**
- 19 带全表，`EPSG:6669–6687`，原点按平成14年国土交通省告示第9号；GRS80，GSI 形式的 Krüger 五阶级数（α/β 到 n⁵，δ 到 n⁶），双精度正反算，附点比例尺和子午线收差角（GSI 符号）。
- 与国土地理院测量计算站 JSON 接口对照（2026-12-21 实取，值写进测试并注明 URL）：Zone IX、VI、XII、VII、II、I、XIX 共 10 个正算点，北/东坐标偏差断言 < 0.3 mm（实测最大 0.143 mm；官方输出本身只到 0.1 mm），收差角 < 5e-6°，比例尺 < 2e-8；6 个反算点经纬度偏差 < 2e-8°。
- 往返误差：每带 169 个经纬度点（原点 ±1.5°）走“经纬度→平面→经纬度→平面”，再加 169 个平面点（±150 km）走“平面→经纬度→平面”；5 个重点带单独断言、19 带全部再断言一次，均 < 1e-6 m。19 带实测最大往返误差 4.5e-9 m。
- 约定：`northing` = GSI/EPSG 第一轴 X，`easting` = Y；`assertPlausibleZone` 拒绝与位置不符的带（例如把大阪包声明成 Zone IX 会落在原点西约 400 km 处，被拒）。

**垂直基准守卫（`src/vertical-datum.ts`）**
- 引擎高程一律为 `orthometric_tp`（T.P.）。`ellipsoidal_h` 只能经 `toOrthometricOnce` 做一次 H = h − N；对已是正高的值再扣抛 `GeoidDoubleSubtractionError`。`GeoidSubtractionLedger` 在数据集级执行同一规则（失败时原数组不动）。大地水准面采样器由调用方按城市/区域传入（常量或规则格网双线性，越界或无数据即抛错）。

**`CityPackConfig`（`src/city-pack-config.ts`）**
- zod 严格 schema，字段含派单要求的全部项（`cityId`、`epsgZone`、`originLonLat`、`bboxWgs84`、`tileSizeM: 256`、`plateauDatasets`、`osmSources`、`gsiDemSources`、`gsiOrthoSource`、`railCorridors`、`hubs`、`stationHeroAnchors`、`attributions`），另加 `verticalDatum` 与 `sourceSnapshot`。
- 语义校验一次列出全部问题：带合理性（原点+bbox 四角）、原点/锚点在 bbox 内、各类 id 唯一、出典引用可解析、PLATEAU 目录 id 与市町村码/要素类型一致、走廊锚点存在、瓦片模板含 `{z}/{x}/{y}`。
- **瓦片网格锚定在带原点而不是包原点**：瓦片 (tx, ty) 覆盖 E ∈ [256·tx, 256·(tx+1))、N 同理，键形如 `6677/-47_-135`。同一带内的多个城市包共享瓦片键，W3 扩编东京 7 区时不会重切。包布局：`tiles/{tx}_{ty}/tile.senk3d`、`terrain.bin`、`gi-probes.bin`。
- 场景轴映射 `enuToSceneXYZ`：+X 东、+Y 上、−Z 北。

**SENK3D v1（`src/city-tile-format.ts`）**
- 小端容器：32 字节头（`SENK3D`、版本 1、kind、总长、CRC-32、EPSG、瓦片边长、tx/ty、块数、标志）+ `FourCC/长度/4 字节对齐载荷` 块。三种 kind 共用一个头：1 城市瓦片、2 `terrain.bin`、3 `gi-probes.bin`。
- 块：`META`（cityId + 至少一个出典 id，强制溯源）、`STRS`、`BLDG`（位置、snorm8 法线、立面/屋顶 UV（米）、`aFacade`、`aBldg`、索引、24 字节建筑记录：gml:id、用途、实测高、地面 T.P.、层数、立面/屋顶类、基色）、`ROAD`/`XWLK`/`CURB`/`WATR`（已贴地网格）、`INST`（路灯/树/街具：位置、偏航、缩放、种类、变体、源要素 id）、`TERR`（float64 原点 + 间距 + 行列 + 摘要 + float32 高程，NaN 为无数据）、`GIPR`（6 方向 binary16 RGB，每方向一个连续块，直接对应一张 `Data3DTexture`，+ 有效位）。
- `terrain.bin` 采用**绝对 5 m 格网**（样点落在平面坐标 5 m 整数倍上，覆盖整块瓦片），相邻瓦片共享完全相同的边界样点，不会有接缝。
- 解码器校验魔数、版本、kind、精确总长、CRC-32、块边界、重复块、索引范围、`aFacade`/`aBldg` 范围、数值范围（含“写入了绝对平面坐标”这类错误），出错抛带 `code` 的 `SenK3dFormatError`；未知块保留在 `unknownChunks`。
- `aFacade` 类 1–6 = 六套建筑 PBR（与 world-3d-assets 槽位 id 同源，测试互相校验），类 7 = 玻璃幕墙（无贴图，交给渲染器反射路径）。

**三份纯配置城市包（`src/city-packs/*.json`）**

| 包 | 带 | 数据源（全部实查） |
|---|---|---|
| `tokyo-yamanote-west` | IX `6677` | PLATEAU 新宿区/渋谷区 2025（bldg LOD2、tran LOD3、frn LOD3、veg 单独木 LOD3）；新宿・代々木・原宿・渋谷站坐标取仓库 KSJ N02-24 数据；走廊 `sk:line:kanto:jr-east-yamanote` |
| `osaka-umeda-loop` | VI `6674` | PLATEAU 大阪市 2025（北区 bldg LOD2/LOD3、tran/frn/veg）；福島・大阪・天満取仓库 KSJ 数据；走廊 `sk:line:kansai:jr-west-loop` |
| `sapporo-chuo` | XII `6680` | PLATEAU 札幌市 2020（中央区/北区 bldg LOD2、tran LOD1 MVT）；札幌（JR）、さっぽろ（地铁）、大通取 Wikidata P625（CC0）；仓库无北海道站点数据，故 `stationRef: null` |

- PLATEAU 数据集 id、年度、规格版本、tileset URL、CityGML zip URL 均取自 2026-12-21 实拉的 PLATEAU 目录 API（7,744 条）；4 个 CKAN 页、Geofabrik 关东/关西/北海道包、GSI DEM5A/DEM10B/seamlessphoto 瓦片均实测可达。
- 源码扫描测试保证 `src/*.ts`（城市包注册表除外）不含任何城市/站名或十进制城市坐标；扫描器自带正反样例，防止空转。

### 2.2 M2 交付要点

**真实落盘（`assets/`，共 12,571,681 字节 ≈ 12.0 MiB）**

| 槽位 | Poly Haven 资产 | 说明 |
|---|---|---|
| `wall_concrete` | `concrete_slab_wall_02` | 预制混凝土外墙板 |
| `wall_tile` | `rectangular_facade_tiles` | 外墙面砖 |
| `wall_plaster` | `plastered_wall_02` | 外墙抹灰 |
| `wall_brick` | `brick_wall_001` | 砖墙 |
| `wall_siding` | `box_profile_metal_sheet` | 角波金属外墙板 |
| `roof_concrete` | `concrete_floor_worn_001` | 平屋顶混凝土 |
| `asphalt_worn` | `asphalt_02` | 道路沥青 |
| `pavers_tactile` | `interlocking_concrete_pavers` | **Poly Haven 无导盲砖贴图**，此套是真实联锁混凝土人行道砖；导盲条需另做几何/贴花，不能从这套贴图伪造 |
| `gravel_ballast` | `gravel_stones` | 道砟 |
| `metal_plate_brushed` | `metal_plate` | **Poly Haven 无拉丝钢贴图**（按标签全库检索），此套是真实花纹钢板 |
| `day_puresky.hdr` | `kloofendal_38d_partly_cloudy_puresky` 1k | 1024×512，原样复制 |
| `dusk_puresky.hdr` | `qwantani_dusk_1_puresky` 1k | 同上 |
| `night_station.hdr` | `dresden_station_night` 1k | 同上 |

- 每套 `diff.jpg`（sRGB）、`nor.jpg`（OpenGL 法线）、`rough.jpg`，全部 1024×1024。两处替代在清单 `notes` 里如实写明，槽位 id 保留派单原名以免破坏下游契约。
- `scripts/fetch-pbr-hdri.mjs`：每个下载都与 Poly Haven API 公布的 md5 和字节数比对；JPEG 必须解码为 1024×1024；HDR 校验 `#?RADIANCE` 头与分辨率；任一失败整次中止，`assets/` 只在全部通过后整体替换。未做像素处理的贴图若原图更小则原样保留（3 张，md5 与 Poly Haven 公布值一致），其余以 jpeg-js 重编码（漫反射/粗糙度 q85，法线 q90）。
- **可复现**：脚本完整重跑一次，34 个文件（33 资产 + 清单）SHA-256 全部不变；清单按仓库 Biome 风格输出，重跑后 `biome check` 无需修正。
- **建筑漫反射均值归一化**：按 Rec.709 线性亮度生成中性灰细节图，线性均值 = sRGB 128 的线性值 0.2158605，写入 R/G/B。渲染端直染公式：`albedo = buildingColorLinear * texLinear / 0.2158605`（已写入清单 `processing.meanNormalization.shaderUse`）。最初试过逐通道增益，红色金属板的蓝通道增益达 25 倍、放大了压缩噪声，因此改为亮度法。实测解码后三通道线性均值 0.2159–0.2163，截断比例 ≤ 0.02%。地面四套保留原色。
- `assets/pbr-hdri-manifest.json`：每个文件记录 Poly Haven id、页面 URL、作者、CC0、原始下载 URL、Poly Haven md5、源文件与落盘文件 SHA-256、处理方式、尺寸、色彩空间。
- 包内 `.gitattributes` 把 `*.jpg`/`*.hdr` 标为 binary；已核对入库 blob 与磁盘字节一致。

**零兜底硬校验器（`src/strict-asset-loader.ts`）**
- `openStrictAssetLibrary({ read })`：清单先过 zod + 完整性校验（10 套 × 3 图、3 张 HDR、id/路径/来源一致、总字节一致、原样文件哈希等于源哈希）；之后每次加载依次校验文件头（JPEG SOI/SOFn/EOI；HDR `#?RADIANCE`、`FORMAT=32-bit_rle_rgbe`、`-Y h +X w`、RLE 扫描线宽度）、字节数、尺寸、SHA-256。
- 任何失败抛 `MissingRealWorldAssetError`，`code` ∈ `MISSING`/`UNREADABLE`/`BAD_HEADER`/`SIZE_MISMATCH`/`DIMENSION_MISMATCH`/`HASH_MISMATCH`/`MANIFEST_INVALID`/`NOT_IN_MANIFEST`，消息里写明修复命令并声明不存在程序化或占位替代。没有任何“缺图继续”的开关。
- 读取器：`createFetchAssetReader(baseUrl)`（404 → MISSING；开发服务器对缺失文件回退的 HTML 页会在文件头校验处被识别为 BAD_HEADER）；Node 端 `@senkiro/world-3d-assets/node` 提供 `createNodeFsAssetReader`/`nodeSha256`，主入口不引 `node:fs`。资产只按路径懒加载，不进入任何应用入口包。

## 3. Verification Results (Real Runs Only)

统一设置 `$env:TURBO_CACHE_DIR = 'E:\Workteree\SENKIRO\p35-3dv3-foundation\.turbo\p35-3dv3-foundation-cache'`。机器：Windows 11，Node 24.15.0，pnpm 10.33.0，Vitest 5.1.2。

### 3.1 派单五条命令（在代码 HEAD `82478554eaab19c19bbc9cf631280748fdf275d7` 上重跑）

| 命令 | 退出码 | 摘要 |
|---|---|---|
| `pnpm install --frozen-lockfile --ignore-scripts` | `0` | Lockfile is up to date，23 个 workspace 项目 |
| `pnpm check` | `0` | Biome 检查 1004 个文件无修正；`turbo run typecheck` 22/22 成功 |
| `pnpm --filter @senkiro/city-3d-core test` | `0` | 5 个文件，98/98 通过 |
| `pnpm --filter @senkiro/world-3d-assets test` | `0` | 2 个文件，64/64 通过 |
| `pnpm build` | `0` | 22/22 成功（这次多数任务命中 turbo 缓存；M3 前在 `3142d1b` 上的无缓存构建同样 22/22 成功，0 cached，48.1 s） |

另：`city-3d-core` 的 `tsconfig.build.json` 使用 `types: []` 构建通过，证明其源码不依赖任何 Node API；`world-3d-assets` 的 `verify-assets`（脚本 `--verify-only`）33 个文件全部通过。

### 3.2 全仓 `pnpm test`（派单未列，为“既有单测零回归”额外实跑）

| 轮次 | 条件 | 结果 |
|---|---|---|
| A | M2 后，`pnpm test`（有缓存） | 退出 `1`：`route-engine` `tests/benchmark.test.ts` 5 s 超时，turbo 随即取消其余任务 |
| B | M2 后，`turbo run test --continue` | 退出 `1`：40/42；`route-engine` 基准与 `data-kansai` `municipalities.test.ts` 各 1 条 5 s 超时；单独运行这两个包均全绿（47/47、82/82） |
| C | 对照：排除两个新包，`--force` | 退出 `0`：39/39；但基准用时 **4715 ms**，离 5000 ms 默认超时只差 6% |
| D1–D3 | M2 后，含新包，`--force` ×3 | 3 次退出 `1`，均为 `route-engine` 基准超时（5108–5431 ms） |
| E1–E2 | M3 后（`8247855`），含新包，`--force` ×2 | 2 次退出 `0`：42/42，合计 1767 项通过；基准 3965 / 3643 ms |

### 3.3 结论与 M3 的处理

- `route-engine` 这条基准在全量扇出下本来就贴着 Vitest 默认 5 s 超时（对照组 4.7 s），新增两个包的测试任务把它挤过了线。它的断言（构建 ≤ 2000 ms、p95 ≤ 100/400 ms）从未失败，失败的只是整条用例的 5 s 上限。
- M3 只动自己写区：`world-3d-assets` 测试文件串行（`fileParallelism: false`，像素解码和哈希是 CPU 密集），`city-3d-core` 的 binary16 全量回环由 65,536 次 `expect` 改为收集后断言一次（包测试 3.9 s → 1.9 s）。没有改任何断言。之后两轮 `--force` 全量均 42/42。
- 但这条基准和 `data-kansai` 那条用例的余量依然很薄（E2 里 `municipalities.test.ts` 整个文件 5092 ms），属于既有的计时脆弱性，不在本单写区内，见 §4。

## 4. Contract Requests (if any)

- 契约包与根依赖：**无**。
- **建议主控另开小单（本单写区外，未改）**：给 `packages/route-engine/tests/benchmark.test.ts` 这条基准显式设较宽的用例超时（参照 P3.5-R6 对 `data-kansai` 的做法，断言不变）。理由见 §3.2–3.3：对照组已用掉 94% 的默认上限，全仓任务数从 R6 时的 27 个增长到 42 个后，任何新增包都可能让它再次超时。`data-kansai` `municipalities.test.ts` 的“lazy subpath geometry 配对”用例在 B 轮也超时过一次，可一并评估。
- **提醒 W1-S1（编译器）**：ジオイド2024（JPGEO2024）是基本測量成果，按国土地理院说明使用可能需要测量法第29/30条的复制/使用承认申请；三份配置的出典 `license` 字段已如实写明。PLATEAU/GSI 来源本身是正高（T.P.），只有椭球高来源才需要扣 N。
- **提醒 W1-S2（渲染）**：建筑漫反射是中性灰细节图，需按 `albedo = buildingColorLinear * texLinear / 0.2158605` 直染；`pavers_tactile` 与 `metal_plate_brushed` 的实际内容见 §2.2，不要从贴图伪造导盲条或拉丝效果。

## 5. Open-Source & Honesty Self-Check

- [x] 未提交 API key、token、`.env` 或 `data/raw/`；原始下载放在系统临时目录，运行后删除
- [x] 未编造站点/坐标/数据集事实：PLATEAU id/URL/年度取自实拉目录，站坐标取自仓库 KSJ 数据或 Wikidata 并逐条署出典；坐标正确性用国土地理院官方计算器复核
- [x] 贴图与 HDR 全部为 Poly Haven CC0 真实下载，md5 与 Poly Haven API 公布值逐一比对；两处无法满足字面要求的槽位如实注明替代内容
- [x] 无程序噪点、渐变球或纯色兜底；测试扫描 `src/` 禁止此类代码路径
- [x] `jpeg-js@0.4.4`（BSD-3-Clause，零依赖）仅为 devDependency，用于离线脚本与测试解码

## 6. Resume Instructions

不适用（`READY_FOR_MERGE`）。如需重新生成资产：`pnpm --filter @senkiro/world-3d-assets fetch-assets`；只核对：`pnpm --filter @senkiro/world-3d-assets verify-assets`。
