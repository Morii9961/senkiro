# Dispatch Report — P3.5-3D-W0-S1

- **Work Order**: `P3.5-3D-W0-S1`（数据源授权、PLATEAU/GSI 空间基准与样本片勘测）
- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35-3d-spatial-research`
- **Worktree**: `E:\Workteree\SENKIRO\p35-3d-spatial-research`
- **Integration Target**: `integration/phase-3.5-3d`
- **Base Commit**: `4042a8c847213aedf91d4279aaa614df9a8e5959`
- **Prior Green Milestones**: M1 `c6e05202c390db9229c53a2ccdecf67bc1a1c457` · M2 `88ecd0943702300bfb07b8596b1b360feeeee802`（本报告提交为 M3 最终 HEAD，完整 SHA 见回执）
- **Model Used**: `Gemini 4 Hydrogen`

---

## 1. Q1–Q5 裁定建议（供 W1-S1 / W1-S2 与总控 / Morii 拍板）

### Q1 · 工程垂直基准与大地水准面模型选择（`GSIGEO2011` vs `JPGEO2024`）
- **现状与实证**：国土地理院于 2025-04-01 实施「測地成果 2024（`JGD2024`）」，法定大地水准面切换为 `JPGEO2024.isg`（水平 EPSG:6668 / EPSG:6677 数值定义不变）；但 2026-12-13 核查 PLATEAU Data Catalog API（7,744 条记录与 API 文档）显示，目录 `crs` 字段目前仍统一为 `"JGD2011"`。同步对比实测高程：`13104_tran_lod3` 根包围盒 `45.88–103.58 m`、`13104_bldg_lod1` `53.01–282.31 m`，而 GSI `dem5a_png` 地表正高为 `11.88–45.62 m`，相差约 `+36.7 m`，证实 PLATEAU 3D Tiles 为**椭球高 `h`**，GSI DEM 为 **Tokyo Peil（TP）正高 `H`**。
- **推荐裁定（供 `W1-S1` / `W1-S2`）**：
  1. 全线唯一工程渲染高度锁定为 **Tokyo Peil（TP）正高 `H`**。
  2. 在 `SpatialFrameSpec` 显式携带 `heightKind: 'ellipsoidal_h' | 'orthometric_tp' | 'unknown'` 与 `geoidModelApplied`；仅允许对 `ellipsoidal_h` 执行一次 `H = h - N` 并强制防重扣断言（禁止对 GSI DEM 再扣 `N`）。
  3. 对当前标定 `crs: "JGD2011"` 的 PLATEAU 2025 数据默认配对 **`GSIGEO2011`** 扣除 `N`，契约同时保留 `'JPGEO2024'` 枚举以备未来 `JGD2024` 源接入后按源切换。
- **风险**：若直接用 `JPGEO2024` 扣除 `JGD2011` 历元 3D Tiles，可能引入厘米级模型差；未下载 `.isg` 实测单点 `N` 差值（已列未核边界）。

### Q2 · PLATEAU 3D Tiles 1.0 vs 1.1 双容器与 Draco / WebP / RTC 解码策略
- **现状与实证**：PLATEAU Data Catalog API 对 2025 东京四区全部标 `"format_version": "1.0"`，但 2026-12-13 直取 `tileset.json` 实测 **`13113_brid_lod2` 为 `asset.version: "1.1"` 且叶子为原生 `.glb`（`18/232791/39546_brid_Bridge.glb`，使用 `EXT_mesh_features` + `EXT_structural_metadata` + `EXT_texture_webp`）**，`13116_frn_lod1/lod3` 亦为 `"1.1"`；而 `13104_bldg_lod2`、`tran_lod3`、`ubld_lod4` 为 `1.0`（`.b3dm`），且普遍使用 **`KHR_draco_mesh_compression`** + **`CESIUM_RTC`（写于 glTF 扩展而非 FeatureTable `RTC_CENTER`）** + **`EXT_texture_webp`**。
- **推荐裁定（供 `W1-S2`）**：离线编译器严禁以年份或目录 `format_version` 判断容器，必须按 `tileset.json` 的 `asset.version` 与叶子 URI 扩展名（`.b3dm` / `.glb`）双轨解析；内置 Draco 离线解码与 WebP 贴图解包，同时读取 `FeatureTable.RTC_CENTER` 与 `extensions.CESIUM_RTC.center` 并在 `Float64` 下叠加 `root.transform`。
- **风险**：忽略 1.1 `.glb` 分支会丢失新宿南口 `13113` 跨区桥梁；忽略 `CESIUM_RTC` 扩展会导致顶点漂移至地心。

### Q3 · 走廊 LOD2 缺图分布与纹理交付口径（`bldg_lod2` + 程序化立面混合策略）
- **现状与实证**：抽样实测 `13104_bldg_lod2` 呈现极强分区差异：
  - **新大久保北侧**（`data281` / `data282` / `data284`，共 25 栋 1,126 面）：**无纹理率 `100%`**（`imgs=0`）；
  - **歌舞伎町 / 西武新宿侧**（`data583`，15 栋 6,177 面）：**无纹理率 `3.2%`**，单块 1,280.9 KB 中单张 WebP 图集占 **625.1 KB**（48.8%）；
  - **大ガード**（`data604`，17 栋 3,567 面）：**无纹理率 `1.7%`**，WebP 图集占 **201.7 KB**；
  - **西新宿高楼群**（`data609`，17 栋 3,531 面）：**无纹理率 `5.0%`**，WebP 图集占 **179.0 KB**；
  - **13104 走廊全量 raw 估算**：`bldg_lod2` 226 叶合计约 `83.3 MB`（`bldg_lod2_no_texture` 约 `80.3 MB`），但部分稠密商用片单块达 `1.28–5.08 MB`。
- **推荐裁定（供 `W1-S2` / `W2-S2`）**：`W1-S2` 以 `bldg_lod2`（优先）或 `bldg_lod2_no_texture` 提取屋顶形体与外包轮廓；**建筑立面统一交由 `W2-S2` 米制程序化立面与夜窗视差着色器接管**，不把全量 `13104` WebP 斜拍墙面图集打入客户端运行时（最多仅保留少量近景屋顶降采样图集或地标参照）。
- **风险**：若原样转运 `bldg_lod2` 原始 WebP 图集至 GPU RGBA8，900 m 视域（~39 块 256 m 瓦片）贴图显存将轻松突破 256 MiB 上限且近景斜拍墙面拉花严重。

### Q4 · 走廊 ±900 m 跨区范围（`13104 + 13113 + 13114`）与 GSI DEM 空值修补
- **现状与实证**：
  - ±900 m 缓冲框 `[139.6900..139.7110, 35.6815..35.7100]` 实测与 **3 个行政区**相交：`13104`（新宿）、`13113`（渋谷南口，70 `bldg_lod2` + 54 `brid_lod2`）、`13114`（中野西界，11 `bldg_lod2` + 34 `tran_lod3`）；`13116`（豊島）南界 `35.7124` 位于缓冲外（0 命中）。
  - GSI `dem5a_png`（ZL=15，12 块全 HTTP 200）在走廊内 **7/12 块含 `0x800000` (`NA`) 像素**（每块 260–937 像素，约 0.4%–1.4%，集中于神田川与水域），`dem_png`（DEM10B，ZL=14，4 块）全部 `NA=0`（9.00–43.88 m）。
- **推荐裁定（供 `W1-S2`）**：走廊裁剪同时拉取 **`13104 + 13113 + 13114`** 并按 `gml:id` 去重（首期不引 `13116`）；地形构建先读 `dem5a_png`，`0x800000` 像素回退 `dem_png` (DEM10B) 并为水面建立独立 `waterSurfaceMask`，严禁把 `NA` 盲置 `0 m`。
- **风险**：仅读 `13104` 单区会造成新宿南口与西新宿西缘建筑/高架缺口；把 `NA` 置 `0 m` 会在神田川/池塘制造 ~20–30 m 深的尖刺坑洞。

### Q5 · 桌面 WebGL2 能力与 KTX2 / Basis / RGBA8 纹理压缩回退口径（落实 `D3D-4`）
- **现状与实证**：核查仓内 `apps/web/node_modules/three@0.187.0/examples/jsm/loaders/KTX2Loader.js` 源码（第 255–285、808–897、985–1149 行）：
  - `createRawTexture` 对预编码原生 `BC5`/`BC7` KTX2（如样本 C 做法）**没有运行时转码回退**（缺失 `EXT_texture_compression_rgtc` 或 `EXT_texture_compression_bptc` 即报错，且 `FORMAT_MAP` 未收原生 `BC6H`）；
  - 只有 **Basis Universal（`ETC1S` / `UASTC`）** 才具备完整硬件自适应优先级链（`UASTC`: `ASTC_4x4 > BC7_M5 > ETC2 > BC1/BC3 > RGBA32`；`ETC1S`: `ETC2 > ETC1 > BC7_M5 > BC1/BC3 > RGBA32`）。
- **推荐裁定（供 `W1-S2` / `W2-S2` / `W2-S3`）**：
  1. 禁用无 Basis 的原生 BC5/BC7 KTX2；共享纹理统一输出 **KTX2 + Basis Universal**（颜色/漫反射走 `ETC1S`，法线/粗糙度等数据贴图走 `UASTC`）。
  2. 检测到 `EXT_texture_compression_bptc` / `EXT_texture_compression_rgtc` 缺失或处于 `compat` 档时，切入低分辨率通道（≤ `512²` 低分图或 `RGBA8` 回退 / 纯程序着色器），防止 `RGBA32` 未压缩回退撑爆显存。
  3. `EXT_color_buffer_float` 缺失时关闭 HDR 浮点合成管线退回 LDR；`EXT_disjoint_timer_query_webgl2` 缺失或 `disjoint` 时 GPU 耗时记录 `null`（不伪造 0 ms）。
- **风险**：若直接沿用原生 BC5/BC7 KTX2，老旧桌面核显或禁用扩展的浏览器将无法加载材质。

---

## 2. 样本片覆盖、体积预估与增量快照验证（M3 实测数据）

### 2.1 走廊四个核心子区与跨区样本实测（2026-12-13）

| 样本数据集 | 区域 / 说明 | 样本 URI | 容器 & 扩展 | 体积 (KB) | 要素数 | 三角形总数 | 缺纹理比例（按三角面） | 嵌入图字节 |
|---|---|---|---|---:|---:|---:|---:|---:|
| `13104_bldg_lod2` | 新大久保北侧 | `data/data281.b3dm` | `b3dm` · `CESIUM_RTC, Draco` | 40.8 | 4 | 244 | **100.0%** (`0/244`) | 0.0 KB |
| `13104_bldg_lod2` | 新大久保北侧 | `data/data282.b3dm` | `b3dm` · `CESIUM_RTC, Draco` | 59.3 | 8 | 296 | **100.0%** (`0/296`) | 0.0 KB |
| `13104_bldg_lod2` | 新大久保北侧 | `data/data284.b3dm` | `b3dm` · `CESIUM_RTC, Draco` | 105.8 | 13 | 586 | **100.0%** (`0/586`) | 0.0 KB |
| `13104_bldg_lod2` | 歌舞伎町 / 西武新宿侧 | `data/data583.b3dm` | `b3dm` · `CESIUM_RTC, WebP, Draco` | 1,280.9 | 15 | 6,177 | **3.2%** (`199/6,177`) | 625.1 KB |
| `13104_bldg_lod2` | 大ガード周边 | `data/data604.b3dm` | `b3dm` · `CESIUM_RTC, WebP, Draco` | 624.2 | 17 | 3,567 | **1.7%** (`60/3,567`) | 201.7 KB |
| `13104_bldg_lod2` | 西新宿高楼群侧 | `data/data609.b3dm` | `b3dm` · `CESIUM_RTC, WebP, Draco` | 594.7 | 17 | 3,531 | **5.0%** (`175/3,531`) | 179.0 KB |
| `13104_brid_lod2` | 新宿区桥梁 | `data/data2.b3dm` | `b3dm` · `CESIUM_RTC, WebP, Draco` | 142.9 | 2 | 238 | **28.2%** (`67/238`) | 113.0 KB |
| `13113_brid_lod2` | 渋谷区桥梁（**1.1**） | `18/232791/39546_brid_Bridge.glb` | **`glTF`** · `EXT_mesh_features, EXT_structural_metadata, WebP` | 38.2 | — | 186 | **59.1%** (`110/186`) | 12.0 KB |
| `13104_ubld_lod4` | 新宿地下街 | `data/data2.b3dm` | `b3dm` · `CESIUM_RTC, Draco` | 59.6 | 18 | 477 | **100.0%** (`0/477`) | 0.0 KB |
| `13104_tran_lod3` | 新宿区道路 | `data/data4.b3dm` | `b3dm` · `CESIUM_RTC, Draco` | 82.4 | 11 | 772 | **100.0%** (`0/772`) | 0.0 KB |

### 2.2 走廊全量 HTTP HEAD 原料体积与 `256 m` 交付体积预估

走廊外包框 `[139.6900..139.7110, 35.6815..35.7100]` 东西宽约 `1.90 km`、南北长约 `3.16 km`（约 `6.00 km²`，约合 **92 块 `256 m` 瓦片**；运行时 900 m 视域约 **39 块**）：

| 数据集 | 命中叶子数 | 抽检叶子均值 (KB) | 叶子极值 (KB) | 走廊原料总量估算 | `256 m` 原料密度估算 | 编译交付预算（剥离墙面大图后） |
|---|---:|---:|---:|---:|---:|---|
| `13104_bldg_lod1` | 81 | 1,599 | 18 – 4,489 | ~126.5 MB | ~735 KB / 256 m | 不直接交付（仅做兜底源） |
| `13104_bldg_lod2` | 226 | 377 | 59 – 1,265 | ~83.3 MB | ~723 KB / 256 m | 去重剥离斜拍墙面图后 ~**80–160 KB / 256 m** |
| `13104_bldg_lod2_no_texture` | 226 | 364 | 41 – 1,265 | ~80.3 MB | ~656 KB / 256 m | ~**60–140 KB / 256 m**（几何主源推荐） |
| `13104_brid_lod2` + `13113_brid_lod2` | 5 + 54 | 1,247 / 171 | 17 – 2,582 | ~15.1 MB | — | 走廊桥梁合并精简 < **1.5 MB** |
| `13104_tran_lod3` + `13114_tran_lod3` | 132 + 34 | 111 / 172 | 6 – 406 | ~20.0 MB | ~154–191 KB / 256 m | 共三角面切分入地表 ~**40–90 KB / 256 m** |
| `13104_ubld_lod4` | 160 | 343 | 3 – 1,248 | ~53.6 MB | 局部极密 | 仅抽取入口/通道参照，不入运行时主瓦片 |
| `13104_frn_lod3` / `veg_Solitary_lod3` | 287 / 5 | 111 / 4,767 | 4 – 7,938 | ~54.4 MB | 局部（仅新宿站南/西側） | 转为轻量 `InstancedMesh` 清单 < **10 KB / 256 m** |
| `13113_bldg_lod2` / `13114_bldg_lod2` | 70 / 11 | 438 / 263 | 17 – 2,261 | ~32.8 MB | ~346 / ~67 KB | 按 `gml:id` 去重仅裁缓冲区 < **3 MB** |
| GSI `dem5a_png` (12块) + `dem_png` (4块) | 12 + 4 | 63 / 50 | 45 – 70 | ~0.95 MB | 5 m 网格（52×52 `Float32`）~11 KB | 含 1 圈共享边界 ~**12 KB / 256 m** |

> **交付体积推论**（依据技术预研 §3.4 与本表原料实测）：去除冗余斜拍壁面图集后，典型 `256 m` 走廊分块（地形 + 路面 + 建筑几何 + 实例化道具）可控制在 **~120–260 KB / 块**，全走廊 ~92 块总交付约 **12–22 MB**，900 m 活动视域（39 块）主几何+共享 KTX2 贴图远低于预研 §10.3 `256 MiB` 纹理 + `96 MiB` 几何上限。

### 2.3 单区增量编译目录哈希快照方案（验证结果）

- **官方机制与实测**：`https://docs.plateauview.mlit.go.jp/datasets/3d-tiles/` §4.2 声明 `/datacatalog/plateau-datasets` 与 `/datacatalog/3dtiles/{spec}/tileset.json` 返回弱 `ETag: W/"..."` 与 `Cache-Control: no-cache, must-revalidate`。
- **实测细节**：
  1. `GET /datacatalog/plateau-datasets`（2026-12-13 实测 9,779,103 字节）返回可哈希的完整快照，当日 SHA-256 为 `5d383e8069792101667a3a8bcee20d92cc177792f6ba70a2e0e752242d09bd66`。
  2. 对 `https://api.plateauview.mlit.go.jp/datacatalog/3dtiles/13104-bldg-lod2-2025/tileset.json` 实测 `HEAD` 返回 `404`（仅 `GET` 受支持），而 `GET` 返回 `200` 与 `ETag`（且不同请求节点返回的弱 ETag 值分别为 `W/"ea7a44d2a74c09a2c8aa510015e0892f"` 与 `W/"4a3c2b4627c7718062ecb0ad9c0ac6a8"`）；对 `plateau-datasets` 发送 `If-None-Match` 在当前网络 20 s 窗口出现连接超时且复查返回 `200` 新弱 ETag。
- **工程落地建议（供 `W1-S2`）**：不能单独依赖动态 wrapper 的弱 ETag 做无条件跳过；增量编译缓存键 `BuildKey` 应定义为：
  `SHA256(catalogRecord.url + tilesetJsonCanonicalHash + gsiTileSha256 + transformVersion + schemaVersion + licenseRegistryHash)`。仅当受影响 `256 m` 分块的源 `tileset.json` 内容哈希或边界邻接变化时才局部重编，并在分发端先传内容寻址块再原子切换只读 `manifest.json`。

---

## 3. 桌面 WebGL2 能力与纹理压缩降级矩阵

依据 `apps/web/node_modules/three@0.187.0/examples/jsm/loaders/KTX2Loader.js` 源码实核与技术预研 §10.3/§11：

| 能力 / 扩展 | 典型支持度 | 正常路径（`default` / `high`） | 缺失时的自动降级策略（`compat` / 安全回退） | 校验方式 |
|---|---|---|---|---|
| **WebGL2 上下文** | 现代桌面浏览器普遍支持 | 启用 `WebGLRenderer` (WebGL2) | **不进 3D**：保持 `2D Atlas` 与既有 `StationExplorer` 列表，绝不阻塞关西业务 | `canvas.getContext('webgl2')` |
| **`EXT_texture_compression_bptc`**（BC7 / BC6H） | 现代独显/集显（DX11+）普遍支持；旧显卡/部分 VM 缺失 | Basis `UASTC` → `BC7_M5`；`ETC1S` → `BC7_M5` / `ETC2`；`UASTC_HDR` → `BC6H` | `KTX2Loader` 自动退至 `WEBGL_compressed_texture_s3tc`（`BC1`/`BC3`）；若均无则切换 **≤512² 低分图 / 程序着色器**，禁止大容量 `RGBA32` 全量铺开 | `renderer.extensions.has('EXT_texture_compression_bptc')` |
| **`EXT_texture_compression_rgtc`**（BC4 / BC5） | 现代桌面普遍支持；Linux/旧驱动偶见缺失 | 若启用原生 RGTC 则直传；**本项目禁止依赖裸 BC5 KTX2** | 法线/粗糙度改走 Basis `UASTC`（自动转码 `BC7_M5` / `BC3` / `RGBA32`）或低分程序法线 | `renderer.extensions.has('EXT_texture_compression_rgtc')` |
| **`EXT_color_buffer_float`** | 桌面几乎全支持；受限环境可能缺失 | 启用 `HalfFloatType` 渲染目标、HDR 光照合成与 PMREM | 关闭 HDR 后处理与泛光，回退 `UnsignedByteType` LDR 渲染目标 + 简化色调映射 | `renderer.extensions.has('EXT_color_buffer_float')` |
| **`EXT_disjoint_timer_query_webgl2`** | Chrome/Edge 有条件限精；Firefox 默认禁用；驱动可触发 `disjoint` | `W3-S2` 采集 Pass 级 GPU 耗时分位 | 查询不可用或 `GPU_DISJOINT_EXT === true` 时该项记为 `null`，不阻断渲染与测试，仅以 CPU 帧时报告 | `renderer.extensions.has('EXT_disjoint_timer_query_webgl2')` |
| **Linux Mesa 模拟保护** | Mesa Intel/AMD 驱动可能软件模拟 ASTC/ETC | 已内置于 `KTX2Loader.js:267-282` | 自动屏蔽软件模拟的 ASTC/ETC1/ETC2，优先转码原生 BPTC/DXT | `KTX2Loader.detectSupport(renderer)` |
| **`webglcontextlost`** | 驱动重置 / 显存超限触发 | 正常帧循环 | 取消在途解码 Worker、释放资源、提示用户并无缝退回 2D Atlas | `canvas.addEventListener('webglcontextlost')` |

---

## 4. 已核与未核边界声明

- **已核实（2026-12-13）**：
  - PLATEAU Data Catalog API 全量 JSON（7,744 条，`SHA-256` 已固定）及 13104/13113/13114/13116 共 47 个 3D Tiles `tileset.json` 的根包围盒、版本（1.0 vs 1.1）与走廊交集；
  - CKAN `plateau-13104/13113/13114-*-2025` 元数据与 `PLATEAU Site Policy` / `FAQ` / `3D Tiles Docs` / `REST API Docs`；
  - 走廊 `12` 个核心数据集的叶子文件 HTTP HEAD 体积分布，以及 `10` 个跨四子区 `.b3dm` / `.glb` 实包二进制结构、三角面缺图率、`Draco`/`WebP`/`CESIUM_RTC`/`EXT_mesh_features` 扩展；
  - GSI `dem5a_png`（12 块 ZL=15）与 `dem_png`（4 块 ZL=14）全部瓦片的 HTTP 200 可达性、高程范围与 `0x800000` (`NA`) 空值分布；
  - 样本 A/B/C/E 锁定提交许可文件（`ASSETS.md` / `README.md` / `CREDITS.md` / `package.json`）、Poly Haven CC0 许可页、`three@0.187.0` 本地 `KTX2Loader` / `Basis` / `Draco` 源码与许可；
  - EPSG:6677 / JGD2024 / JPGEO2024 官方说明及 Zone IX Krüger 5 阶正反算往返误差（`≤ 6.3×10⁻⁹ m`）与 `Float32` ULP。
- **未核实（明确不凭推测补空）**：
  1. `https://www.gsi.go.jp/kikakuchousei/kikakuchousei40182.html` 本机 `curl` 遇 `CRYPT_E_REVOCATION_OFFLINE`（已查位置：`curl.exe` 访问该 URL；通过 `maps.gsi.go.jp/development/ichiran.html` 与政府标准利用规约检索交叉确认 PDL 1.0 兼容条款）；
  2. `https://docs.ambientcg.com/license/` 本机 Node `fetch` 超时失败（已查位置：该 URL；通过网页检索确认 CC0 1.0，但台账首推已直访 HTTP 200 的 Poly Haven）；
  3. 未下载 `JPGEO2024.isg` 与 `GSIGEO2011` 网格实体文件逐点对比东京走廊两模型 `N` 值毫米/厘米级差异；
  4. 未对 PLATEAU `bldg_lod2` 全区 226 个叶子全部下载解码，缺图率基于四子区及跨区共 10 个实抽样本测算；
  5. 未在实际低端集成显卡设备上运行 WebGL2 扩展实测（能力矩阵基于 `three@0.187.0` 源码与桌面 WebGL2 公开文档）。

---

## 5. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- `ownedPaths` 四件套清单：
  - `docs/3d-research/spatial-license-registry.md`
  - `docs/3d-research/spatial-sources.json`
  - `docs/3d-research/spatial-frame-spec.md`
  - `docs/dispatch/reports/p35-3d-spatial-research.md`

## 6. Milestones Completed

- [x] **M1**: 来源与授权总台账（`spatial-license-registry.md` + `spatial-sources.json`，commit `c6e0520`）
- [x] **M2**: 双精度空间参考框架与转换规范（`spatial-frame-spec.md`，commit `88ecd09`）
- [x] **M3**: 样本片覆盖、体积估算、WebGL2 降级矩阵与 `Q1–Q5` 裁定报告（`p35-3d-spatial-research.md`）

## 7. Verification Results (Real Runs Only)

- `pnpm install --frozen-lockfile` → Exit `0`（All 15 workspace projects up to date）
- `node` JSON & `SkId<'source'>` schema validation on `docs/3d-research/spatial-sources.json` → Exit `0`（22 `sources`, 4 `forbiddenSources`）
- `node` CRS Zone IX double-precision round-trip & ULP verification → Exit `0`（Max round-trip error `6.31e-9 m`, `Float32` tile-local ULP at 128 m `1.526e-5 m`）
- `pnpm check`（`biome check --error-on-warnings . && turbo run typecheck`）→ Exit `0`（662 files checked, 14/14 packages typechecked）
- Unrun checks: `pnpm build` / `pnpm test` / `pnpm test:e2e`（本单为纯调研文档，未改任何业务代码、依赖或测试）

## 8. Contract Requests

- None（`W0-S1` 无前置根依赖或现有契约修改需求；`Q1–Q5` 裁定供主控与 Morii 审定后写入 `W1-S1` / `W1-S2` 派单执行）。

## 9. Open-Source & Honesty Self-Check

- [x] No API keys, tokens, `.env`, or raw external binary tiles / `data/raw/` committed
- [x] All external URLs, dates (`2026-12-13`), and sample measurements traceable to real checks; unverified items explicitly marked
- [x] Forbidden/quarantined assets (`A` media, `B` ODbL TKY1, `C` unlisted media, `E` unlicensed repo/`Xbot.glb`/`.fgb`) explicitly segregated
