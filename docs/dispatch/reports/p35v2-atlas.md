# Dispatch Report — P3.5-W4-S2 · Atlas 空栏隐藏、低缩放密度、官方徽标（第一段 + 第二段）

- **Status**: `READY_FOR_MERGE`（第一段 `6571427` 已由总控合并；本次回交第二段）
- **Branch**: `feat/p35v2-atlas`
- **Base Commit**: `5094a31345b80da6f20d49b4f75fd256abc85523`（= `integration/phase-3.5`）
- **Head Commit**: 见回执（第二段：检查点 `4ea1644` + 收尾提交；本报告随收尾提交）
- **Model Used**: Claude Opus 5.5（与派单一致）

对应 Morii 第二轮原话第 1 条（“没有的东西就不用写上来了”）与第 2 条前半（“地图缩小的时候感觉信息排列太密集了”）。第 2 条后半（官方线路图标、站号图标）属第二段。

## 1. Owned Paths Check

- 改动全部落在派单 ownedPaths 与总控批复范围内：`YES`
- `git diff --name-only 5094a31...HEAD`：
  - `apps/web/src/features/atlas/AtlasEncyclopedia.tsx`
  - `apps/web/src/features/atlas/atlas-messages.ts`
  - `apps/web/src/features/atlas/atlas-style.ts`
  - `apps/web/tests/atlas-encyclopedia.test.tsx`（总控 2026-12-12「第一段单测批复」：只改 5 条断言旧空栏的用例）
  - `apps/web/tests/p35v2-atlas.test.tsx`（新建，同批复）
  - `docs/dispatch/reports/p35v2-atlas.md`
- 没有改数据层、瓦片、引擎、URL 语义、契约、依赖、字体子集；没有新增文案，所以字体子集覆盖不受影响（`fonts:subset` 未运行）。

第二段（`6571427...HEAD`）改动范围，均在写区或总控批复范围内：
- `apps/web/public/official-symbols/**`（75 个 SVG、75 份 `.source.json`、`SOURCES.md`、局部 `biome.json` 与 `.gitattributes`）
- `apps/web/src/features/atlas/`：`AtlasEncyclopedia.tsx`、`AtlasMapView.tsx`、`atlas-messages.ts`、`atlas-style.ts`、`atlas.module.css`，新建 `official-symbols.ts`、`official-symbol-images.ts`
- `packages/ui-kit/src/components/` 新建 `LineSymbol.tsx`、`LineSymbol.module.css`、`StationNumberBadge.tsx`、`StationNumberBadge.module.css`；`packages/ui-kit/src/index.ts` 只加两条导出（已批）；新建 `packages/ui-kit/tests/official-symbols.test.tsx`（已批）
- `apps/web/tests/p35v2-atlas.test.tsx`、`apps/web/tests/atlas-encyclopedia.test.tsx`（一条“?”断言按批复改写）、新建 `apps/web/tests/e2e/p35v2-atlas.spec.ts`
- `docs/dispatch/reports/p35v2-atlas.md`

## 2. Milestones Completed

- [x] M1 空栏隐藏（站、复合体、线路条目）
- [x] M2 低缩放分层取舍
- [x] M3 单测、改前改后实拍、全套验收，提交第一段检查点
- [ ] 第二段：`packages/ui-kit/src/components/` 新建线路记号与站号徽标组件，地图线名标签与条目改用它们（等 W3-S1 与 D1 续做词）

### M1 空栏隐藏（`AtlasEncyclopedia.tsx`）

没有数据的行或段整行不渲染，不再用“未收录 / 未核实 / 未知”占一栏；有数据的行照常显示，数据来源标签（ProvenanceTag）和复合体“以下车站不属于…”的诚实说明保留。

| 条目 | 不再渲染（没有数据时） | 随之消失的标记 |
|---|---|---|
| 车站 | 站号“未核实” | `data-station-code="unknown"`（有站号时仍是 `data-station-code="HK-86"` 等） |
| 车站 | 停靠服务“未收录（不从所属线路推断…）”整段 | `data-services-unrecorded` |
| 车站 | 所属复合体“独立车站，不属于任何车站复合体。”整段 | `data-station-standalone` |
| 线路 | 营业里程“未知” | `data-operating-km="unknown"`（已知时仍是数值） |
| 线路 | “运行情报：无实时授权运行数据…”整段（从无数据；面板底部已写明不含实时运行） | `data-operational-status` |
| 线路 | 收录范围为“未收录”时 | — |
| 换乘 | 闸机类型“未核实”标签、步行“未知”、无障碍“未知”（三项各自判断，全空时整个小表不渲染） | 闸机标签 `data-gate="unknown"`；`li[data-gate-type]` 保留 |

`atlas-messages.ts` 删去不再使用的 `servicesUnrecorded` 文案（三语）。总控已批准上述 `data-*` 标记随空栏去掉；全部 E2E 中没有引用它们，单测中只有 `atlas-encyclopedia.test.tsx` 那 5 条（已按批复改）。

未在本段处理（记录在此）：
- 线路条目标题与“所属线路”里的 `LineBadge` 在没有站号前缀时显示“?”：现有 ui-kit 组件，派单不改，留第二段换成线路记号（总控批复同意）。
- 检索结果里的“不属于任何复合体”：这是区分归属的检索元信息，`exit-gate-1.spec.ts` 依赖 `data-membership`，不属于条目空栏，未改。

### M2 低缩放分层（`atlas-style.ts`）

两区都走已发布的 PMTiles，所以只用瓦片里已有的字段（`station_count`、`importance_rank`、`place_class` 等），不动数据层与瓦片。默认区域机位实测：1440×900 下关西约 z9.4、关东约 z10.6；390×844 下关西约 z7.9、关东约 z9.2。“主要枢纽”取站数 ≥3 的复合体（关西 8 个、关东 12 个，含 3D 枢纽）。

阈值集中在导出的 `ATLAS_LABEL_TIERS`，`atlasLabelsAt(zoom)` 用同一组阈值描述每个缩放级别该出现的标签种类：

| 标签 | 改前 | 改后 |
|---|---|---|
| 3D 枢纽名 | 始终，带运营商小标签 | 始终；运营商小标签 z12.5 起 |
| 复合体名（站数 ≥3） | z10 起，带运营商小标签 | z10 起只显示名称；小标签 z12.5 起 |
| 复合体名（2 站） | z10 起，带小标签 | z12 起；小标签 z12.5 起 |
| 线名标签 | z10 起，间距 320，避让 6 | z11 起，只显示线路代号；z13 起代号＋线名；间距 560→440→340（随缩放收紧），避让 14 |
| 站名 r1 / r2 / r3 | z9 / z11 / z13 | z10 / z12 / z13.5（复合体成员仍等 z15） |
| 站点圆点 r1 / r2 / r3 | z8 / z10 / z12 | z10 / z11 / z12.5（选中的站始终有高亮圆点） |
| 直通分界标记 | z10 | z11 |
| 底图地名 | z8 起全部 | z10 起只有城市，z11 起加町，z12.5 起全部；避让 8→12 |

效果：关西默认全图（以及两区的手机默认全图）只剩线路和 3D 枢纽徽标与名称，没有站点圆点和底图地名；关东默认全图只剩线路、新宿枢纽和 11 个主要复合体的名称，没有运营商小标签和线名。放大到梅田、新宿一带（约 z13.5）后，运营商小标签、全部站名和带线名的线路标签依次出现。everycitymap 的 “Metro / Ink” 只作取舍思路参考，未复用任何资产。

## 3. Verification Results (Real Runs Only)

首跑与复跑分开记录；超时与断言均未放宽。

| 命令（仓库根目录，除注明外） | 首跑 | 复跑 |
|---|---|---|
| `pnpm install --frozen-lockfile`（开工） | Exit 0 | — |
| `pnpm check`（开工基线） | Exit 0 | — |
| `pnpm test`（开工基线） | Exit 0，27/27 任务，web 250 项 | — |
| `pnpm install --frozen-lockfile`（恢复后，见第 6 节） | Exit 0 | — |
| `pnpm check --force`（不走 turbo 缓存） | Exit 0，14/14 任务，0 命中缓存 | Exit 0，14/14，0 命中缓存 |
| `pnpm test --force` | Exit 0，27/27 任务，0 命中缓存，共 1162 项（web 261 = 250 + 新建 11；5 条改写用例数不变） | Exit 0，27/27，0 命中缓存，共 1162 项 |
| `pnpm build --force` | Exit 0，14/14 任务，0 命中缓存 | Exit 0，14/14，0 命中缓存 |
| `pnpm test:e2e`（全量：chromium、chromium-software、firefox、webkit 四配置 + bundle） | Exit 0，153/153 通过（chromium 83、chromium-software 12、firefox 29、webkit 29），9.7 分钟，无 flaky | Exit 0，153/153 通过（各配置数同首跑），12.6 分钟，无 flaky；Playwright 提示 webkit `exit-gate-1.spec.ts` 为慢文件（5.2 分钟），未超时 |

开发中途另跑过一次带缓存的 `pnpm check / test / build`（Exit 0），之后又收紧了 r1 圆点与城市名阈值，所以不计入上表；上表两轮都是最终代码、不走缓存。

单测覆盖（`apps/web/tests/p35v2-atlas.test.tsx`，11 项）：
- 空栏：独立车站（无站号、无停靠、无复合体）只剩有数据的行；站号未核实时无站号行、有站号时保留；线路未知里程与运行情报段不渲染、已知里程保留；换乘未核实的闸机、步行、无障碍不渲染、已核实的闸机标签保留；全条目没有“未知 / 未核实 / 未收录”占位（三语）。
- 分层：用一个小型表达式解释器（覆盖样式用到的 `step / case / match / let / format …`）对真实样式求值：z9.4 只有枢纽名；z10.6 有主要复合体名、城市名，没有小标签、2 站复合体、线名、次要站名；z12.2 加 2 站复合体、线路代号、r2 站名；z13.6 加小标签（`京桥\n■ JR西日本  ■ 京阪`）、全部站名、带线名的线路标签；z8–z16 每 0.25 级，样式实际画出的标签种类与 `atlasLabelsAt` 完全一致；各图层 minzoom 取自 `ATLAS_LABEL_TIERS`。

实拍（PowerShell + Playwright，系统 Chrome；脚本与图片在执行者 scratchpad，未入库）：
- 关西、关东默认全图，梅田、新宿一带远 / 中 / 近三档，心斋桥、大阪两个车站条目，梅田复合体条目，御堂筋线条目；1440×900 与 390×844；浅色与深色。改前 48 张（基线 `5094a31` 构建）、改后 48 张，逐张打开核看。
- 心斋桥条目：只剩运营商、预览覆盖、所属线路，原红框里的“停靠服务：未收录”“所属复合体：独立车站”与“站号：未核实”都不再出现。大阪站条目：站号未核实与停靠服务未收录两栏消失，所属复合体“大阪·梅田”保留。梅田复合体与御堂筋线条目：营业里程等有数据的行保留，运行情报空段消失。

未测：
- 第二段内容（官方线路记号、站号徽标）未开始：按 2026-12-12 改后的 D1，等 W3-S1 官方素材清单与总控续做词。
- 新增的 `p35v2-atlas.spec.ts` E2E 没有新建：第一段的验收点由单测（DOM 与样式表达式求值）和实拍覆盖；按总控说明，本单新增 E2E 只需 Chromium，计划在第二段接入官方素材后，用它覆盖地图线名标签与条目徽标。
- 实拍没有覆盖 ja、en 两种界面语言（只拍了 zh-CN）；三语的空栏不渲染由单测覆盖。

## 4. Contract Requests

- None。

## 5. Open-Source & Honesty Self-Check

- [x] 没有提交密钥、`.env`、`data/raw/`
- [x] 没有编造站号、停靠、里程：没有数据的栏是“不显示”，不是猜一个值填进去
- [x] 只改表现：数据层、瓦片、URL、契约未动；随空栏消失的 `data-*` 标记经总控批准并已列明

## 6. 过程记录

- 2026-12-12 开工后发现单测文件不在写区，停下请示；总控批复见集成树 `docs/dispatch/phase-3.5/round-2/w4-s2-atlas.md`「第一段单测批复」。
- 额度到 95% 时按总控要求停在未提交的干净状态（没有半截编辑，未用共享 stash），重置后继续。
- 恢复时发现工作树根目录 `node_modules` 在暂停期间被清掉（源码改动不受影响），已用 `pnpm install --frozen-lockfile` 重装。执行窗口里列 `%LOCALAPPDATA%\ms-playwright` 只看到 `.links`，截图脚本也启动不了 Playwright 自带的 Chromium，所以改前改后两组实拍都改用系统 Chrome（改前组用同一浏览器重拍，保证可比）。但全量 E2E 照常找到了 Firefox 与 WebKit，四配置都实际运行；这多半是执行窗口沙箱里看到的目录和真实磁盘不一致，浏览器并没有被删。
- 一次 Bash 下的 `npx biome` 没解析到工作区 Biome，而是临时拉取了 npm 上同名的无关旧包；`git status` 确认没有改动任何文件，此后统一用 `pnpm exec biome`。

## 7. 第二段 · 官方线路记号、Commons 重画与站号徽标

依据：派单「第二段」第 4、5 条；README 的 D1（Morii 2026-12-12 改为直接使用官方素材）；Morii 2026-12-13 补充（官方文件缺位时用 Wikimedia Commons 上忠实重画官方样式的记号）；总控续做词与两次批复。起点 `6571427`。

### 7.1 写区外改动（总控已批）

- `packages/ui-kit/src/index.ts`：只加 `LineSymbol`、`StationNumberBadge` 两条导出语句，现有导出不动。
- 新建 `packages/ui-kit/tests/official-symbols.test.tsx`。
- 另在写区 `apps/web/public/official-symbols/` 内放了两份局部配置：`biome.json`（`root: false`，只对该目录关掉格式化和 lint，防止 Biome 改动官方文件）和 `.gitattributes`（`*.svg -text`，防止仓库的 `eol=lf` 把 9 个 CRLF 文件改掉）。根目录配置未动。

### 7.2 素材：逐家公司结果

优先级：官方文件 > Commons 忠实重画 > 现有样式回退。共 75 个文件、146,308 字节（加上出处 JSON 和 SOURCES.md，目录约 241 KB，远低于 5 MiB）。每个文件原样入库，旁边的 `.source.json` 记来源、作者、许可、下载时间、字节数、SHA-256；Commons 文件另与 Commons 记录的 SHA-1 逐一核对一致，入库后的 git blob 也逐个核对了 SHA-256。汇总见 `apps/web/public/official-symbols/SOURCES.md`。

| 运营方 | 线路数 | 结果 | 来源与许可 |
|---|---|---|---|
| 近铁 | 10 | 全部有记号 | **官方**：kintetsu.co.jp 的 `icon_line_a/b/c/d/f/g/h/j.svg`（8 个文件） |
| Osaka Metro | 9 | 全部 | Commons，TilmannR，公有领域 |
| JR 西日本 | 20 | 18 条有；特急直通系统（虚拟线路）、山阳新干线回退 | Commons `JRW kinki-*.svg`，SEASONposter，公有领域 |
| JR 东海 | 3 | 东海道本线 CA 有；东海道新干线（关西、关东两条）回退 | Commons `JR Central Tokaido Line.svg`，公有领域 |
| 阪急 | 10 | 京都、神户、宝冢 3 条有；7 条支线回退 | Commons `Number prefix Hankyu … line.svg`，Nkdt77-7，CC0 |
| 阪神 | 4 | 全部 | Commons `Number prefix Hanshin line.svg`，Nkdt77-7，CC0 |
| 京阪 | 7 | 全部 | KH 5 条：Commons `Number prefix Keihan lines.svg`，**CC BY 4.0**（Nkdt77-7 原作，ReneeWrites 矢量化）；京津线、石山坂本线：Commons 上京阪电气铁道的线路记号，公有领域 |
| 京都市营 | 2 | 全部 | Commons `Subway KyotoKarasuma.svg`（公有领域）、`Subway KyotoTozai.svg`（CC0），RailRider |
| 东京 Metro | 9 | 全部 | Commons `Logo of Tokyo Metro … Line.svg`，公有领域（标注 trademarked） |
| 都营 | 4 | 全部 | Commons `Toei … line symbol.svg`，TilmannR，公有领域 |
| JR 东日本 | 12 | 10 条有；八高线、东北新干线回退 | Commons `JR J? line symbol.svg`，公有领域 |
| 小田急 | 1 | 有 | Commons `Odakyu odawara.svg`，Hide1228，**CC BY-SA 4.0** |
| 京王 | 2 | 全部 | Commons `Number prefix Keio-line.svg`、`…Inokashira-line.svg`，Syohei Arai，公有领域 |
| 西武 | 2 | 全部 | Commons `SeibuShinjuku.svg`、`SeibuIkebukuro.svg`，Hide1228、Syohei Arai，**CC BY-SA 4.0** |
| 东急 | 2 | 全部 | Commons `Tokyu TY/DT line symbol.svg`，公有领域 |
| 京急 | 2 | 全部 | Commons `Number prefix Keikyū.svg`，公有领域 |
| 东武 | 2 | 全部 | Commons `Tobu … (TS)/(TJ) symbol.svg`，公有领域 |
| 京成 | 2 | 全部 | Commons `Number prefix Keisei.svg`，公有领域 |
| 南海 | — | 数据里没有南海线路，未入库 | — |

合计 103 条线路：90 条有记号（官方 10、Commons 80），13 条登记为回退。回退原因写在来源表 `LINE_SYMBOL_FALLBACKS` 和 SOURCES.md：新干线 4 条没有记号文件；JR 西日本特急直通系统是虚拟线路；八高线在数据里没有前缀，Commons 上也找不到；阪急 7 条支线在 Commons 只有干线的 HK 记号，支线用什么颜色无法从文件确认，所以不套用干线文件。

核看：75 个文件排成对照页，用 Chrome 渲染后逐个看过，外观与官方现场标识一致，没有明显走样的；扫描确认都没有脚本、事件属性、`<image>`/`foreignObject` 或外部引用。清单里只有整张路线图 PDF 的来源（JR 西日本、JR 东海、京都市营、都营）以及读取失败的来源（东京 Metro 403）都没有使用，也没有裁切或自绘。站号徽标：所有运营方都找不到单独的官方徽标文件。

### 7.3 来源表与组件

- `apps/web/src/features/atlas/official-symbols.ts`：线路 → 来源，按「官方 / Commons / 回退」三类登记。以后增加来源只需要改这张表、补文件，组件和地图都不用动。组件不区分来源，只接收“有记号文件”或“没有”两种状态。
- ui-kit `LineSymbol`：有记号文件时显示记号（加上编号和线名），没有时退回现有色条和代码框；没有前缀时只显示色条和线名，不再出现“?”和“未核实”。
- ui-kit `StationNumberBadge`：线路记号加编号（如近铁“[A] 01”）；拆不出编号或没有记号时显示核实过的站号文字；没有核实站号的站不渲染徽标。官方的叠加版式没有找到文字规定，现在的组合方式写在了组件注释里。
- `data-symbol-source` 的取值：`official` 表示“使用运营方样式的记号文件”（官方原件或 Commons 忠实重画），`fallback` 表示现有样式。

### 7.4 接线

- 条目：所属线路、直通运营里的线路按钮，以及线路条目的标题，都改用 `LineSymbol`；车站标题旁显示 `StationNumberBadge`，原来 miniFacts 里的站号行去掉（`data-station-code` 移到徽标容器上，取值不变）。
- 地图：线名标签图层加 `icon-image`（按 `primary_line_id` 查表）。有记号的线路在代号层只画记号，到全名层时在记号旁写线名；没有记号的线路照旧显示代号或“代号＋线名”。图片在 `styleimagemissing` 时注册：先放同尺寸的透明位图，SVG 在内存里补上宽高、栅格化为 44×44 后再用 `updateImage` 换上，文件本身不改。
- 署名：CC BY / CC BY-SA 的记号（京阪 KH、小田急、西武两条）在用到它们的条目底部显示“线路记号：Wikimedia Commons，作者，许可”，并链接到 Commons 文件页；地图右上角的出典控件追加 “Line symbols: Wikimedia Commons — 作者 (许可)”。Atlas 面板里的「数据状态」区在 `modules/AtlasModule.tsx`（W4-S1 写区），没有改动。
- 新文案只有 `symbolCredit` 三语一句。字体子集检查 `fonts:check` 通过（1797 个 CJK 码位全覆盖），所以没有运行 `fonts:subset`。回退原因用英文写在代码里，不进界面，也不占字体子集。

### 7.5 测试

- ui-kit `official-symbols.test.tsx`（7 项）：两个组件的官方模式和回退；不出现“?”和“未核实”；颜色过滤。
- web `p35v2-atlas.test.tsx`（第二段新增 9 项，共 20 项）：来源表每一行的文件与出处 JSON、SHA-256、许可、SOURCES.md 一致；优先级与回退登记；条目里的记号与站号徽标（近铁官方、阪急 Commons、无站号的站）；地图图标表达式与文字分层；署名出现与否。
- `atlas-encyclopedia.test.tsx`：第一段批过的那条线路条目用例里，原来断言“station number unverified”（即“?”），按批复改成“只显示线名、回退样式、没有‘?’”。
- E2E 新建 `p35v2-atlas.spec.ts`（Chromium，3 项）：地图上近铁记号图片已注册且有像素、已在线名标签上放置；近铁大阪难波（A01）的标题徽标和线路记号文件以 HTTP 200 加载并成功解码；JR 大阪没有徽标，JR 神户线用 Commons 记号，特急直通系统回退且没有“?”。

### 7.6 验收（第二段，最终代码）

首跑与复跑分开记录，都在最终代码上加 `--force`（不走 turbo 缓存），超时和断言都没有放宽。

| 命令（仓库根目录） | 首跑 | 复跑 |
|---|---|---|
| `pnpm check --force` | Exit 0，14/14，0 命中缓存 | Exit 0，14/14，0 命中缓存 |
| `pnpm test --force` | Exit 0，27/27，0 命中缓存，共 1180 项（web 272、ui-kit 38） | Exit 0，同首跑 |
| `pnpm build --force` | Exit 0，14/14，0 命中缓存 | Exit 0，14/14，0 命中缓存 |
| `pnpm test:e2e`（全量，chromium、chromium-software、firefox、webkit 四个配置） | Exit 0，157/157（chromium 87 含新增 4 项、chromium-software 12、firefox 29、webkit 29），13.1 分钟，没有 flaky | 按续做词只跑一次 |
| `pnpm --filter @senkiro/web run fonts:check` | Exit 0，1797 个 CJK 码位全覆盖 | — |

开发中途另跑过：`p35v2-atlas.spec.ts` 单独跑（Chromium，4/4）；中途检查点 `4ea1644` 提交前跑过一次带缓存的 `pnpm check`、`pnpm test`（Exit 0）。之后修了地图栅格化的一个问题（见 7.7），所以那一次不计入上表。

实拍（PowerShell + Playwright，系统 Chrome，生产构建）：关西、关东默认全图，梅田、新宿一带中、近两档，心斋桥、大阪、梅田复合体、御堂筋线、近铁大阪难波、近铁难波线、JR 新宿、都营大江户线新宿、京阪本线这些条目；1440×900 与 390×844；深浅两套，共 60 张，逐张看过。地图线名上出现了官方或 Commons 记号（JR 西日本 A/F/O/H/S、Osaka Metro T/Y/K/I/C、京阪 KH、阪急 HK、近铁 D、JR 东日本 JY/JC、东京 Metro、都营 E/S、京王 KO、西武 SS）；条目标题旁的徽标为“记号 + 编号”（如 `[JY] 17`、`(E) 27`、近铁 `[A] 01`）；没有站号的站（JR 大阪）没有徽标，回退的线路没有“?”。

### 7.7 未测与说明

- 素材授权：Commons 文件按其页面上标注的许可使用（公有领域、CC0、CC BY 4.0、CC BY-SA 4.0）。其中“trademarked”标注只涉及商标，许可本身不覆盖；本项目只把它们用作线路标识，这一点写在了 SOURCES.md 里。是否需要再向运营方确认，留给总控和 Morii 判断。
- 站号徽标的“记号 + 编号”组合方式：没有找到官方的叠加规定，现在是记号在左、编号在右，按 SENKIRO 的版式排；和各公司现场标识里编号写在记号内部的做法不完全相同。
- 阪急 7 条支线、新干线 4 条、JR 西日本特急直通系统、八高线共 13 条线回退，原因见 7.2。
- 地图栅格化问题：第一次实拍时，Osaka Metro、东京 Metro、都营这些根元素自带 `width`/`height` 的 SVG 在地图上是透明的。原因是插入尺寸时属性重复，解析失败。已改为用 DOMParser 设置尺寸（没有 viewBox 的按原宽高补上），并加了覆盖全部 75 个文件的单测和一条关东 E2E。修复后重拍了全部 60 张。
- Atlas 面板「数据状态」区（`modules/AtlasModule.tsx`，W4-S1 写区）没有加署名；署名放在条目底部和地图出典控件里。如果要在数据状态区也显示，需要 W4-S1 或 W5 接手。
- Route、Journey 等其他模块里的 `LineBadge` 没有换成新组件，按 README 第 5 步由 W5 接线。
- 实拍只拍了 zh-CN；ja、en 由单测覆盖（三语文案和署名格式）。
