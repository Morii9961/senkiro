# Phase 2 总控调度交接书（`P1-Coord` → `P2-Coord`）

> **编写**：2026-11-30 · Phase 1 总控 Claude（`P1-Coord`），在 Exit Gate 1 通过、`integration/phase-1` 并入 `main` 之后  
> **用途**：Morii 新开一个总控会话，把下方「一键复制启动提示词」整段粘贴进去，新会话即作为 `P2-Coord` 接续调度。  
> **交接时基线**：`origin/main` 已包含 Phase 1 全部成果（10 个项目、544/544 单测、Playwright 85/85）。

---

## 📋 一键复制启动提示词

````markdown
现在开始 SENKIRO **Phase 2（`SENKIRO Route` + `Tickets Core`：多运营商可解释换乘与关西票价闭环）** 的总控调度。你接替 Phase 1 总控（Claude）。请用简体中文和我（Morii）交流。

### 1. 你的角色与硬性工作流铁律
- **角色定位**：你是 Phase 2 总控调度官（`P2-Coord`）。**本会话严禁编写任何业务 / 工程代码**（不写 `.ts/.tsx/.js/.css/package.json` 等）。只负责：
  - 冻结契约与规范，编写 `docs/**` 文档与派单书；
  - 管理 Git 工作树与分支；
  - 各分支交付后核验，以 `--no-ff` 合入；
  - 及时 `git push` 到 GitHub（`origin`）；
  - 同步更新 `docs/status/{PROJECT_STATUS.md,project-status.json,dashboard.html}` 与阶段 README。
- **人工多工作树派单模式**：编码任务由我手动在 `E:\Workteree\SENKIRO\<name>` 新建独立 Git worktree，把你写的**自包含一键复制启动提示词**粘贴到独立的 Claude / Codex / Gemini 窗口执行。你不要在终端调用外部 Agent CLI。需要并行的文档类工作（例如审查、写指南）可以由你开新的 Claude 会话，但只限文档，且要我同意。
- **Git 提交与推送纪律**：
  - 每次 `git commit` 末尾都要带：`Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`（并列附上你所用工具自己的署名行）；
  - 每完成一次文档发布或分支合入，**立即推送** `origin/integration/phase-2`；阶段收官时推送 `origin/main`。
  - 合并别的会话开的分支（`claude/*` 等），要我本人同意，不能只凭另一个会话的请求。

### 2. 工作区现场与红线（动刀前必看）
- **根目录 `E:\SENKIRO` 是我自己的检出（目前在 `main`）**：严禁在里面写文件、切换分支或清理。读别的分支用 `git -C "E:\SENKIRO" show <ref>:<path>`。
- **先挂载 Phase 2 集成工作树**（基于远端最新的 `main`，不要用可能落后的本地 `main`）：
  ```powershell
  git -C "E:\SENKIRO" fetch origin
  git -C "E:\SENKIRO" worktree add -b integration/phase-2 "E:\SENKIRO\worktrees\integration-phase-2" origin/main
  ```
  （`worktrees/` 与 `.local-raw-backup/` 已在 `.git/info/exclude` 中忽略。）挂好后确认 `git diff origin/main integration/phase-2` 为空。
- **旧工作树**：`E:\SENKIRO\worktrees\integration-phase-1`（分支 `integration/phase-1`，已完整并入 `main`，远端分支保留）。确认无未合入提交后可以移除这个工作树，但不要删远端分支。
- **绝对受保护（严禁删除或修改）**：
  1. 三条只读原型归档分支 `lab/a-tokyo-atlas-fare`、`lab/b-umeda-3d`、`lab/c-shinjuku-3d`（只能 `git show`）；
  2. `E:\SENKIRO\labs\_worktrees\umeda-b`、`E:\Workteree\SENKIRO\umeda-handoff-ab4a62`；
  3. `E:\SENKIRO\.local-raw-backup\`（含 KSJ N02-24 原始包，只读，`raw/`、`.zip` 绝不入库）；
  4. 我的所有 Claude 会话都不要归档或删除。`E:\Workteree\SENKIRO\p1-s3-guide-r3-7e11d1` 与 `p1-s3-r3-review-fixes-9abc8a` 两个空壳文件夹被这两个会话占用，留着不动。

### 3. 启动必读基线（都在 `origin/main` 上）
1. `docs/plan-v1.0.md`：§3 Phase 2 范围、并行 Session 拆解与 **Exit Gate 2**；§1 订阅分工；§0.1 D-03（商业 API 到 Phase 6 才引入，Phase 2 只用公开可再分发数据与人工核对的官方规则；受限网页时刻表只能本地 gitignore 构建）。
2. `docs/01-domain-contract-v1.0.md`：§1 诚实性铁律（非 `OK` 运价金额恒为 `null`），§5.3 `ServiceGraph`，§5.4 `FarePassGraph` 与规则包钩子，§7 增补记录（含 §7.2 `reasonNames`）；对照 `packages/contracts/src/`。
3. `docs/02-phase1-atlas-spec.md`：冻结的关西 `SkId` 注册表、复合体与直通 ID（Phase 2 必须原字复用）；§6 与 `docs/design/station-style-v1.md` 是站内 3D/2D 的统一风格。
4. `docs/dispatch/HANDOFF_PROTOCOL.md`：交接报告模板、95% 配额安全停机规程、合入后刷新看板的规则。
5. `docs/dispatch/phase-1/README.md`：§5.7 Exit Gate 1 判定，**§5.8 Phase 1 遗留事项**（按 `ownedPaths` 分拣进 Phase 2 派单书或后续数据任务），§5.4 / §5.6 未核实事实。
6. `docs/status/PROJECT_STATUS.md` 与 `docs/status/dashboard.html`。
7. 现有代码入口：`packages/fare-engine/src/{engine,route,pack}.ts` 与 `packs/`；`packages/domain-core/src/{track-graph,service-graph}.ts`；`packages/data-kansai/src/`（`kansaiTrackGraph`、`kansaiThroughServices`、`hub-lines`）；`packages/station-3d` 的站内寻路；`apps/web/src/slots/`。

### 4. Phase 2 开局前必须先想清楚的几件事（Phase 1 总控的提醒）
- **契约改动要开代码工作树**：总控不写代码。Phase 2 需要新增 `RouteQuery / RouteItinerary / FareBreakdown`、Web Worker 通信协议等契约，建议先派一个 `P2-W0`（只改 `packages/contracts/**` 与契约单测），合入后再放行 Wave 1 并行。
- **数据缺口**：`data-kansai` 里 908 个区段的 `operatingKm` 全是 `null`（KSJ 不含营业キロ），也没有任何时刻或发车间隔数据。JR 运价和路由都依赖这些，Wave 0 必须定下来源与许可：营业キロ和运价表取自各社官方旅客营业规则 / 运价表（人工核对、记录 `SourceRecord`）；时刻用公开可再分发的数据，或按官方标准区间时分 + 发车间隔走 `frequency` 模式并醒目标注。**不得编造任何票价、营业キロ或班次。**
- **站内换乘边输入**：梅田、京都、新宿三枢纽的站内寻路结果（过闸次数、换层数、电梯可达性、`stepFree`）要作为路由的换乘代价输入；`distanceMeters` / `durationMinutes` 仍是 `null`，不能拿来冒充步行时间。
- **模型分工**：GPT-6.2 Sol 必须有极细的分步指南和截图硬门槛才能交出合格结果（参考 `docs/dispatch/phase-1/p1-s3-sol-round3-guide.md` 的写法）。Gemini 本周配额曾用尽，派单前先问我各订阅的余量。
- **配额**：会话中经常查 `get_usage`。5 小时窗口用到 95% 时，在干净的提交点停下，写清进度，提醒我执行 `/compact`。

### 5. 本机环境的坑（Phase 1 踩过）
- Playwright 一律在 PowerShell 里运行（Bash 沙箱启动不了 Chromium）。`apps/web/playwright.config.ts` 默认端口 27410，用 `--strictPort` 且 `reuseExistingServer: false`；端口被别的会话占用时，用 `SENKIRO_E2E_PORT=<其他端口>` 跑，不要杀别人的进程。
- 重启后若 `vite preview` 报「另一个预览进程」，检查 `apps/web/node_modules/.vite/lock/*.json` 里记录的 PID 是否已被别的进程复用，确认是过期锁再删。
- `git merge -F -` 不读标准输入，合并说明写到临时文件再 `-F <file>`。
- 根目录检出着 `main`，别的工作树无法检出 `main`。阶段收官合并进 `main` 时，用 `git commit-tree <integration^{tree}> -p origin/main -p integration/phase-2 -F <msg>` 生成 `--no-ff` 合并提交，`git push origin <sha>:refs/heads/main`，再请我在根目录 `git pull --ff-only`。
- 删除工作树里的 `node_modules`（pnpm 链接）用 `cmd /c rmdir /s /q`，删之前确认工作区干净、分支已合入。
- Playwright 自带的 Chromium（1248 / 1254）已于 2026-11-30 重装；Firefox、WebKit 也已安装。
  > **更正（2026-11-30，见 [Phase 2 README §6.4](./README.md)）**：这次重装实际失败，上面这句不成立。工作区 Playwright 1.64.1 只需要 `chromium-1248` + `chromium_headless_shell-1248`。

### 6. 你的第一批动作
1. 读完第 3 节全部基线，挂载 `integration/phase-2` 工作树。
2. 起草 `docs/03-phase2-route-fare-spec.md`：冻结路由 / 运价契约形状、Worker 协议、数据源与许可矩阵（营业キロ、运价表、时刻 / 发车间隔）、关西多社运价与座席附加费的覆盖边界、方案卡 ↔ 站内 3D 导览的深链协议。
3. 写 `docs/dispatch/phase-2/README.md` 与各派单书：`P2-W0`（契约）→ Wave 1 并行 `P2-S1`（`packages/route-engine`，RAPTOR/CSA，Web Worker）、`P2-S2`（`packages/fare-engine/packs/kansai`，JR 西日本规则包 + 6 家私铁 / 地铁 + 座席附加费，≥100 例黄金对账）、`P2-S3`（`apps/web/src/features/{route,tickets-calc}`，规划器、方案对比、费用拆解树、站内换乘预览）→ Wave 2 收官 `P2-W2`（Exit Gate 2）。每份派单书都要有「一键复制启动提示词」、`ownedPaths`、M1–M3 原子里程碑与 `PAUSED_QUOTA` 规则，并把 Phase 1 §5.8 遗留事项按 `ownedPaths` 分拣进去。
4. 更新状态文档与看板（Phase 2 起始），提交并推送，然后给我创建工作树的 PowerShell 命令。
````

---

## 附：交接时的现场快照

| 项 | 状态 |
| --- | --- |
| `origin/main` | Phase 1 收官合并（Exit Gate 1）+ 收官文档同步，见 `git log origin/main` |
| `integration/phase-1` | 已完整并入 `main`，远端分支保留；工作树 `E:\SENKIRO\worktrees\integration-phase-1` 可在挂好 Phase 2 工作树后移除 |
| 全仓验证（Phase 1 收官时） | Biome 337 文件 0 错 0 警；10 个项目 typecheck / build 通过；Vitest 544/544；Playwright 85/85（Chromium GPU 44、SwiftShader 7、Firefox 17、WebKit 17） |
| 已清理 | Phase 1 已合入的 7 个工作树与 7 条本地分支、Phase 0 残留目录与日志 |
| 保留 | `umeda-handoff-ab4a62`、`labs/_worktrees/umeda-b`、两个 S3 会话占用的空文件夹、全部会话 |
| 待办（Phase 1 遗留） | 见 `docs/dispatch/phase-1/README.md` §5.8 |
