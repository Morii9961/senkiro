# P3.5-W4-S2 · Atlas 空栏隐藏、低缩放密度、官方徽标

| 正式单号 | 对应反馈 | 执行模型 | 工作树 / 分支 |
|---|---|---|---|
| P3.5-W4-S2 | 第二轮第 1、2 条 | Claude Opus 5.5 | `E:\Workteree\SENKIRO\p35v2-atlas` / `feat/p35v2-atlas` |

**来由**　Morii 指出站条目里写着“未收录”“独立车站，不属于任何车站复合体”这类没有内容的栏，没有的东西不该显示；地图缩小后站名、运营商标签和线名挤在一起很难受；线路和站号要用官方图标。

**分段**　第一段（空栏、密度）立即开工；第二段（官方徽标）等 W3-S1 调研与裁定 D1。

**现状（总控 2026-12-12 实读，集成线 `a43f756`，即 `main@a489c20` 的代码）**
- 站条目在 `apps/web/src/features/atlas/AtlasEncyclopedia.tsx`，文案在 `atlas-messages.ts`（如 `servicesUnrecorded: '未收录（不从所属线路推断具体停靠种别）'`）。
- 地图样式在 `atlas-style.ts`：站名、运营商小标签、线名等符号图层，低缩放时没有按重要程度取舍。
- 线路在条目里以文字线名加颜色方块显示，站号多为“未核实”。

**要做的事**
**第一段（立即开工）**
1. 站条目、复合体条目、线路条目里没有数据的栏整行不显示（停靠服务未收录、独立车站、站号未核实等）。真正需要提醒的诚实说明（如数据来源）保留，但不要用“未收录”占一整栏。
2. 低缩放取舍：按缩放级别分层显示。低缩放只显示主要枢纽和线路本身，运营商小标签和次要站名在放大后才出现；线名标签加间距，避免和站名打架。重要程度可用“经过线路数”“是否复合体”等现有字段。可参考 everycitymap 的“Metro”“Ink”画风取舍（只作参考，不复用它的任何资产）。
3. 做完第一段停在检查点，提交并回报，等总控按 W3-S1 调研和裁定 D1 发第二段续做词。

**第二段（等 W3-S1 与 D1）**
4. D1 已改为直接使用官方素材（Morii 2026-12-12）：按 W3-S1 的 `official-assets-manifest.json` 下载官方线路记号和站号徽标文件，放进 `apps/web/public/official-symbols/`（每个文件旁记出处，另附一份汇总的 `SOURCES.md`）；在 `packages/ui-kit/src/components/` 新建线路记号组件和站号徽标组件，引用这些官方文件，站号编号按官方样式叠加。
5. 地图线名标签与条目里的线路列表改用线路记号；条目标题旁显示站号徽标。站号缺失的站不显示徽标，不写“未核实”。

**ownedPaths**
- `apps/web/src/features/atlas/**`（不含 `journey/**`，那是 W4-S5 的足迹）
- `packages/ui-kit/src/components/` 下新建的线路记号与站号徽标组件文件（不改现有组件和 token）
- 第二段：`apps/web/public/official-symbols/**`（官方素材文件与出处）
- E2E：`exit-gate-1.spec.ts`、`atlas.spec.ts`；新建 `p35v2-atlas.spec.ts`
- 报告：`docs/dispatch/reports/p35v2-atlas.md`

写区外的文件一律先停下请示。现状和派单不符时先报总控。

**验收**
- 单测：空栏不渲染；各缩放级别显示的图层与标签符合分层规则。
- 实拍：关西、关东全图（低缩放）和放大后的梅田、新宿一带，各在 1440×900 与 390×844、深浅两套下对比改前改后；心斋桥、大阪、梅田复合体等条目逐个看过。
- 根目录 `pnpm check`、`pnpm test`、`pnpm build` 退出 0；全量 E2E 四配置一次。

## 独立窗口启动词（总控定稿）

```text
你负责 SENKIRO Phase 3.5 第二轮修订单 P3.5-W4-S2「Atlas 空栏隐藏、低缩放密度、官方徽标」，执行模型 Claude Opus 5.5。在 E:\Workteree\SENKIRO\p35v2-atlas 打开独立窗口，分支 feat/p35v2-atlas。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile。若目录不存在，执行 git -C "E:\SENKIRO\worktrees\integration-phase-3.5" worktree add "E:\Workteree\SENKIRO\p35v2-atlas" feat/p35v2-atlas 自行挂出。不要在 E:\SENKIRO（main 检出，含 Morii 的未跟踪文件）里写入。集成目标为 integration/phase-3.5。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5 下 docs/dispatch/phase-3.5/round-2/w4-s2-atlas.md 全文、同目录 README.md、docs/dispatch/mvp-revision/original-round-2.md（Morii 原话）与 docs/dispatch/HANDOFF_PROTOCOL.md。
按派单「要做的事」推进，只改 ownedPaths 内的文件；写区外改动、现状与派单不符、需要新增依赖或改契约时，先停下报总控。验收按派单逐条做，命令首跑与复跑分开记录，不放宽超时和断言；涉及界面的改动要在 PowerShell 里实拍并打开每张核看。
署名：每笔提交正文后空一行，只加 Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>，不加其他执行者的行；若实际执行模型与派单不同，按实际执行者署名并在报告写明。提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时停在干净提交点并写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/p35v2-atlas.md，标题及回执标注 P3.5-W4-S2，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、已测与未测。合并和推送由总控负责。
```

## 单测写区补充（总控 2026-12-12）

派单原写区漏列了 `apps/web/tests/` 下的单测，补上：本单可改 `apps/web/tests/` 中的 `atlas.test.tsx`、`atlas-encyclopedia.test.tsx`、`atlas-pick.test.ts`、`atlas-real-data.test.ts`、`tiles-plugin.test.ts`。迁移测试时原有行为断言不删，改不了的先报总控。其他单测文件归别的单，需要改先请示。

## 第一段单测批复（总控 2026-12-12）

`apps/web/tests/atlas-encyclopedia.test.tsx` 已在本单单测写区内：把断言旧空栏（独立车站、站号 unknown、里程 unknown、运行情报 unavailable、停靠未收录）的 5 条改为断言这些行不存在，其余不动。新建 `apps/web/tests/p35v2-atlas.test.tsx` 批准（新建文件不算越界）。空栏随之消失的 `data-services-unrecorded`、`data-station-standalone`、`data-station-code="unknown"`、`data-operating-km="unknown"`、`data-operational-status` 可以去掉，报告列明。`LineBadge` 的“?”留给第二段。改完按派单跑全套验收，提交第一段检查点后直接用 SendMessage 向总控会话汇报，不必经 Morii。

## 第一段回交与第二段开工（总控 2026-12-12）

第一段检查点 `6571427`（Opus 窗口，单笔提交只署 Opus）：改动只在写区内，单测只改了获批的 5 条；执行者回报首跑、复跑的 check、test、build 和四配置 E2E 153/153 都通过。总控本地合并后复跑全套，通过才推送。
第二段续做要求已直接发给执行窗口：
- 按 `official-assets-manifest.json` 下载官方文件，放进 `apps/web/public/official-symbols/`，按运营方分目录。每个文件记官方地址、下载日期和 SHA-256，另附汇总的 `SOURCES.md`。拿不到的记入报告，不用第三方素材或自绘代替。目录超过 5 MiB 先请示。
- 在 `ui-kit` 新建线路记号组件和站号徽标组件；没有官方素材的线路退回现有样式，不显示“?”。
- 地图线名和条目里的线路列表改用线路记号，条目标题旁显示站号徽标，缺站号的站不显示。
- 新建 `p35v2-atlas.spec.ts`。

## 第一段验收：合入（总控 2026-12-13）

第一段 `6571427` 合入为 `a34f070`，与已合入的 W4-S4、W4-S5 第一段无冲突。合并后根目录 install、check、test（Web 273 条）、build 退出 0；`vite build` 后四配置全量 E2E 首跑 160/160。第二段在同一分支继续。

## 第二段请示批复与素材核查（总控 2026-12-13）

两处写区外请示都批：`packages/ui-kit/src/index.ts` 只加 `LineSymbol` 和 `StationNumberBadge` 两行导出；新建 `packages/ui-kit/tests/official-symbols.test.tsx`。
执行者逐条核对了官方素材清单：
- 能下载到官方线路图标文件的只有近铁，共 8 个 SVG，覆盖 10 条线，已核内容并记哈希。
- Osaka Metro 在清单里的 5 个文件是 Wikimedia Commons 上的第三方重绘（公有领域），不是官方文件。
- 其余运营方只有整张路线图 PDF，或者打不开。
- 各家都没有官方站号徽标文件。
第三方重绘能不能用，由 Morii 定，用之前不入库；没有素材的线路先退回现有样式。组件改为按线路查来源表，以后补来源只改表。

## 允许 Commons 重画版（Morii 2026-12-13）

Morii 看过 Osaka Metro、东京 Metro 在 Wikimedia Commons 上的重画版后同意使用，并要求其他公司逐家查。来源优先级：官方文件 > Commons 上忠实于官方样式的重画版 > 现有样式回退。
- 只收许可为公有领域、CC0、CC BY 或 CC BY-SA 的 SVG。逐个核看：不带脚本，不带外部引用，样子和官方现场标识一致。
- 每个文件记 Commons 页面地址、作者、许可、下载日期和 SHA-256。`SOURCES.md` 分“官方”和“Commons 重画”两节；CC BY 和 BY-SA 的署名同时在界面出典区显示。
- 仍然不从路线图 PDF 裁切，也不自己画。目录超过 5 MiB 先请示。
- 报告按运营方列出各家最终采用哪类来源。

## 第二段验收：合入（总控 2026-12-13）

回交 `71669c7` READY_FOR_MERGE。`get_session` 确认窗口模型为 `claude-opus-5-5`；第二段 2 笔提交只署 Opus。素材 75 个 SVG（146,308 B）原样入库，每个文件旁的 `.source.json` 记录来源、作者、许可、下载时间和 SHA-256。103 条线路中 90 条有记号（近铁官方 10 条，其余来自 Commons 的公有领域、CC0、CC BY 4.0、CC BY-SA 4.0 文件），13 条回退并登记原因；没有找到任何运营方单独的官方站号徽标文件。CC BY / BY-SA 的署名显示在条目底部和地图出典控件里。核对：改动在写区和第二段批复内，`packages/ui-kit/src/index.ts` 只加 `LineSymbol`、`StationNumberBadge` 两组导出；`apps/web/public/official-symbols/` 下的局部 `biome.json` 与 `.gitattributes`（`*.svg -text`）用于保持文件逐字节不变，接受。与集成线和 W4-S1 无冲突，合入为 `f446d4e`。门禁同 W4-S1 一节：check、test（Web 304 条，ui-kit 38 条）、build 退出 0，四配置全量 E2E 194 过、2 跳过。待定：东京 Metro 文件在 Commons 上标注 trademarked，是否向运营方确认由 Morii 决定。转 W5：Route、Journey 的 `LineBadge` 改用记号；数据状态区（`AtlasModule.tsx`）署名；非 zh-CN 实拍。

## 东京 Metro 记号的商标标注（Morii 2026-12-14）

Commons 上东京 Metro 记号文件为公有领域，另标 trademarked。Morii 裁定：直接用，不另向运营方确认。
