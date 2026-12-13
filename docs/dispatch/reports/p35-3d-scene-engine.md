# Dispatch Report — P3.5-3D-W2-S3

- **Status**: `READY_FOR_MERGE`（第一段检查点完成：M1/M2/M3 核心引擎已落地并消费真实 `@senkiro/rail-3d-core` 与 E235 R1 清单，预留可插拔 `W2-S1` / `W2-S2` 适配器与灰模占位夹具；待 `W2-S1`/`W2-S2` 合入后可直接注入实景适配器完成终装）
- **Branch**: `feat/p35-3d-scene-engine`
- **Base Commit**: `a445b72511a1dbaaeec1f38354e28e4265fe6a42`
- **Code Head Commit**: `6f9109aecbdcc42c60e2a3e843975bb64eec33b8`（本报告提交后为分支最新 HEAD）
- **Integration Target**: `integration/phase-3.5-3d`
- **Model Used**: `Gemini 4 Neon`

## 1. Owned Paths Check
- Modified/created files stay strictly inside `ownedPaths` (`packages/rail-3d-scene/**`、`docs/dispatch/reports/p35-3d-scene-engine.md`): `YES`
- 根 `pnpm-lock.yaml`、`apps/web/src/workers/route.worker.ts`、`packages/station-3d/**` 均零修改：`YES`
- Output of `git diff --name-only a445b72511a1dbaaeec1f38354e28e4265fe6a42...HEAD`（含本报告）:
  - `docs/dispatch/reports/p35-3d-scene-engine.md`
  - `packages/rail-3d-scene/package.json`
  - `packages/rail-3d-scene/src/adapters/world-adapters.ts`
  - `packages/rail-3d-scene/src/camera/camera-rig.ts`
  - `packages/rail-3d-scene/src/engine.ts`
  - `packages/rail-3d-scene/src/gpu/capabilities.ts`
  - `packages/rail-3d-scene/src/gpu/lifecycle.ts`
  - `packages/rail-3d-scene/src/index.ts`
  - `packages/rail-3d-scene/src/lighting/lamplight-map.ts`
  - `packages/rail-3d-scene/src/lighting/presets-and-exposure.ts`
  - `packages/rail-3d-scene/src/lighting/sky-ibl-shadow.ts`
  - `packages/rail-3d-scene/src/lighting/solar-ephemeris.ts`
  - `packages/rail-3d-scene/src/streaming/scheduler.ts`
  - `packages/rail-3d-scene/src/testing/regression-hook.ts`
  - `packages/rail-3d-scene/src/train/cabin-bay-controller.ts`
  - `packages/rail-3d-scene/src/train/e235-assembler.ts`
  - `packages/rail-3d-scene/src/types.ts`
  - `packages/rail-3d-scene/src/worker/decode-client.ts`
  - `packages/rail-3d-scene/src/worker/decode.worker.ts`
  - `packages/rail-3d-scene/src/worker/protocol.ts`
  - `packages/rail-3d-scene/tests/m1-streaming-gpu.test.ts`
  - `packages/rail-3d-scene/tests/m2-lighting-solar.test.ts`
  - `packages/rail-3d-scene/tests/m3-consist-camera-engine.test.ts`
  - `packages/rail-3d-scene/tsconfig.build.json`
  - `packages/rail-3d-scene/tsconfig.json`
  - `packages/rail-3d-scene/vitest.config.ts`

## 2. Milestones Completed
- [x] **M1 (`4697cb2b67eddf68fd312669827747a358d11b2c`) · 独立流式调度器、解码 Worker 与 GPU 生命周期管理**：
  - 新建 `@senkiro/rail-3d-scene`（仅复用锁文件既有依赖 `three@0.187.0`、`@types/three@0.187.0`、`@senkiro/contracts`、`@senkiro/rail-3d-core`、`@senkiro/rail-3d-assets`，未改动根 `pnpm-lock.yaml`）。
  - 实现 `CorridorStreamScheduler` 与 `TileLruCache`：支持前向视锥 + `speed × prefetchSeconds` + 制动区预取优先队列、后方滞回保留与卸载、内容哈希核对、显存预算阶梯降级以及请求世代号（`generation`）过期丢弃。
  - 实现彻底独立于 Route Worker 的 `decode.worker.ts` 与 `DedicatedDecodeClient` / `FrameUploadQueue`：支持 `tile_chunk` 与 Draco `e235_glb` 解码校验并通过 Transferable `ArrayBuffer` 零拷贝回传主线程分帧上传；404/坏数据触发 `asset_load_degraded` 优雅降级。
  - 实现 `detectWebGL2Capabilities`（缺 BPTC/RGTC 自动退 `fallback_rgba8_512` `≤ 512²`、无 WebGL2 优雅退回）、`attachContextLossHandlers`（`webglcontextlost`/`webglcontextrestored`）与 `GpuResourceRegistry`（支持 10 次连续 `mount()` / `dispose()` 全量资源计数精确归零，并按唯一 `ArrayBuffer` 统计 CPU backing bytes）。
- [x] **M2 (`44917bdd1d535bab7accb5ff25f87ab4f38faa6e`) · 四时段线性光照、天空/IBL、阴影、街灯照地与入棚曝光过渡**：
  - 实现 NOAA/Meeus 真实天文日轨 `computeSolarEphemeris`，内置 `2026-10-15` 新宿（`35.6909°N, 139.7003°E`, `Asia/Tokyo`）四时段验证点：`noon`（`+45.15°` / `191.59°`）、`sunset`（`+2.00°` / `257.97°`）、`blue_hour`（`-5.00°` / `263.03°`）、`night`（`-29.86° ≤ -15°` / `281.54°`），全链路严禁固定钟点因子。
  - 实现 `SceneLightingRig`：线性 PBR 工作流（`SRGBColorSpace` / `AgXToneMapping`、`enforceLinearPbrMaterial` 分离颜色与数据贴图）、天空 `uSunDir` / 主光 `sunLight` / PMREM 共用同一 `sunDirection`（杜绝太阳与影子反向）、太阳落入地平线以下平滑关停直射阴影并切换仰角 `≥ 35°` 极微弱天顶冷补光、按 `|Δalt| ≥ 2°` 分档更新 PMREM 与静态阴影、三档画质（`compat` / `default` / `high`）即时切换。
  - 实现 `HeightEncodedLamplightMap` 与 `LAMPLIGHT_GLSL_CHUNK`：俯视高度编码（RGB 辐照度 + A 归一化高度）并按 `1 - smoothstep(1.5, 3.5, |y_frag - y_lamp|)` 压制大ガード上下层串光，列车位移 `≥ 8 m` 增量更新。
  - 实现纯确定性空间探针 `ExposureController`（`τ = 0.65 s` 平滑，回归态取稳态），最终曝光硬钳位 `[0.88, 1.38]` 并联动客舱灯带与内玻璃反射（`envMapIntensity ≤ 0.25`，入棚/夜间降至 `0.12`）。
- [x] **M3 (`6f9109aecbdcc42c60e2a3e843975bb64eec33b8`) · E235 编组渲染、按需客舱、三机位状态机、W2-S1/S2 适配器与确定性回归注入接口**：
  - 严守 E235 R1 资产契约（`packages/rail-3d-assets/src/manifests/e235.ts`）：内环 `11 → 1` 编组、`solveE235Pose` 真实双精度位姿、1 号车绕 Y 轴旋 `π` 且开门侧自动随动换向、10 号车消费 `scenes[1]` `side_car10` 替换 `side_standard` 并将 LOD0 D1 四扇门闭合位各减 `0.69 m`、3/6/9 号车 `pantograph_main` 与 6 号车 `pantograph_reserve`、首尾头尾灯独立控制、车门严守 `baseClosedX + extras.slideX * openRatio` 且受 `doorSyncAllowed`（`D3D-1` 默认 `false`）强闸控。
  - 实现 `CabinBayController`：车外机位绝不加载客舱；仅切入 `side_window` 时在标准中间车（默认 7 号车）挂载单份 `e235-cabin-bay`，隐藏宿主 `mat_e235_glass_ext`，对 `cabin_glass_inner_L/R` 设置 `transparent: true`、`opacity: 0.14`、`depthWrite: false`、`depthTest: true`、`renderOrder: 10`，提供左右窗单键切换（默认左窗/新宿 14 番线侧）。
  - 实现 `RailCameraRig`（`forward` / `side_window` / `platform_side` / `k0_overview`），无自由飞行与驾驶操作，切换机位不重置运行钟、弧长 `s`、太阳时刻或街区种子。
  - 为尚未合入的 `W2-S1`（`ProceduralRailAdapter`）与 `W2-S2`（`ProceduralCityAdapter`）预留清晰可插拔接口，并内置低饱和非白地表的诚实灰模占位夹具（`sourceKind: 'greybox_placeholder'`）。
  - 暴露只读/测试专用 `RailSceneRegressionHook`（锁定 `scriptTimeMs`/检查点、四时段太阳、随机种子、机位与 `1920×1080 DPR 1`，统计 draw calls / triangles / CPU backing bytes / GPU 估算显存及实测分位，GPU timer query 不可用或 disjoint 时显式返回 `null`）。

## 3. Verification Results (Real Runs Only)
- 开工基线核对（`E:\Workteree\SENKIRO\p35-3d-scene-engine` / `feat/p35-3d-scene-engine` / `a445b72511a1dbaaeec1f38354e28e4265fe6a42` 干净状态）→ Exit `0`
- Command: `pnpm install --frozen-lockfile` → Exit `0`（17 workspace projects, 10.9s，锁文件基线完好）
- Command: `pnpm install --no-lockfile --prefer-offline`（新增包后本地链接依赖而不改动根 `pnpm-lock.yaml`）→ Exit `0`（18 workspace projects, 4.3s，`git status` 确认 `pnpm-lock.yaml` 未修改）
- Command: `pnpm check` → Exit `0`（Biome checked 714 files 无告警；Turbo `typecheck` 17/17 packages 全绿，36.1s）
- Command: `pnpm --filter @senkiro/rail-3d-scene test` → Exit `0`（3 test files / 14 tests 全部通过，覆盖请求世代丢弃、10 次 mount/dispose 资源清零、四时段太阳高度/方位数值核对、切机位时钟/种子连续性、E235 R1 契约与 `doorSyncAllowed` 闸控、缺失 WebGL2 与 404 降级回退）
- Command: `pnpm build` → Exit `0`（Turbo `build` 17/17 packages 全绿，含 `@senkiro/rail-3d-scene` 与 `@senkiro/web`，38.6s）
- Unrun checks: 无（`W3-S2` 浏览器端 K0–K5 Playwright 实拍与硬件 GPU 帧时回归留待 `W2-S1`/`W2-S2` 汇合后的下游单执行）。

## 4. Contract Requests (if any)
- None。
- **集成合入提示（供主控 `P3.5-3D-Coord`）**：本单严格遵守「不改动根 `pnpm-lock.yaml`」的并行规约（Turbo 运行时仅打印预期告警 `Workspace 'packages/rail-3d-scene' not found in lockfile` 且全部退出 0）；请主控在合入 `integration/phase-3.5-3d` 时统一执行 `pnpm install --lockfile-only` 刷新锁文件并复跑 `pnpm install --frozen-lockfile`。

## 5. Open-Source & Honesty Self-Check
- [x] No API keys, tokens, `.env` or `data/raw/` committed
- [x] No fabricated station/fare/schedule facts; unknowns use `null`（GPU timer query 不可用/disjoint 时显式返 `null`；灰模适配器显式标注 `greybox_placeholder`）
- [x] Synthetic data / non-valid tickets explicitly guarded（默认严格受 `doorSyncAllowed === false` 闸控，绝不无依据同步开门；不触碰关西 Route Worker 或票价引擎）

## 6. Resume Instructions (Stage 2 Handoff Note)
- 当 `W2-S1`（程序化铁路/站场）与 `W2-S2`（程序化街区/着色器）合入 `integration/phase-3.5-3d` 后，仅需将其实景构造器实现为 `ProceduralRailAdapter` / `ProceduralCityAdapter` 并传入 `createRailSceneEngine({ railAdapter, cityAdapter, e235Templates })`，即可无缝替换默认灰模占位夹具完成终装。
