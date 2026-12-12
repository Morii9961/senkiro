# Dispatch Report — P3.5-W4-S2 · Atlas 空栏隐藏、低缩放密度（第一段检查点）

- **Status**: `READY_FOR_MERGE`（第一段；第二段官方徽标等 W3-S1 调研与 D1 续做词）
- **Branch**: `feat/p35v2-atlas`
- **Base Commit**: `5094a31345b80da6f20d49b4f75fd256abc85523`（= `integration/phase-3.5`）
- **Head Commit**: 见回执（本报告随检查点同一笔提交）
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

## 7. Resume Instructions（第二段）

- 等总控按 W3-S1 规格与 D1 发续做词后，在 `packages/ui-kit/src/components/` 新建线路记号、站号徽标组件（不改现有组件和 token），地图线名标签与条目线路列表改用线路记号，条目标题旁显示站号徽标；站号缺失不显示徽标。
