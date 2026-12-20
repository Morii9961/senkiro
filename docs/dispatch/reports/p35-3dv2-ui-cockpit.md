# Dispatch Report — P3.5-3D-V2-W3-S1（V2 东京 3D 场景总装 + Exhibition Timetable 双模式控制舱 + `< 200 KiB` 守卫）

- **Status**: `READY_FOR_MERGE`（不合并、不推送，交主控核验）
- **Branch**: `feat/p35-3dv2-ui-cockpit`（Base：`integration/phase-3.5-3d`）
- **Worktree**: `E:\Workteree\SENKIRO\p35-3dv2-ui-cockpit`
- **Base Commit**: `2511c648b66277e7aee8a4a717d4803c4d29e46e`（开工时工作区干净）
- **Head Commit**: 代码最后一笔 `850f7505a6bf4fb1bdab0d373b3a25d6f7c41c14`；随后仅提交本报告，最终 HEAD 以回交消息为准
- **Model Used**: Google Gemini（第 1 步核对到非原派单指定 Claude Opus 5.5 后已停下报备，经 Morii 明确授权由当前 Gemini 模型承接并按全局规程第 5 条如实署名）

| 提交 | 内容 | 共同作者行 |
| --- | --- | --- |
| `78e3e2451f119fbd3c85dff310d1de7e78666bf5` | M1：`untrackAndDisposeMaterial` + `@senkiro/rail-3d-scene/v2-engine` 总装引擎 + 10× 回收归零单测 | `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>` |
| `fab56c0af4098bf06e6a53dd56042e05bff787b1` | M2：Exhibition Timetable 零圆角双模式控制舱、关东懒加载入口、8 枢纽飞跃、连续日照、跟车展签、足迹夜景、归因抽屉、CJK 子集同步与组件单测 | 同上 |
| `850f7505a6bf4fb1bdab0d373b3a25d6f7c41c14` | M3：`p35-3d-v2-cockpit.spec.ts` Chromium E2E、1 分钟连续日照步长与移动端/深色视觉打磨 | 同上 |

每笔提交后均用 `git log -1 --format='%(trailers)'` 逐笔核对，仅含上述唯一实际执行者共同作者行。

---

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- 未修改 `packages/rail-3d-assets/**`、`packages/rail-3d-core/**`、`packages/rolling-stock/**`、`apps/web/tests/e2e/bundle.spec.ts`、`pnpm-lock.yaml`、`packages/rail-3d-scene/src/engine.ts`。
- `git diff --name-only 2511c648b66277e7aee8a4a717d4803c4d29e46e...HEAD`（含本报告共 36 个文件）：
  - `docs/dispatch/reports/p35-3dv2-ui-cockpit.md`
  - `packages/rail-3d-scene/package.json`（仅增 `./v2-engine` 导出）
  - `packages/rail-3d-scene/src/gpu/lifecycle.ts`（仅增 `untrackAndDisposeMaterial`）
  - `packages/rail-3d-scene/src/v2-engine/index.ts`
  - `packages/rail-3d-scene/src/v2-engine/solar-time.ts`
  - `packages/rail-3d-scene/src/v2-engine/tokyo-v2-scene-engine.ts`
  - `packages/rail-3d-scene/src/v2-engine/types.ts`
  - `packages/rail-3d-scene/tests/v2-w3-s1-engine.test.ts`
  - `apps/web/src/features/atlas/AtlasEncyclopedia.tsx`
  - `apps/web/src/shell/AppShell.tsx`
  - `apps/web/src/features/rail-3d/Rail3dAttributionDrawer.tsx`
  - `apps/web/src/features/rail-3d/Rail3dOverlayView.tsx`
  - `apps/web/src/features/rail-3d/Rail3dViewport.module.css`
  - `apps/web/src/features/rail-3d/Rail3dViewport.tsx`
  - `apps/web/src/features/rail-3d/StationLiveBoardCard.tsx`
  - `apps/web/src/features/rail-3d/TokyoSandboxEntry.module.css`
  - `apps/web/src/features/rail-3d/TokyoSandboxEntry.tsx`
  - `apps/web/src/features/rail-3d/TokyoV2SandboxViewport.tsx`
  - `apps/web/src/features/rail-3d/coverage-ids.ts`
  - `apps/web/src/features/rail-3d/coverage.ts`
  - `apps/web/src/features/rail-3d/entry-messages.ts`
  - `apps/web/src/features/rail-3d/runtime/hud-messages.ts`
  - `apps/web/src/features/rail-3d/runtime/v2-sandbox-runtime.ts`
  - `apps/web/src/assets/fonts/fonts-cjk.css`
  - `apps/web/src/assets/fonts/manifest.json`
  - `apps/web/src/assets/fonts/*.woff2`（9 个 CJK 子集，由 `fonts:subset` 生成以覆盖新增 45 个 CJK 字符）
  - `apps/web/tests/rail-3d/v2-cockpit.test.tsx`
  - `apps/web/tests/e2e/p35-3d-v2-cockpit.spec.ts`

---

## 2. Milestones Completed

- [x] **M1 · V2 东京 3D 场景总装引擎（`packages/rail-3d-scene/src/v2-engine/**` + `lifecycle.ts`）**：
  - 在 `GpuResourceRegistry` 补齐 `untrackAndDisposeMaterial`；
  - 新建 `createTokyoV2SceneEngine()` 并通过 `./v2-engine` 导出（v1 `createRailSceneEngine` 与现有走廊/隔离路径零改动）；
  - 完整串联 `TokyoPlateauCityLayer` + `GsiTokyoTerrainLayer`（注入真实防穿地高程采样）+ `V2PostFxPipeline`（N8AO / 选择性 HDR Bloom / AgX / compat 降级）+ `PhysicalSkyAndHdriRig`（连续 00:00–24:00 JST 日照）+ `AtosDisplayController`（由 `StationBoardBroadcaster` 驱动）+ `FreeCameraRig`（`sandbox_orbit` ⇄ `diorama_free` + 8 枢纽飞跃 + 点击跟车）+ `MultiTrainSceneDriver` + `FootprintNightGlowLayer`；
  - 预留可插拔 Wave 2 槽位 `HeroDioramaLoader` / `SharedFixtureProvider`：未接入前诚实标示 `plateau_base_only` 并保持 PLATEAU 英雄裁剪盒关闭，接入后自动挂载并开启对应裁剪盒，加载失败自动降级不崩；
  - 10× `mount()`/`step()`/`dispose()` 循环后全部 7 项 GPU/DOM/Job 计数严格归零。
- [x] **M2 · Exhibition Timetable 零圆角双模式 3D 控制舱（`apps/web/src/features/rail-3d/**`）**：
  - 在关东 Atlas 通过 `React.lazy` / `lazyWithPreload` 接入零侵入「进入东京 3D 沙盘」入口（入口静态 chunk **184.0 KiB gzip**，远低于 200 KiB 预算，零 `three`/`3d-tiles-renderer`/`postprocessing`/`n8ao` 泄漏）；
  - 实现模式 ①「东京都心 3D 沙盘」（8 枢纽飞跃、点击/按钮跟车与跟车展签、只读本地 SQLite 实乘东京足迹夜景发光开关）与模式 ②「景箱 / 走廊精览」（完整保留新大久保→新宿 14 番线走廊、双向站内 3D 切换与精确 Atlas 返回快照，同时提供新宿/涩谷 V2 自由环顾景箱与 5 机位切换、实时 `StationLiveBoardSnapshot` 展签）；
  - 实装 1 分钟精度连续 `00:00–24:00 JST` 日照滑块 + 四时段快切、更新归因抽屉（7 区 PLATEAU 2025 / GSI 5m/10m DEM / Poly Haven CC0 / 山手缺 7 站与 3 段两点直线弦透明披露）、三语明暗独立 0px 直角 HUD 与双端零横向溢出；
  - 同步运行 `fonts:subset` 并验证 `fonts:check` 100% 覆盖（1893 CJK 字符，16 个 `.woff2` 文件总计 2.95 MiB）。
- [x] **M3 · 全仓检查、构建、4 套 Chromium E2E 与仓外实拍目视自检**：
  - 补齐 `v2-w3-s1-engine.test.ts`、`v2-cockpit.test.tsx` 与 `p35-3d-v2-cockpit.spec.ts`；
  - 全量跑通 `pnpm check`、双包 Vitest、`fonts:check`、`pnpm build` 与独占端口 `27835` 下全部 4 套 Chromium E2E（24/24 全绿）；
  - 仓外实拍 10 张 1440×900 & 390×844 明/暗截图并逐张目视核看，对发现的 3 项移动端/深色细节（390px 8 枢纽换行、移动端归因抽屉贴边全幅、深色抽屉元数据标签对比度）立即修复并复拍复核全部 PASS。

---

## 3. Verification Results (Real Runs Only)

环境变量：
- `$env:TURBO_CACHE_DIR = 'E:\Workteree\SENKIRO\p35-3dv2-ui-cockpit\.turbo\p35-3dv2-ui-cockpit-cache'`
- `$env:SENKIRO_E2E_PORT = '27835'`

| 命令 | 退出码 | 实测摘要 |
| --- | --- | --- |
| `pnpm check` | `0` | Biome check 953 files 0 errors / 0 warnings；Turbo typecheck 20/20 packages PASS |
| `pnpm --filter @senkiro/rail-3d-scene test` | `0` | 13 test files, 78/78 tests PASS（含 10× mount/dispose 精确归零、GSI DEM 防穿地、Wave 2 槽位、断网降级） |
| `pnpm --filter @senkiro/web test` | `0` | 33 test files, 351/351 tests PASS（含 `v2-cockpit.test.tsx`） |
| `pnpm --filter @senkiro/web run fonts:check` | `0` | `fonts:check OK (9 subsets, 1893 CJK codepoints covered 100%)` |
| `pnpm build` | `0` | 20/20 packages built；`apps/web/dist/assets/*.ts` 数量为 **`0`** |
| `pnpm exec playwright test tests/e2e/bundle.spec.ts tests/e2e/p35-3d-corridor.spec.ts tests/e2e/p35-3d-isolation.spec.ts tests/e2e/p35-3d-v2-cockpit.spec.ts --project=chromium` | `0` | **24/24 PASS**：`bundle.spec.ts` **8/8**（入口 + static chunks **`184.0 kB gzip`** `< 200 KiB`）、`p35-3d-corridor.spec.ts` **7/7**、`p35-3d-isolation.spec.ts` **7/7**、`p35-3d-v2-cockpit.spec.ts` **2/2** |

### 仓外实拍截图索引（全部逐张目视核看 PASS）

目录：`E:\Workteree\SENKIRO-evidence\2026-12-20\p35-3dv2-ui-cockpit\`

1. `desktop-1440-light-sandbox.png` — 1440×900 / zh-CN / 浅色白纸黑墨 / 东京都心 3D 沙盘 / 17:27 蓝调 + 跟车展签 + 发车标
2. `desktop-1440-light-diorama.png` — 1440×900 / zh-CN / 浅色 / 新宿 JY17 14 番线景箱（自由环顾）+ 5 机位 + 站内导览 CTA
3. `desktop-1440-light-attribution.png` — 1440×900 / zh-CN / 浅色 / 归因抽屉（7 区 PLATEAU 2025 / GSI DEM / Poly Haven CC0 / 山手缺 7 站与 3 段直线弦）
4. `desktop-1440-dark-sandbox.png` — 1440×900 / zh-CN / 深色鉄紺 / 沙盘 19:30 夜景 + 足迹夜景发光（3 区间点亮）
5. `desktop-1440-dark-diorama.png` — 1440×900 / zh-CN / 深色鉄紺 / 新宿景箱 12:00 正午（验证深色 HUD 与 3D 正午亮景严格独立）
6. `desktop-1440-dark-attribution.png` — 1440×900 / zh-CN / 深色鉄紺 / 归因抽屉（已提亮元数据标签对比度）
7. `mobile-390-light-sandbox.png` — 390×844 / ja / 浅色 / 沙盘（8 枢纽换行完整可见、零横向溢出）
8. `mobile-390-light-diorama.png` — 390×844 / ja / 浅色 / 新宿景箱（5 机位与通栏站内导览 CTA 清晰、零横向溢出）
9. `mobile-390-dark-sandbox.png` — 390×844 / en / 深色鉄紺 / 沙盘 19:30 Night（英文 8 枢纽换行完整可见、零横向溢出）
10. `mobile-390-dark-attribution.png` — 390×844 / en / 深色鉄紺 / 移动端全幅贴边归因抽屉（零边缘缝隙透出、零横向溢出）

### 未测边界（诚实披露）
- Playwright E2E 对外部 `assets.cms.plateau.reearth.io` 与 `cyberjapandata.gsi.go.jp` 使用了同源 CORS 桩响应以保证离线/受限网络下确定性 0 控制台报错；真实在线公网 60 URL 大规模流式帧率压测待真机联调（W1-S1 已做真实网络协议验证）。
- Wave 2 英雄精模（W2-S1 新宿 R1、W2-S2 涩谷 R1）与共享铁道件（W2-S3）尚未合流，当前通过 `HeroDioramaLoader` / `SharedFixtureProvider` 槽位单测模拟验证热插拔与降级，界面诚实标示「PLATEAU 2025 实景底座 + 既有机位（精模待 Wave 2 接入）」。
- 仅运行 `--project=chromium`（按派单要求），未运行 `firefox` / `webkit` / `chromium-software` 专项。

---

## 4. Contract Requests

- None.

---

## 5. Open-Source & Honesty Self-Check

- [x] No API keys, tokens, `.env` or `data/raw/` committed
- [x] No fabricated station/fare/schedule facts; unknowns use `null` (`railTopElevationM = null`, `trackNumber = null` on unverified Shibuya platforms, Yamanote 7 missing stations & 3 straight chords explicitly disclosed)
- [x] Synthetic data / non-valid tickets explicitly guarded (`scheduleMode = 'frequency_simulation'`, `doorSyncAllowed = false`, read-only SQLite footprint query never writes rides)
