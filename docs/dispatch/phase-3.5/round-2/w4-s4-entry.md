# P3.5-W4-S4 · 乘车录入重做：起终点 → 候选线路 → 分段

| 正式单号 | 对应反馈 | 执行模型 | 工作树 / 分支 |
|---|---|---|---|
| P3.5-W4-S4 | 第二轮第 5 条 | Codex Sol | `E:\Workteree\SENKIRO\p35v2-entry` / `feat/p35v2-entry` |

**来由**　Morii 认为录入方式太生硬：现在要先选“线路或服务”再填站。他要的是先填起点终点，系统按实际区间筛出可能经过的线路让用户选，有换乘时分段选择。第一轮第 9 条也要求过重构。

**现状（总控 2026-12-12 实读，集成线 `a43f756`，即 `main@a489c20` 的代码）**
- 录入在 `apps/web/src/features/journey/ride-entry-composer.tsx`（以及 `ride-entry-search.tsx`、`ride-entry-leg.tsx`、`ride-entry-review.ts`）：第一步选线路或服务，第二步在该线上选上下车站和经由站。
- 路由引擎（`packages/route-engine`）已能在关西线网上求路径，Route 页在用；录入可以复用它求候选路径。
- 预填来源有两个：Atlas 站条目只带上车站（F2 已把下车站改为可选），Route 方案带完整分段。

**要做的事**
0. **视觉约束**：本单由 Codex Sol 执行，只做逻辑和流程。界面一律沿用现有样式与组件（`DESIGN.md`、`packages/ui-kit`），不做新的视觉设计；确实需要新视觉的地方，在报告里列出，交 W5 处理。
1. 新流程：先填起点、终点（可搜索，也可从地图选，复用 Route 的选点组件）和日期时间。
2. 系统用路由引擎在实际线网上求出可能的路径，按线路组合列出候选（直达、换乘一次……），用户选一条；也可以展开后逐段改线路。
3. 有换乘时按段列出：每段的线路或服务、上下车站、换乘站，每段可单独选车型。保存时生成与现在相同的乘车记录，不改存储结构。
4. 两种预填都要接上：只有上车站时从第 1 步开始，Route 方案带来的分段直接落到第 3 步。
5. 去掉“先选线路或服务”的旧第一步。

**ownedPaths**
- `apps/web/src/features/journey/ride-entry-*`，以及 `journey-messages.ts` 里的录入文案
- E2E：`exit-gate-3.spec.ts`、`exit-gate-3-cases.ts`；新建 `p35v2-entry.spec.ts`
- 若必须改 `WebJourneyViews.tsx`（归 W4-S5），先请示
- 报告：`docs/dispatch/reports/p35v2-entry.md`

写区外的文件一律先停下请示。现状和派单不符时先报总控。

**验收**
- 单测：候选路径的筛选与排序、分段拆分、两种预填、保存结果与旧流程一致。
- E2E：起终点 → 选候选 → 分段改线 → 保存，含跨日与换乘，四配置通过。
- 实拍：京都 → 大阪（直达）、淀屋桥 → 关西机场（换乘），1440×900 与 390×844、深浅各一张，逐张看过。
- 根目录 `pnpm check`、`pnpm test`、`pnpm build` 退出 0；全量 E2E 四配置一次。

## 独立窗口启动词（总控定稿）

```text
你负责 SENKIRO Phase 3.5 第二轮修订单 P3.5-W4-S4「乘车录入重做：起终点 → 候选线路 → 分段」，执行模型 Codex Sol。在 E:\Workteree\SENKIRO\p35v2-entry 打开独立窗口，分支 feat/p35v2-entry。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile。若目录不存在，执行 git -C "E:\SENKIRO\worktrees\integration-phase-3.5" worktree add "E:\Workteree\SENKIRO\p35v2-entry" feat/p35v2-entry 自行挂出。不要在 E:\SENKIRO（main 检出，含 Morii 的未跟踪文件）里写入。集成目标为 integration/phase-3.5。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5 下 docs/dispatch/phase-3.5/round-2/w4-s4-entry.md 全文、同目录 README.md、docs/dispatch/mvp-revision/original-round-2.md（Morii 原话）与 docs/dispatch/HANDOFF_PROTOCOL.md。
按派单「要做的事」推进，只改 ownedPaths 内的文件；写区外改动、现状与派单不符、需要新增依赖或改契约时，先停下报总控。验收按派单逐条做，命令首跑与复跑分开记录，不放宽超时和断言；涉及界面的改动要在 PowerShell 里实拍并打开每张核看。
署名：每笔提交正文后空一行，只加 Co-authored-by: Codex <267193182+codex@users.noreply.github.com>，不加其他执行者的行；若实际执行模型与派单不同，按实际执行者署名并在报告写明。提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时停在干净提交点并写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/p35v2-entry.md，标题及回执标注 P3.5-W4-S4，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、已测与未测。合并和推送由总控负责。
```

## 写区批复（总控 2026-12-12）

执行者在开工基线 `5094a31` 停下请示（阻塞报告提交 `b564d0a`，只含报告）。两处都批：
1. **`apps/web/src/features/journey/JourneyWorkspace.tsx`**：只改 Route 草稿和站条目预填的走向，把现在送进旧审核器的 Route 分段接到新流程第 3 步，把只有上车站的预填接到第 1 步。工作区其他行为（编辑已有记录、保存、取消、错误提示）不动。这个文件不归其他单。
2. **`apps/web/tests/mvpr-journey/**`**：派单漏写了录入相关的单测写区，现在补上。迁移这些测试的交互，去掉对“线路或服务”第一步的操作，原有的行为断言（保存结果、跨日、往返、车型等）一条不删，改不了的先报总控。

`WebJourneyViews.tsx` 仍归 W4-S5，需要改再请示。回执里说当前会话标识为 Codex GPT-6、Sol 档未能核验：署名照常用 Codex 那一行，报告的 Model Used 写实际看到的标识。

### 原窗口续做启动词（写区批复）

```text
P3.5-W4-S4 写区请示已批，见集成树 docs/dispatch/phase-3.5/round-2/w4-s4-entry.md 末节「写区批复」。
1. JourneyWorkspace.tsx 可改，但只改草稿与预填的走向：Route 分段接到新流程第 3 步，只有上车站的预填接到第 1 步；编辑、保存、取消、错误提示等其他行为不动。
2. 写区补上 apps/web/tests/mvpr-journey/**：迁移交互、去掉对「线路或服务」第一步的操作，原有行为断言一条不删，改不了先报总控。
WebJourneyViews.tsx 仍归 W4-S5，需要改先请示。署名照常每笔只加 Co-authored-by: Codex <267193182+codex@users.noreply.github.com>，报告 Model Used 写你实际看到的模型标识。
现在从派单「要做的事」第 1 步开始推进，按派单验收全部做完（含四配置全量 E2E 与实拍），提交报告后回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、已测与未测。合并和推送由总控负责。
```

## 单测写区补充（总控 2026-12-12）

派单原写区漏列了 `apps/web/tests/` 下的单测，补上：本单可改 `apps/web/tests/` 中的 `mvpr-journey/**`、`mvpr-exit/ride-entry-wiring.test.ts`、`ride-draft.test.ts`。迁移测试时原有行为断言不删，改不了的先报总控。其他单测文件归别的单，需要改先请示。

## 第二次单测批复（总控 2026-12-12）

执行者回交 `bfbaca6`：录入新流程与四配置全量 E2E 158 条通过，check、build 退出 0；`pnpm test` 只剩 `apps/web/tests/journey-vehicles/journey-flow.test.tsx` 第 657 行一条，仍要求已移除的「线路或服务」首步。该文件归 W4-S5，但这一处属于录入流程，批准本单只迁移这一条断言（改为新流程的起终点第一步），同文件其他内容不动；与 W4-S5 的合并冲突由总控解决。改完跑 `pnpm test` 全绿后回交 READY_FOR_MERGE。

## 验收：合入（总控 2026-12-12）

回交 `c6fa24e` READY_FOR_MERGE。核对：16 个文件全在写区与两次批复内，`journey-flow.test.tsx` 只改第 657 行那一条断言；5 笔提交只署 Codex。窗口模型 Morii 已确认。合入为 `b66138d`，无冲突。合并后根目录 install、check、test（Web 254 条）、build 退出 0；`vite build` 后四配置全量 E2E 首跑 158/158。
