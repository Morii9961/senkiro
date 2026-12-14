# Dispatch Report — P3.5-3D-W2-S3（终版 · 第一段 + 第二段实景总装闭环）

- **Status**: `READY_FOR_MERGE`（第二段实景总装已完成闭环：`W2-S1` 程序化铁路/站场 + `W2-S2` 28 块程序化东京街区与着色器 + `W1-S3`/`W1-S4` 动态清单 GLB 懒加载已全部接入默认实景通道 `sourceKind: 'procedural_real'`，保留灰模作为显式回退/测试夹具）
- **Branch**: `feat/p35-3d-scene-engine`
- **Stage 1 Base Commit**: `a445b72511a1dbaaeec1f38354e28e4265fe6a42`（第一段合入提交：`8a167efcf773efdfd832d58727f6386a2f161c6d`）
- **Stage 2 Merge Base Commit**: `ae537e7dabd67cf8c8015fe5f6f730e0a4342b6b`（`git merge integration/phase-3.5-3d` 快进同步 `W2-S1` `68a2d27` 与 `W2-S2` `76ec67e`）
- **Stage 2 Code Head Commit**: `7eb95970bb5abf48bc48e47cf847e1cdae247570`（本报告提交后为分支最新 HEAD）
- **Integration Target**: `integration/phase-3.5-3d`
- **Model Used**: `Gemini 4 Neon`

---

## 1. Owned Paths Check
- Modified/created files stay strictly inside `ownedPaths` (`packages/rail-3d-scene/**`、`docs/dispatch/reports/p35-3d-scene-engine.md`): `YES`
- 严禁触碰路径核验：`packages/rail-3d-assets/**`、根 `pnpm-lock.yaml`、`apps/web/src/workers/route.worker.ts`、`packages/station-3d/**`、`E:\SENKIRO`、`E:\SENKIRO\worktrees\integration-phase-3.5` 均 **0 改动**：`YES`
- Stage 2 `git diff --name-only ae537e7dabd67cf8c8015fe5f6f730e0a4342b6b...HEAD`（含本报告与超时加固）：
  - `docs/dispatch/reports/p35-3d-scene-engine.md`
  - `packages/rail-3d-scene/package.json`（仅补充工作区依赖 `"@senkiro/data-tokyo-3d": "workspace:*"`，零外部 npm 下载，未改动根 `pnpm-lock.yaml`）
  - `packages/rail-3d-scene/src/adapters/corridor-hero-loader.ts`
  - `packages/rail-3d-scene/src/adapters/world-adapters.ts`
  - `packages/rail-3d-scene/src/engine.ts`
  - `packages/rail-3d-scene/src/index.ts`
  - `packages/rail-3d-scene/src/testing/regression-hook.ts`
  - `packages/rail-3d-scene/src/train/e235-assembler.ts`
  - `packages/rail-3d-scene/tests/m3-consist-camera-engine.test.ts`（为 10× 实景循环压测显式设 `20_000 ms` 超时，保留全部 10 次循环与断言）
  - `packages/rail-3d-scene/tests/stage2-real-assembly.test.ts`（同上，显式设 `20_000 ms` 超时）
  - `packages/rail-3d-scene/vitest.config.ts`（显式设置 `testTimeout: 20_000` 防止高并发负载下触发 5000 ms 默认超时悬崖）

---

## 2. Milestones Completed

### 第一段（已合入 `8a167ef`）
- [x] **M1 (`4697cb2b67eddf68fd312669827747a358d11b2c`) · 独立流式调度器、解码 Worker 与 GPU 生命周期管理**：前向视锥 + 速度×预取 + 制动区流送调度、后方滞回卸载、请求世代号丢弃、彻底独立于 Route Worker 的 `decode.worker.ts` + Transferable `ArrayBuffer` 分帧上传、WebGL2 能力检测（缺 BPTC/RGTC 退 `fallback_rgba8_512`、无 WebGL2 退回）、`webglcontextlost`/`webglcontextrestored` 与 `GpuResourceRegistry`。
- [x] **M2 (`44917bdd1d535bab7accb5ff25f87ab4f38faa6e`) · 四时段线性光照、天空/IBL、阴影、街灯照地与入棚曝光过渡**：`2026-10-15` 新宿 NOAA/Meeus 天文日轨（正午 `+45.15°` / 落日 `+2.00°` / 蓝调 `-5.00°` / 夜景 `-29.86°`）、AgX 线性 PBR、天空/主光/PMREM 共用同一 `sunDirection`、`|Δalt| ≥ 2°` 分档 PMREM 与近区阴影、高度编码街灯照地防高架串光、入棚曝光硬钳位 `[0.88, 1.38]` 与三档画质切换。
- [x] **M3 核心 (`6f9109aecbdcc42c60e2a3e843975bb64eec33b8`) · E235 编组、按需单窗客舱、三机位+K0 与确定性回归注入接口**：E235 R1 11→1 编组、1 号车旋 `π` 换向、10 号车 `side_car10` + D1 `-0.69 m` 偏移、`doorSyncAllowed` 强闸控、切入 `side_window` 隐藏宿主 `mat_e235_glass_ext` 并设内玻璃 `depthWrite: false / renderOrder: 10 / opacity: 0.14`、三机位+`K0` 时钟/种子连续性与 `RailSceneRegressionHook`。

### 第二段实景总装（本轮闭环 `7eb95970bb5abf48bc48e47cf847e1cdae247570`）
- [x] **实景世界适配器默认总装（`sourceKind: 'procedural_real'`）**：
  - 接入 `W2-S1` `createProceduralRailWorldAdapter()`（封装为 `createProceduralRailCorridorAdapter()`），自动适配北延缓冲轨迹与基线轨迹，完整纳入 `GpuResourceRegistry` 追踪（含去色调映射动态站牌贴图）并导出全部 `140` 处 `corridorHeroAssets` 刚体放置矩阵。
  - 实现基于 `W2-S2` `buildCorridorCityWorkingSet` / `SharedCityMaterialLibrary` + `@senkiro/data-tokyo-3d` `SHIN_OKUBO_SHINJUKU_CORRIDOR_PACK`（全部 **28 块** 256 m 走廊分块）的 `createProceduralCityWorldAdapter()`，作为 `createRailSceneEngine` 默认街区通道（通过 `worldMode: 'greybox_placeholder'` 保留灰模作回退/测试夹具）。
  - 升级 `E235ConsistRenderer.applyPose()` 为**逐车距离 LOD**（严格遵循 `e235Assets.*.lodDistancesM`：`0–20 m` LOD0、`20–100 m` LOD1、`> 100 m` 整列 LOD2，`side_window` 宿主 7 号车强制保持 LOD0），确保全走廊实景总装在全部机位下稳控在 `≤ 400` Draw Calls。
- [x] **W2-S1 + W2-S2 双源灯斑合流与四时段 Uniform 实时同步**：
  - 将 `W2-S1` 导出的 **20 个** 站台雨棚/桥下道路光源与 `W2-S2` 导出的 **121 个** `StreetLampLightRecord`（保留地面正高 `groundElevationM`）合流为 **141 个** 高度编码灯斑光源输入 `HeightEncodedLamplightMap`。
  - 每帧把 `SceneLightingRig` 实时算出的四时段太阳高度角 `sunAltitudeDeg`、太阳方向、天穹/地平色、`uWindowEmissive`、`uLampGroundGain`、画质档位与活体 `HeightEncodedLamplightMap` 纹理及高度范围双向同步至 `W2-S2` `SharedCityMaterialLibrary`；在 `compat` 档自动关闭灯斑 RT 与增益；实测大ガード青梅街道（`31.5 m TP`）照亮路面而上方山手线道床（`37.7 m TP`）串光严格归 `0.0`。
- [x] **动态清单 GLB 懒加载与 W1-S4 R1 兼容**：
  - 新增 `src/adapters/corridor-hero-loader.ts`（`resolveDynamicAssetCatalog` / `loadCorridorHeroTemplates` / `mountCorridorHeroInstances`）并在引擎暴露 `loadGlbAssetsAsync()`：运行时动态遍历 `e235Assets`（6 件）与 `corridorHeroAssets`（14 件）清单，零硬编码路径/面数/体积，自动兼容后续 `W1-S4 R1` 升级的高精 GLB；单件 404/解码失败触发 `asset_load_degraded` 并优雅回退程序代理/参数车体。
- [x] **第二段实景联调单测闭环**：新增 `tests/stage2-real-assembly.test.ts`（4 项综合集成测试），覆盖默认实景总装全机位 Draw Call/三角形/曝光门控、141 源灯斑合流与四时段/防串光联动、动态清单与 404 降级、10× 实景 `mount()`/`dispose()` 资源全归零与无 WebGL2 降级。

---

## 3. 实景总装实测统计表（Draw Calls / 三角形 / 光源 / 资源回收）

测试场景：新大久保 `JY16`（含 `CP-02` 北延 `240 m` 缓冲）→ 新宿 `JY17` 14 番线，`default` 默认档，蓝调（`2026-10-15 17:27:03 JST`, `-5.00°`），`1920×1080 DPR 1`。

### 3.1 子系统构成（`sourceKind: 'procedural_real'`）

| 子系统 | 来源 | Draw Calls | 三角形数 | 导出光源数 | 备注 |
|---|---|---:|---:|---:|---|
| 程序化铁路与双站台 | `W2-S1` (`createProceduralRailWorldAdapter`) | `36` | `198,578` | `20` | 含 1,067 mm 轨、5.18 m 接触网、140 处 `W1-S4` 精模锚点、0 屏蔽门 |
| 程序化东京街区（28 块 256 m） | `W2-S2` (`SHIN_OKUBO_SHINJUKU_CORRIDOR_PACK`) | `154` | `11,135` | `121` | 共三角面贴地 + 5 类街区立面 + 24 张共享程序 PBR 纹理 |
| 合流高度编码灯斑光源 | `W2-S1` + `W2-S2` | — | — | **`141`** | 大ガード `31.5 m` vs 轨面 `37.7 m` 串光 `= 0.0` |

### 3.2 全走廊实景总装四机位实测（铁路 + 28 块街区 + E235 11 节编组 + 天空穹顶）

| 机位（检查点） | 全通道 Draw Calls | 预算门控 | 可见三角形数 | 预算门控 | 阴影 Draw Calls | 曝光 (`[0.88, 1.38]`) | CPU 唯一缓冲 | GPU 估算 |
|---|---:|---|---:|---|---:|---:|---:|---:|
| **`forward`** (`K2`) | **`241`** | `≤ 400` PASS | **`211,417`** | `≤ 1,000,000` PASS | `6` | `1.188` | `5.69 MiB` | `9.57 MiB` |
| **`side_window`** (`K2` · 含单窗客舱) | **`306`** | `≤ 400` PASS | **`214,353`** | `≤ 1,000,000` PASS | `8` | `1.188` | `5.69 MiB` | `9.57 MiB` |
| **`platform_side`** (`K4`) | **`265`** | `≤ 400` PASS | **`211,849`** | `≤ 1,000,000` PASS | `7` | `1.120` | `5.69 MiB` | `9.57 MiB` |
| **`k0_overview`** (`K0` · 编组 LOD2) | **`192`** | `≤ 400` PASS | **`210,805`** | `≤ 1,000,000` PASS | `5` | `1.120` | `5.69 MiB` | `9.57 MiB` |

### 3.3 实景 10× `mount()` / `dispose()` GPU 资源回收实测

| 阶段 | `geometries` | `materials` | `textures` | `renderTargets` | `timerQueries` | `domListeners` | `inFlightJobs` |
|---|---:|---:|---:|---:|---:|---:|---:|
| 实景挂载活跃态（含 W2-S1 + W2-S2 28 块 + E235） | `222` | `72` | `31` | `0` | `0` | `0` | `0` |
| 连续 10 次 `mount()`/`dispose()` 每次释放后 | **`0`** | **`0`** | **`0`** | **`0`** | **`0`** | **`0`** | **`0`** |

---

## 4. Verification Results (Real Runs Only)
- Command: `git merge --no-edit integration/phase-3.5-3d` → Exit `0`（Fast-Forward 至 `ae537e7dabd67cf8c8015fe5f6f730e0a4342b6b`，无多余合并提交）
- Command: `pnpm install --frozen-lockfile --ignore-scripts` → Exit `0`（20 workspace projects, 2.9s）
- Command: `pnpm install --no-lockfile --prefer-offline --ignore-scripts`（补充 `@senkiro/data-tokyo-3d` 工作区依赖后本地链接，根 `pnpm-lock.yaml` 零修改）→ Exit `0`
- Command: `pnpm check` → Exit `0`（Biome checked `823` files 0 错误 0 警告；Turbo `typecheck` `19/19` packages 全绿；超时加固后复跑同样 Exit `0`）
- Command: `pnpm --filter @senkiro/rail-3d-scene test` → Exit `0`（超时加固 `20_000 ms` 后连续复跑均稳定通过：`4` test files / **`18/18` tests** 全绿，其中两条 10× 实景 `mount()`/`dispose()` 循环用例高负载实测 `4.4–5.2 s` 均稳落 `20_000 ms` 上限内，零循环与断言削弱）
- Command: `pnpm build` → Exit `0`（Turbo `build` `19/19` packages 全绿，含 `@senkiro/rail-3d-scene` 与 `@senkiro/web`）
- Unrun checks: 无（浏览器端 K0–K5 四时段 Playwright 实拍与硬件 GPU 帧时回归归属下游 `W3-S1` / `W3-S2`）。

---

## 5. Contract Requests (if any)
- None。
- **集成合入提示（供主控 `P3.5-3D-Coord`）**：本单严格遵守「不改动根 `pnpm-lock.yaml`」规约，仅在 `packages/rail-3d-scene/package.json` 补充了已有工作区依赖 `"@senkiro/data-tokyo-3d": "workspace:*"`（零外部 npm 包）；请主控在合入 `integration/phase-3.5-3d` 时统一执行 `pnpm install --lockfile-only --ignore-scripts` 刷新锁文件并复跑 `pnpm install --frozen-lockfile --ignore-scripts`。

---

## 6. Open-Source & Honesty Self-Check
- [x] No API keys, tokens, `.env` or `data/raw/` committed
- [x] No fabricated station/fare/schedule facts; unknowns use `null`（GPU timer query 不可用/disjoint 时显式返 `null`；默认实景明确标 `procedural_real`，灰模显式标 `greybox_placeholder`）
- [x] Synthetic data / non-valid tickets explicitly guarded（默认严格受 `doorSyncAllowed === false` 闸控，新宿 14 番线与新大久保 2 番线 0 屏蔽门；零触碰关西 Route Worker 或 `@senkiro/station-3d`）
