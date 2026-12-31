# SENKIRO 项目状态

## 第四阶段 · 2026-12-31 23:42

第四阶段共 56 单，已合入 45 单。Gemini 七款新车和两款返修已合入，东急 2020 与函馆 9600 仅收录初稿。大阪 323 系已接入，N700S 候选已合入，外观待终审。已停止派单。主分支仍为 a489c20。

[项目看板](dashboard.html) · [综合指令盘](workflow-atlas.html#phase4-dispatch) · [任务明细](../dispatch/phase-4/BOARD.md) · [总控复核记录](../dispatch/phase-4/lanes/codex/STATUS.md)

- **Gemini 车模**　七款新车、两款返修已合入。东急 2020 和函馆 9600 只有初稿。Y500 与阪神 1000 的中景模型仍有切线警告。
- **大阪环状线**　全环和梅田区间已接入 323 系。大阪站厅已补光，双向共 38 次到站及退出地图已复验。内环大正缺站台面，暂不开门。横滨仍待接车。
- **N700S 新干线**　16 辆原车和 32 件分级模型已合入候选。尾灯偏弱，量产车驾驶室和转向架细节未核实，待外观终审。

车模实包 717 项、实景运行 419 项、网页实景 44 项通过。检查 28 项通过。整仓单元测试未运行。浏览器分组结果见复核记录。

## 历史交接记录 · 第三阶段半

以下为当时的进度、派单与测试结果。


**交接入口**　[Wave 6 三单启动词（Gemini 4 Neon）](../dispatch/phase-3.5/round-2/remaining-prompts.md) · [Wave 6 派单、写区和验收](../dispatch/phase-3.5/round-2/remaining-work.md) · [离线 dashboard](dashboard.html)

**2026-12-17 统一总控接管（Gemini 4 Neon）**：原 W5-S4 复核留下的 `E1–E12` 编号已统一重命名为 **Wave 6（`P3.5-W6-S1` ～ `P3.5-W6-S7`）**。`W6-S1`～`W6-S4`（原 E3、E4/E10、E7、E1）均已合入；当前立即并行开窗 **`W6-S5`（站名）、`W6-S6`（车辆筛选）、`W6-S7`（英日文控件）** 三单交 **Gemini 4 Neon** 收尾。其余 `E5 / E12 / E9 / E2 / WK` 延期归档，独立三轮终验并入双线汇合后的 **SENKIRO 3D v2 终验（`P3.5-3D-V2-W4`）**。下表 15 单统计原计划（W3–W5），后接 Wave 6 七单。

快照 2026-12-20T11:15:00+08:00 · 协议 1.1 · 项目 ID `senkiro.main` · 统一总控 P3.5-Coord（Gemini 4 Neon） · [第二轮总控交接](../dispatch/phase-3.5/round-2/COORD-HANDOFF.md) · [署名更正与新旧 SHA](../dispatch/mvp-revision/commit-attribution.md)

**Phase 3.5 第二轮原定 15 单（W3–W5）及 Wave 6 前四单（`W6-S1`～`W6-S4`）均已合入集成线，尚未发布到 `main`。** 最新集成复验 1,283 项单测通过，四配置全量 325 过、2 项按需截图跳过，耗时 52.6 分钟。参见[9 条原话与原图](../dispatch/mvp-revision/original-round-2.md)、[总控裁定](../dispatch/phase-3.5/round-2/w5-s4-exit.md#总控复核与裁定2026-12-16)和[W6-S3/S4 验收](../dispatch/phase-3.5/round-2/e1-e7-followup.md)。

**第一轮 19 个单元于 2026-12-09 发布到 `main@a489c20`。** 包括原定 9 单（Exit Gate 3.5）、F1–F3、Exhibition Timetable UI 重构和 R1–R6。参见[第一轮派单与验收记录](../dispatch/phase-3.5/README.md)、[署名规则](../dispatch/HANDOFF_PROTOCOL.md)和[历史提交对照表](../dispatch/mvp-revision/commit-sha-map.csv)。

<!-- R2-BOARD:BEGIN（由 project-status.json 生成，勿手改） -->
**第二轮会话状态**（更新于 2026-12-20 11:15）：共 15 单 · 已合入 15

| 单号 / 会话 | 内容 | 执行模型 | 状态 | 最近一次回执 | 下一步 |
| --- | --- | --- | --- | --- | --- |
| [P3.5-W3-S1](../dispatch/phase-3.5/round-2/w3-s1-symbols.md) | 官方线路记号与站号规格、授权调研 | Claude Haiku 5.5 | **已合入** | 补查合入（18 家、103 条官方素材网址） | 无 |
| [P3.5-W3-S2](../dispatch/phase-3.5/round-2/w3-s2-tickets.md) | 各公司真实乘车券版式调研 | Claude Haiku 5.5 | **已合入** | 补查合入（八家与连络券真实票面） | 无 |
| [P3.5-W3-S3](../dispatch/phase-3.5/round-2/w3-s3-national.md) | 全国铁道底图与分层区域数据调研 | Claude Haiku 5.5 | **已合入** | 合入 0fe712e；Q1–Q5 已裁定 | 无 |
| [P3.5-W3-S4](../dispatch/phase-3.5/round-2/w3-s4-models.md) | Blender 建模管线与参考资料调研 | Claude Haiku 5.5 | **已合入** | 合入；试点京阪 8000，Draco；多余的复跑会话已由总控停止 | 无 |
| [P3.5-W4-S1](../dispatch/phase-3.5/round-2/w4-s1-layout.md) | 半屏 / 全屏布局统一 | Claude Opus 5.5（重做） | **已合入** | R1 93b6eee 合入（691977d）；WebKit 10/10，全量 194 过 | 无 |
| [P3.5-W4-S2](../dispatch/phase-3.5/round-2/w4-s2-atlas.md) | Atlas 空栏隐藏、低缩放密度、官方徽标 | Claude Opus 5.5 | **已合入** | 第二段 71669c7 合入（f446d4e）；103 条线路 90 条有记号 | 无 |
| [P3.5-W4-S3](../dispatch/phase-3.5/round-2/w4-s3-route.md) | 路线规划与票价一体化 | Codex Sol | **已合入** | 合入 b5a55e1（d7aa3ee）；E2E 171 过，WebKit 京都偶发 1 条另立待修 | 无 |
| [P3.5-W4-S4](../dispatch/phase-3.5/round-2/w4-s4-entry.md) | 乘车录入重做 | Codex Sol | **已合入** | 合入 b66138d（c6fa24e）；check/test/build 0，全量 E2E 158/158 首跑 | 无 |
| [P3.5-W4-S5](../dispatch/phase-3.5/round-2/w4-s5-footprint.md) | 全屏足迹大地图与分层完成度 | Claude Opus 5.5 | **已合入** | 第三段 2c05558 合入（8384902）；关东 478/482 站有都县 | 无 |
| [P3.5-W4-S6](../dispatch/phase-3.5/round-2/w4-s6-tickets.md) | 仿真乘车券与按运营方自动匹配 | Claude Opus 5.5 | **已合入** | 合入 40f9e7d + 0202ede；全量 E2E 164 过 2 跳过 | 无 |
| [P3.5-W4-S7](../dispatch/phase-3.5/round-2/w4-s7-vehicles.md) | 去掉特征表；Blender 精模 | Codex GPT-6.3 Astra | **已合入** | 六系精模 0a9595c 合入（b229406）；GLB 合计 798,516 B | 无 |
| [P3.5-W5-S1](../dispatch/phase-3.5/round-2/w5-s1-symbols-wire.md) | 线路记号与站号徽标接线 | Claude Opus 5.5 | **已合入** | 5c44302 合入（3fcd223）；录入补交 b3439fb 合入（bbb1ee5）；全量 200 过 | 无 |
| [P3.5-W5-S2](../dispatch/phase-3.5/round-2/w5-s2-e2e-unify.md) | E2E 统一与稳定性 | Codex Sol | **已合入** | 5cf5e37 合入（f869acb），两轮及集成复验各 296 过、2 按需跳过 | W5-S4 已完成独立三轮 |
| [P3.5-W5-S3](../dispatch/phase-3.5/round-2/w5-s3-footprint-panes.md) | 足迹接入半屏 / 全屏 | Claude Opus 5.5（W4-S1 原窗口） | **已合入** | a246be9 合入（cee6b14）；全量 199 过 | 按钮位移已随 W5-S4 修正 |
| [P3.5-W5-S4](../dispatch/phase-3.5/round-2/w5-s4-exit.md) | 原话复核与发布前验收 | Claude Opus 5.5 | **已合入** | b03b9d5 合入（2860249），三轮及集成复验各 302 过、2 按需跳过 | 见余项派单，冻结候选后重验三轮 |
| [P3.5-W6-S1](../dispatch/phase-3.5/round-2/w5-s4-exit.md) | Route 方案出处溯源（原 E3） | Codex Sol | **已合入** | 58d65ba 合入（242b8ec），305 过、2 按需跳过，耗时 29.9 分钟 | 无，未测外部站点连通性 |
| [P3.5-W6-S2](../dispatch/phase-3.5/round-2/w5-s4-exit.md) | 关东标签避让与手机抽屉（原 E4、E10） | Claude Opus 5.5 → Codex Sol | **已合入** | a7b6abe 合入 da81cdb，82b4f0f 补修合入 b2a2a51，四配置 313 过、2 按需跳过 | 无，发布前随双线终验复核 |
| [P3.5-W6-S3](../dispatch/phase-3.5/round-2/e1-e7-followup.md) | 实乘车型确认与三语许可（原 E7） | Codex Sol | **已合入** | 4b4e478 合入 d3141d0，复验 321 过、2 按需跳过 | 无，最终门控统一观察 |
| [P3.5-W6-S4](../dispatch/phase-3.5/round-2/e1-e7-followup.md) | 跨段连络纪念票与覆盖快照（原 E1） | Codex Sol | **已合入** | 82d0249 合入 a0c7f00，单测复验 1,283 过，四配置 325 过、2 按需跳过 | 无，保留覆盖日志 |
| [P3.5-W6-S5](../dispatch/phase-3.5/round-2/remaining-work.md#w6-s5-单段票详情先显示站名) | 单段票详情先显示站名（原 E6） | Gemini 4 Neon | **已合入** | 3d2ac86 合入 10e0ebe（fonts 100%、check 15/15、票面单测 15/15、四端票面 E2E 20/20、18 截图零溢出） | 无，全仓全量回归留待双线终验 |
| [P3.5-W6-S6](../dispatch/phase-3.5/round-2/remaining-work.md#w6-s6-车辆筛选范围说明) | 车辆筛选范围说明（原 E11） | Gemini 4 Neon | **已合入** | 7f5df4f 合入 bbbf326（fonts 100%、check 15/15、车辆单测 17/17、四端车辆 E2E 35/35、14 截图零溢出） | 无，全仓全量回归留待双线终验 |
| [P3.5-W6-S7](../dispatch/phase-3.5/round-2/remaining-work.md#w6-s7-英日文控件与服务名) | 英日文控件与服务名（原 E8） | Gemini 4 Neon | **已合入** | 7d32f28 合入 41e7588（封板全仓 15 包 1,291 单测与 build 全绿；四端 E2E 31/31、52 截图零溢出） | Wave 6 全部 7/7 封板，待双线合流终验 |
| Blender 安装 | 安装 Blender 4.5 LTS | Claude Haiku 5.5（总控小会话） | **已合入** | Blender 5.3.1 已装好并核对（E:\Program Files\Blender Foundation\Blender 5.3） | 无 |
<!-- R2-BOARD:END -->

| 单元 | 内容 | 执行者 | 状态 |
| --- | --- | --- | --- |
| [P3.5-W0-S1](../dispatch/phase-3.5/p3.5-w0-s1-facts.md) | 车站与服务事实 | Codex | **已合入 2e0f089** |
| [P3.5-W0-S2](../dispatch/phase-3.5/p3.5-w0-s2-references.md) | 票样、照片与官方素材 | Codex | **已合入 f0f5632** |
| [P3.5-W0-S3](../dispatch/phase-3.5/p3.5-w0-s3-station3d.md) | 站内 3D 帧率与全屏 | Codex Sol | **已合入 6c7224d** |
| [P3.5-W1-S1](../dispatch/phase-3.5/p3.5-w1-s1-map.md) | Atlas 地图与复合体 | Claude → Gemini 4 Neon | **已合入 b413d4d** |
| [P3.5-W1-S2](../dispatch/phase-3.5/p3.5-w1-s2-route.md) | 地图选两端与票价分项 | Codex | **已合入 e7e3c5f** |
| [P3.5-W1-S3](../dispatch/phase-3.5/p3.5-w1-s3-journey.md) | 从上下车站录入乘车 | Codex | **已合入 1adb02d** |
| [P3.5-W1-S4](../dispatch/phase-3.5/p3.5-w1-s4-museum.md) | 票种、票面与纪念票收藏 | Claude → Gemini 4 Neon | **已合入 d9afcee** |
| [P3.5-W1-S5](../dispatch/phase-3.5/p3.5-w1-s5-vehicles.md) | 车型识别与实拍图鉴 | Claude → Gemini 4 Neon | **已合入 9f6358c** |
| [P3.5-W2](../dispatch/phase-3.5/p3.5-w2-exit.md) | 全链接线与 Exit Gate 3.5 | Claude | **已合入 2e6784b** |
| [P3.5-F1](../dispatch/phase-3.5/p3.5-f1-museum-face.md) | 票册券面持久化 | Gemini 4 Neon | **已合入 dc2089b** |
| [P3.5-F2](../dispatch/phase-3.5/p3.5-f2-entry-type.md) | 录入起点类型可选 | Gemini 4 Neon | **已合入 ffde4a4** |
| [P3.5-F3](../dispatch/phase-3.5/p3.5-f3-atlas-camera.md) | Atlas 镜位恢复与站条目跳转 | Gemini 4 Neon | **已合入 debe329** |
| [P3.5-UI](../dispatch/phase-3.5/p3.5-ui-merge.md) | Exhibition Timetable UI 重构合入 | Gemini 设计 · 总控合并 | **已合入 bf9f3ad** |
| [P3.5-R1](../dispatch/phase-3.5/p3.5-r1-fonts.md) | 字体加载与包体 | Gemini 4 Neon | **已合入 59bfe24** |
| [P3.5-R2](../dispatch/phase-3.5/p3.5-r2-camera-edge.md) | 镜位恢复的换选边界 | Gemini 4 Neon | **已合入 86aea8e** |
| [P3.5-R3](../dispatch/phase-3.5/p3.5-r3-design-refine.md) | 新界面设计收尾 | Gemini 4 Neon | **已合入 8a2863e** |
| [P3.5-R4](../dispatch/phase-3.5/p3.5-r4-stability.md) | 测试稳定性与平面图圆角 | Gemini → Claude | **已合入 7bea6bb** |
| [P3.5-R5](../dispatch/phase-3.5/p3.5-r5-font-subset.md) | 中文字体瘦身 | Gemini 4 Neon | **已合入 7ee4bf7** |
| [P3.5-R6](../dispatch/phase-3.5/p3.5-r6-municipal-timeout.md) | 行政区几何单测冷启动超时 | Claude | **已合入 1808808** |

**Phase 3.5 经过。**
- **Exit Gate 3.5（2026-12-06，`main@1cd9458`）**：13 项原始反馈 11 项通过，#9 录入、#10 票面有条件通过；单测 1127 项，全量 E2E 144/144。[判定](../dispatch/phase-3.5/README.md#2026-12-06--w2-合入exit-gate-35判定)
- **后续 F1–F3**：票册券面持久化（契约 v1.1、SQLite v2 迁移、三种备份兼容 v1），录入起点可选，Atlas 从整页返回时恢复镜位。#10 的条件由 F1 满足。
- **UI 重构**：Gemini 的 `redesign/final` 先接到新历史，再由总控合入（`bf9f3ad`），合并时整理出问题清单 A1–A9、B1–B8、C1。[合入与问题清单](../dispatch/phase-3.5/p3.5-ui-merge.md)
- **修复单 R1–R6**：Firefox 字体中止与包体（R1）、镜位换选边界（R2）、新界面设计收尾（R3，第一轮因 WebKit 回归退回）、测试稳定性与平面图圆角（R4，Gemini 额度用尽后由 Claude 接手）、中文字体从 26.07 MiB 降到 2.82 MiB（R5）、行政区几何单测冷启动超时（R6）。问题清单全部关闭。
- **发布前验证**：四配置全量 E2E 三轮 153/153，站内 Hub WebKit 重复 30/30，强制单测四次 1151/1151，两套机位实拍 44 + 64 张无问题。

**Phase 3 已收官，Exit Gate 3 八项通过。** 正式 Web 已接通关西 Route、Journey、Atlas 点亮、车辆图鉴与 Ticket Museum。W2 合入 `a4166e5`，总控文档 1/1，工程 5/5。全仓单测 1037/1037，四配置 E2E 143/143，静态入口 181.6 KiB gzip。[总控八项判定](../dispatch/phase-3/README.md#exit-gate-3-总控验收2026-12-04)

[项目 dashboard](dashboard.html) 的逐包测试表仍是 Phase 3 收官时的 1037 项，当前全仓为 1151 项。[総合指令盤](workflow-atlas.html#current-dispatch) 顶部显示当前调度轨道，下方是 Lab 至 P3.5 的交互回放。

## Phase 2 历史验收

**Phase 2 开局。** 主控发布 [docs/03-phase2-route-fare-spec.md](../03-phase2-route-fare-spec.md)：冻结 `RouteQuery / RouteItinerary / ItineraryFare / HubTransferProfile` 与 Worker 协议（契约增补登记于 [01-domain-contract §7.3](../01-domain-contract-v1.0.md)），定下数据源与许可矩阵（关西六家无公开 GTFS，仓库内只有官方标准所要时分 + 发车间隔的 `frequency` 精度；京都市营地铁 ODPT GTFS 许可待核）、换乘预留估算规则、关西运价覆盖边界、方案卡 ↔ 站内 3D 深链与 Exit Gate 2。Phase 2 拆为 7 个单元：`P2-W0`（契约）与 `P2-D1`（营业キロ等数据）可立即开工，`P2-W0` 合入后放行 `P2-S1 / S2 / S3`，最后 `P2-W2` 收官。派单总览见 [Phase 2 README](../dispatch/phase-2/README.md)。**`P2-W0` 已合入（`76fd655`）**：主控对照规范 §2 逐文件核对后 `TURBO_FORCE=true` 复跑，Biome 346 文件 0 错 0 警，10 个项目 typecheck / build 通过，全仓 619/619（+75）。合入记录见 [README §6.1](../dispatch/phase-2/README.md)。**随后合入 `P2-S1` 路由引擎（`ca83558`）、`P2-D1` M1 营业キロ（`3a58591`，315/359，44 个 Osaka Metro 区段经批准留空）与 `P2-S2` CR-01 契约（`c9f4f67`）**：主控 `TURBO_FORCE=true` 复跑，Biome 376 文件 0 错 0 警，11 个项目 typecheck / build 通过，全仓 692/692，`data:build` 可复现，路由基准单站 p95 1.37 ms、商圈 p95 12.28 ms（[README §6.6](../dispatch/phase-2/README.md)）。**`P2-S3` Route / Tickets UI 已合入（`bd9526c`）**：复跑 Biome 399 文件 0 错 0 警、11 个项目通过、全仓 738/738、Playwright 91/91（四种浏览器配置）（[README §6.7](../dispatch/phase-2/README.md)）。**`P2-S2` 关西运价已合入（`19e738e`）**与 **Osaka Metro 兜底补丁（`cb88a69`）**、**`P2-S1` M4 直通边界交接（`9976cce`）**：全仓 921/921（[README §6.8 / §6.10 / §6.11](../dispatch/phase-2/README.md)）。**`P2-D1` M2 / M3（`d163027`）与 M3.1 联调补丁（`0d15691`）全部合入**：98 条服务模式、79 条 `ServiceFrequency`（含四组双站实体直通边界、70 处单行时刻常规停站偏移归一化、6 条东海道新干线京都—新大阪双向频率）、3 个商圈与隔离的 `@senkiro/data-kansai/route` 子路径、310 站官方三语、关东拆出合成运价来源与 `SENKIRO_RAW_DIR` 解耦，`TURBO_FORCE=true` 复跑 Biome 421 文件 0 错 0 警、11 个项目通过、全仓 **940/940**（`data-kansai` 66/66、`data-pipeline` 9/9），`data:build` 既有 16 项产物零变化；主控真实数据探针验证 `osaka-umeda` → `kyoto-shijo` / `kyoto-station` 各返回 12 条方案且均覆盖 JR 新快速、阪急、京阪、东海道新干线四类方案；经 Morii 确认授权，跨模型主控已对照各社公开运賃・料金表独立复核 12 条黄金运价用例（12/12 一致）（[README §6.13](../dispatch/phase-2/README.md)）。**支线 `OPS-VIZ`（[SENKIRO 総合指令盤](./workflow-atlas.html)）Round 2 已合入（`b6a2259`）**：离线 `file://` 单页完整呈现 22 单元 CTC 多轨运行图、45° 渡线、信号灯柱、测试遥测自动回放、联动锁闭表与短 SHA 行路卡，经主控复核 356 个 Git 对象与 11 张截图通过（[README §6.14](../dispatch/phase-2/README.md)）。**Phase 2 收官单元 `P2-W2` 已合入（`6734e52`），Exit Gate 2 八项全通过**：真实关西路由与运价接入 Web Worker、`itineraryToRideDrafts` 纯函数交付、OPFS 跨标签页预期占用日志静默，主控在 `6734e52` 清缓存复跑 Biome 429 文件 0 错 0 警、11/11 编译通过、Vitest **947/947**（88 测试文件，含 `@senkiro/web` 167、`@senkiro/local-db` 30）、`route-engine` 基准（63.86 ms / 单站 p95 2.40 ms / 商圈 p95 57.21 ms）、`data:build` 16 项产物零漂移、Playwright 四浏览器 **126/126**（含 Exit Gate 2 **34/34**，入口 + 静态依赖 **180.0 kB gzip**，24 张深浅色截图目视通过），[README §6.15–6.17](../dispatch/phase-2/README.md) 逐项判定通过并撰写 [Phase 3 总控交接书](../dispatch/phase-3/P3-COORD-HANDOFF.md)。

## 里程碑

| ID | 事项 | 状态 | 证据 | 人工验收 |
| --- | --- | --- | --- | --- |
| `project_setup` | 立项与 Master Plan v1.0（Gate 0 D-01～D-05 决策锁定） | 完成 | 仓库证据（`main@e3cba60`） | 不需要 |
| `lab_a_archive` | Lab A 归档：`lab/a-tokyo-atlas-fare@9790e55`（执行：Gemini，Morii 2026-12-13 确认） | 完成 | 仓库证据 + 自报告 | 已收口归档 |
| `lab_b_archive` | Lab B 归档：`lab/b-umeda-3d@b2ed773` | 完成 | 仓库证据 + 自报告（保留 `umeda-*` 未动） | 已收口归档 |
| `lab_c_archive` | Lab C 归档：`lab/c-shinjuku-3d@19b2daa` | 完成 | 仓库证据 + 自报告 | 已收口归档 |
| `lab_scores` | 三原型归档评审（`docs/lab-reports/scores.md`） | 完成 | 仓库证据 | 不需要 |
| `exit_gate_0` | Exit Gate 0：Phase 0 全部五分支合入 `main@0f7b764`（307/307 单测 + 10/10 E2E） | 完成 | 主控复跑验证 | 已验收 |
| `p1_coord_spec_dispatch` | Phase 1 Wave 0 (`P1-Coord`)：冻结关西 ID / PMTiles / 许可规范并发布 Wave 1/2 派单体系 | 完成 | `docs/02-phase1-atlas-spec.md` + `docs/dispatch/phase-1/README.md` | 不需要 |
| `p1_s1_data_kansai` | Wave 1 (`P1-S1`)：`data-pipeline` + `data-kansai`（8 社 + `.pmtiles` + 关东预览） | 完成（`0f1e70e`） | 主控复跑 384/384 + 数据重建逐字节一致；[报告](../dispatch/reports/p1-s1-data-kansai.md) | 已验收（数据导出抽查） |
| `p1_s2_atlas_ui` | Wave 1 (`P1-S2`)：`SENKIRO Atlas` MapLibre UI + `ui-kit/base.css` 与 Web 修复 | 完成（`82ea02a`） | 主控复跑 364/364 + 20/20 E2E；[报告](../dispatch/reports/p1-s2-atlas-ui.md) | 已验收（E2E 截图目视） |
| `p1_s3_station_kyoto` | Wave 1 (`P1-S3`)：京都四社复合体 3D/2D 数据包 + Worker/Engine 加固 + 统一风格 | **完成**（`8d94f82`） | 主控复跑 486/486 + 20/20 E2E；[报告](../dispatch/reports/p1-s3-station-kyoto.md)；[第三轮指南](../dispatch/phase-1/p1-s3-sol-round3-guide.md)；[风格定稿](../design/station-style-v1.md) | Morii 退回第二轮；第三轮经 Opus 验收与主控截图目视 |
| `p1_w2_exit_gate_1` | Wave 2 (`P1-W2`)：跨包接线、京都激活、防误并说明三语与 Exit Gate 1 多浏览器 E2E | **完成**（`ac29690`） | 主控复跑 544/544 + E2E 85/85；[报告](../dispatch/reports/p1-w2-exit-gate.md) | 已验收（截图目视） |
| `p1_s4_station_polish` | Wave 2 (`P1-S4`)：三枢纽站内事实核查、R1 乘客命名、`isKyoto` 收口与 3D/2D 收尾 | **完成**（`30a63d9`） | 主控复跑 503/503 + 20/20 E2E，`SkId` 与接口零变化；[报告](../dispatch/reports/p1-s4-station-polish.md) | 已验收（截图目视） |
| `exit_gate_1` | Exit Gate 1：Phase 1 全部单元合入，`integration/phase-1` 以 `--no-ff` 并入 `main` | **完成** | [README §5.7](../dispatch/phase-1/README.md) 逐项判定 | 已验收 |
| `p2_coord_spec_dispatch` | Phase 2 Wave 0 (`P2-Coord`)：规范 03 冻结契约 / Worker 协议 / 许可矩阵 / 运价边界 / 深链，发布 6 份派单书 | **完成** | [规范](../03-phase2-route-fare-spec.md) + [README](../dispatch/phase-2/README.md) | 不需要 |
| `p2_w0_contracts` | Wave 0 (`P2-W0`)：Phase 2 契约代码 + `station-3d/route` 子路径 | **完成**（`76fd655`） | 主控复跑 619/619；[报告](../dispatch/reports/p2-w0-contracts.md) | 不需要 |
| `p2_d1_kansai_data` | Wave 0→1 (`P2-D1`)：营业キロ、发车间隔、商圈、站名三语 | **完成**（`3a58591` / `d163027` / `0d15691`） | 主控复跑 940/940（`data-kansai` 66/66、`data-pipeline` 9/9）+ `data:build` 不变 + 四类方案探针通过；[报告](../dispatch/reports/p2-d1-kansai-data.md) | 已验收（真实数据联调探针） |
| `p2_s1_route_engine` | Wave 1 (`P2-S1`)：route-engine | **完成**（`ca83558`；M4 `9976cce`） | 主控复跑 920/920（`route-engine` 47/47）+ 基准；[报告](../dispatch/reports/p2-s1-route-engine.md) | 不需要 |
| `p2_s3_route_ui` | Wave 1 (`P2-S3`)：Route / Tickets UI 与站内换乘预览 | **完成**（`bd9526c`） | 主控复跑 738/738 + E2E 91/91 + 截图目视；[报告](../dispatch/reports/p2-s3-route-ui.md) | 已验收（截图目视） |
| `p2_s2_kansai_fares` | Wave 1 (`P2-S2`)：关西运价规则包、座席附加费、方案运价、黄金对账 | **完成**（`19e738e`；补丁 `cb88a69`） | 主控复跑 921/921（`fare-engine` 221/221）；[报告](../dispatch/reports/p2-s2-kansai-fares.md) | 已验收（经授权由跨模型主控独立抽查 12 例官方金额一致） |
| `ops_workflow_atlas` | 支线 (`OPS-VIZ`)：SENKIRO 総合指令盤全周期多轨运行图与锁闭表 | **完成**（`b6a2259`） | 主控复跑 `build-atlas --check` + 离线 Chromium 验收 + 11 张截图目视；[指令盤](./workflow-atlas.html) · [报告](../dispatch/reports/ops-workflow-atlas.md) | 已验收（R2 截图目视） |
| `exit_gate_2` | Exit Gate 2（`P2-W2`） | **完成**（`6734e52`） | 主控复跑 947/947 + 四浏览器 E2E 126/126 + 24 张截图目视；[README §6.16](../dispatch/phase-2/README.md) · [报告](../dispatch/reports/p2-w2-exit-gate.md) | 已验收（截图目视 + 黄金运价独立抽查） |
| `p3_coord_spec_dispatch` | 规范 04、五份派单及三件套 | **已发布** | [Wave 0](../dispatch/phase-3/README.md) | 无需 |
| `p3_w0_contracts` | W0 契约与关西统计边界 | **已合入**（`475cb2b`） | [交接报告](../dispatch/reports/p3-w0-contracts.md) · 主控 956/956 单测、重建无差异 | 无需 |
| `p3_s1_sqlite_journey` | S1 同构 SQLite 制霸与备份 | **已合入**（`8a8341d`） | [交接报告](../dispatch/reports/p3-sqlite-journey.md) · 全仓 976/976，Chromium 既有探针 3/3 | 无需 |
| `p3_s2_ticket_museum` | S2 纪念票、海报及导出守卫 | **已合入**（`7c1718e`） | [报告](../dispatch/reports/p3-ticket-museum.md) · 全仓 1012/1012、三浏览器与成品扫测 | 无需 |
| `p3_s3_journey_vehicles` | S3 Journey、Atlas 点亮及车辆图鉴 | **已合入**（`1155a52`） | [报告](../dispatch/reports/p3-journey-vehicles.md) · 全仓 1037/1037、38 张截图 | 无需 |
| `exit_gate_3` | W2 正式接线与 Web MVP | **通过**（`a4166e5`） | [W2 实测报告](../dispatch/reports/p3-w2-exit-gate.md) · 三格式恢复、28 张复拍、四码制扫描 | 总控目视复核 |
| `exit_gate_3_5` | Phase 3.5 九单与 Exit Gate 3.5 | **通过**（`main@1cd9458`） | [W2 报告](../dispatch/reports/mvpr-exit.md) · 13 项反馈 11 通过 2 有条件 · E2E 144/144 | 总控逐图复核 |
| `p35_release` | Phase 3.5 后续、UI 重构与修复单 R1–R6 | **已发布**（`main@a489c20`） | [UI 合入与问题清单](../dispatch/phase-3.5/p3.5-ui-merge.md) · E2E 三轮 153/153 · 单测 1151 | 总控实拍抽查 |

## 交接边界

Chromium、Firefox 实证 OPFS。Windows WebKit 实证内存回退。手机尺寸为模拟视口，Expo 与手机硬件尚待实机验收。底层 Worker 的 COMMIT 回执丢失后自动恢复、海报中间站缩写重名记入后续。Morii 在个人检出执行 `git pull --ff-only` 即可取得主线收官版本。

Phase 3.5 收尾后仍待后续处理：底层 Worker 回执丢失后的连接恢复与海报中间站标签（Phase 3 留下）；京都、梅田、新宿逐条事实核查与默认分支依赖升级；字体子集外的字（如用户自填文字）回落系统字体；实体手机、系统输入法与 Expo WebView 仍未实测。

## 依据与验证范围

- W0 候选合并全仓无缓存复跑，11 个项目类型检查和构建通过，956 项单测通过。三项几何反例和同源重建通过。126/126 E2E 为 Phase 2 历史结果。

- `P2-W0` 合入复跑见上；Wave 0 文档发布时在 `cca0715` 读取 `contracts`、`fare-engine`、`domain-core`、`data-kansai`、`station-3d`、`apps/web` 的现有实现，核对规范引用的站点 / 线路 ID 均存在于 `kansaiTrackGraph`。未运行构建与测试；单测与 E2E 基线为 Phase 1 收官时主控复跑的结果（544/544、E2E 85/85），见 [Phase 1 README §5.7](../dispatch/phase-1/README.md)。
- 公开时刻数据检索（2026-11-30）：京都市营地铁在公共交通オープンデータセンター有 GTFS（需注册 key，Transitland 显示有效期 2026-03-14〜2027-03-31，许可待 `P2-D1` 核查）；未找到 JR 西日本、阪急、京阪、近铁、阪神、Osaka Metro 的公开 GTFS。
