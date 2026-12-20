# Phase 3.5 第二轮修订 · 计划与派单总览

> 2026-12-17 交接。原 15 单已合入，尚未发布。新窗口从[余项派单](remaining-work.md)和[可复制启动词](remaining-prompts.md)开始，以下为原计划。

| 项目 | 内容 |
|---|---|
| 来源 | [Morii 第二轮反馈原文与 10 张原图](../../mvp-revision/original-round-2.md)（2026-12-12，体验 `main@a489c20`） |
| 起点 | 集成线 `integration/phase-3.5`，派单提交见本目录首次提交 |
| 总控 | P3.5-Coord，最新交接见 [COORD-HANDOFF.md](COORD-HANDOFF.md) |
| 结构 | W3 调研（4 单，并行） → W4 实施（7 单，并行，部分分两段） → W5 全链接线与第二轮验收 → 发布 `main` |

## 1. 九条反馈怎么落地

| 反馈 | 判断 | 落到哪一单 |
|---|---|---|
| 1 没有的信息不要显示 | 站条目里“停靠服务：未收录”“所属复合体：独立车站”等空栏直接隐藏。顺带把全站“未收录/无数据”的栏一起梳理 | W4-S2 第一段 |
| 2 地图缩小太密；多用官方线路图标、站号图标 | 低缩放按级别取舍站名、运营商标签和线名。线路记号与站号徽标先调研官方规格和授权，再按裁定落地 | W3-S1 → W4-S2 第二段 |
| 3 R、J 也要半屏版本；所有模块都能在半屏和全屏之间切换 | 上一轮合并时总控保留了 P3.5 的“整页”，没有合入 Gemini 设计的“左栏加宽”，所以和最初的效果不一样。本轮把两种布局都做成正式模式，所有模块可切换 | W4-S1 |
| 4 路线规划和票价计算应是一体 | 去掉独立的“票价计算器”，一次输入同时出方案和票价，票价分项放进方案详情。顺带修英文原因句和内部 ID 外露 | W4-S3 |
| 5 录入改成先填起终点，再按实际区间筛出可能的线路，换乘分段选择 | 录入流程重做 | W4-S4 |
| 6 足迹改成全屏日本全境大地图，只保留按线路点亮，可跳关东/关西，完成度分层（全国/关东/东京都…） | 第一段用现有关西、关东数据做全屏大地图和分层完成度；第二段按调研结果补全国底图 | W4-S5（W3-S3 供第二段） |
| 7 纪念票模仿真实乘车券，按线路自动匹配公司样式 | 上一轮做成了原创模板，本轮按调研出的各公司真实版式重做，并按乘车区段的运营方自动选样式 | W3-S2 → W4-S6 |
| 8 车型建模太粗，考虑 Blender；外观判别特征表没意义 | 第一段删掉特征表；第二段用 Blender 脚本化建模替换程序化几何，先做一系试点 | W4-S7（W3-S4 供第二段） |
| 9 everycitymap.com 能否利用 | 总控已调研：它是付费的城市地图海报站，数据来自 OpenStreetMap，不提供瓦片、样式文件、API 或源码，条款只授权使用导出的图片，不转让底层数据、主题和代码。不接入；它的“Metro”“Ink”等画风可作 W4-S2 底图配色的参考 | 不单独立项 |

## 2. 待 Morii 决定的事项（括号内是总控建议的默认做法）

| 编号 | 事项 | 默认做法 | 影响 |
|---|---|---|---|
| D1 | 官方线路记号和站号徽标怎么用 | **2026-12-12 Morii 改为直接使用官方素材**（“这里是不存在纠纷的”）：W3-S1 做官方文件下载清单，W4-S2 第二段下载入库并记出处。原默认的“按规格自绘”作废 | W4-S2 第二段 |
| D2 | 仿真车票做到什么程度 | 版式、字段、字体气质、地纹、配色尽量贴近真实乘车券；保留“SAMPLE · 記念用 · 乗車不可”永久水印，不画条码、二维码、磁条，不用官方商标图形 | W4-S6 |
| D3 | 是否在本机安装 Blender | 安装 Blender（免费开源）。由执行者写 Python 脚本建模并导出 glb，模型可复现；平时构建不依赖 Blender | W4-S7 第二段 |
| D4 | 全国足迹地图的数据范围 | 底图和铁道线形覆盖全国；完成度分母只算有站点数据的关西、关东，其他地区先显示为灰色“未收录”，等 Phase 4 补数据 | W4-S5 第二段（W3-S3 已合入，Q1–Q5 已裁定：全国底图 N02-25 加 N03-2026 都道府县，新建 `packages/data-japan`，上限 25 MiB，常见八地方） |
| D5 | 半屏和全屏的默认值 | Atlas、Route、Journey 默认半屏，右上角按钮切全屏；足迹大地图默认全屏；模式写进 URL | W4-S1 |

**2026-12-12 Morii 裁定：D1–D5 全部按上表默认做法执行。** 各单里写“等裁定 D1–D4”的地方，裁定已定，只需等对应调研回交；总控核读调研后据此发续做启动词。

## 3. 各单一览（执行模型按工作量指定：调研用 Haiku；涉及美术和视觉的用 Claude Opus 5.5；纯逻辑和流程的用 Codex Sol，界面沿用现有样式；只有 3D 这类特别复杂的用 Codex GPT-6.3 Astra）

| 单号 | 内容 | 执行模型 | 工作树 / 分支 | 依赖 |
|---|---|---|---|---|
| [P3.5-W3-S1](w3-s1-symbols.md) | 官方线路记号与站号规格、授权调研 | Claude Haiku 5.5 | `p35v2-symbols` | 无 |
| [P3.5-W3-S2](w3-s2-tickets.md) | 各公司真实乘车券版式调研 | Claude Haiku 5.5 | `p35v2-ticket-research` | 无 |
| [P3.5-W3-S3](w3-s3-national.md) | 全国铁道底图与分层区域数据调研 | Claude Haiku 5.5 | `p35v2-national-research` | 无 |
| [P3.5-W3-S4](w3-s4-models.md) | Blender 建模管线与参考资料调研 | Claude Haiku 5.5 | `p35v2-model-research` | 无 |
| [P3.5-W4-S1](w4-s1-layout.md) | 半屏 / 全屏布局统一 | Claude Opus 5.5 | `p35v2-layout` | D5 |
| [P3.5-W4-S2](w4-s2-atlas.md) | Atlas 空栏隐藏、低缩放密度、官方徽标 | Claude Opus 5.5 | `p35v2-atlas` | 第二段等 W3-S1 与 D1 |
| [P3.5-W4-S3](w4-s3-route.md) | 路线规划与票价一体化 | Codex Sol | `p35v2-route` | 无 |
| [P3.5-W4-S4](w4-s4-entry.md) | 乘车录入重做（起终点 → 候选线路 → 分段） | Codex Sol | `p35v2-entry` | 无 |
| [P3.5-W4-S5](w4-s5-footprint.md) | 全屏足迹大地图与分层完成度 | Claude Opus 5.5 | `p35v2-footprint` | 第二段等 W3-S3 与 D4 |
| [P3.5-W4-S6](w4-s6-tickets.md) | 仿真乘车券与按运营方自动匹配 | Claude Opus 5.5 | `p35v2-tickets` | W3-S2 与 D2 |
| [P3.5-W4-S7](w4-s7-vehicles.md) | 去掉特征表；Blender 精模 | Codex GPT-6.3 Astra | `p35v2-vehicles` | 第二段等 W3-S4 与 D3 |
| [P3.5-W5-S1](w5-s1-symbols-wire.md) | 线路记号与站号徽标接线 | Claude Opus 5.5 | `p35v2-symbols-wire` | 无（2026-12-14 开工） |
| [P3.5-W5-S2](w5-s2-e2e-unify.md) | E2E 统一与稳定性 | Codex Sol | `p35v2-e2e-unify` | 无（2026-12-14 开工） |
| [P3.5-W5-S3](w5-s3-footprint-panes.md) | 足迹接入半屏 / 全屏 | Claude Opus 5.5（W4-S1 原窗口） | `p35v2-layout` | W4-S1 R1 合入 |
| [P3.5-W5-S4](w5-s4-exit.md) | 原话复核与发布前验收（三轮全绿） | Claude Opus 5.5 | `p35v2-exit` | W5-S1～S3 合入 |

工作树都在 `E:\Workteree\SENKIRO\<名称>`，分支为 `feat/<名称>`，由总控从本目录首次提交建好。空工作树可能被自动清理，执行者开工时若发现目录不在，可直接 `git -C "E:\SENKIRO\worktrees\integration-phase-3.5" worktree add "E:\Workteree\SENKIRO\<名称>" feat/<名称>` 自行挂出，不必请示。

## 4. 写区划分（W4 七单互不重叠）

| 单 | 独占写区 | 独占的既有 E2E |
|---|---|---|
| S1 布局 | `apps/web/src/shell/**`、`apps/web/src/app/**`（新增半屏/全屏参数）、`apps/web/src/modules/*.module.css`、`apps/web/src/modules/{AtlasModule,JourneyModule,ProfileModule}.tsx` 的布局外壳、`apps/web/src/i18n/{messages,journey-web}.ts`、`DESIGN.md` 布局章节 | `exit-gate-0.spec.ts`、`atlas-camera*.spec.ts`、`console-errors.ts` |
| S2 Atlas | `apps/web/src/features/atlas/**`（不含 `journey/**`）、`packages/ui-kit/src/components/` 下新建的线路记号与站号徽标组件 | `exit-gate-1.spec.ts`、`atlas.spec.ts` |
| S3 Route | `apps/web/src/features/route/**`、`apps/web/src/features/tickets-calc/**`、`apps/web/src/modules/RoutePage.tsx` | `route.spec.ts`、`exit-gate-2*.ts` |
| S4 录入 | `apps/web/src/features/journey/ride-entry-*`、`journey-messages.ts` 中录入相关文案 | `exit-gate-3.spec.ts`、`exit-gate-3-cases.ts` |
| S5 足迹 | `apps/web/src/features/atlas/journey/**`、`apps/web/src/features/journey/WebJourneyViews.tsx`、新建全国底图数据包（第二段） | 无（新建自己的用例） |
| S6 纪念票 | `packages/ticket-museum/**`、`apps/web/src/features/tickets-museum/**`；契约与本地库改动先请示（同 F1 的做法） | `exit-gate-3-data.spec.ts`、`museum-face.spec.ts` |
| S7 车型 | `packages/rolling-stock/**`、`apps/web/src/features/vehicles/**`、模型资产目录 | 无 |

**单测（`apps/web/tests/`，2026-12-12 补充）**：S1 `shell`、`search`、`mvpr-exit/navigation`、`mvpr-map/atlas-camera`、`phase0-followups`、`slots-integration`、`e2e-console-errors`；S2 `atlas*`、`tiles-plugin`；S3 `route-*`；S4 `mvpr-journey/**`、`mvpr-exit/ride-entry-wiring`、`ride-draft`；S5 `journey-vehicles/{atlas-journey,journey-flow}`；S6 `tickets-museum/**`；S7 `journey-vehicles/vehicles-catalog`、`mvpr-vehicles/**`。各包自己的 `packages/*/tests` 随包归属。

各单新增的 E2E 一律新建文件 `apps/web/tests/e2e/p35v2-<单名>.spec.ts`。`bundle.spec.ts` 归 W5；包体超预算时先请示。写区外的改动一律先停下请示。

## 5. 一步一步的流程

1. **第 0 步**：D1–D5 已于 2026-12-12 按默认做法裁定。
2. **第 1 步：同时开 9 个窗口。**
   - W3 四个调研窗口（Haiku），只写文档，各自 1–2 天内回交。
   - W4-S1、S3、S4 三单直接全程开工。
   - W4-S2、S5、S7 先做第一段（S2：空栏隐藏和密度；S5：用现有数据做全屏大地图和分层完成度；S7：删掉特征表），做完第一段停在检查点，等调研裁定。
   - W4-S6 等 W3-S2，不先开。
3. **第 2 步：调研回交，总控裁定。** 总控核读四份调研，连同 D1–D4 请 Morii 拍板，把裁定写进 S2、S5、S6、S7 的派单，发续做启动词。
4. **第 3 步：W4 回交，逐单验收合入。** 合入顺序：S1 → S3 → S4 → S5 → S2 → S6 → S7。每单合入后跑全仓检查、单测、构建和全量 E2E；不过就退回。
5. **第 4 步：W5 全链接线。** 把 S2 的线路记号与站号组件接进 Route、Journey，统一各单之间的 E2E，按本轮 9 条原话逐条实拍对照。
6. **第 5 步：发布。** 三轮四配置全量 E2E 全绿、两套机位实拍通过后，总控发布到 `main`，看板、dashboard、指令盘同步更新。

## 6. 本轮验收原则

- 第 4、5、7 条在第一轮就提过但只做了一半，本轮每单的验收写成可以逐条对照 Morii 原话的形式，W5 再按原话统一复核。
- 只改表现的单不得改数据层、引擎、URL 语义、`data-*` 与 ARIA 名称；需要改的先请示。
- 署名按实际执行者，每笔提交只加该模型自己的那一行；实际执行模型与派单不同时，按实际署名并在报告写明。


## 7. W5 拆单（总控 2026-12-14，Morii 指示“现在就开始，把任务都分配下去”）

W5 拆成四单，写区互不重叠：S1 记号接线与 S2 E2E 统一立即开工；S3 足迹窗格等 W4-S1 R1 合入后由原窗口续做；S4 原话复核与三轮全绿最后开。各单之间的边界写在各自派单的“不改”一栏。
