# Dispatch Report — P3.5-3D-V2-W0-S2（双线合流 + `decode.worker.ts` 生产 MIME 根除 + 字体重建）

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35-3dv2-sync`
- **Base Commit**: `a90c66894189a73e2c63d651d3e913e9fb47fca2`
- **Merged In**: `integration/phase-3.5` @ `f21f2726c17c9fb7806887530362846b18c657af`
- **Head Commit**: 本报告提交（见回交消息中的完整 SHA）。代码最后一笔为 `dceebd4e17cdb7efe33e6d6b497f7a185e9bcc5c`。
- **Model Used**: `Claude Opus 5.5`（会话系统确认的模型 ID 为 `claude-opus-5-5`）
- **未合并回 `integration/phase-3.5-3d`，未推送远端。**

## 1. Owned Paths Check

- 合并后的实质修改都落在 `ownedPaths` 内，或落在主控 CR-1 批复扩展授权的 4 处内：`YES`
- 合并提交 `0d8a5d6` 在功能线原样带入的内容之外，冲突解决只改了这几处：
  - `apps/web/src/shell/AppShell.tsx`
  - `apps/web/src/assets/fonts/*`
  - `docs/status/{PROJECT_STATUS.md,dashboard.html,project-status.json,workflow-atlas.html,workflow-atlas/atlas-data.json,workflow-atlas/template.html}`
  - `pnpm-lock.yaml`（git 自动合并；`--lockfile-only` 重锁后没有改动）
- 本单新提交（`git diff --name-only 0d8a5d6 HEAD`）：
  - M2：
    - `packages/rail-3d-scene/src/worker/decode-client.ts`
    - `packages/rail-3d-scene/tests/w0-s2-decode-worker-bundling.test.ts`
    - `apps/web/tests/e2e/p35-3d-corridor.spec.ts`
  - CR-1（扩展授权）：
    - `apps/web/src/features/rail-3d/{Rail3dOverlay.tsx,Rail3dOverlayView.tsx,CorridorEntryCard.tsx,coverage.ts,coverage-ids.ts,lazy-preload.ts}`
    - `apps/web/src/shell/HubPanel.tsx`
    - `apps/web/src/features/atlas/AtlasEncyclopedia.tsx`
    - `apps/web/src/modules/AtlasModule.tsx`
  - 报告：`docs/dispatch/reports/p35-3dv2-sync.md`
- 下列内容均未改动：
  - `bundle.spec.ts` 预算阈值；
  - zod、i18n、official-symbols 的内容，以及任何功能线语义；
  - `E:\SENKIRO`、`E:\SENKIRO\worktrees\integration-phase-3.5`、Astra 先行树、`packages/rolling-stock`。
- 没有合入任何未放行分支，没有实现 V2-W1 内容。

## 2. Milestones Completed

- [x] **M1 · 双线合流**（`0d8a5d615e0f2443d428a119771fb4dc3673f2a9`，`--no-ff`，父提交为 `a90c668` 与 `f21f272`）
  - `AppShell.tsx` 两边特性都保留：
    - 功能线 Wave 6：`paneOf`/`isFullPage`、单实例模块宿主（`useModuleHost` + `createPortal`）、Atlas 全屏折叠列 `ColumnToggle`、`data-pane`/`data-column`。
    - 3D v1：`rail3dActive`、`MapCanvas key={mapRestoreVersion}`、离开走廊时的 return snapshot 恢复状态机、`<Rail3dOverlay />`。
    - 走廊打开时，Dock、折叠按钮、抽屉、快捷入口和 HubPanel 都隐藏，模块卸载（`moduleMounted = !rail3dActive && (fullPage || panelOpen)`），与 3D v1 行为一致。
  - `docs/status/*`：以 `integration/phase-3.5` 为底。`project-status.json` 另外保留 3D 线新增的条目：
    - 顶层 `phase_3_5_3d`；
    - `next_actions` 里的 `p35_3d_parallel`，以及 `phase_4_kickoff` 中 P4-S5 的新描述；
    - `decisions` 里的 `station_live_props_and_led_matrix_2026_12_18` 和 `vehicle_interior_roadmap_2026_12_16`。
    - 说明：派单写的 `p35_3d_v2_reset`、`phase_4_vehicle_interiors` 两个 id，在两条线中都不存在（已用 `git grep` 核实）。对应裁定就是上面两条 decision，已全部保留。
  - 字体：`apps/web` 没有 `fonts:build` 脚本，同一职能的脚本叫 `fonts:subset`。重建前 `fonts:check` 报缺 12 个字，重建后 100% 覆盖。
  - lockfile：`--lockfile-only` 没有产生改动，`--frozen-lockfile` 通过。
- [x] **M2 · 根除 `decode.worker.ts` 生产 MIME 报错**（`4e863f535146404423a85398c8b542e5ec19833d`）
  - 根因：Worker URL 原先写在默认参数里，Vite 认不出这是 Worker 入口，于是把 `.ts` 原样拷进了 `dist/assets`。
  - 修复：改用字面量 `new Worker(new URL('./decode.worker.ts', import.meta.url), { type: 'module', name: 'senkiro-rail-3d-decode' })`。构建现在产出 `decode.worker-*.js`，`dist/assets` 下 `.ts` 为 0。
  - 测试：新增 5 个单测（spawn 的 URL 与选项、自定义 URL 覆盖、浏览器 transport 解码、源码守卫、选项静态性），以及 1 个生产预览 E2E。E2E 断言：dist 中没有 `.ts`；Worker 从 `.js` 加载，以 JavaScript 类型返回，不是 `mp2t`，且无 error 事件；新线程能真实解码出 1 个三角形；没有降级面板；控制台和页面错误为 0。
  - 已实跑反向对照：换回旧代码构建后，这条 E2E 失败，dist 检查和浏览器侧检查两层都报错。
  - 如实说明：旧构建下我没有观察到降级面板被触发，实际症状只有 Worker 脚本以 `.ts` 被请求。
- [x] **CR-1 · 入口回到预算内**（`dceebd4e17cdb7efe33e6d6b497f7a185e9bcc5c`，按主控批复方案 1 执行，并启用了 AtlasModule 增援授权）
  - 只拆 3D 壳层（overlay、卡片、新宿桥接、return snapshot、文案、覆盖表）时实测 **200.38 KiB**，余量为负，低于批复设定的 5 KiB 门槛，因此按批复把 `AtlasEncyclopedia` 也改为懒加载。
  - 结果：入口加静态块 **183.8 kB gzip**（188,209 B），比 200 KiB 预算低 16,591 B。
  - 拆出的 chunk（gzip）：
    - `AtlasEncyclopedia` 4,179 B
    - `ShinjukuTrackBridge` 1,165 B
    - `Rail3dOverlayView` 1,158 B
    - `return-snapshot` 1,101 B
    - `CorridorEntryCard` 921 B
  - 入口只保留 `coverage-ids.ts`，内容是两个 ID 常量和一个判断站点是否有走廊入口的函数。`coverage.ts` 复用并再导出这两个常量，两边的 ID 不会分叉。
  - **需要主控知悉的实现取舍（偏离字面"按需"）**：
    - 先试过纯按需 `React.lazy`。现有单测（`tests/rail-3d/m1`、`m3`、`atlas-encyclopedia`、`p35v2-atlas`）会在 `renderApp` 返回后立即同步查询新宿桥接组件和条目，或只等 1 秒。结果 6 例失败，其中 `p35v2-atlas` 单独跑能过，全量并行负载下超时。测试文件不在授权范围，红线也禁止放宽超时。
    - 因此改为由 `lazy-preload.ts` 处理：每个拆出的 chunk 在其引用模块执行时就开始后台下载，也就是入口执行后马上下载，而且下载完成后首次渲染不挂起。尚未下载完时，相关区块在 Suspense 下等待：站点条目不会出现没有卡片的半成品，AtlasModule 里的跳转按钮、条目和车站操作区一起出现。
    - 效果：入口静态关键路径确实减小（解析、执行、首屏不再等这约 8.5 KiB gzip）。但这些 chunk 仍会在启动后紧接着下载，并不是用户点到才加载。若主控要求严格的用户触发加载，需要另行授权调整上述单测的等待方式。
    - 稳定性：全仓 `turbo run test --force` 在满负载下连跑 3 次，再加正式复跑 1 次，web 都是 348/348。
  - 行为保持：14 番线双向联动、走廊往返焦点恢复（corridor spec 4×5 次往返加语言/主题切换）、单实例模块宿主与 Atlas 折叠列，相关 E2E 和单测全部通过。HubPanel 关闭时的 snapshot 恢复改为 `import()` 之后再执行，chunk 已预取，延迟只有微任务级。

## 3. Verification Results (Real Runs Only)

所有 PowerShell 命令都设置了 `$ErrorActionPreference = 'Stop'` 和 `$env:TURBO_CACHE_DIR = "E:\Workteree\SENKIRO\p35-3dv2-sync\.turbo\p35-3dv2-sync-cache"`。

**CR-1 之后的最终复跑**（HEAD 代码 `dceebd4`）

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `pnpm check` | 0 | biome 通过，typecheck 20/20 |
| `pnpm --filter @senkiro/web fonts:check` | 0 | `fonts:check OK (9 subsets, 1848 CJK codepoints covered 100%)` |
| `pnpm exec turbo run test --force` | 0 | 39/39 个任务，0 cached；20 个包共 155 个文件、**1436 例**全绿 |
| `pnpm exec turbo run build --force` | 0 | 20/20，0 cached；`dist/assets` 下 `.ts` 为 **0** |
| `playwright test` 7 个 spec，`--project=chromium`，`SENKIRO_E2E_PORT=27830` | 0 | **46 passed / 0 failed / 2 skipped**，耗时 8.8 分钟 |

| Spec | 通过 | 失败 | 跳过 |
| --- | --- | --- | --- |
| `bundle.spec.ts` | **8** | 0 | 0 |
| `p35-3d-corridor.spec.ts` | 7（含 M2 新增 Worker 用例） | 0 | 0 |
| `p35-3d-isolation.spec.ts` | 7 | 0 | 0 |
| `p35v2-tickets.spec.ts` | 6 | 0 | 2（截图用例，需设 `SENKIRO_TICKET_SHOTS`，属设计如此） |
| `p35v2-vehicles.spec.ts` | 9 | 0 | 0 |
| `p35v2-footprint.spec.ts` | 5 | 0 | 0 |
| `p35v2-entry.spec.ts` | 4 | 0 | 0 |

`bundle.spec.ts` 实测输出：

| 项目 | 数值 |
| --- | --- |
| entry + static chunks | **183.8 kB gzip**（188,209 B） |
| entry CSS | 9.5 kB gzip |
| fonts-cjk CSS | 6.4 kB gzip |
| woff2 | 16 个文件，2.89 MiB |
| woff | 0 |

入口未泄漏 `three`、MapLibre 或 `pmtiles`。

**早先各阶段实跑（M1/M2/首轮回归）**

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `git merge --no-ff --no-commit integration/phase-3.5` | 1（冲突，预期） | 18 个冲突文件，与主控预演一致 |
| `pnpm install --lockfile-only --ignore-scripts` | 0 | lockfile 没有变化 |
| `pnpm install --frozen-lockfile --ignore-scripts` | 0 | 有一条既有告警：`rail-3d-pipeline` 的 bin 未生成 |
| `fonts:check`（重建前） | 1 | 缺 12 个 CJK 码位 |
| `fonts:subset` | 0 | 9 个子集，2,755,484 B |
| `fonts:check`（重建后） | 0 | 100% 覆盖 |
| `pnpm check`、`pnpm --filter @senkiro/web test`（M1 提交前） | 0 / 0 | web 348 例 |
| `pnpm --filter @senkiro/web build`（修复前复现） | 0 | dist 含 `decode.worker-DzWaaGew.ts` |
| `pnpm --filter @senkiro/rail-3d-scene test` | 0 | 5 个文件，28 例 |
| 新 Worker E2E，对旧构建反跑 | 1 | 预期失败，证明用例有效 |
| 首轮 7 个 E2E spec（CR-1 之前） | 1 | 45 passed / 1 failed（入口 204.4 kB）/ 2 skipped |
| CR-1 纯按需懒加载试验，`pnpm --filter @senkiro/web test` | 1 | 6 例失败，原因见 §2，已改为预取方案 |
| CR-1 预取方案，`pnpm exec turbo run test --force` 连跑 ×3 | 0 / 0 / 0 | web 每次都是 348/348 |

**未测边界**

- 只跑了 `--project=chromium`。`chromium-software`、`firefox`、`webkit` 均未跑，firefox/webkit 是否安装也未核验。
- 其余 E2E spec 未跑，包括 exit-gate-*、p35v2-atlas/route/layout/symbols-wire/e2e-unify。这几个 Atlas 相关 spec 也受 CR-1 拆分影响，建议主控合入时补跑。
- 第二轮 E2E 耗时 8.8 分钟（首轮 2.7 分钟），同期全仓单测也从约 22 秒变为约 1.6 分钟。我判断是本机负载波动，但没有单独定位。
- `lazy-preload.ts` 和 `coverage-ids.ts` 没有新增 web 单测（`apps/web/tests/**` 不在授权范围），只由现有单测和 E2E 间接覆盖。

## 4. Contract Requests

- CR-1（入口超预算）已按主控批复解决，见 §2。
- 待主控知悉：CR-1 的"后台预取"取舍，见 §2。如需改为严格的用户触发加载，需另行授权调整 `apps/web/tests/rail-3d/{m1,m3}`、`atlas-encyclopedia.test.tsx`、`p35v2-atlas.test.tsx` 的等待方式。

## 5. Open-Source & Honesty Self-Check

- [x] 没有提交 API key、token、`.env` 或 `data/raw/`。
- [x] 没有编造站名、票价或时刻事实。
- [x] 合成数据与非有效票据的防护没有改动，相关测试全部通过。
- [x] 署名：本单 4 笔实做提交（`0d8a5d6`、`4e863f5`、`c0e4244`、`dceebd4`），加上本报告提交，正文后空一行，都只有 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` 一行，已逐笔用 `git log -1 --format='%(trailers)'` 核对。没有改写任何上游历史提交。

## 6. Resume Instructions

- 无，本单已 `READY_FOR_MERGE`。
- 合入 `integration/phase-3.5-3d` 时，建议补跑 §3 未测边界中列出的 Atlas 相关 E2E spec。
