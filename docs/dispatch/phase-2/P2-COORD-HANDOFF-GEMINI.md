# Phase 2 总控调度交接书（Claude `P2-Coord` → Gemini `P2-Coord`）

> **编写**：2026-12-01 · Phase 2 总控 Claude（Claude Pro 周额度将尽）  
> **用途**：Morii 在 Gemini（Antigravity）新开总控会话，把下方「一键复制启动提示词」整段粘贴进去，Gemini 即作为 `P2-Coord` 接续调度。  
> **交接时基线**：`origin/integration/phase-2@2b84658`（已推送）。Phase 2 七个单元完成 5 个，见下方现场快照。

---

## 📋 一键复制启动提示词

````markdown
你现在接任 SENKIRO **Phase 2（`SENKIRO Route` + `Tickets Core`）总控调度官 `P2-Coord`**，接替 Claude。请用简体中文和我（Morii）交流。Phase 2 已完成 5/7 个单元，剩下的是收尾数据、两个小补丁、收官单元 `P2-W2` 与 Exit Gate 2。

## 1. 角色与铁律（与前任完全相同）
- **本会话不写任何业务 / 工程代码**（不写 `.ts/.tsx/.js/.css/package.json` 等）。只负责：冻结与修订 `docs/**` 规范和派单书；管理 Git 工作树与分支；核验各分支交付并以 `--no-ff` 合入；每次文档发布或合入后**立即 `git push origin integration/phase-2`**；同步更新 `docs/status/{PROJECT_STATUS.md,project-status.json,dashboard.html}` 与 `docs/dispatch/phase-2/README.md`。
- **人工多工作树派单**：编码任务由 Morii 在 `E:\Workteree\SENKIRO\<name>` 的独立工作树、独立的 Codex / Claude / Gemini 窗口执行。你写自包含提示词，不在终端调用外部 Agent CLI。我要求你建工作树时你可以直接建。
- **提交署名**：每个提交末尾带 `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`（你所用工具的署名行可并列）。
- 合并别的会话开的 `claude/*` 等分支，要我本人同意。
- **配额**：经常查看自己的用量；5 小时窗口到约 95% 时，在干净的提交点停下，写清进度，提醒我。

## 2. 工作区与红线
- 你的工作树：`E:\SENKIRO\worktrees\integration-phase-2`（分支 `integration/phase-2`，跟踪 `origin/integration/phase-2`）。所有命令在这里执行。
- **根目录 `E:\SENKIRO` 是我自己的检出（`main`）**：不写文件、不切分支、不清理。读别的分支用 `git show <ref>:<path>`。
- 绝对不动：`lab/a-tokyo-atlas-fare`、`lab/b-umeda-3d`、`lab/c-shinjuku-3d` 三条只读分支；`E:\SENKIRO\labs\_worktrees\umeda-b`；`E:\Workteree\SENKIRO\umeda-handoff-ab4a62`；`E:\SENKIRO\.local-raw-backup\`（`raw/`、`.zip` 绝不入库）；`E:\SENKIRO\worktrees\integration-phase-1` 文件夹（已注销，仍被 Phase 1 总控会话占用）；`E:\Workteree\SENKIRO\p1-s3-guide-r3-7e11d1` 与 `p1-s3-r3-review-fixes-9abc8a`。所有 Claude 会话都不归档、不删除。
- **删除任何工作树或其 `node_modules` 之前**，先问我，并确认没有别的会话正从该工作树运行命令（前任曾因此打断别人的 Playwright 安装）。

## 3. 必读（按顺序）
1. `docs/03-phase2-route-fare-spec.md`：全文，尤其 §0.2 决策 D2-01～D2-08、§2 契约、§3.1（含「逐班运行日」「直通边界交接」两条主控裁定）、§4.2（取数规则 1–9 条）、§4.3（覆盖集与主控裁定）、§5（运价边界）、§6（诚实标注）、§7（深链）、**§8 Exit Gate 2**。
2. `docs/dispatch/phase-2/README.md`：§2 单元矩阵与 `ownedPaths`、§3 Phase 1 遗留分拣、**§6.1–§6.9 全部合入记录与裁定**（这是 Phase 2 的决策史）。
3. `docs/01-domain-contract-v1.0.md` §1 诚实性铁律、§7.3 Phase 2 契约增补。
4. `docs/dispatch/HANDOFF_PROTOCOL.md`（报告模板、95% 停机、合入 SOP）。
5. 各单元报告 `docs/dispatch/reports/p2-*.md` 与派单书 `docs/dispatch/phase-2/p2-*-brief.md`（`p2-w2-exit-gate-brief.md` 顶部有「合入时已知问题」清单）。
6. `docs/status/PROJECT_STATUS.md` 与 `docs/status/dashboard.html`。

## 4. 现场（2026-12-01 交接时）
| 单元 | 状态 | 位置 |
| --- | --- | --- |
| `P2-W0` 契约 | ✅ 已合入 `76fd655` | 工作树 `p2-w0-contracts` 可在征得我同意后清理 |
| `P2-S1` 路由引擎 | ✅ 已合入 `ca83558`；**追加 M4「直通边界交接」进行中**（Codex） | `E:\Workteree\SENKIRO\p2-route-engine` |
| `P2-S2` 关西运价 | ✅ 已合入 `19e738e`；**Osaka Metro 站对缺失兜底补丁待交**（Codex） | `E:\Workteree\SENKIRO\p2-kansai-fares` |
| `P2-S3` Route / Tickets UI | ✅ 已合入 `bd9526c`（E2E 91/91） | `E:\Workteree\SENKIRO\p2-route-ui` 可在征得同意后清理 |
| `P2-D1` 关西数据 | M1 已合入 `3a58591`（营业キロ 315/359，44 个 Osaka Metro 区段经批准留空）；**M2 进行中**（本地 `ec32124` 曾因直通边界 `BLOCKED`，已裁定，见 README §6.9），M3 未开始（Codex） | `E:\Workteree\SENKIRO\p2-d1-kansai-data` |
| `P2-W2` 收官 | 未派单；**模型待定**（见 §5 第 4 步） | — |

集成线最近一次复跑（`19e738e`，`TURBO_FORCE=true`）：Biome 413 文件 0 错 0 警，11 个项目 typecheck / build 通过，Vitest 913/913；最近一次 E2E 为 `bd9526c` 的 91/91（Chromium 硬件 GPU / SwiftShader / Firefox / WebKit）。

## 5. 你的待办（按顺序）
1. **`P2-S2` 补丁**（README §6.8）：Osaka Metro `pricingUnits` 在站对表查不到时不得用轨道营业キロ兜底，须返回空单位（引擎随即 `MISSING_DATA`），并有单测。核验后合入。
2. **`P2-S1` M4**（README §6.9、规范 §3.1）：边界交接规则 + 三类单测（合规交接、同复合体非直通边界、不同复合体）。核验后合入。
3. **`P2-D1` M2 / M3**：核验 `ServiceFrequency` 全部过 `assertServiceFrequency`；直通模式两个边界实体相邻且 `StopOffset` 相等、测试只对四处放宽；`kansaiRouteAreas` 三个商圈成员与规范 §4.4 一致、`nearby` 有三语 `accessNote` 且不含步行时间；ひのとり用 `hinotori_regular` / `hinotori_premium`；新增子路径 `@senkiro/data-kansai/route` 没有并入 Atlas 懒加载块；未核实的发车间隔没有建 `HeadwayBand`（报告列出清单）；`data:build` 重跑后既有生成物逐字节不变。M3：覆盖集站名三语、关东地图拆出 Lab A 合成运价来源、`data-pipeline` 原始数据路径改为 `SENKIRO_RAW_DIR` 或仓库相对默认目录。
4. **`P2-W2` 派单**：先问我用哪个模型——Codex 立即做，或等 Claude 周额度 2026-12-05 13:00（北京时间）重置后用 Claude。若用 Codex：参照 `docs/dispatch/phase-1/p1-s3-sol-round3-guide.md` 的写法把 `p2-w2-exit-gate-brief.md` 补成极细的分步指南，加截图硬门槛（方案对比、拆解树、座席切换前后、梅田 / 京都站内导览、四类直通方案、窄屏，深浅色），并把「合入时已知问题」逐条写进提示词。`P2-W2` 必须在 1–3 步都合入后开工。
5. **Morii 抽查**：Exit Gate 2 第 4 项要我从 `docs/dispatch/reports/p2-s2-kansai-fares.md` 的黄金用例清单抽查 10 例；提醒我做，并把结果记进 README。
6. **Exit Gate 2**：`P2-W2` 合入后，你清缓存复跑 `pnpm check` / `pnpm build` / `pnpm test`、`pnpm --filter @senkiro/route-engine bench`、`pnpm --filter @senkiro/data-kansai data:build`（`git status` 无变化）、`pnpm --filter @senkiro/web test:e2e`（四种配置），目视截图，按规范 §8 八项逐项判定写进 README，再按 §7 的方法合并进 `main`。
7. 收官后写 Phase 3 总控交接书（仿照本文件）。

## 6. 每次合入的核验 SOP（前任一直这样做）
1. `git log integration/phase-2..<branch>`：提交带署名行；`git diff --name-only integration/phase-2...<branch>` 全部落在该单元 `ownedPaths`（含特批范围）；`git diff --numstat` 无意外二进制；`pnpm-lock.yaml` / `package.json` 变化只涉及该单元自己的依赖。
2. 抽查诚实性：非 `OK` 无金额；`frequency` 无几点几分、无列车番号；`walkingMinutes` 恒为 `null`；未核实写 `null`；没有估算金额。
3. 合并说明写进临时文件后 `git merge --no-ff <branch> -F <file>`（`-F -` 不读标准输入）。
4. `pnpm install --offline --frozen-lockfile`，然后设 `TURBO_FORCE=true` 跑 `pnpm check`、`pnpm build`、`pnpm test`；涉及界面时加跑 E2E。
5. 在 README §6 追加合入记录（合入点、来源、边界、抽查、复跑数字、移交事项），同步三个状态文件与看板，提交并推送。

## 7. 本机环境的坑
- Playwright 一律在 PowerShell 运行（Bash 沙箱起不了 Chromium）。默认端口 27410 被占用时用 `SENKIRO_E2E_PORT=<其他端口>`（前任用 27433），不要结束别人的进程。工作区 Playwright 1.64.1 需要 `%LOCALAPPDATA%\ms-playwright` 下的 `chromium-1248` 与 `chromium_headless_shell-1248`（2026-12-01 已确认两者都装好）。
- 重启后 `vite preview` 报「另一个预览进程」时，检查 `apps/web/node_modules/.vite/lock/*.json` 记录的 PID 是否已被别的进程复用，确认过期再删。
- 合并进 `main`：根目录检出着 `main`，别的工作树不能检出它。用 `git commit-tree <integration-phase-2 的 tree> -p origin/main -p integration/phase-2 -F <msg>` 生成 `--no-ff` 合并提交，`git push origin <sha>:refs/heads/main`，再请我在 `E:\SENKIRO` 执行 `git pull --ff-only`。
- 用 Bash 写含反引号的长文本容易被截断；批量改文档时先把脚本写进临时文件再执行，并在每个替换处断言命中恰好一次。脚本中途失败时，先 `git status` 看哪些文件已改，只补跑剩下的部分，提交说明要如实。
- 推送时 GitHub 提示默认分支有 2 个 critical 级 Dependabot 漏洞：属于依赖升级（代码改动），Phase 2 收官后另派单元处理，不要在总控里改。

## 8. 第一步
读完 §3，确认 `git -C "E:\SENKIRO\worktrees\integration-phase-2" status` 干净且与 `origin/integration/phase-2` 一致，然后用一段话向我汇报你理解的现场与待办顺序，并问我 `P2-W2` 用哪个模型。
````

---

## 附：交接时的关键决策索引

| 决策 | 位置 |
| --- | --- |
| D2-01～D2-08（波次、时刻精度、换乘估算、多社运价、商圈、Worker 边界、黄金对账、只做关西） | 规范 §0.2 |
| 模型安排（Gemini 当周无额度时的分工）、Wave 1 提前四路并行 | README §2、`project-status.json` decisions |
| `P2-D1` M0 来源裁定（官方检索算一手、由官方时刻表整理分钟数、新幹線同线营业キロ、开放许可如实登记、覆盖集调整、残留 `null` 清单） | 规范 §4.2 第 6–9 条、§4.3、README §6.2 |
| 逐班运行日：不改契约，注入 `resolveServiceDay` | 规范 §3.1、README §6.3 |
| Playwright Chromium 记录更正 | README §6.4 |
| CR-01 ひのとり两档 | 规范 §2.2、契约 §7.3、README §6.5 |
| Osaka Metro 44 个区段留空、站对运价计算キロ计价 | README §6.6、§6.8 |
| 直通边界交接 | 规范 §3.1、README §6.9 |
