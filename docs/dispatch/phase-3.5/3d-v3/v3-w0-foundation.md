# 派单书 · P3.5-3D-V3-W0（多城市通用 19 带空间与 CityPack 契约 + 真拍 PBR/HDRI 落盘硬门禁）

- **单号**：`P3.5-3D-V3-W0`（SENKIRO 3D V3 推翻重做筑基单，与 `V3-W1-S4` Astra 建模 100% 写区互斥并行）
- **所属波次**：`P3.5-R3 · V3-W0`（合入后立刻触发 `W1-S1 / W1-S2 / W1-S3` 三线 Swarm 齐发！）
- **指定执行模型**：**Claude Opus 5.5 (XHigh)**
- **署名行（唯一允许，正文后空一行）**：
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
- **Base Branch**：`integration/phase-3.5-3d`
- **Target Branch / Worktree**：`feat/p35-3dv3-foundation` · `E:\Workteree\SENKIRO\p35-3dv3-foundation`
- **交接报告**：`docs/dispatch/reports/p35-3dv3-foundation.md`

---

## 1. 背景与必须打穿的 3 项硬交付

V1 与 V2 的核心教训已彻底查清：① 没有任何一张真实 Poly Haven PBR / `.hdr` 落盘，全靠程序噪点静默兜底；② 坐标和资产管线硬编码东京，无法复用到大阪、札幌、京都等全国城市。本单为 V3 重铸干净、可扩展至全日本 250+ 城市的统一地基：

1. **多城市通用空间与 `CityPack` 共享契约包（新建 `packages/city-3d-core/`，包名 `@senkiro/city-3d-core`）**：
   - **完整日本平面直角坐标系 I–XIX 带（`EPSG:6669`–`EPSG:6687`）双精度正反算**：
     - 实现完整 19 带标准 GRS80 横轴墨卡托（五阶 Krüger，原点参数严格按国土地理院 JGD2011 19 系标准表定义：`zone: 1..19`、`epsg: 6669..6687`，至少重点校验 Zone IX 东京 `6677`、Zone VI 大阪/京都 `6674`、Zone XII 札幌 `6680`、Zone VII 名古屋 `6675`、Zone II 福冈 `6670`，往返误差 `< 1e-6 m`）；
     - 统一垂直基准与单次扣大地水准面守卫（`orthometric_tp` vs `ellipsoidal_h`，支持按城市/区域传入大地水准面采样器，严禁重扣 `N`）。
   - **城市无关的 `CityPackConfig` & 256 m 瓦片二进制格式规范（`SENK3D v1`）**：
     - 定义强类型 `CityPackConfig`（含 `cityId`、`epsgZone`、`originLonLat`、`bboxWgs84`、`tileSizeM: 256`、`plateauDatasets`、`osmSources`、`gsiDemSources`、`gsiOrthoSource`、`railCorridors`、`hubs`、`stationHeroAnchors`、`attributions`）；
     - 定义紧凑、零城市硬编码的 256 m 分块二进制协议 `city-tile-format.ts`（编解码器 + 魔数 + 版本校验 + 建筑/屋顶UV/立面语义属性 `aFacade`/`aBldg` + 贴地道路/斑马线/路缘/水体 + 路灯/行道树/街具实例 + 独立 5 m 地形高程网格 `terrain.bin` + 6 方向 3D 体积 GI 探针格式 `gi-probes.bin`），供 `W1-S1`（编译器）和 `W1-S2`/`W1-S3`（渲染与运行引擎）直接共享消费；
     - 内置 3 份标准 `CityPackConfig` 样本（仅配置文件，零硬编码进引擎）：
       1. `tokyo-yamanote-west`（首个垂直实景切片：新宿 ↔ 原宿 ↔ 涩谷 3.4 km 黄金走廊 + 新宿/涩谷核心街区，Zone IX `EPSG:6677`）；
       2. `osaka-umeda-loop`（多城通用性模板：大阪/梅田核心区，Zone VI `EPSG:6674`）；
       3. `sapporo-chuo`（多城通用性模板：札幌站/大通核心区，Zone XII `EPSG:6680`）。
2. **真拍 Poly Haven CC0 PBR + 3–4 时段真拍 `.hdr` 落盘与“零程序噪点静默兜底”硬门禁（新建 `packages/world-3d-assets/`，包名 `@senkiro/world-3d-assets`）**：
   - **告别空壳兜底，真图真正落盘！** 编写可重复执行的离线拉取与压制脚本 `scripts/fetch-pbr-hdri.mjs`（严格记录每张图的 Poly Haven CC0-1.0 资产 ID、原始 URL、SHA-256 与归因清单 `assets/pbr-hdri-manifest.json`），**真实下载并压缩落地**到 `packages/world-3d-assets/assets/`（懒加载静态资源，**绝不进入 apps/web 入口包**）：
     - **6 套真实建筑墙面/屋顶 PBR**（`wall_concrete`、`wall_tile`、`wall_plaster`、`wall_brick`、`wall_siding`、`roof_concrete` — 对应 `jeantimex/tokyo` `DataArrayTexture` 架构，每套含 `1024×1024` 压缩 `diff.jpg` + `nor.jpg` + `rough.jpg`，并做均值归一化以便建筑颜色无额外纹理绑定直染）；
     - **4 套真实地面/铁道 PBR**（`asphalt_worn`、`pavers_tactile`、`gravel_ballast`、`metal_plate_brushed` — 每套含 `1024×1024` 压缩 `diff.jpg` + `nor.jpg` + `rough.jpg`）；
     - **3 时段真实 Poly Haven `.hdr` 环境全景**（`day_puresky.hdr` 对应 `kloofendal_38d_partly_cloudy_puresky` 1k、`dusk_puresky.hdr` 对应 `qwantani_dusk_1_puresky` 1k、`night_station.hdr` 对应 `dresden_station_night` 1k — 严格控制总压缩体积合理、全部实测存在且非空）；
   - **零程序噪点静默兜底硬校验器（`src/strict-asset-loader.ts`）**：
     - 导出强类型 manifest 与加载器契约：缺少任意一张真 PBR 或真 `.hdr`、或检测到非有效图像/HDR 头字节时，**立即抛出显式 `MissingRealWorldAssetError` 报错中断，严禁静默生成数学噪点或手写渐变球伪装通过**！
   - 同步补齐 Vitest 单元测试校验：所有 10 套 PBR（30 张真图）+ 3 张真 `.hdr` 全部真实存在于磁盘、通过 JPEG/PNG/`#?RADIANCE` 魔数头校验、SHA-256 与清单 100% 匹配，且 `strict-asset-loader` 在缺文件时必抛错。
3. **Workspace 接入与既有功能线零回归**：
   - 接入 `packages/city-3d-core` 与 `packages/world-3d-assets` 到根 `pnpm-workspace.yaml`（若未通配）与 `pnpm-lock.yaml`（严格不破坏任何既有 20 包依赖）；
   - **本单暂不动 `apps/web/**`、不动既有 `packages/rail-3d-*`**（留待 `V3-W2-S1` 垂直切片完成时一次性干净切换替换，保证全仓既有 1,605+ 单测与 `bundle.spec.ts` `< 200 KiB` 100% 保持绿灯！）。

### 严格隔离红线（与 `V3-W1-S4` Astra 建模零冲突）
- **严禁修改** `packages/rail-3d-assets/**`（`V3-W1-S4` 独占 `v3-fleet` / `v3-station`）、`apps/web/**`、`packages/rail-3d-core/**`、`packages/rail-3d-scene/**`、`E:\SENKIRO` 或 `integration-phase-3.5`；不合并、不推送。

---

## 2. `ownedPaths`（独占写区）

- `packages/city-3d-core/**`（新建）
- `packages/world-3d-assets/**`（新建）
- `pnpm-lock.yaml`（仅因新增上述两个 workspace 包 cleanly 重锁，不升级任何第三方依赖）
- `docs/dispatch/reports/p35-3dv3-foundation.md`（标准交接报告）

---

## 3. 原子里程碑（M1 / M2 / M3）

- **M1 · `@senkiro/city-3d-core`（日本 19 带双精度坐标 + `CityPackConfig` + `SENK3D v1` 瓦片二进制编解码 + 东京/大阪/札幌配置与全套单测）**：跑通 `city-3d-core` 单测后提交 M1。
- **M2 · `@senkiro/world-3d-assets`（真拍 Poly Haven CC0 10 套 PBR 30 张真图 + 3 张真 `.hdr` 真实落盘 + SHA-256 清单 + 零噪点硬校验器与单测）**：确认全部真实二进制贴图与 `.hdr` 头检验通过后提交 M2。
- **M3 · 全仓校验、构建与交接**：
  - 设置 `$env:TURBO_CACHE_DIR = 'E:\Workteree\SENKIRO\p35-3dv3-foundation\.turbo\p35-3dv3-foundation-cache'`；
  - 跑通 `pnpm install --frozen-lockfile --ignore-scripts`、`pnpm check`、`pnpm --filter @senkiro/city-3d-core test`、`pnpm --filter @senkiro/world-3d-assets test`、`pnpm build`；
  - 交付 `docs/dispatch/reports/p35-3dv3-foundation.md` 并回交 `READY_FOR_MERGE`。
