# Dispatch Report — P3.5-3D-W2-S1

- **Status**: `READY_FOR_MERGE`
- **Task ID**: `P3.5-3D-W2-S1` · 程序化铁路与站场 3D 建模（道床、高架、站台与合批装配）
- **Branch**: `feat/p35-3d-model-rail`
- **Target Integration Branch**: `integration/phase-3.5-3d`
- **Worktree**: `E:\Workteree\SENKIRO\p35-3d-model-rail`
- **Base Commit**: `f0c486f1212c30857fd87af9c5f26aa79e5d87ed`
- **Code Head Commit (pre-report)**: `c0a3aa088d1086b6215881123484c082fc494927`
- **Model Used**: `Gemini 4 Neon`

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- Untouched forbidden paths verified (`city/**`, `shaders/**`, `blender-src/**`, `assets/glb/**`, `src/manifests/**`, `package.json`, root `pnpm-lock.yaml`, `@senkiro/station-3d`, `E:\SENKIRO`, `E:\SENKIRO\worktrees\integration-phase-3.5`): `YES`
- Output of `git diff --name-only f0c486f1212c30857fd87af9c5f26aa79e5d87ed...HEAD` (including this report):
  - `docs/dispatch/reports/p35-3d-model-rail.md`
  - `packages/rail-3d-assets/src/index.ts`（仅按 Biome 字母序追加 `./rail/index.ts` 与 `./station/index.ts` 导出）
  - `packages/rail-3d-assets/src/rail/batch.ts`
  - `packages/rail-3d-assets/src/rail/corridor-assembler.ts`
  - `packages/rail-3d-assets/src/rail/frames.ts`
  - `packages/rail-3d-assets/src/rail/index.ts`
  - `packages/rail-3d-assets/src/rail/sweep.ts`
  - `packages/rail-3d-assets/src/rail/track-builder.ts`
  - `packages/rail-3d-assets/src/rail/types.ts`
  - `packages/rail-3d-assets/src/station/hero-assembler.ts`
  - `packages/rail-3d-assets/src/station/index.ts`
  - `packages/rail-3d-assets/src/station/platform-builder.ts`
  - `packages/rail-3d-assets/src/station/sign-texture.ts`
  - `packages/rail-3d-assets/src/station/types.ts`
  - `packages/rail-3d-assets/tests/procedural-rail.test.ts`

## 2. Milestones Completed

- [x] **M1 · 沿轨扫掠几何建模器**（Commit `83cc6d7267024f03297769cfc576adca3e26cab1`）
  - 基于 `@senkiro/rail-3d-core` 双精度 `sampleTrack` 实现全局一致采样帧 `sampleTrackFrame` / `sampleTrackFramesRange` 与纯右手刚体矩阵 `buildFrameMatrix`（`det = +1`，零负缩放），支持与 `W1-S2` 新大久保 `CP-02` 北延 `240 m` 起步缓冲无缝衔接（`extendTrackWithNorthBuffer`）。
  - 实现通用米制 UV 断面扫掠引擎 `sweepProfileAlongFrames`（`Float64` 计算断面与 chunk 原点差分，`U` 沿断面周长米数，`V = arcSM / vTileLengthM` 单调连续），跨 256 m 块共用端环顶点与法线。
  - 建模道床/路堤边坡、标准 `1,067 mm` 窄轨双钢轨（JIS 50kgN 比例，内侧工作面精确位于 `±0.5335 m`，轨顶 `y = 0`）、实例化混凝土轨枕与扣件（`0.60 m` 节距）、接触网接触线（严格 **`5.18 m`** 匹配 E235-000 R1 升弓高度）与抛物线垂度承力索/实例化吊弦、高架箱梁/护栏/隔音墙、以及并行线（山手线外环、山手货物/埼京・湘南新宿、西武新宿线、中央快速/总武淀桥下穿线）轻量化背景股道（严禁伪造未核实道岔）。
  - 消费 `corridorHeroAssets` 锚点精确计算 `oguard`（16 m 跨 / 墩 `X = ±7.6 m`）、`okubo`（12 m 跨）、`pier`（埋深 `-8 m`）、`portal`、`signal` 与 `stopMarker`（`surveyed: false`）实例矩阵。
- [x] **M2 · 三档站台模板程序化建模与 Astra 精模装配器**（Commit `d0353aa88f8bb6097be4cce21bd68c35c9357ba4` + 跨包类型修复 `c0a3aa088d1086b6215881123484c082fc494927`）
  - 实现技术预研 §5.4 三档沿轨扫掠站台底盘：Tier 1 通过站（`≤ 4` Draw Call）、Tier 2 普通停靠站（新大久保 `JY16` 2 番线，西侧旋转朝轨禁用负缩放，`≤ 20` Draw Call）、Tier 3 重点枢纽站外片段（新宿 `JY17` 13/14 岛台 14 番线东侧可见段，`+Z` 朝西侧股道，含楼梯开口围护与地下/进棚暗部过渡遮挡壳）。站台面高 `1.10 m`，边缘距轨心 `1.525 m`（安全退让 `0.05 m`），配米制 2 m 铺装、防滑边沿、警戒线与宽 `0.30 m` 黄色触觉盲道带，全部程序化材质统一 `mat_rail_*` 前缀与低饱和反照率。
  - 实现动态站牌贴图接口 `createStationSignSurface` / `createStationSignSurfaceSet`：保留 `mat_stn_*_canvas` 槽名，强制 `toneMapped: false` 与 `THREE.SRGBColorSpace`，包含山手绿条 `#80C241` 与高对比（WCAG `> 10:1`）日英三语文案（兼容浏览器 Canvas 2D 与 Node 无 DOM `DataTexture`）。
  - 消费 `corridorHeroAssets` 装配 `canopy`（6 m 节距 / 吊点 `Y = 3.42 m, Z = ±2.3 m`）、`stationSign`、`trackSign`、`wayfinding`、`bench`、`information`、`stairGuard`，内置 `verifyStationSignClearance` 校验柱牌无遮挡与净空 `> 2.3 m`。
  - 严守站台门禁令（`evaluatePlatformDoorGate`）：新宿 14 番线（`none`）与新大久保 2 番线（缺逐门核测坐标）在首发走廊强制 `0` 扇屏蔽门，仅保留未来已核实且门表对齐站台的可选挂点。
- [x] **M3 · 材质分桶合批、W2-S3 适配器对接与全量单测**（Commit `01417403f13a1a2906ff44035a17168971308f09`）
  - 实现 `batchRailGeometry`：自动保留 `InstancedMesh`（合并跨块同构实例池）与多材质网格；兼容不透明纯色油漆槽自动烘焙顶点色合批为 `mat_rail_batched_paint`；完整保留包围盒、三角形数与去色调映射站牌材质。
  - 实现一体化走廊装配器 `buildProceduralRailCorridorAssembly` 与零摩擦对接 `W2-S3` `ProceduralRailAdapter` 契约的 `createProceduralRailWorldAdapter()`（`sourceKind: 'procedural_real'`，含雨棚灯带与桥下道路灯斑光源列表）。
  - 新增 `packages/rail-3d-assets/tests/procedural-rail.test.ts`（11 项综合单测），验证 `mat_rail_*` 前缀、1,067 mm 轨距、5.18 m 接触线、跨块端环无缝与 UV 单调性、无负缩放刚体矩阵、三档站台预算、屏蔽门硬闸控、站牌去色调映射可读性、柱牌无遮挡、合批前后包围盒一致性与 Draw Call 缩减比例。

## 3. Corridor Mesh, Seam & Draw Call Statistics (Real Measured Run)

测试走廊：新大久保 `JY16`（含 `CP-02` 北延 `240 m` 起步缓冲，移位 `189.90 m`）→ 新宿 `JY17` 14 番线，总弧长 `1,428.14 m`（6 个 `256 m` 连续分块，扫掠步长 `2.0 m`）。

| 子系统 | 合批前 Draw Calls | 合批后 Draw Calls | Draw Call 缩减率 | 三角形数 | `InstancedMesh` 数 | 静态合批网格数 | 包围盒最大误差 (m) | CPU 缓冲 (Bytes) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **轨床 / 高架 / 接触网 / 桥段 / 并行背景股道** | `117` | **`14`** | **`88.03%`** | `185,546` | `9` | `5`（顶点色桶） | `0.000000` | `4,985,996` |
| **新大久保 `JY16` 2 番线站台（Tier 2）** | `14` | **`10`** | `28.57%` | `5,956` | `6` | `4`（顶点色桶） | `0.000000` | `267,936` |
| **新宿 `JY17` 14 番线站外片段（Tier 3）** | `18` | **`12`** | `33.33%` | `7,076` | `8` | `4`（顶点色桶） | `0.000000` | `318,096` |
| **全走廊合计** | **`149`** | **`36`** | **`75.84%`** | **`198,578`** | **`23`** | **`13`** | **`0.000000`** | **`5,572,028`** (`5.31 MiB`) |

- **跨块接缝与 UV 连续性**：6 个 256 m 块（5 处跨块边界，覆盖双钢轨、道床、5.18 m 接触线、承力索）实测最大端环位置误差 **`0.000000 m`**（门控 `≤ 0.02 m`）、最大 UV-V 跳变误差 **`0.000000`**。
- **实例化明细**：
  - 轨道小件：混凝土轨枕 `2,381`、弹性扣件 `4,762`、接触网吊弦 `239`；
  - 沿轨 `W1-S4` 精模锚点：`portal` `29`、`oguard`（16 m 跨）`2`、`okubo`（12 m 跨）`3`、`pier`（埋深 `-8 m`）`10`、`signal` `1`、`stopMarker`（`surveyed: false`）`1`；
  - 新大久保 `JY16` 精模锚点：`canopy` `32`、`stationSign` `3`、`trackSign` `2`、`bench` `3`、`stairGuard` `1`、**`platformDoor` `0`**；柱牌校验通过（`5` 块标牌，最小柱距 `3.486 m`，最小净空 `2.37 m`，0 问题）；
  - 新宿 `JY17` 14 番线精模锚点：`canopy` `36`、`stationSign` `5`、`trackSign` `3`、`wayfinding` `2`、`bench` `3`、`information` `2`、`stairGuard` `2`、**`platformDoor` `0`**；柱牌校验通过（`10` 块标牌，最小柱距 `3.054 m`，最小净空 `2.37 m`，0 问题）；
  - 导出灯斑光源（站台雨棚 + 桥下道路）：共 `20` 个（供 `W2-S3` 高度编码灯斑防串光）。

## 4. Verification Results (Real Runs Only)

- Command: `pnpm install --frozen-lockfile` → Exit `0`, summary: `Scope: all 20 workspace projects; Lockfile is up to date; Done in 11s`
- Command: `pnpm check` → Exit `0`, summary: `biome check --error-on-warnings . (Checked 821 files, 0 issues) && turbo run typecheck (19/19 packages successful)`
- Command: `pnpm --filter @senkiro/rail-3d-assets test` → Exit `0`, summary: `4 test files passed (corridor-hero-glb: 17, e235-glb: 9, procedural-rail: 11, procedural-city: 14), 51 tests passed`
- Command: `pnpm build` → Exit `0`, summary: `turbo run build (19/19 packages successful, including @senkiro/rail-3d-assets and @senkiro/rail-3d-scene)`
- Unrun checks: None within W2-S1 scope (Playwright visual K0–K5 / FPS regression belongs to downstream W2-S3 / W3-S2).

## 5. Contract Requests

- None. All `@senkiro/contracts`, `@senkiro/rail-3d-core`, `corridorHeroAssets`, and `ProceduralRailAdapter` interfaces were consumed cleanly with zero dependency or contract modifications.

## 6. Open-Source & Honesty Self-Check

- [x] No API keys, tokens, `.env` or `data/raw/` committed
- [x] No fabricated station/fare/schedule facts or unverified switches; schematic elevations & non-surveyed stop marker explicitly preserved; Shinjuku Track 14 and Shin-Okubo Track 2 mount 0 platform doors
- [x] Synthetic/schematic data explicitly tagged and guarded; zero edits to `@senkiro/station-3d` or `E:\SENKIRO`
