# SENKIRO 3D 双精度空间参考框架与坐标转换规范

- **工单编号**：`P3.5-3D-W0-S1`（Milestone M2）
- **调研基线**：`integration/phase-3.5-3d@4042a8c847213aedf91d4279aaa614df9a8e5959`
- **核验日期**：`2026-12-13`
- **消费单元**：`P3.5-3D-W1-S1`（`@senkiro/rail-3d-core` 纯坐标引擎）、`P3.5-3D-W1-S2`（`@senkiro/rail-3d-pipeline` 离线编译器）、`P3.5-3D-W2-S3`（WebGL2 场景引擎）

---

## 1. 统一工程基准（CRS / 垂直基准 / 大地水准面）

### 1.1 水平坐标系与 JGD2011 / JGD2024 核实

| 项目 | 选定规格 | 官方依据与核实结论（2026-12-13） |
|---|---|---|
| **工程投影 CRS** | **日本平面直角坐标 IX 系**（Japan Plane Rectangular CS IX） | 覆盖东京都全域（除离岛），高斯-克吕格横轴墨卡托投影（`Transverse_Mercator`） |
| **投影参数** | 原点纬度 `φ₀ = 36°00'00"N`（`36.0°`）、中央经线 `λ₀ = 139°50'00"E`（`139.83333333333334°`）、中央子午线比例因子 `k₀ = 0.9999`、`False Easting = 0 m`、`False Northing = 0 m`、椭球 **GRS 1980**（`a = 6378137.0 m`, `1/f = 298.257222101`） | 核自 EPSG:6677 定义（`epsg.io/6677`） |
| **EPSG 编码** | 投影：`EPSG:6677`；地理 2D：`EPSG:6668`；地理 3D（含椭球高）：`EPSG:6697`；垂直：`EPSG:6695`（JGD2011 vertical）；复合 3D：`EPSG:10170` | 2025-04-01 日本国土地理院将法定测地成果由 `JGD2011` 更名为 **`JGD2024`（測地成果 2024）**。经核：改定**仅调整高程成果**，水平位置定义与数值不变，`EPSG:6668` 与 `EPSG:6677` 沿用同编码（名称已更新为 JGD2024） |
| **轴序防呆规则** | 工程中间类型统一写 `{ eastM: number; northM: number }`，禁止无标签 `[x, y]` | 日本公共测量传统把 **X 轴定义为北向、Y 轴定义为东向**（数学测量系），与 GIS/WebGL 习惯相反；`@senkiro/rail-3d-core` 必须用命名字段 `eastM` / `northM` 消除 XY 反轴风险 |
| **输入互转口径** | Atlas 既有 `WGS84 [lon, lat]` 与 GRS80 `JGD2011/JGD2024` 差异在厘米级以下（现代历元框架差 < 0.01 m 工程容差内），走廊内按 GRS80 椭球直接执行双精度正反算 | 新宿区↔新大久保距离中央经线 `139°50'E` 仅约 `-12 km`，尺度变形约 `-1×10⁻⁴`（含 `k₀=0.9999`），与实测米制长度极贴合 |

### 1.2 垂直基准与大地水准面模型（TP / GSIGEO2011 vs JPGEO2024）

1. **统一工程垂直基准**：**Tokyo Peil（TP，东京湾平均海面正高 `H`）**，单位 `m`，向上为正。
2. **大地水准面变迁核实**：
   - 国土地理院于 **2025-04-01** 正式实施「測地成果 2024」，将法定大地水准面模型由 `GSIGEO2011` 更新为陆海无缝重力大地水准面 **`JPGEO2024`（`JPGEO2024.isg`）**。
   - **现状关键实证**：2026-12-13 核查 PLATEAU Data Catalog API（`docs.plateauview.mlit.go.jp` REST 文档与 7,744 条实数据）确认：API 目前默认只输出 `crs: "JGD2011"`（`Allowed values: JGD2011 | JGD2024`）。
   - 同步对比实测高程：PLATEAU 2025 新宿 `13104_tran_lod3` 根包围盒高程 `45.88–103.58 m`、`13104_bldg_lod1` `53.01–282.31 m`；而同期 GSI `dem5a_png` 在相同走廊的地表正高 `H` 为 `11.88–45.62 m`（中心区 `26.38–44.17 m`）。两者差值约 **+36.7 m**，与东京都心大地水准面高 `N` 一致，**实证 PLATEAU 3D Tiles 内存储的是椭球高 `h`，GSI DEM 存储的是 TP 正高 `H`**。
3. **`H = h - N` 防重扣不变量（`W1-S1` / `W1-S2` 强制执行）**：
   - 任何高程数据进入空间管道时，必须携带不可变枚举标签：
     - `heightKind: 'ellipsoidal_h' | 'orthometric_tp' | 'unknown'`
     - `geoidModelApplied: 'GSIGEO2011' | 'JPGEO2024' | null`
   - 转换函数签名强制检查：仅当 `heightKind === 'ellipsoidal_h'` 时，允许执行**一次** `H = h - N(lon, lat)`，并将输出标签翻转为 `heightKind: 'orthometric_tp'` 及记录所用的 `geoidModelApplied`；若输入已为 `'orthometric_tp'`（如 GSI `dem5a_png`/`dem_png`）而再次调用扣除函数，**直接抛出异常（Invariant Violation）**。
   - 对标定 `crs: "JGD2011"` 的 PLATEAU 2025 数据源，优先匹配同历元 `GSIGEO2011` 扣除（若裁定统一用 `JPGEO2024`，须在 `SpatialFrameSpec` 显式写明 `geoidModel: 'JPGEO2024'` 并以独立控制点核验两者厘米级差异）。
   - 未知高程（如当前 Kanto N02-24 线段 `elevationM: null`）严禁静默填 `0`，必须保留 `null`。

---

## 2. 客户端局部右手米制系与 `256 m` 瓦片量化规范

### 2.1 局部右手米制系定义（`X` 东、`Y` 上 TP、`Z` 南）

| 轴向与参数 | 定义 | 说明 |
|---|---|---|
| **原点 `O_corridor`** | `lon = 139.7005°E`, `lat = 35.6950°N`, `H_tp = 0.0 m`（Zone IX 实算：`E = -12021.4915 m`, `N = -33830.1191 m`） | 位于新大久保（`35.70011°N`）与新宿（`35.68976°N`）走廊几何中段（大ガード北侧附近），全走廊坐标位于 `|X| < 1,200 m, |Z| < 1,600 m` |
| **X 轴** | `X = E_east - E_origin`（正东，向东为正） | 单位：米（CPU `Float64`） |
| **Y 轴** | `Y = H_tp`（正上，Tokyo Peil 正高） | 单位：米（CPU `Float64`） |
| **Z 轴** | `Z = -(N_north - N_origin)`（正南，向南为正） | 右手系校验：`X(东) × Y(上) = Z(南)`；山手线内环新大久保→新宿南行沿 `+Z` 推进 |

> 注：Three.js 默认场景为右手系（`+X` 右、`+Y` 上、`+Z` 出屏）；采用 `(X 东, Y 上, Z 南)` 时，俯视地图上北下南左西右东与 `-Z` 北、`+Z` 南、`-X` 西、`+X` 东自然一致，且避免镜像翻转导致的法线/绕序反转。

### 2.2 `256 m` 瓦片分块与 `tile-local Float32` 量化

- **瓦片网格索引**：给定局部双精度坐标 `(X, Y, Z)`：
  - `tileIx = Math.floor(X / 256)`
  - `tileIz = Math.floor(Z / 256)`
  - 瓦片锚点（中心双精度世界坐标）：`C(tileIx, tileIz) = ((tileIx + 0.5) * 256, 0, (tileIz + 0.5) * 256)`
- **GPU 顶点局部化**：
  - 瓦片内任意顶点在离线编译期（双精度下完成投影与贴地切分后）减去所属瓦片中心 `C`：
    `P_tile = (Float32(X - C_x), Float32(Y), Float32(Z - C_z))`
  - 瓦片 Mesh 矩阵在渲染帧边界由双精度偏移 `Float64(C_x - CameraOrigin_x, 0, C_z - CameraOrigin_z)` 生成平移量传入 GPU。
- **单精度量化误差实算（2026-12-13 脚本 `verify-frame-math.mjs` 实测）**：
  - 瓦片内最大半幅 `128 m` 处 IEEE-754 `Float32` ULP = **`1.526 × 10⁻⁵ m`（0.0153 mm）**，单顶点量化误差 ≤ `0.008 mm`。
  - 相比直接把全局坐标放入 `Float32`：在 `1,000 m` 处 ULP 已达 `0.061 mm`，在 `8,000 m` 处达 `0.488 mm`（`8,192 m` 处跳升至 `0.977 mm`），在 `50 km` 处达 `3.91 mm`，在 `200 km` 处达 `15.6 mm`（厘米级抖动）。

### 2.3 精度门槛与数学保证

| 规范项 | 硬门槛 | 数学与工程实现规格 |
|---|---|---|
| **双精度投影往返误差** | **`≤ 0.01 m`** | 采用 5 阶 Krüger-Karney 横轴墨卡托级数（GRS80 `Float64`）；实测新宿/大ガード/新大久保/8 km 外沿点 `WGS84 ↔ Zone IX ↔ WGS84` 往返误差 **`3.94×10⁻⁹ ～ 6.31×10⁻⁹ m`**（约 4–6 纳米，余量 > 10⁶ 倍） |
| **跨块共边接缝误差** | **`≤ 0.02 m`** | 1) DEM 与地面三角网在双精度世界系下先跨块留 **1 圈共享采样边界** 统一构建；2) 落在分块线 `X = 256·k` 或 `Z = 256·k` 上的共享边界顶点使用**确定性边界键（World-Grid Snapped Hash）**保证两侧产生完全一致的 `(X, Y, Z)` 双精度源值；3) 即使分别减去两侧瓦片中心 `±128 m` 转为 `Float32`，双边最大舍入差 `≤ 3.05×10⁻⁵ m`（0.03 mm ≪ `0.02 m`） |
| **远距离换原点阈值** | **`~8 km`（建议 `8,000 m` / `2^13 = 8,192 m`）** | 当相机世界坐标距当前渲染原点 `max(|Cam_x - RenderOrigin_x|, |Cam_z - RenderOrigin_z|) > 8,000 m` 时触发 **Floating-Origin Rebase**：将 `RenderOrigin` 吸附到最近 `256 m` 瓦片格点，在**帧边界**一次性重算相机、列车刚体、天空/阴影矩阵与所有活动瓦片相对位移；CPU 侧始终保留 `Float64` 世界坐标与双精度轨道弧长 `s(t)`。短站段（如新大久保→新宿 ~1.3 km）全程不触发漂移换原点 |

---

## 3. 3D Tiles 地心矩阵转换链与分栏高程存储规范

### 3.1 3D Tiles 局部转换链（严格双精度）

PLATEAU 3D Tiles（1.0 `.b3dm` 与 1.1 `.glb`）顶点可能同时经过以下嵌套变换：
1. `root.transform` / 节点 `transform`（4×4 列主序 ECEF 矩阵，单位米，可能包含 Z-up → Y-up 轴序，glTF 标准为 Y-up）；
2. `.b3dm` Feature Table 的 `RTC_CENTER`（Relative-To-Center ECEF 偏移量，双精度）；
3. 节点内部 glTF 局部顶点（glTF Y-up 或 Cesium Z-up 转换）。

**编译器规范链（严禁先转 Float32 再求逆）**：
`P_local_gltf(f32) → promote Float64 → apply node/tileset Matrix4x4(f64) + RTC_CENTER(f64) → ECEF(X_ecef, Y_ecef, Z_ecef) → GRS80 Geodetic(lon, lat, h_ellipsoid) → Zone IX(E, N) + Orthometric(H = h - N) → Corridor Local(X_east, Y_tp, Z_south)`.

### 3.2 高程与结构分栏存储规则（禁止混用替代）

依据技术预研 §3.2，以下七类空间高程字段在契约与离线编译产物中**分栏独立存储**，任何一栏不得静默覆盖或替代另一栏：

| 字段名（建议契约键） | 含义与来源 | 垂直基准与缺失处理 | 禁止混用约束 |
|---|---|---|---|
| `ecefTransformRef` / `tilesetBoundsH` | 3D Tiles 原始地心矩阵与包围体高度 | 椭球高 `h`（原始档案留存） | 不可直接用于本地 Y 渲染或 DEM 贴合 |
| `gsiDemSurfaceM` | GSI DEM5A（空值回退 DEM10B）地表高程 | TP 正高 `H`；水体/缺失标记 `null`（不置 0） | 不可代替铁路轨顶或建筑实际室内地坪 |
| `buildingPadElevationM` | 建筑基底/裙边贴地基准高程 | TP 正高 `H`（由地表采样修裙边，不削平斜坡） | 不可用于推算相邻轨道或地下通道高度 |
| `bridgeDeckElevationM` | 桥梁结构顶面/梁底净空（如大ガード） | TP 正高 `H`（源自 `brid_lod2` 或核实图纸） | 不可把桥面当普通地面三角网压平 |
| `railTopElevationM` | 铁路钢轨顶面高程（纵断控制点） | TP 正高 `H`；**无实测证据时保持 `null` 或标 `estimated`** | 严禁直接取 `gsiDemSurfaceM` 当作高架/路堑轨顶 |
| `platformSurfaceElevationM` | 站台面高程（如新宿 14 番线岛台面） | TP 正高 `H`（需独立核实，与 `railTopElevationM` 差 ~1.1 m 级关系须另验） | 严禁与 `railTopElevationM` 混为一值 |
| `stationSchematicLayerHeight` | 既有 `packages/data-stations/src/shinjuku.ts` 站内示意图层高（`1F = 0`） | 站内示意坐标（`presentation.ts` 缩放 `0.55`） | 仅用于站内 `StationExplorer` 渲染，通过 `W1-S1` 锚点映射桥接，严禁反写世界高程 |

---

## 4. 对 `W1-S1` 与 `W1-S2` 的接口交付清单

1. `@senkiro/rail-3d-core`（`W1-S1`）需实现纯双精度 `SpatialFrameSpec`（含 `frameId: 'tokyo-corridor-ix-tp-2024'`、`horizontalCRS: 'EPSG:6677'`、`datum: 'JGD2011/JGD2024'`、`verticalDatum: 'TP'`、`geoidModel`、`origin`、`tileSizeM: 256`、`rebaseThresholdM: 8000`）与 `wgs84ToZone9` / `zone9ToWgs84` / `ecefToGeodetic` / `ellipsoidalToOrthometric`（带防重扣断言）。
2. `@senkiro/rail-3d-pipeline`（`W1-S2`）须在离线编译 `256 m` 瓦片时于双精度下完成 ECEF → Zone IX → TP（`H = h - N`）转换、共面地表切分与跨块边界共享点归属，再输出 `tile-local Float32` 缓冲与各分栏高程表。
