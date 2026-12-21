# 派单书 · P3.5-3D-V3-W1-S1（多城市离线 3D 城市编译器与 Worker 流式瓦片层）

- **单号**：`P3.5-3D-V3-W1-S1`（SENKIRO 3D V3 · Wave 1 四线满编并行之 ①，与 `W1-S2 / W1-S3 / W1-S4 R1` **100% 写区互斥并行**）
- **所属波次**：`P3.5-R3 · V3-W1`
- **指定执行模型**：**Claude Opus 5.5 (XHigh)**
- **署名行（唯一允许，正文后空一行）**：
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
- **Base Branch**：`integration/phase-3.5-3d`（已合入 `V3-W0` `@senkiro/city-3d-core` + `@senkiro/world-3d-assets`）
- **Target Branch / Worktree**：`feat/p35-3dv3-city-compiler` · `E:\Workteree\SENKIRO\p35-3dv3-city-compiler`
- **交接报告**：`docs/dispatch/reports/p35-3dv3-city-compiler.md`

---

## 1. 目标与核心交付（新建 `packages/city-3d-compiler/`，包名 `@senkiro/city-3d-compiler`）

借鉴 MIT `jeantimex/tokyo` 经过 150fps 真机验证的离线编译 + 256 m Worker 异步流式架构，彻底消灭“死灰平地板 + 运行时 404 贴图”。整套编译器与流式层必须 **100% 城市无关**，全部参数来自 `@senkiro/city-3d-core` 的 `CityPackConfig`：

1. **多城市通用离线编译管线（`src/compiler/**` + CLI `src/cli.ts`）**：
   - **地形高程网格编译器（`terrain-compiler.ts`）**：按 `CityPackConfig.gsiDemSources` 拉取真实 GSI DEM5A/DEM10B（已为 T.P. 正高，**严禁重复扣大地水准面**，强制经 `@senkiro/city-3d-core` `vertical-datum` 守卫校验），生成与 `SENK3D v1` 完全对齐的 **绝对 5 m 整数格网 `terrain.bin`**（相邻 256 m 瓦片零接缝）；
   - **建筑与屋顶/立面编译器（`building-compiler.ts`）**：解析 `CityPackConfig.plateauDatasets`（支持 PLATEAU CityGML / 3D Tiles 1.0 `.b3dm` / 1.1 `.glb` 实测高度与轮廓），按 `jprcs` 投影并按**分带原点锚定的 256 m 网格**切分，写入 `SENK3D v1` `BLDG` 块：
     - 完整保留 `gml:id`、用途、`bldg:measuredHeight`、层数、`groundTpM`、立面/屋顶物理米制 UV；
     - 写入 `aFacade`（1–6 映射 `@senkiro/world-3d-assets` 6 套真实建筑 PBR，7 = 玻璃幕墙反射通道）与 `aBldg` ID，并为低坡/高低差建筑自动生成坡面裙边（绝不悬空、绝不削平地形）；
   - **OSM 真实街景要素与共面贴地切分（`osm-drape-compiler.ts`）**：拉取 `CityPackConfig.osmSources`（道路、人行道、斑马线、路缘石、铁道走廊路基、水体、行道树、街灯），按地形三角面**共面贴地切分**写入 `ROAD` / `XWLK` / `CURB` / `WATR` 与 `INST`（路灯/行道树/街具实例），确保每条路和斑马线 100% 真实贴合地形坡度，零浮空、零 Z-fighting；
   - **GSI 航拍屋顶/地面高清图集烘焙（`ortho-atlas-baker.ts`）**：按 `CityPackConfig.gsiOrthoSource`（`seamlessphoto`）合成每个 256 m 瓦片的紧凑压缩航拍顶视图 `r_{tx}_{ty}.jpg`（遵循 GSI 归因并写入 `META` 出典）；
   - **离线 6 方向 3D 体积 GI 探针烘焙器（`gi-probe-baker.ts`）**：为每个瓦片烘焙 `gi-probes.bin`（严格符合 `city-tile-format.ts` `GIPR` 6 方向 binary16 RGB `Data3DTexture` 布局），计算每格点 6 方向的天空可视度、日光反弹、建筑遮蔽与站台/高架下阴影衰减，供 `W1-S2` 渲染器零开销采样真实 GI！
2. **首个实编垂直切片包（`tokyo-yamanote-west`）与多城市干跑实证**：
   - 使用真实公开数据源（PLATEAU 2025 新宿/涩谷 + GSI DEM5A + GSI seamlessphoto + OSM），实际编出 **`tokyo-yamanote-west` 核心验证瓦片包**（覆盖新宿站 ↔ 原宿站 ↔ 涩谷站 3.4 km 黄金走廊，控制总产物体积精炼合理、可被 `W2-S1` 直接加载），生成 `pack-manifest.json`（含瓦片索引、字节数、CRC-32、真实出处清单与实测编译统计）；
   - 另在测试中对 **`osaka-umeda-loop`（Zone VI `EPSG:6674`）** 与 **`sapporo-chuo`（Zone XII `EPSG:6680`）** 执行编译器端到端干跑验证（及源码扫描断言零东京硬编码），证明换配置即可编译全国任意城市！
3. **浏览器 Web Worker 异步流式调度层（`src/streaming/**`，导出 `@senkiro/city-3d-compiler/streaming` 与 `/worker`）**：
   - `city-tile.worker.ts`：在独立 Worker 内解码 `tile.senk3d` / `terrain.bin` / `gi-probes.bin`，零拷贝 `Transferable` 回传强类型 `Float32Array` / `Uint32Array` / `Uint16Array`；
   - `CityTileStreamManager`：按相机世界坐标 + 视锥 + 距离环（近景全要素 → 中景建筑+地形 → 远景低耗）优先级调度与 LRU 显存回收，提供可测试的 10× 装卸零泄漏钩子；
   - **零静默兜底硬门禁**：`pack-manifest.json` 缺失、瓦片 404 或 CRC-32 校验失败时，必须显式抛出强类型错误事件，严禁伪造灰盒或空平地板！

### 严格隔离与锁文件红线（与 `W1-S2 / W1-S3 / W1-S4 R1` 零冲突）
- **严禁修改**根 `pnpm-lock.yaml`（本地执行 `pnpm install --no-lockfile --prefer-offline --ignore-scripts` 链接工作区，仅复用锁文件既有依赖如 `zod`、`jpeg-js`、`three`、`@senkiro/city-3d-core`，不新增外部 npm 包；合入时由主控统一重锁）；
- **严禁修改** `packages/city-3d-core/**`、`packages/world-3d-assets/**`、`packages/world-3d-renderer/**`、`packages/world-3d-motion/**`、`packages/rail-3d-*/**`、`apps/web/**`、`E:\SENKIRO` 或 `integration-phase-3.5-3d`；不合并、不推送。
- **注意 ジオイド2024 许可**：PLATEAU 与 GSI DEM5A 本身已是 T.P. 正高，编译时走正高直通（严禁重扣 `N`）。

---

## 2. `ownedPaths`（独占写区）

- `packages/city-3d-compiler/**`（新建）
- `docs/dispatch/reports/p35-3dv3-city-compiler.md`（标准交接报告）

---

## 3. 原子里程碑（M1 / M2 / M3）

- **M1 · 离线多城市编译器核心（地形 + PLATEAU 建筑 + OSM 共面贴地 + 航拍图集 + 6 方向 3D GI 探针烘焙）与多城市单测（东京/大阪/札幌）**：通过 `decodeSenK3dContainer()` 严检后提交 M1。
- **M2 · 浏览器 Worker 解码器、流式 LRU 调度器与 `tokyo-yamanote-west` 实编走廊瓦片包落盘验证**：校验 0 接缝、0 东京硬编码、缺包硬报错后提交 M2。
- **M3 · 全仓类型/Lint 校验与交接**：
  - 设置 `$env:TURBO_CACHE_DIR = 'E:\Workteree\SENKIRO\p35-3dv3-city-compiler\.turbo\p35-3dv3-city-compiler-cache'`；
  - 跑通 `pnpm check`、`pnpm --filter @senkiro/city-3d-compiler test`、`pnpm --filter @senkiro/city-3d-compiler build`、`pnpm build`；
  - 交付 `docs/dispatch/reports/p35-3dv3-city-compiler.md` 并回交 `READY_FOR_MERGE`。
