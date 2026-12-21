# Dispatch Report — P3.5-3D-V3-W1-S2 · 真光影与写实材质渲染引擎（p35-3dv3-renderer）

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35-3dv3-renderer`
- **Base Commit**: `b314c32346523016ef2d033a82277207f911db13`（`integration/phase-3.5-3d`）
- **Code Commits**:
  - M1 `13c3123a3e20f1ae90271a7eb7ba4e8e4159f37a` — 零兜底真 Poly Haven PBR `DataArrayTexture` + `built-surface` 写实着色器 + Ray-Boxed 室内视差/窗帘 Shader
  - M2 `8e3cef6bddd09f56223035c90317a6f4deb9d6d2` — 城市无关太阳星历 + 物理 Rayleigh/Mie 大气与 3 时段真 `.hdr` PMREM + 2048² 双层街灯图 + 6 方向 3D 体积 GI 探针与站台 `CubeCamera` 混合 + 32–56 步自适应 SSR + `N8AO / HDR Bloom / SMAA / 8-bit 抖动 / AgX / log2 非对称自动曝光 / 动态分辨率` 管线
- **Head Commit**: 本报告提交后的完整 `HEAD`（与回执一致）
- **Integration Target**: `integration/phase-3.5-3d`
- **Model Used**: `Gemini 4 Neon (High)`。每笔提交正文空一行后仅署唯一共同作者行 `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`，提交后均已通过 `git log -1 --format='%(trailers)'` 核对。

---

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- 根 `pnpm-lock.yaml` 零改动（本地经 `pnpm install --no-lockfile --prefer-offline --ignore-scripts --config.resolution-mode=lowest-direct` 链接工作区，仅复用锁文件既有依赖 `three@0.187.0`、`@types/three@0.187.0`、`postprocessing@^6.39.6`、`n8ao@^2.1.2`、`@types/node@^24.19.4`、`jpeg-js@0.4.4` 与工作区包 `@senkiro/city-3d-core`、`@senkiro/world-3d-assets`，零新增外部 npm 依赖，待主控合入时统一重锁）。
- `git diff --name-only b314c32346523016ef2d033a82277207f911db13...HEAD`（计 30 个文件，全部位于独占写区）：
  - `packages/world-3d-renderer/README.md`
  - `packages/world-3d-renderer/package.json`
  - `packages/world-3d-renderer/tsconfig.json`
  - `packages/world-3d-renderer/tsconfig.build.json`
  - `packages/world-3d-renderer/vitest.config.ts`
  - `packages/world-3d-renderer/src/index.ts`
  - `packages/world-3d-renderer/src/types.ts`
  - `packages/world-3d-renderer/src/gpu/index.ts`
  - `packages/world-3d-renderer/src/gpu/lifecycle.ts`
  - `packages/world-3d-renderer/src/materials/index.ts`
  - `packages/world-3d-renderer/src/materials/radiance-hdr-decoder.ts`
  - `packages/world-3d-renderer/src/materials/strict-pbr-library.ts`
  - `packages/world-3d-renderer/src/materials/built-surface-shader.ts`
  - `packages/world-3d-renderer/src/materials/city-building-material.ts`
  - `packages/world-3d-renderer/src/shaders/index.ts`
  - `packages/world-3d-renderer/src/shaders/interior-parallax.ts`
  - `packages/world-3d-renderer/src/shaders/glsl-validator.ts`
  - `packages/world-3d-renderer/src/lighting/index.ts`
  - `packages/world-3d-renderer/src/lighting/solar-ephemeris.ts`
  - `packages/world-3d-renderer/src/lighting/physical-atmosphere.ts`
  - `packages/world-3d-renderer/src/lighting/dual-height-lamplight.ts`
  - `packages/world-3d-renderer/src/lighting/volumetric-gi-probes.ts`
  - `packages/world-3d-renderer/src/postfx/index.ts`
  - `packages/world-3d-renderer/src/postfx/n8ao.d.ts`
  - `packages/world-3d-renderer/src/postfx/ssr-pass.ts`
  - `packages/world-3d-renderer/src/postfx/auto-exposure-and-scaler.ts`
  - `packages/world-3d-renderer/src/postfx/world-postfx-pipeline.ts`
  - `packages/world-3d-renderer/tests/m1-pbr-and-shaders.test.ts`
  - `packages/world-3d-renderer/tests/m2-lighting-gi-postfx.test.ts`
  - `docs/dispatch/reports/p35-3dv3-renderer.md`（本报告）
- 未改动 `packages/city-3d-core/**`、`packages/world-3d-assets/**`、`packages/rail-3d-*/**`、`apps/web/**`、根 `package.json`/`pnpm-lock.yaml`/`biome.json`/`turbo.json`/`tsconfig.base.json`；未触碰 `E:\SENKIRO` 或集成树；未合并、未推送。

---

## 2. Milestones Completed

- [x] **M1 · 零兜底真 PBR `DataArrayTexture` + `built-surface` 写实着色器 + Ray-Boxed 室内视差/窗帘 Shader**（`13c3123`）
  - **严格真拍资产加载（`src/materials/strict-pbr-library.ts`、`radiance-hdr-decoder.ts`）**：强制经 `@senkiro/world-3d-assets` 的 `openStrictAssetLibrary()` 校验并加载全部 10 套真拍 1024² PBR + 3 张真拍 `.hdr`（纯 JS Greg Ward 32-bit RLE Radiance RGBE 解码输出线性 `HalfFloatType` `EquirectangularReflectionMapping` 贴图）；缺任意贴图、HTML 404 回退页或 SHA-256 篡改立即抛出 `MissingRealWorldAssetError` 并回滚已分配 GPU 贴图至 `0`，绝无任何程序噪点或纯色回退路径。
  - **单 Draw Call 建筑材质与 `built-surface`（`src/materials/built-surface-shader.ts`、`city-building-material.ts`）**：6 套建筑 PBR 装入 `1024×1024×6` `DataArrayTexture`（albedo sRGB / normal OpenGL +Y / roughness linear），按 `SENK3D v1` `aFacade`（1–6）与 `aBldg`（经 `RGBA32F` 建筑元数据查找贴图）单 Draw Call 渲染整块 256 m 瓦片，严格执行 `albedo = buildingColorLinear * texLinear / 0.2158605` 直染；注入 12 cm 世界空间墙脚接触 AO、2.9 mm 屏幕空间微倒角法线扰动、克制风化脏渍与屋顶 GSI 航拍图集混合。地面 4 套（`asphalt_worn`、`pavers_tactile`、`gravel_ballast`、`metal_plate_brushed`）保留原色并如实透传清单语义，不从贴图伪造盲道凸点。
  - **Ray-Boxed 室内房间视差与窗帘（`src/shaders/interior-parallax.ts`）**：面向 `aFacade === 7` 玻璃幕墙与高层立面窗格实现切线空间 Ray-Box 虚拟房间交会，按 `aBldg`/楼层/开间哈希随机房间纵深（2.2–5.8 m）、百叶窗/窗帘遮挡率（0–0.85）、2700K/4200K/6500K 色温与按太阳高度角渐次亮灯（底层商铺与高层办公区差异化），消除整齐贴纸格假感。
- [x] **M2 · 物理大气 + 3 时段真 `.hdr` PMREM + 双层 2048² 街灯图 + 6 方向 3D 体积 GI + 站台 `CubeCamera` 混合 + SSR / N8AO / SMAA / 非对称曝光后处理管线**（`8e3cef6`）
  - **城市无关太阳星历与物理大气（`src/lighting/solar-ephemeris.ts`、`physical-atmosphere.ts`）**：基于任意 `CityPackConfig.originLonLat` + 24h 本地时间精确计算太阳高度角、方位角与场景单位向量（`+X` 东、`+Y` 上、`-Z` 北，与 `enuToSceneXYZ` 一致），零东京经纬度硬编码；零外部依赖 GPU 物理 Rayleigh + Mie + Ozone 散射天空穹顶、太阳盘与物理空中透视雾，与 3 张真拍 `.hdr`（`day_puresky` / `dusk_puresky` / `night_station`）PMREM 连续归一混权。
  - **2048² 双层高度编码街灯图（`src/lighting/dual-height-lamplight.ts`）**：WebGL2 2 层 `DataArrayTexture`（Layer 0 地面层 / Layer 1 高架层，高档 2048²）按层分通道编码 RGB 照度与 A 通道高度并施加独立垂直衰减掩码，高架与地面完全隔离零串光。
  - **6 方向 3D 体积 GI 探针与站台 `CubeCamera → PMREM`（`src/lighting/volumetric-gi-probes.ts`）**：直接消费 `SENK3D v1` `gi-probes.bin`，上传为 6 张 `RGBA16F` `HalfFloatType` `Data3DTexture`（`.rgb` 辐照度、`.a` 探针有效位防埋入漏黑），按 ENU 轴与平方球谐/Valve Ambient Cube 基底三线性采样；配套 `StationReflectionProbeRig` 管理站台实时 `CubeCamera → PMREM` 捕获与平滑空间混权。
  - **SSR 与完整后处理管线（`src/postfx/ssr-pass.ts`、`auto-exposure-and-scaler.ts`、`world-postfx-pipeline.ts`）**：自适应 32–56 步（`high: 56` / `default: 40` / `compat: 32`）+ 二分细化屏幕空间反射，平滑回退真 `.hdr` PMREM 环境反射；基于 `postprocessing@^6.39.6` + `n8ao@^2.1.2` 串联 `N8AOPostPass` + `ScreenSpaceReflectionPass` + 选择性 HDR `Bloom`（硬下限 `> 1.05`）+ `AgX` 色调映射 + `SMAA` + 8-bit 三角分布抖动消色带（`DitheringEffect`）；集成 log2 非对称人眼自动曝光（暗→亮 `0.365 s`、亮→暗 `0.76 s`）与 60fps 目标动态分辨率缩放器，全部资源纳入 `GpuResourceRegistry` 并通过 10× 连续装卸归零实测。
- [x] **M3 · 全仓校验、构建与交接**（本报告提交）

---

## 3. Verification Results (Real Runs Only)

统一设置 `$env:TURBO_CACHE_DIR = 'E:\Workteree\SENKIRO\p35-3dv3-renderer\.turbo\p35-3dv3-renderer-cache'`。全部 4 条门禁命令均在 M2 代码 HEAD `8e3cef6bddd09f56223035c90317a6f4deb9d6d2` 上实跑通过：

| 命令 | 退出码 | 摘要 |
|---|---|---|
| `pnpm check` | `0` | Biome 检查 `1032` 个文件 0 错误 0 警告；`turbo run typecheck` `23/23` 包全部通过（0 cached，35.396 s） |
| `pnpm --filter @senkiro/world-3d-renderer test` | `0` | `2` 个测试文件，`17/17` 用例通过（37.99 s）：覆盖真拍 10 套 PBR + 3 张 `.hdr` 落盘解码与 `0.2158605` 实测、缺图/HTML 伪装/篡改哈希必抛 `MissingRealWorldAssetError` + 显存回滚、GLSL ES 3.00 语法校验、源码城市无关与零兜底静态扫描、东京/大阪/札幌多城太阳轨迹差异、2048² 双层街灯零串光、6 方向 `gi-probes.bin` 编解码与 ENU 采样、0.365 s / 0.76 s 非对称自动曝光、动态分辨率与 10× 连续装卸归零 |
| `pnpm --filter @senkiro/world-3d-renderer build` | `0` | `tsc -p tsconfig.build.json`（`types: []`，纯浏览器/WebGL2 无 Node 依赖）通过 |
| `pnpm build` | `0` | `turbo run build` `23/23` 包全部通过（0 cached，34.502 s）；`@senkiro/web` 生产构建通过（`index` `190.00 kB gzip < 200 KiB`） |

- Unrun checks (if any): 未在全仓运行无关包单测（派单要求命令已 100% 实跑通过；因未修改其他包及根锁文件，W2 总装合入后由主控统一重锁并执行全仓回归与 Chrome DevTools 硬件加速实机审片）。

---

## 4. Contract Requests (if any)

- 契约包与根依赖：**无**（全部复用锁文件既有依赖，无新增 npm 包）。
- **主控合入提醒**：本工作树遵守四线并行锁文件红线，未修改根 `pnpm-lock.yaml`；四线汇合至 `integration/phase-3.5-3d` 后请主控执行 `pnpm install --lockfile-only` 统一把 `@senkiro/world-3d-renderer` 写入锁文件（可同时消除 Turbo 关于新包尚未入锁的 `Unable to calculate transitive closures` 提示）。
- **下游 W2-S1 总装对接提示**：
  - `loadRealWorldPbrLibrary({ read, registry })` 浏览器端直接传入 `@senkiro/world-3d-assets` 的 `createFetchAssetReader(baseUrl)` 即可默认使用 `createImageBitmap` + `OffscreenCanvas` 解码全部 30 张真拍 JPEG 与 3 张 `.hdr`；
  - `WorldPostFxPipeline` 支持传入 `fallbackEnvTexture: atmosphereRig.getEnvironmentTexture(result.activePrimaryHdri)` 为 SSR 未命中射线提供真拍 `.hdr` PMREM 平滑回退；
  - 建筑物几何请提供 `SENK3D v1` 的 `aFacade`（Float/Uint8）、`aBldg`（Float/Uint32）、米制 `uv` 及由 `buildBuildingMetadataTexture(tile.buildings.records, registry)` 生成的建筑基色与 `groundTpM` 纹理，即可单 Draw Call 渲染整瓦片建筑。

---

## 5. Open-Source & Honesty Self-Check

- [x] 未提交任何 API key、token、`.env` 或 `data/raw/` 文件
- [x] 100% 城市无关：`src/**` 经自动化静态扫描测试，零东京/大阪/札幌城市名、站名或经纬度硬编码
- [x] 零程序噪点/纯色假兜底：所有真拍 PBR 与 `.hdr` 强制经 `openStrictAssetLibrary()` 校验，缺失或损坏必抛 `MissingRealWorldAssetError`
- [x] 如实遵循 W0 资产清单语义（`pavers_tactile` 为联锁人行道砖、`metal_plate_brushed` 为花纹钢板），未从贴图伪造盲道凸点
- [x] 零新增外部 npm 依赖，未修改根 `pnpm-lock.yaml`

---

## 6. Resume Instructions

不适用（`READY_FOR_MERGE`）。
