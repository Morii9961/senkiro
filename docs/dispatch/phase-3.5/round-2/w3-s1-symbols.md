# P3.5-W3-S1 · 官方线路记号与站号规格、授权调研

| 正式单号 | 对应反馈 | 执行模型 | 工作树 / 分支 |
|---|---|---|---|
| P3.5-W3-S1 | 第二轮第 2 条 | Claude Haiku 5.5 | `E:\Workteree\SENKIRO\p35v2-symbols` / `feat/p35v2-symbols` |

**来由**　Morii 两轮都要求“多用官方素材”，具体是地图上的线路直接用对应的线路图标，点进车站用对应的站号图标。第一轮 W0-S2 只登记了来源和授权状态，结论多为“仅参考、署名待批复”，正式页因此一律用文字替代。本单把能落地的规格查清，供 W4-S2 第二段实现。

**现状（总控 2026-12-12 实读，集成线 `a43f756`，即 `main@a489c20` 的代码）**
- 第一轮登记在 `docs/mvp-revision-data/references/official-assets.md`：JR 西日本、JR 东海、阪急、京阪、近铁、阪神、Osaka Metro、京都市交通局、东京 Metro、都营的站号与标志来源及条款。东京 Metro 有商标下载页，但要先同意条款，当时没有下载。
- 项目数据里的运营商与线路在 `packages/data-kansai/src/**`（关西与关东预览），站号字段多数为空或“未核实”。

**要做的事**
1. 列出数据里出现的全部运营商和线路，逐条查官方线路记号：形状（圆、方、圆角方）、字母、底色与文字色（尽量给出官方色号或 hex）、字体特征、来源。
2. 查各公司站号规则：格式（如 `HK 01`、`JR-A47`）、徽标形状与配色、分支线和共用站的处理，以及数据里能否从现有字段推出站号；推不出的列为缺口。
3. 授权：逐家核对“按公开规格自绘图形”和“使用官方原图文件”两种做法的条款依据。东京 Metro 商标下载页的条款要读全文并摘要（不下载文件）。
4. 产出一份可直接给程序用的规格表 `line-symbols.json`：运营商 → 线路 → {形状, 字母, 底色, 文字色, 站号格式, 来源, 授权结论}。
5. 第一节写明对裁定 D1 的推荐。

**ownedPaths**
- 调研产出：`docs/mvp-revision-data/round-2/line-symbols.md`（可附同名 `.json` 数据表）
- 报告：`docs/dispatch/reports/p35v2-symbols.md`

写区外的文件一律先停下请示。现状和派单不符时先报总控。

**验收**
- 每条事实附来源链接、页码或定位、访问日期；没有找到的写明“未找到”和找过的地方，不用推测补空。
- 报告第一节给出总控需要裁定的问题和推荐做法，每个推荐写明理由和风险。
- 只写文档，不改任何代码；`pnpm check` 退出 0 即可，不需要跑测试和 E2E。

## 独立窗口启动词（总控定稿）

```text
你负责 SENKIRO Phase 3.5 第二轮修订单 P3.5-W3-S1「官方线路记号与站号规格、授权调研」，执行模型 Claude Haiku 5.5。在 E:\Workteree\SENKIRO\p35v2-symbols 打开独立窗口，分支 feat/p35v2-symbols。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile。若目录不存在，执行 git -C "E:\SENKIRO\worktrees\integration-phase-3.5" worktree add "E:\Workteree\SENKIRO\p35v2-symbols" feat/p35v2-symbols 自行挂出。不要在 E:\SENKIRO（main 检出，含 Morii 的未跟踪文件）里写入。集成目标为 integration/phase-3.5。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5 下 docs/dispatch/phase-3.5/round-2/w3-s1-symbols.md 全文、同目录 README.md、docs/dispatch/mvp-revision/original-round-2.md（Morii 原话）与 docs/dispatch/HANDOFF_PROTOCOL.md。
按派单「要做的事」推进，只改 ownedPaths 内的文件；写区外改动、现状与派单不符、需要新增依赖或改契约时，先停下报总控。验收按派单逐条做，命令首跑与复跑分开记录，不放宽超时和断言；涉及界面的改动要在 PowerShell 里实拍并打开每张核看。
署名：每笔提交正文后空一行，只加 Co-Authored-By: Claude Haiku 5.5 <noreply@anthropic.com>，不加其他执行者的行；若实际执行模型与派单不同，按实际执行者署名并在报告写明。提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时停在干净提交点并写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/p35v2-symbols.md，标题及回执标注 P3.5-W3-S1，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、已测与未测。合并和推送由总控负责。
```

## 第一轮验收：方向调整与补查（总控 2026-12-12）

候选头 `f038b8c`（调研 `d3ffab3`），2 笔只署 Haiku，只改 ownedPaths 内三份文档，没有凭记忆补写。京阪、近铁的站号范围等核实结果有用。色号与形状大多未找到，东京 Metro 条款页 403。

**Morii 改变 D1（2026-12-12）**：“直接用官方素材就得了吧，这里是不存在纠纷的。”D1 改为**直接使用官方线路记号、站号图标等官方素材**，不再按规格自绘。颜色和形状因此直接取自官方文件，不必再单独查色号；东京 Metro 条款也不再是前置条件，但每个文件仍要记下出处，便于追溯。

**补查改为做“官方素材下载清单”**
1. 逐条线路找官方线路记号的文件出处：运营商官网的图片或 PDF 里的矢量图、新闻稿附图，以及 Wikimedia Commons 上的官方线路记号与站号 SVG（如各公司 “line symbol”、“station numbering” 相关分类）。优先 SVG，其次高分辨率 PNG。
2. 每家公司的站号徽标：给出一个能代表该公司站号样式的官方文件出处（形状、配色、字体以文件为准），并说明站号文字怎么叠加（固定框 + 可变编号）。
3. 产出 `docs/mvp-revision-data/round-2/official-assets-manifest.json`：运营商 → 线路 → {线路记号文件 URL, 文件页 URL, 格式, 尺寸, 站号徽标文件 URL, 出处说明}，并在调研文档里补一节说明。只记网址，不下载、不入库（下载入库由 W4-S2 第二段做）。
4. 数据疑点更正：近铁京都线与橿原线共用字母 `B`、都营浅草线字母为 `A`，据总控了解两者都是官方实际编号，请找到出处确认后在报告里更正“疑点”的说法。
5. 站号缺口（关西 835/878、关东 318/482 为空）照旧只报告，不改数据。

### 原窗口续做启动词（方向调整与补查）

```text
P3.5-W3-S1 第一轮验收：方向调整与补查，见集成树 docs/dispatch/phase-3.5/round-2/w3-s1-symbols.md 末节。Morii 已把 D1 改为直接使用官方线路记号和站号图标等官方素材，不再自绘，所以不必再单独查色号和形状，颜色形状以官方文件为准。
请在本分支继续，做一份官方素材下载清单：逐条线路找官方线路记号文件出处（运营商官网图片或 PDF 矢量图、新闻稿附图、Wikimedia Commons 上的官方线路记号与站号 SVG，优先 SVG），每家公司给一个代表其站号徽标样式的官方文件出处并说明编号怎么叠加；产出 docs/mvp-revision-data/round-2/official-assets-manifest.json（运营商 → 线路 → 线路记号文件 URL、文件页 URL、格式、尺寸、站号徽标文件 URL、出处说明），调研文档补一节说明。只记网址，不下载不入库。
另外近铁京都线与橿原线共用 B、都营浅草线为 A，据总控了解都是官方实际编号，请找出处确认并在报告里更正“疑点”的说法；站号缺口照旧只报告。
每笔提交只加 Co-Authored-By: Claude Haiku 5.5 <noreply@anthropic.com>，更新报告后回交 READY_FOR_MERGE、完整 HEAD、命令及退出码。合并和推送由总控负责。
```

## 补查验收：合入（总控 2026-12-12）

补查候选头 `93a704f`，只署 Haiku，只改文档，合入集成线。`official-assets-manifest.json` 收录 18 家运营商、103 条线路的官方素材网址；近铁京都线与橿原线共用 B 已由官方站页证实。京阪、阪急、阪神、东京 Metro、都营、JR 东日本未找到可直接用的文件，JR 西日本的记号在 PDF 里未拆出。W4-S2 第二段先用清单里已核实的文件，其余运营方由 W4-S2 在官网与 Commons 上补找，确实找不到的保留文字线名。
