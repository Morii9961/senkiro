# 派单书 · P3.5-3D-V2-W3-S2（Wave 2 共享微件、多车系 GLB 编组与双英雄景箱总装接线）

- **单号**：`P3.5-3D-V2-W3-S2`
- **所属波次**：SENKIRO 3D v2 · Wave 3（运行时实景资产总装接线，与 `V2-W2-S1` 新宿 R2、`V2-W2-S2` 涩谷 R2 **100% 写区互斥并行**）
- **指定执行模型**：**Claude Opus 5.5**（或经 Morii 授权由其他非 Codex 模型按实际执行者署名）
- **署名行（唯一允许，正文后空一行）**：
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
- **Base Branch**：`integration/phase-3.5-3d`（已合入 Wave 0 + Wave 1 + `V2-W2-S3` 21 件共享微件/车队 GLB + `V2-W3-S1` V2 总装引擎与双模式控制舱）
- **Target Branch / Worktree**：`feat/p35-3dv2-hero-wiring` · `E:\Workteree\SENKIRO\p35-3dv2-hero-wiring`
- **交接报告**：`docs/dispatch/reports/p35-3dv2-hero-wiring.md`

---

## 1. 目标与核心交付

`V2-W2-S3`（21 件 Blender 5.3.1 动态站台微件、高架与 E235/E233-0/N700S 车队 GLB）和 `V2-W3-S1`（`createTokyoV2SceneEngine()` 预留的 `HeroDioramaLoader` / `SharedFixtureProvider` 槽位）均已合入 `integration/phase-3.5-3d`。本单负责把**真实 Blender 资产全线接活**，同时预接好 `W2-S1` / `W2-S2` 的规范生产路径，使 `W2-S1` & `W2-S2` 合入瞬间零改代码直接全实景起飞：

1. **真实多车系 GLB 编组驱动升级（`packages/rail-3d-scene/src/sim/multi-train-scene-driver.ts`）**：
   - 保持现有参数化 `InstancedMesh` 作为立即可用基线与 404/Headless 降级；
   - 新增非破坏式实车模板注入接口（如 `setSeriesGlbTemplate(series: 'E235-0' | 'E233-0' | 'N700S', template: THREE.Object3D)` 或构建选项），在运行时异步加载 `@senkiro/rail-3d-assets/v2-shared` 登记的 `e233-0-consist.glb`、`n700s-sandbox-consist.glb` 与既有 `e235` GLB 后无缝切换真实编组外观，同时保持 `pickables` 点击跟车、曲线弦对齐与 `GpuResourceRegistry` 10× 回收归零。
2. **动态站台微件与棚下工业管线运行时装配（`packages/rail-3d-scene/src/v2-engine/shared-fixture-provider.ts`）**：
   - 实现 `createV2SharedFixtureProvider()` 对接 `TokyoV2SceneEngineOptions.sharedFixtureProvider`：
   - 消费 `W2-S3` 已合入的 `@senkiro/rail-3d-assets/v2-shared`（`atos-24-full.glb` / `atos-16-full.glb` / `atos-16-3color.glb` / `atos-fpd-lcd.glb`、`timing-display.glb`、`station-clock.glb`、`signal-mast.glb`、`conductor-repeater.glb`、`cable-rack.glb`、`telespi-box.glb`、`stop-button.glb`、`vending-machine.glb`、`trash-bins.glb`、`street-mast.glb`、`luminaire.glb`、`viaduct-yamanote.glb`、`viaduct-ginza.glb`）；
   - **真正运行状态联动（严禁静态摆设）**：
     - 把 `ATOS_window_off` 材质槽替换为 `W1-S2` `AtosDisplayController` 动态 LED 点阵着色器，由 `StationBoardBroadcaster` 驱动日英双语轮播与 `< 250 m` 进站闪烁；
     - 把 `clock_hour` / `clock_minute` / `clock_second` 三针归零枢轴绑定至 V2 引擎连续 `00:00–24:00 JST` 日照时间轴，实现**拖动时间滑块时站台方钟指针真实同步走动**；
     - 把 `signal_lamp_red` / `signal_lamp_green` / `signal_lamp_amber`、`timing_window_off` 与 `repeater_lamp_active` 绑定至当前站台列车状态（发车前切绿、出清回红）；
     - 严格遵循 `GpuResourceRegistry` 全量托管，10× `mount/dispose` 零泄漏。
3. **双英雄景箱通用加载与锚点对齐器（`packages/rail-3d-scene/src/v2-engine/hero-diorama-loader.ts`）**：
   - 实现 `createV2HeroDioramaLoader()` 对接 `TokyoV2SceneEngineOptions.heroDioramaLoader`；
   - **冻结坐标与规范生产路径（100% 匹配 `W2-S1` & `W2-S2`）**：
     - `'shinjuku'` → `assets/glb/v2-hero-shinjuku/shinjuku-hero.glb`，锚点 `SJ-08`：`EPSG:6677 eastM = -12078.538, northM = -33985.805`，GSI 地面高 `groundElevationTpM = 31.4 m`（优先采样 `GsiTokyoTerrainLayer.sampleTerrainElevationTpM`，无瓦片时回退 `31.4 m`）；
     - `'shibuya'` → `assets/glb/v2-hero-shibuya/shibuya-hero.glb`，锚点 `SB-01`：`EPSG:6677 eastM = -12027.085, northM = -37766.120`，GSI 地面高 `groundElevationTpM = 15.2 m`（优先采样地形，回退 `15.2 m`）；
   - 加载成功后：自动按 `TOKYO_CORRIDOR_FRAME` 精确落位至局部坐标（`x = eastM - origin.eastM, z = origin.northM - northM`），扫描并自动激活景箱内的 `ATOS_window_off` / `timing_window_off` / `clock_hour|minute|second` / `signal_lamp_*` 动态槽位，在 `Service_yoke` / `Timing_bracket` / `rack_end` / `luminaire` / `street_mast_*` 空挂点上按需挂载 `W2-S3` 共享微件，并在 `V2` 引擎激活对应的 300 m PLATEAU 英雄裁剪盒；
   - 加载前/GLB 尚未合入（404）时：返回 `null` 触发干净降级，界面继续诚实保持 `plateau_base_only` 零报错零崩溃；一旦 `W2-S1` / `W2-S2` 合入生成这两个 `.glb`，Vite `import.meta.glob` 自动发现并秒级实景呈现。
4. **Web 端懒加载接线与严格 `< 200 KiB` 守卫（`apps/web/src/features/rail-3d/`）**：
   - 新建 `apps/web/src/features/rail-3d/runtime/v2-hero-loaders.ts`，复用 `import.meta.glob('../../../../../../packages/rail-3d-assets/assets/glb/**/*.glb', { eager: true, query: '?url', import: 'default' })` 与 Draco Worker 池（仅在懒加载 `rail-3d` chunk 内导入，绝不泄漏到入口包），把 `createV2HeroDioramaLoader()`、`createV2SharedFixtureProvider()` 与多车系 GLB 模板接入 `TokyoV2SandboxViewport.tsx`；
   - 严守卸载释放 `DRACOLoader` Worker 池、零内存/GPU 泄漏、`dist/assets/*.ts === 0`、`bundle.spec.ts` **8/8 全绿**且入口静包 `< 200 KiB gzip`。

### 严格隔离红线（与 `W2-S1` / `W2-S2` 零冲突）
- **严禁修改** `packages/rail-3d-assets/**`（归 `W2-S1` / `W2-S2` 独占）、`packages/rail-3d-core/**`、`apps/web/tests/e2e/bundle.spec.ts`、`pnpm-lock.yaml`、v1 `packages/rail-3d-scene/src/engine.ts`；
- 不合并、不推送，不改动 `E:\SENKIRO` 或其他工作树。

---

## 2. `ownedPaths`（独占写区）

- `packages/rail-3d-scene/src/v2-engine/hero-diorama-loader.ts`（新建）
- `packages/rail-3d-scene/src/v2-engine/shared-fixture-provider.ts`（新建）
- `packages/rail-3d-scene/src/v2-engine/index.ts`、`packages/rail-3d-scene/src/v2-engine/tokyo-v2-scene-engine.ts`、`packages/rail-3d-scene/src/v2-engine/types.ts`（仅限最小必要扩展，如暴露太阳时间给时钟指针与列车 GLB 模板注入）
- `packages/rail-3d-scene/src/sim/multi-train-scene-driver.ts`（仅限非破坏式多车系 GLB 模板升级）
- `packages/rail-3d-scene/tests/v2-w3-s2-*.test.ts`（新建）
- `apps/web/src/features/rail-3d/runtime/v2-hero-loaders.ts`（新建）
- `apps/web/src/features/rail-3d/TokyoV2SandboxViewport.tsx`
- `apps/web/tests/rail-3d/v2-hero-wiring.test.tsx`（新建）
- `docs/dispatch/reports/p35-3dv2-hero-wiring.md`（标准交接报告）

---

## 3. 原子里程碑（M1 / M2 / M3）

- **M1 · `rail-3d-scene` 双英雄加载器、动态站台微件装配器与多车系 GLB 驱动**：
  - 完成 `hero-diorama-loader.ts`、`shared-fixture-provider.ts`、`multi-train-scene-driver.ts` 升级及 `v2-w3-s2-*.test.ts`（覆盖 SJ-08/SB-01 坐标落位、ATOS/走针时钟/信号动态联动、404 降级、10× 回收归零），跑通 `rail-3d-scene` 单测后提交 M1。
- **M2 · `apps/web` 懒加载 GLB 接线与组件单测**：
  - 完成 `v2-hero-loaders.ts` 与 `TokyoV2SandboxViewport.tsx` 接线，补齐 `v2-hero-wiring.test.tsx`，验证 `fonts:check` 与 `web` 单测通过后提交 M2。
- **M3 · 全仓校验、构建与 4 套 Chromium E2E 回归**：
  - 使用独立 `$env:TURBO_CACHE_DIR` 与 `$env:SENKIRO_E2E_PORT = '27837'` 跑通 `pnpm check`、`pnpm --filter @senkiro/rail-3d-scene test`、`pnpm --filter @senkiro/web test`、`pnpm --filter @senkiro/web run fonts:check`、`pnpm build`（`dist/assets/*.ts === 0`）以及 Chromium E2E（`bundle.spec.ts` + `p35-3d-corridor.spec.ts` + `p35-3d-isolation.spec.ts` + `p35-3d-v2-cockpit.spec.ts`）；
  - 交付 `docs/dispatch/reports/p35-3dv2-hero-wiring.md` 并回交 `READY_FOR_MERGE`。
