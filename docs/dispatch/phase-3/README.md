# Phase 3 调度总览

2026-12-03 · P3-Coord（Codex 接替 Phase 2 Gemini）。基线 `origin/main@8e9f74a`，父提交 `cca0715` 与 `169782a`；Phase 2 最后工程合入点 `6734e52`。本批发布[规范 04](../../04-phase3-journey-ticket-spec.md)与五份派单。总控文档 1/1，工程交付 5/5。Exit Gate 3 八项通过，W2 合入点 `a4166e5`。

## Web MVP 体验修订（2026-12-04）

后续工作在[Phase 3.5 正式调度](../phase-3.5/README.md)登记。发布基线 `main@65507f8`，首批三单，原 Phase 3 收官记录如下。

## 派单与开闸顺序

| 单元 / 可复制提示词 | 建议窗口 | 当前状态 | 唯一业务写区 |
| --- | --- | --- | --- |
| [P3-W0 · 共享投影与关西行政区数据](p3-w0-contracts-brief.md) | Codex | 已合入 475cb2b | packages/contracts/**、packages/data-kansai/**（仅行政区来源、派生数据、专用入口及验证）、docs/01-domain-contract-v1.0.md（只追加 §7.4） |
| [P3-S1 · 同构 SQLite 制霸与备份](p3-sqlite-journey-brief.md) | Codex | 已合入 8a8341d | packages/journey-store/**、packages/local-db/**（仅复用 v1 事务、备份与证据维护所需改动） |
| [P3-S2 · 纪念票、收藏册与高清海报](p3-ticket-museum-brief.md) | Gemini | R1 已合入 7c1718e | packages/ticket-museum/**、apps/web/src/features/tickets-museum/**、apps/web/tests/tickets-museum/** |
| [P3-S3 · 车辆、Journey 与 Atlas 点亮层](p3-journey-vehicles-brief.md) | Gemini | R1 已合入 1155a52 | packages/rolling-stock/**、apps/web/src/features/journey/**、apps/web/src/features/vehicles/**、apps/web/src/features/atlas/journey/**、apps/web/tests/journey-vehicles/**、packages/data-kansai/src/municipalities/index.ts、packages/data-kansai/tests/municipalities.test.ts（仅京都截止日直接来源及断言） |
| [P3-W2 · 全链路接线与 Web MVP 验收](p3-w2-exit-gate-brief.md) | Codex | 已合入 a4166e5 | apps/web/**（正式路由、模块、槽位、三语、构建与 E2E 接线） |

每单还独占 `docs/dispatch/reports/<slug>.md`。建树基线统一为开闸时最新的 `integration/phase-3`，路径 `E:\Workteree\SENKIRO\<slug>`、分支 `feat/<slug>`。W0 先核对旧契约、交付接口与可用行政区底座；其合入后总控从同一 SHA 创建三棵 Wave 1 树，三者并行。W2 从三单全部验收后的 SHA 切出。S2/S3 在自己目录内以组件入口或测试页面验收，夹具标明用途；真实应用入口、共享 i18n、应用依赖和正式跨包接线由 W2 独占。组件用参数注入数据与回调，Wave 1 无须互合分支。

新增包使用包内清单和仓内已有版本。按 [HANDOFF_PROTOCOL](../HANDOFF_PROTOCOL.md) 唯一共享例外为 pnpm 自动生成的 `pnpm-lock.yaml`，只准本单 importer/现有依赖链接；交付列出差异。发生真实锁冲突由总控按协议统一重锁或派原单元修复，根级工程配置变更走 Contract Requests。总控只发布 docs、管理工作树与 Git。

## 交付与合入

1. 子窗口按派单分 30–45 分钟绿灯提交，末尾附固定署名；报告列 base/head、文件清单、命令/退出码、反例、数据来源、截图、未测项与下一步。交回本地分支和实际最终 SHA，主控复核前不合入。
2. 主控先验 merge-base、实际 SHA、逐提交 trailer、三点 diff 与白名单、许可、探针/里程/票面关键路径；其他会话另开的 `claude/*` 等分支须先经 Morii 允许。复跑使用 PowerShell、`$env:TURBO_FORCE='true'`、`$env:VITEST_MAX_WORKERS='1'`，全仓 `pnpm check`、`pnpm build`、`pnpm exec turbo run test --concurrency=2`；涉及浏览器的按单重放，W2 全四配置。在临时验证树或候选合并上验证，失败交回责任单元；清缓存用强制执行，不删除 node_modules。
3. 通过后以带规定署名的 `--no-ff` 合入，立即 `git push origin integration/phase-3`。登记验收 SHA、实际结果和后续开闸，同时更新本页及 status 三件套；每次文档发布立即推送同一分支。阶段末 fetch 并验证最新 origin/main 是集成祖先；若已分叉先协调集成新主线并复验。八项通过后按交接书用 commit-tree 生成双亲合并（首亲 origin/main、次亲集成 HEAD、含署名），非强制推送 main，通知 Morii 在个人检出快进。
4. 各窗口接近 5 小时配额 95% 时停在干净绿点，报告标 `PAUSED_QUOTA`，附复工命令和 SHA，提醒 Morii 切换或 /compact。限制或来源实证缺失标 `BLOCKED`。总控建树并执行 `pnpm install --offline --frozen-lockfile`。旧树和 node_modules 删除须 Morii 逐项同意并确认无会话占用。保护清单以[交接书](P3-COORD-HANDOFF.md)为准。

## 本轮记录

- 从最新远端 main 创建集成树，pnpm 10.33.0 离线锁定安装成功，12 个 workspace 项目、199 个包复用、0 下载。
- 开局源码核对：旧覆盖率遇未知公里即 null；当前关西生成站点 878/878 缺行政码；数据补录入口位于 `src/kansai/manual/`。W0 从这三处落地。首批仅派 W0，子窗口由 Morii 手动启动。
- Phase 2 的 947/947 单测和 126/126 E2E 是上一阶段证据。Phase 3 截图、工程复跑和八项验收从各单真实交付后登记。

- 2026-12-03 Morii 确认保留全部八棵旧树（六棵 p2-*、ops-workflow-atlas、integration-phase-2）。

## W0 合入与 Wave 1 放行（2026-12-03）

- 双亲合并 `475cb2b`（第一父 `aaf11a4`，第二父 `1dd6a4c`），四个提交署名齐全，26 个路径符合白名单。SQLite v1、既有票面守卫、轨道数据与锁文件无改动。[W0 报告和对接表](../reports/p3-w0-contracts.md)
- 同一候选树强制无缓存：Biome 446 文件、11/11 typecheck、11/11 build、21/21 测试任务、89 个文件、956/956 单测。首次 Web 测试本机回环遭沙箱 EACCES，按规程在本机重跑全仓通过。本单未跑浏览器 E2E。
- 主控复跑三项几何反例并用原七份 ZIP 独立重建，目录逐文件一致。274 个统计边界与 878 个索引位；固定目录可匹配 785 个站，按 2026-12-03 过滤后 758 个有效，93 个歧义、27 个京都旧界过期。
- 京都两区的 2022-08-20 截止日以统计局《市区町村の変更情報一覧及び境界変更による組替人口の増減一覧》京都府行为依据。S3 在数据来源列表补该一手记录，令两区的 provenance.sourceIds 指向它，保留其他已核实来源，不改变有效期和归属。 [统计局变更表](https://www.stat.go.jp/data/kokusei/2025/kekka/zuhyou/ap_munis_2025.xlsx) · [e-Stat 统计边界使用说明](https://www.e-stat.go.jp/help/data-definition-information/download)
- S1、S2、S3 从本次放行文档提交统一建树，各自使用 W0 报告列出的正式接口。W2 仍待三单合入。

- 2026-12-03 Morii 告知 Claude 额度耗尽。P3-Coord 将 S2 改派第二个独立 Gemini 窗口；S1 由 Codex 执行，S3 由独立 Gemini 窗口执行。三份派单各含本树目录、任务与验收步骤。

## S2 / S3 首轮验收（2026-12-03）

两条候选的 merge-base 均为 `38eb270`，验收后两个工作区干净。未合入，工程计数仍为 1/5。修复由各原窗口承担，W2 等待。

| 单元 | 范围与署名 | 总控强制无缓存复跑 | 退回原因 |
| --- | --- | --- | --- |
| S2 · 07d1f2f | 29 路径，4 个签署提交，锁文件 +30 行 | Biome 473 文件，12 包类型检查及构建，22/22 测试任务，94 文件 984/984 | 公开导出接口未锁定受控成品；第 86 条适用证据及项号需修正。[S2 修复单](p3-ticket-museum-brief.md) |
| S3 · 4980bbc | 56 路径，5 次产品提交加 1 次报告提交，均签署；锁文件 +28 行 | Biome 498 文件，12 包类型检查及构建，22/22 测试任务，96 文件 974/974 | 逆向草稿反转、合成来源改写、重试载荷不稳定、构造失败的腿可能被省略。[S3 修复单](p3-journey-vehicles-brief.md) |

总控清点 S2 14 张 UI 和 4 件导出 PNG、S3 28 张主图和 6 张补图，从中目视抽查 12 件。三款票的正常成图可见水印。此轮浏览器与条码识别结果沿用各单报告，未独立重跑 Playwright；修复后的候选须重新核验。

## S1 合入验收（2026-12-03）

- 已将 `feat/p3-sqlite-journey@3808a4c` 合入并推送为 `8a8341d`，首亲 `0fe5ad7`。三点差异基线为 `38eb270`。35 个路径符合派单，六次提交均有指定署名。锁文件只新增本单 importer（16 行）。[S1 交接报告](../reports/p3-sqlite-journey.md)
- PowerShell 离线锁定安装成功。总控强制无缓存通过 Biome 467 文件、12/12 类型检查及构建、22/22 测试任务，94 文件共 976/976 项。受影响两包 50 项覆盖确认幂等、第二腿回滚、首访接替、探针隔离、44 段未知公里及三格式恢复。
- Chromium 正式构建实跑既有 SQLite 探针 3/3，覆盖 OPFS 写入与刷新、缺少同步文件句柄回退内存、第二标签页报告占用。W2 继续验证正式 Journey 界面、四配置及三种实际下载的恢复。Expo 设备留 Phase 5。
- 工程进度 2/5。W2 的目录装配约定已写入[接线派单 S1](p3-w2-exit-gate-brief.md)，待 S2、S3 的 R1 验收合入后建树。

## 看板入口与复核（2026-12-03）

[项目 dashboard](../../status/dashboard.html) 列出 S1 集成树的 12 个包及各包测试数。打开[総合指令盤当前轨道](../../status/workflow-atlas.html#current-dispatch)可查看 P2-W2、Gate 2 与 Phase 3 的放行顺序；点选节点或展开验收证据可进入对应报告与派单。历史回放的末次工程遥测是 P2-D1 M3.1 的 940/940。

本次复核使用离线 Chromium，在 1440px 和 390px 下检查包数、976 项合计、两页跳转、13 处证据链接和页面宽度。指令盤既有桌面/手机交互回归保留 11 张截图。历史回放数据按原归档 Git 上下文（Phase 2 收尾树 169782a，资料快照 53229d4）运行 build-atlas.mjs --check；当前轨道在 HTML 模板中维护。

## Wave 1 R1 验收与 W2 放行（2026-12-03）

| 单元 | 候选 → 双亲合并 | 总控在候选集成树的无缓存结果 |
| --- | --- | --- |
| S2 | `4b1b126` → `7c1718e`，首亲 `0a8be07` | 31 个授权路径、6 次署名提交。Biome 496 文件，13 包类型检查与构建，23/23 测试任务，100 文件、1012/1012 项。 |
| S3 | `e1b8797` → `1155a52`，首亲 `7c1718e` | 56 个授权路径、8 次署名提交。Biome 548 文件，14 包类型检查与构建，24/24 测试任务，107 文件、1037/1037 项。 |

- S2 已把 SVG 和 PNG 导出绑定到固定渲染器的不可变产物。总控在包含 S1 的树独立重跑 Chromium、Firefox、WebKit，复拍 14 张 UI 图。三个模板与海报的实际下载均有固定水印，四种码制的正对照均能识别，四件下载 PNG 各为 0 检出。[S2 报告](../reports/p3-ticket-museum.md)
- 京都、大阪、神户对应第 4、5、6 号。W2 缺中心站营业公里或缺折返核验依据时，票面保留实站名。三ノ宮正例中可选的 `actualRiddenKm: 587.9` 是未参与判定的夹具输入，不作为线路事实引用。按该例东京至大阪 556.4 km 和 JR 公布的大阪至三ノ宮 30.6 km，经大阪的同径合计为 587.0 km；原单元后续可省略该可选字段。[JR 第 86 条](https://www.jreast.co.jp/ryokaku/02_hen/03_syo/02_setsu/13.html) · [JR 西日本里程表](https://www.westjr.co.jp/company/ir/library/fact/pdf/2025/fact09.pdf)
- S3 在组件的实际写回调上复验 10/10，覆盖逆向和混合方向、合成来源、仅改备注、回执丢失后的同载荷重试、坏腿整批拦截。总控另在独立预览重拍 28 张主图与 10 张补图。软件渲染及正式 UI 连接持久库的闭环由 W2 实测。[S3 报告](../reports/p3-journey-vehicles.md)
- W0、S1、S2、S3 全部合入。[P3-W2 派单](p3-w2-exit-gate-brief.md)交独立 Codex 窗口，从本次调度文档发布点建树。Exit Gate 3 八项保持待验。

## Exit Gate 3 总控验收（2026-12-04）

W2 从 `de3e26d` 交回 `be684ab`，总控双亲合并为 `a4166e5`。41 个路径均在派单范围内，锁文件只增加三个 Web workspace 链接，6 次提交均有指定署名。以下结论对应生产构建。逐项操作、四配置明细、下载物和截图见 [W2 报告](../reports/p3-w2-exit-gate.md)。

| 项 | 总控判定与证据 |
| --- | --- |
| 1 工程与回归 | 通过。离线锁定安装、559 文件检查、14 包类型检查和构建通过。行政区几何加载首轮触及 5 秒超时，改用 20 秒上限后无缓存通过 107 文件、1037 项单测。入口及静态 JS 合计 181.6 KiB gzip。 |
| 2 双入口与事务 | 通过。Route 单腿、多腿、缺段补录及 Atlas 线路反向手选均能确认。第二腿失败整批回滚，应用层回执丢失时按原键原载荷重试只落一批。 |
| 3 区段与公里 | 通过。京阪样例 38/39 段、48.6/49.3 km。往返去重，44 个未知公里段仍计段数，已知公里分母为零时返回 null。历史映射反例使用专用测试目录。 |
| 4 实访与反污染 | 通过。探针留在完整备份，统计和地图只计合格实乘。京阪样例经过 38 段，实访 2 站和 2 个行政区，未确认车型计 0。 |
| 5 持久化与恢复 | 通过。Chromium、Firefox 实证 OPFS，Windows WebKit 走内存回退。三份真实 JSON、CSV、SQLite 下载分别恢复后六表、足迹和三张票面一致，坏文件保住原库。 |
| 6 纪念票与海报 | 通过。三款票与高清海报均有永久水印，四份 PNG 的四码制扫描零命中，四个阳性对照均识别。第 86 条适用正例为规则测试证据，正式关西页面在证据不足时显示实站名。 |
| 7 车辆与地图 | 通过。13 项先行资产对账、指定六系构造及 GLB 缓存由包测覆盖。正式页面以 225 系验证三档 LOD、软件渲染、显式确认和静态回退。Atlas 可由点亮区段或行政区查看乘车依据。 |
| 8 Web MVP 闭环 | 通过。全量 E2E 143 项含既有 126 项和 Gate 3 的 17 项。新增项在 Chromium、SwiftShader、Firefox、WebKit 分别为 10、3、2、2。总控在集成树完成 14 个机位的深浅色复拍，含 390×844 模拟手机视口。 |

正式海报核对了京阪起终站和上下车标记。中间站标签使用 14 字符缩写，同前缀站点可能重名。底层 Worker 在 COMMIT 回执丢失后关闭连接，自动重连恢复待后续。手机硬件、Expo 实机及正式历史轨道映射仍缺实证。阶段成果以本地 Web MVP 为界。

两个离线看板均经 Chromium 在 1440px 和 390px 宽度核对。项目看板 14 行包统计合计 1037 项，两页当前状态区域的 8 个与 14 个相对链接均有目标，页面无横向溢出。指令盘历史回放按原归档上下文重建校验通过（22 单元、357 个 Git 对象）。
