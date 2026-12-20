# Dispatch Report — P3.5-3D-V2-W3-S2（Wave 2 共享微件、多车系 GLB 编组与双英雄景箱总装接线）

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35-3dv2-hero-wiring`
- **Base Commit**: `cd7fc07ca278cae7bd2c6fbf62ee648f9eab9d10`（`integration/phase-3.5-3d`）
- **Head Commit（代码）**: `4ae64f765e496cdeadf20d4942a5fbd51b4a11de`（本报告另起一笔提交，紧随其后）
- **Model Used**: `Claude Opus 5.5`（与派单指定模型一致，零 Codex Sol 参与；每笔提交仅含 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`）

| 里程碑 | 提交 | 内容 |
| --- | --- | --- |
| M1 | `0324a92` | `rail-3d-scene`：多车系 GLB 编组注入、共享微件 provider、英雄景箱 loader、引擎最小扩展与单测 |
| M2 | `4ae64f7` | `apps/web`：懒加载 GLB 运行时、视口接线、组件单测；顺带把英雄标签收进 CJK 字体子集 |
| M3 + 报告 | 本提交 | 全仓校验、构建、4 套 Chromium E2E 实跑记录与交接报告 |

## 1. Owned Paths Check

- 新增或修改的文件全部落在 `ownedPaths` 内：`YES`
- `git diff --name-only cd7fc07...HEAD`（代码部分）：
  - `apps/web/src/features/rail-3d/TokyoV2SandboxViewport.tsx`
  - `apps/web/src/features/rail-3d/runtime/v2-hero-loaders.ts`（新建）
  - `apps/web/tests/rail-3d/v2-hero-wiring.test.tsx`（新建）
  - `packages/rail-3d-scene/src/sim/multi-train-scene-driver.ts`
  - `packages/rail-3d-scene/src/v2-engine/hero-diorama-loader.ts`（新建）
  - `packages/rail-3d-scene/src/v2-engine/index.ts`
  - `packages/rail-3d-scene/src/v2-engine/shared-fixture-provider.ts`（新建）
  - `packages/rail-3d-scene/src/v2-engine/tokyo-v2-scene-engine.ts`
  - `packages/rail-3d-scene/src/v2-engine/types.ts`
  - `packages/rail-3d-scene/tests/v2-w3-s2-fixtures-hero.test.ts`（新建）
  - `packages/rail-3d-scene/tests/v2-w3-s2-fleet-driver.test.ts`（新建）
  - `docs/dispatch/reports/p35-3dv2-hero-wiring.md`（本报告）
- 红线零触碰：`packages/rail-3d-assets/**`、`packages/rail-3d-core/**`、`apps/web/tests/e2e/bundle.spec.ts`、`pnpm-lock.yaml`、v1 `packages/rail-3d-scene/src/engine.ts` 均未改动；未合并、未推送，也未改动 `E:\SENKIRO` 或其他工作树。

## 2. Milestones Completed

- [x] **M1 · `rail-3d-scene`**
  - **`MultiTrainSceneDriver.setSeriesGlbTemplate(series, template | null)`** 和构建选项 `seriesTemplates`：按 `car_1 … car_N` 解析 W2-S3 编组 GLB，同一（geometry, material）合并为一个 `InstancedMesh`，按车数实例化（E233-0 共 37 个部件，10 节车只有 4 种网格）。每节车沿用原有的前后转向架弦对齐，落在轨顶（`anchorPlane: 'railTop'`）。如果模板 car_1 位于 −X（E235 LOD2），自动翻转 180°。
    - 非破坏式：参数化车体保留在场景图里，只设成隐藏，继续充当拾取包围体（Raycaster 不检查 `visible`）。因此 `pickables`、`trainIdForInstance`、锚点和跟车逻辑一行未改，零回归。
    - 车数对不上或没有 `car_N` 节点时，该车系保持 proxy，并在返回值里写明原因。传入 `null` 即回退 proxy，模板资源同时归零。
    - 驱动接管模板的 GPU 资源，替换或 `dispose()` 时释放。如果模板在驱动 dispose 之后才到达，直接释放，不会泄漏。
  - **`shared-fixture-provider.ts`**
    - `V2SharedFixtureLibrary` 按挂载实例加载全部 21 件 `v2-shared` 资产（只加载用到的），实例用 `clone()` 共享几何。资源全部登记到引擎的 `GpuResourceRegistry`，在途加载计入 `inFlightJobs`。
    - `bindV2DynamicSlots()` 把冻结槽位接成实时状态：
      - `ATOS_window_off` 换成 W1-S2 `AtosDisplayController` 点阵 Shader，每台机柜一个控制器，前后两面窗共用；根据 `boardSnapshotToAtosState` 显示日英双语轮播和 `< 250 m` 进站闪烁。
      - `clock_hour|minute|second` 绑定连续 `00:00–24:00 JST` 日照轴：绕表盘 +Z 轴顺时针转动，拖动时间滑块，指针同步走动。
      - `signal_lamp_red/green`、`timing_window_off`、`repeater_lamp_active` 根据站台看板切换（发车前切绿、出清回红；时机表示器只在 `lit` 时点亮；中继灯 proceed 时全亮，stop 时半亮）。
      - `luminaire_emitter` / `vending_display_emissive` 跟随太阳高度做夜间亮度。
    - `createV2SharedFixtureProvider()` 在三个 `HERO_PLATFORMS` 的真实沙盘停车点（即服务路径的 stop arc，列车停靠时编组中心所在位置）各放一个站台微件簇，共 40 件。其中新宿 14 番线配 ATOS 24 点全彩 + FPD；涩谷内回配 16 点全彩，外回配 16 点三色。英雄景箱挂上后，同一景箱的替身簇自动隐藏。
  - **`hero-diorama-loader.ts`**
    - 冻结路径与原点：`shinjuku-hero.glb @ SJ-08 (-12078.538, -33985.805, TP 31.4)`，`shibuya-hero.glb @ SB-01 (-12027.085, -37766.120, TP 15.2)`。
    - 落位：优先采样 `GsiTokyoTerrainLayer.sampleTerrainElevationTpM`，采不到时回退冻结地面高。按 W2-S1/S2 冻结约定（+X 东、+Y 上、+Z 南），只做纯平移落位到 `TOKYO_CORRIDOR_FRAME`。
    - 挂点：扫描景箱内的空挂点（`Service_yoke`、`Timing_bracket`、`rack_end`、`luminaire`、`lamp_socket`、`street_mast_*`、`gate_lamp`、`Yamanote`、`Ginza`，以及 manifest 的全部 replacementKeys），装配对应的 W2-S3 微件。街灯柱挂上后，再在它的 `lamp_socket` 上补一盏灯具。
    - 激活景箱自带的 ATOS、时钟、信号槽位，并提供以 SJ-08/SB-01 为中心的五个机位。300 m PLATEAU 英雄裁剪盒由引擎在挂载时启用。
    - GLB 不在资产图里时，`supports()` 返回 `false`，引擎诚实保持 `plateau_base_only`，不发任何请求。运行时 404 时返回 `null`，引擎进入 `degraded` 干净降级。中途 abort 时全部资源归零。
  - **引擎最小扩展（`types.ts` / `tokyo-v2-scene-engine.ts`）**
    - 两个槽位新增可选钩子：`updateBoard`、`updateSolarMinutesJst`、`updateSolarAltitude`、`update(dt)`。
    - 加载上下文新增地形采样器；微件挂载上下文新增 `schedule` / `platforms`。
    - 新增 `setHeroDioramaActive`、控制器方法 `setTrainSeriesGlbTemplate()`、快照字段 `trainFleetAppearance`，以及构建选项 `trainSeriesTemplates`。
    - 导出 `boardSnapshotToAtosState`。
    - 以上全部为可选字段，W3-S1 既有槽位用法零改动。
- [x] **M2 · `apps/web`**
  - **`runtime/v2-hero-loaders.ts`**（仅由懒加载 `rail-3d` chunk 内的视口引用）
    - 使用 `import.meta.glob('…/assets/glb/**/*.glb', { eager, ?url })`。W2-S1/S2 合入两条冻结路径后会被自动发现，无需改代码。
    - 每次挂载使用一对 `GLTFLoader` + `DRACOLoader`（`setWorkerLimit(2)`）。`dispose()` 释放 Draco Worker 池。
    - Headless 运行时完全惰性：零请求，车队保持参数化 `InstancedMesh`，英雄保持 `plateau_base_only`。
  - **`TokyoV2SandboxViewport.tsx`**
    - 只在 WebGL2 挂载成功后才 `setHeroDioramaLoader` / `setSharedFixtureProvider` 并注入三套车系模板（WebGL2 不可用时零加载）。
    - 卸载顺序：先 `engine.dispose()`（释放英雄、微件、车队的 GPU 资源），再释放 Draco 池。
    - 新增 `data-rail-3d-fleet` / `data-rail-3d-fixtures`。英雄真正挂上后，把 base-only 提示换成三语"已接入（原点）"诚实提示。
- [x] **M3 · 全仓校验、构建与 4 套 Chromium E2E**（见第 3 节，全部为实跑结果）

## 3. Verification Results (Real Runs Only)

环境：`$env:TURBO_CACHE_DIR = 'E:\Workteree\SENKIRO\p35-3dv2-hero-wiring\.turbo\p35-3dv2-hero-wiring-cache'`，`$env:SENKIRO_E2E_PORT = '27837'`；依赖经 `pnpm install --frozen-lockfile --ignore-scripts` 安装。

- `pnpm check` → Exit `0`：Biome 检查 961 个文件，无问题；turbo typecheck `20 successful, 20 total`
- `pnpm --filter @senkiro/rail-3d-scene test` → Exit `0`：`15 files / 93 tests passed`（新增 `v2-w3-s2-fleet-driver` 5 项，`v2-w3-s2-fixtures-hero` 10 项）
- `pnpm --filter @senkiro/web test` → Exit `0`：`34 files / 358 tests passed`（新增 `v2-hero-wiring.test.tsx` 7 项）
- `pnpm --filter @senkiro/web run fonts:check` → Exit `0`：`9 subsets, 1893 CJK codepoints covered 100%`
- `pnpm build` → Exit `0`；`dist/assets/*.ts|tsx|mts|cts` 计数为 `0`
- Chromium E2E（`playwright test bundle.spec.ts p35-3d-corridor.spec.ts p35-3d-isolation.spec.ts p35-3d-v2-cockpit.spec.ts --project=chromium`）→ Exit `0`，`24 passed (5.1m)`
  - `bundle.spec.ts` 8/8，入口加静态 chunk 共 `184.0 kB gzip`（< 200 KiB）
  - `p35-3d-corridor.spec.ts` 7/7，`p35-3d-isolation.spec.ts` 7/7，`p35-3d-v2-cockpit.spec.ts` 2/2
- **额外浏览器实证**（临时 probe spec，跑完已删除，未入库）：在同一生产构建、真实 WebGL 下进入沙盘。
  - `data-rail-3d-fleet="glb"`，`data-rail-3d-fixtures="40"`；切到新宿景箱后 `data-hero-state="plateau_base_only"`；控制台零错误。
  - 实际请求了 15 件微件 GLB 和 3 套编组 GLB（`e233-0-consist`、`n700s-sandbox-consist`、`e235-consist-lod2`）。两条英雄 GLB 路径从未被请求。
  - 截图存于会话草稿目录（`w3s2-follow-e233.png`：E233-0 真实 10 节编组跟车；`w3s2-diorama-platform.png`），未入库。
- 提交署名核对：每笔提交后都执行了 `git log -1 --format='%(trailers)'`，结果均只有 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` 一行。
- **未运行的检查**：chromium-software / firefox / webkit 项目不在派单要求内，未运行。

### 测试方法说明（如实）

- Node 单测没有 Draco WASM 解码。测试辅助函数直接读取**真实 GLB 的 JSON chunk**，按 GLTFLoader 的对象布局重建节点树、变换、包围盒、材质名与自发光，用来校验真实资产的槽位、节点名契约以及 21 件全覆盖。真实 Draco 解码只在上面的浏览器实证里验证过。
- W2-S1/S2 的英雄 GLB 尚未合入，英雄落位、挂点、槽位和 10× 回收用**合成英雄**（按冻结挂点名构造）验证。等真实 GLB 合入后，需要在主控集成线复跑一遍 `v2-w3-s2-fixtures-hero` 和浏览器实证。

## 4. Contract Requests

- None（未改契约、根依赖或锁文件）。
- 建议（非阻塞，非本单写区）：英雄挂上后显示的三语提示 `HERO_MOUNTED_NOTICE` 目前写在 `TokyoV2SandboxViewport.tsx` 里，因为 `hud-messages.ts` 不在本单 `ownedPaths` 内。后续可以把它迁进 `RAIL_3D_HUD_MESSAGES.v2.dioramaPlacard`。

## 5. Open-Source & Honesty Self-Check

- [x] 未提交 API key、token、`.env` 或 `data/raw/`
- [x] 没有编造站点、票价或时刻事实
  - 微件簇的站台侧、偏移和雨棚高度均为**示意**（`V2_PLATFORM_CLUSTER_LAYOUT`，未实测），只有停车点来自沙盘调度。
  - 出发信号机只显示红、绿两种，沙盘中**从不点亮黄灯**。
  - ATOS 在第一份看板到达前显示 W1-S2 的 `demo_schedule`（模式字段如实标注），之后全部换成 `frequency_simulation` 数据。
  - 英雄景箱只绑定一个看板站台（新宿 14 番线 / 涩谷内回）：涩谷景箱内如果同时有外回信号，也会跟随内回状态，这一点需要知晓。
- [x] 合成或推演数据均有防护：英雄 GLB 缺失时界面保持 base-only 诚实提示；车队在 headless 或 404 时保持参数化。
- [x] 英雄提示文案已经过 `fonts:check`：初稿里的「锚」（U+951A）不在子集内，已改用 W2 派单原文的「原点」。

## 6. Resume Instructions

- 不适用（`READY_FOR_MERGE`）。合入后的建议：W2-S1 / W2-S2 合入两条冻结 GLB 后，在集成线复跑 `pnpm --filter @senkiro/rail-3d-scene test`、web 单测和 `p35-3d-v2-cockpit.spec.ts`，并人工确认 `data-hero-state="mounted"`、英雄裁剪盒和挂点装配的实景效果。
