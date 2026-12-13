# P3.5-W4-S3 · 路线规划与票价一体化

| 正式单号 | 对应反馈 | 执行模型 | 工作树 / 分支 |
|---|---|---|---|
| P3.5-W4-S3 | 第二轮第 4 条 | Codex Sol | `E:\Workteree\SENKIRO\p35v2-route` / `feat/p35v2-route` |

**来由**　Morii 第一轮就要求票价和路线合并，上一轮只是把“票价计算器”挂到了 Route 页下面，起终点要再填一遍，和 Phase 3 MVP 时方案卡直接带票价的体验不一样。

**现状（总控 2026-12-12 实读，集成线 `a43f756`，即 `main@a489c20` 的代码）**
- `apps/web/src/features/route/RoutePlanner.tsx` 下方有可展开的 `TicketsCalculator`（`apps/web/src/features/tickets-calc/TicketsCalculator.tsx`），自带一套起终点和日期输入。
- 方案卡 `ItineraryCard.tsx` 已显示总价，详情里有费用拆解。
- 票价无法确定时直接显示 fare-engine 的英文原因，如“No fare rule pack covers both endpoint operators.”（`packages/fare-engine/src/engine.ts:160`）。
- 切到关东预览区后，关西的起点会显示成“未知地点（sk:station:kansai:…）”，把内部 ID 露给用户（`route-messages.ts` 的 `unresolved`）。

**要做的事**
0. **视觉约束**：本单由 Codex Sol 执行，只做逻辑和流程。界面一律沿用现有样式与组件（`DESIGN.md`、`packages/ui-kit`），不做新的视觉设计；确实需要新视觉的地方，在报告里列出，交 W5 处理。
1. 一次输入同时得到方案和票价：去掉独立的票价计算器和第二套起终点输入。每个方案卡显示总价和票种（IC / 纸质），详情里展开完整的费用拆解（`FareTree`）。
2. 只想看普通运价的情况，用同一套输入里的选项解决，不另起板块。
3. 票价无法确定时，用三语文案说明原因，不显示英文原句；为 fare-engine 的每种原因码配文案。
4. 切换地区时，与当前地区不符的起终点要么清空并提示，要么显示原站名和所属地区，不显示内部 ID。
5. 旧的 `module=tickets` 链接和旧计算器的地址仍跳到统一后的 Route，带上原来的起终点。

**ownedPaths**
- `apps/web/src/features/route/**`、`apps/web/src/features/tickets-calc/**`、`apps/web/src/modules/RoutePage.tsx`
- E2E：`route.spec.ts`、`exit-gate-2.spec.ts`、`exit-gate-2-cases.ts`；新建 `p35v2-route.spec.ts`
- 报告：`docs/dispatch/reports/p35v2-route.md`

写区外的文件一律先停下请示。现状和派单不符时先报总控。

**验收**
- 单测：方案卡带票价与拆解；原因码都有三语文案；地区不符时不出现 `sk:` 内部 ID。
- E2E：从输入到方案、展开费用拆解、旧 Tickets 链接跳转，四配置通过。
- 实拍：琵琶湖滨大津 → 関西空港、淀屋桥 → 祇园四条等，1440×900 与 390×844、深浅各一张，逐张看过。
- 根目录 `pnpm check`、`pnpm test`、`pnpm build` 退出 0；全量 E2E 四配置一次。

## 独立窗口启动词（总控定稿）

```text
你负责 SENKIRO Phase 3.5 第二轮修订单 P3.5-W4-S3「路线规划与票价一体化」，执行模型 Codex Sol。在 E:\Workteree\SENKIRO\p35v2-route 打开独立窗口，分支 feat/p35v2-route。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile。若目录不存在，执行 git -C "E:\SENKIRO\worktrees\integration-phase-3.5" worktree add "E:\Workteree\SENKIRO\p35v2-route" feat/p35v2-route 自行挂出。不要在 E:\SENKIRO（main 检出，含 Morii 的未跟踪文件）里写入。集成目标为 integration/phase-3.5。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5 下 docs/dispatch/phase-3.5/round-2/w4-s3-route.md 全文、同目录 README.md、docs/dispatch/mvp-revision/original-round-2.md（Morii 原话）与 docs/dispatch/HANDOFF_PROTOCOL.md。
按派单「要做的事」推进，只改 ownedPaths 内的文件；写区外改动、现状与派单不符、需要新增依赖或改契约时，先停下报总控。验收按派单逐条做，命令首跑与复跑分开记录，不放宽超时和断言；涉及界面的改动要在 PowerShell 里实拍并打开每张核看。
署名：每笔提交正文后空一行，只加 Co-authored-by: Codex <267193182+codex@users.noreply.github.com>，不加其他执行者的行；若实际执行模型与派单不同，按实际执行者署名并在报告写明。提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时停在干净提交点并写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/p35v2-route.md，标题及回执标注 P3.5-W4-S3，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、已测与未测。合并和推送由总控负责。
```

## 单测写区补充（总控 2026-12-12）

派单原写区漏列了 `apps/web/tests/` 下的单测，补上：本单可改 `apps/web/tests/` 中的 `route-planner.test.tsx`、`route-results.test.tsx`、`route-client.test.ts`。迁移测试时原有行为断言不删，改不了的先报总控。其他单测文件归别的单，需要改先请示。

## 两问批复（总控 2026-12-12）

执行者在开工基线 `5094a31` 停下请示（报告未提交）。裁定：
1. **未计价原因的粒度**：按契约现有的五个状态码（`NOT_APPLICABLE`、`MISSING_DATA`、`UNSUPPORTED`、`STALE_RULE`、`ERROR`）各写一段完整的三语说明，讲清原因和用户能做什么。`statusReason` 的自由文本作为次要细节原样附在说明下面，不翻译、不解析。本单不改契约；细分原因码记入后续待办，不在第二轮做。
2. **旧链接单测**：`apps/web/tests/mvpr-exit/navigation.test.tsx` 归 S1，本单不改。把 `data-legacy-fares` 标记移到统一后承接旧链接的普通运价视图上，让这条单测继续验证旧链接跳转和参数保留、不改一字。若做不到，先停下报总控。
署名照常只用 Codex 一行。报告的 Model Used 写窗口里实际看到的模型标识，同时请 Morii 在窗口的模型选择处确认是否为 Sol。

### 原窗口续做启动词（两问批复）
```text
P3.5-W4-S3 两问已批，见集成树 docs/dispatch/phase-3.5/round-2/w4-s3-route.md 末节「两问批复」。
1. 未计价原因按契约现有五个状态码各写完整三语说明（原因加用户可做什么），statusReason 自由文本作为次要细节原样附后，不翻译不解析；不改契约。
2. navigation.test.tsx 归 S1，本单不改；把 data-legacy-fares 标记移到统一后承接旧链接的普通运价视图上，让该单测原样继续验证旧链接跳转和参数保留，做不到先停下报总控。
署名照常每笔只加 Co-authored-by: Codex <267193182+codex@users.noreply.github.com>。现在从派单「要做的事」第 1 步开始推进，按派单验收全部做完（含四配置全量 E2E 与实拍），提交报告后回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、已测与未测。合并和推送由总控负责。
```

## 验收：合入（总控 2026-12-13）

回交 `d7aa3ee` READY_FOR_MERGE。核对：16 个文件全在写区和单测补充内，`navigation.test.tsx` 未动；2 笔提交只署 Codex；窗口模型 Morii 已确认为 Sol。合入为 `b5a55e1`，无冲突。合并后根目录 install、check、test（Web 287 条）、build 退出 0；`vite build` 后四配置全量 E2E 首跑 171 过、2 跳过、1 败。失败的是 WebKit 的 `exit-gate-1` 京都站内用例：页面报 blob 地址被访问控制拦截，与本单改动无关。对照：S3 合并后的树上重复 5 次失败 1 次；再在合并前（`693a27e`）和合并后各重复 10 次，都是 10/10 通过。判定为 WebKit 罕见偶发，不归因于本单，合入；这个偶发另立待修。
