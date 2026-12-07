# Dispatch Report — P3.5-R2 · Atlas 镜位恢复的换选边界（mvpr-camera-edge）

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/mvpr-camera-edge`
- **Base Commit**: `ceea48cf2e8e8d9795907629fd977257506a1c38`
- **Head Commit**: 代码与测试提交 `b2399ead9ff82ec5b602910edb92cbb604abac85`（本报告在其上提交，最终完整 HEAD 见文末回执）
- **Integration Target**: `integration/phase-3.5`
- **Model Used**: Gemini 4 Neon

## 0. 开工基线

| 项目 | 实测 |
|---|---|
| 路径 | `E:\Workteree\SENKIRO\mvpr-camera-edge` |
| 分支 / HEAD | `feat/mvpr-camera-edge` @ `ceea48cf2e8e8d9795907629fd977257506a1c38` |
| 集成线 | `integration/phase-3.5` @ `f487f878e87c63f628561a4e48fbbd94b40e8168`（相对派单点 `ceea48c` 仅多 `f487f87` 一笔看板状态更新） |
| 工作区状态 | 干净（`git status --short --branch` 仅输出 `## feat/mvpr-camera-edge`） |
| 依赖安装 | `pnpm install --frozen-lockfile --offline` → Exit `0`（复用 207 包，下载 0，4s，工作区保持干净） |

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- 未改动样式文件、版权框位置、既有 `apps/web/tests/e2e/atlas-camera.spec.ts` 以及 Route 的两处 `AtlasMapView` 调用（`features/route/MapEndpointPicker.tsx`、`modules/RouteMapSurface.tsx`）。
- Output of `git diff --name-only ceea48cf2e8e8d9795907629fd977257506a1c38...HEAD`（含本报告共 5 个文件）：
  - `apps/web/src/features/atlas/AtlasMapView.tsx`
  - `apps/web/src/features/atlas/atlas-store.ts`
  - `apps/web/tests/e2e/atlas-camera-reselect.spec.ts`
  - `apps/web/tests/mvpr-map/atlas-camera.test.tsx`
  - `docs/dispatch/reports/mvpr-camera-edge.md`

## 2. Milestones Completed

- [x] **M1 · 按地区内存记录离开时的选中对象与换选边界判定**：
  - `apps/web/src/features/atlas/atlas-store.ts`：`AtlasCamera` 新增可选 `selection?: AtlasSelection`，随 `cameras[region]` 一并仅保存在内存 Zustand store 中（不写 URL、不写 `localStorage` / `sessionStorage`）；新增纯函数 `normalizeAtlasSelection` 与 `sameAtlasSelection`（按 `stationId`、`complexId`、`lineId` 精确比对，含两者均为空对象的情况）。
  - `apps/web/src/features/atlas/AtlasMapView.tsx`：`reportCamera`（`moveend` 与 `loaded` 后卸载）上报 `center`、`zoom` 与规范化后的当前 `selection`；选中居中 `useEffect` 在 `skipInitialSelectionRef.current` 为真时先清掉标志位，仅当 `sameAtlasSelection(initialCameraRef.current?.selection, currentSelection)` 为真时跳过首次居中，否则继续执行现有 `easeTo` / `fitBounds` 居中规则。不传 `initialCamera` 时行为完全不变；样式与右上角版权框未改动。
- [x] **M2 · 补全单测与新建 E2E 用例**：
  - `apps/web/tests/mvpr-map/atlas-camera.test.tsx`（共 10 项）：覆盖不传 `initialCamera` 行为不变、同线路/同车站/同复合体返回跳过首次居中、换车站/换复合体/换线路/从无选中（`{}` 或省略 `selection`）到有选中时恢复居中、内存存储按地区保存离开选中对象、`AtlasMapLayer` 跨 Route 返回不同 URL 时重新居中。
  - `apps/web/tests/e2e/atlas-camera-reselect.spec.ts`（共 2 项）：覆盖从车站 B（`sk:station:kansai:jr-west-kyoto`）经 SPA 搜索切到车站 A（`sk:station:kansai:jr-west-osaka`）、平移缩小后进入 Route 整页确认卸载、再通过浏览器历史回退到车站 B 时 B 居中入镜且 `zoom >= 13`；以及从车站 A 进 Route 再后退回车站 A 时镜位与离开前一致（中心误差 `< 0.0001°`、缩放误差 `< 0.01`）。
- [x] **M3 · 全仓校验与四配置全量 E2E**：
  - `pnpm check`、`pnpm test`、`pnpm build` 及四配置全量 `pnpm test:e2e`（`SENKIRO_E2E_PORT=27472`）均首跑一次通过（退出码 `0`），未放宽任何超时或断言。

## 3. Verification Results (Real Runs Only)

均在 `E:\Workteree\SENKIRO\mvpr-camera-edge` 的 PowerShell 下执行：

| 命令 | 退出码 | 结果摘要 |
|---|---|---|
| `pnpm install --frozen-lockfile --offline` | `0` | 复用 207 包，下载 0，4s，工作区保持干净 |
| `pnpm --filter @senkiro/web exec vitest run tests/mvpr-map/atlas-camera.test.tsx` | `0` | 定向单测 **10/10** 通过（3.44s） |
| `pnpm check` | `0` | Biome 检查 `634` 文件 0 error / 0 warning；`turbo run typecheck` **14/14** 任务通过 |
| `pnpm build` | `0` | `turbo run build` **14/14** 任务通过（`@senkiro/web` Vite 构建 2.15s） |
| `pnpm test` | `0` | **27/27** 任务、14 个包共 **1146 项**全部通过（`@senkiro/web` 22 文件 **245/245** 实际重跑通过） |
| `$env:SENKIRO_E2E_PORT='27472'; pnpm --filter @senkiro/web exec playwright test tests/e2e/atlas-camera-reselect.spec.ts` | `0` | 定向新 E2E **2/2** 通过（11.9s，console/pageerror 为 0） |
| `$env:SENKIRO_E2E_PORT='27472'; pnpm test:e2e`（**首跑**全量四配置） | `0` | **151/151** 全部通过（11.0m：`chromium` 81、`chromium-software` 12、`firefox` 29、`webkit` 29；含 `atlas-camera-reselect.spec.ts` 2/2）。无需复跑 |

- **复跑记录**：全量四配置 E2E **首跑即 151/151 退出码 `0`**，未触发任何失败或抖动，故**无失败项复跑**。

## 4. Contract Requests

- None.

## 5. Open-Source & Honesty Self-Check

- [x] No API keys, tokens, `.env`, `data/raw/` or screenshots committed
- [x] No fabricated station/fare/schedule facts; E2E uses published Kansai stations `sk:station:kansai:jr-west-osaka` and `sk:station:kansai:jr-west-kyoto`
- [x] Synthetic data / non-valid tickets explicitly guarded (untouched)

## 6. 已测与未测

- **已测**：
  - `AtlasMapView` / `atlas-store` 不传 `initialCamera` 不变、同对象（站/复合体/线）返回跳过首次居中、换选（换站/换复合体/换线/无选中→有选中）重新居中的单测（10 项，含 `AtlasMapLayer` 挂载/卸载集成）。
  - 真实生产构建下 `atlas-camera-reselect.spec.ts` 2 项 E2E（离开车站 A 进 Route 后历史回退到车站 B 居中且 `zoom >= 13`；历史回退到同一车站 A 镜位误差 `< 0.0001°` / `< 0.01`）。
  - 全仓 `pnpm check`（634 文件 + 14/14 typecheck）、`pnpm build`（14/14）、`pnpm test`（27/27 任务 1146 项）、四配置全量 E2E 首跑 151/151（`chromium` / `chromium-software` / `firefox` / `webkit`）。
- **未测**：
  - 实体手机硬件、系统软键盘与 Expo WebView 原生容器。
  - Route 内两处 `AtlasMapView`（`MapEndpointPicker.tsx`、`RouteMapSurface.tsx`）本单按派单不改动，未传 `initialCamera`，由既有 Route E2E 覆盖。

## 7. 回执（P3.5-R2）

- **状态**：`READY_FOR_MERGE`
- **分支**：`feat/mvpr-camera-edge`
- **Base Commit**：`ceea48cf2e8e8d9795907629fd977257506a1c38`
- **提交**（均正文后空一行，只署 `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`）：
  - `b2399ead9ff82ec5b602910edb92cbb604abac85`：P3.5-R2 镜位恢复换选边界逻辑、单测与 `atlas-camera-reselect.spec.ts`
  - 本报告提交：`docs/dispatch/reports/mvpr-camera-edge.md`（见合并回执中的最终完整 HEAD）
