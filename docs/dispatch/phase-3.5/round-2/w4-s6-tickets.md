# P3.5-W4-S6 · 仿真乘车券与按运营方自动匹配

| 正式单号 | 对应反馈 | 执行模型 | 工作树 / 分支 |
|---|---|---|---|
| P3.5-W4-S6 | 第二轮第 7 条 | Claude Opus 5.5 | `E:\Workteree\SENKIRO\p35v2-tickets` / `feat/p35v2-tickets` |

**来由**　Morii 两轮都要求纪念票模仿真实乘车券，并按线路自动匹配不同公司的样式；上一轮做成了三套原创模板。本单按 W3-S2 的调研和裁定 D2 重做。

**现状（总控 2026-12-12 实读，集成线 `a43f756`，即 `main@a489c20` 的代码）**
- 模板与渲染在 `packages/ticket-museum/src/`，三套原创模板，永久水印“SAMPLE · 記念用 · 乗車不可”，不画条码。F1 已把券种、券面、分联持久化（契约 v1.1，SQLite v2）。
- 票册界面在 `apps/web/src/features/tickets-museum/`。

**要做的事**
**开工条件**：W3-S2 回交且总控发出含 D2 裁定的续做词后再开工。
1. 按调研结果为主要运营方各做一套仿真版式（JR 各公司、关西主要私铁、Osaka Metro、京都市营，关东按调研取舍）。
2. 按乘车记录的分段自动选版式：单一运营方用该公司版式；JR 加私铁、多家私铁按调研的连络券规则；用户仍可手动切换。
3. 按 D2 保留防伪造措施：永久水印，不画条码、二维码、磁条，不用官方商标图形。
4. 已有的旧纪念票保持原样显示，新版式只用于新票或用户主动切换。
5. 如需扩展模板 ID 或改契约、本地库，先停下请示（参照 F1 的 S0 流程）。

**ownedPaths**
- `packages/ticket-museum/**`、`apps/web/src/features/tickets-museum/**`
- E2E：`exit-gate-3-data.spec.ts`、`museum-face.spec.ts`；新建 `p35v2-tickets.spec.ts`
- 报告：`docs/dispatch/reports/p35v2-tickets.md`

写区外的文件一律先停下请示。现状和派单不符时先报总控。

**验收**
- 单测：每套版式渲染、自动匹配规则、水印与禁止要素守卫。
- 实拍：每套版式至少一张，含一张跨公司连络券，深浅各一张，逐张看过；导出 PNG 抽查。
- 根目录 `pnpm check`、`pnpm test`、`pnpm build` 退出 0；全量 E2E 四配置一次。

## 独立窗口启动词（总控定稿）

```text
你负责 SENKIRO Phase 3.5 第二轮修订单 P3.5-W4-S6「仿真乘车券与按运营方自动匹配」，执行模型 Claude Opus 5.5。在 E:\Workteree\SENKIRO\p35v2-tickets 打开独立窗口，分支 feat/p35v2-tickets。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile。若目录不存在，执行 git -C "E:\SENKIRO\worktrees\integration-phase-3.5" worktree add "E:\Workteree\SENKIRO\p35v2-tickets" feat/p35v2-tickets 自行挂出。不要在 E:\SENKIRO（main 检出，含 Morii 的未跟踪文件）里写入。集成目标为 integration/phase-3.5。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5 下 docs/dispatch/phase-3.5/round-2/w4-s6-tickets.md 全文、同目录 README.md、docs/dispatch/mvp-revision/original-round-2.md（Morii 原话）与 docs/dispatch/HANDOFF_PROTOCOL.md、docs/mvp-revision-data/round-2/real-tickets.md（W3-S2 调研，回交后才有）。
按派单「要做的事」推进，只改 ownedPaths 内的文件；写区外改动、现状与派单不符、需要新增依赖或改契约时，先停下报总控。验收按派单逐条做，命令首跑与复跑分开记录，不放宽超时和断言；涉及界面的改动要在 PowerShell 里实拍并打开每张核看。
署名：每笔提交正文后空一行，只加 Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>，不加其他执行者的行；若实际执行模型与派单不同，按实际执行者署名并在报告写明。提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时停在干净提交点并写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/p35v2-tickets.md，标题及回执标注 P3.5-W4-S6，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、已测与未测。合并和推送由总控负责。
```

## 单测写区补充（总控 2026-12-12）

派单原写区漏列了 `apps/web/tests/` 下的单测，补上：本单可改 `apps/web/tests/` 中的 `tickets-museum/**`。迁移测试时原有行为断言不删，改不了的先报总控。其他单测文件归别的单，需要改先请示。

## S0 批复（总控 2026-12-12，已直接发给执行窗口）

执行者把集成线 `d491881` 纯合并进本分支（`d036b70`）后请示三项，全部批准：
1. **CR-1**：`MuseumTicketFace` 加可选 `styleId`（`TICKET_FACE_STYLE_IDS`），契约 v1.1 → v1.2；`face` 本是 JSON 列，不改表结构、不升 `SCHEMA_VERSION`、备份格式仍为 2、不写迁移，缺 `styleId` 即旧券面。写区追加 `packages/contracts/src/{journey.ts,guards.ts,index.ts}`、`packages/contracts/tests/**`、契约文档 v1.2 一节、`packages/local-db/src/backup.ts`（只改 `isValidBackupFace`）、`packages/journey-store/src/csv.ts`（确有白名单才改那一处）及对应测试。
2. **CR-2**：`apps/web/src/features/journey/web-journey-session.ts` 的 `resolveJourneyFaceContext` 只加返回按分段顺序的 `operators`；`MuseumFaceContext` 加可选 `operators`。
3. 京阪、阪神、Osaka Metro 只取版式、用中性纸色，纳入自动匹配，报告注明颜色无证据。其余运营方与多家私铁之间用通用原创样式并注明。

## 验收：合入（总控 2026-12-13）

回交 `40f9e7d` READY_FOR_MERGE（Opus 窗口，5 笔提交只署 Opus）。核对：27 个文件全在写区和 S0 批复内；`backup.ts` 只在 `isValidBackupFace` 里加了 `styleId` 校验，`web-journey-session.ts` 只加了 `operators`；为了留在字形子集内改的措辞读起来自然，接受。与已合入的 S4、S5 第一段、S2 第一段都无冲突。合并后根目录 install、check、test（Web 281 条）、build 退出 0；`vite build` 后四配置全量 E2E 首跑 164 过、2 跳过（只在设了 `SENKIRO_TICKET_SHOTS` 时运行的实拍用例）。补提交 `0202ede` 只把 `packages/contracts/README.md` 第 4 行改为 v1.2，随后合入。
未测项转后续：连络券在真实录入界面上的 E2E（交 W5）；详情页改版式不写回已保存的票（另开一单）；南海版式目前只能手动选。
