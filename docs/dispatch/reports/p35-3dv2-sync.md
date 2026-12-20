# Dispatch Report — P3.5-3D-V2-W0-S2（双线合流 + `decode.worker.ts` 生产 MIME 根除 + 字体重建）

- **Status**: `BLOCKED`（唯一阻塞：合流后入口静包 204.4 kB gzip，`bundle.spec.ts` 预算用例失败；其余验收全部通过。见 §4 Contract Requests）
- **Branch**: `feat/p35-3dv2-sync`
- **Base Commit**: `a90c66894189a73e2c63d651d3e913e9fb47fca2`
- **Merged In**: `integration/phase-3.5` @ `f21f2726c17c9fb7806887530362846b18c657af`
- **Head Commit**: 本报告提交（见回交消息中的完整 SHA）；代码最后一笔为 `4e863f535146404423a85398c8b542e5ec19833d`
- **Model Used**: `Claude Opus 5.5`（会话系统确认的模型 ID：`claude-opus-5-5`）
- **未合并回 `integration/phase-3.5-3d`，未推送远端。**

## 1. Owned Paths Check

- 合并后的实质修改全部在 `ownedPaths` 内：`YES`
- 合并提交 `0d8a5d6` 在功能线原样带入的内容之外，冲突解决只改了这几处：
  - `apps/web/src/shell/AppShell.tsx`
  - `apps/web/src/assets/fonts/*`（`fonts-cjk.css`、`manifest.json`、9 个子集 `.woff2`）
  - `docs/status/{PROJECT_STATUS.md,dashboard.html,project-status.json,workflow-atlas.html,workflow-atlas/atlas-data.json,workflow-atlas/template.html}`
  - `pnpm-lock.yaml`：git 自动合并；`--lockfile-only` 重锁后没有再产生改动
- 本单新提交（`git diff --name-only 0d8a5d6 HEAD`）：
  - `packages/rail-3d-scene/src/worker/decode-client.ts`
  - `packages/rail-3d-scene/tests/w0-s2-decode-worker-bundling.test.ts`
  - `apps/web/tests/e2e/p35-3d-corridor.spec.ts`
  - `docs/dispatch/reports/p35-3dv2-sync.md`
- 没有动 `E:\SENKIRO`、`E:\SENKIRO\worktrees\integration-phase-3.5`、Astra 先行树、`packages/rolling-stock`，也没有合入任何未放行分支或实现 V2-W1 内容。

## 2. Milestones Completed

- [x] **M1 · 双线合流**（`0d8a5d615e0f2443d428a119771fb4dc3673f2a9`，`--no-ff`，父提交 `a90c668` + `f21f272`）
  - `AppShell.tsx` 两边特性都保留：
    - 功能线 Wave 6：`paneOf`/`isFullPage`、单实例模块宿主（`useModuleHost` + `createPortal`）、Atlas 全屏折叠列 `ColumnToggle`、`data-pane`/`data-column`、`--sk-dock-bottom` 折叠归零。
    - 3D v1：`rail3dActive` 判定、`MapCanvas key={mapRestoreVersion}`、离开走廊时的 return snapshot 恢复状态机（相机/隐藏运营商/父枢纽/面板/焦点）、`<Rail3dOverlay />`（rail-3d 槽位懒加载不变）。
    - 合并规则：走廊打开时隐藏 Dock、折叠按钮、抽屉、枢纽快捷入口和 HubPanel，与 3D v1 行为一致；`moduleMounted = !rail3dActive && (fullPage || panelOpen)`，即走廊期间模块卸载、返回时重挂，同 3D v1，保证焦点恢复和 14 番线双向切换不受影响。
  - `docs/status/*`：以 `integration/phase-3.5` 为底。`project-status.json` 另外保留 3D 线新增的条目：
    - 顶层 `phase_3_5_3d`；
    - `next_actions`：`p35_3d_parallel`，以及 `phase_4_kickoff` 中 P4-S5 的新描述；
    - `decisions`：`station_live_props_and_led_matrix_2026_12_18`、`vehicle_interior_roadmap_2026_12_16`。
    - 说明：派单里写的 `p35_3d_v2_reset`、`phase_4_vehicle_interiors` 两个 id 在两条线的 `project-status.json` 里都**不存在**（已 `git grep` 核实）。对应的 3D v2 与 Phase 4 内饰裁定实际就是上面两条 decision，已全部保留。
  - 字体：`apps/web/package.json` 里**没有** `fonts:build` 脚本，同一职能的脚本叫 `fonts:subset`（`scripts/fonts/run-subset.mjs`），用它对合流后的整棵树重生成。重生成前 `fonts:check` 报缺 12 字（`儿児媛岐德慣梨沖潟縄绳阜`），重生成后通过。
  - lockfile：`pnpm install --lockfile-only --ignore-scripts` 没有产生改动，`--frozen-lockfile` 通过，没有引入外部依赖。
- [x] **M2 · 根除 `decode.worker.ts` 生产 MIME 报错**（`4e863f535146404423a85398c8b542e5ec19833d`）
  - 根因复现：修复前 `vite build` 产出 `dist/assets/decode.worker-DzWaaGew.ts`（4.11 kB）。
  - 修复：新增 `spawnDecodeWorker()`，写成字面量 `new Worker(new URL('./decode.worker.ts', import.meta.url), { type: 'module', name: 'senkiro-rail-3d-decode' })`，选项全部静态，这是 Vite 能识别的 Worker 入口写法。`BrowserDecodeWorkerTransport` 默认走它，仍可传入自定义 URL。修复后产出 `dist/assets/decode.worker-BKp_RJ3g.js`（3.29 kB），`.ts` 数量为 0。
  - 单测（新增 5 例）：
    - spawn 的 URL 与选项；
    - 自定义 URL 覆盖；
    - `DedicatedDecodeClient` 在有 `Worker` 时走浏览器 transport，并解出 1 个三角形；
    - 源码守卫：包内任何 `.ts` 的 `new URL(...)` 都必须直接包在 `new Worker(` 里，且恰好 1 处；
    - 选项静态性守卫。
  - E2E（`p35-3d-corridor.spec.ts` 新增 1 例），断言：
    - `dist/assets` 下没有 `.ts`/`.tsx`/`.mts`/`.cts` 文件；
    - 真实 vite preview 下，新大久保→新宿走廊里 `senkiro-rail-3d-decode` Worker 的 URL 为 `/assets/decode.worker-*.js`，无 `error`/`messageerror` 事件，`Content-Type` 含 `javascript` 且不是 `mp2t`；
    - 用同一份生产脚本另起线程解码真实 tile chunk，得到 `{ ok: true, vertexCount: 3, triangleCount: 1 }`；
    - 降级面板 `[data-rail-3d-fallback]` 为 0，控制台/页面错误为 0。
  - **反向对照（已实跑）**：临时恢复旧 `decode-client.ts` 并重建后，这条 E2E 失败，dist 里出现 `decode.worker-DzWaaGew.ts`。另用一份临时去掉 dist 检查的副本跑浏览器侧断言，同样失败（拿到的 Worker URL 是 `.../decode.worker-DzWaaGew.ts`）。副本已删除，修复已还原。
  - 如实说明：旧构建下我**没有**观察到降级面板被触发（引擎从不向该 Worker 发解码请求，Worker 起不来时也没有监听方），实际症状只有 Worker 脚本以 `.ts` 被拉取。
- [ ] **M3 · 全量回归与交接**：除入口预算外全部通过。

## 3. Verification Results (Real Runs Only)

所有 PowerShell 命令均设置了 `$ErrorActionPreference = 'Stop'` 和 `$env:TURBO_CACHE_DIR = "E:\Workteree\SENKIRO\p35-3dv2-sync\.turbo\p35-3dv2-sync-cache"`。

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `git merge --no-ff --no-commit integration/phase-3.5` | 1（冲突，预期） | 18 个冲突文件，与主控预演一致 |
| `pnpm install --lockfile-only --ignore-scripts` | 0 | lockfile 没有变化 |
| `pnpm install --frozen-lockfile --ignore-scripts` | 0 | 207 个包；有一条既有告警：`rail-3d-pipeline` 的 bin 未生成（dist 未构建） |
| `pnpm --filter @senkiro/web fonts:check`（重建前） | 1 | 缺 12 个 CJK 码位 |
| `pnpm --filter @senkiro/web fonts:subset` | 0 | 9 个子集，2,755,484 B；1848 个 CJK 字符 + 101 个其他非 ASCII 字符 |
| `pnpm --filter @senkiro/web fonts:check` | 0 | `fonts:check OK (9 subsets, 1848 CJK codepoints covered 100%)` |
| `pnpm check`（M1 提交前） | 0 | biome 通过，typecheck 20/20 |
| `pnpm --filter @senkiro/web test`（M1 提交前） | 0 | 32 个文件，348 例 |
| `pnpm --filter @senkiro/web build`（修复前复现） | 0 | dist 含 1 个 `.ts` |
| `pnpm --filter @senkiro/rail-3d-scene test` | 0 | 5 个文件，28 例（含新增 5 例） |
| `pnpm check` / `pnpm build`（M2） | 0 / 0 | dist/assets 下 `.ts` 数为 0 |
| `pnpm exec biome check --error-on-warnings .` | 0 | 890 个文件 |
| `pnpm exec turbo run typecheck --force` | 0 | 20/20，0 cached |
| `pnpm exec turbo run test --force` | 0 | 39/39 个任务，0 cached；20 个包共 155 个文件、**1436 例**全绿 |
| `pnpm exec turbo run build --force` | 0 | 20/20，0 cached |
| `playwright test bundle p35-3d-corridor p35-3d-isolation p35v2-tickets p35v2-vehicles p35v2-footprint p35v2-entry --project=chromium`（`SENKIRO_E2E_PORT=27830`） | **1** | 45 passed / **1 failed** / 2 skipped，耗时 2.7 分钟 |

E2E 各 spec 明细（chromium）：

| Spec | 通过 | 失败 | 跳过 |
| --- | --- | --- | --- |
| `bundle.spec.ts` | 7 | **1**（`the entry chunk stays inside its gzip budget`：204.4 kB gzip ≥ 200 KiB） | 0 |
| `p35-3d-corridor.spec.ts` | 7（含新增 Worker 用例） | 0 | 0 |
| `p35-3d-isolation.spec.ts` | 7 | 0 | 0 |
| `p35v2-tickets.spec.ts` | 6 | 0 | 2（截图用例，需设 `SENKIRO_TICKET_SHOTS` 才跑，属设计如此） |
| `p35v2-vehicles.spec.ts` | 9 | 0 | 0 |
| `p35v2-footprint.spec.ts` | 5 | 0 | 0 |
| `p35v2-entry.spec.ts` | 4 | 0 | 0 |

关键数值：

- `dist/assets/*.ts` 数量：**0**。
- 入口加静态块 gzip：**204.4 kB**（209,278 B），**超出** 200 KiB（204,800 B）预算 4,478 B。入口没有泄漏 `three`/MapLibre/`pmtiles`（同 spec 的标记用例通过）。
- `.woff` 数量：**0**；woff2 共 16 个文件，2.89 MiB。入口 CSS 10.5 kB gzip，fonts-cjk CSS 6.4 kB gzip。
- `fonts:check`：100%，1848 个 CJK 码位，0 缺字。

未测边界：

- 只跑了 `--project=chromium`。`chromium-software`、`firefox`、`webkit` 均未跑：本单只要求 chromium，firefox/webkit 是否安装也未核验。
- 其余 E2E spec（exit-gate-*、p35v2-atlas/route/layout/symbols-wire/e2e-unify 等）未跑。
- 新 Worker 用例只在 chromium（硬件 GPU 或 SwiftShader）下验证。
- 没有在独立浏览器里手工复查；验证全部来自 Playwright 驱动的真实 vite preview。

## 4. Contract Requests

**CR-1 · 合流后入口静包超出 200 KiB gzip 预算（阻塞 READY_FOR_MERGE）**

- 现象：两条线各自都在预算内，合流后超出。功能线入口约 196.7 KiB（Wave 6 报告数），3D 线约 198.4 kB（3D 线 Exit Gate），二者共同基线约 181.6 KiB。两边分别往入口加的代码叠加后为 **204.4 kB**。
- 入口里的 3D 相关源码（按 sourcemap 统计，原始字节）：
  - `AtlasEncyclopedia.tsx` 中的走廊卡片挂载；
  - `Rail3dOverlay` 2,477 B，`return-snapshot` 2,467 B，`entry-messages` 2,316 B，`ShinjukuTrackBridge` 2,243 B，`coverage` 1,985 B，`CorridorEntryCard` 1,417 B，`rail-3d-store` 327 B；
  - 再加 `AppShell`/`HubPanel` 里的 3D 状态机。
- **已试验并撤回（未提交）**：在 `ownedPaths` 内（`features/rail-3d/**`）把 `Rail3dOverlay`、`CorridorEntryCard`、`ShinjukuTrackBridge` 改成 `React.lazy` 包装，只降到 **201.5 KiB**，仍超预算。
  - 剩下的 3D 入口代码由 `HubPanel.tsx`（同步调用 `restoreAtlasSnapshot`、`SHINJUKU_PLATFORM_13_14_ID`）和 `AtlasEncyclopedia.tsx`（`getCorridorForStation`）直接引用，两个文件都在 `ownedPaths` 之外。
  - 派单写明 `features/rail-3d/**` 只用于 Worker 桥接，所以我没有越权提交。
- 请总控三选一或给出其他裁定：
  1. **扩 ownedPaths 做 3D 入口瘦身**：放行 `features/rail-3d/**`（懒加载包装）以及 `apps/web/src/shell/HubPanel.tsx`、`apps/web/src/features/atlas/AtlasEncyclopedia.tsx`（改为按需引用 coverage/return-snapshot），把 3D 外壳整体移出入口。预计能回到 200 KiB 以内，但余量很小，需实测确认。
  2. **功能线侧瘦身**：入口里较大的非 3D 源码有 `official-symbols.ts`（21.2 KB 原始）、`i18n/messages.ts`（21.4 KB），以及 zod v4 `to-json-schema`/`json-schema-processors`（约 18.7 KB 原始，疑似未被使用）。这属于功能线所有权，需另行派单。
  3. **由 Morii/总控调整预算**：本单红线禁止我放宽，只能由你们裁定。

## 5. Open-Source & Honesty Self-Check

- [x] 没有提交 API key、token、`.env` 或 `data/raw/`。
- [x] 没有编造站名、票价或时刻事实；本单不涉及数据内容。
- [x] 合成数据与非有效票据的防护没有改动。功能线测试原样保留，全部通过。
- [x] 署名：本单两笔实做提交，以及本报告提交，正文后空一行，只有 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` 一行，已逐笔用 `git log -1 --format='%(trailers)'` 核对。没有改写任何上游历史提交。

## 6. Resume Instructions

- 收到 CR-1 裁定后，从 `feat/p35-3dv2-sync` 当前 HEAD 继续：
  - 选项 1：在扩展后的路径内做懒加载拆分，`pnpm --filter @senkiro/web build` 后，用 `SENKIRO_E2E_PORT=27830` 重跑 §3 的 7 个 spec（`--project=chromium`），并补跑 `pnpm check`、`pnpm exec turbo run test --force`。
  - 选项 2 或 3：功能线瘦身或预算调整落地后，`git merge` 对应提交，再重跑同一组验证。
- 修复后 `bundle.spec.ts` 预计 8/8 通过，再把本报告状态改为 `READY_FOR_MERGE`。
