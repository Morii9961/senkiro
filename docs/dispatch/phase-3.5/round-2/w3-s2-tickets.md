# P3.5-W3-S2 · 各公司真实乘车券版式调研

| 正式单号 | 对应反馈 | 执行模型 | 工作树 / 分支 |
|---|---|---|---|
| P3.5-W3-S2 | 第二轮第 7 条 | Claude Haiku 5.5 | `E:\Workteree\SENKIRO\p35v2-ticket-research` / `feat/p35v2-ticket-research` |

**来由**　Morii 第一轮就要求纪念票模仿各家公司真实乘车券，上一轮却做成了三套原创模板。本单查清真实版式，供 W4-S6 重做，并给出“仿真到什么程度”的边界建议（裁定 D2）。

**现状（总控 2026-12-12 实读，集成线 `a43f756`，即 `main@a489c20` 的代码）**
- 第一轮调研在 `docs/mvp-revision-data/references/tickets.md`。现有三套原创模板在 `packages/ticket-museum/src/`（国铁/JR 风青磁纹、昭和 B 型硬券、关西私铁栗色典藏卡），永久水印“SAMPLE · 記念用 · 乗車不可”，不画条码。
- 乘车记录里有每段的运营方和线路，可以据此选样式。

**要做的事**
1. 逐家整理真实乘车券版式：JR 西日本、JR 东海、JR 东日本（マルス券、自动售票机磁気券、窗口券），阪急、阪神、京阪、近铁、南海、Osaka Metro、京都市营、东京 Metro、都营及关东主要私铁。每家写清尺寸、底纹（地紋）与颜色、字段布局（发站、到站、经由、有效期、票价、发行站与日期、券番）、字体气质、公司名的写法。
2. 跨公司的情况：JR 与私铁的连络乘车券、私铁之间的连络券、直通运转区段，分别用什么版式。
3. 给出“乘车记录 → 车票样式”的匹配规则草案：单一运营方、JR 加私铁、多家私铁、关东预览区。
4. 防伪造边界：列出真实乘车券上能让它被当成有效票的要素（条码、磁条、二维码、券番体系、官方商标等），对每一项给出纪念票里的处理建议，作为 D2 的推荐。
5. 每种版式附可公开查看的参考图链接（只引用链接，不下载、不入库）。

**ownedPaths**
- 调研产出：`docs/mvp-revision-data/round-2/real-tickets.md`（可附同名 `.json` 数据表）
- 报告：`docs/dispatch/reports/p35v2-ticket-research.md`

写区外的文件一律先停下请示。现状和派单不符时先报总控。

**验收**
- 每条事实附来源链接、页码或定位、访问日期；没有找到的写明“未找到”和找过的地方，不用推测补空。
- 报告第一节给出总控需要裁定的问题和推荐做法，每个推荐写明理由和风险。
- 只写文档，不改任何代码；`pnpm check` 退出 0 即可，不需要跑测试和 E2E。

## 独立窗口启动词（总控定稿）

```text
你负责 SENKIRO Phase 3.5 第二轮修订单 P3.5-W3-S2「各公司真实乘车券版式调研」，执行模型 Claude Haiku 5.5。在 E:\Workteree\SENKIRO\p35v2-ticket-research 打开独立窗口，分支 feat/p35v2-ticket-research。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile。若目录不存在，执行 git -C "E:\SENKIRO\worktrees\integration-phase-3.5" worktree add "E:\Workteree\SENKIRO\p35v2-ticket-research" feat/p35v2-ticket-research 自行挂出。不要在 E:\SENKIRO（main 检出，含 Morii 的未跟踪文件）里写入。集成目标为 integration/phase-3.5。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5 下 docs/dispatch/phase-3.5/round-2/w3-s2-tickets.md 全文、同目录 README.md、docs/dispatch/mvp-revision/original-round-2.md（Morii 原话）与 docs/dispatch/HANDOFF_PROTOCOL.md。
按派单「要做的事」推进，只改 ownedPaths 内的文件；写区外改动、现状与派单不符、需要新增依赖或改契约时，先停下报总控。验收按派单逐条做，命令首跑与复跑分开记录，不放宽超时和断言；涉及界面的改动要在 PowerShell 里实拍并打开每张核看。
署名：每笔提交正文后空一行，只加 Co-Authored-By: Claude Haiku 5.5 <noreply@anthropic.com>，不加其他执行者的行；若实际执行模型与派单不同，按实际执行者署名并在报告写明。提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时停在干净提交点并写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/p35v2-ticket-research.md，标题及回执标注 P3.5-W3-S2，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、已测与未测。合并和推送由总控负责。
```
