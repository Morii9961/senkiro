# Dispatch Report — P3.5-3D-V2-W1-S1（东京都心 7 区真实 PLATEAU 2025 流式 + GSI 5 m 地形 + 四时段写实城市着色器）

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35-3dv2-plateau-city`
- **Base Commit**: `03e98a42e52265239a3b6ddab5cfa3e7aa3ec579`
- **Head Commit**: 本报告提交（代码最后一笔 M3 为 `a4ef10e8aace2d3a635ae4c18bae8956de598303`，最终完整 HEAD 见回交消息）
- **Model Used**: `Gemini 4 Neon`
- **合并/推送状态**：未合并，未推送远端。

---

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- Output of `git diff --name-only 03e98a42e52265239a3b6ddab5cfa3e7aa3ec579...HEAD`（含本报告）：
  - `docs/dispatch/reports/p35-3dv2-plateau-city.md`
  - `packages/rail-3d-scene/package.json`（仅新增 `3d-tiles-renderer: ^0.5.5` 依赖与 `./plateau` / `./terrain` subpath exports）
  - `packages/rail-3d-scene/src/plateau/city-shader.ts`
  - `packages/rail-3d-scene/src/plateau/coordinates.ts`
  - `packages/rail-3d-scene/src/plateau/cors-fetch.ts`
  - `packages/rail-3d-scene/src/plateau/format-adapter.ts`
  - `packages/rail-3d-scene/src/plateau/hero-cutout.ts`
  - `packages/rail-3d-scene/src/plateau/index.ts`
  - `packages/rail-3d-scene/src/plateau/registry-data.ts`
  - `packages/rail-3d-scene/src/plateau/registry.ts`
  - `packages/rail-3d-scene/src/plateau/tokyo-plateau-city-layer.ts`
  - `packages/rail-3d-scene/src/terrain/gsi-dem-codec.ts`
  - `packages/rail-3d-scene/src/terrain/gsi-tokyo-terrain-layer.ts`
  - `packages/rail-3d-scene/src/terrain/index.ts`
  - `packages/rail-3d-scene/src/terrain/offline-fixtures.ts`
  - `packages/rail-3d-scene/tests/v2-w1-s1-m1-registry-cors-coords.test.ts`
  - `packages/rail-3d-scene/tests/v2-w1-s1-m2-plateau-terrain.test.ts`
  - `packages/rail-3d-scene/tests/v2-w1-s1-m3-city-shader.test.ts`
  - `pnpm-lock.yaml`（由 `pnpm add` 同步锁定）
- 严格未触碰：`packages/rail-3d-scene/src/engine.ts`、`index.ts`、`camera/**`、`lighting/**`、`postfx/**`、`sim/**`、`footprint/**`、`packages/rail-3d-assets/**`、`packages/rail-3d-core/**`、`apps/web/**`、`E:\SENKIRO`、`integration-phase-3.5` 及 7 棵 Astra 先行树；未提交任何原始 3D Tiles/DEM 二进制。

---

## 2. Milestones Completed

- [x] **M1 · 依赖接入、7 区台账消费与 CORS 安全封装**（`e3287ff133baf81e4dfe94640de35c4fd7b2a933`）
  - 在 `packages/rail-3d-scene/package.json` 接入 `3d-tiles-renderer@^0.5.5` 并导出 `./plateau` 与 `./terrain`（不触碰 `apps/web` 首包，生产构建扫描确认 `apps/web/dist` 入口 0 泄漏）。
  - 在 `src/plateau/registry-data.ts` 与 `src/plateau/registry.ts` 完整静态注册 `docs/3d-research/v2-tokyo-core-plateau.json` 的 7 区（新宿/涩谷/千代田/中央/港/丰岛/台东）共 60 条 2025 实测 URL（含 49 条 1.0 与 11 条 1.1），显式拒绝旧 `spatial-sources.json` 的 3 条新宿废弃 URL，并同步注册新宿/涩谷 300 m 英雄景箱与 8 大枢纽锚点。
  - 在 `src/plateau/cors-fetch.ts` 实现 `createPlateauCorsFetchAdapter` 与 `PlateauCorsFetchPlugin`，强断言 `mode: "cors"`、`credentials: "omit"`、禁止任何自定义请求头与 `Range` 字节分片，拦截废弃旧 URL。
  - 在 `src/plateau/coordinates.ts` 实现双精度 `GRS80 ECEF ↔ EPSG:6677 (TOKYO_CORRIDOR_FRAME) ↔ 局部浮窗原点` 坐标变换（含 8 km 浮窗重定位与单瓦片地球曲率沉降修正）及单次大地水准面扣 N 守卫（`convertPlateauEllipsoidalHeightToTp` 仅接受未转换 `ellipsoidal_h`，对已转换高度或 GSI DEM `orthometric_tp` 高度直接抛出 `GeoidDoubleSubtractionError`）。
- [x] **M2 · PLATEAU 3D Tiles 流式层、英雄景箱裁剪盒与 GSI 5 m 地形**（`20ea3114ef4cfc12892d5f5f3d5324d04a17f487`）
  - 在 `src/plateau/format-adapter.ts` 实现按实际 `asset.version` 与瓦片 magic bytes 双轨解析 1.0（`.b3dm` + `CESIUM_RTC` / `RTC_CENTER`）与 1.1（`.glb` + `EXT_mesh_features` / `EXT_structural_metadata`），识别 `KHR_draco_mesh_compression` 与 `EXT_texture_webp` 并提取稳定分栋 `buildingSeed`。
  - 在 `src/plateau/hero-cutout.ts` 实现 `HeroCutoutManager`，内置新宿大ガード 300 m 与涩谷十字路口 300 m 裁剪盒（CPU 盒内粗模剔除 + GPU 4 盒平滑裁剪 Uniform，盒外无缝衔接真实东京天际线）。
  - 在 `src/plateau/tokyo-plateau-city-layer.ts` 实现 `TokyoPlateauCityLayer`：集成 `3d-tiles-renderer` `TilesRenderer` + `PlateauCorsFetchPlugin` + `GLTFExtensionsPlugin`（`rtc: true`, `metadata: true`, `dracoLoader`, `autoDispose: false` 规避上游 `ktxLoader: null` 释放缺陷），支持 7 区视锥/SSE 动态流式、LRU 显存上限与 `GpuResourceRegistry` 10× 连续 mount/dispose 归零回收。
  - 在 `src/terrain/gsi-dem-codec.ts`、`gsi-tokyo-terrain-layer.ts` 与 `offline-fixtures.ts` 实现 `GsiTokyoTerrainLayer`：严格解码 GSI `dem5a_png`（含负高程与 `0x800000` NA），将 `0x800000` 严禁置 0 m 并严格回退父级 `dem_png` 10B 双线性插补，同时保留独立水体掩膜（`waterMask` 与独立水体网格），导出 `sampleTerrainElevationTpM(eastM, northM)` 与无网离线合成测试夹具。
- [x] **M3 · 四时段写实城市着色器、离线单测与只读实网抽检**（`a4ef10e8aace2d3a635ae4c18bae8956de598303`）
  - 在 `src/plateau/city-shader.ts` 实现统一四时段写实东京城市着色器（供 PLATEAU 建筑与 GSI 地形共用）：完全由天文太阳高度角驱动 `noon` / `sunset` / `blue_hour` / `night`（零固定时钟硬编码、零手动 `pow(2.2)`、物理反照率上限防白地表），保留 LOD2 原始纹理，按稳定分栋/分层种子点亮暖白/冷白夜窗并在蓝调/夜景输出超过 `bloomThreshold` 的 HDR 高光供 `V2-W1-S2` Bloom 触发，兼容 `HeightEncodedLamplightMap` 防跨层串光（`smoothstep(1.5, 3.5, Δy)`），并在 `compat` 档位关闭街灯图与高阶 Fresnel 分支。
  - 编写 3 份无网可跑的离线单测（`tests/v2-w1-s1-m1-registry-cors-coords.test.ts`、`m2-plateau-terrain.test.ts`、`m3-city-shader.test.ts`，共 14 条新增用例），跑通全仓 `pnpm check`、`pnpm --filter @senkiro/rail-3d-scene test` 与 `pnpm build`。

---

## 3. Verification Results (Real Runs Only)

所有校验命令均在独立工作树 `E:\Workteree\SENKIRO\p35-3dv2-plateau-city` 内开启 `$ErrorActionPreference = 'Stop'` 并显式设置 `$env:TURBO_CACHE_DIR = "E:\Workteree\SENKIRO\p35-3dv2-plateau-city\.turbo\p35-3dv2-plateau-city-cache"` 执行：

| 命令 | 退出码 | 结果摘要 |
| --- | --- | --- |
| `pnpm check` | `0` | Biome 检查 909 文件 0 错误 0 警告；Turbo `typecheck` 20/20 包全部通过（25.93s） |
| `pnpm --filter @senkiro/rail-3d-scene test` | `0` | 8/8 测试文件、**42/42 用例**全绿（含新增 `v2-w1-s1-m1` 6 例、`m2` 5 例、`m3` 3 例，9.21s） |
| `pnpm build` | `0` | Turbo `build` 20/20 包全部通过（25.90s）；`apps/web` 构建成功 |
| 生产入口零泄漏扫描（Node 只读检查 `apps/web/dist/index.html` 静态脚本） | `0` | `staticEntryScripts: 1, leaks: []`（0 处 `3d-tiles-renderer` / `TilesRenderer` / PLATEAU URL 泄漏） |
| 只读实网抽检（Node `fetch` `mode: "cors"`, `credentials: "omit"`, 无自定义头，不入库二进制） | `0` | `13104_bldg_lod2`: HTTP `200`, `acao: "*"`, `asset.version = "1.0"`, `rootGeometricError = 344.80`, `childrenCount = 4`；`13113_brid_lod2`: HTTP `200`, `acao: "*"`, `asset.version = "1.1"`, `rootGeometricError = 1e+100`, `childrenCount = 1` |

### 未测边界（诚实声明）

- 未在真实 Chromium/WebGL2 GPU 环境中执行整屏视觉截图、Draco WASM 实时解压缩或真实 `dem5a_png` 浏览器 `createImageBitmap` 解码（原因：`engine.ts`、`index.ts` 与 `apps/web/**` 属 Wave 1 并行隔离红线禁改区，真实 WebGL2 总装与视觉截图回归待 Wave 1 三路合流后由集成线/QA 验收）。
- `sampleTokyoCoreGeoidUndulationM` 在未注入官方 `GSIGEO2011` / `JPGEO2024.isg` 格网文件时采用东京都心平滑近似基准曲面（新宿 ≈ `36.71 m`），已预留 `GeoidSampler` 注入点供下游挂载官方格网。
- 未运行其它包（如 `@senkiro/web`）的 Vitest 或 Playwright E2E（本单未改动 `apps/web/**` 及其他包源码）。

---

## 4. Contract Requests (if any)

- None。现有 `@senkiro/contracts` 的 `TaggedHeight` / `SpatialFrameSpec` / `Zone9Position` 与 `@senkiro/rail-3d-core` 的 `TOKYO_CORRIDOR_FRAME` / `ellipsoidalToOrthometric` 已完全满足需求；Wave 1 三路汇合总装时由主控在 `packages/rail-3d-scene/src/index.ts` 与 `engine.ts` 中统一接入 `./plateau` 与 `./terrain`。

---

## 5. Open-Source & Honesty Self-Check

- [x] No API keys, tokens, `.env`, raw PLATEAU 3D Tiles binaries, or `data/raw/` committed
- [x] No fabricated station/fare/schedule facts; missing DEM elevations return `null` (never silently `0 m`); `railTopElevationM` kept `null`
- [x] Synthetic offline terrain fixtures explicitly tagged (`synthetic: true`) and isolated to test/fallback helpers
- [x] Attribution templates for PLATEAU 2025 (PDL 1.0 / CC BY 4.0) and GSI DEM5A/10B preserved in code (`getPlateauAttributionText`, `GSI_DEM_ATTRIBUTION_TEXT`)
- [x] Git trailers verified per commit via `git log -1 --format='%(trailers)'`: every commit carries strictly the single line `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`

---

## 6. Resume Instructions

- 无需接续，本单已达到 `READY_FOR_MERGE`。合入 `integration/phase-3.5-3d` 时若与 `W1-S2` 出现 `pnpm-lock.yaml` 文本冲突，按 `HANDOFF_PROTOCOL.md` 由主控执行 `pnpm install --lockfile-only` 统一重锁，并在 Wave 1 总装阶段将 `./plateau` 与 `./terrain` 接入 `engine.ts` 后执行真实 WebGL2 视觉验收。
