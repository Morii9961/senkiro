# Dispatch Report — P3.5-3D-V3-W1-S1 · 多城市离线 3D 城市编译器与 Worker 流式瓦片层（p35-3dv3-city-compiler）

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35-3dv3-city-compiler`
- **Base Commit**: `b314c32346523016ef2d033a82277207f911db13`（`integration/phase-3.5-3d`）
- **Commits**:
  - `7f6b8d308cf5b6eee8d4469802634691ddc781e6` — 配额暂停时的中间报告（已被本报告取代）
  - M1 `dc76501769b8c1768c63b950c3f218ca2f610d6c` — 离线编译器核心 + 多城市单测
  - M2 `91506c8714a19b256f99604f315a7d0317fbd11d` — Worker 流式层 + `tokyo-yamanote-west` 实编包
  - M3 — 本报告
- **Head Commit**: 本报告提交后的完整 `HEAD`（与回执一致）
- **Integration Target**: `integration/phase-3.5-3d`
- **Model Used**: `Claude Opus 5.6`（M1、M2、M3 三笔，各只署 `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`）。
  - 说明：本窗口中途换过型号。编译器源码初稿由 `Claude Opus 5.5` 写成，当时没有提交，只提交了署 5.5 的暂停报告 `7f6b8d3`。换型后由 Opus 5.6 修正、补测、实编并提交，按接力指令「仅以当前实际执行模型署名」处理。总控若认为 M1 应同时列 5.5，请在合入前告知。

---

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- `git diff --name-only b314c32...HEAD` 共 278 个文件，全部在 `packages/city-3d-compiler/**` 与本报告内：源码 41、测试与夹具 17、瓦片包 213（53 块 × 4 + 清单）、包配置与 README 6、报告 1。
- 根 `pnpm-lock.yaml` 未改动（`git diff b314c32 -- pnpm-lock.yaml` 为空）；依赖安装用的是 `pnpm install --no-lockfile --prefer-offline --ignore-scripts`。
- 没有合并、没有推送，没有改动 `E:\SENKIRO`、集成树或其他任何包。

## 2. Milestones Completed

- [x] **M1 · 离线多城市编译器核心**
- [x] **M2 · Worker 流式层 + `tokyo-yamanote-west` 实编包**
- [x] **M3 · 全仓校验与交接**

### 2.1 编译器（`src/compiler/**`、`src/cli.ts`）

- **地形**：绝对 5 m 整数格网，DEM5A 优先、DEM10B 只补缺格并分源计数；没有任何 DEM 覆盖时抛错，不写平地。GSI 与 PLATEAU 高程经 `DatasetHeightGuard` 正高直通，对它们扣 N 一律抛 `GeoidDoubleSubtractionError`；3D Tiles（椭球高）只能扣一次，没给大地水准面就抛错。
- **建筑**：通过 HTTP Range 只取 PLATEAU 全区 zip 里走廊所需的网格文件（新宿 42.5 / 773 MB，涩谷 54.7 / 649 MB）。LOD2 语义面优先，没有时用 LOD1 实体。坡面裙边沿建筑真实底面轮廓生成，阶梯式基底的每一级都会接到地面以下 0.3 m。另有 `.b3dm` / `.glb` 读取器；Draco / meshopt 压缩几何会明确报错，不静默跳过。
- **街景贴地**：道路、斑马线、步道、铁道路基、水体按地形三角面（每格沿 SW→NE 对角线分两片）逐片切分，再抬升固定高度。桥、高架和步行桥不贴地，只作为 GI 遮挡体；隧道剔除。步道在车行道边缘断开。
- **航拍**：z18 `seamlessphoto` 重采样为每块 512×512（0.5 m/px），首行为北；缺片即报错。
- **GI 探针**：17×17 列 × 最多 16 层，每方向 32 条余弦加权光线；计入天空可视度、一次日光反弹（在反弹点追踪日照）、建筑遮蔽、高架与顶棚下的阴影。

### 2.2 首个实编包 `packs/tokyo-yamanote-west`（走廊缓冲 300 m）

| 项 | 实测值 |
|---|---|
| 瓦片 / 文件 / 体积 | 53 块 / 212 个 + 清单 / 44.2 MiB（单块 0.19–1.96 MiB；网格 33.3、GI 7.4、航拍 3.0、地形 0.6） |
| 建筑 | 5,040 栋（LOD2 2,571、LOD1 2,469），273,831 三角形，裙边 14,743 段 |
| 街景三角形 | 道路 279,858、步道 222,784、路缘 103,257、铁道 55,987、斑马线 18,242、水体 13,180 |
| 实例 | 路灯 463、树 476、街具 1,035 |
| 地形样点 | DEM5A 147,480、DEM10B 补 1,397、无数据 0 |
| GI 探针 | 208,080 个，有效 178,725 |
| OSM 快照 | `kanto-261220.osm.pbf`，数据时间 2026-12-20T21:21:20Z |
| 编译 | 488 s，峰值内存 3.43 GiB |

- `cli verify`：212 个文件的字节数与 CRC-32、`decodeSenK3dContainer()` 严检、强类型解码全部通过；85 条相邻接缝最大高差 **0 m**（逐位相同）。
- **可复现**：用最终代码独立编了两次，212 个文件的 CRC-32 全部一致。
- 四个站点锚点（新宿、代々木、原宿、渋谷）都在已编瓦片上。
- 体积说明：按接力指令用 `--buffer 300`；配置里的 600 m 对应 114 块，按现有均值估计约 95 MiB。

### 2.3 流式层（`src/streaming/**`，导出 `./streaming` 与 `./worker`）

- Worker 内取文件 → 核对 HTTP 状态、字节数、整文件 CRC-32 → 严格解码 → 以 Transferable 回传。测试走真实 `MessageChannel`，发送侧缓冲区长度归零，确认是转移而非拷贝。
- `CityTileStreamManager`：近环全要素、中环去 GI、远环只留地形与航拍；视锥外降优先级；字节预算 + LRU。预算偏紧时稳定停在最近的瓦片，不会反复「驱逐—重载」。
- 错误码：`MANIFEST_MISSING`、`MANIFEST_INVALID`、`TILE_NOT_FOUND`、`HTTP_ERROR`、`NETWORK`、`SIZE_MISMATCH`、`CRC_MISMATCH`、`DECODE_FAILED`、`TILE_MISMATCH`、`WORKER_FAILED`、`ABORTED`。失败瓦片只报一次并留空，没有任何占位几何。

### 2.4 接力期间修掉的问题

1. `Unsupported wire type 6`：PBF 读取器的 `this.pos += this.varint()` 先取了旧位置，跳过定长字段时少走一截。
2. 531 MB 的 PBF 单连接下载中途断线：改为 8 MiB 分块、逐块缓存与重试，可续传。
3. 流式预算不足时的驱逐/重载死循环。
4. 5 m 格网不能整除 256 m，相邻瓦片在边界带重复绘制地形：渲染网格改为精确裁到瓦片边。
5. GI 光线步长大于薄顶棚厚度时会穿透，棚下没有阴影：改为线段求交。
6. 真实数据才暴露的三处：PLATEAU `frn` 大多是标线、围栏、井盖，不能都当街具（改用官方码表标签白名单，其余 5,420 个按类别计入清单）；高架步行桥被贴到了地面；步道盖住了车行道。

## 3. Verification Results (Real Runs Only)

环境：Windows 11，Node 24.15.0，pnpm 10.33.0；`TURBO_CACHE_DIR = E:\Workteree\SENKIRO\p35-3dv3-city-compiler\.turbo\p35-3dv3-city-compiler-cache`。

| 命令 | 退出码 | 摘要 |
|---|---|---|
| `pnpm check` | `0` | Biome 检查 1,067 个文件无修正；`turbo run typecheck` 23/23 |
| `pnpm --filter @senkiro/city-3d-compiler test` | `0` | 14 个文件，166/166 通过，21.6 s |
| `pnpm --filter @senkiro/city-3d-compiler build` | `0` | `tsc` 无错误 |
| `pnpm build` | `0` | 23/23，0 cached，46.2 s |
| `node src/cli.ts verify --pack packs/tokyo-yamanote-west` | `0` | 212 个文件、44.2 MiB、5,040 栋、85 条接缝，最大差 0 m |

- **浏览器实机抽查**（临时查看器，未入库）：Chromium 硬件加速（RTX 4080 Laptop / D3D11），用本包 `/streaming` 与真实 Web Worker 加载全部 53 块，2.6 s 完成，0 错误；渋谷十字路口的对角斑马线、新宿线路场、代々木公园水池与航拍逐一对位。这只验证数据和加载，**没有测 60 fps**，那属于 W2-S1。
- **未运行**：全仓 `pnpm test`（派单未要求）。大阪、札幌用合成源数据干跑，**没有**用真实数据实编。

## 4. Contract Requests

1. **清单文件名**：core 的 `CITY_PACK_MANIFEST_FILE` 是 `citypack.json`，派单要求 `pack-manifest.json`。本包按派单输出，请主控统一常量。
2. **扩展块 `WALK` / `RAIL`**：SENK3D v1 没有步道和铁道路基的块，而它们不能和沥青共用材质。本包用格式允许的未知块承载（载荷布局同 `ROAD`），core 解码器会原样放进 `unknownChunks`，`decodeCompiledCityTile` 可解。建议 v1.1 收编。
3. **地面高程函数**：core 的 `sampleTerrainHeight` 是双线性，与渲染三角面在格点之间不一致。需要贴地的下游请用本包的 `TerrainField.heightAt`，或直接用 Worker 返回的网格。
4. **锁文件**：合入时请重锁，新增 importer `packages/city-3d-compiler`（`earcut@3.2.4`、`jpeg-js@0.4.4`、`zod`、`@types/node`，均为锁内已有版本）。

给下游：**W1-S2** 见包内 README「Conventions a renderer must follow」，GI 只含间接光，直射日光需自行叠加；**W1-S3** 的轨道会压在 `RAIL` 路基上（地形面 +0.03 m）。

## 5. Open-Source & Honesty Self-Check

- [x] 无密钥、token、`.env`、`data/raw/`；原始下载只在 `%TEMP%\senkiro-city-3d-cache`
- [x] 出典、解析后的 URL、zip 条目 CRC、OSM 快照时间都写进清单；没用到 ジオイド2024，所以清单不列它
- [x] 推断与估计已在清单或 README 标明：`aFacade` 由用途和高度推断；没有宽度标签的道路用分级默认宽；桥与顶棚高度按 OSM `layer` × 6 m 估计，只用于 GI、不绘制
- [x] 合成数据只在 `tests/fixtures/**`，文件头已注明
- [x] `src/**` 零城市硬编码：扫描城市与站名、分带号、市町村码、坐标、网格码，自带正反样例防空转

## 6. Resume Instructions

不适用。重新编译：`node --max-old-space-size=12288 src/cli.ts compile --city tokyo-yamanote-west --buffer 300 --out packs/tokyo-yamanote-west`；只校验：`node src/cli.ts verify --pack packs/tokyo-yamanote-west`。
