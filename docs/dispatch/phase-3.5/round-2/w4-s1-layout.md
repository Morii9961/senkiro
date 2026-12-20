# P3.5-W4-S1 · 半屏 / 全屏布局统一

| 正式单号 | 对应反馈 | 执行模型 | 工作树 / 分支 |
|---|---|---|---|
| P3.5-W4-S1 | 第二轮第 3 条 | Claude Opus 5.5 | `E:\Workteree\SENKIRO\p35v2-layout` / `feat/p35v2-layout` |

**来由**　Morii 要求 Route、Journey 也有像 Atlas 那样的侧边（半屏）版本，再加按钮展开全屏；Atlas 也要能在半屏和全屏之间切换。他觉得现在的效果和 Gemini 最初做的不一样，确实如此：UI 合并时总控保留了 P3.5 的“整页”布局，没有合入 Gemini 设计的“左栏加宽”（见 `p3.5-ui-merge.md` 问题 B1 与合并记录）。

**现状（总控 2026-12-12 实读，集成线 `a43f756`，即 `main@a489c20` 的代码）**
- `apps/web/src/shell/AppShell.tsx` 用 `isFullPageModule(search.module)` 写死：Route、Journey、Profile 一律整页（`data-layout="page"`，不挂主图），Atlas 一律地图布局（`data-layout="map"`）。
- Gemini 原设计在 `redesign/final-on-a1a4eb6`（`f70c6db`）的 `apps/web/src/shell/AppShell.module.css`：左侧展签栏窄列 400px、宽列 760px，Route、Tickets、Journey、足迹、票册同宽，地图在后。`DESIGN.md` 记着这套规则。
- URL 是唯一事实源（`apps/web/src/app/search.ts`），目前没有表示半屏或全屏的参数。F3 的镜位恢复依赖主图卸载与重挂。

**要做的事**
1. 所有模块（Atlas、Route、Journey 及其子视图、Profile）都支持两种模式：半屏（Gemini 的展签栏，Route、Journey 用宽列，地图在后可见可操作）和全屏（现在的整页，主图卸载）。
2. 面板右上角放切换按钮，模式写进 URL（建议参数 `pane=half|full`），前进后退能还原。默认值按裁定 D5：Atlas、Route、Journey 默认半屏，足迹大地图默认全屏（足迹页内容由 W4-S5 做，本单只提供模式）。
3. 窄屏（390×844）下半屏是地图上的底部抽屉，全屏是整页；抽屉高度沿用 R3 的规则，F3 的“跳到车站操作”保留。
4. 切换模式不丢表单内容和选中状态；F3、R2 的镜位恢复在模式切换后仍成立。
5. `data-layout` 现有取值保留给测试，另加 `data-pane`。`DESIGN.md` 补上两种模式的规则。

**ownedPaths**
- `apps/web/src/shell/**`、`apps/web/src/app/**`（新增模式参数）
- `apps/web/src/modules/*.module.css`，以及 `apps/web/src/modules/{AtlasModule,JourneyModule,ProfileModule}.tsx` 的布局外壳（不改模块内的业务内容）
- `apps/web/src/i18n/{messages,journey-web}.ts`（只加按钮文案）
- `DESIGN.md` 布局章节、`docs/design-decisions.md`
- E2E：`exit-gate-0.spec.ts`、`atlas-camera.spec.ts`、`atlas-camera-reselect.spec.ts`、`console-errors.ts`；新建 `p35v2-layout.spec.ts`
- 报告：`docs/dispatch/reports/p35v2-layout.md`

写区外的文件一律先停下请示。现状和派单不符时先报总控。

**验收**
- 新用例覆盖：每个模块两种模式都能进入、切换、前进后退还原，切换后表单与选中保留，镜位恢复仍成立。
- 根目录 `pnpm check`、`pnpm test`、`pnpm build` 退出 0；全量 E2E 四配置一次，端口用 `SENKIRO_E2E_PORT` 另指。
- 实拍：Atlas、Route、Journey（四个页签）、Profile 各在半屏和全屏、1440×900 与 390×844、深浅两套下各一张，逐张看过，报告列出文件名。截图不入库。

## 独立窗口启动词（总控定稿）

```text
你负责 SENKIRO Phase 3.5 第二轮修订单 P3.5-W4-S1「半屏 / 全屏布局统一」，执行模型 Claude Opus 5.5。在 E:\Workteree\SENKIRO\p35v2-layout 打开独立窗口，分支 feat/p35v2-layout。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile。若目录不存在，执行 git -C "E:\SENKIRO\worktrees\integration-phase-3.5" worktree add "E:\Workteree\SENKIRO\p35v2-layout" feat/p35v2-layout 自行挂出。不要在 E:\SENKIRO（main 检出，含 Morii 的未跟踪文件）里写入。集成目标为 integration/phase-3.5。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5 下 docs/dispatch/phase-3.5/round-2/w4-s1-layout.md 全文、同目录 README.md、docs/dispatch/mvp-revision/original-round-2.md（Morii 原话）与 docs/dispatch/HANDOFF_PROTOCOL.md、DESIGN.md、docs/dispatch/phase-3.5/p3.5-ui-merge.md 第 1 节，以及 git show f70c6db:apps/web/src/shell/AppShell.module.css（Gemini 原设计）。
按派单「要做的事」推进，只改 ownedPaths 内的文件；写区外改动、现状与派单不符、需要新增依赖或改契约时，先停下报总控。验收按派单逐条做，命令首跑与复跑分开记录，不放宽超时和断言；涉及界面的改动要在 PowerShell 里实拍并打开每张核看。
署名：每笔提交正文后空一行，只加 Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>，不加其他执行者的行；若实际执行模型与派单不同，按实际执行者署名并在报告写明。提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时停在干净提交点并写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/p35v2-layout.md，标题及回执标注 P3.5-W4-S1，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、已测与未测。合并和推送由总控负责。
```

## 单测写区补充（总控 2026-12-12）

派单原写区漏列了 `apps/web/tests/` 下的单测，补上：本单可改 `apps/web/tests/` 中的 `shell.test.tsx`、`search.test.ts`、`mvpr-exit/navigation.test.tsx`、`mvpr-map/atlas-camera.test.tsx`、`phase0-followups.test.tsx`、`slots-integration.test.tsx`、`e2e-console-errors.test.ts`。迁移测试时原有行为断言不删，改不了的先报总控。其他单测文件归别的单，需要改先请示。

## 三问批复（总控 2026-12-12）

执行者（实际为 GPT / Codex 窗口，不是派单写的 Claude Opus 5.5）回交：布局改动已提交（`6988c82`，报告 `7967e57`、`5a5d61a`），全量 E2E 162 项通过，check、build 退出 0；`pnpm test` 因三个单测文件的四个用例假设 Route、Journey 默认整页而失败。
1. **准许改这三个单测**：只在用例里切到全屏（点「全屏」或用 `pane=full`），断言不动。总控误把批复发给了一个空闲的 Claude 布局窗口，它在停下前已在 `p35v2-layout` 工作树里改好了这三处（未提交）：`apps/web/tests/shell.test.tsx`、`apps/web/tests/mvpr-exit/navigation.test.tsx`、`apps/web/tests/mvpr-map/atlas-camera.test.tsx`（后者两处历史回退步数随之改为 `go(-2)`、`go(-3)`）。请 GPT 窗口审读这些未提交改动，正确就单独提交，这笔提交署实际作者 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`；有问题再改，改动部分照常署 Codex 行。
2. **Atlas 全屏时地图怎么处理**：待 Morii 拍板，先不动。
3. **Profile 默认半屏**：确认。
署名：本单实际执行者是 Codex，提交只加 `Co-authored-by: Codex <267193182+codex@users.noreply.github.com>`（上面那笔 Claude 改动除外），报告 Model Used 写实际标识。

## 更正与 Atlas 全屏裁定（总控 2026-12-12）

上一节把执行者写成“GPT / Codex 窗口”是总控误判：W4-S1 的执行者就是派单指定的 Claude Opus 5.5 窗口，三个单测文件也是它自己改的，提交照常只署 Claude 行。上一节中关于 GPT 窗口和署名的安排作废。
**Atlas 全屏（Morii 定为方案 A）**：Atlas 的全屏是地图铺满屏幕、左侧展签栏收起（可再展开），不隐藏地图；Route、Journey、Profile 的全屏仍是整页。

## 打回重做（Morii 指示，总控 2026-12-12）

核查发现本单窗口此前运行的是 Claude Haiku 5.5，与派单指定的 Claude Opus 5.5 不符。Haiku 完成的全部工作作废：提交 6988c82、7967e57、5a5d61a、65761c8，以及工作区里 6 个未提交文件（AppShell、CommandDock、messages、p35v2-layout 用例等）。总控已备份为分支 `backup/p35v2-layout-haiku` 与 `E:\Workteree\SENKIRO-evidence\2026-12-12\w4-s1-haiku\uncommitted.patch`，仅供追溯，不得照搬。
Morii 已把同一窗口切到 Claude Opus 5.5。执行者将 `feat/p35v2-layout` 重置到 `origin/integration/phase-3.5` 后从零重做，提交只署 Claude Opus 行。产品裁定继续有效：Profile 默认半屏；Atlas 全屏为地图铺满、左栏收起；其他模块全屏为整页。三个单测文件的改动许可，须执行者自行核实确有必要才适用。

## 验收：合入（总控 2026-12-13）

Opus 重做回交 `ee69313` READY_FOR_MERGE。`get_session` 确认窗口模型为 `claude-opus-5-5`；5 笔提交只署 Opus，没有沿用 Haiku 版的任何内容。核对：21 个文件都在写区与单测补充写区内，`DESIGN.md` 只改 §5，`messages.ts` 只加 4 个按钮文案，契约、依赖、ui-kit 未改。执行者在 `092a0b6` 上的全量 E2E 为 166/166。与集成线（含 W4-S5 第二段、W4-S7）无冲突，合入为 `b8f7452`，与 W4-S2 第二段一起跑门禁：根目录 install、check、test（Web 304 条）、build 退出 0；`vite build` 后四配置全量 E2E 首跑 194 过、2 跳过（25.1 分钟）。转 W5：ui-kit `DrawerPanel` 加载时自动聚焦关闭按钮，Route、Journey 半屏也会显示焦点框；日文、英文界面与关东区域未实拍。

## R1 退回：WebKit ResizeObserver 回归（总控 2026-12-14）

W4-S5 第三段合并后的门禁里，WebKit `exit-gate-3.spec.ts:92`（mobile Atlas entry → reverse segment → save and collect）报 `pageerror: ResizeObserver loop completed with undelivered notifications.`。同一用例 WebKit `--repeat-each=10` 的 A/B：

| 提交 | 内容 | 结果 |
| --- | --- | --- |
| `348f49d` | 合 W4-S1、W4-S2 之前 | 10/10 通过 |
| `b8f7452` | 只合 W4-S1 | 前 7 次中 6 次报上述错误（进程被系统结束，未跑完） |
| `82ed727` | W4-S1 + W4-S2 第二段 | 4 过 6 败 |
| `8384902` | 再加 W4-S5 第三段 | 7 过 3 败（其中 1 次为点「关西私铁栗色典藏卡」按钮超时） |

W4-S1 合入后的那一轮全量门禁碰巧通过，但重复跑失败率三到六成，判为 W4-S1 引入的回归。W4-S1 已经推送到集成线，所以向前修复，不回滚。

执行者（同一 Opus 窗口）：在 `feat/p35v2-layout` 上先 `git merge origin/integration/phase-3.5`，找出 390×844 下 Atlas 入口切换窗格时反复触发 ResizeObserver 的根因并修好；不放宽断言，不忽略该 pageerror，不改超时。写区仍是本单 ownedPaths 与单测补充写区；要碰别的文件先问总控。验收：WebKit 上 `exit-gate-3.spec.ts:92` `--repeat-each=20` 全过，`exit-gate-3.spec.ts` 整个文件在四配置各跑一次，根目录 check、test、build 退出 0，四配置全量 E2E 一次；报告写明根因、改动和首跑 / 复跑。署名每笔只加 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`。

### R1 进展与足迹用例裁定（总控 2026-12-14）

执行者查明根因：在足迹页点「纪念票收藏册」，走的是 W4-S5 足迹全屏自带的分区链接，没经过「Journey 内切换页签保留当前窗格」的规则，于是落回默认半屏。壳层在同一帧挂上地图和栏、卸下足迹地图，WebKit 报出 ResizeObserver 循环。修复 `5d88b24`：把规则提成 `keepJourneyPane()`，挂成根路由的 search middleware，未改 `FootprintAtlas.tsx`。修复后 WebKit `exit-gate-3.spec.ts:92` `--repeat-each=20` 全过。

同一轮全量里 chromium `p35v2-layout.spec.ts:136`（足迹默认整页、也可切半屏）失败：W4-S5 足迹全屏是过渡设计，打开时整个视口归它，Journey 页签和窗格切换按钮会被盖住。执行者把这两处改动临时还原后跑 2 次，2 次都失败；但总控在 `8384902` 的全量门禁里这一项是通过的，所以判为结果不稳定的冲突。裁定：本单只改 `p35v2-layout.spec.ts` 里的足迹用例，按过渡设计断言整页，半屏宽栏改在纪念票页验证；“足迹可切半屏 / 全屏、足迹页可见 Journey 页签”转 W5。

### R1 验收：合入（总控 2026-12-14）

回交 `93b6eee` READY_FOR_MERGE（同一 Opus 窗口；R1 3 笔提交只署 Opus）。写区 5 个文件：`apps/web/src/app/{search.ts,router.tsx}`、`apps/web/tests/search.test.ts`、`apps/web/tests/e2e/p35v2-layout.spec.ts` 与报告，都在本单写区内。合入为 `691977d`；合并后 `apps`、`packages` 与执行者 HEAD 无差异。门禁：根目录 install、check、test（Web 305 条）、build 退出 0；WebKit `exit-gate-3.spec.ts:92` `--repeat-each=10` 10/10；四配置全量 E2E 首跑 194 过、2 跳过（24.5 分钟）。`p35v2-layout.spec.ts` 目前只在 chromium 上运行（`playwright.config.ts` 归 W5-S2）。同一窗口随即续做 W5-S3。
