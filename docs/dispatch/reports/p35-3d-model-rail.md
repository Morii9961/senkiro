# Dispatch Report — P3.5-3D-W2-S1

- **Status**: `READY_FOR_MERGE`
- **Task ID**: `P3.5-3D-W2-S1` · 程序化铁路与站场 3D 建模（道床、高架、站台与合批装配）
- **Branch**: `feat/p35-3d-model-rail`
- **Target Integration Branch**: `integration/phase-3.5-3d`
- **Worktree**: `E:\Workteree\SENKIRO\p35-3d-model-rail`
- **Base Commit (Initial M1-M3)**: `f0c486f1212c30857fd87af9c5f26aa79e5d87ed`
- **Sync Base Commit (W1-S4 R1 Follow-up)**: `71dd332fd946548896799e8396e972f709b906c8`（fast-forward 同步 `integration/phase-3.5-3d`，无多余 merge commit 与共同作者行）
- **Model Used**: `Gemini 4 Neon`

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths` (and R1 follow-up narrow scope `packages/rail-3d-assets/src/station/**`, `tests/procedural-rail.test.ts`, `docs/dispatch/reports/p35-3d-model-rail.md`): `YES`
- Untouched forbidden paths verified (`city/**`, `shaders/**`, `blender-src/**`, `assets/glb/**`, `src/manifests/**`, `package.json`, root `pnpm-lock.yaml`, `@senkiro/station-3d`, `E:\SENKIRO`, `E:\SENKIRO\worktrees\integration-phase-3.5`): `YES`
- Output of `git diff --name-only 71dd332fd946548896799e8396e972f709b906c8...HEAD` (W1-S4 R1 follow-up):
  - `docs/dispatch/reports/p35-3d-model-rail.md`
  - `packages/rail-3d-assets/src/station/hero-assembler.ts`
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
  - 新增 `packages/rail-3d-assets/tests/procedural-rail.test.ts`（12 项综合单测），验证 `mat_rail_*` 前缀、1,067 mm 轨距、5.18 m 接触线、跨块端环无缝与 UV 单调性、无负缩放刚体矩阵、三档站台预算、屏蔽门硬闸控、站牌去色调映射可读性、柱牌无遮挡、邻牌防重叠、合批前后包围盒一致性与 Draw Call 缩减比例。
- [x] **W1-S4 R1 轻适配（基于 `integration/phase-3.5-3d@71dd332`）**
  - 在 `packages/rail-3d-assets/src/station/hero-assembler.ts` 中扩充 `StationHeroAssetKey` 支持 `column`、`columnJy16`、`stationSignJy16` 与 `trackSignJy16`。
  - 新大久保 `JY16` 2 番线优先挂载 `stationSignJy16`（`station-sign-jy16.glb`）与 `trackSignJy16`（`track-sign-jy16.glb`），并在隔跨雨棚立柱挂载 `columnJy16`（`column-jy16.glb`，共 `14` 处）；新宿 `JY17` 14 番线保留 `stationSign` / `trackSign` / `wayfinding` 并在隔跨雨棚立柱挂载 `column`（`column.glb`，共 `15` 处）。
  - 所有立柱挂件精确复用对应 `canopy` 单元的站台面 `Y = 0` 刚体矩阵（`det === +1`，零负缩放，自动避让楼梯开口）；所有吊牌统一挂于相邻两根雨棚立柱正中跨间（`+3.0 m` 纵偏、`Z = +2.3 m` 轨侧吊梁），保证立柱与柱身挂件不遮挡吊牌，并在 `verifyStationSignClearance` 中新增吊牌两两 3D AABB 防重叠及最小净距校验，覆盖 R1 带挂钟 ATOS 局部 `X ∈ [-1.7375, +1.105] m` 非对称包络。
  - 新宿 14 番线与新大久保 2 番线屏蔽门继续强制保持 `0` 扇；站台与桥下光源总数维持 `20` 个（与 `W2-S3` `stage2-real-assembly.test.ts` 零冲突）。

## 3. Corridor Mesh, Seam & Draw Call Statistics (Real Measured Run, W1-S4 R1 Adapted)

测试走廊：新大久保 `JY16`（含 `CP-02` 北延 `240 m` 起步缓冲，移位 `189.90 m`）→ 新宿 `JY17` 14 番线，总弧长 `1,428.14 m`（6 个 `256 m` 连续分块，扫掠步长 `2.0 m`）。

| 子系统 | 合批前 Draw Calls | 合批后 Draw Calls | Draw Call 缩减率 | 三角形数 | `InstancedMesh` 数 | 静态合批网格数 | 包围盒最大误差 (m) | CPU 缓冲 (Bytes) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **轨床 / 高架 / 接触网 / 桥段 / 并行背景股道** | `117` | **`14`** | **`88.03%`** | `185,546` | `9` | `5`（顶点色桶） | `0.000000` | `4,985,996` |
| **新大久保 `JY16` 2 番线站台（Tier 2）** | `15` | **`11`** | `26.67%` | `6,124` | `7` | `4`（顶点色桶） | `0.000000` | `269,672` |
| **新宿 `JY17` 14 番线站外片段（Tier 3）** | `19` | **`13`** | `31.58%` | `7,256` | `9` | `4`（顶点色桶） | `0.000000` | `319,896` |
| **全走廊合计** | **`151`** | **`38`** | **`74.83%`** | **`198,926`** | **`25`** | **`13`** | **`0.000000`** | **`5,575,564`** (`5.32 MiB`) |

- **跨块接缝与 UV 连续性**：6 个 256 m 块（5 处跨块边界，覆盖双钢轨、道床、5.18 m 接触线、承力索）实测最大端环位置误差 **`0.000000 m`**（门控 `≤ 0.02 m`）、最大 UV-V 跳变误差 **`0.000000`**。
- **实例化明细（含 W1-S4 R1 四件新增高精模块）**：
  - 轨道小件：混凝土轨枕 `2,381`、弹性扣件 `4,762`、接触网吊弦 `239`；
  - 沿轨 `W1-S4` 精模锚点：`portal` `29`、`oguard`（16 m 跨）`2`、`okubo`（12 m 跨）`3`、`pier`（埋深 `-8 m`）`10`、`signal` `1`、`stopMarker`（`surveyed: false`）`1`；
  - 新大久保 `JY16` 精模锚点：`canopy` `32`、**`columnJy16` `14`**、**`stationSignJy16` `3`**、**`trackSignJy16` `2`**、`bench` `3`、`stairGuard` `1`、**`platformDoor` `0`**；柱牌与邻牌校验通过（`5` 块标牌，最小柱距 `3.426 m`，最小净空 `2.373 m`，最小邻牌净距 `26.677 m`，0 问题）；
  - 新宿 `JY17` 14 番线精模锚点：`canopy` `36`、**`column` `15`**、`stationSign` `5`、`trackSign` `3`、`wayfinding` `2`、`bench` `3`、`information` `2`、`stairGuard` `2`、**`platformDoor` `0`**；柱牌与邻牌校验通过（`10` 块标牌，最小柱距 `3.534 m`，最小净空 `2.373 m`，最小邻牌净距 `8.965 m`，0 问题）；
  - 导出灯斑光源（站台雨棚 + 桥下道路）：共 `20` 个（供 `W2-S3` 高度编码灯斑防串光）。

## 4. Verification Results (Real Runs Only)

- Command: `git merge integration/phase-3.5-3d --no-edit` → Exit `0`, summary: `Fast-forward 8e3c75e..71dd332 (no merge commit)`
- Command: `pnpm install --frozen-lockfile` → Exit `0`, summary: `Scope: all 20 workspace projects; Lockfile is up to date; Done in 3.9s`
- Command: `pnpm check` → Exit `0`, summary: `biome check --error-on-warnings . (Checked 845 files, 0 issues) && turbo run typecheck (19/19 packages successful)`
- Command: `pnpm --filter @senkiro/rail-3d-assets test` → Exit `0`, summary: `4 test files passed (corridor-hero-glb: 22, e235-glb: 9, procedural-rail: 12, procedural-city: 14), 57 tests passed`
- Command: `pnpm --filter @senkiro/rail-3d-scene test` → Exit `0`, summary: `4 test files passed, 18 tests passed (including Stage 2 real corridor assembly)`
- Command: `pnpm build` → Exit `0`, summary: `turbo run build (19/19 packages successful, including @senkiro/rail-3d-assets, @senkiro/rail-3d-scene, and @senkiro/web)`
- Unrun checks: None within W2-S1 scope (Playwright visual K0–K5 / FPS regression belongs to downstream W3-S2).

## 5. Contract Requests

- None. All `@senkiro/contracts`, `@senkiro/rail-3d-core`, `corridorHeroAssets`, and `ProceduralRailAdapter` interfaces were consumed cleanly with zero dependency or contract modifications.

## 6. Open-Source & Honesty Self-Check

- [x] No API keys, tokens, `.env` or `data/raw/` committed
- [x] No fabricated station/fare/schedule facts or unverified switches; schematic elevations & non-surveyed stop marker explicitly preserved; Shinjuku Track 14 and Shin-Okubo Track 2 mount 0 platform doors
- [x] Synthetic/schematic data explicitly tagged and guarded; zero edits to `@senkiro/station-3d` or `E:\SENKIRO`
