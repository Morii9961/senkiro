# 派单书 · P3.5-3D-V2-W3-S1（V2 东京 3D 场景总装 + Exhibition Timetable 双模式控制舱 + `< 200 KiB` 守卫）

- **单号**：`P3.5-3D-V2-W3-S1`
- **所属波次**：SENKIRO 3D v2 · Wave 3（场景总装与前端交互探索舱，与 `W2-S3` 写区 100% 互斥并行）
- **指定执行模型**：**Claude Opus 5.5**
- **署名行（唯一允许，正文后空一行）**：
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
- **Base Branch**：`integration/phase-3.5-3d`（已含 Wave 0 + Wave 1 全部合流：`W1-S1` PLATEAU/GSI 地形、`W1-S2` PBR/ATOS Shader/N8AO/Bloom/Sky、`W1-S3` 自由相机/多车运行/站台状态机/足迹夜景发光）
- **Target Branch / Worktree**：`feat/p35-3dv2-ui-cockpit` · `E:\Workteree\SENKIRO\p35-3dv2-ui-cockpit`
- **交接报告**：`docs/dispatch/reports/p35-3dv2-ui-cockpit.md`

---

## 1. 目标与核心体验

将 Wave 1 刚刚合齐的三大硬核引擎子系统（`S1` 真东京 7 区 PLATEAU 2025 + GSI 5 m 地形、`S2` CC0 PBR + 4 档 ATOS LED 点阵 Shader + N8AO / HDR Bloom / 物理大气天空、`S3` 自由 3D 轨道与环顾相机 + 清理尖刺多车运行 + 站台动态状态机 + SQLite 足迹夜景光带）总装为**真正可交互的 SENKIRO 3D v2 双模式体验**，并打造符合 `DESIGN.md` 零圆角展签风格的 **Exhibition Timetable 3D 控制舱**：

1. **V2 东京 3D 场景总装引擎（`packages/rail-3d-scene/src/v2-engine/**`）**：
   - 在 `packages/rail-3d-scene/src/gpu/lifecycle.ts` 补齐 `untrackAndDisposeMaterial`（落实你在 `W1-S3` 提出的非阻塞契约建议），统一托管 `S1 + S2 + S3` 全量 GPU 资源，严格保证 10× `mount()`/`dispose()` 零泄漏归零。
   - 新建 `createTokyoV2SceneEngine()`（经 `@senkiro/rail-3d-scene/v2-engine` 导出，**保持 v1 `createRailSceneEngine` 及既有 `p35-3d-corridor` / `p35-3d-isolation` E2E 零回归**）：
     - 串联 **`TokyoPlateauCityLayer`**（真 PLATEAU 7 区 60 URL CORS 直连流式 + 英雄景箱裁剪盒 + 四时段城市着色器，支持断网/测试下干净降级）与 **`GsiTokyoTerrainLayer`**（向 `FreeCameraRig` 注入 `sampleTerrainElevationTpM` 真实防穿地）；
     - 串联 **`V2PostFxPipeline`**（`N8AO` + 选择性 `HDR Bloom` + `AgX` + `compat` 降级）与 **`PhysicalSkyAndHdriRig`**（连续时间轴 `00:00–24:00` 太阳高度角平滑驱动天空、HDRI 反射、夜窗发光与足迹光带增益）；
     - 串联 **`FreeCameraRig`**（`sandbox_orbit` 宏观东京自由轨道 ⇄ `diorama_free` 近景自由环顾 + 8 大枢纽平滑飞跃 + 点击列车跟车）、**`MultiTrainSceneDriver`**（清洗后山手环 + 中央快速多车同步运行）、**`StationBoardBroadcaster`**（驱动 `W1-S2` ATOS LED 点阵状态）与 **`FootprintNightGlowLayer`**（消费用户本地 SQLite 实乘东京区间，蓝调/夜景自动点亮）；
     - **预留清晰可插拔的 Wave 2 资产挂载槽位（`HeroDioramaLoader` / `SharedFixtureProvider`）**：待 Morii 签收 `W2-S1`（新宿 R1）/`W2-S2`（涩谷 R1）与 `W2-S3` 共享件合入后零改动即插即用（未接入前进入新宿/涩谷景箱模式清晰标明“PLATEAU 实景底座 + 既有机位/等待精模接入”，绝不虚构）。
2. **Exhibition Timetable 零圆角双模式 3D 控制舱（`apps/web/src/features/rail-3d/**`）**：
   - **双模式无缝切换**：
     - **模式 ①「东京都心 3D 活铁道沙盘（Tokyo Core Sandbox）」**：自由 3D 轨道浏览东京 7 区真建筑群、山手/中央多车运行、**一键飞跃 8 大核心枢纽**（新宿/涩谷/东京/秋叶原/上野/池袋/原宿/品川）、点击任意运行列车跟车并弹出精炼车次/编组展签、实时叠加用户本地 SQLite 实乘东京足迹夜景发光开关；
     - **模式 ②「英雄景箱 / 走廊精览（Diorama / Corridor）」**：完整保留既有新大久保 → 新宿 14 番线走廊、双向站内 3D 切换（`StationExplorer`）与精确 Atlas 返回快照，同时**全面解锁自由环绕/站台自由转头**，并在 HUD 接入实时 `StationLiveBoardSnapshot` 展签（明确标注频次推演、轨顶未实测、门同步关闭）。
   - **连续日照时间滑块 + 四时段快捷按钮**：在 HUD 提供 `00:00–24:00` 连续时间轴滑块与「正午 / 落日 / 蓝调 / 夜景」四键快切，流畅观察天空散射、夜窗亮灯与足迹发光带动态渐变；
   - **诚实来源与归因抽屉更新**：补全 7 区 PLATEAU 2025（国土交通省）、GSI 5m/10m DEM、Poly Haven CC0 PBR/HDRI 与山手缺 7 站/3 段直线弦的透明披露；
   - **零圆角展签视觉与明暗独立**：严守 `DESIGN.md` 0px 直角、中/日/英三语完整（复跑 `fonts:check` 0 缺字；如新增少量字符按规程运行 `fonts:subset`）、1440×900 与 390×844 双端零横向溢出、随时可见退出按钮与 `Esc` 快捷键。
   - **入口进入点与 `< 200 KiB gzip` 铁律**：
     - 在关东 Atlas 视角提供一个轻量、零侵入的「进入东京 3D 沙盘」入口（延续 `W0-S2` 确立的懒加载拆分架构，**绝不把 `three`、`3d-tiles-renderer`、`postprocessing`、`n8ao` 或任何 V2 引擎代码带入入口 chunk**），确保 `bundle.spec.ts` **8/8 全绿**且入口静包继续严格 `< 200 KiB gzip`（目标维持在 `≤ 190 KiB`）！
3. **单测、生产构建、Playwright E2E 与双端明暗实拍自检**：
   - 新增 `packages/rail-3d-scene/tests/v2-w3-s1-*.test.ts`（V2 总装引擎 10× 回收归零、模式切换、连续日照联动、足迹发光接入、断网降级）；
   - 新增 `apps/web/tests/rail-3d/v2-cockpit.test.tsx` 与 `apps/web/tests/e2e/p35-3d-v2-cockpit.spec.ts`（真实 `vite preview` 覆盖：进入东京都心 3D 沙盘、8 枢纽飞跃、连续时间滑块、沙盘 ⇄ 走廊/景箱 ⇄ 新宿站内 ⇄ Atlas 精确往返、三语与明暗、1440×900 & 390×844 零横向溢出、0 控制台错误、0 `.ts` Worker）；
   - 保持既有 `bundle.spec.ts`、`p35-3d-corridor.spec.ts`、`p35-3d-isolation.spec.ts` 100% 全绿；
   - 在仓库外目录 `E:\Workteree\SENKIRO-evidence\2026-12-20\p35-3dv2-ui-cockpit\` 输出 1440×900 & 390×844 × 明/暗 × 沙盘/景箱/归因抽屉关键截图并逐张打开目视核看。

### 严格隔离边界（与 `W2-S3` 并行零冲突）
- **严禁修改** `packages/rail-3d-assets/**`（归 `W2-S3` 独占）、`packages/rail-3d-core/**`、`packages/rolling-stock/**`、`bundle.spec.ts` 预算阈值、`pnpm-lock.yaml`（零新增外部 npm 依赖）；
- **严禁**改动 `E:\SENKIRO`、`integration-phase-3.5` 或 7 棵未合入的 Astra 先行树；不合并、不推送。

---

## 2. `ownedPaths`（独占写区）

- `packages/rail-3d-scene/src/gpu/lifecycle.ts`（仅补充 `untrackAndDisposeMaterial`）
- `packages/rail-3d-scene/src/v2-engine/**`（新建：V2 东京 3D 总装引擎、模式控制器与可插拔 Wave 2 资产槽位）
- `packages/rail-3d-scene/package.json`（仅允许新增 `./v2-engine` subpath export；不加外部依赖）
- `packages/rail-3d-scene/tests/v2-w3-s1-*.test.ts`（新建）
- `apps/web/src/features/rail-3d/**`（升级双模式 3D 控制舱、连续日照滑块、8 枢纽飞跃、足迹夜景联动、归因抽屉与懒加载入口）
- `apps/web/src/features/atlas/AtlasEncyclopedia.tsx`、`apps/web/src/shell/AppShell.tsx`、`apps/web/src/shell/HubPanel.tsx`（仅限最小必要的东京 3D 沙盘入口与状态透传，严禁破坏入口 `< 200 KiB` 预算）
- `apps/web/src/assets/fonts/**`（仅在 `fonts:check` 提示缺字时执行 `fonts:subset` 同步更新）
- `apps/web/tests/rail-3d/**`、`apps/web/tests/e2e/p35-3d-v2-cockpit.spec.ts`（新建）
- `docs/dispatch/reports/p35-3dv2-ui-cockpit.md`（标准交接报告）

---

## 3. 原子里程碑（M1 / M2 / M3）

- **M1 · V2 东京 3D 总装引擎（`rail-3d-scene/src/v2-engine`）**：
  - 补齐 `untrackAndDisposeMaterial`，串联 `S1 + S2 + S3` 为 `createTokyoV2SceneEngine()`，支持 `sandbox` / `diorama` 双模式、连续时间轴、足迹发光与可插拔 Wave 2 槽位，跑通 `rail-3d-scene` 全部单测后提交 M1。
- **M2 · Exhibition Timetable 零圆角双模式 3D 控制舱（`apps/web/src/features/rail-3d`）**：
  - 实装三语控制舱、8 枢纽飞跃条、连续日照滑块、列车跟车展签、本地 SQLite 足迹发光开关、更新后归因抽屉与关东入口，验证 `fonts:check` 100% 与入口 `< 200 KiB gzip` 后提交 M2。
- **M3 · 全仓构建、Chromium E2E、仓外双端明暗实拍与交接**：
  - 跑通 `pnpm check`、`pnpm --filter @senkiro/rail-3d-scene test`、`pnpm --filter @senkiro/web test`、`pnpm build`（确认 `dist/assets/*.ts` 仍为 0）；
  - 在 `apps/web`（独立端口 `$env:SENKIRO_E2E_PORT = '27835'`）跑通 `bundle.spec.ts`、`p35-3d-corridor.spec.ts`、`p35-3d-isolation.spec.ts` 与新增 `p35-3d-v2-cockpit.spec.ts`（`--project=chromium`）；
  - 仓外实拍 1440×900 & 390×844 明暗截图逐张核看，交付 `docs/dispatch/reports/p35-3dv2-ui-cockpit.md` 并回交 `READY_FOR_MERGE`。
