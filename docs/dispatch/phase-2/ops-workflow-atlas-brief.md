# OPS-VIZ 派单书 · SENKIRO 総合指令盤（多 Agent 并行工作流全周期可视化）

| 项 | 值 |
| --- | --- |
| 定位 | 独立支线工程可视化单元（不阻断 Phase 2 `Exit Gate 2`） |
| 指定模型 | GPT / Codex（建议推理强度 **High** 或 **Extra High**） |
| 分支 / 基准 | `feat/ops-workflow-atlas` ← `origin/integration/phase-2` |
| 工作树 | `E:\Workteree\SENKIRO\ops-workflow-atlas` |
| `ownedPaths` | `docs/status/workflow-atlas.html`；`docs/status/workflow-atlas/**`（含构建与校验脚本、数据快照）；`docs/dispatch/reports/ops-workflow-atlas.md` |
| 报告 | `docs/dispatch/reports/ops-workflow-atlas.md` |

> **零冲突隔离声明**：本单元不得修改任何 `packages/**`、`apps/**`、根 `package.json`、`pnpm-lock.yaml`、其他 `docs/dispatch/**` 派单书，也不得修改主控日常更新的 `docs/status/{PROJECT_STATUS.md,project-status.json,dashboard.html}`。因此与正在收尾的 `P2-D1` M3.1 及随后的 `P2-W2` **100% 路径正交、零合并冲突**。

---

## 1. 创意定位：SENKIRO 総合指令盤（CTC × 列車運行図表 ダイヤグラム）

SENKIRO 的品牌内核是「線・記・路」（Every line, a story.）。为了直观、震撼且 100% 忠于仓库事实地回溯整套多 Agent 并行工作流，我们将全项目从原型到主线的演进映射为**日本铁道総合指令所（Centralized Traffic Control）× 列车运行图（ダイヤグラム / Marey Train Diagram）**：

- **物理隔离股道（番線）** ＝ `E:\Workteree\SENKIRO\<slug>` 并行工作树与独占 `ownedPaths`；
- **閉塞区間（Block Sections）** ＝ 各阶段的 Wave 0 / Wave 1 / Wave 2 波次推进；
- **有种别运行列车（`P几-W0 / S1–S4 / D1 / W2`）** ＝ 每个实战单元的生命周期（含 `M0–M4` 停站里程碑）；
- **渡線道岔汇合（Turnout）** ＝ 主控在 `integration/phase-X` 上的 `--no-ff` 核验合入与 `git commit-tree` 并入 `main`；
- **出発・場内信号機（Signal）** ＝ `Exit Gate 0 / 1 / 2` 的全仓 `TURBO_FORCE=true` 清缓存与跨浏览器验收绿灯；
- **乗務員交代（Crew Relay）** ＝ 95% 配额安全停机后的跨模型无缝接力（如 `P0-S1/S2` Claude → Codex、`P2-Coord` Claude → Gemini、`P2-D1` Codex → Gemini → Codex）；
- **運転整理（Dispatch Orders & Rescue）** ＝ `Contract Request` 裁定特批（如 `P2-S2` CR-01、`P2-S1` 运行日与 M4 直通边界裁定）以及 `P1-S3` R2 抑止退回 → R3 第三轮极细指南救援 → Opus 验收开通的历史弧线。

---

## 2. 视觉与排版系统（零外部 CDN、双击即开）

1. **双主题可切换（右上角指令开关 + `localStorage` 记忆）**：
   - **CTC 指令盘深色（默认）**：深石板底 `#0F141A`、盘面墨灰 `#161D26`、轨道刻线 `#273240`、冷白读数 `#E6EDF5`、信号绿 `#22C55E`、警戒琥珀 `#F59E0B`、抑止朱红 `#EF4444`。
   - **ダイヤ図时刻表和纸浅色**：铁道运行图纸米白 `#F7F5EE`、网格细线 `#DDD8CB`、铅字浓墨 `#181C20`，印刷级高对比度。
2. **三大 Agent 专属车种识别色**：
   - **Claude**（架构 / UI / 主控）：琥珀铜 `#D97757`
   - **Codex**（契约 / 引擎 / 数据 / 指南攻坚）：青钢蓝 `#38BDF8`
   - **Gemini**（数据 / 主控接力 / 补丁救援）：靛紫青 `#818CF8`
   - 跨模型接力区段在运行线上明确绘制「司乘交代分割点 + 接力徽章」。
3. **字体与读数规范**：标题使用日文/中文黑体工业感字重，全部 Commit SHA、测试计数、包名、路径、时间戳、増删行数强制等宽字体（`JetBrains Mono` / `Cascadia Mono` / `Consolas`）与 `font-variant-numeric: tabular-nums`。

---

## 3. 五大核心交互模块（全部基于仓库真实提取数据）

1. **主舞台 · 全周期多轨运行图（Interactive SVG Train Diagram）**
   - 完整覆盖全部 **22 个实战单元** + `Phase 3–6` 远景虚线蓝图：
     - **先行原型（Lab A / B / C）**：`Lab A`（`lab/a-tokyo-atlas-fare@9244196`）、`Lab B`（`lab/b-umeda-3d@b2ed773`）、`Lab C`（`lab/c-shinjuku-3d@19b2daa`）及迁移至 Phase 0 三股的映射线。
     - **Phase 0（Monorepo 筑基，6 单元）**：`P0-Coord`、`P0-W0`、`P0-S1`（Claude→Codex）、`P0-S2`（Claude→Codex）、`P0-S3`、`P0-W2`（`Exit Gate 0` 并入 `main@0f7b764`，`307/307` + E2E `10/10`）。
     - **Phase 1（京阪神 Atlas，6 单元）**：`P1-Coord`（跳过 `P1-W0` 裁定）、`P1-S1`、`P1-S2`、`P1-S3`（R1/R2 退回 → `p1-s3-sol-round3-guide.md` 救援 → `8d94f82` 开通）、`P1-S4`、`P1-W2`（`Exit Gate 1` 并入 `main@45156b1` / `cca0715`，`544/544` + E2E `85/85`）。
     - **Phase 2（Route + Tickets Core，7 单元）**：`P2-Coord`（Claude→Gemini 接力）、`P2-W0`（`76fd655`）、`P2-D1`（Codex→Gemini→Codex；M1 `3a58591`、M2/M3 `d163027`、M3.1 进行中）、`P2-S1`（Codex→Gemini M4；`ca83558` + `9976cce`）、`P2-S2`（Codex→Gemini 补丁；CR-01 `c9f4f67` + `19e738e` + `cb88a69`）、`P2-S3`（`bd9526c`，E2E `91/91`）、`P2-W2`（待启动，诚实标为未开始/等待前置）。
     - **Phase 3–6 远景轨道**：清晰标注后续蓝图与 Phase 2 移交钩子（如 `LocalDb` 合成行反例、新宿线路对齐、Dependabot 依赖升级等），与已实现轨道用虚线区分。
   - **顶部控制条**：阶段快速跳转（全部 / Labs / P0 / P1 / P2 / P3–6）、按执乘模型高亮（Claude / Codex / Gemini / 仅看接力单元）、按 **11 个 Monorepo 包** 反向高亮（点选任意包即高亮历史上修改/构建过该包的全部单元）、缩放与搜索框即时过滤。
2. **联动下部 · 测试与质量闭塞遥测曲线（Telemetry Strip & Time Scrubber）**
   - 与主运行图共享演进次序，绘制真实 Vitest 单测数阶梯曲线（`0 → 75 → 307 → 364 → 384 → 486 → 503 → 544 → 619 → 692 → 738 → 913 → 920 → 921 → 932+`）与 Playwright E2E 跃升节点（`10/10 → 20/20 → 85/85 → 91/91`）；
   - 配「历史回放滑块（Scrubber）」，拖动时实时高亮截至该合入点的已完成单元、已解锁包与真实测试总数。
3. **右侧详情抽屉 · 列車行路カード（Unit Deep-Dive Drawer）**
   - 点击任意单元列车或 `--no-ff` 汇合道岔节点即滑出（支持 `Esc` 关闭）：
     - 单元身份、定位、所属波次、状态、模型接力链；
     - 基准 Commit、最终/各阶段合入 SHA、工作树路径、分支名、改动文件数与代码增删行数（源自真实 `git diff --shortstat`）；
     - 里程碑 `M0–M4` 完成轨迹与实跑验证数字（单测、Biome 文件数、E2E 配置与耗时、打包体积）；
     - 关键调度事件（`Contract Request`、退回返工、主控裁定、95% 配额交接点）与移交下游事项；
     - 仓库相对路径外链直达对应 `brief.md` 与 `reports/*.md`。
     - 该分支真实 Git 提交清单（按时间倒序/正序展示真实 SHA 与 Commit Subject）。
4. **切换视图 · `ownedPaths` 連動鎖閉表（Zero-Conflict Interlocking Matrix）**
   - 按 `Phase 0 Wave 1`、`Phase 1 Wave 1`、`Phase 1 Wave 2`、`Phase 2 Wave 1` 四个并行断面，展示「单元 × 包/目录」的白名单锁定矩阵：独占读写格、只读开发依赖格、主控特批单文件豁免格（如 `P1-W2` 的 `reasonNames`、`P2-S2` 的 `CR-01`），直观证明并解释零合并冲突的工程原理。
5. **机制面板 · SENKIRO 多 Agent 协同宪章（Protocol Panel）**
   - 可折叠/标签页展示核心协作铁律与全局实时统计卡片（累计提交数、总合并道岔数、跨模型接力次数、平均/峰值并行路数、总测试数与当前健康度），全数源自 `atlas-data.json` 真实汇总。

---

## 4. 数据真实性与纯 Node 构建脚手架（零编造铁律）

- 新建 `docs/status/workflow-atlas/build-atlas.mjs`（只用 Node 内置模块 `node:fs`、`node:path`、`node:child_process`，零第三方依赖）：
  1. 只读读取当前 `HEAD` 及只读引用 `lab/a-tokyo-atlas-fare`、`lab/b-umeda-3d`、`lab/c-shinjuku-3d` 的真实 Git DAG（`git log`、`git merge-base`、`git diff --shortstat`），**严禁切换分支、修改任何其他分支或触碰任何其他工作树**；
  2. 解析 `docs/dispatch/{phase-0,phase-1,phase-2}/README.md`、`docs/dispatch/reports/*.md`、`docs/lab-reports/scores.md`、`docs/status/project-status.json` 提取已验证事实，并与手写的单元结构元数据（模型接力标签、关键裁定摘要、白名单矩阵定义）合并；
  3. 产出格式化 JSON `docs/status/workflow-atlas/atlas-data.json` 与完全自包含的离线单页 `docs/status/workflow-atlas.html`（数据直接内联进 HTML 脚本标签，同时与 `atlas-data.json` 保持完全一致）；
  4. 支持 `node docs/status/workflow-atlas/build-atlas.mjs --check`：校验全部引用的 Commit SHA 在仓库中真实可达（`git cat-file -e`）、全部引用的文档相对路径真实存在、未完成的单元如实标记为待开始，且当前 `workflow-atlas.html` / `atlas-data.json` 与重跑结果逐字节一致。

---

## 📋 一键复制启动提示词（在 `E:\Workteree\SENKIRO\ops-workflow-atlas` 粘贴给 Codex）

````markdown
你是 SENKIRO 项目的 `OPS-VIZ` 独立工程可视化单元：打造一套契合日本铁路美学、数据 100% 源自真实 Git 历史与调度归档的 **「SENKIRO 総合指令盤（CTC × 列車運行図表 ダイヤグラム）」**，让 Morii 能在一个离线双击即开的网页里完整回溯 Lab A/B/C、Phase 0、Phase 1、Phase 2 全部 22 个实战单元（`P几-Coord / W0 / S1–S4 / D1 / W2`）的并行协作、跨模型接力、契约裁定、返工救援、白名单锁闭与测试跃升。用简体中文交流与写报告，Git 提交说明用英文。

## 0. 工作区与硬边界
- 工作树：`E:\Workteree\SENKIRO\ops-workflow-atlas`，分支：`feat/ops-workflow-atlas`，基于 `origin/integration/phase-2`。
- 先核对工作区：
  ```powershell
  git status --short --branch
  ```
- **独占白名单 `ownedPaths`**：
  - `docs/status/workflow-atlas.html`
  - `docs/status/workflow-atlas/**`
  - `docs/dispatch/reports/ops-workflow-atlas.md`
- **绝对红线**：
  - 严禁修改 `packages/**`、`apps/**`、根 `package.json`、`pnpm-lock.yaml`、其他 `docs/dispatch/**` 派单书，以及 `docs/status/{PROJECT_STATUS.md,project-status.json,dashboard.html}`（确保与 `P2-D1` / `P2-W2` 零冲突）。
  - 严禁切换分支、修改任何其他工作树或触碰 `lab/*`、`E:\SENKIRO\.local-raw-backup\`；读取 Lab 历史只能只读 `git log` / `git show <ref>`。
  - 严禁引入任何外部 npm 依赖或在线 CDN 资源（字体、图标、CSS、JS 全纯手写原生实现，保证断网 `file://` 双击即开）。
  - 严禁提交任何 `.png` 截图或临时文件到仓库；截图只放在 git 忽略目录（如 `apps/web/playwright-report/ops-viz/`）。

## 1. 必读真实数据源（严禁编造任何 SHA、数字或日期）
1. `docs/dispatch/phase-2/ops-workflow-atlas-brief.md`（你的完整设计规范）。
2. `docs/lab-reports/scores.md`（Lab A / B / C 归档指标与迁移映射）。
3. `docs/dispatch/{phase-0,phase-1,phase-2}/README.md`（全三期依赖拓扑、波次、`ownedPaths` 矩阵、全部合入核验记录与裁定）。
4. `docs/dispatch/reports/{p0,p1,p2}-*.md` 全部交接报告与 `docs/dispatch/phase-1/p1-s3-sol-round3-guide.md`。
5. `docs/status/{PROJECT_STATUS.md,project-status.json,dashboard.html}` 与 `docs/brand-v1.0.md`。
6. 真实 Git 提交历史：`git log --merges`、`git log <merge>^1..<merge>^2`、以及只读分支 `lab/a-tokyo-atlas-fare`、`lab/b-umeda-3d`、`lab/c-shinjuku-3d`。

## 2. 里程碑（每步校验通过后英文提交一次，末尾附项目 Co-authored-by）

- **M1 · 纯 Node 真实数据提取与校验器（`docs/status/workflow-atlas/build-atlas.mjs` + `atlas-data.json`）**
  - 使用纯 Node 内置 API（`node:fs`、`node:path`、`node:child_process`）编写 `build-atlas.mjs`：
    - 从当前 Git 仓库只读提取全周期真实合并树与各分支提交序列（每个实战单元的基准 SHA、合入 SHA、提交列表 `hash/date/author/subject`、非合并提交真实增删文件与行数统计 `--shortstat`、参与模型标签）；
    - 从各阶段 `README.md` 与 `reports/*.md` 提取经过主控复跑/原型自报告的真实测试总数、E2E 通过数、Biome 文件数、关键裁定、接力说明与白名单矩阵；
    - 对于尚未合入的在途/待开任务（如 `P2-D1` M3.1、`P2-W2`）及 `Phase 3–6`，如实标记状态，严禁编造未发生数字；
    - 实现 `--check` 模式：校验每条记录的 commit SHA 在仓库存在、引用的 `brief`/`report` 文件路径真实存在、测试曲线数字单调合理、且重复运行生成 `atlas-data.json` 无漂移。
  - 运行 `node docs/status/workflow-atlas/build-atlas.mjs` 与 `node docs/status/workflow-atlas/build-atlas.mjs --check` 通过后提交 M1。

- **M2 · 主运行图与行路详情抽屉（`docs/status/workflow-atlas.html` 核心骨架）**
  - 让 `build-atlas.mjs` 将 `atlas-data.json` 与界面模板合成为完全自包含的 `docs/status/workflow-atlas.html`（保留可编辑源码结构置于 `docs/status/workflow-atlas/` 内，例如 `template.html` / `styles.css` / `app.js`，由 `build-atlas.mjs` 内联打包进 `docs/status/workflow-atlas.html`，既方便维护又保证单文件双击打开无 CORS 问题！）。
  - 实现「**CTC 指令盘深色（默认）** / **ダイヤ図和纸浅色**」双主题切换、三大 Agent（Claude 琥珀铜 `#D97757` / Codex 青钢蓝 `#38BDF8` / Gemini 靛紫青 `#818CF8`）视觉编码与司乘交代分割徽章。
  - 实现 **主舞台 Interactive SVG 多轨列车运行图**：
    - 纵轴按真实并行物理轨道排布（`Coord` 主控道、`Wave 0` 契约道、`Wave 1` 平行三/四线、`Wave 2` 收官道、`Lab` 试验道与 `Phase 3–6` 远景虚线道）；
    - 横轴按演进闭塞区间推进（Lab A/B/C → Phase 0 → Phase 1 → Phase 2 → Phase 3–6），全部 22 个单元以精美列车时刻条与 `M0–M4` 停站圆点呈现；
    - 清晰绘出 `--no-ff` 渡线道岔汇合弧线、`P1-S3` R2 抑止红灯退回 → R3 救援开通脉冲线、`P2-S2` CR-01 特批标记与 `P2-D1` 分段增量合入（M1 先合再接 M2/M3）；
    - 支持顶部按阶段聚焦、按执乘模型筛选、按 11 个 Monorepo 包反向追踪高亮与关键词即时搜索；
    - 实现右侧 **列車行路カード** 详情抽屉：点击任意单元列车或合入节点，展示全部 SHA、工作树、模型接力史、里程碑、白名单、`git shortstat`、真实 Commit 时间线、核心裁定及对应 `brief`/`report` 相对路径链接（支持 `Esc` 关闭）。
  - 重新运行 `build-atlas.mjs` 与 `--check` 通过后提交 M2。

- **M3 · 测试遥测回放器、联动锁闭表、机制面板与 Playwright 双主题截图自检**
  - 完善运行图下方的 **联动遥测曲线与历史回放滑块（Telemetry & Time Scrubber）**：绘制真实 Vitest 阶梯曲线与 Playwright E2E 跃升徽章，拖动滑块动态回放项目从 `0 → 932+` 测试、从 0 到 11 个包的成长历程。
  - 完善标签页切换视图：**`ownedPaths` 連動鎖閉表**（展示 P0-W1、P1-W1、P1-W2、P2-W1 四个并行切面的包级独占/只读/特批格）与 **多 Agent 协同机制盘**（提炼五大铁律与真实全局统计 KPI）。
  - 运行完整校验与 **Playwright 视觉自检（PowerShell，零 `.png` 入库）**：
    - 编写临时（或置于 `docs/status/workflow-atlas/verify-ui.mjs`，**确保截图输出到 git 忽略路径如 `apps/web/playwright-report/ops-viz/`**）只读验证脚本，通过 `createRequire` 解析 `apps/web` 已安装的 `playwright`（使用无头 Chromium），以 `file://` 直接打开 `docs/status/workflow-atlas.html`：
      1. 断言零 `console.error` 与零 `pageerror`；
      2. 校验 SVG 运行图所有单元标签碰撞与边界、切换深浅色主题、依次点击 `Lab B`、`P0-S1`、`P1-S3`、`P2-S2` 打开详情抽屉并核对渲染出真实 SHA 与提交列表；
      3. 切换到「連動鎖閉表」、点击包筛选器、拖动回放滑块并验证状态刷新；
      4. 在桌面 `1440×900`（深色/浅色主图、展开详情抽屉、联动锁闭表）与窄屏 `390×844`（深色/浅色）各拍一组截图并逐张亲自查看，确认字号清晰、无错位重叠、窄屏可流畅阅读。
  - 运行全仓 `pnpm check`（确认未破坏任何工程检查）与 `node docs/status/workflow-atlas/build-atlas.mjs --check`，写出交接报告 `docs/dispatch/reports/ops-workflow-atlas.md`（`Status: READY_FOR_MERGE`，附所有运行命令、真实数据统计与截图路径及目视说明）。提交并报 `READY_FOR_MERGE`，不 push。

## 3. 提交署名要求
每次提交末尾必须带：
`Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`
````
