# Phase 3.5 · Web MVP 体验修订

2026-12-04，起点为已发布的 `origin/main@a1a4eb6`。前期派单点为 `065146c`。独立集成线为 `integration/phase-3.5`，总控为 `P3.5-Coord`。阶段 3 的 1037 项单测和 143 项 E2E 属于上一版本。本轮接收 13 项反馈，九个单元，当前验收 8/9。全站美术重构由 Morii 另开会话。本轮仍需解决图上读不出线路、认不出车型、点不到站和实际操作卡顿等影响使用的问题。

[Morii 原话与图 1–16 摘要](../mvp-revision/original.md) · [票样、照片与官方标识来源](../mvp-revision/sources.md) · [项目看板](../../status/dashboard.html) · [独立指令盘](../../status/workflow-atlas.html#current-dispatch)

[GitHub 可达性与旧树归档清单](../mvp-revision/git-audit.md)

## 每条反馈由谁闭环

| 原编号 / 图 | 乘客能观察到什么变化 | 交付 / 复核 |
|---|---|---|
| 1 / 1 | 连续实线无渲染缺口，线上可读名称，水系与道路给出地理参照。保留真实终点、共轨、立交与未收录区段的语义。 | P3.5-W1-S1 / P3.5-W2 |
| 2 / 2–3 | 总览一处复合体一个可操作名称，旁列实际运营商；下钻能选成员及查看真实位置。 | P3.5-W0-S1 → P3.5-W1-S1 |
| 3 / 4 | 在 Atlas 浏览站点时，乘客能解释每个动作；查看自己的足迹与记录乘车从 Journey 进入，站点上下文可带入记录。 | P3.5-W2 |
| 4 / 5 | 梅田 3D 顺畅旋转、独立全屏、Esc 返回原楼层和镜位。按相同硬件、DPR 和镜头测帧时间。 | P3.5-W0-S3 / P3.5-W2 |
| 5 / 6 | 天王寺分别显示所属铁路、停靠服务、通过或换乘关系；未知站号和事实有核查台账。 | P3.5-W0-S1 → P3.5-W1-S1、P3.5-W1-S2 |
| 6 / 7–9 | 九段下同点多社可选；饭田桥、神保町的成员关系可解释。点击交叉点不会凭空间相交造换乘。 | P3.5-W0-S1 → P3.5-W1-S1 / P3.5-W2 |
| 7 / 10 | 地图选起终点，展开后直接读到本方案详情。同价简写、异价可比较；席别和适用的附加费可选择且不重复计费。 | P3.5-W1-S1 + P3.5-W1-S2 / P3.5-W2 |
| 8 / 10、12、15 | 报价归 Route，纪念票收藏归 Journey，既有链接按用途进入新位置。 | P3.5-W1-S2 + P3.5-W1-S4 / P3.5-W2 |
| 9 / 11 | 输入上下车站推导区段，分岔可选经由，一次确认往返两腿，引用有据报价并确认实付。车型按服务筛选，也能主动搜索。 | P3.5-W0-S1 + P3.5-W1-S2 + P3.5-W1-S5 → P3.5-W1-S3 / P3.5-W2 |
| 10 / 12–14 | 票种字段、版式及区域站名能对应来源；一体式商品与另购附加券可区分，原始实乘和永久水印可核实。 | P3.5-W0-S2 → P3.5-W1-S4 / P3.5-W2 |
| 11 / 15 | 足迹、记录与票册使用完整视口，支持直达、返回与恢复，下方不会同时运行无用的大地图。 | P3.5-W2 |
| 12 / 16 | 首页凭模型即可区分主力六系，详情可看同型实拍及来源；兼顾低配设备。 | P3.5-W0-S2 → P3.5-W1-S5 / P3.5-W2 |
| 13 / 追加 | 优先使用运营商提供且允许该用途的符号、站号标与照片；核对颜色/版本/使用场景、授权、署名；无复用许可时保留准确的官方名称和站号。 | P3.5-W0-S2 + P3.5-W0-S1 → P3.5-W1-S1、P3.5-W1-S2、P3.5-W1-S4、P3.5-W1-S5 / P3.5-W2 |

## 提交署名更正

历史已按 Morii 授权改写。[执行结果](../mvp-revision/commit-attribution.md) · [262 笔新旧 SHA](../mvp-revision/commit-sha-map.csv)。开工和验收使用新 SHA。下列勘误及文末 W0 验收记录保留原号以便查找证据。W1-S4、S5 的 Claude 窗口分别暂停在 9a3af95、256adde，按原报告接续。

### 改写前的勘误

[258 笔归属与换手依据](../mvp-revision/commit-attribution.md) · [完整 SHA 清单](../mvp-revision/commit-attribution.csv)。本轮旧署名涉及 12 笔 Codex 内容和 2 笔纯合并。

2026-12-05 起，[按实际贡献署名](../HANDOFF_PROTOCOL.md)。旧工作树和已粘贴启动词中的固定 Gemini 署名要求撤销。各窗口提交前读集成树最新版。下文此前的“末行署名通过”只记录旧格式检查，不能证明参与。

Codex 总控确认，放行与资料校正 `626cc85`、安装记录 `961f637`、3D 退回与看板 `63efaea`、Claude 接班文档 `5ca629e` 由 Codex 完成，误署 Gemini 并漏署 Codex。`9a9cec6`、`062cedd` 由 Codex 总控执行合并，误加 Gemini。原单贡献按各窗口记录单独核实。此处勘误保留原 SHA，未修改历史提交或 GitHub 归属。

## 放行与启动词

每份派单末尾只有该窗口的启动词，包含绝对目录和分支。Morii 在对应 GUI 窗口粘贴。总控负责启动词、写区和验收。资料核查用 Terra，逐行整理与复核链接可用 Luna；工程默认 Sol。2026-12-06 Morii 决定由原 Claude 总控窗口继续，[交接书](P3.5-COORD-HANDOFF.md)留作下次换手的底稿。总控只做调度、交接、验收、文档与 Git 管理。

| 波次 | 独立窗口 / 启动词 | 开工条件、交付给谁 |
|---|---|---|
| 0 | [P3.5-W0-S1 · 站与服务事实](p3.5-w0-s1-facts.md) | 已放行。产出供 Map、Route、Journey、Vehicles 使用的证据表。 |
| 0 | [P3.5-W0-S2 · 券面、照片与官方素材](p3.5-w0-s2-references.md) | 已放行。逐项授权与替代交 Map、Museum、Vehicles、Route。 |
| 0 | [P3.5-W0-S3 · 性能与全屏](p3.5-w0-s3-station3d.md) | R1 `4202a5c` 已合入 `6c7224d`。 |
| 1 | [P3.5-W1-S1 · 地图与复合体](p3.5-w1-s1-map.md) | 两份研究已合入，五单放行。 |
| 1 | [P3.5-W1-S2 · 选站与票价](p3.5-w1-s2-route.md) | 同上；给 Journey 一份可调用的报价及适用席别示例。 |
| 1 | [P3.5-W1-S3 · 乘车录入](p3.5-w1-s3-journey.md) | 同上；同波按已有 JourneyAccess 与注入样例开发，真实接线在 Exit 验收。 |
| 1 | [P3.5-W1-S4 · 票种与纪念票](p3.5-w1-s4-museum.md) | 同上；交付旧票恢复与实物导出反例。 |
| 1 | [P3.5-W1-S5 · 模型与实拍](p3.5-w1-s5-vehicles.md) | 同上；交付稳定 series ID、适用服务、许可记录及预览入口。 |
| 2 | [P3.5-W2 · 信息架构与全链路回归](p3.5-w2-exit.md) | 2026-12-06 已放行，树 `mvpr-exit`。从正式页面按上表复核 13 条。 |

**交界约定。** Map 提供带对象类型和稳定 ID 的候选，Route 发起选端点并消费结果，Exit 独占共享路由、壳及返回状态。Facts 查证后由 Map 落地车站/复合体、Route 落地服务与票价、Vehicles 落地线路服务与实车适配。Journey 采用的报价和票种同源，正式装配由 Exit 统一。References 记录事实来源及复用许可；使用素材的单元负责对应产物和归属展示。若确需先改共享契约，总控先冻结字段、空值和旧记录语义，单独放行前置补丁后再建依赖树。

**验收。** 每窗口按本单 S0–S5 留报告。总控核对分支起点、实际贡献与署名、ownedPaths、证据，按风险复跑，再以 `--no-ff` 合入并立即推送集成线。Wave 2 逐张对照原图，除了 DOM 断言还要试真实点击、触屏、桌面键盘与返回；从预览到导出均须看实物。图 5 的约 20 FPS 与图 10 的按钮失效属于现场反馈，须分别记录独立复现条件。已合入的旧关卡作为回归基线。发布时复查远端 main 祖先及个人数据兼容。

本轮工作树路径为 `E:\Workteree\SENKIRO\mvpr-<单元>`，分支 `feat/mvpr-<单元>`。总控按波次从放行文档提交创建，执行离线冻结安装。原图与历史验收证据位于仓库外，图像只读对照。

## 总控接班与放行记录

[Claude 总控交接与启动词](P3.5-COORD-HANDOFF.md) · [Phase 3.5 范围与退出条件](../../05-phase3.5-web-mvp-revision-spec.md)

| 批次 | 当前状态 | 下一次更新依据 |
|---|---|---|
| W0-S1 / S2 | 已合入 | 两份研究的抽验、合并提交与未测边界见下文 |
| W0-S3 | 已合入 `6c7224d`，4/9 | W2 在正式页复核反馈 4 |
| W1-S1 至 S5 | 五树已就绪，共同起点 `a471ffe7352ff64664e348b0a02742cd4fa27baf` | map、route、journey、museum、vehicles 的离线冻结安装均退出 0。pnpm 10.33.0 各复用 201 包，零下载，安装后各树干净。S4 已合入 `d9afcee`；S2 R1 已合入 `e7e3c5f`；S3 跨日补丁已做，[R2](p3.5-w1-s3-journey.md#r2--atlas-联动旧用例2026-12-06-放行)修 Atlas 联动旧用例；S5 已合入 `9f6358c`；S1 由 Gemini 4 Neon 续做中 |
| W2 | 已放行，[放行节](p3.5-w2-exit.md#w2-放行总控-2026-12-06) | 回交后逐条填入 13 项结果 |

首批旧树读取本集成树中的正式派单即可继续。报告保留原 mvpr 名称，标题带正式单号。总控收件后逐次追加日期、单号、候选 SHA、复跑证据、退回理由或合并 SHA，并同步两块看板。

## 2026-12-05 · W0 研究验收与 W1 放行

两棵候选树均干净，merge-base 同为 `2168ab48d7e0751b732c22e29a4a9779a6d8e9ee`。三次候选提交逐一核对末行署名，两单各改五份授权 Markdown，三点差异的 `git diff --check` 通过，报告及台账内 28 个本地文件链接均有目标。应用构建、单测和 E2E 留待工程单。阶段 3.5 的 13 条用户反馈仍待正式页面验收。

| 单元 | 候选 → 已推送的双亲合并 | 总控复核 |
| --- | --- | --- |
| [W0-S2 素材](../reports/mvpr-references.md) | `f3a46b0da138f440870d3bb7b62fb08a1b0bee3d` → `9a9cec6bdc6cd27d365fd50561e9a7bed8f0b1b8` | 京阪第 87 条第 5 页普通券的 180 円为金额区间。图 13 下券为京都至天王寺自由席特急券，1,200 円仅属于该张实物，票册采用自绘版。逐张看过六系实拍并回查文件页许可。JR 第 86 条缺里程或缺径路时显示实站。已按原条文校正第 156 条第 2、3 号的引文。东京 Metro 用途仍限文字回退。 |
| [W0-S1 事实](../reports/mvpr-facts.md) | `eda674b722b6e682b2e5fca5005e94efff053d8d` → `062cedd925b81716f51de9e84371e4bdf0afbd36` | 回查 12 月 4 日 JR 八张方向表。5101M 天王寺 3 番 05:25 发，HARUKA 1、2 号在临空城均标通过。大和路线下行已补固定日期链接。JR 营业线区表第 2 页确认日根野至临空城 4.2 km、临空城至机场 6.9 km。九段下、神保町、饭田桥与难波按成员和闸机关系读取。28 → 16 仅指台账字段，实绩、当班编组、步时和全程无台阶仍待证。 |

**来源边界。** 两单共核对 147 个去重后的外部地址（忽略页码锚点），其中六张 JPEG 用本地图像目检。部分东京站页或条款直接请求返回 403，另从原站的检索副本或 PDF 正文核对。东京旧编号图与 JR 指南第 47 页的独立图面沿用交接限制。照片的实际发布归属、纪念票导出与真实乘车绑定均由对应 W1 单及 W2 验证。

**W1 共用边界。** Map 用站 ID、线路 ID、运营商区分多站号，保留旧单值。相同坐标的 A01 与 HS 41 仍能分别选取。外部站暂无目录 ID 时只显示有来源的换乘信息。Route 使用正式成员端点，机场两段里程由 Route 独占既有手工里程表和对应测试；大阪 Metro 的 44 段继续为 null。Journey 输入带来源的报价和车型候选，实际乘坐另行确认；Museum 缺区域证据回显实际端点，永久水印覆盖每件导出。额外公共字段走 Contract Requests。各单从本次放行提交独立开工，W2 负责正式接线。

[站点与服务台账](../../mvp-revision-data/facts/README.md) · [券种](../../mvp-revision-data/references/tickets.md) · [JR 判定反例](../../mvp-revision-data/references/jr-rules.md) · [官方素材许可](../../mvp-revision-data/references/official-assets.md) · [车型照片](../../mvp-revision-data/references/vehicles.md)

## 2026-12-05 · W0-S3 首轮验收 · 反馈 4

候选 `05f6a0d89dba5d05d82ce739f04e4d494be3a2d0`，merge-base 为 `2168ab48d7e0751b732c22e29a4a9779a6d8e9ee`。收件树干净，三次提交末行署名、11 个授权路径与三点差异空白检查通过。**退回 R1，待合入。** [三项生产反例与返修启动词](p3.5-w0-s3-station3d.md#r1--全屏换乘路径恢复)

- 总控从候选的 42 轮交互原始时间戳重算 p50、p95，均与报告一致，静置均为零帧。RTX 4080 Laptop、DPR 1，梅田正式侧栏三轮 p95 中位从 519.060 降至 24.545 ms，最差 26.920 ms。新宿正式侧栏达标，独立预览三轮 47.3–52.2 ms 超标。梅田 SwiftShader 中位 235.545 ms，手动 2D 证据来自原窗口。此轮总控未重新采集帧时。
- 复跑 station-3d 的 check、typecheck、139 项单测、build，Web 三文件 49 项和 Vite 生产构建，均退出 0。原预览占用项目锁，另用 27569 和独立构建目录。Chromium 硬件、SwiftShader、禁用 WebGL 三组 verify.mjs 均退出 0，pageerror 均为 0，警告分别为 9、7、0。京都禁用 WebGL 自动进入 2D。46 张复拍按机位逐图核对缩览，手机侧栏仍需滚动，横屏退出可见，新宿中心标签密集。
- 独立操作真实 Route 后确认清空、交换端点及无台阶模式会污染返回的换乘路径或宿主 URL。总控实物位于本机 `%TEMP%\senkiro-coord-05f6a0d-review`，包括 `route-return-{clear,swap,mode}.png` 和 `artifacts/mvpr-station3d/screens/after`。原始采样留在候选树的 `artifacts/mvpr-station3d`。实体手机、Expo 和系统独占全屏未测。W1 可继续，W2 等待六份工程单全部合入。

## 2026-12-05 · Claude 接班核对

Claude 接任 P3.5-Coord，现场以集成线 `fa5d5fc5c441961bbb04ac3a05e0bb8693136abf`、`origin/main@a1a4eb687fe0104e9a16ecd32dfc860e15aa7225` 为准，两者与远端一致。接班期间 Codex 按 Morii 授权完成署名改写并推送，本次核对全部使用新 SHA。八棵已派树均无新候选，本次无验收判定，仍为 2/9。

| 单元 | 工作树 HEAD | 现场 | 下一步 |
|---|---|---|---|
| W0-S3 station3d | `0c7d948` | 工作树干净，无 R1 提交，报告未更新 | 原 Sol 窗口按[返修启动词](p3.5-w0-s3-station3d.md#原窗口返修启动词)续做 |
| W1-S1 map | `a471ffe` | Claude 窗口 PAUSED_QUOTA。报告在工作树内未提交，无代码改动；S0 已定位瓦片边界与单要素点选两条线索 | 原窗口按[启动词](p3.5-w1-s1-map.md#独立窗口启动词总控定稿)末段续做 |
| W1-S2 route | `a471ffe` | 无报告，无改动 | 按[启动词](p3.5-w1-s2-route.md#独立窗口启动词总控定稿)开工 |
| W1-S3 journey | `a471ffe` | 无报告，无改动 | 按[启动词](p3.5-w1-s3-journey.md#独立窗口启动词总控定稿)开工 |
| W1-S4 museum | `9a3af95` | Claude 窗口 PAUSED_QUOTA，仅暂停报告，S0 未写 | 原窗口按[启动词](p3.5-w1-s4-museum.md#独立窗口启动词总控定稿)末段续做 |
| W1-S5 vehicles | `256adde` | Claude 窗口 PAUSED_QUOTA，仅暂停报告，S0 判别表未写 | 原窗口按[启动词](p3.5-w1-s5-vehicles.md#独立窗口启动词总控定稿)末段续做 |

三份暂停报告仍写旧起点 `626cc85` 和固定 Gemini 署名，续做时以本集成树启动词和 [HANDOFF_PROTOCOL](../HANDOFF_PROTOCOL.md) 为准。W0-S1、S2 树停在已合入的 `e112cb4`、`485fc86`，无需动作。W2 仍等六份工程单全部合入。

## 2026-12-06 · 收件盘点与总控换手

集成线 `9698b7a` 与远端一致，`origin/main@a1a4eb6` 未变。本节只盘点，不做验收判定，仍为 2/9。Morii 指定新的 Claude 窗口接任总控，启动词见 [P3.5-COORD-HANDOFF.md](P3.5-COORD-HANDOFF.md)。

| 单元 | 执行者 | 候选或 HEAD | 回交状态 | 总控待办 |
|---|---|---|---|---|
| W0-S3 station3d | Codex Sol | `4202a5cf80dc8cc1ba4d82847e652cbdb9b8bce8` | READY_FOR_MERGE。R1 隔离全屏局部路线并恢复焦点；新宿独立十层 p95 中位 36.755 ms，最差 39.200 ms | 同机重放 R1 三项生产反例，复跑并抽验帧时 |
| W1-S2 route | Codex | `3b6aaada39cc8287558278dd173db308c6a4d537` | READY_FOR_MERGE。地图选两端、展开票价分项，无共享契约新增字段 | 核 ownedPaths 与图 10，留意与 map 的合并顺序 |
| W1-S3 journey | Codex | `c9d0dbae9016a0a09a64cbfb1624c453959524bc` | BLOCKED。往返跨日需改 `packages/journey-store/src/writes.ts` | 冻结跨日批次语义，单独放行契约前置补丁 |
| W1-S1 map | Claude Opus 5.5 → Gemini 4 Neon | `b269b8b790930a7f1e6bf19af4f639f4eeae5139` | 暂停换手。KSJ 线段经站台连接，指针下全部命中可消歧 | 原窗口已交接，等 Gemini 回交 |
| W1-S4 museum | Claude Opus 5.5 → Gemini 4 Neon | `1cd65744188f23f110af7f9fc84a37e91df90eac` | 暂停换手。券面与按券种判定区域名已做；三项契约字段待冻结 | 原窗口已交接，等 Gemini 回交 |
| W1-S5 vehicles | Claude Opus 5.5 → Gemini 4 Neon | `043e3eefcbd6194a1e8bad96ac082ef29227b4ef` | 暂停换手。判别表、许可照片、服务候选，223/225 头型已区分 | 原窗口已交接，等 Gemini 回交 |

**署名。** 已在各候选和交接提交上读取共同作者行：Codex 单元只署 Codex，Claude 单元只署 Claude，与报告一致；正式验收时还要逐笔复核。Morii 2026-12-06 要求按实际执行者署名（Codex 做的写 Codex，Gemini 做的写 Gemini），并写进全局规则，现已写入 [HANDOFF_PROTOCOL](../HANDOFF_PROTOCOL.md) §2 第 5 条的对照表。Codex 单元派单启动词里的模糊署名已改为 Codex 的具体行。S1/S4/S5 的 Gemini 回交要核对只署 Gemini 行。

## 2026-12-06 · 验收 W0-S3 R1、W1-S4，退回 W1-S2

Morii 决定由原 Claude 总控窗口继续，不另开总控。集成线起点 `27e29d4`，与远端一致；`origin/main@a1a4eb6` 未变。三份候选都核对了：收件树干净；逐笔共同作者行与报告的 Model Used 一致；改动都在 ownedPaths 内（W1-S2 的 `operating-km` 两个文件属 A-K01/A-K02 单独授权）；`git merge-tree` 对集成线无冲突，三单之间无共用文件。

三单一起合入后跑全仓，检查、构建都退出 0。测试有 2 项失败：
- `data-kansai` 站名覆盖计数 `expected 359 to be 356`，来自 W1-S2，原因见其 R1 节。
- 行政区几何 5 秒冷启动超时，是 Gate 3 已登记的抖动。

撤掉本地未推送的 W1-S2 合并，重新合 W1-S4 后复跑：`pnpm check` 退出 0，共 14 个任务；`pnpm test` 退出 0，27/27 个任务、1055 项全部通过，含 `station-3d` 140、`web` 191、`ticket-museum` 43、`data-kansai` 72；`pnpm build` 退出 0。本次没有复跑 E2E 和各单的浏览器专项，以原窗口报告的实拍与专项为准，由 W2 在正式页复核。

| 单元 | 执行者与署名 | 候选 | 判定 |
|---|---|---|---|
| W0-S3 station3d R1 | Codex Sol，5 笔只署 Codex | `4202a5cf80dc8cc1ba4d82847e652cbdb9b8bce8` | **合入 `6c7224da099baef2ca361b55b44a28c5b5876c75`**。全屏内改动只限局部路线，退出后恢复原路径与焦点。梅田正式 Route 预填 p95 中位 23.080 ms，新宿独立十层 36.755 ms，最差 39.200 ms，三轮均达门槛。新宿冷启动一轮 4509 ms 单列。实体手机、Expo WebView、系统独占全屏未测。 |
| W1-S4 museum | Claude Opus 5.5 做 M0–M2，4 笔署 Claude；Gemini 4 Neon 做 M3–M5 与定稿，3 笔署 Gemini | `c4b03a48cb8b55e5e38d08166df0843581e6b8ac` | **合入 `d9afcee3c6065e1e4bdae05bb37fadcf241b0115`**。按券种生成票面，逐字段标明证据状态。SVG 与 PNG 真实导出 6 组，四码扫描零命中；双主题共 22 张。`fareProductKind`、`face`、`partSet` 三项持久化仍是 Contract Request，交 W2 随契约落地；落地前正式页不保存券面。 |
| W1-S2 route | Codex，2 笔只署 Codex | `3b6aaada39cc8287558278dd173db308c6a4d537` | **退回 R1**，只改一处测试计数。[返修启动词](p3.5-w1-s2-route.md#原窗口返修启动词) |

**W1-S3 跨日批次。** 总控按其报告第 5.1 条冻结语义：
- 契约字段不改，各腿日期为权威。
- 批次日期必须等于首腿日期。
- 一次事务，同键幂等。
- 旧数据不迁移。

前置补丁交由原 Codex 窗口在本单内实施，写区追加 `journey-store` 的 `writes.ts` 与 `writes.test.ts`。[冻结表与续做启动词](p3.5-w1-s3-journey.md#原窗口续做启动词)

**W1-S1、S5。** 两单都由 Gemini 4 Neon 续做中。map 已推进到 `af64923`，报告尚未改状态。vehicles 已推进到 `ef44400`，树上还有未提交改动。两单只署 Gemini 行，与规则一致。

**进度。** 验收 4/9。W2 仍等 S1、S2、S3、S5 合入。

## 2026-12-06 · W1-S2 R1 合入，W1-S3 放行 R2

**W1-S2 route R1 合入 `e7e3c5ff648cff36a742fddd9854593abb0db1f4`。** 候选 `3926a6b94d8d8f1a463ccbf8134e94071c3854fe` 只有一笔提交，只署 Codex。改动只有两处：获批测试文件里的覆盖计数 356→359 和用例名，以及报告。合入后全仓 `pnpm check` 和 `pnpm build` 都退出 0。`pnpm test` 退出 0，27/27 个任务、1061 项全部通过，其中 `data-kansai` 74、`web` 192、`fare-engine` 224。本次仍未复跑 E2E。报告里还有一条旧 E2E 断言期待跳往 Tickets，交 W2 随正式路由一起迁移。

**W1-S3 journey 放行 R2。** 前置补丁候选 `c38cf9ff52acb4794c74df342fab05665d1bebfa` 共三笔，只署 Codex，写区相符：
- 跨日批次已接通。正式生产预览里，12-04 去程和 12-05 回程一次保存，导出只有一份批次回执。
- 回滚、重试幂等和旧同日批次都已复验。
- 根目录测试剩 `atlas-journey.test.tsx` 一条旧用例失败，它还在操作旧的线路下拉框。该文件不归任何在制单元，已追加给本单，只改这一条。[R2 启动词](p3.5-w1-s3-journey.md#原窗口续做启动词r2)

**进度。** 验收 5/9。W2 仍等 S1 地图、S3 录入、S5 车型。

## 2026-12-06 · W1-S5 合入，九单一览

**W1-S5 vehicles 合入 `9f6358c51470053d4ba857729b9d951e7a75dc4b`。** 候选是 `fd5537d1cb5473811d801476b322d0fef59326f0`。
- 署名：Claude 3 笔只署 Claude（至 `043e3ee`），Gemini 4 Neon 6 笔只署 Gemini（`763a35d` 起），与报告的 Model Used 一致。
- 写区：26 个文件都在 ownedPaths 内，收件树干净，对集成线无冲突。
- 全仓：`pnpm check`、`pnpm test`（27/27 个任务、1075 项，`rolling-stock` 20、`web` 197）、`pnpm build` 都退出 0。本次没有复跑 E2E。原窗口报告说，最后一笔微调后没有重跑 Firefox、WebKit 全量；之前只有 WebKit 梅田那一条偶发失败，单独复跑已通过。
- 报告里登记的跨区问题：深色模式下地图右下角的版权框是白底，不在本单写区，交 W1-S1 或 W2。

**九单一览（验收 6/9）**

| 单元 | 内容 | 执行者 | 状态 |
|---|---|---|---|
| [P3.5-W0-S1](p3.5-w0-s1-facts.md) | 车站与服务事实 | Codex | 已合入 2e0f089 |
| [P3.5-W0-S2](p3.5-w0-s2-references.md) | 票样、照片与官方素材 | Codex | 已合入 f0f5632 |
| [P3.5-W0-S3](p3.5-w0-s3-station3d.md) | 站内 3D 帧率与全屏 | Codex Sol | 已合入 6c7224d |
| [P3.5-W1-S2](p3.5-w1-s2-route.md) | 地图选两端与票价分项 | Codex | 已合入 e7e3c5f |
| [P3.5-W1-S4](p3.5-w1-s4-museum.md) | 票种、票面与纪念票收藏 | Claude → Gemini 4 Neon | 已合入 d9afcee |
| [P3.5-W1-S5](p3.5-w1-s5-vehicles.md) | 车型识别与实拍图鉴 | Claude → Gemini 4 Neon | 已合入 9f6358c |
| [P3.5-W1-S3](p3.5-w1-s3-journey.md#原窗口续做启动词r2) | 从上下车站录入乘车 | Codex | R2 在做：跨日补丁已通过，只剩一条 Atlas 旧用例要改 |
| [P3.5-W1-S1](p3.5-w1-s1-map.md) | Atlas 地图与复合体 | Claude → Gemini 4 Neon | 在做：3dfad09，未回交 |
| [P3.5-W2](p3.5-w2-exit.md) | 全链接线与 Exit Gate 3.5 | 未派 | 等 W1-S1、W1-S3 合入后放行 |

下一步：等 W1-S3 R2 和 W1-S1 地图回交，两单合入后放行 W2。

## 2026-12-06 · W1-S3、W1-S1 合入，W2 放行

**W1-S3 journey R2 合入 `1adb02d9e984ab354e144878c6c3457ee63ab88a`。** 候选 `9595b4e1a6a4ebcb35b09abd61c71c5e0c3f3d75`，R2 只有一笔提交，只署 Codex。全单的署名都只有 Codex。R2 只改了获批的那条 Atlas 用例：换成预填两端，点亮和撤销点亮的断言原样保留。全单改动在写区内，加上前置补丁追加的 `journey-store` 两个文件和 R2 那个测试文件。

**W1-S1 map 合入 `b413d4de0b1d84990d32225bcc2502649f10c4f6`。** 候选 `1211e84a30ed4c0fac4c0aa1fb8ead997137e446`。
- 署名：Claude 2 笔只署 Claude（`72290bc`、`b269b8b`），Gemini 4 Neon 6 笔只署 Gemini（`67e123a` 起），与报告的 Model Used 一致。
- 写区：47 个文件都在 ownedPaths 内。新增两个 ODbL 底图共约 20 MB，派单要求独立输出这两个文件。
- 原窗口复验：连续两次构建出的 5 个 pmtiles，SHA-256 完全一致。

**全仓。** 两单依次合入后，`pnpm check`、`pnpm test`、`pnpm build` 都退出 0。测试 27/27 个任务、1111 项，其中 `web` 216、`data-kansai` 82、`data-pipeline` 16、`journey-store` 21。本次没有复跑 E2E。地图窗口自己跑的 E2E 首跑 141/143，WebKit 有 2 项偶发 pmtiles 报错，单独复跑通过。

**W2 放行。** 六份工程单全部合入，按退出条件放行 W2。树为 `E:\Workteree\SENKIRO\mvpr-exit`，分支 `feat/mvpr-exit`，起点就是本节所在的集成线提交。上游 SHA 和六项未结事项见 [W2 放行节](p3.5-w2-exit.md#w2-放行总控-2026-12-06)。启动词用该派单原有的[总控定稿](p3.5-w2-exit.md#独立窗口启动词总控定稿)，执行者是 Codex Sol。

**九单一览（验收 8/9）**

| 单元 | 内容 | 执行者 | 状态 |
|---|---|---|---|
| [P3.5-W0-S1](p3.5-w0-s1-facts.md) | 车站与服务事实 | Codex | 已合入 2e0f089 |
| [P3.5-W0-S2](p3.5-w0-s2-references.md) | 票样、照片与官方素材 | Codex | 已合入 f0f5632 |
| [P3.5-W0-S3](p3.5-w0-s3-station3d.md) | 站内 3D 帧率与全屏 | Codex Sol | 已合入 6c7224d |
| [P3.5-W1-S1](p3.5-w1-s1-map.md) | Atlas 地图与复合体 | Claude → Gemini 4 Neon | 已合入 b413d4d |
| [P3.5-W1-S2](p3.5-w1-s2-route.md) | 地图选两端与票价分项 | Codex | 已合入 e7e3c5f |
| [P3.5-W1-S3](p3.5-w1-s3-journey.md) | 从上下车站录入乘车 | Codex | 已合入 1adb02d |
| [P3.5-W1-S4](p3.5-w1-s4-museum.md) | 票种、票面与纪念票收藏 | Claude → Gemini 4 Neon | 已合入 d9afcee |
| [P3.5-W1-S5](p3.5-w1-s5-vehicles.md) | 车型识别与实拍图鉴 | Claude → Gemini 4 Neon | 已合入 9f6358c |
| [P3.5-W2](p3.5-w2-exit.md#w2-放行总控-2026-12-06) | 全链接线与 Exit Gate 3.5 | Codex Sol | 已放行，等 Morii 打开窗口 |

下一步：W2 在 mvpr-exit 开工，回交后总控逐条判定 13 项反馈，通过即发布 Exit Gate 3.5。

## 2026-12-06 · W2 合入，Exit Gate 3.5 判定

**W2 exit 合入 `2e6784b81f72369843b3d993df45dc32ea7d4b01`。** 候选 `52eaffb91949b45ef4df3aeb222226583787be57`，共 9 笔提交。
- 执行者：派单写 Codex Sol，实际由 Claude Opus 5.5 执行，Morii 在该窗口确认按实际执行者署名。9 笔都只署 Claude。
- 写区：32 个文件在 ownedPaths 内，另有 CR-2 的 4 个旧单测文件在写区外，见下方裁定。收件树干净，对集成线无冲突。
- 全仓：`pnpm check`、`pnpm build` 退出 0；`pnpm test` 无缓存一次通过，27/27 个任务、1127 项，`web` 232。
- E2E：首跑 144/144 全部通过，四配置，10 分钟，退出码 0。WebKit 没有出现 pmtiles 报错；W2 迁移了 11 项 W1-S3 合入后坏掉的 Gate 3 旧录入用例。

**裁定。**
- CR-2 收入。`3796ea0` 只把 4 个旧单测的查找从弹出面板改成整页，导航断言改为三项，没有删除行为断言。
- CR-1 冻结。票册三字段 `fareProductKind`、`face`、`partSet` 按 [W2 报告 §4](../reports/mvpr-exit.md#4-contract-requests停下待总控冻结--裁定) 的类型、空值、旧票显示和备份映射冻结。落地需要改契约版本、加 SQLite 可空列迁移、做三种备份往返测试，不在本关卡内做，列为后续 F1。
- CR-3、CR-4 和两条跨区建议都不阻塞关卡，归入后续清单。

**13 项反馈判定。** 11 项通过，#9、#10 有条件通过。证据都来自正式生产构建；截图、命令和机位见 [W2 报告 §6–§7](../reports/mvpr-exit.md#7-13-行验收判定)。

| 原反馈 | 结论 | 依据与限制 |
|---|---|---|
| 1 线路断点、线名、底图 | 通过 | 深色主图连续线、线上线名、道路与区名（S5 `10-*`）；Firefox、WebKit 以四配置 E2E 为准 |
| 2 复合体一处一名 | 通过 | 难波 4 成员带运营商；Route 地图点梅田一带给出 7 个候选 |
| 3 Atlas 按钮逻辑 | 通过 | 站条目只给“从这里出发”“到这里去”“记录在这里上车 · 线名”；关东站不给 Route 动作 |
| 4 3D 卡顿与全屏 | 通过 | 梅田三轮 p95 21.7–23.2 ms，静止零帧；全屏 Esc 焦点回入口。实体手机与系统独占全屏未测 |
| 5 天王寺 | 通过 | 3 线 3 站号，停靠服务带时刻表证据 |
| 6 九段下等 | 通过 | 关东检索给出“2 站 · 2 社”分列可选；地图多命中沿用 W1-S1 证据，关东不做 Route |
| 7 地图选站、详情、席别 | 通过 | 选站、多命中、Esc 返回实测；异价双产品仍无真实样例，W1-S2 已登记 |
| 8 功能归属 | 通过 | 一级导航三项；旧票价进 Route，票册、足迹、车型进 Journey。票册自带标题残留“SENKIRO Tickets”，列入后续 F1 |
| 9 手动录入 | 有条件通过 | 从站条目录入、Route 报价 ¥580 带来源、保存后刷新仍在。机场子集没有核实过的服务模式，所以不列席别；跨社真实录入以 W1-S3 测试为准 |
| 10 票面 | 有条件通过 | 票册、导出、三种备份恢复在四配置 E2E 实跑。券面持久化等 F1 落地，现阶段按 `templateId` 显示 |
| 11 个人记录全屏 | 通过 | Route、Journey、Profile 整页不挂主图（32 张截图），后退回 Atlas 恢复站条目；缩放与中心不精确恢复，列入 F3 |
| 12 车型 | 通过 | 车型详情整页，`/vehicles?vehicle=` 别名丢参已修 |
| 13 官方素材 | 通过（文字替代） | 官方线路符号与标志全部待授权，正式页一律用文字线名与站号 |

**Exit Gate 3.5 通过。** 九单全部合入，13 项反馈没有不通过项。两项有条件通过的缺口都已写明原因，并列入下方后续清单。阶段成果仍以本地 Web MVP 为界；实体手机、系统输入法和 Expo 实机继续缺实证。

**后续清单（不阻塞本关卡）。**

| 编号 | 内容 | 归属写区 |
|---|---|---|
| F1 | 票册券面持久化：落地 CR-1 三字段（契约版本、SQLite 迁移、三种备份往返、`TicketMuseum` 接 `faceStore`），同时把票册标题改为“纪念票收藏册” | W1-S4 museum、`packages/contracts`、`packages/local-db` |
| F2 | `RideEntryStart.destinationStationId` 改为可选，删掉 W2 里的类型强转 | W1-S3 journey |
| F3 | Atlas 返回时恢复缩放和中心（`initialCamera`、`onCameraChange`）；窄屏站条目给动作区一个跳转 | W1-S1 map |

**九单一览（验收 9/9）**

| 单元 | 内容 | 执行者 | 状态 |
|---|---|---|---|
| [P3.5-W0-S1](p3.5-w0-s1-facts.md) | 车站与服务事实 | Codex | 已合入 2e0f089 |
| [P3.5-W0-S2](p3.5-w0-s2-references.md) | 票样、照片与官方素材 | Codex | 已合入 f0f5632 |
| [P3.5-W0-S3](p3.5-w0-s3-station3d.md) | 站内 3D 帧率与全屏 | Codex Sol | 已合入 6c7224d |
| [P3.5-W1-S1](p3.5-w1-s1-map.md) | Atlas 地图与复合体 | Claude → Gemini 4 Neon | 已合入 b413d4d |
| [P3.5-W1-S2](p3.5-w1-s2-route.md) | 地图选两端与票价分项 | Codex | 已合入 e7e3c5f |
| [P3.5-W1-S3](p3.5-w1-s3-journey.md) | 从上下车站录入乘车 | Codex | 已合入 1adb02d |
| [P3.5-W1-S4](p3.5-w1-s4-museum.md) | 票种、票面与纪念票收藏 | Claude → Gemini 4 Neon | 已合入 d9afcee |
| [P3.5-W1-S5](p3.5-w1-s5-vehicles.md) | 车型识别与实拍图鉴 | Claude → Gemini 4 Neon | 已合入 9f6358c |
| [P3.5-W2](p3.5-w2-exit.md#w2-验收与-exit-gate-35总控-2026-12-06) | 全链接线与 Exit Gate 3.5 | Claude | 已合入 2e6784b |

**总控全仓读数（Phase 3.5）。** 每次合入后，在集成线上跑根目录 `pnpm check`、`pnpm test`、`pnpm build`，结果如下：
- 合入点 `d9afcee`（W0-S3 R1 与 W1-S4）：1055 项单测通过，检查与构建退出 0。
- 合入点 `e7e3c5f`（W1-S2 R1）：1061 项单测通过，检查与构建退出 0。
- 合入点 `9f6358c`（W1-S5）：1075 项单测通过，检查与构建退出 0。
- 合入点 `1adb02d`（W1-S3 R2）：1084 项单测通过，检查与构建退出 0。
- 合入点 `b413d4d`（W1-S1）：1111 项单测通过，检查与构建退出 0。
- 合入点 `2e6784b`（W2）：1127 项单测通过，检查与构建退出 0；全量 E2E 144/144。

## 2026-12-06 · Exit Gate 3.5 发布到 main

总控用 `git commit-tree` 生成双亲合并 `1cd9458`，父提交为 `main@a1a4eb6` 和集成线 `17a5100`，推送到 `origin/main`。合并树与集成线一致。集成线随后快进到 `1cd9458`，本节和指令盘的关卡信号在其后提交。根目录 `E:\SENKIRO` 仍停在 `a1a4eb6`，需要在那里执行 `git pull --ff-only`。

## 2026-12-06 · F1 派单

**P3.5-F1 票册券面持久化放行。** 落地 CR-1 冻结的三字段：契约升到 v1.1，SQLite 升到 v2 并写 v1→v2 迁移，三种备份都能导出 v2、导入 v1 和 v2，正式票册接上持久化，同时改掉“SENKIRO Tickets”标题。[派单与启动词](p3.5-f1-museum-face.md#独立窗口启动词总控定稿)
- 执行者：Codex。树为 `E:\Workteree\SENKIRO\mvpr-museum-face`，分支 `feat/mvpr-museum-face`，起点是本节所在的集成线提交。
- 总控核读时发现：本地库目前只认版本 0 和 1，没有升级路径，三种备份也只认当前版本。所以本单必须写真正的迁移，不能只改建表语句。
- F2、F3 暂不派。

## 2026-12-07 · F1 S0 批复

F1 开工后停在 S0 请示，没有改文件。实际执行者是 Gemini 4 Neon，按实际执行者改署 Gemini。追加两个写区外文件，各限一处改动：`ticket-museum/src/city-zone.ts` 的建票函数，以及 `exit-gate-3-data.spec.ts` 的回滚快照版本号。备份版本号的返回值采用执行者方案：检查时返回文件本身的版本，恢复后返回 2。[批复与续做启动词](p3.5-f1-museum-face.md#s0-批复总控-2026-12-07)

## 2026-12-07 · F1 合入集成线

**P3.5-F1 票册券面持久化验收通过，合入 `dc2089b`。** 执行者 Gemini 4 Neon，分支 `feat/mvpr-museum-face` 头 `687087e`，5 笔提交都只署 Gemini 行。[交接报告](../reports/mvpr-museum-face.md)
- 写区：39 个文件全部在派单 ownedPaths 和 S0 批复的两处限改内。`city-zone.ts` 只加了 `face`、`partSet` 两个可选输入和三个输出字段；`exit-gate-3-data.spec.ts` 只改了第 88 行的版本号。契约文档只在末尾追加 v1.1 一节。
- 合入方式：`git merge-tree` 无冲突，`--no-ff` 合入。
- 合入点 `dc2089b`：1134 项单测全部通过（27/27 个任务），全仓检查 14/14、构建 14/14 通过，全量 E2E 146/146（四配置，端口 27452）。检查、单测、构建的输入和执行者末跑一致，命中 turbo 缓存；E2E 由总控实跑。
- 执行者另外实测了真实升级：在 `main@1cd9458` 的构建里存两张旧票并导出 v1 的 JSON、CSV、SQLite 备份，换本单构建后旧票保留，库版本为 2，三份 v1 备份都能导入。总控没有重跑这项实测。
- 落地后 #10 票面一项的条件已满足：券面、票种、缺联随票存入本地库和三种备份，标题不再出现“SENKIRO Tickets”。
- 未测：实体手机与 Expo WebView 原生端。
- F1 目前只在集成线上，`main` 仍是 `1cd9458`。F2、F3 仍未派。

## 2026-12-07 · F2、F3 派单，UI 重构排在其后

**合入顺序（Morii 2026-12-07 定）。** 先做完 F2、F3 并合入集成线，再合入 Gemini 的 UI 重构分支。F1 暂不单独发布到 `main`。

**F2、F3 放行。** 两单都是前端小单，写区不相交，可以并行。执行者由 Morii 指派，按实际执行者署名，启动词里列了三种署名行。工作树由总控从本节所在的集成线提交建好。
- [P3.5-F2 录入起点类型可选](p3.5-f2-entry-type.md#独立窗口启动词总控定稿)：`RideEntryStart.destinationStationId` 改成可选，删掉 W2 留下的强转。树 `E:\Workteree\SENKIRO\mvpr-entry-type`，分支 `feat/mvpr-entry-type`。
- [P3.5-F3 Atlas 镜位恢复与站条目跳转](p3.5-f3-atlas-camera.md#独立窗口启动词总控定稿)：从整页后退回 Atlas 时恢复缩放和中心，窄屏站条目开头加跳到操作区的入口。树 `E:\Workteree\SENKIRO\mvpr-atlas-camera`，分支 `feat/mvpr-atlas-camera`。
- 两单都只做必要的最小样式改动，不整理现有样式，方便之后合入 UI 重构。

**UI 重构分支现状（总控 2026-12-07 实读，未合入）。**
- 分支 `redesign/final`，树 `E:\SENKIRO-wt\final`，头 `605f3c0`。最后一笔“converge Phase 3.5 Exhibition Timetable design”署 Gemini，前三笔署 Claude。
- 它长在改写前的旧历史上：起点是旧 `main` `65507f8`，和现在的 `main@a1a4eb6` 树完全相同，但提交号不同，和集成线的共同祖先要追到 Phase 0 的 `a7d94cb`。所以不能直接合并，否则会把整段旧历史带回来。合入前要先把这 4 笔提交移到 `a1a4eb6` 上（`git rebase --onto a1a4eb6 65507f8`）。
- 它在 `65507f8` 之上改了 59 个文件，其中 19 个 Phase 3.5 也改过，集中在 Atlas、Journey、Route、票册的样式和组件，以及 `AppShell`、`CommandDock`、`messages.ts`、`exit-gate-3.spec.ts`。Phase 3.5 的全部改动和测试都没在新界面上跑过。
- 所以 UI 合入要单独派一单：移到新历史，再合进 F2、F3 之后的集成线，逐个解决这 19 个文件的冲突，最后在新界面上重跑全部单测、全量 E2E 和 13 项反馈的实拍。F2、F3 合入后再写这单。

## 2026-12-07 · F3、F2 合入集成线

**两单验收通过，先合 F3（`debe329`），再合 F2（`ffde4a4`）。** 都由 Gemini 4 Neon 执行，提交只署 Gemini 行，收件树干净，写区都在派单 ownedPaths 内，对集成线和彼此都没有冲突。
- [P3.5-F3](../reports/mvpr-atlas-camera.md)：头 `7235742`，3 笔提交、10 个文件。`AtlasMapView` 加了可选的 `initialCamera`、`onCameraChange`，主图按地区把镜位存在 `atlas-store` 的内存里，重新挂载时用它开图，并跳过第一次选中居中；Route 的两处使用没改。窄屏站条目开头加了“跳到车站操作”，点了滚到操作区并把焦点给标题，宽屏隐藏。执行者首跑全量 E2E 147/149，失败的两项是网络切换和 WebKit 跨域抖动，单独复跑通过。
- [P3.5-F2](../reports/mvpr-entry-type.md)：头 `4b43fb5`，2 笔提交、4 个文件。`RideEntryStart.destinationStationId` 改成 `StationId | null` 的可选字段，`WebJourneyViews.tsx` 的强转删掉了，补了两项单测。
- 合入点 `ffde4a4`：1144 项单测全部通过（27/27 个任务，`web` 这次实际重跑，默认并发下没有出现执行者遇到的懒加载超时），全仓检查 14/14、构建 14/14 通过，全量 E2E 149/149（四配置，端口 27452）。
- 留一处边界情况，不阻塞：F3 在恢复镜位后无条件跳过第一次选中居中。如果离开 Atlas 期间 URL 里的车站或线路换了（比如浏览器后退到另一个 Atlas 地址），新选中的对象不会被移到视野里。更稳的做法是只在选中对象和离开时相同时才跳过。这处在 UI 合入单里一并处理。
- F2、F3 合入后，按 Morii 定的顺序合入 UI 重构分支 `redesign/final`。Morii 同日要求总控直接合并，新界面上发现的问题先汇总，再分批派给其他执行者修复。`main` 仍是 `1cd9458`。

## 2026-12-07 · UI 重构合入集成线

**Gemini 的 UI 重构 `redesign/final` 合入 `bf9f3ad`。** Morii 要求总控直接合并，确认 P3.5 的功能在新界面上都能用，问题先汇总再分批派修。合并方法、验证结果和问题清单见 [p3.5-ui-merge.md](p3.5-ui-merge.md)。
- 分支长在改写前的旧 `main` 上，总控先把 4 笔提交原样接到 `a1a4eb6`（`f70c6db`，树不变），再合入。11 个文件冲突，按“P3.5 的结构和行为优先，UI 的外观尽量套上”解决，合并提交署 Claude。
- 合并树验证：1144 项单测全部通过（27/27 个任务），检查与构建退出 0；全量 E2E 首跑 146/149，失败的 3 项都是 Firefox 字体分片下载中止被记成控制台错误，单独复跑通过；W2 的 44 张机位实拍没有失败、控制台错误和横向溢出。
- 问题清单共 13 项：工程 A1–A5，设计收尾 B1–B7，需要 Morii 决定的 C1（根目录的 `AGENTS.md`、`CLAUDE.md` 是设计探索期约定，会被所有执行窗口读到）。
- `main` 仍是 `1cd9458`。建议先定 C1，再派 A 批和 B 批，A1 修完、B1 和 B2 落地后复跑全量并发布。

## 2026-12-07 · 修复单派单

**C1：根目录的设计约定作废。** Morii 定：UI 分支带进来的 `AGENTS.md`、`CLAUDE.md` 是设计探索期的约定，修复阶段不再适用，执行者按各自的全局配置和交接协议工作。总控在 `83497e3` 删掉这两个文件，`DESIGN.md` 和 `docs/design-kit/` 保留。

**A、B 两批并行，拆成三单。** 写区互不重叠，执行者由 Morii 指派，按实际执行者署名，启动词里列了三种署名行。工作树由总控从本节所在的集成线提交建好。详见 [p3.5-ui-merge.md 第 4 节](p3.5-ui-merge.md#4-裁定与派单2026-12-07)。
- [P3.5-R1 字体加载与包体](p3.5-r1-fonts.md#独立窗口启动词总控定稿)（A1–A3）：树 `E:\Workteree\SENKIRO\mvpr-fonts`，分支 `feat/mvpr-fonts`。
- [P3.5-R2 Atlas 镜位恢复的换选边界](p3.5-r2-camera-edge.md#独立窗口启动词总控定稿)（A5）：树 `E:\Workteree\SENKIRO\mvpr-camera-edge`，分支 `feat/mvpr-camera-edge`。
- [P3.5-R3 新界面设计收尾](p3.5-r3-design-refine.md#独立窗口启动词总控定稿)（B1–B7、A4）：建议交原 UI 执行者。树 `E:\Workteree\SENKIRO\mvpr-design-refine`，分支 `feat/mvpr-design-refine`。
- 版权框位置由总控裁定保留右上角（B5）。问题 A2 是总控初稿算错了余量，已更正为低级别。

## 2026-12-07 · R2 合入集成线

**[P3.5-R2](../reports/mvpr-camera-edge.md) 验收通过，合入 `86aea8e`。** 执行者 Gemini 4 Neon，头 `dccb75d`，2 笔提交只署 Gemini 行；5 个文件都在派单写区内，没有冲突。
- 改法：镜位和离开时的选中对象一起按地区存在内存里，重新挂载后只有 URL 里的选中对象和它相同才跳过第一次居中；换车站、换复合体、换线路或从无选中到有选中都照常居中。Route 的两处使用和版权框没动。
- 合入点 `86aea8e`：1146 项单测全部通过（27/27 个任务），全仓检查、构建通过，全量 E2E 151/151（四配置，端口 27452，首跑全过，这一轮 Firefox 没有出现字体偶发）。检查、单测、构建与执行者末跑输入一致，命中缓存。
- 问题清单 A5 关闭。R1、R3 仍在做。

## 2026-12-07 · R1 合入集成线

**[P3.5-R1](../reports/mvpr-fonts.md) 验收通过，合入 `59bfe24`。** 执行者 Gemini 4 Neon，头 `ff6e5e6`，2 笔提交只署 Gemini 行；11 个文件都在派单写区内，没有冲突。
- A1：执行者实测，快速换页时 149 个已完成的 woff2 都是 200 或 304，被中止的是 73 个进行中的请求，不是 404 或解码失败。因为每页都会渲染日文品牌字和站名，产品侧没法避开 CJK 分片，所以改在测试侧：新建共用的 `apps/web/tests/e2e/console-errors.ts`，只在 Firefox 下、只对本地 `/assets/*.woff2`、状态码 2152398850 精确放过，其余字体错误和所有别的控制台错误照样判失败。7 个用例文件的收集器都收拢到它。原有 4 个文件已经放过的 `chrome://juggler/`（Playwright 自己的 Firefox 自动化层）也统一放过。执行者三轮全量里 Firefox 共 87 项，没有一次字体错误。
- A3：9 个 CJK 字重全部被 CSS 实际用到（`base.css` 关掉了字体合成），一个没删，产物仍是 1004 个 woff2、26.1 MB。体积问题没有解决，留给离线打包和 Expo 阶段评估。
- A2：`bundle.spec.ts` 新增断言，确认 997 条 CJK `@font-face` 都在动态加载的 `fonts-cjk-*.css` 里，入口 CSS 只有两套拉丁字体。入口加静态分片 191.0 KiB，改前改后一致。
- 合入点 `59bfe24`：1146 项单测全部通过（27/27 个任务，`web` 实际重跑），全仓检查、构建通过，全量 E2E 152/152（四配置，端口 27452，首跑全过）。
- 执行者报告里出现两类与 UI 无关的既有偶发：WebKit 下 pmtiles 跨域检查偶发报错（F3 也遇到过），以及并发冷启动时 `RoutePage` 单测的 1000ms 等待超时（F3 也遇到过）。另外 R2 新建的 `atlas-camera-reselect.spec.ts` 还用自己的收集器。三项记入问题清单 A6–A8。
- 问题清单 A1、A2 关闭，A3 改为“已核实，暂不处理”。R3 仍在做。

## 2026-12-07 · R3 第一轮退回

**R3 视觉收尾通过，WebKit 回归退回修。** 候选头 `2f97608`，写区和署名都没问题，B1–B7 的效果总控抽看过。合入集成线后连跑三轮四配置全量：151/152、152/152、151/152，失败的都是 WebKit 下手机端 Atlas 流程抛出 `ResizeObserver loop completed with undelivered notifications.`。同一项重复 5 次：不含 R3 的 `ff6e5e6` 全过，只含 R3 的 `2f97608` 全挂，确认是 R3 引入的。总控撤回了未推送的合并，集成线仍是 `a259ec2`。[退回说明与续做启动词](p3.5-r3-design-refine.md#第一轮验收退回总控-2026-12-07)
- 三轮全量里其余 151 项全部通过，Firefox 没有再出现字体错误，R1 的修复有效。
- R3 报告如实记下一处写区外遗留：`packages/station-3d/src/plan2d/PlanPanel.tsx:133` 的 2D 平面图外框仍有内联 8px 圆角，记为问题清单 B8。

## 2026-12-08 · R3 第二轮合入，三张修复单全部完成

**[P3.5-R3](../reports/mvpr-design-refine.md) 第二轮验收通过，合入 `8a2863e`。** 候选头 `53eef04`。执行者先纯合并了集成线 `a259ec2`（`1346ced`，不带共同作者行），再用 `2a0a69d` 修掉退回的问题：手机端整页布局把导航栏那一行锁成按内容高度（`grid-template-rows: auto 1fr; align-items: start`），短页面里导航栏不再被拉伸，也就不再触发 `AppShell.tsx` 的测量循环。R3 自己的 7 笔提交只署 Gemini，相对集成线仍是那 20 个写区内文件。
- 合入点 `8a2863e`：1146 项单测全部通过（27/27 个任务），全仓检查、构建通过。退回的那一项在 WebKit 下重复 10 次，10/10 通过。
- 三轮四配置全量：151/152、152/152、151/152。两次失败都是 WebKit 下新宿站内 Hub 用例（`exit-gate-1.spec.ts:463`）报 `… due to access control checks`，即问题清单里已有的 A6。对照：这一项重复 5 次，合入 R3 后 5/5 通过，不含 R3 的 `ff6e5e6` 反而 1/5 失败，所以不是 R3 引起的。这几轮机器较忙，每轮 15–16 分钟（平时 8 分钟左右），A6 出现得比以前频繁。
- 两套机位在合并后的生产构建上实拍：W2 `capture.mjs --tag final` 44 张，没有失败、控制台错误和横向溢出；R3 重写的 `phase35-ui.capture.ts` 64 张，两轮通过。总控抽看了 Journey 实乘记录、深色票册、手机端票价计算器等，整页布局、标题字体、朱印主按钮、计算器排版都在。
- 问题清单 A4、B1–B7 关闭。剩下的 A3（字体体积，已核实暂不处理）、A6（WebKit 跨域检查偶发）、A7（RoutePage 单测冷启动超时）、A8（R2 新用例没接共用收集器）、B8（2D 平面图 8px 圆角）都不是新界面带来的阻塞问题。R3 回执里还提到一次 Chromium SQLite 备份导出等下载超时，单跑通过，总控三轮里没有复现，先记录不立项。
- 集成线上 P3.5 的后续（F1–F3）、UI 重构和修复单（R1–R3）都已合入。`main` 仍是 `1cd9458`，待 Morii 定何时发布。

## 2026-12-08 · 剩余问题派单

**Morii 定：问题清单剩下的项全部修完再发布 `main`。** 包括原先列为“暂不处理”的 A3。剩下 5 项拆成两单，写区不重叠，可以并行；执行者由 Morii 指派，按实际执行者署名。工作树由总控从本节所在的集成线提交建好。
- [P3.5-R4 测试稳定性与平面图圆角](p3.5-r4-stability.md#独立窗口启动词总控定稿)：A6 WebKit 站内 Hub 用例偶发“跨域检查失败”页面错误，A7 RoutePage 单测冷启动超时，A8 R2 新用例接共用收集器，B8 平面图 8px 圆角。树 `E:\Workteree\SENKIRO\mvpr-stability`，分支 `feat/mvpr-stability`。
- [P3.5-R5 中文字体瘦身](p3.5-r5-font-subset.md#独立窗口启动词总控定稿)：A3，1004 个 woff2、26.1 MB，目标至少减半，建议按实际用到的字做构建期子集；方案先报总控确认再实施。树 `E:\Workteree\SENKIRO\mvpr-font-subset`，分支 `feat/mvpr-font-subset`。
- 两单都合入后，总控在集成线上连跑三轮四配置全量 E2E，要求全绿，再跑两套机位实拍，通过后发布到 `main`。

## 2026-12-09 · R5 方案批复，R4、R5 工作树补建

- R4、R5 两个空工作树在开工前被自动清理掉了（分支还在），总控已从原分支补建，起点仍是 `f498f41`，并授权执行者以后遇到同样情况可自行挂出。
- R5 先报方案：按全仓实际用到的 1,891 个字做子集，每个字重合并成 1 个 woff2，产物入库。实测字体从 1,004 个文件、26.07 MiB 降到 16 个、2.82 MiB；还发现产物里另有 997 个 `.woff`（32.10 MiB），一并去掉。总控批准，附加条件是 Atlas 首页和 Route 页的首屏字体下载量不能涨到 2 倍以上。[批复与续做启动词](p3.5-r5-font-subset.md#方案批复总控-2026-12-09)

## 2026-12-09 · R5 合入集成线，R4 改由 Claude 接手

**[P3.5-R5](../reports/mvpr-font-subset.md) 验收通过，合入 `7ee4bf7`。** 执行者 Gemini 4 Neon，头 `7dc59ca`，2 笔提交只署 Gemini 行；19 个文件都在派单写区和方案批复范围内，没有冲突。三语截图脚本只在本地跑，没有提交。
- 做法与批复一致：`apps/web/scripts/fonts/build-cjk-subsets.py` 按 1,891 个实际用到的字从锁定版本的 `@fontsource` 包生成 9 个合并后的 woff2，连同 `OFL-1.1.txt`、`manifest.json` 和生成的 `fonts-cjk.css` 放在 `apps/web/src/assets/fonts/`；`@fontsource` 包移到 `devDependencies`；`pnpm --filter @senkiro/web run fonts:subset` 复现，`fonts:check` 校验覆盖。
- 体积：woff2 从 1,004 个、26.07 MiB 降到 16 个、2.82 MiB，`.woff` 从 997 个、32.10 MiB 降到 0。总控实际重新构建核对过同样的数字。
- 首屏字体下载量（执行者实测，无缓存 Chromium）：Atlas 中文 2.93 MB / 120 个请求 → 1.85 MB / 7 个；Atlas 日文 1.20 MB / 81 个 → 1.42 MB / 6 个；Route 中文 1.42 MB / 43 个 → 1.70 MB / 7 个；Route 日文 0.87 MB / 58 个 → 1.23 MB / 6 个。最高是原来的 1.40 倍，在 2 倍的条件之内，请求数降了一个数量级。
- 合入点 `7ee4bf7`：1146 项单测全部通过（27/27 个任务），全仓检查、构建通过，全量 E2E 153/153（四配置，端口 27452，首跑全过）。`bundle.spec.ts` 读数：入口加静态分片 191.1 KiB，`fonts-cjk` CSS 5.9 KiB gzip，woff2 16 个、2.82 MiB，`.woff` 0。
- 提醒：turbo 从缓存还原构建产物时不会清空 `apps/web/dist`，旧字体文件会留下。`test:e2e` 自己先跑 `vite build` 清空目录，所以正常流程不受影响；手工在旧 `dist` 上跑 `playwright test` 时，`bundle.spec.ts` 的字体上限可能误报。
- 问题清单 A3 关闭。

**R4 改由 Claude 接手。** Gemini 额度用尽，Morii 要求总控另开会话做 R4。原工作树里留有 Gemini 未提交的改动（5 个测试文件、`PlanPanel.tsx` 和一个新单测），新会话先审读这些改动，再决定沿用还是重做；署名改为 Claude 那一行。

## 2026-12-09 · R4 合入，发布前验证全绿

**[P3.5-R4](../reports/mvpr-stability.md) 验收通过，合入 `7bea6bb`。** Gemini 额度用尽后由总控另开的 Claude 会话接手，头 `3f60dfb`，2 笔提交只署 Claude 行；8 个文件都在派单写区内，没有冲突。报告第 2 节逐项写明 Gemini 未提交改动的去留：A8、A7、B8 沿用，A6 的过滤规则在查清根因后收紧，单测改用实测原文。
- A6：执行者查清，跳转挂起期间旧页面新发的请求（MapLibre 创建 blob 工作线程、pmtiles 范围请求）会被 WebKit 加载器拒绝并记成一条控制台日志，Playwright 的 WebKit 后端再把它转成 `pageerror`；页面代码里没有可以接住的异常或 Promise 拒绝，所以只能在测试侧处理。`console-errors.ts` 只在 WebKit 下、只放过两种精确形态：本地 blob UUID 且调用栈指向 `AtlasMapView-*.js` 里 MapLibre 的 `acquire`，以及本地 `.pmtiles` 地址。真正抛出的异常、未处理的 Promise 拒绝和其他错误照常判失败，新单测 `apps/web/tests/e2e-console-errors.test.ts` 5 项覆盖正反例。强制复现（把第二次导航扣住 3 秒）9 次，原始 6 条报错经收集器后剩 0 条。pmtiles 形态没能在本会话复现，规则按 R1 报告里的原文写。
- A7：三个 Route 单测在 `beforeAll` 里预先加载 `RoutePage.tsx`，不改全局默认值和断言。
- A8：`atlas-camera-reselect.spec.ts` 改用 `collectPageErrors`。B8：`PlanPanel.tsx` 圆角改为 0。
- 合入点 `7bea6bb`：1151 项单测全部通过（27/27 个任务，`--force` 不走缓存），全仓检查、构建通过，全量 E2E 153/153（四配置，端口 27452，连跑三轮全绿）。

**发布前验证（集成线 `7bea6bb`）。**

| 检查 | 结果 |
|---|---|
| 站内 Hub 三个用例 WebKit `--repeat-each=10` | 30/30 |
| 全量 E2E 四配置三轮（端口 27452） | 153/153、153/153、153/153 |
| `pnpm test --force` 三次 | 第 1 次 `data-kansai` 的 `municipalities.test.ts` 冷启动超过 5 秒失败 1 项；第 2、3 次 1151/1151 |
| W2 机位 `capture.mjs --tag release` | 44 张，失败、控制台错误、横向溢出都是 0 |
| `phase35-ui.capture.ts` | 64 张，两轮通过；总控抽看京都站内 2D 路线（无圆角）和深色 Atlas 站条目 |

**新发现 A9。** `packages/data-kansai/tests/municipalities.test.ts` 的“pairs every leaf code with attributed geometry on the lazy subpath”在冷启动并发下偶发超过 5 秒上限。它在 Phase 2 就记录过，但一直没进本阶段的问题清单。问题清单 A6、A7、A8、B8 关闭；A9 是否在发布前修，待 Morii 定。

## 2026-12-09 · A9 派单

**Morii 定：先修 A9，再发布 `main`。** [P3.5-R6 行政区几何单测冷启动超时](p3.5-r6-municipal-timeout.md)：`data-kansai` 的 `municipalities.test.ts` 懒加载约 5.3 MB 的生成几何模块，冷启动并发时偶尔超过 Vitest 默认的 5 秒。先量清耗时再修，不改断言和全局配置。Gemini 额度用尽，由总控另开 Claude 会话执行，树 `E:\Workteree\SENKIRO\mvpr-municipal-timeout`，分支 `feat/mvpr-municipal-timeout`。

## 2026-12-09 · R6 合入，问题清单清零

**[P3.5-R6](../reports/mvpr-municipal-timeout.md) 验收通过，合入 `1808808`。** 执行者 Claude（总控另开会话），头 `137fa32`，2 笔提交只署 Claude 行；只改了 `packages/data-kansai/tests/municipalities.test.ts` 和报告，没有冲突。
- 执行者先量：清掉缓存后单跑这个文件，几何加载 2.0–2.8 秒；在根目录 `pnpm test --force` 全并发下 7.5–10.2 秒，超过 Vitest 默认的 5 秒，这就是偶发原因。几何模块是生成产物，没有动。
- 改法：把 `loadKansaiMunicipalityBoundaries()` 挪进这个 `describe` 的 `beforeAll`，只给这个钩子设 30 秒上限（最坏读数约 3 倍余量），断言、其他测试和全局配置都没改。执行者清缓存后 `pnpm test --force` 连跑五次全过。
- 合入点 `1808808`：1151 项单测全部通过（27/27 个任务），总控在集成线上 `pnpm test --force` 连跑四次都过，`municipalities.test.ts` 末次 1.4 秒；全仓检查、构建通过。R6 不动 Web 代码，`7bea6bb` 上的三轮全量 E2E 153/153 仍然有效。
- 问题清单 A1–A9、B1–B8、C1 全部关闭。按 Morii“全部修完再发布”的要求，总控随即把集成线发布到 `main`。

## 2026-12-09 · Phase 3.5 收尾发布到 main

问题清单清零后，总控按 Morii“全部修完再发布”的要求，用 `git commit-tree` 生成双亲合并 `a489c20`，父提交为 `main@1cd9458` 和集成线 `7da059c`，合并树与集成线逐字节一致，推送到 `origin/main`。集成线随后快进到 `a489c20`，本节和指令盘的发布信号在其后提交。
- 这次发布带上 Exit Gate 3.5 之后的全部工作：F1 票册券面持久化、F2 录入起点可选、F3 Atlas 镜位恢复、Exhibition Timetable UI 重构，以及修复单 R1–R6。
- 发布前验证：三轮四配置全量 E2E 153/153（`7bea6bb`，R6 不动 Web 代码），站内 Hub WebKit 重复 30/30，四次强制单测 1151/1151（`1808808`），两套机位 44 + 64 张无问题。
- 根目录 `E:\SENKIRO` 仍停在 `a1a4eb6`，需要 Morii 在那里执行 `git pull --ff-only`（该检出有两个未跟踪文件 `city-zone.ts`、`sheet-stage-light.png`，拉取不会动它们）。

## 2026-12-12 · 第二轮修订开局

Morii 体验 `main@a489c20` 后提出 9 条新问题，仍归 Phase 3.5。[原话与 10 张原图](../mvp-revision/original-round-2.md)，[第二轮计划与派单总览](round-2/README.md)。
- 结构：W3 调研 4 单（官方线路记号与站号、真实乘车券版式、全国底图与分层区域、Blender 建模管线），W4 实施 7 单（半屏/全屏布局、Atlas 空栏与密度及官方徽标、路线与票价一体化、录入重做、全屏足迹大地图、仿真乘车券、车型精模），W5 全链接线与验收，之后发布 `main`。
- 执行模型按工作量指定：调研用 Claude Haiku 5.5，重工程用 Codex GPT-6.3 Astra，设计判断重的布局和车票用 Claude Opus 5.5。
- everycitymap.com 已由总控调研：付费地图海报站，数据来自 OpenStreetMap，不提供瓦片、样式、API 或源码，条款只授权导出图片，不接入，只作画风参考。
- 待 Morii 决定 D1–D5：官方图标用法、仿真车票边界、是否安装 Blender、全国足迹数据范围、半屏/全屏默认值。
- 第 4、5、7 条在第一轮已经提过，本轮验收写成可以逐条对照原话的形式。

**2026-12-12 补充裁定。** Morii 确认 D1–D5 全部按默认做法执行：官方线路记号与站号按公开规格自绘 SVG；仿真车票保留永久水印、不画条码二维码磁条、不用官方商标图形；本机安装 Blender，脚本化建模导出 glb；全国足迹底图覆盖全国，完成度只算关西、关东；Atlas、Route、Journey 默认半屏、足迹默认全屏，模式写进 URL。执行模型调整为：普通任务用 Claude Opus 5.5 或 Codex Sol，只有车型 3D 精模（W4-S7）用 Codex GPT-6.3 Astra；调研仍用 Claude Haiku 5.5。

**再调整（同日）。** Morii 要求涉及美术的单不交给 Codex Sol：Atlas 密度与官方徽标（W4-S2）、全屏足迹大地图（W4-S5）改由 Claude Opus 5.5 执行；录入重做（W4-S4）改由 Codex Sol 执行。Codex Sol 的两单（W4-S3、W4-S4）只做逻辑和流程，界面沿用现有样式与组件，新视觉需求交 W5。

## 2026-12-12 · 第二轮首批回执

- **W4-S4 写区批复。** 执行者在开工基线停下请示两处写区：`JourneyWorkspace.tsx`（把 Route 草稿接到新流程第 3 步）和 `apps/web/tests/mvpr-journey/**`（迁移旧交互）。两处都批，[批复与续做启动词](round-2/w4-s4-entry.md#写区批复总控-2026-12-12)。
- **单测写区补充。** S4 的请示暴露出派单漏列了 `apps/web/tests/` 下的单测，总控已按功能给 W4 七单逐一补上，见[计划第 4 节](round-2/README.md#4-写区划分w4-七单互不重叠)。
- **W3-S2 补查。** 候选头 `7827c99` 没有凭记忆补写，但 36 处“未找到”、只核实四家，不够 W4-S6 用。暂不合入，要求改用 Wikimedia Commons 的真实票面照片和日文维基补查八家主要运营方，[补查要求与续做启动词](round-2/w3-s2-tickets.md#第一轮验收补查总控-2026-12-12)。仍拿不到的官方文件再请 Morii 手动下载。
- **Blender。** Claude Haiku 5.5 小会话正在用 winget 安装 Blender 4.5 LTS（4.5.10，winget 的 LTS 专用 ID 目前到 4.5）。
- **D1 改为直接使用官方素材。** Morii：“直接用官方素材就得了吧，这里是不存在纠纷的。”W3-S1（候选头 `f038b8c`）只核实到京阪、近铁站号范围等，色号形状多未找到、东京 Metro 条款页 403；暂不合入，补查方向改为“官方素材下载清单”，W4-S2 第二段据此下载入库并记出处。[补查要求与续做启动词](round-2/w3-s1-symbols.md#第一轮验收方向调整与补查总控-2026-12-12)
- **W4-S7 单测批复。** 执行者停在开工检查点（`4cb2989`）请示 `mvpr-vehicles/vehicles-mvpr.test.tsx` 要求六系各有特征表的断言；该文件已在本单单测写区，批准改为“没有特征表”，223/225 快速辨认对照保留。[批复与续做启动词](round-2/w4-s7-vehicles.md#单测批复总控-2026-12-12)
- **执行模型标识。** W4-S4 与 W4-S7 的窗口都只显示“GPT-6”，无法核实是 Sol 还是 Astra；署名照常用 Codex 行，报告写实际标识。
- **W3-S3 合入 `0fe712e`。** 全国底图调研通过：N02 已有 2025 年度版、N03 有 2026 年版，均 CC BY 4.0；全国线形 21,933 条，PMTiles 估算 11–23 MB。Q1–Q5 裁定：全国底图用 N02-25，关西关东精细数据本轮保持 N02-24；全国只取 N03-2026 都道府县边界；新建 `packages/data-japan` 自带 25 MiB 上限，现有阈值不动；常见八地方；不引入 GML 库。执行者指出派单把关西市区町村映射来源写成“N03 与统计局资料”，实为 e-Stat 2020，属派单笔误。[裁定](round-2/w3-s3-national.md#验收与裁定总控-2026-12-12)，[W4-S5 第二段要求](round-2/w4-s5-footprint.md#第二段要求总控-2026-12-12据-w3-s3-调研与裁定)

