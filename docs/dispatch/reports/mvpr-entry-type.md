# Dispatch Report — P3.5-F2 · 录入起点类型可选（mvpr-entry-type）

- **Session ID**: `P3.5-F2`
- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/mvpr-entry-type`
- **Base Commit**: `550b884bcb1d592ad5c2470c830674005c4e3356`
- **Head Commit**: 代码与测试末笔 `2b3ae669fcaf62741973b30b518333b284490810`；本报告提交在其上（完整 HEAD 见文末回执）
- **Model Used**: `Gemini 4 Neon`（依据 `HANDOFF_PROTOCOL.md §2 第 5 条`，全部提交仅署 Gemini 共同作者行）
- **集成目标**: `integration/phase-3.5`（合并与推送由总控负责）

---

## 0. 开工基线

| 项目 | 实测基线 |
|---|---|
| 工作树路径 | `E:\Workteree\SENKIRO\mvpr-entry-type`（`git rev-parse --show-toplevel` 返回 `E:/Workteree/SENKIRO/mvpr-entry-type`） |
| 分支 / Base HEAD | `feat/mvpr-entry-type` @ `550b884bcb1d592ad5c2470c830674005c4e3356` |
| 工作区状态 | 开工时干净（`git status --short --branch` 仅 `## feat/mvpr-entry-type`） |
| `pnpm install` | 退出码 `0`（复用 201 包，零下载，`pnpm-lock.yaml` 无改动，安装后工作区仍干净） |
| 集成线参照 | `E:\SENKIRO\worktrees\integration-phase-3.5`（`integration/phase-3.5`）@ `e3c36344aba39b10a5caf0d670cce7e28581bf06`（相对 Base 仅含总控 `workflow-atlas` 状态更新，未并入业务改动） |

---

## 1. Owned Paths Check

- 全部改动严格落在派单 `ownedPaths` 内：`YES`
- 未改动任何 CSS / 样式文件，未改动 `JourneyWorkspace.tsx`、`packages/**`、`pnpm-lock.yaml` 或任何写区外文件。
- 全仓检索 `RideEntryStart` 及在 `apps/web/src/features/journey` 检索 `as unknown as`：已无任何针对 `RideEntryStart` 的 `as unknown as` 强转。
- `git diff --name-only 550b884bcb1d592ad5c2470c830674005c4e3356...HEAD`（代码与测试 3 文件 + 本报告共 4 文件）：
  - `apps/web/src/features/journey/ride-entry-composer.tsx`
  - `apps/web/src/features/journey/WebJourneyViews.tsx`
  - `apps/web/tests/mvpr-journey/ride-entry.test.tsx`
  - `docs/dispatch/reports/mvpr-entry-type.md`
- `git diff --check 550b884bcb1d592ad5c2470c830674005c4e3356...HEAD`：退出码 `0`（无输出）。

---

## 2. 改动说明（强转前后类型、改动行、新增单测名）

### 2.1 类型与强转删除

| 文件 | 改动行 | 改动前 | 改动后 |
|---|---|---|---|
| `apps/web/src/features/journey/ride-entry-composer.tsx` | L33–36（改动 L35） | `readonly originStationId: StationId;`<br>`readonly destinationStationId: StationId;` | `readonly originStationId: StationId;`<br>`readonly destinationStationId?: StationId \| null;` |
| `apps/web/src/features/journey/WebJourneyViews.tsx` | 原 L162–167 → 现 L162–163 | `({ originStationId: prefill.originStationId } as unknown as RideEntryStart)` | `const initialEndpoints: RideEntryStart \| undefined = prefill === null ? undefined : { originStationId: prefill.originStationId };` |

- 说明：仓库开启 `exactOptionalPropertyTypes: true`（`tsconfig.base.json` L16），`readonly destinationStationId?: StationId | null` 允许调用方省略该字段或显式传入 `null`，同时保持 `originStationId` 必填。`RideEntryComposer` 第 103–106 行原已通过 `initialEndpoints?.destinationStationId ?? null` 将省略与 `null` 统一视作“下车站待选”。`JourneyWorkspace.tsx` 仅做透传（L44、L63、L202），无需改动。

### 2.2 新增单测（`apps/web/tests/mvpr-journey/ride-entry.test.tsx`）

- 导入与辅助函数（L20、L68）：引入 `type RideEntryStart`，将测试辅助函数 `mount` 的 `endpoints` 类型更新为 `RideEntryStart`。
- 新增 2 项单测（L560–667）：
  1. `prefills only the boarding station when destinationStationId is omitted or null, then quotes and saves after choosing alighting station`（L560–622）：分别以 `{ originStationId: hineno }` 与 `{ originStationId: hineno, destinationStationId: null }` 挂载，验证初始状态上车站为「日根野」、下车站为空、无单程报价区且保存按钮禁用、未触发报价；随后搜索选择下车站「関西空港」，验证经路渲染、触发带完整两端的报价、采用报价并成功保存。
  2. `keeps immediate path, quote and save behavior unchanged when both endpoints are prefilled`（L624–667）：以 `{ originStationId: hineno, destinationStationId: airport }` 挂载，验证立即生成经路、显示「单程」区与报价并正常采用保存。

---

## 3. Milestones Completed

- [x] **M1 · 核对基线与依赖安装**：确认工作树路径、分支 `feat/mvpr-entry-type`、Base HEAD `550b884bcb1d592ad5c2470c830674005c4e3356`、工作区干净，并完成 `pnpm install`。
- [x] **M2 · 修改类型并删除强转**：更新 `RideEntryStart.destinationStationId` 为 `StationId | null` 可选字段，删除 `WebJourneyViews.tsx` 中的 `as unknown as RideEntryStart`。
- [x] **M3 · 补齐单测与全仓门禁**：新增只传上车站（省略/`null`）与双端点预填单测，跑通根目录 `pnpm check`、`pnpm test`、`pnpm build` 及四配置全量 E2E，并提交代码与本报告。

---

## 4. Verification Results (Real Runs Only)

所有命令均在 Windows PowerShell、工作树 `E:\Workteree\SENKIRO\mvpr-entry-type` 执行；未放宽任何超时与断言。所有命令均**首跑一次通过，无需复跑**。

| 命令 | 轮次 | 退出码 | 结果摘要 |
|---|---|---|---|
| `pnpm install` | 首跑 | `0` | 复用 201 包，零下载，用时 6.6s |
| `pnpm --filter @senkiro/web exec vitest run tests/mvpr-journey/ride-entry.test.tsx` | 首跑 | `0` | 1 文件 9 项全部通过（含新增 2 项，4.10s） |
| `pnpm check`（根） | 首跑 | `0` | Biome 628 文件 0 错；`turbo run typecheck` 14/14 任务全部通过（`web` 无缓存实跑） |
| `pnpm test`（根） | 首跑 | `0` | `turbo run test` 27/27 任务、**1136 项**全部通过（`contracts` 171、`domain-core` 47、`ticket-museum` 44、`local-db` 33、`data-pipeline` 16、`rolling-stock` 20、`fare-engine` 224、`ui-kit` 31、`journey-store` 23、`route-engine` 47、`station-3d` 140、`data-stations` 23、`data-kansai` 82、`web` 21 文件 235 项），用时 22.346s；**首跑即全绿，无复跑** |
| `pnpm build`（根） | 首跑 | `0` | `turbo run build` 14/14 任务全部通过，`apps/web` 首包 `index-CFvioQVt.js` gzip 197.13 kB（< 200 kB 预算） |
| `$env:SENKIRO_E2E_PORT = '27482'; pnpm test:e2e --reporter=line` | 首跑 | `0` | **146/146 全部通过**，用时 11.7m；四配置全跑且无缺浏览器告警：`chromium` 76、`chromium-software` 12、`firefox` 29、`webkit` 29；**首跑即全绿，无复跑** |

---

## 5. Contract Requests

- None

---

## 6. Open-Source & Honesty Self-Check

- [x] 未提交密钥、tokens、`.env`、`data/raw/` 或临时产物。
- [x] 未编造站点、票价、时刻或测试结果；命令、退出码与计数均来自本窗口实跑输出。
- [x] 纪念票水印与合成数据守卫均未改动。

---

## 7. 已测与未测

- **已测**：
  - 类型检查、Biome 代码规范、全仓 14 包构建与 27 个测试任务（1136 项单测，含本次新增的省略 / `null` / 双端预填 2 项）。
  - 正式生产构建下四配置全量 E2E（146 项，`SENKIRO_E2E_PORT=27482`）。
- **未测**：
  - 未另开人工浏览器面板重新录屏截图（本单无 UI 样式或路由流程改动；既有正式页从 Atlas 站条目点选进入 Journey 录入的链路已在全量 E2E `exit-gate-3.spec.ts` 中实跑通过）。
  - 实体手机、系统输入法及 Expo WebView 原生端仍属未测边界。

---

## 8. 回执（P3.5-F2）

- **状态**：`READY_FOR_MERGE`
- **分支 / 集成目标**：`feat/mvpr-entry-type` → `integration/phase-3.5`
- **提交清单**（每笔均为正文后空一行，仅署 `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`）：
  - `2b3ae669fcaf62741973b30b518333b284490810`：`feat(web): make RideEntryStart.destinationStationId optional`
  - 本报告提交：见提交后 `git rev-parse HEAD`
