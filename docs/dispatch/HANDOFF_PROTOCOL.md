# SENKIRO 多工作树人工分发与交接总规程（Handoff Protocol v1.0）

> **适用模式**：Chief Coordinator（主控）输出自包含派单书与提示词 → Morii 手动在 GUI 新建 Git Worktree 并粘贴提示词分发任务 → 子工作树完成并生成交接报告 → 回主控验收、增量 `--no-ff` 合并与下游推进。

---

## 1. 新建工作树四要素规范

每次分发新任务前，派单书必明确定义以下四要素：

| 要素 | 规范说明 | 示例 |
| --- | --- | --- |
| **Base Branch（基准分支）** | 必须从当前阶段最新的集成线分支切出 | `integration/phase-0` |
| **Target Branch（新建分支）** | `feat/<session-slug>` | `feat/p0-w0-contracts` |
| **Worktree 路径建议** | 推荐仓库外 `E:\Workteree\SENKIRO\<slug>`，或仓库内已 `.gitignore` 忽略的 `E:\SENKIRO\worktrees\<slug>` | `E:\Workteree\SENKIRO\p0-w0-contracts` |
| **`ownedPaths`（独占路径白名单）** | 该工作树唯一允许创建/修改/删除的路径 glob 列表 | `packages/contracts/**` |

> **创建工作树示例命令（可在 Git GUI 或终端执行）**：
> ```powershell
> git -C "E:\SENKIRO" worktree add -b feat/p0-w0-contracts "E:\Workteree\SENKIRO\p0-w0-contracts" integration/phase-0
> ```

---

## 2. 并行隔离五大铁律（Zero Cross-Zone Edits）

1. **严禁越界改文件**：子工作树只能修改派单书 `ownedPaths` 范围内的文件。严禁顺手修改 `docs/01-domain-contract-v1.0.md`、他人负责的 `packages/*` 或根 `package.json`、`tsconfig.base.json`、`biome.json`、`turbo.json`、`vitest.config.ts`。
   - **`pnpm-lock.yaml` 并行更新规则**：当子工作树在**自己独占的包/应用**的 `package.json` 中增删依赖并执行 `pnpm install` 时，允许连带更新根 `pnpm-lock.yaml`（但**严禁**手动改动根 `package.json`）；多路并行汇合阶段若出现 `pnpm-lock.yaml` 文本冲突，由主控在集成分支执行 `pnpm install --lockfile-only` 统一重新锁定消解。
2. **契约变更申请走报告通道**：若实现中发现 `packages/contracts` 缺少字段或根 `package.json` 需要增补共享依赖，**不得擅自修改**，必须写入交接报告 `docs/dispatch/reports/<session-id>.md` 的 `## Contract Requests` 小节并停下，交由主控统一升级契约并合入 `integration/phase-X` 后再 `git merge integration/phase-X`。
3. **只读读取历史 Lab 基准**：迁入 Lab A/B/C 资产时，仅使用 `git show <lab-branch>:<path>` 只读查看或复制提取至正式 `packages/*`；**严禁切分支、严禁修改 `labs/` 或 `labs/_worktrees/*` 内任何文件**。
4. **Zero-Codegen（零代码生成）红线**：禁止引入需要生成临时源码文件才能通过 `typecheck` 的工具链（如 GraphQL/Prisma/路由文件生成器）；所有依赖安装后必须直接通过 `pnpm check && pnpm build && pnpm test`。
5. **按实际执行者署名（全局规则）**。谁实质做了这笔提交就署谁：Codex 做的写 Codex，Gemini 做的写 Gemini，Claude 做的写 Claude。Morii 于 2026-12-05 撤销统一加署 Gemini，2026-12-06 重申本条为项目全局规则。本条覆盖旧派单、旧工作树、历史指南、交接报告和已复制启动词中的一切署名写法。保留 Git 的作者和提交者身份。共同作者行放在正文后空一行，每位实际参与者一行。只做派单、复核或原样合并他人提交（纯 `--no-ff` 合并）时不加共同作者。素材许可和来源署名另按原要求执行。

   | 实际执行者 | 共同作者行（原样复制） |
   | --- | --- |
   | Codex：Sol 工程窗口、Terra/Luna 资料窗口、Codex 总控 | `Co-authored-by: Codex <267193182+codex@users.noreply.github.com>` |
   | Gemini：Gemini 4 Neon 等 Gemini 窗口 | `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>` |
   | Claude：按窗口实际模型填写型号 | `Co-authored-by: Claude Opus 5.5 <noreply@anthropic.com>`（Sonnet 等其他型号改型号名） |

   **写启动词、返修词、接手词和交接书时必须做到：**
   - 写明接手窗口的执行者，并原样给出上表中对应的那一行。不得写「用你自己经核实的身份」之类要接手方自行判断的表述，不得残留其他执行者的署名行。
   - 换手时（例如 Claude 窗口交给 Gemini 窗口）写明：交出方已有提交保留原署名；接手后的新提交只署接手者，不复制交出方的行，也不改写交出方的提交。
   - 一笔提交确有多方实质参与时，每方一行；不能确认某方参与就不写，并在报告中说明。
   - 工具可能自动附加自身署名（例如 Claude Code 默认加 Claude 行）。纯合并或替他人提交时，删掉不属于实际执行者的行。每次提交后用 `git log -1 --format=%(trailers)` 检查。
   - 总控验收时逐笔核对共同作者行与报告的 Model Used、实际贡献及窗口记录。不一致时退回原窗口，在推送前改正提交信息，不合入署名错误的候选。

---

## 3. 5 小时窗口「95% 配额安全停机接力」规程

为避免订阅额度耗尽导致长上下文丢失，每份派单书均切分为 `M1 / M2 / M3` 原子里程碑（约 30～45 分钟/档）：

1. 每完成一个里程碑，立即运行本包级检查（如 `pnpm --filter <pkg> test`）并在绿灯状态下执行 `git commit`。
2. 当检测到当前账号 5 小时滚动窗口用量接近 **95%**（或需要换人接手）时，**必须立即停止新开代码改动**：
   - 确保当前工作区没有半截报错（必要时将未收尾试写回滚到上一个绿灯 Commit，或完成当前小步单测再提交）；
   - 将 `docs/dispatch/reports/<session-id>.md` 状态标记为 `Status: PAUSED_QUOTA`；
   - 在报告中写明：当前分支名、最新绿灯 Commit SHA、已完成里程碑、已通过检查命令、未完成步骤以及「给下一任接手模型的恢复指令」；
   - 提交该交接报告。另一空闲模型只需基于同一工作树目录和交接报告即可秒级接续。

---

## 4. 标准交接报告格式（`docs/dispatch/reports/<session-id>.md`）

每个子工作树结束（无论是 `READY_FOR_MERGE` 还是 `PAUSED_QUOTA`）必须在 `ownedPaths` 内写出对应的交接报告：

```markdown
# Dispatch Report — <Session ID>

- **Status**: `READY_FOR_MERGE` | `PAUSED_QUOTA` | `BLOCKED`
- **Branch**: `feat/...`
- **Base Commit**: `<sha>`
- **Head Commit**: `<sha>`
- **Model Used**: `<model name>`

## 1. Owned Paths Check
- Modified/created files stay strictly inside `ownedPaths`: `YES` / `NO`
- Output of `git diff --name-only <base>...HEAD`:
  - ...

## 2. Milestones Completed
- [x] M1: ...
- [x] M2: ...
- [ ] M3: ...

## 3. Verification Results (Real Runs Only)
- Command: `pnpm ...` → Exit `0`, summary: `...`
- Unrun checks (if any): `...`

## 4. Contract Requests (if any)
- None / List requested interface or root dependency changes with rationale.

## 5. Open-Source & Honesty Self-Check
- [ ] No API keys, tokens, `.env` or `data/raw/` committed
- [ ] No fabricated station/fare/schedule facts; unknowns use `null`
- [ ] Synthetic data / non-valid tickets explicitly guarded

## 6. Resume Instructions (Required if PAUSED_QUOTA or BLOCKED)
- Exact next step to execute upon resume.
```

---

## 5. 回主控汇合操作 SOP

当某工作树完成并报告 `READY_FOR_MERGE` 时，Morii 只需在主控会话输入一句指令，例如：

> 「`feat/p0-w0-contracts` 已完成，报告在 `docs/dispatch/reports/p0-w0-contracts.md`，请主控核验并合入 `integration/phase-0`。」

主控随后依次执行：
1. 核验 `git diff --name-only integration/phase-0...feat/<slug>` 是否 100% 落于 `ownedPaths`；
2. 检查 `git ls-tree` 开源合规性（无密钥/无受限 raw 数据）；
3. 在 `integration/phase-0` 执行 `git merge --no-ff feat/<slug>` 并运行全量验证命令；
4. 每次合入波次并更新 `docs/status/PROJECT_STATUS.md` 与 `project-status.json` 时，**同步刷新 [docs/status/dashboard.html](../status/dashboard.html) 中的客观计数进度与最新基线 SHA**；
5. 若为 `P0-W0` 完成，正式放行 Wave 1 三路工作树从更新后的 `integration/phase-0` 切出并同步启动！
