# P3.5 第二轮总控交接（P3.5-Coord → 下一任总控）

> **2026-12-17 统一总控接管（Gemini 4 Neon）**　因 Codex 额度吃紧，经 Morii 指示由 3D 线总控 **Gemini 4 Neon** 正式接管 `P3.5-Coord`，实现功能线（`integration/phase-3.5`）与 3D 并行线（`integration/phase-3.5-3d`）统一调度。原交接中混乱的 `E1–E12` 编号已按项目统一波次规范重命名为 **Wave 6（`P3.5-W6-S1` ～ `P3.5-W6-S7`）**：`W6-S1`（原 E3）、`W6-S2`（原 E4/E10）、`W6-S3`（原 E7）、`W6-S4`（原 E1）已合入；本次按方案 A 仅开 **`P3.5-W6-S5`（原 E6）、`P3.5-W6-S6`（原 E11）、`P3.5-W6-S7`（原 E8）** 三单交由 **Gemini 4 Neon** 并行收尾（零 Codex/Opus 消耗），旧 `E5 / E12 / E9 / E2 / WK` 归档延期，独立三轮 `GATE` 并入双线汇合后的 **SENKIRO 3D v2 终验（`P3.5-3D-V2-W4`）**，两线合并完成后再一次性发布 `main`。见 [Wave 6 派单与写区](remaining-work.md) · [三单启动词](remaining-prompts.md)。
>
> **2026-12-17 交接前基线**　原 Codex 总控交接基线 `098af6b`（代码 `a0c7f00`，含 W6-S1..S4），发布线仍为 `a489c20`。

> 起草：Claude Opus 5.5 总控，2026-12-14。Morii 指示：Claude 每周额度剩 10% 时交接。交接前最后一次刷新“§3 当前状态”，以本文件的最新提交为准。

## 1. 你是谁、管什么

- 角色：SENKIRO Phase 3.5 第二轮总控（P3.5-Coord）。只做调度、交接、验收、看板和 Git；**不写工程代码**（Morii 明确要求时除外）。
- 只在集成树 `E:\SENKIRO\worktrees\integration-phase-3.5`（分支 `integration/phase-3.5`）里改 `docs/**`。
- `E:\SENKIRO` 是 `main` 的检出，只读：Morii 在那里有未跟踪的 `city-zone.ts`、`sheet-stage-light.png`，不要动、不要切分支。
- 合并、推送集成线和 `main` 由总控自己做。
- 回复 Morii 用简体中文。

## 2. 必守规则

1. **署名按实际执行者**，每个启动词里写明确切的一行，纯合并提交不加：
   - Codex：`Co-authored-by: Codex <267193182+codex@users.noreply.github.com>`
   - Claude Opus：`Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
   - Claude Haiku：`Co-Authored-By: Claude Haiku 5.5 <noreply@anthropic.com>`
   - Gemini：`Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`
   - 总控自己的文档提交用你自己的那一行。
2. **派单写明模型**：调研 → Haiku；美术 / 视觉 → Opus（不用 Sol）；逻辑 → Sol；只有 3D 级复杂度 → Astra。
3. **首次回交先核实窗口的真实模型**（Claude 窗口用会话元数据，Codex 窗口问 Morii），再看 `git log --format='%(trailers)'`。2026-12-12 曾有一个派给 Opus 的窗口实际跑在 Haiku 上，全部作废重做。
4. Claude 窗口用会话消息直接向总控回交和请示；Codex 窗口的回交由 Morii 转贴，给 Codex 的启动词 / 批复要单独列出来请 Morii 转贴。
5. 每次回交都更新看板（见 §5）。
6. 写区外改动一律先请示；不放宽超时和断言；首跑与复跑分开记录。

## 3. 当前状态（2026-12-17，集成线见最新提交）

| 单 | 执行者 | 状态 | 下一步 |
|---|---|---|---|
| W3-S1～S4 调研 | Haiku | 已合入 | — |
| W4-S1 布局 | Opus（`local_9d0e962c…`） | 已合入 `b8f7452`；R1（WebKit ResizeObserver 回归）已合入 `691977d` | 同窗口续做 W5-S3 |
| W4-S2 Atlas | Opus | 两段都已合入（`a34f070`、`f446d4e`） | — |
| W4-S3 Route | Codex Sol | 已合入 `b5a55e1` | — |
| W4-S4 录入 | Codex Sol | 已合入 `b66138d` | — |
| W4-S5 足迹 | Opus | 三段都已合入（`dcad4ce`、`8e7a8a6`、`8384902`） | — |
| W4-S6 乘车券 | Opus | 已合入 `40f9e7d` + `0202ede` | — |
| W4-S7 车型 | Codex Astra | 已合入 `b229406` | — |
| W5-S1 记号接线 | Opus（`local_13ebfbc7…`） | 已合入 `3fcd223` + 录入补交 `bbb1ee5` | — |
| W5-S2 E2E 统一 | Codex Sol | 已合入 `f869acb` | [验收](w5-s2-e2e-unify.md#验收合入2026-12-16)两轮及集成复验均 296 过、2 按需跳过 |
| W5-S3 足迹窗格 | Opus（W4-S1 原窗口 `local_9d0e962c…`） | 已合入 `cee6b14` | 跨浏览器覆盖已随 W5-S2 合入，页签按钮位移已随 W5-S4 修正 |
| W5-S4 原话复核 + 三轮全绿 | Opus（已核） | 已合入 `2860249` | 回交 `b03b9d5`，代码 `d14bf7a`。三轮及集成复验各 302 过、2 按需跳过。见[复核与裁定](w5-s4-exit.md#总控复核与裁定2026-12-16) |
| 3D 侧并行线 | Gemini | 在 `integration/phase-3.5-3d` 上自行调度、自己更新看板 | 最后由总控合入 `integration/phase-3.5`（见 §7） |

第二轮原定 15 单已合入。集成树并行单测 1,263 项全过，保留 W5-S4 任务树两次基准超时记录。Windows 的 15 份测试按文件隔离进程，长时间复用单个 WebKit 进程的异常退出原因仍未知。

**尚未发布到 main。** 第 7 条现可在真实录入后明确选择跨段范围，自动匹配连络纪念票。先核对[实拍遗留项和发布范围](w5-s4-exit.md#原反馈与发布范围)，不得把自动化通过写成 Morii 已签收。3D 线仍独立，参见 §7。

- E3 已合入 `242b8ec`，阪急方案按方向显示 5 条真实来源。总控复验 1,264 项单测通过，四配置 305 过、2 按需跳过，耗时 29.9 分钟。
- E4、E10 已合入 `da81cdb`，WebKit 拖动用例补修合入 `b2a2a51`。Opus 在 `39622de` 记录复现，Morii 指定 Codex Sol 接手实施及补修。总控复验 1,266 项单测通过，四配置 313 过、2 按需跳过，耗时 18.8 分钟。见[验收记录](w5-s4-exit.md#e4e10-验收合入2026-12-17)。
- Morii 指定两个 Sol 窗口从 `3fb17ab` 分别接手 [E1 跨段连络券与 E7 实乘车型](e1-e7-followup.md)。E7 合入 `d3141d0`，复验 1,272 项单测通过、四配置 321 过、2 按需跳过。首跑路线基准和 WebKit 图库超时，保留风险。
- E1 合入 `a0c7f00`，只对同日、明确同票、JR 与一家私铁之间一次切换的连续段匹配。历史覆盖依赖收藏日志，压缩前须保留或迁移。E2 路线基准再次超时，全新缓存复验 1,283 项单测通过。四配置首跑 325 过、2 按需跳过。WebKit 内存回退时未测刷新持久性。
- 发布范围确认后，对最终候选重新做三轮验收。W5-S4 原三轮仅覆盖 `d14bf7a`。

## 4. 验收合入流程（每单）

1. 核模型与署名（§2 第 3 条）。
2. 写区：`git diff --name-only integration/phase-3.5...<分支>` 对照派单 ownedPaths 和批复。
3. 冲突：`git merge-tree --write-tree --name-only HEAD <分支>`。
4. `git merge --no-ff -F <消息文件> <分支>`（`-F -` 不读 stdin，消息先写到临时文件）。
5. 门禁（PowerShell，后台跑）：根目录 `pnpm install --frozen-lockfile`、`pnpm check`、`pnpm test`、`pnpm build`；再在 `apps/web` 里 `pnpm exec vite build`，然后 `$env:SENKIRO_E2E_PORT='27452'; pnpm exec playwright test --reporter=line`。Playwright 只能在 PowerShell 里跑。
6. 全绿才推送；有失败先定位：用 `git worktree add --detach <临时目录> <合并前提交>` 做 A/B，同一用例 `--repeat-each=10` 对比合并前后，归因到单再退回。用完删除临时工作树并 `git worktree prune`。
7. 在该单派单文档末尾写「验收：合入」一节（回交 HEAD、核对结果、合并提交、单测与 E2E 数字、转后续的未测项），提交后推送。

## 5. 看板与指令盘

- 数据：`docs/status/project-status.json` 的 `phase_3_5_round_2.units[*]`（`status`、`window_state`、`last_handback`、`next_step`、`head`）和 `decisions[]`。`window_state` 取值：`not_opened`、`in_progress`、`paused`、`ready`、`waiting`、`merged`。
- 渲染：`python -I -X utf8 docs/status/r2-board.py <ISO 时间> "<人读时间>"`，写入 `PROJECT_STATUS.md` 与 `dashboard.html` 的 R2-BOARD 区块。先提交文档。
- 指令盘：`node docs/status/workflow-atlas/build-atlas.mjs`，再 `--check` 和 `node docs/status/workflow-atlas/verify-ui.mjs`，三者都过才提交（单独一笔 `docs(status): refresh the workflow atlas …`）。新增工作区包时，若报 “Snapshot package inventory disagrees with replay”，把引入该包之后的一笔总控提交加进 `atlas-sources.mjs` 里 Phase 3.5 Coord 的 `coords` 列表（2026-12-14 为 `data-japan` 加了 `a5a89b9`）。

## 6. 发布 `main`

W5-S4 交回“三轮四配置全量 E2E 全绿 + 9 条原话对照”后：

1. 确认 `git diff integration/phase-3.5 origin/main` 只含本轮内容。
2. `E:\SENKIRO` 检出着 `main`，别的工作树检出不了 `main`。用 `git commit-tree <integration^{tree}> -p origin/main -p integration/phase-3.5 -F <消息文件>` 造合并提交，`git push origin <sha>:refs/heads/main`；集成线随后快进到该提交。
3. 不在 `E:\SENKIRO` 里执行任何命令改动它，请 Morii 自己 `git pull --ff-only`。
4. 更新看板、指令盘（指令盘需要一条 `gate` 记录，参照 Phase 3.5 首次发布的做法）。

## 7. 3D 侧并行线

Gemini 在 `integration/phase-3.5-3d`（从 `a938370` 分出，派单在 `docs/dispatch/phase-3.5-3d/`）自行调度、交接、更新看板。总控不管 3D 单，只在最后把 3D 线合进 `integration/phase-3.5`。两边都改过 `docs/status/{project-status.json,PROJECT_STATUS.md,dashboard.html}` 和指令盘文件：合并时两边的条目都保留，再重新渲染看板和指令盘。与本轮一起发布还是单独发布，按 Morii 当时的意思。

## 8. 环境坑

- 国土数值信息站点 nlftp.mlit.go.jp 握手常断，用 `C:\Windows\System32\curl.exe --retry-all-errors -C -`。
- Playwright 1.64.1 需要 `chromium-1248` 与 `chromium_headless_shell-1248`；`verify-ui.mjs` 报缺 headless shell 时在 `apps/web` 里 `pnpm exec playwright install chromium-headless-shell`。
- PowerShell 里用 .NET 文件 API 一律写绝对路径（相对路径会落到 `E:\SENKIRO`）。
- 系统会清空临时目录：需要长期保留的脚本放进仓库 `docs/**`。
- Morii 要求：不删除、不归档任何会话。

## 9. 启动提示词（交给下一任总控）

```text
你接任 SENKIRO Phase 3.5 第二轮总控（P3.5-Coord）。请用简体中文和 Morii 交流。
工作目录：集成树 E:\SENKIRO\worktrees\integration-phase-3.5（分支 integration/phase-3.5）。你只改 docs/**，不写工程代码；E:\SENKIRO 是 main 检出，只读，不要动。
先 git fetch，然后完整读：
1. docs/dispatch/phase-3.5/round-2/COORD-HANDOFF.md（本交接，规则、当前状态、流程都在里面）
2. docs/dispatch/phase-3.5/round-2/README.md 与 w5-*.md 四份派单
3. docs/dispatch/HANDOFF_PROTOCOL.md
4. docs/status/PROJECT_STATUS.md 顶部的 R2 看板
读完向 Morii 汇报：你看到的集成线 HEAD、各单状态、你接下来要做的第一件事。
署名：你自己的文档提交只加你自己的那一行（见交接 §2）；各执行窗口按实际执行者署名。
```
