# 派单书 · P3.5-3D-V3-W1-S2（真光影与写实材质渲染引擎）

- **单号**：`P3.5-3D-V3-W1-S2`（SENKIRO 3D V3 · Wave 1 四线满编并行之 ②，与 `W1-S1 / W1-S3 / W1-S4 R1` **100% 写区互斥并行**）
- **所属波次**：`P3.5-R3 · V3-W1`
- **指定执行模型**：**Gemini 4 Neon (High)**
- **署名行（唯一允许，正文后空一行）**：
  `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`
- **Base Branch**：`integration/phase-3.5-3d`（已合入 `V3-W0` `@senkiro/city-3d-core` + `@senkiro/world-3d-assets`）
- **Target Branch / Worktree**：`feat/p35-3dv3-renderer` · `E:\Workteree\SENKIRO\p35-3dv3-renderer`
- **交接报告**：`docs/dispatch/reports/p35-3dv3-renderer.md`

---

## 1. 目标与核心交付（新建 `packages/world-3d-renderer/`，包名 `@senkiro/world-3d-renderer`）

彻底根除 V1/V2“塑料灰模 + 死板光照 + 程序噪点兜底”的假感，融合 `jeantimex/tokyo`、`norio/tokyo-platform` 与 `tokyo-subway-sim-13r` 四大核心真实渲染技术，交付 **100% 城市无关** 的 WebGL2 物理真实渲染引擎（全部复用锁文件既有 `three@0.187.0`、`postprocessing@^6.39.6`、`n8ao@^2.1.2`、`@senkiro/city-3d-core`、`@senkiro/world-3d-assets`，**零新增外部 npm 依赖**）：

1. **真实 Poly Haven PBR `DataArrayTexture` 与 `built-surface` 写实建筑/地面着色器（`src/materials/**`）**：
   - 强制通过 `@senkiro/world-3d-assets` `openStrictAssetLibrary()` 加载落盘的 **10 套真实 1024² PBR（6 建筑墙面/屋顶 + 4 地面/铁道）** 与 **3 时段真实 `.hdr`**；缺失任意一张真图立即硬报错（`MissingRealWorldAssetError`），**严禁写任何数学噪点或纯色回退分支**！
   - **严格消费 W0 亮度归一化公式**：6 套建筑墙面/屋顶漫反射为中性灰细节图，着色器必须按 `albedo = buildingColorLinear * texLinear / 0.2158605` 直染（绝不二次错乘或发暗发灰！）；注意 `pavers_tactile` 实为真实联锁人行道砖、`metal_plate_brushed` 实为真实花纹钢板，严禁从贴图伪造盲道凸点（盲道由真几何承载）；
   - **6 建筑 PBR 装入 `DataArrayTexture`（albedo / normal / roughness）**，按 `SENK3D v1` `aFacade`（1–6）与 `aBldg` 单 Draw Call 着色全瓦片建筑，并叠加 **屋顶 GSI 航拍图集混合**；
   - **`built-surface` 细节增强（对标 `tokyo-subway-sim-13r` / `norio/tokyo-platform`）**：为建筑墙脚/站台边缘/立柱底部注入 **12 cm 世界空间墙脚接触 AO + 2.9 mm 微倒角法线扰动 + 克制风化脏渍（patina）**，消灭塑料锐利直边。
2. **Ray-Boxed 室内房间视差与窗帘 + 玻璃/水面 SSR 反射（`src/shaders/interior-parallax.ts` & `src/postfx/ssr-pass.ts`）**：
   - 对 `aFacade === 7`（玻璃幕墙）与建筑高层立面窗格，实现 **GPU Ray-Boxed 室内房间纵深视差着色器**（按 `aBldg` 哈希随机房间深度、百叶窗/窗帘遮挡率、色温 2700K/4200K/6500K、日落后渐次亮灯与楼层/办公区差异，拒绝整齐假贴纸格！）；
   - 实现 **屏幕空间反射 SSR（`ScreenSpaceReflectionPass`）**：基于法线/粗糙度/玻璃与水面标记通道，进行 32–56 步光线步进（按兼容/默认/高档自适应步数）并平滑回退到真实 `.hdr` PMREM 环境反射，使玻璃幕墙、站台潮湿地砖与城市水面真实映出天光与周边建筑！
3. **物理大气天光、连续 24h 日照、双层街灯照地图与 6 方向 3D 体积 GI 探针（`src/lighting/**`）**：
   - **真实物理大气散射天空 + 空中透视雾（`physical-atmosphere.ts`）**：零外依赖 GPU 物理 Rayleigh + Mie 散射天空穹顶 + 太阳盘 + 随距离与太阳高度角联动的物理空中透视（Aerial Perspective），与 3 时段真拍 Poly Haven `.hdr`（`day_puresky` / `dusk_puresky` / `night_station`）PMREM 平滑混权（太阳高度角由任意 `CityPackConfig.originLonLat` + 24h 本地时间精确计算，**零硬编码东京经纬度**！）；
   - **2048² 双层高度编码街灯照地图（`dual-height-lamplight.ts`）**：高架层与地面层分通道编码，彻底根绝高架路灯穿透桥面照亮桥底或反之；
   - **6 方向 3D 体积 GI 探针采样器（`volumetric-gi-probes.ts`）**：直接消费 `SENK3D v1` `gi-probes.bin` 的 6 方向 `HalfFloatType` `Data3DTexture`，按表面法线正负六向三线性插值读取环境间接光与棚下/桥下遮蔽（对标 `norio/tokyo-platform`），并叠加 **站台实时 `CubeCamera → PMREM` 反射探针平滑混合**（列车进出站台雨棚时车体不锈钢与玻璃自然过渡反射站台顶灯与天光！）。
4. **后处理管线、非对称人眼自动曝光与自适应分辨率（`src/postfx/world-postfx-pipeline.ts`）**：
   - 基于既有 `postprocessing@^6.39.6` + `n8ao@^2.1.2` 组装：`N8AO`（高/中档开启，兼容档降采样）+ `SSR` + 克制 `HDR Bloom`（阈值 `> 1.05`，仅车灯/ATOS/夜景高亮窗晕染）+ `SMAA` + 8-bit 抖动消色带（Dithering）+ `AgX` 色调映射；
   - **log2 非对称人眼自动曝光**（亮→暗缓慢适应 `~0.76 s`、暗→亮较快适应 `~0.365 s`，钳位合理防过曝死黑）+ **动态分辨率缩放器**（维持 60fps 顺滑体验）+ 完整 `GpuResourceRegistry` 10× 装卸归零回收！

### 严格隔离与锁文件红线（与 `W1-S1 / W1-S3 / W1-S4 R1` 零冲突）
- **严禁修改**根 `pnpm-lock.yaml`（本地执行 `pnpm install --no-lockfile --prefer-offline --ignore-scripts` 链接工作区，仅复用既有锁文件依赖，不新增外部 npm 包；合入时由主控统一重锁）；
- **严禁修改** `packages/city-3d-core/**`、`packages/world-3d-assets/**`、`packages/city-3d-compiler/**`、`packages/world-3d-motion/**`、`packages/rail-3d-*/**`、`apps/web/**`、`E:\SENKIRO` 或 `integration-phase-3.5-3d`；不合并、不推送。

---

## 2. `ownedPaths`（独占写区）

- `packages/world-3d-renderer/**`（新建）
- `docs/dispatch/reports/p35-3dv3-renderer.md`（标准交接报告）

---

## 3. 原子里程碑（M1 / M2 / M3）

- **M1 · 零兜底真 PBR `DataArrayTexture` 加载器（含 `0.2158605` 直染与 `built-surface` 微倒角/墙脚 AO）+ Ray-Boxed 室内视差/窗帘 Shader**：含 GLSL 编译/语法与缺图必抛错单测后提交 M1。
- **M2 · 物理大气 + 3 时段真 `.hdr` PMREM + 双层 2048² 街灯图 + 6 方向 3D 体积 GI 探针 + 站台 `CubeCamera` 反射混合 + `SSR / N8AO / SMAA / 非对称曝光` 后处理管线**：含 10× 显存回收与多城市经纬度日轨单测后提交 M2。
- **M3 · 全仓校验、构建与交接**：
  - 设置 `$env:TURBO_CACHE_DIR = 'E:\Workteree\SENKIRO\p35-3dv3-renderer\.turbo\p35-3dv3-renderer-cache'`；
  - 跑通 `pnpm check`、`pnpm --filter @senkiro/world-3d-renderer test`、`pnpm --filter @senkiro/world-3d-renderer build`、`pnpm build`；
  - 交付 `docs/dispatch/reports/p35-3dv3-renderer.md` 并回交 `READY_FOR_MERGE`。
