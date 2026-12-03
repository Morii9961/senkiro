# Dispatch Report — P3-S3（Journey Workspace · Atlas Lighting · 3D Rolling Stock）

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p3-journey-vehicles`
- **Base Commit**: `38eb270be6e6c153c33b8c0ff6ce54d8ab076d1e` (`38eb270`)
- **Head Commit (Product Code)**: `8d3b72da8b33c4a1af89b37fbbfcf4a6bec9b928` (`8d3b72d`；包含 R1 全部产品与测试修复，本交接报告更新在其后 1 个 commit，最终 `HEAD` SHA 见交付回复)
- **Worktree**: `E:\Workteree\SENKIRO\p3-journey-vehicles`

---

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
  - 代码写入范围严格限定在：
    - `packages/rolling-stock/**`
    - `apps/web/src/features/journey/**`
    - `apps/web/src/features/vehicles/**`
    - `apps/web/src/features/atlas/journey/**`
    - `apps/web/tests/journey-vehicles/**`
    - 授权京都来源修正：`packages/data-kansai/src/municipalities/index.ts` 与 `packages/data-kansai/tests/municipalities.test.ts`（仅增补 `2022-08-20` 统计局原表来源与 `26107`/`26109` 断言，未改写任何有效起止日期或归属查询算法）
    - 锁文件：`pnpm-lock.yaml`（`pnpm install --prefer-offline` 自动生成，仅新增 `importers['packages/rolling-stock']` 的 +28 行依赖块，未修改根 `package.json` 或 `apps/web/package.json`）
    - 交接报告：`docs/dispatch/reports/p3-journey-vehicles.md`
  - 截图目录 `apps/web/playwright-report/p3-journey-vehicles/` 已由根 `.gitignore` 忽略，`git ls-files apps/web/playwright-report` 返回空，未入库任何 `.png`。
- Output of `git diff --name-only 38eb270...HEAD`（plus `docs/dispatch/reports/p3-journey-vehicles.md`）：
  - `apps/web/src/features/atlas/journey/AtlasJourneyEvidenceCard.tsx`
  - `apps/web/src/features/atlas/journey/AtlasJourneyMap.tsx`
  - `apps/web/src/features/atlas/journey/AtlasJourneyPanel.tsx`
  - `apps/web/src/features/atlas/journey/atlas-journey-layers.ts`
  - `apps/web/src/features/atlas/journey/atlas-journey-messages.ts`
  - `apps/web/src/features/atlas/journey/atlas-journey.module.css`
  - `apps/web/src/features/atlas/journey/index.ts`
  - `apps/web/src/features/journey/JourneyMetricsBar.tsx`
  - `apps/web/src/features/journey/JourneyTimeline.tsx`
  - `apps/web/src/features/journey/JourneyWorkspace.tsx`
  - `apps/web/src/features/journey/ManualRideComposer.tsx`
  - `apps/web/src/features/journey/index.ts`
  - `apps/web/src/features/journey/journey-messages.ts`
  - `apps/web/src/features/journey/journey.module.css`
  - `apps/web/src/features/journey/manual-segment-builder.ts`
  - `apps/web/src/features/vehicles/VehicleDetailPanel.tsx`
  - `apps/web/src/features/vehicles/VehicleGallery.tsx`
  - `apps/web/src/features/vehicles/index.ts`
  - `apps/web/src/features/vehicles/types.ts`
  - `apps/web/src/features/vehicles/vehicles-messages.ts`
  - `apps/web/src/features/vehicles/vehicles.module.css`
  - `apps/web/tests/journey-vehicles/atlas-journey.test.tsx`
  - `apps/web/tests/journey-vehicles/capture.mjs`
  - `apps/web/tests/journey-vehicles/journey-flow.test.tsx`
  - `apps/web/tests/journey-vehicles/journey-test-harness.ts`
  - `apps/web/tests/journey-vehicles/vehicles-catalog.test.tsx`
  - `docs/dispatch/reports/p3-journey-vehicles.md`（本报告提交后纳入 diff）
  - `packages/data-kansai/src/municipalities/index.ts`
  - `packages/data-kansai/tests/municipalities.test.ts`
  - `packages/rolling-stock/package.json`
  - `packages/rolling-stock/preview/index.html`
  - `packages/rolling-stock/preview/main.tsx`
  - `packages/rolling-stock/preview/preview.css`
  - `packages/rolling-stock/scripts/copy-styles.mjs`
  - `packages/rolling-stock/scripts/preview.mjs`
  - `packages/rolling-stock/src/archive-inventory.ts`
  - `packages/rolling-stock/src/builders/index.ts`
  - `packages/rolling-stock/src/builders/primitives.ts`
  - `packages/rolling-stock/src/builders/types.ts`
  - `packages/rolling-stock/src/catalog-entry.ts`
  - `packages/rolling-stock/src/catalog.ts`
  - `packages/rolling-stock/src/glb-cache.ts`
  - `packages/rolling-stock/src/index.ts`
  - `packages/rolling-stock/src/scene/RollingStockSceneController.ts`
  - `packages/rolling-stock/src/types.ts`
  - `packages/rolling-stock/src/ui/RollingStockStage.module.css`
  - `packages/rolling-stock/src/ui/RollingStockStage.module.css.d.ts`
  - `packages/rolling-stock/src/ui/RollingStockStage.tsx`
  - `packages/rolling-stock/tests/archive-inventory.test.ts`
  - `packages/rolling-stock/tests/builders.test.ts`
  - `packages/rolling-stock/tests/controller.test.ts`
  - `packages/rolling-stock/tests/glb-cache.test.ts`
  - `packages/rolling-stock/tsconfig.build.json`
  - `packages/rolling-stock/tsconfig.json`
  - `packages/rolling-stock/vitest.config.ts`
  - `pnpm-lock.yaml`

---

## 2. Milestones Completed

- [x] **S0 (`f524530`)**: 仅使用 `git show` 只读盘点 Lab A (`lab/a-tokyo-atlas-fare`, 3 项)、Lab B (`lab/b-umeda-3d`, 10 项) 共 13 项核心先行资产，并对照 Lab C (`lab/c-shinjuku-3d`) 完成去重；建包 `@senkiro/rolling-stock`。
- [x] **S1 (`d5b185a`)**: 命令式 Three.js 场景控制器 `RollingStockSceneController`、6 系主打车型（JR 223/225/281、京阪 8000、近铁 80000、新干线 N700S）+ 12 系归档车型的三档 LOD 参数化构造器、标准 Khronos glTF 2.0 `.glb` 序列化与惰性缓存（含页面重开 store 命中）、GPU 资源严格 `dispose()` 及无 WebGL 静态 SVG 回退 `RollingStockStage`。
- [x] **S2 (`fd3f667`)**: `apps/web/src/features/journey/**` 实现 `JourneyMetricsBar`（四维双分子/分母：区段数/908、已知营业公里/总已知公里 + 零分母与 `null km` 披露）、键盘可操作 `JourneyTimeline`、`ManualRideComposer`（连续区段勾选、实时反转起终回显、往返/反向、任意起点缺段补录、`itineraryToRideDrafts` 逐段复核，确认车型仅由用户显式勾选，失败保留输入草稿），以及编辑/撤销/删除写回调串联。
- [x] **S3 (`27fde78`)**:
  - 在授权范围 `packages/data-kansai/src/municipalities/index.ts` 与 `tests/municipalities.test.ts` 补入日本统计局 `2025` 国势调查行政区划变更原表 `sk:source:jp:stat-census-2025-municipality-changes`（URL: `https://www.stat.go.jp/data/kokusei/2025/kekka/zuhyou/ap_munis_2025.xlsx`），接入京都南区 (`26107`) 与伏见区 (`26109`) `provenance.sourceIds` 并补全断言，保持 `validFrom` / `validTo` / 查找逻辑原样。
  - 实现 `apps/web/src/features/atlas/journey/**`（严格按 `snapshot.coverage.riddenSegmentIds` 点亮区段、未点亮底图退灰、切换行政区模式后按需调用 `loadKansaiMunicipalityBoundaries()` 懒加载、`travelDate` 判定歧义/过期归属保留 `null` 与原因披露、点击回显区段/行政区证据与统计局原表链接）。
  - 实现解耦的 `apps/web/src/features/vehicles/**`（`VehicleGallery` 与 `VehicleDetailPanel` 接受注入式 `stageComponent`，预览图鉴不会调用任何写入回调，仅显式关联具体乘车记录才会写入确认车型）。
- [x] **S4 (`e2b575e`)**: 搭建 `@senkiro/rolling-stock` 本地预览夹具与 `apps/web/tests/journey-vehicles/capture.mjs`；实跑 Chromium Playwright 拍摄 14 机位 × 深浅双色 = 28 张主截图 + 6 张附加验证截图；针对首轮发现的 8 组右/下边裁切、favicon 404 及 JR 281 / 近铁 80000 / N700S 前风挡突出棱角完成修复并复拍通过，全部 34 张截图经人工视觉检查确认。
- [x] **S5 (本报告)**: 全量实跑各包检查、构建、测试与 Git 边界审计，明确记录 W2 正式接线入口与测试边界区分。

### S0 先行资产逐项登记表（13 核心资产 + Lab C 对照去重）

> 所有路径与历史 ID 均通过只读 `git show <lab-ref>:<path>` 取得，未改动任何 Lab 或工作区外部文件。

| # | 来源 Lab / Ref | 归档路径 | 历史 ID → 规范 Series ID | 来源与许可（Archive Provenance / License） | 复用范围与去重说明 |
| --- | --- | --- | --- | --- | --- |
| 1 | Lab A (`lab/a-tokyo-atlas-fare`) | `labs/a-tokyo-atlas-fare/src/three/rollingstock/builders/e235Builder.ts`<br>`.../assets/jr-east-e235-0-{lead,mid,consist}.glb`<br>`.../domain/specs.ts` | `sk:rolling-stock:jr-east-e235-0` → `sk:vehicle:jp:jr-east-e235-0` | JR East 官网公开资料；SENKIRO Lab 原创程序化 3D/GLB（MIT / CC BY 4.0） | 复用 GLB 序列化架构、LOD 分级思路与已核实车体尺寸；与 Lab C `jr-east:E235` 去重合并 |
| 2 | Lab A (`lab/a-tokyo-atlas-fare`) | `labs/a-tokyo-atlas-fare/src/three/rollingstock/builders/metro1000Builder.ts`<br>`.../assets/tokyo-metro-1000-{lead,mid,consist}.glb`<br>`.../domain/specs.ts` | `sk:rolling-stock:tokyo-metro-1000` → `sk:vehicle:jp:tokyo-metro-1000` | Tokyo Metro 银座线 1000 系公开资料；SENKIRO Lab（MIT / CC BY 4.0） | 复用第三轨受电（无受电弓）涂装配色与尺寸；跨三 Lab 唯一 |
| 3 | Lab A (`lab/a-tokyo-atlas-fare`) | `labs/a-tokyo-atlas-fare/src/three/rollingstock/builders/metro17000Builder.ts`<br>`.../assets/tokyo-metro-17000-{lead,mid,consist}.glb`<br>`.../domain/specs.ts` | `sk:rolling-stock:tokyo-metro-17000` → `sk:vehicle:jp:tokyo-metro-17000` | Tokyo Metro 有乐町/副都心线 17000 系公开资料；SENKIRO Lab（MIT / CC BY 4.0） | 复用涂装、车门节律与尺寸（与 Lab C 10000 系区分保留） |
| 4 | Lab B (`lab/b-umeda-3d`) | `labs/b-umeda-3d/data/manual/vehicles.ts`<br>`.../src/trains/{vehicleGeometry,vehicles}.ts` | `sk:vehicle:jr-323` → `sk:vehicle:jp:jr-west-323` | JR 西日本官网与技术报 PDF；SENKIRO Lab 原创参数化模型（AGPL-3.0-only） | 复用驾驶室倾角比例与大阪环状线橙黑涂装配色 |
| 5 | Lab B (`lab/b-umeda-3d`) | 同上（Lab B 3 文件） | `sk:vehicle:jr-225` → `sk:vehicle:jp:jr-west-225` | JR 西日本 2011/2020/2025 公开资料；SENKIRO Lab（AGPL-3.0-only） | **与 6 系主打交集**：按规范 ID 去重合并并升级为独立三档 LOD 主打构造器 |
| 6 | Lab B (`lab/b-umeda-3d`) | 同上（Lab B 3 文件） | `sk:vehicle:jr-221` → `sk:vehicle:jp:jr-west-221` | JR 西日本公开页面；SENKIRO Lab（AGPL-3.0-only） | 复用白底茶褐带涂装与圆润端面参数，保留为归档条目 |
| 7 | Lab B (`lab/b-umeda-3d`) | 同上（Lab B 3 文件） | `sk:vehicle:jr-321` → `sk:vehicle:jp:jr-west-321` | JR 西日本公开页面；SENKIRO Lab（AGPL-3.0-only） | 复用 4 门通勤轮廓与涂装配色，保留为归档条目 |
| 8 | Lab B (`lab/b-umeda-3d`) | 同上（Lab B 3 文件） | `sk:vehicle:metro-30000` → `sk:vehicle:jp:osaka-metro-30000` | Osaka Metro & JAMETRO 公开资料；SENKIRO Lab（AGPL-3.0-only） | 复用御堂筋线第三轨（无受电弓）与深红腰带涂装 |
| 9 | Lab B (`lab/b-umeda-3d`) | 同上（Lab B 3 文件） | `sk:vehicle:metro-32` → `sk:vehicle:jp:osaka-metro-32` | Osaka Metro & JAMETRO 公开资料；SENKIRO Lab（AGPL-3.0-only） | 复用谷町线紫带与第三轨轮廓，规范 ID 为 `osaka-metro-32` |
| 10 | Lab B (`lab/b-umeda-3d`) | 同上（Lab B 3 文件） | `sk:vehicle:metro-23` → `sk:vehicle:jp:osaka-metro-23` | Osaka Metro & JAMETRO 公开资料；SENKIRO Lab（AGPL-3.0-only） | 复用四桥线蓝带与第三轨轮廓 |
| 11 | Lab B (`lab/b-umeda-3d`) | 同上（Lab B 3 文件） | `sk:vehicle:hankyu-9300` → `sk:vehicle:jp:hankyu-9300` | 阪急电铁官网与安全报告 PDF；SENKIRO Lab（AGPL-3.0-only） | 复用阪急栗色 + 象牙白车顶带及 3 门大窗布局 |
| 12 | Lab B (`lab/b-umeda-3d`) | 同上（Lab B 3 文件） | `sk:vehicle:hankyu-1000` → `sk:vehicle:jp:hankyu-1000` | 阪急电铁官网；SENKIRO Lab（AGPL-3.0-only） | 复用方正先头车轮廓与阪急栗色配色 |
| 13 | Lab B (`lab/b-umeda-3d`) | 同上（Lab B 3 文件） | `sk:vehicle:hanshin-5700` → `sk:vehicle:jp:hanshin-5700` | 阪神电铁 2015/2019 公开 PDF；SENKIRO Lab（AGPL-3.0-only） | 复用 Jet Silver + 阪神蓝端面涂装，保留为归档条目 |

- **Lab C (`lab/c-shinjuku-3d`) 盘点与对账**：包含三层独立资产——① `labs/c-shinjuku-3d/src/trains/parts.ts`（通用车厢/驾驶室/车门程序化基元，非逐车文件）、② `labs/c-shinjuku-3d/data/shinjuku/vehicle_catalog.csv`（7 行覆盖 6 个系列：`jr-east-e233-0` 含 10/12 辆两行，另有 `toei-12-000` 而 `vehicles.ts` 绘制 `12-600`）、③ `labs/c-shinjuku-3d/src/trains/vehicles.ts`（23 条命名首都圈系列 + 1 条 `generic` 回退）。其中仅 `jr-east:E235` 与 Lab A #1 重复，已统一归入 `sk:vehicle:jp:jr-east-e235-0`；Lab C 其余 22 条首都圈系列均未与关西/新干线 6 系主打重合。
- **许可证复用边界**：为保持本包与整个工作区代码许可一致，`packages/rolling-stock` **未直接拷贝** Lab B 的 `AGPL-3.0-only` 源码实现，而是仅参考公开规格尺寸与色值，基于全新的 clean-room Three.js 参数化原语 (`src/builders/primitives.ts`) 重写，并在 `archive-inventory.ts` 与 `catalog.ts` 如实登记原始出处与许可。

### 6 系主打覆盖清单（Wave 1 目标车型）

| 规范 ID (`SkId<'vehicle'>`) | 车系名称 | 模型尺寸性质 | 三角面数（Low / Med / High） |
| --- | --- | --- | --- |
| `sk:vehicle:jp:jr-west-223` | JR西日本 223系 | `verified-dimensions`（20000 × 2950 × 3630 mm） | 204 / 456 / 1212 |
| `sk:vehicle:jp:jr-west-225` | JR西日本 225系 | `verified-dimensions`（20000 × 2950 × 3630 mm） | 204 / 456 / 1212 |
| `sk:vehicle:jp:jr-west-281` | JR西日本 281系（はるか） | `verified-dimensions`（20500 × 2915 × 3550 mm） | 184 / 468 / 1092 |
| `sk:vehicle:jp:keihan-8000` | 京阪電鉄 8000系 | `verified-dimensions`（18700 × 2780 × 4155 mm） | 172 / 470 / 1104 |
| `sk:vehicle:jp:kintetsu-80000` | 近畿日本鉄道 80000系（ひのとり） | `representative`（20720 mm；高/宽按公开未披露处理，`null`） | 140 / 264 / 412 |
| `sk:vehicle:jp:shinkansen-n700s` | 東海道・山陽新幹線 N700S系 | `verified-dimensions`（27350 × 3360 × 3600 mm） | 198 / 378 / 648 |

### W2 集成挂载入口、回调与状态刷新说明

1. **包依赖补充（W2 必做）**：Wave 1 因 `apps/web/package.json` 属 W2 独占路径，`apps/web/src/features/vehicles` 通过结构类型 `VehicleStageComponent` 解耦。W2 接线时只需在 `apps/web/package.json` 增加 `"@senkiro/rolling-stock": "workspace:*"` 并执行一次 `pnpm install`。
2. **Journey 页面挂载 (`apps/web/src/modules/JourneyModule.tsx`)**：
   - 组件入口：`JourneyWorkspace`（导出自 `apps/web/src/features/journey/index.ts`）。
   - 必填回调 `callbacks: JourneyWriteCallbacks` 直接传入 W0/SQLite 层的 `{ confirmRides, editRide, undoRide, deleteRide }`；传入 `onRefresh` 在写库成功后触发 `JourneyAccess.getSnapshot()` 重新水合状态（写库失败时回调抛错或返回拒绝，组件保留输入草稿并在横幅提示错误，不递增指标）。
   - 可选联动：`initialRouteDrafts` 可直接承接 W2 从路线方案结果页调用 `itineraryToRideDrafts()` 生成的 `{ drafts, skipped, travelDate }`；点击「查看车型」可触发 `onInspectVehicle(vehicleSeriesId)` 跳转车辆图鉴选中对应系列。
3. **Vehicles 图鉴挂载（独立标签页或 Journey 子面板）**：
   - 组件入口：`VehicleGallery` / `VehicleDetailPanel`（导出自 `apps/web/src/features/vehicles/index.ts`）。
   - 传入 `catalog={ROLLING_STOCK_CATALOG}`、`stageComponent={RollingStockStage}`、`snapshot`、`trackGraph`、`theme`、`lang`。
   - 显式实乘绑定：`onAssignVehicle={(rideId, vehicleSeriesId) => callbacks.editRide({ rideId, patch: { vehicleSeriesId } }).then(onRefresh)}`；仅浏览画廊或切换 3D 机位/LOD 不触发写入。
   - **GLB OPFS 持久化建议（可选）**：当前 `RollingStockGlbCache` 默认注入内存存储 `MemoryGlbStore`。W2 若需把 `.glb` 二进制长期写入 OPFS，可在 W2 创建满足 `GlbBinaryStore` 接口（`get` / `set` / `has` / `delete`）的 OPFS 适配器后通过 `RollingStockSceneController` 注入，避免 S3 越界改动存储层。
4. **Atlas 点亮与证据页集成 (`apps/web/src/features/atlas/AtlasMapView.tsx` 或专页)**：
   - 独立双图面板入口：`AtlasJourneyPanel`（导出自 `apps/web/src/features/atlas/journey/index.ts`，内置路线点亮与行政区点亮视图、按需触发 `loadKansaiMunicipalityBoundaries()` 懒加载、`AtlasJourneyEvidenceCard` 证据与统计局原表链接）。
   - 若直接复用已有 MapLibre `AtlasMapView`：调用 `computeAtlasLightingState(trackGraph, snapshot, boundaries)` 算出已乘 `segmentId` 与按 `travelDate` 判定的有效行政区集合，再用 `buildAtlasJourneyOverlayPaint(lighting, theme)` 返回的 MapLibre `filter` / `paint` 表达式挂载 `ATLAS_JOURNEY_HALO_LAYER_ID`、`ATLAS_JOURNEY_LIT_LAYER_ID` 与 `ATLAS_JOURNEY_MUNI_FILL_LAYER_ID`。

---

## 3. Verification Results (Real Runs Only)

### 3.1 验证层次说明（组件夹具实测 vs 待 W2 正式接线）
- **已完成实测**：`@senkiro/rolling-stock` 包内构造器/GLB 缓存/Controller 单元测试与预览服务；`@senkiro/data-kansai` 全量校验与测试；`@senkiro/web` 全量 15 个测试文件及基于受控 `JourneySnapshot` / `JourneyAccess` 夹具的 `journey-flow`、`vehicles-catalog`、`atlas-journey` 组件交互测试；Chromium Playwright 真实 WebGL2 3D 与界面双主题多视口截图审查。
- **尚未覆盖（待 W2 完成真实装配后补测）**：`apps/web/src/modules/JourneyModule.tsx` 与真实 OPFS SQLite Worker 的端到端写库刷新；MapLibre 主地图实例内的实时交互叠加；软件光栅回退（SwiftShader/llvmpipe）与 Firefox/WebKit 跨浏览器测试；将 `RollingStockGlbCache` 接入真实 OPFS 存储而非 `MemoryGlbStore`。

### 3.2 实跑命令结果（均在 R1 Product Commit `8d3b72d` 对应代码上实际运行）

- `pnpm --filter @senkiro/rolling-stock check` → Exit `0`（`biome check --error-on-warnings .`: Checked 26 files in 16ms. No fixes applied.）
- `pnpm --filter @senkiro/rolling-stock typecheck` → Exit `0`（`tsc -p tsconfig.json --noEmit`）
- `pnpm --filter @senkiro/rolling-stock build` → Exit `0`（`tsc -p tsconfig.build.json && node scripts/copy-styles.mjs`）
- `pnpm --filter @senkiro/rolling-stock test` → Exit `0`（4 test files / 11 passed: `glb-cache.test.ts` (2), `archive-inventory.test.ts` (4), `builders.test.ts` (3), `controller.test.ts` (2)）
  - 关键实测断言：`serializeObject3DToGlb` 产出合法 `'glTF'` v2 二进制并完整还原三角面数；`MemoryGlbStore` 持久化在新建 `RollingStockGlbCache` 实例模拟重开页面时命中 `'store-hit'` (`builds: 0`, `persistedHits: 1`)；无 WebGL 环境触发 `onWebglUnavailable` 且所有 setter 安全空转；`dispose()` 后 `liveGeometries: 0`, `liveMaterials: 0`, `liveTextures: 0`。
- `pnpm --filter @senkiro/data-kansai check` → Exit `0`（`biome check --error-on-warnings .`: Checked 55 files in 172ms. No fixes applied；R1 未修改该包）
- `pnpm --filter @senkiro/data-kansai typecheck` → Exit `0`（R1 未修改该包）
- `pnpm --filter @senkiro/data-kansai test` → Exit `0`（9 test files / 72 passed，含 `municipalities.test.ts` 6 passed，验证京都南区 `26107`、伏见区 `26109` 在 `2022-08-20` 前后查询行为与统计局来源绑定）
- `pnpm --filter @senkiro/web check` → Exit `0`（`biome check --error-on-warnings .`: Checked 122 files in 44ms. No fixes applied.）
- `pnpm --filter @senkiro/web typecheck` → Exit `0`
- `pnpm --filter @senkiro/web test` → Exit `0`（15 test files / 181 passed，含 S2/S3/R1 测试：`journey-flow.test.tsx` (10), `vehicles-catalog.test.tsx` (2), `atlas-journey.test.tsx` (2)）
- `pnpm --filter @senkiro/web build` → Exit `0`（`vite build`: ✓ 582 modules transformed，built in 860ms）
- `git diff --stat 38eb270...HEAD -- pnpm-lock.yaml` → `pnpm-lock.yaml | 28 ++++++++++++++++++++++++++++`（+28/-0，仅 `@senkiro/rolling-stock`）
- `git log 38eb270..HEAD` → 含 S0–S4 (`f524530`, `d5b185a`, `fd3f667`, `27fde78`, `e2b575e`)、初次报告 `4980bbc` 及 R1 修复 `8d3b72d`，100% 末尾附带 `Co-authored-by: gemini-code-assist[bot]` Trailer。

### 3.3 Playwright 视觉验收记录（14 机位 × 2 主题 = 28 张主图 + 10 张补充图）

- **执行脚本**：`node apps/web/tests/journey-vehicles/capture.mjs`（Exit `0`，产物目录 `apps/web/playwright-report/p3-journey-vehicles/`，已 gitignore）
- **实际渲染后端**：`ANGLE (NVIDIA, NVIDIA GeForce RTX 4080 Laptop GPU (0x000027A0) Direct3D11 vs_5_0 ps_5_0, D3D11)`
- **整批度量汇总**（见 `capture-metrics.json`）：
  - 全部 38 张截图 `consoleErrorCount = 0`，`horizontalOverflow = false`（桌面 `1440/1440`，手机 `390/390`）。
  - 6 系主打与 4 系归档 `showcase` 3D 截图全部 `clipped = false`（投影盒完全落在视口 `[0.26..0.91]` 内）；`09-lod-near-n700s` 为高细节特写机位，刻意放大鼻锥（`cameraDistance: 23.42`, `projectedBounds: minX=0.174..maxX=1.007, maxY=1.063`, `clipped: true`）已在视觉上逐张核对无异常截断。
- **首轮发现并修复复拍记录（`failed/` → `retake/`）**：
  - 首轮曾标记 `18` 项（含 `01`–`06`/`14` 相机距离偏近导致的右/下边缘轻微裁切、`index.html` favicon 404 console error，以及视觉抽检发现的 JR 281 / 近铁 80000 / N700S 斜面前风挡盒体角隅微突）。
  - 修复措施：在 `packages/rolling-stock/preview/index.html` 补 `<link rel="icon" href="data:," />`；在 `RollingStockSceneController.ts` 实现 8 角点投影盒迭代收紧至 `[0.09..0.91]` 并调整 `near` 倍率；在 `builders/index.ts` 为 281/80000/N700S 改用贴合斜坡的 lofted 风挡外壳（`+3.5–4 cm`）。旧问题图已归档至 `failed/`，复拍终版归档于主目录与 `retake/` 并全部人工 `read_file` 复检通过。

| 序号 / 机位 ID | 视口 | 主题 (`light` / `dark`) | 渲染统计 / 核心断言 | 人工视觉检查结论 |
| --- | --- | --- | --- | --- |
| `01-series-jr223` | 1440×900 | 浅 / 深 | High 1212△, 57 draws, 0 err, clipped=false | 同角度 3/4 前侧完整框入；不锈钢灰+JR蓝棕涂装与前贯通门清晰，深色底无吞边 |
| `02-series-jr225` | 1440×900 | 浅 / 深 | High 1212△, 57 draws, 0 err, clipped=false | 与 223 同机位对照；225 系倾斜车头+上置前灯与蓝色车头灯带区分鲜明 |
| `03-series-jr281` | 1440×900 | 浅 / 深 | High 1092△, 43 draws, 0 err, clipped=false | 白色流线车体+天蓝窗带+灰顶；贴合斜坡前风挡平滑无突角 |
| `04-series-keihan8000` | 1440×900 | 浅 / 深 | High 1104△, 48 draws, 0 err, clipped=false | 优雅红+京阪黄带+黑上窗区及金饰条清晰还原 |
| `05-series-kintetsu80000` | 1440×900 | 浅 / 深 | High 412△, 26 draws, 0 err, clipped=false | Hinotori 深金属红主体+黑舱窗+金色棱线清晰，风挡与车鼻贴合自然 |
| `06-series-n700s` | 1440×900 | 浅 / 深 | High 648△, 44 draws, 0 err, clipped=false | 空气动力学鸭嘴鼻锥+N700S 双蓝条纹清晰，全车无裁切 |
| `07-lod-far-n700s` | 1440×900 | 浅 / 深 | `auto -> low` 198△, 14 draws, 61.62m, clipped=false | 远景简化包络轮廓、鼻锥几何级数递减正常 |
| `08-lod-mid-n700s` | 1440×900 | 浅 / 深 | `auto -> medium` 378△, 29 draws, 42.63m, clipped=false | 中景显出侧窗带、转向架裙板与主蓝线 |
| `09-lod-near-n700s` | 1440×900 | 浅 / 深 | `auto -> high` 648△, 44 draws, 23.42m (特写 clipped=true) | 特写聚焦驾驶舱、前灯、双蓝细带与裙板细节；车体右侧按预期延展至画框边缘 |
| `10-atlas-partial-lit` | 1440×900 | 浅 / 深 | DOM/SVG, 0 err, overflow=false | 仅真实已乘 JR 京都线(蓝)与谷町线(紫)高亮，其余线路退灰；点选显示真实 `segmentId` 与 `2.5 km` 证据 |
| `11-atlas-municipality-evidence` | 1440×900 | 浅 / 深 | DOM/SVG, 0 err, overflow=false | 懒加载全 274 关西行政区轮廓；`27127`/`26106`/`27209` 点亮；近铁竹田 `2026-12-02 -> null` (`2022-08-20`截止)与新干线京都 `-> null` 歧义披露与统计局原表链接可见 |
| `12-journey-timeline` | 1440×900 | 浅 / 深 | DOM, 0 err, overflow=false | 四维指标 `3 / 908`、`5.3 / 492.5 km`、`4`、`2 / 2`、`1` 及未计入公里披露；¥580+JR 225 徽章与 ¥0(免费)+未确认车型对比清晰 |
| `13-manual-segment` | 390×844 | 浅 / 深 | DOM, 0 err, overflow=false | 窄屏垂直排版无挤压；手选 `京都駅（JR西日本）→ 桂川` 实时起终回显、方向切换、票价与可选车型下拉均可用 |
| `14-vehicle-detail` | 390×844 | 浅 / 深 | High 412△, 0 err, clipped=false, overflow=false | 窄屏上方 3D Hinotori 无裁切+LOD切换+色板+`未知`宽/高+线路徽章+关联实乘写入控件+近铁官网外链 |

- **附加验证截图 (`checks/`)**：
  - `webgl-fallback-{light,dark}.png`（0 err）：`forceFallback=true` 时显示本地生成 SVG 示意图与诚实无 WebGL 降级文案，双色可读。
  - `archive-{e235-0,metro1000,metro17000,hankyu9300}-light.png`（0 err, clipped=false）：Lab A/B 归档车系正常出图，其中 `metro1000` 正确无受电弓、`hankyu9300` 栗色+象牙顶清晰。
  - `review-drafts-r1-{light,dark}.png` (1440×900) 与 `review-drafts-r1-mobile-{light,dark}.png` (390×844)（R1 新增，0 err, overflow=false）：审阅卡片展示 `#1 阪急岚山线`（`路网推导`、`松尾大社 → 嵐山`）、`#2 合成方案（禁止入个人实乘）` 告警与 `#3 missing-segments` 手动补录按钮及「改用独立手动录入」入口；R1 首次截图发现审阅头部右侧仍显示「用户自述」提示条，已修正为 `reviewDraftsNotice` 并重拍验证通过；同步重拍 `12-journey-timeline` 与 `13-manual-segment` 双主题均 0 err / 0 overflow。

### 3.4 R1 修复记录与反例实证（组件 `confirmRides` / `editRide` 回调实测）

1. **核心缺陷定位与根因修复 (`apps/web/src/features/journey/`)**：
   - `draftsToReviewLegs` 与 `buildReviewedRideLeg`（替换原经 `buildManualRideLeg` 覆盖 `unknown` 的路径）：全程保留每条 `RideDraft` 的 `originStationId`、`destinationStationId`、`provenance`、`validFrom`、`validTo`、`externalIds`、`names` 与 `trainNumber`；新增 `analyzeDirectedDraftSegments` 按旅客起终站逐段步行校验并逐段赋拓扑方向，同时禁止 `provenance.dataNature === 'synthetic'` 进入个人实乘统计（独立与混合批均阻断，独立「手动记录区段」保留）。
   - 修复 `analyzeSegmentSelection` 隐藏双反转缺陷：端点锚定原先依赖输入数组顺序，改为按主线路 `listLineOrderedSegments` / `TrackGraph.segments` 规范排序确定起点，并经 `computeSegmentDirections` 逐段判定 `'forward' | 'reverse'`，解决反序勾选或二次构腿时的双反转退回与混合拓扑漏记问题。
   - 新增 `buildEditedRideLeg` 与 `routeGeometryEdited` 状态：已有记录仅修改 `notes` 等元数据且未修改区段/方向时，完整保留 `id`、`createdAt`、`originStationId`、`destinationStationId`、`segmentIds`、`trainNumber`、`provenance`、`validFrom`、`validTo`、逐段 `direction`、countable `visits` 与行政区证据，仅更新已改字段及 `updatedAt`。
   - 新增 `computeConfirmationContentFingerprint` + `stampConfirmationInput` + `pendingConfirmRef`：单次确认在首次构造时固定 `confirmationKey`、`rideIds`、`createdAt` 与 `updatedAt`；`JourneyWorkspace` 新增异步写回调 `catch` 保底；内容未变时重试原样重放同键同 ID 同时间戳与同事实，内容修改时分配新确认键；任一选中腿校验失败时高亮该腿 `[data-leg-error]` 并整批拦截，0 次写入回调。

2. **组件回调反例实测结果（`tests/journey-vehicles/journey-flow.test.tsx`, 10/10 passed）**：

| # | R1 反例场景 | 真实输入与操作 | `confirmRides` / `editRide` 实际回调载荷验证 |
| --- | --- | --- | --- |
| 1 | 阪急岚山线单段反向草稿 | `draft`: `006010`（松尾大社）→ `005967`（嵐山）, `segmentIds: ['...005967-hankyu-ksj-006010']`, `derived`, `validFrom: '2026-01-01'`, `trainNumber: 'A1205'`, `fare: 170` | `confirmRides` 调用 1 次：`originStationId = ...006010`, `destinationStationId = ...005967`, `segments[0].direction = 'reverse'`, `visits = [boarded@006010, alighted@005967]`, `provenance` 完整保留为 `derived`（非 `unknown`） |
| 2 | 混合拓扑方向三段路径 | 谷町线 `[tmSeg1 (007030→007032), tmSeg2Rev (rokuchome→007032), tmSeg3 (rokuchome→007040)]`；分别走 Route 草稿与 `buildManualRideLeg(..., 'reverse')` | Route 回调 `segments.map(s=>s.direction) = ['forward', 'reverse', 'forward']`, `visits = ['boarded', 'passed_through', 'passed_through', 'alighted']`, `provenance = derived`；手动反向为 `['reverse', 'forward', 'reverse']` 且起终站反转 |
| 3 | 多腿 Route 草稿 | `[leg1: 岚山反向 official, leg2: JR京都线正向 derived]` 点击「确认保存实乘」 | `confirmRides` 1 次提交 2 条独立 leg，分别分配不同 `ride.id`，各自保留 `origin`/`destination`、`['reverse']`/`['forward']` 与 `'official'`/`'derived'` |
| 4 | 合成方案 (`synthetic`) | 纯 `synthetic` 草稿；`[derived, synthetic]` 混合草稿；直接调用 `buildReviewedRideLeg` | 纯合成草稿禁用保存按钮（0 次回调），点「改用独立手动录入」正常切换手动表单；混合批仅保存 `derived` 1 条；直接调用返回 `{ ok: false, reason: 'synthetic-draft' }` |
| 5 | 已有记录仅改备注 | 含 `derived`、`validFrom/To`、`trainNumber: '3456M'`、混合方向 `['forward','reverse','forward']`、`'transferred'` 站与 `municipalities` 的记录点「编辑」仅改 `notes` | `editRide` 回调保留全部未改事实与 `createdAt` 原值，仅 `notes` 与 `updatedAt` 更新 |
| 6 | 写入成功但回执丢失后重试 + 改内容 | `Date.prototype.toISOString` 随调用递增；第 1 次写库后返回 `STORAGE_FAILURE`（及第 2 组抛出 Rejection）后再点确认；另测失败后修改票价 `170→200` | 无修改重试：`recordedPayloads[1]` 与 `[0]` 全字段一致（同 `confirmationKey`、同 `ride.id`、同 `createdAt/updatedAt`），幂等重放成功仅 1 条记录；修改票价后重试：生成全新 `confirmationKey` 与新 `ride.id` |
| 7 | 任一选中腿合法性/拓扑/票价异常 | 第 1 腿合法、第 2 腿勾选且含不存在区段 ID；另一组第 2 腿票价填 `'abc'` | `confirmRides` 均 **0 次调用**，第 2 腿渲染 `[data-leg-error="draft-1"]` 明确提示「第 2 腿」及失败原因，整批阻塞无部分写入 |

---

## 4. Contract Requests (if any)

- `无。`
- 提示 W2：接入 `VehicleGallery` 与 `RollingStockStage` 时，需在 W2 独占的 `apps/web/package.json` 补加 `"@senkiro/rolling-stock": "workspace:*"` 并执行依赖重锁（当前已按 Wave 1 隔离要求保持未改）。

---

## 5. Open-Source & Honesty Self-Check

- [x] No API keys, tokens, `.env` or `data/raw/` committed
- [x] No fabricated station/fare/schedule facts; unknowns use `null`（近铁 80000 车体高/宽、未收录里程、歧义/过期行政区归属、`未知` UI 渲染均保留 `null`）
- [x] Synthetic data / non-valid tickets explicitly guarded（预览夹具仅在 `packages/rolling-stock/preview/` 与 `apps/web/tests/journey-vehicles/` 中用于组件演示与测试，未掺入正式数据包）
- [x] Visual & CLI reports strictly match observed outputs (hardware ANGLE D3D11 GPU rendering explicitly noted alongside untested SwiftShader / cross-browser / real-OPFS scope)

---

## 6. Resume Instructions

- `无待续步骤。` 本任务已完成全部交付与验证，可由主控直接核验并合入。
