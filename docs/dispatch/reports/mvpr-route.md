# P3.5-W1-S2 · 从地图选两端与展开票价

- **Status** `READY_FOR_MERGE`
- **工作树** `E:\Workteree\SENKIRO\mvpr-route`
- **分支** `feat/mvpr-route`，集成目标 `integration/phase-3.5`
- **开工基线** `a471ffe7352ff64664e348b0a02742cd4fa27baf`。2026-12-05 核对实际路径、分支和 HEAD，`git status --porcelain=v1 --untracked-files=all` 无输出。W0-S1 合并 `2e0f089`、W0-S2 合并 `f0f5632` 均为其祖先。总控放行时已完成离线冻结安装。
- **实现 HEAD** `84be2c7b18555158004ff1b1cb90f4ef673f3ea1`。本报告在该提交之后。2026-12-06 收尾时集成线为 `9698b7a7f21f1c0a5d8a54780446de8cf0b5b599`，基线以来的新增差异均为文档。
- **实际贡献** Codex 实现、测试、实拍和写报告。保留 Git 的作者和提交者配置。共同作者仅 Codex。两份 W0 研究作为带来源的独立上游交付引用。

## S0 · 图 10 基线

按照原图的商圈（大阪·梅田 → 京都站）、`2026-12-04`、不限时、纸质车票，在 Windows 普通 Chromium 窗口 1440×900 打开未修改的正式 Route。12 个方案中操作第 1 个 `itin-9607e5d15a72f19d`，实际乘车段为东海道新干线新大阪→京都的 のぞみ。鼠标点击和逐次 Tab 后按 Enter 均把 `aria-expanded` 从 false 改为 true，并写入正确的 `plan`。两次展开后，按钮仍是 `document.activeElement`，抽屉 `scrollTop` 均为 610 px。详情顶端约 y=2512 px，而抽屉可见底边约 y=840 px。详情排在 12 张方案卡之后，按钮变成「收起方案详情」，当前可见区域没有出现行程。展开仅改页面选择状态，方案查询键未加入 `plan`。旧选站行为以源代码核对，Atlas 点选写 `station` 或 `complex`，Route 规划消费 `from` 和 `to`。

已打开原图 `E:\Workteree\SENKIRO-evidence\2026-12-04\originals\10.png`，并逐张打开证据目录中的 `s0-{mouse,keyboard}-{before,after}.png`。鼠标前图焦点在抽屉关闭按钮，后图在方案展开按钮。键盘两图焦点都在方案按钮，只有后图显示收起。

## S1–S4 · 实现与断言

- S1 总控验收步序。点「从地图选起点」，点大阪梅田枢纽，列表有 7 个成员。确认 `sk:station:kansai:jr-west-osaka` 后才写 `from`，焦点回起点输入。输入但尚未确认的「京都」保留。点地图选终点，点京都枢纽得到 4 个成员，选 JR 西日本后 Esc 或「取消选站」。终点仍未提交，日期和起点保持，焦点回终点地图入口。再次取候选并确认 `sk:station:kansai:jr-west-kyoto`，只写 `to`。再次确认同一终点保持相同精确 ID。交换后两边 ID 互换。现有 Route 客户端用例验证取消与迟到结果抑制。选站列表复用 Atlas 目录的名称、运营商、站号和地图归属。使用既有站点符号与文字，无新增官方图片。
- S2 详情紧跟所选方案，标题获焦并进入可视区域，Tab 下一步可到「费用拆解」并直接定位。收起回原按钮。真实图 10 机位复拍验证同一 `plan`、展开行程和可达费用。换乘条目及原地下导览回调由 Web 定向回归覆盖。重新计价的等待和失败呈现在对应方案。未注入真实 Worker 崩溃。
- S3 同一方案按同日期、同席别比较两种票种。两边有价且分项一致时合写一条。金额有差异或一边未知时分别呈现，可切换所读拆解。试算随方案保留票种选择，旧链接的 `ticket` 继续作为初始报价和路线排序的票种偏好。Green Car 作为普通自由席、普通指定席之外的互斥席别。已知旺季的 のぞみ 去掉自由席，2026-12-25 已实测。无资料的分项没有金额，合计字段保留 `null`。
- S4 Route 页面内可独立查询普通运价。方案内入口预填实际乘车站和乘车日，不覆盖 route 的 `from`、`to` 或 `plan`。具体列车、席别和附加券仍在方案详情中选择。旧 `module=tickets` 的精确端点与日期可以恢复，旧自由文本保留在输入框等待明确选站。对 Journey 使用同一 Worker 报价及 Kansai 规则上下文。
- A-K01、A-K02。日根野→临空城 4.2 km，临空城→关西机场 6.9 km。两条正式边带可追溯来源，既有 Osaka Metro 44 个未知距离用同一列表断言保持 `null`。W0 查过 2026 年版，此轮回查了 2025 年版第 2 页。机场线仅落地这两个有据里程，未新增机场线班次与票价范围。[JR 西日本 2025 营业线区表](https://www.westjr.co.jp/company/info/issue/data/pdf/data2025_07.pdf#page=2)

## 交给 W1-S3、W1-S4 与 W2 的报价账样

来源核对日 2026-12-05。金额为成人单程日元，乘车日期按日本当地日期。京都及新大阪均区分 JR 西日本在来线与 JR 东海新干线成员 ID。

| 区间、服务与查询的乘车日 | 票种与适用性 | 基本运价 | 指定席与另付边界 | 合计及依据 |
| --- | --- | ---: | --- | --- |
| 大阪→京都，JR 西日本新快速普通车，2026-12-05 | 普通 IC 或纸质车票，同价 | 580 | 普通车样例无附加费用。个别 A 座席列车另有专售产品，本段新快速方案未核实具体编组 | **580**。[JR 西日本特定区间普通运价](https://www.jr-odekake.net/ticket/guide/ebook/pages/pageindices/index40.html) |
| 新大阪→京都，のぞみ自由席，2026-12-05 | 普通纸票配自由席特急券。普通储值 IC 返回 `UNSUPPORTED` | 580 | 自由席特急费另付 870 | **1,450**。[JR 西日本东海道・山阳新干线表](https://www.jr-odekake.net/railroad/ticket/guide/express_tickets/pdf/shinkansen_ryoukin.pdf#page=1) |
| 新大阪→京都，のぞみ普通指定席，2026-12-05 | 普通纸票配指定席特急券 | 580 | 另付 2,500 的特急券已含普通指定席，指定费不再加一项 | **3,080**。[JR 东海旅客营业规则别表第 2 号](https://railway.jr-central.co.jp/ticket-rule/cjr-regulation/_pdf/000045002.pdf) · [JR 西日本对应区间表](https://www.jr-odekake.net/railroad/ticket/guide/express_tickets/pdf/shinkansen_ryoukin.pdf#page=1) |
| 新大阪→京都，のぞみ Green Car，2026-12-05 | 普通纸票配 Green 适用特急券和 Green 费用 | 580 | Green 适用特急费 1,970 已含该席别指定，Green 费用 1,300 单列。附加小计 3,270 | **3,850**。[JR 西日本 Green 与东海道新干线表](https://www.jr-odekake.net/railroad/ticket/guide/express_tickets/pdf/shinkansen_ryoukin.pdf#page=1) |
| 新大阪→京都，のぞみ自由席，2027-04-01 | 普通纸票请求，超出本版已核实的自由席日历 | 580 | 自由席特急费 `MISSING_DATA`，金额 `null`，仍可展开规则来源 | **`null`**。[JR 西日本基本运价](https://www.jr-odekake.net/ticket/guide/ebook/pages/pageindices/index40.html) · [JR 东海 のぞみ 全车指定席日历](https://railway.jr-central.co.jp/nozomi/) |
| 大阪梅田→京都河原町，阪急京都线特急，2026-12-05 | 普通 IC 或纸票，适用服务可加 PRiVACE | 410 | Green Car 与 GranClass 不适用，服务候选不显示。若选 PRiVACE，另付 500 | 普通车 **410**，PRiVACE **910**。[阪急运价](https://www.hankyu.co.jp/ticket/fare.html) · [PRiVACE](https://www.hankyu.co.jp/privace/index.html) |

东海道のぞみ、ひかり、こだま的选项含有据的 Green Car，东海道新干线无本单支持的 GranClass 产品。GranClass 需按运营线路、编组和相应票种核定，不能从有 Green 的事实推断。[JR 东海车内服务](https://railway.jr-central.co.jp/oversized-baggage/) · [JR 东日本 GranClass 运行范围](https://www.jreast.co.jp/granclass/index.html)

- **合并计价的反例**。连续的新干线京都→新大阪和 JR 西日本新大阪→大阪可按等价规则合并一次 JR 基本运价 580，新干线自由席费仍仅属于第一腿。若两段 JR 中间夹了阪急，按各独立部分计费，禁止把非连续 JR 拼成一张。阪神和近铁实际直通还有各自的分项和联络适用条件，纸票可报价的联络边界不自动套到 IC。
- **重复加价的反例**。同一 のぞみ 乘车段同时请求普通指定席和 Green，或两次提交普通指定席，返回 `UNSUPPORTED` 与 `totalAmountYen: null`，冲突附加分项没有金额。EX 一体商品按其商品价结算，券面中的乘车与特急语义可以拆开记录。产品已经包含的乘车券、特急券和指定席不能再向同一乘客收一次。本次报价的普通纸票样例与 EX 一体商品是不同产品。[EX 官方取票及商品边界](https://expy.jp/reservation/geton_ticket/)
- **异价机位**。已支持的实际关西用例有同价、单边不适用和部分金额。本单未取得同一成人实际行程、同一席别下两边都可报价且金额不同的可靠例证。另用标记为演示的 `410 / 420` 夹具逐图验证显示和纸票拆解切换。该夹具不可作为可售票价或票册事实。

## Contract Requests

| 交接给 | 输入、输出与 null 语义 | 总控验收反例 |
| --- | --- | --- |
| W1-S1 Map、W2 Exit | Route 导出 `RouteMapSurfaceProps`，输入 `endpoint: 'from' \| 'to'`、`region`、`theme`、`lang`、可空 `near: SkId<'station'> \| undefined`。Map 回调 `onCandidates(readonly RouteMapCandidate[])`，每项有 `kind` 和精确 `id`，复合体的 `hub` 可为 null，空数组表示当前无候选。Route 展开复合体成员与消歧，确认后只提交成员站 ID。取消回调无载荷，关闭会话后其候选不能进入下一次选站。本树用正式 Atlas 渲染器在 Route 内提供选站窗口。W2 注入共享主图时负责遮挡、Escape 优先级和返回焦点 | 同坐标、同名站按 ID 区分。线条、空白或目录外站点不选作端点。取消不得产生端点变更或遗留地图会话 |
| W1-S3 Journey | `routeService.fare(ItineraryFareRequest)` 返回 `{ id, result: Promise<ItineraryFare> }`，用同一个 `routeService.cancel(id)` 取消。每腿传 `legId, boardStationId, alightStationId, segmentIds, operatorIds, railLineIds, servicePatternId, serviceCategory, throughServiceId, surcharges`，查询外层传 `itineraryId, travelDate, ticketType`。无直通的 `throughServiceId: null`，席别产品通过服务事实和 `kansaiFareProductsForDate`。有候选行程时可用 `fareRequestOf`，已有精确路径的其他宿主可用 `createKansaiItineraryFareContext(graph, servicePatterns)` 和 `calculateItineraryFare` | `status !== 'OK'` 的 `totalAmountYen` 为 null，引用各分项与来源但交给乘客确认实付。跨腿合计不能复制到每腿。旧记录读取和写入同批回滚由 Journey 验收 |
| W1-S4 Museum | 保留 `components[].kind`、`quote.request.surchargeType`、`quote.breakdown[].productKind`、`amountYen`、规则及来源。附加产品在请求中有专属标识，Green 的附加小计已包含其两条子项。纸票可有一个商品承载多种业务语义，独立附加券可以另列 | 一体产品只按一件应付商品合计。未证明发行范围时沿用真实出发到达，不能推成「市内」或将缺额画作 0 円 |
| W2 Exit | 迁入的普通价组件 `TicketsCalculator` 可用 `seed?: { from, to, date }`，三字段均可 `undefined`。在 Route 内使用局部输入，旧电子链接示例 `/?module=tickets&from=sk:station:kansai:jr-west-osaka&to=sk:station:kansai:jr-west-kyoto&date=2026-12-05&ticket=paper`。Route 方案深链保留 `plan`，旧 Tickets URL 的导航与 Museum 分流由 Exit 管理。共享 `packages/contracts` 无新增字段 | 检查后退与刷新、旧自由文本、跨模块草稿保留、主图归属。旧 `apps/web/tests/e2e/route.spec.ts` 的 “fare calculator quotes from the itinerary jump” 仍期待从 Route 跳成 Tickets，W2 修改为已迁入的 Route 结果与旧直链两条断言。该处属于 Exit 写区 |

## S5 · 逐图观察

证据根目录 `C:\Users\Morii\.codex\visualizations\2026\12\05\01a24637-851c-7cc3-b708-57a33ac1467b`。原始机位保存在根目录 `s0-*.png`，第一轮在 `s5-first`，复拍在 `s5-final`。下表每行的 `-light.png` 与 `-dark.png` 均已分别打开。桌面 1440×900，窄屏 390×844，DPR 1。Playwright 用 Atlas 调试接缝定位相同地理机位，点选为普通 Chromium 的实际鼠标事件或窄屏触点。

| 复拍文件前缀 | 浅色观察 | 深色观察 |
| --- | --- | --- |
| `desktop-01-map-origin` | 大阪成员、运营商和确认按钮可见，列表内可滚动 | 站名、选择点和确认按钮可辨识，白色地图署名已限高 |
| `desktop-02-destination-before-cancel` | 已选大阪、京都草稿和取消按钮同屏 | 未提交的京都仍在输入框，取消按钮、候选地图清楚 |
| `desktop-03-detail-before` | 第 1、2 个方案卡并列，1,450 与 580 清楚 | 深色卡边界、两张展开按钮和金额可见 |
| `desktop-04-detail-after` | 所选卡充满该行，紧接「方案 1 · 行程」，键盘焦点轮廓可见 | 标题焦点、のぞみ实际端点和「费用拆解」仍可读 |
| `desktop-05-same-fare` | IC 卡 / 纸质车票合一，报价 580 | 580 总价只出现于一条票种摘要，下一行是 580 基本运价 |
| `desktop-06-different-fares-synthetic` | 410 和 420 分列，已选纸票，树显示 420，底部保留演示说明 | 两个单选项、金额和演示说明可辨 |
| `desktop-07a-green-total` | 纸票 3,850，基础 580，附加小计 3,270。IC 无金额 | 深色下金额、纸票选中态和费用树清楚 |
| `desktop-07-green-add-on` | 1,970、1,300 为 3,270 下的独立明细，官方链接和生效期可见 | 细分边界、链接与子项金额对齐 |
| `desktop-08-partial-fare` | 2027-04-01 可读，基础 580，附加缺失，票种区无合计 | 两边未知原因、缺失行和基础金额有区分 |
| `mobile-01-map-origin` | 地图、候选和确认可触达，列表需向下滚 | 深色下地图点与候选可用，白色署名单独滚动 |
| `mobile-02-detail-after` | 所选卡下直接出现标题、「费用拆解」及实际端点，长站名换行 | 标题和费用跳转可见，段落不横溢 |
| `mobile-08-partial-fare` | 票种结果堆叠，基础 580 与缺失分项无挤压 | 580 对齐于基础行，缺失状态与收起按钮均可见 |

首轮点选探测发现 Atlas 展开的长署名覆盖点击点。Route 内限制署名最大高度并保留滚动，同点重测已点到画布。第一轮展开卡右侧留白，最终复拍改用整行展开并增加费用跳转。窄屏仍使用既有抽屉纵向滚动，主图长署名会从宿主面板上方露出一线，归 Map/Exit。诊断区域保留底层规则原文，个别原因仍为英文。

## 验证与写区

| 命令 | 退出码与结果 |
| --- | --- |
| `git merge-base --is-ancestor 2e0f089 a471ffe`、`git merge-base --is-ancestor f0f5632 a471ffe` | 各 0，已验 W0 双前置 |
| `pnpm exec biome check --error-on-warnings <本单改动的源码和测试>` | 0 |
| `pnpm --filter <包> typecheck`，包为 `@senkiro/web`、`@senkiro/route-engine`、`@senkiro/fare-engine`、`@senkiro/data-kansai` | 各 0 |
| `pnpm --filter @senkiro/data-kansai test tests/kansai-operating-km.test.ts` | 0，29 项 |
| `pnpm --filter @senkiro/fare-engine test tests/kansai-itinerary.test.ts tests/kansai-golden.test.ts` | 0，148 项 |
| `pnpm --filter @senkiro/route-engine test` | 0，47 项 |
| `pnpm --filter @senkiro/web test tests/route-` | 0，41 项。jsdom 输出其既有的 `scrollTo` 警告 |
| `pnpm --filter @senkiro/web build` | 0。Vite 报长块体积提示 |
| `$env:SENKIRO_E2E_PORT='27654'; pnpm --filter @senkiro/web exec playwright test 'tests/e2e/exit-gate-2.spec.ts' --project=chromium --grep 'runs through\|reprices\|Tickets quotes'` | 0，7 项。四种跨社直通、京阪与新干线席别、旧 Tickets 直达 |
| PowerShell 启动本机生产预览后，`node apps/web/tests/mvpr-route/verify.mjs` | 0。四组真实页面交互、两组异价夹具。生产页面脚本断言无 pageerror，截图时检查页面无横向溢出 |
| `git diff --check a471ffe...HEAD` | 0 |

首次定向 Exit Gate 2 复跑因自动审批额度未启动。恢复后一次项目参数写法错误退出 1，按 `--project=chromium` 复跑退出 0。早期试跑的地图遮挡、摘要布局和定向检查问题已整改。未测实体手机、其他浏览器、全仓测试、主图与正式 URL 集成、真实 Journey 写入、真实异价双可售产品以及完整的车厢运营日历。生产应用在本单基线的未覆盖区间继续返回未知或不支持。

- **Owned Paths** 全部差异落在 Route、Tickets 计算器、路线 Worker、Web 授权定向测试、路线和票价引擎、关西授权服务及机场里程文件、以及本报告。完整清单由 `git diff --name-only a471ffe...HEAD` 核对。
- 图像和日志均在证据目录。合成金额仅用于测例。提交包含源码、测试和交接报告。

## R1 · 站名覆盖计数（2026-12-06）

- **Status** `READY_FOR_MERGE`
- **开工基线** `3b6aaada39cc8287558278dd173db308c6a4d537`。核对实际工作树 `E:\Workteree\SENKIRO\mvpr-route`、分支 `feat/mvpr-route`、HEAD 与干净状态。
- 日根野、临空城、関西空港因 `operating-km.ts` 的 `jrWestAirport` 核实里程进入覆盖集。覆盖计数由 356 改为 359。用例名与注释均写明三站及来源，三语叠加仍为 310 条，其余断言照旧。

| PowerShell 命令 | 退出码 | 结果 |
| --- | ---: | --- |
| `pnpm --filter @senkiro/data-kansai test` | 0 | 9 个测试文件，74 项通过 |
| `pnpm check` | 0 | 14/14 个任务成功，10 个缓存命中 |
| `pnpm test` | 0 | 27/27 个任务成功，23 个缓存命中 |
| `pnpm build` | 0 | 14/14 个任务成功，10 个缓存命中。Vite 提示长块体积 |

行政区几何用例未触发 5 秒超时，无需单独复跑。本次由 Codex 修改、验证及写交接，按集成树 `HANDOFF_PROTOCOL.md` §2 第 5 条署名。集成目标为 `integration/phase-3.5`。
