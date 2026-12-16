# P3.5-3D-W4 · Exit Gate 3.5-3D 终验与双线汇合准备

| 正式单号 | 波次 | 执行模型 | 工作树 / 分支 | 放行前提 |
|---|---|---|---|---|
| `P3.5-3D-W4` | Wave 4（收官终验） | **Gemini 4 Neon**（Stage 1 3D 门控清零，**已合入 `80bad7c`**）+ **Codex GPT-6.2 Sol**（Stage 2 双线汇合与跨模型终签） | `E:\Workteree\SENKIRO\p35-3d-exit` / `feat/p35-3d-exit` | **Stage 1 已验收合入 `80bad7c`（3D 线自身 100% 过门控）；Stage 2 等功能线 `integration/phase-3.5` W5 封板后启动** |

**来由**　在 `W0–W3` 全部合入 `integration/phase-3.5-3d` 后，执行 **Exit Gate 3.5-3D** 终验：同步最新功能线 `integration/phase-3.5`（含功能线第二轮 W4/W5 成果），零退化验证新旧全部测试，跑满 24+ 组视觉回归与性能分位门槛，核验全部外部资产授权与归因清单，形成可供 Morii 审定并合入主线的发布候选。

**终验清单（8 项硬门槛）**
1. **双线无损汇合**：合并最新 `integration/phase-3.5` 至 `feat/p35-3d-exit`，处理极少量共享入口/锁文件差异（严禁删弱功能线任何测试或 UI 特性）。
2. **全仓工程绿灯**：无缓存 `pnpm check`、`pnpm test`、`pnpm build` 退出 0；四配置全量既有 E2E + 全部新增 `p35-3d-*.spec.ts` 退出 0。
3. **入口包体守卫**：`bundle.spec.ts` 全过，入口静态 gzip `< 200 KiB`，静态 chunk 零 `three` / `rail-3d-scene` 污染。
4. **地理与运动实证**：投影往返 `≤ 0.01 m`、跨块 `≤ 0.02 m`、30/60/120 Hz + seek `Δs ≤ 0.01 m`、169°/180° 异常拒绝、到站口径严格落实 `D3D-1`。
5. **K0–K5 四时段视觉与零闪烁审定**：完整产出 ≥24 组图与移动帧差分，由 **Gemini 4 Neon** 与 Morii 逐张人工核看（重点核对白地表、立面层次、地面零闪烁、蓝调氛围、14 番线标识清晰度、客舱玻璃排序与站内冻结风格未破）。
6. **性能与泄漏门控**：1920×1080 DPR 1 默认档 P50 `≤ 16.7 ms` / P95 `≤ 22 ms`（兼容档 P50 `≤ 33.3 ms` / P95 `≤ 40 ms`），draw calls `≤ 400`，可见三角形 `≤ 100 万`，10 次进出无显存持续增长。
7. **故障隔离与诚实性**：全套故障注入下关西 Route/Fare 零影响，零虚假票价，零自动乘车记录，零无障碍误标。
8. **开源授权与署名审计**：逐笔核查 `integration/phase-3.5-3d` 全部提交的 `Co-authored-by` 署名与报告一致；核对 `spatial-sources.json` 与编译 manifest 归因清单完整、无密钥/无受限原始数据入库。

**ownedPaths**
- 汇合所需冲突解决文件（在报告中逐文件列明理由）
- 报告：`docs/dispatch/reports/p35-3d-exit.md`

**分段执行策略（总控 2026-12-14 冻结，省 Codex 额度并防未冻结功能线误合）**
- **Stage 1 · 3D 门控清零（Gemini 4 Neon · 立即开窗）**：针对 `W3-S2`（`c260f08`）独立实测抓出的 3 项明确阻塞/瑕疵，在 `feat/p35-3d-exit` 上定点修复并复跑 `profile-3d.mjs --enforce`（Chrome & Edge × default & compat）、`shots-3d.mjs` 与 21 项 Playwright E2E，实现 **3D 线自身 100% 过门控**（不削弱任何测试或删除 `W1-S4 R1` 近景细节）：
  1. **主视图三角形 `1,906,135` → `≤ 1,000,000`（不删 R1 细节！）**：在 `packages/rail-3d-scene` 的 `corridor-hero-loader.ts` / `engine.ts` 中落实 `corridorHeroAssets.*.lodDistancesM`（`canopy 180 m`、`bench 55 m`、`information/stairGuard 60 m`、`portal 200 m`、`okubo 250 m`、`oguard 320 m` 等）的分站/分块视锥剔除或逐帧按相机距离动态更新 `InstancedMesh` 可见子集（停靠新宿时不提交 1.2 km 外新大久保的 32 跨高精雨棚与立柱，反之亦然），保证全通道 `draw calls ≤ 400` 且主视图峰值三角形稳落 **`≤ 900,000`**（`< 1,000,000` 门控）。
  2. **Chrome 兼容档 CPU P95 `7.421 ms` → `≤ 6.0 ms` 与 10× 进出堆稳定性**：排查并消除 `packages/rail-3d-scene/src/engine.ts` / `world-adapters.ts` / `sky-ibl-shadow.ts` 中每帧冗余矩阵重算、重复对象分配、频繁材质遍历或 `compat` 档不必要更新，令 Chrome 与 Edge 的 `default` & `compat` 四组 `profile-3d.mjs --enforce` 全部退出 `0`（CPU P95 `≤ 6 ms`、帧间隔 P50/P95/P99 全过），并复核 10× 进出整页 JS heap 平稳无持续增长。
  3. **夜景 K4 近侧车窗亮度（`1.64` → 清晰可读）与轨床运动差分核验**：在 `packages/rail-3d-scene`（`e235-assembler.ts` / `sky-ibl-shadow.ts`）于 `night`/`blue_hour` 为 E235 外部客室窗叠加柔和暖白室内发光/反射微调（模拟真实东京夜间山手线亮灯车厢），同时严守曝光钳位 `[0.88, 1.38]` 与客舱切入隐藏 `mat_e235_glass_ext` 规则；复跑 `shots-3d.mjs` 检查 K4 夜景近侧车窗选区亮度显著提升且 K1 轨床运动差分无共面闪烁，并确保 `bundle.spec.ts` 入口仍 `< 200 KiB gzip`。
- **Stage 2 · 双线无损汇合与终签（Codex GPT-6.2 Sol · 等 Morii 确认功能线 `integration/phase-3.5` W5 封板后启动）**：合并最终冻结的 `integration/phase-3.5`（截至 2026-12-16 13:22 功能线已至 `3641205`，已完成 14/15 仅余 `W5-S4`），消解极少量入口/字体/锁文件冲突，跑通全仓新旧测试 + 21 项 3D E2E + 四组 `profile-3d.mjs --enforce` + 署名与授权终审，产出最终发布候选 `docs/dispatch/reports/p35-3d-exit.md`。

## Stage 1 验收与合入记录（总控 2026-12-15）
- **候选提交 / 报告**：`feat/p35-3d-exit` @ `833d3272f0eef4e7f8ebce14cf13de2dd34b28d1`（代码 `d845eae`，11 文件全部合规，零测试/门控阈值修改，零删除 `W1-S4 R1` 近景细节，两笔提交仅含 Gemini 署名）· [p35-3d-exit.md](../../reports/p35-3d-exit.md)
- **集成线合入**：纯 `--no-ff` 合入 `integration/phase-3.5-3d@80bad7c26fac06640989f82a4222de7f43766971`（无署名行）。
- **核心门控清零实绩**：
  - 主视图峰值三角形：`1,906,135` → **`818,536–825,550`**（`≤ 1,000,000` PASS）；全通道 draw calls `252` → **`94`**（兼容档 `227` → **`90`**，`≤ 400` PASS）。
  - Chrome/Edge × default/compat 四组 `profile-3d.mjs --enforce` 全部退出 **`0`**（Chrome 兼容档 CPU P95 `7.421 ms` → **`3.370 ms`**，10× 进出 `0` 残留 GL 上下文）。
  - 夜景 K4 近侧车窗平均亮度 `1.64` → **`124.81`**（蓝调 `119.87`），K1 静止差分 `0`，48 回归图 + 32 差分热图 0 报错。
- **主控独立复核（`80bad7c`，隔离 `$env:TURBO_CACHE_DIR`）**：`pnpm check`（Biome 849 文件 + 19/19 typecheck）退出 0、`@senkiro/rail-3d-scene` 22/22 退出 0、`@senkiro/rail-3d-assets` 57/57 退出 0、`@senkiro/web build` 退出 0、Playwright 21/21（`bundle.spec.ts` + `p35-3d-corridor.spec.ts` + `p35-3d-isolation.spec.ts`）退出 0（入口 **`198.4 kB gzip`**）。
- **Stage 1.1 定向微修合入（总控 2026-12-16，`1212185` ← 候选 `60eaa2f`）**：已修复 `corridor-hero-loader.ts` 跨 GLB 同名带贴图材质串图瑕疵（带 7 类贴图通道按 `${key}:${mat.name}` 隔离去重，无贴图纯色材质继续共享；`stage2-real-assembly.test.ts` 增补回归单测）；主控在 `1212185` 复核 `pnpm check`（19/19）、`rail-3d-scene` 23/23、`web build` 与 `p35-3d-isolation.spec.ts` 7/7（含 `atlas_404`）全退出 0。
- **余留可选观察项**：集显补充验证（如需要）。

## 独立窗口启动词（Stage 1 · 3D 门控清零 · 总控定稿 2026-12-14）

```text
你负责 SENKIRO Phase 3.5 3D 并行线收官任务 P3.5-3D-W4【Stage 1 · 3D Exit Gate 门控清零】（执行模型 Gemini 4 Neon）。在 E:\Workteree\SENKIRO\p35-3d-exit 打开独立窗口，分支 feat/p35-3d-exit。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile --ignore-scripts。若目录不存在，执行 git -C "E:\SENKIRO\worktrees\integration-phase-3.5-3d" worktree add "E:\Workteree\SENKIRO\p35-3d-exit" feat/p35-3d-exit 自行挂出。严禁在 E:\SENKIRO（main 检出）或 E:\SENKIRO\worktrees\integration-phase-3.5（功能线集成树）中写入，暂不合并 integration/phase-3.5（留给 Stage 2），严禁修改或削弱任何测试/性能门控阈值（含 bundle.spec.ts 200 KiB、profile-3d.mjs --enforce 1,000,000 三角形与 6 ms CPU P95 门槛），也不要删除 W1-S4 R1 的近景精模细节。本线集成目标为 integration/phase-3.5-3d。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5-3d 下 docs/dispatch/phase-3.5/3d/w4-exit-gate.md 全文（含「分段执行策略」）、docs/dispatch/reports/p35-3d-qa-harness.md（W3-S2 完整实测数据）、packages/rail-3d-assets/src/manifests/corridor-hero.ts（lodDistancesM）、packages/rail-3d-scene/src/adapters/corridor-hero-loader.ts、packages/rail-3d-scene/src/engine.ts、e235-assembler.ts 与 docs/dispatch/HANDOFF_PROTOCOL.md。
请集中攻克 W3-S2 实测暴露的 3 项门控阻塞：
1. 默认档/兼容档主视图峰值三角形 1,906,135 → ≤ 900,000（≤ 1,000,000 门控）：在 packages/rail-3d-scene 中基于 corridorHeroAssets.*.lodDistancesM 对高精英雄 InstancedMesh 实施按相机距离与视锥的动态可见子集/分站分块剔除（近景全保留，1.2 km 外对端车站与远距门架/桥构不提交），保持全通道 draw calls ≤ 400。
2. Chrome & Edge 兼容档 CPU P95 7.421 ms → ≤ 6.0 ms（且默认档同步保持优异）：消除 engine.ts / world-adapters.ts / sky-ibl-shadow.ts 每帧冗余遍历与临时对象分配，复核 10× 进出整页 JS heap 走势平稳无泄漏。
3. 夜景 K4 近侧车窗亮度（1.64 → 清晰可读）与 K1 轨床差分核查：在 night/blue_hour 为 E235 外部客室窗增加柔和暖白室内发光表现（严守 [0.88, 1.38] 曝光钳位与切入客舱隐藏 mat_e235_glass_ext 规则），复跑 shots-3d.mjs 打开核看 K4 夜景图与 K1 运动差分热图。
验证要求（全部使用工作树内独立 $env:TURBO_CACHE_DIR，临时截图与 JSON 写仓库外，绝不入库）：
- pnpm check（19/19）、pnpm --filter @senkiro/rail-3d-scene test、pnpm --filter @senkiro/rail-3d-assets test、pnpm --filter @senkiro/web test、pnpm build 全部退出 0；
- 生产预览下复跑 profile-3d.mjs --enforce 覆盖 Chrome default / Edge default / Chrome compat / Edge compat 四组均退出 0（三角形 ≤ 1,000,000、CPU P95 ≤ 6 ms、draw calls ≤ 400、帧间隔全过）；
- 复跑 shots-3d.mjs（0 报错，逐张核看夜景 K4 与 K1 差分）与 21 项 Playwright E2E（p35-3d-corridor.spec.ts + p35-3d-isolation.spec.ts + bundle.spec.ts 全部 21/21 退出 0，入口 < 200 KiB gzip）。
署名：每笔提交正文后空一行，只加 Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>，每次提交后用 git log -1 --format=%(trailers) 核对。完成后提交 docs/dispatch/reports/p35-3d-exit.md（标注 Stage 1 3D 门控清零完成），回交 READY_FOR_MERGE、完整 HEAD、全部命令退出码与四组 --enforce 实测对比表。合并和推送由主控 P3.5-3D-Coord 负责。
```
