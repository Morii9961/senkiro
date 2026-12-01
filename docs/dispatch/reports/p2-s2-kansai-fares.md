# 交接报告 · P2-S2 关西运价

- **状态**（Status）`READY_FOR_MERGE (P2-S2 Metro patch)` · M1–M3 已合入，Osaka Metro 缺失站对 `pricingUnits` 补丁与回归测试已完成。
- **分支**（Branch）`feat/p2-kansai-fares`
- **本轮集成基线**（Base Commit）`5cbb642`（已合并 `origin/integration/phase-2`）
- **最新绿灯代码提交**（Head Commit）本轮补丁提交为当前分支 `HEAD`（前序 M1–M3 绿灯代码提交为 `ccd14e2b0721358a838343395926ac4fc8f29bad`，已于 `19e738e` 合入 `integration/phase-2`）。
- **合入点** `19e738e`（M1–M3），本次核验前已合并 `origin/integration/phase-2`（`5cbb642`）。
- **工作树** `E:\Workteree\SENKIRO\p2-kansai-fares`
- **工具**（Model Used）Codex（GPT-6，M1–M3） / Gemini（Osaka Metro 补丁接手）

## 补丁完成摘要 · P2-S2 Metro patch

已按 [主控合入核验 §6.8](../phase-2/README.md) 完成合入后补丁：移除 `packages/fare-engine/src/packs/kansai/private.ts` 中 Osaka Metro `pricingUnits` 的 `billedPath.totalOperatingKm ?? 0` 兜底；当 `metroFareDistance(request.originStationId, request.destinationStationId)` 无记录时，`pricingUnits` 直接返回空数组 `[]`（由引擎给出 `MISSING_DATA`），同时保留已核实站对的官方运价计算キロ与 `metro-fare-zone:` 区数覆盖，且不影响 44 个营业キロ留空区段按别表 2 站对值计价及其他包（含 Kanto JR）行为。并在 `packages/fare-engine/tests/kansai-operators.test.ts` 新增回归测试，直接断言缺失站对且 `totalOperatingKm > 0` 时 `pricingUnits` 返回 `[]`，同时断言 `calculateFareQuote` 返回 `MISSING_DATA`、`totalAmountYen: null`、`breakdown: []`。

### 一键复制启动提示词（交接历史留存）

````markdown
你现在接手 SENKIRO Phase 2 的 P2-S2 关西运价单元，从 Codex 续做 Osaka Metro 缺失站对补丁。用简体中文交流与写交接报告，用英文写 Git 提交说明。

1. 复用现有工作树 `E:\Workteree\SENKIRO\p2-kansai-fares`，分支 `feat/p2-kansai-fares`。`ccd14e2` 是 M1–M3 的绿灯代码提交，随后只有交接报告更新。M1–M3 已由主控以 `19e738e` 合入 `integration/phase-2`。交接时本地 `origin/integration/phase-2` 为 `5cbb642`。先读本报告和 `docs/dispatch/HANDOFF_PROTOCOL.md`，用 `git status --short --branch`、`git log -5 --oneline` 核对现状。先确认工作树干净及补丁尚未完成，再执行 `git merge origin/integration/phase-2`，随后执行 `pnpm install --offline --frozen-lockfile`。合并后读 `docs/dispatch/phase-2/README.md` §6.8 和规范 `docs/03-phase2-route-fare-spec.md` §4.2、§5.2、§5.4。遇到别人的未提交改动，先保留并报告。
2. 只改 `packages/fare-engine/**` 和 `docs/dispatch/reports/p2-s2-kansai-fares.md`。定位 `src/packs/kansai/private.ts` 的 Osaka Metro `pricingUnits`。`metroFareDistance(origin, destination)` 无记录时返回空数组 `[]`，让引擎得到 `MISSING_DATA`。保留已核实站对的官方运价计算キロ和区数覆盖。不得用 `billedPath.totalOperatingKm`、估算或插值作为 Metro 缺表时的价格依据。44 个 Metro 区段营业キロ已获准留空，继续以别表 2 的站对值计价。保持其它包特别是 Kanto JR 行为、现有公开导出及依赖不变。
3. 在 `packages/fare-engine/tests/kansai-operators.test.ts` 补回归：构造站对查无官方值、但轨道路由完整且 `totalOperatingKm > 0` 的 Metro 用例。直接断言规则包的 `pricingUnits` 返回 `[]`，同时从 `calculateFareQuote` 断言 `MISSING_DATA`、`totalAmountYen: null`、`breakdown: []`。只断言公开报价仍可能被 `evaluate` 的早退挡住，未能发现单位兜底。已有真实图测试覆盖站对值存在且轨道 `operatingKm` 为 `null` 的正常报价，继续通过。
4. 执行 `pnpm --filter @senkiro/fare-engine check`、`pnpm --filter @senkiro/fare-engine test`、`pnpm check`、`pnpm build`、`pnpm test`。在报告记录实际命令、结果、待办完成情况和路径范围。绿灯后把补丁、回归和报告放进一个提交，末尾附 `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`。报 `READY_FOR_MERGE (P2-S2 Metro patch)`，附提交 SHA，交 Phase 2 主控核验与合入。不要 push。新增契约需求写入报告 `## Contract Requests` 并停下。
5. 主控角色另有 `docs/dispatch/phase-2/P2-COORD-HANDOFF-GEMINI.md`，由独立会话负责。Morii 的 10 例人工抽查及 `P2-W2` Worker、浏览器和 Exit Gate 2 仍按主控流程推进。
````

## 改动路径核对

本轮合并 `origin/integration/phase-2`（`5cbb642`）后，相对 `origin/integration/phase-2` 的全部改动共 3 个文件，100% 位于 `ownedPaths` 范围（`packages/fare-engine/**` 与本报告）：

- `docs/dispatch/reports/p2-s2-kansai-fares.md`
- `packages/fare-engine/src/packs/kansai/private.ts`
- `packages/fare-engine/tests/kansai-operators.test.ts`

（前序 M1–M3 范围 `git diff --name-only 5d77039...ccd14e2` 的 18 个路径亦全部位于 `ownedPaths` 范围，并已于 `19e738e` 合入。）

## 里程碑完成情况

- [x] M1 · JR 规则包与夹具测试（`40e548d`）。
- [x] M2 · 六家普通运价、四处连络计价规则和座席附加费（`3378b6d`）。
- [x] M3 · 方案运价、Worker 座席回读与真实数据黄金对账（`ccd14e2`）。
- [x] 合入后补丁 · 缺失 Osaka Metro 官方站对时从 `pricingUnits` 返回 `[]`，并补上述回归（本轮提交）。

## M1 · JR 规则核实（规范 §5.3）

- 大阪近郊区间适用第 156 条第 2 号ロ与第 157 条第 2 项。普通票按合资格经路中的最低运价计价，适用范围内不能折返、重复经过同一站或途中出闸。第 69 条第 1 项第 6 号是山科—近江盐津以远的湖西线特例，第 7 号是大阪以远经环状线至天王寺以远的天满侧特例，所涉线路或端点超出营业キロ覆盖集。第 70 条的粗线图适用于东京。 [JR 西日本第 3 章](https://www.jr-odekake.net/ticket/guide/assets/pdf/stipulation/2026/covenant2-03.pdf) · [第 4 章](https://www.jr-odekake.net/ticket/guide/assets/pdf/stipulation/2024/covenant2-04.pdf) · [近郊区间说明](https://www.jr-odekake.net/ticket/guide/ebook/pages/pageindices/index47.html)
- 干线采用第 77 / 84 条表 A。大阪电车特定区间适用第 78 / 84 / 140 条，价表含车站无障碍费。特别区间适用第 79 条第 1 项及别表第 2 号イの 7。新干线京都—新大阪按 JR 东海第 16 条视为同线，JR 西日本第 80 条第 1 项第 1 号允许采用适用的电车特定或特别区间运价。新大阪连续同向跨 JR 西日本、JR 东海时用一笔里程计价。 [干线表 A](https://www.jr-odekake.net/ticket/guide/ebook/pages/pageindices/index18.html) · [电车特定](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_00_futsu.pdf) · [特别区间](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) · [JR 东海旅客营业规则](https://railway.jr-central.co.jp/ticket-rule/cjr-regulation/_pdf/000044970.pdf)
- ICOCA 第 19 条按成人单程普通运价扣款，按最低运价、同价取短的顺序计价。JR 西日本关西在来线覆盖内使用与纸票相同的运价表。京都—新大阪新干线普通纸票与 Smart EX、IC 定期等商品条件不同，普通储值 IC 请求返回未计价。 [ICOCA 约款](https://www.jr-odekake.net/icoca/pdf/covenant_iccard.pdf) · [JR 东海 TOICA 新干线说明](https://toica.jr-central.co.jp/howto/railway/shinkansen.html)
- 京阪神 JR 改定于 2025-04-01 实施。普通运价按 2025-04-01 至 2026-03-13、2026-03-14 起的规则版本登记，已核实的价格表相同。截至 2026-11-30，尚未在核对的运营商资料中发现覆盖集 JR 普通运价于 2026 年 12 月改定的公告。 [JR 西日本改定公告](https://www.westjr.co.jp/press/article/2024/05/page_25166.html) · [2026 年规则修订](https://www.jr-odekake.net/ticket/guide/assets/pdf/stipulation/2026/passenger_business_rules0227.pdf)
- 京阪 2025-10-01 实施普通运价改定并取消原先单收的无障碍费。近铁现行官方表标为 2026-03-14。其余私铁、地铁的票种条款与价格版次见下节。 [京阪运价改定](https://www.keihan.co.jp/traffic/unchinkaitei_2025/) · [近铁价表索引](https://www.kintetsu.co.jp/gyoumu/kippu/eigyoukirotei.html)

## M2 · 六家普通运价、直通边界和附加费

- 普通运价采用运营商的成人单程表。阪急表含 2023-04-01 起的无障碍费，京阪现行表自 2025-10-01，阪神采用 2026-03-14 规则版，近铁普通运价表自 2023-04-01、现行合订本为 2026-03-14，Osaka Metro 别表 2 为 2025-01-19 版，京都市营地铁采用 2025-10-01 指南。单社通常成人储值 IC 与纸票使用同一普通基准的金额表，月度优惠、特殊 IC、其他商品和跨社折扣不使用这个基准作推定。 [阪急](https://www.hankyu.co.jp/traveler/01_ryoryaku.pdf) · [京阪](https://www.keihan.co.jp/traffic/ticket/information/terms/assets/pdf/terms-003-01_20251001.pdf) · [阪神](https://www.hanshin.co.jp/ticket/yakkan/pdf/hanshin-passenger.pdf) · [近铁](https://www.kintetsu.co.jp/gyoumu/kippu/pdf/kirotei_20260314.pdf) · [Osaka Metro](https://subway.osakametro.co.jp/guide/fare/fare/price.php) · [京都市营地铁](https://www2.city.kyoto.lg.jp/kotsu/webguide/ja/fare/fare_tika.html)
- Osaka Metro 以别表 2 的距离与区数对应站对，项目 ID 排序后登记 71 站、2,481 个站对和 6 个特殊区数。已核对 PDF 文字层坐标、重复站名的行列值一致性、四个公告留空的位置及三个实际 `operatingKm: null` 的路径。 `pricingUnits` 提供运价计算キロ，物理里程保留 `null`。 [Osaka Metro 别表 2](https://subway.osakametro.co.jp/guide/libray/unsoyakan/20250119_ryokakueigyoukisoku_bessi.pdf)
- 天神橋筋六丁目的指定短距离站对两社各减 10 日元，纸质连络券和储值 IC 适用。纸票销售范围内其他已核实的站对按两社普通运价；未确认的 IC 组合拒绝。 [阪急连络运输规则](https://www.hankyu.co.jp/traveler/12_renraku.pdf) · [Osaka Metro 相互直通](https://subway.osakametro.co.jp/guide/fare/various_fares/mutual_price/price_sogo.php/1000)
- 竹田与御陵分别按京都市公布的站对折扣。大阪難波依阪神连络运输规则第 7 条及别表 1 第 4 号处理符合范围的普通纸票。直通条件无法确认的组合保留未计价。 [京都市连络运价](https://www.city.kyoto.lg.jp/kotsu/page/0000240757.html) · [阪神连络运输规则](https://www.hanshin.co.jp/ticket/yakkan/pdf/hanshin-contacttransportation.pdf)
- 新干线指定席按 JR 东海的 2026、2027 年度季节表，はるか指定席按已核实的 2026 年度表处理。新干线单笔报价可用 `pack:nozomi`、`pack:hikari`、`pack:kodama` 表明列车类别。方案取乘车段的列车类别。东海道新干线普通储值 IC 仍拒绝。 [JR 东海季节日历](https://railway.jr-central.co.jp/ticket-rule/cjr-regulation/_pdf/000045169.pdf) · [JR 西日本 2026 年度季节日历](https://www.jr-odekake.net/ticket/guide/ebook/pages/pageindices/index52.html)

## M3 · 方案运价与真实数据对账

- `calculateItineraryFare(request, context)` 已从包入口导出。调用方预先构造规则包、轨道索引和 `serviceFareProducts`，通过闭包注入 Route Engine。方案按实际区段拆分，连续 JR 可通算，私铁隔开的 JR 分开计价。四处直通边界都在真实图上单独验证。
- 每个已选附加产品都有独立 `surcharge` 组件，保留 `quote.request.surchargeType`。必选组缺选或多选、`unsupportedRequired` 都用未计价组件表达。旧 `hinotori` 返回 `UNSUPPORTED`，原因是「未指定ひのとり座席档位」。Worker 回读测试核对了每个选项的原值。
- 只有全部组件为 `OK` 才生成方案总价与费用拆解树。树中的计价项含条文号、官方 URL、规则版本、生效日及三语标签。站名与运营商名采用场景数据中已有的译名，缺失时用日文。
- 真实 `@senkiro/data-kansai` 图上通过 110 例有价、22 例未计价。JR 基础票 36 例，含近郊 IC 长经路和新大阪边界，另有 JR 附加费 9 例。六家各至少 8 例，京阪另含 1 例特定区间。直通 9 例，座席附加费共 16 例。直通的 9 例用已核对的竹田与御陵官方站对金额。四处边界的方案行为另有独立测试。

- 规则包从 `@senkiro/fare-engine/packs/kansai` 使用 `createKansaiFarePacks(graph)` 装载。旧 `createKansaiPlaceholderPack()` 保留为弃用入口，调用时提示加载真实规则包。

### 覆盖边界

- 近铁经竹田的已核实站对包含普通纸票与储值 IC。京阪经御陵的已核实短程折扣包含普通纸票与储值 IC。御陵较远站对、天神橋筋六丁目超出已验证 IC 折扣范围的组合，以及大阪難波尚未核实范围与金额的跨社 IC 组合均保留未计价。 [京都市 2025 年度交通资料](https://www2.city.kyoto.lg.jp/shikai/img/joho/kankobutsu/aramashi/R7/15.pdf#page=7) · [近铁 IC 规则第 15 条](https://www.kintetsu.co.jp/gyoumu/ic/kitei.pdf?260108=#page=2) · [京都市御陵运价问答](https://www.city.kyoto.lg.jp/kotsu/page/0000204850.html)
- 东海道新干线指定席季节表覆盖 2026-04-01 至 2028-03-31。はるか指定席季节表覆盖 2026-04-01 至 2027-03-31，项目内はるか路径为京都—新大阪。日期超出对应季节表时指定席返回 `MISSING_DATA`。
- Osaka Metro 的 `evaluate` 与 `pricingUnits` 均会在别表 2 缺值时拒绝/返回 `[]`（不再使用 `billedPath.totalOperatingKm` 兜底），已由直接调用 `pricingUnits` 与公开 `calculateFareQuote` 回归测试覆盖。44 个营业キロ留空区段继续按别表 2 站对值计价。覆盖外区段、较早且没有有效表的日期、特殊 IC 产品均按可用资料返回未计价。Morii 的 10 例人工抽查由 Exit Gate 2 执行。

## 实际执行的验证

### 本轮 Osaka Metro 补丁验证（2026-12-01，合并 `origin/integration/phase-2@5cbb642` 后）

- `git merge origin/integration/phase-2` → Exit `0`（clean merge，无冲突）。
- `pnpm install --offline --frozen-lockfile` → Exit `0`（12 个工作区项目锁定依赖已最新）。
- `pnpm --filter @senkiro/fare-engine check` → Exit `0`（Biome 检查 31 个文件 0 错 0 警，`tsc -p tsconfig.json --noEmit` 通过）。
- `pnpm --filter @senkiro/fare-engine test` → Exit `0`（6 个测试文件、221 例全通过；其中 `tests/kansai-operators.test.ts` 23 例含新增 Osaka Metro 缺失站对回归，真实图 `operatingKm: null` 3 例与既有 Kanto JR 29 例、黄金对账 132 例均通过）。
- `pnpm check` → Exit `0`（Biome 检查 413 个文件 0 错 0 警；`turbo run typecheck` 11/11 任务成功，10 个命中缓存，`@senkiro/fare-engine:typecheck` 实跑通过）。
- `pnpm build` → Exit `0`（`turbo run build` 11/11 任务成功，10 个命中缓存，`@senkiro/fare-engine:build` 实跑通过）。
- `pnpm test` → Exit `0`（`turbo run test` 19/19 任务成功，18 个命中缓存，`@senkiro/fare-engine:test` 实跑 221 例通过）。

### 前序 M1–M3 与主控合入验证记录（留存）

- `git merge origin/integration/phase-2` 快进至 `5d77039`，包含 CR-01 和 P2-D1 M1。
- `pnpm install --offline --frozen-lockfile` 初次因沙箱写权限失败，获准后通过。合并 CR-01 与 P2-D1 M1 后重新执行通过，共安装 12 个工作区项目的锁定依赖。
- `pnpm --filter @senkiro/fare-engine check` 通过，覆盖 M1、M2、M3。
- `pnpm --filter @senkiro/fare-engine test` 通过。M1 53 例，M2 75 例，M3 220 例，包括既有 Kanto JR 的 29 例和真实图的 132 例黄金用例。
- `pnpm check` 通过。Biome 检查 390 个文件，11 个类型检查任务成功。
- `pnpm build` 通过。Turbo 复用了未变更项目的工作树缓存，本轮运价包重新构建。
- `pnpm test` 通过。19 个任务成功，本轮运价包重新测试。Web 测试日志中有 jsdom `scrollTo` 提示，Web 的 121 例通过。

- 主控在合入点 `19e738e` 用 `TURBO_FORCE=true` 复跑 `pnpm check`、`pnpm build`、`pnpm test`，全仓 913 例通过，运价包 220 例通过。这是主控合入记录，供区分本地验证与集成验证。
- 本次交接只核对 Git 合入关系、工作树状态、改动路径与文档差异，未重跑包级、全仓或浏览器 E2E。Osaka Metro 待补丁仍无回归测试结果。

## Contract Requests

**CR-01 · 已裁定并合入 `c9f4f67`。** 近铁要求普通乘车券、特急券及特别车厢券。标准车厢和高级车厢是同一服务的两种选择。近铁官方价表 2026-03-14 版列明，1–40 公里档的成人特别车厢费分别为 100 日元和 300 日元。此处引用的是附加费，完整票价还须计入普通运价和特急料金。取得日期为 2026-11-30。[近铁特急券指南「特急 ひのとり」](https://www.kintetsu.co.jp/gyoumu/kippu/tokkyuuken/tokkyuuken.html) · [近铁旅客运价与营业里程表 §3「特別車両料金」](https://www.kintetsu.co.jp/gyoumu/kippu/pdf/kirotei_20260314.pdf) · [近铁「ひのとり」两档价表](https://www.kintetsu.co.jp/senden/hinotori/index.html)

CR-01 合入前，`SurchargeType` 仅有 `hinotori`。单笔报价用 `FareQuoteRequest.surchargeType`，方案报价用 `ItineraryFareRide.surcharges`，Worker 对两者使用同一个枚举解析。`ServiceFareProducts.required` 虽能表示必选组，当时也只收到这一个值。同一日期、经路、车次及票种的两档选择会产生相同输入，无法唯一确定金额。

主控裁定采用新增 `hinotori_regular`、`hinotori_premium` 并保留旧值。Worker 解析测试已随契约合入。旧值拒绝与每个必选组恰选一项由运价引擎实现。本轮没有新增契约请求。

## 开源与诚实性自检

- [x] 本轮补丁相对 `origin/integration/phase-2` 只包含 2 个 TypeScript 文件与本报告，前序 18 个里程碑改动路径亦只包含 TypeScript 和本报告，Git 路径清单无 `.env`、密钥文件、二进制和原始数据。
- [x] 任意非 `OK` 报价和方案金额为 `null`，`breakdown` 为空。全部组件 `OK` 时才给方案总价。方案状态等于首个未计价组件的状态。
- [x] 未核实的连络运价 / 乘继折扣、季节日历外指定席、覆盖集外区段、`unsupportedRequired` 均返回非 `OK`。
- [x] 两段 JR 之间隔有私铁时分别计价。
- [x] 运行时及黄金期望值均采用运营商公示金额，未加入估算或插值。

## 黄金用例清单

每行对应一个测试。金额列为日元，未计价行显示状态及 `null`。座席行的金额是官方公示的单项收费，绿色车厢行核对拆解树中的车厢费；直通行核对公布的全程普通价。用例中记录了额外的经路、必选组和适用说明。日文站名取自真实图，括号中为运营商 ID 的末段。

| ID | 起站 | 终站 | 票种和附加产品 | 乘车日 | 期望状态 / 金额（JPY） | 取得日期 | 官方来源 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `jr-specific-01` | 大阪（jr-west） | 京都駅（JR西日本）（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 580 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-02` | 大阪（jr-west） | 西大路（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 580 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-03` | 大阪（jr-west） | 桂川（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 580 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-04` | 大阪（jr-west） | 向日町（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 580 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-05` | 大阪（jr-west） | 高槻（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 290 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-06` | 大阪（jr-west） | 摂津富田（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 290 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-07` | 大阪（jr-west） | JR総持寺（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 280 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-08` | 大阪（jr-west） | 三ノ宮（JR）（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 420 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-09` | 大阪（jr-west） | 灘（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 420 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-10` | 大阪（jr-west） | 摩耶（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 420 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-11` | 大阪（jr-west） | 六甲道（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 420 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-12` | 大阪（jr-west） | 住吉（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 410 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-13` | 大阪（jr-west） | 摂津本山（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 410 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-14` | 大阪（jr-west） | 甲南山手（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 410 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-15` | 大阪（jr-west） | 芦屋（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 320 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-16` | 大阪（jr-west） | さくら夙川（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 320 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-17` | 大阪（jr-west） | 西宮（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 320 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-18` | 新大阪（JR西日本）（jr-west） | 京都駅（JR西日本）（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 580 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-19` | 新大阪（JR西日本）（jr-west） | 西大路（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 580 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-20` | 新大阪（JR西日本）（jr-west） | 長岡京（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 490 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-21` | 新大阪（JR西日本）（jr-west） | 山崎（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 410 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-22` | 新大阪（JR西日本）（jr-west） | 島本（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 410 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-23` | 新大阪（JR西日本）（jr-west） | 高槻（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 280 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-24` | 東淀川（jr-west） | 京都駅（JR西日本）（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 580 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-25` | 吹田（jr-west） | 長岡京（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 490 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-26` | 岸辺（jr-west） | 桂川（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 490 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-27` | 千里丘（jr-west） | 京都駅（JR西日本）（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 580 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-28` | 茨木（jr-west） | 京都駅（JR西日本）（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 490 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-29` | JR総持寺（jr-west） | 西大路（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 410 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-30` | 高槻（jr-west） | 京都駅（JR西日本）（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 410 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-specific-31` | 京都駅（JR西日本）（jr-west） | 三ノ宮（JR）（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 1110 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `jr-ic-01` | 大阪（jr-west） | 京橋（JR）（jr-west） | `ic_card` | 2026-12-05 | OK / 180 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/icoca/guide/point/point.html) |
| `jr-ic-02` | 大阪（jr-west） | 西九条（jr-west） | `ic_card` | 2026-12-05 | OK / 180 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/icoca/guide/point/point.html) |
| `jr-ic-03` | 新大阪（JR西日本）（jr-west） | 天王寺（JR）（jr-west） | `ic_card` | 2026-12-05 | OK / 240 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/icoca/guide/point/point.html) |
| `jr-ic-04` | 京橋（JR）（jr-west） | 尼崎（jr-west） | `ic_card` | 2026-12-05 | OK / 240 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/icoca/guide/point/point.html) |
| `jr-boundary-01` | 京都駅（東海道新幹線）（jr-central） | 大阪（jr-west） | `ordinary_paper` | 2026-12-05 | OK / 580 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `hankyu-01` | 大阪梅田（阪急）（hankyu） | 十三（hankyu） | `ordinary_paper` | 2026-12-05 | OK / 170 | 2026-12-01 | [官方资料](https://www.hankyu.co.jp/traveler/01_ryoryaku.pdf) |
| `hankyu-02` | 淡路（hankyu） | 崇禅寺（hankyu） | `ic_card` | 2026-12-05 | OK / 170 | 2026-12-01 | [官方资料](https://www.hankyu.co.jp/traveler/01_ryoryaku.pdf) |
| `hankyu-03` | 烏丸（阪急）（hankyu） | 大宮（hankyu） | `ordinary_paper` | 2026-12-05 | OK / 170 | 2026-12-01 | [官方资料](https://www.hankyu.co.jp/traveler/01_ryoryaku.pdf) |
| `hankyu-04` | 大宮（hankyu） | 西院（hankyu） | `ic_card` | 2026-12-05 | OK / 170 | 2026-12-01 | [官方资料](https://www.hankyu.co.jp/traveler/01_ryoryaku.pdf) |
| `hankyu-05` | 西京極（hankyu） | 桂（hankyu） | `ordinary_paper` | 2026-12-05 | OK / 170 | 2026-12-01 | [官方资料](https://www.hankyu.co.jp/traveler/01_ryoryaku.pdf) |
| `hankyu-06` | 桂（hankyu） | 洛西口（hankyu） | `ordinary_paper` | 2026-12-05 | OK / 170 | 2026-12-01 | [官方资料](https://www.hankyu.co.jp/traveler/01_ryoryaku.pdf) |
| `hankyu-07` | 大阪梅田（阪急）（hankyu） | 京都河原町（阪急）（hankyu） | `ic_card` | 2026-12-05 | OK / 410 | 2026-12-01 | [官方资料](https://www.hankyu.co.jp/traveler/01_ryoryaku.pdf) |
| `hankyu-08` | 洛西口（hankyu） | 西向日（hankyu） | `ordinary_paper` | 2026-12-05 | OK / 170 | 2026-12-01 | [官方资料](https://www.hankyu.co.jp/traveler/01_ryoryaku.pdf) |
| `keihan-01` | 祇園四条（京阪）（keihan） | 清水五条（keihan） | `ordinary_paper` | 2026-12-05 | OK / 180 | 2026-12-01 | [官方资料](https://www.keihan.co.jp/traffic/ticket/information/terms/assets/pdf/terms-003-01_20251001.pdf) |
| `keihan-02` | 清水五条（keihan） | 七条（京阪）（keihan） | `ic_card` | 2026-12-05 | OK / 180 | 2026-12-01 | [官方资料](https://www.keihan.co.jp/traffic/ticket/information/terms/assets/pdf/terms-003-01_20251001.pdf) |
| `keihan-03` | 鳥羽街道（keihan） | 伏見稲荷（keihan） | `ordinary_paper` | 2026-12-05 | OK / 180 | 2026-12-01 | [官方资料](https://www.keihan.co.jp/traffic/ticket/information/terms/assets/pdf/terms-003-01_20251001.pdf) |
| `keihan-04` | 伏見稲荷（keihan） | 龍谷大前深草（keihan） | `ic_card` | 2026-12-05 | OK / 180 | 2026-12-01 | [官方资料](https://www.keihan.co.jp/traffic/ticket/information/terms/assets/pdf/terms-003-01_20251001.pdf) |
| `keihan-05` | 龍谷大前深草（keihan） | 藤森（keihan） | `ordinary_paper` | 2026-12-05 | OK / 180 | 2026-12-01 | [官方资料](https://www.keihan.co.jp/traffic/ticket/information/terms/assets/pdf/terms-003-01_20251001.pdf) |
| `keihan-06` | 藤森（keihan） | 墨染（keihan） | `ordinary_paper` | 2026-12-05 | OK / 180 | 2026-12-01 | [官方资料](https://www.keihan.co.jp/traffic/ticket/information/terms/assets/pdf/terms-003-01_20251001.pdf) |
| `keihan-07` | 中書島（keihan） | 淀（keihan） | `ic_card` | 2026-12-05 | OK / 240 | 2026-12-01 | [官方资料](https://www.keihan.co.jp/traffic/ticket/information/terms/assets/pdf/terms-003-01_20251001.pdf) |
| `keihan-08` | 淀屋橋（京阪）（keihan） | 三条（京阪）（keihan） | `ordinary_paper` | 2026-12-05 | OK / 490 | 2026-12-01 | [官方资料](https://www.keihan.co.jp/traffic/ticket/information/terms/assets/pdf/terms-003-01_20251001.pdf) |
| `hanshin-01` | 西宮（hanshin） | 香櫨園（hanshin） | `ordinary_paper` | 2026-12-05 | OK / 160 | 2026-12-01 | [官方资料](https://www.hanshin.co.jp/ticket/yakkan/pdf/hanshin-passenger.pdf) |
| `hanshin-02` | 西宮（hanshin） | 今津（hanshin） | `ic_card` | 2026-12-05 | OK / 160 | 2026-12-01 | [官方资料](https://www.hanshin.co.jp/ticket/yakkan/pdf/hanshin-passenger.pdf) |
| `hanshin-03` | 香櫨園（hanshin） | 打出（hanshin） | `ordinary_paper` | 2026-12-05 | OK / 160 | 2026-12-01 | [官方资料](https://www.hanshin.co.jp/ticket/yakkan/pdf/hanshin-passenger.pdf) |
| `hanshin-04` | 今津（hanshin） | 久寿川（hanshin） | `ic_card` | 2026-12-05 | OK / 160 | 2026-12-01 | [官方资料](https://www.hanshin.co.jp/ticket/yakkan/pdf/hanshin-passenger.pdf) |
| `hanshin-05` | 打出（hanshin） | 芦屋（hanshin） | `ordinary_paper` | 2026-12-05 | OK / 160 | 2026-12-01 | [官方资料](https://www.hanshin.co.jp/ticket/yakkan/pdf/hanshin-passenger.pdf) |
| `hanshin-06` | 芦屋（hanshin） | 深江（hanshin） | `ordinary_paper` | 2026-12-05 | OK / 160 | 2026-12-01 | [官方资料](https://www.hanshin.co.jp/ticket/yakkan/pdf/hanshin-passenger.pdf) |
| `hanshin-07` | 久寿川（hanshin） | 甲子園（hanshin） | `ic_card` | 2026-12-05 | OK / 160 | 2026-12-01 | [官方资料](https://www.hanshin.co.jp/ticket/yakkan/pdf/hanshin-passenger.pdf) |
| `hanshin-08` | 大阪梅田（阪神）（hanshin） | 神戸三宮（阪神）（hanshin） | `ordinary_paper` | 2026-12-05 | OK / 330 | 2026-12-01 | [官方资料](https://www.hanshin.co.jp/ticket/yakkan/pdf/hanshin-passenger.pdf) |
| `kintetsu-01` | 東寺（kintetsu） | 十条（kintetsu） | `ordinary_paper` | 2026-12-05 | OK / 180 | 2026-12-01 | [官方资料](https://www.kintetsu.co.jp/gyoumu/kippu/pdf/kirotei_20260314.pdf) |
| `kintetsu-02` | 十条（kintetsu） | 上鳥羽口（kintetsu） | `ic_card` | 2026-12-05 | OK / 180 | 2026-12-01 | [官方资料](https://www.kintetsu.co.jp/gyoumu/kippu/pdf/kirotei_20260314.pdf) |
| `kintetsu-03` | 上鳥羽口（kintetsu） | 竹田（近鉄）（kintetsu） | `ordinary_paper` | 2026-12-05 | OK / 180 | 2026-12-01 | [官方资料](https://www.kintetsu.co.jp/gyoumu/kippu/pdf/kirotei_20260314.pdf) |
| `kintetsu-04` | 伏見（kintetsu） | 近鉄丹波橋（kintetsu） | `ic_card` | 2026-12-05 | OK / 180 | 2026-12-01 | [官方资料](https://www.kintetsu.co.jp/gyoumu/kippu/pdf/kirotei_20260314.pdf) |
| `kintetsu-05` | 近鉄丹波橋（kintetsu） | 桃山御陵前（kintetsu） | `ordinary_paper` | 2026-12-05 | OK / 180 | 2026-12-01 | [官方资料](https://www.kintetsu.co.jp/gyoumu/kippu/pdf/kirotei_20260314.pdf) |
| `kintetsu-06` | 桃山御陵前（kintetsu） | 向島（kintetsu） | `ordinary_paper` | 2026-12-05 | OK / 180 | 2026-12-01 | [官方资料](https://www.kintetsu.co.jp/gyoumu/kippu/pdf/kirotei_20260314.pdf) |
| `kintetsu-07` | 大阪難波（近鉄）（kintetsu） | 鶴橋（kintetsu） | `ic_card` | 2026-12-05 | OK / 240 | 2026-12-01 | [官方资料](https://www.kintetsu.co.jp/gyoumu/kippu/pdf/kirotei_20260314.pdf) |
| `kintetsu-08` | 大阪難波（近鉄）（kintetsu） | 近鉄奈良（kintetsu） | `ordinary_paper` | 2026-12-05 | OK / 680 | 2026-12-01 | [官方资料](https://www.kintetsu.co.jp/gyoumu/kippu/pdf/kirotei_20260314.pdf) |
| `osaka-metro-01` | 大日（osaka-metro） | 守口（osaka-metro） | `ordinary_paper` | 2026-12-05 | OK / 190 | 2026-12-01 | [官方资料](https://subway.osakametro.co.jp/guide/fare/fare/price.php) |
| `osaka-metro-02` | 西梅田（osaka-metro） | 肥後橋（osaka-metro） | `ic_card` | 2026-12-05 | OK / 190 | 2026-12-01 | [官方资料](https://subway.osakametro.co.jp/guide/fare/fare/price.php) |
| `osaka-metro-03` | 天神橋筋六丁目（地下鉄）（osaka-metro） | 扇町（osaka-metro） | `ordinary_paper` | 2026-12-05 | OK / 190 | 2026-12-01 | [官方资料](https://subway.osakametro.co.jp/guide/fare/fare/price.php) |
| `osaka-metro-04` | 江坂（osaka-metro） | 梅田（osaka-metro） | `ic_card` | 2026-12-05 | OK / 240 | 2026-12-01 | [官方资料](https://subway.osakametro.co.jp/guide/fare/fare/price.php) |
| `osaka-metro-05` | 江坂（osaka-metro） | なんば（Osaka Metro）（osaka-metro） | `ordinary_paper` | 2026-12-05 | OK / 290 | 2026-12-01 | [官方资料](https://subway.osakametro.co.jp/guide/fare/fare/price.php) |
| `osaka-metro-06` | 江坂（osaka-metro） | 天王寺（地下鉄）（osaka-metro） | `ordinary_paper` | 2026-12-05 | OK / 340 | 2026-12-01 | [官方资料](https://subway.osakametro.co.jp/guide/fare/fare/price.php) |
| `osaka-metro-07` | 江坂（osaka-metro） | 中百舌鳥（osaka-metro） | `ic_card` | 2026-12-05 | OK / 390 | 2026-12-01 | [官方资料](https://subway.osakametro.co.jp/guide/fare/fare/price.php) |
| `osaka-metro-08` | コスモスクエア（osaka-metro） | 長田（osaka-metro） | `ordinary_paper` | 2026-12-05 | OK / 340 | 2026-12-01 | [官方资料](https://subway.osakametro.co.jp/guide/fare/fare/price.php) |
| `kyoto-subway-01` | 国際会館（kyoto-subway） | 松ヶ崎（kyoto-subway） | `ordinary_paper` | 2026-12-05 | OK / 220 | 2026-12-01 | [官方资料](https://www2.city.kyoto.lg.jp/kotsu/webguide/ja/fare/fare_tika.html) |
| `kyoto-subway-02` | 松ヶ崎（kyoto-subway） | 北山（kyoto-subway） | `ic_card` | 2026-12-05 | OK / 220 | 2026-12-01 | [官方资料](https://www2.city.kyoto.lg.jp/kotsu/webguide/ja/fare/fare_tika.html) |
| `kyoto-subway-03` | 北山（kyoto-subway） | 北大路（kyoto-subway） | `ordinary_paper` | 2026-12-05 | OK / 220 | 2026-12-01 | [官方资料](https://www2.city.kyoto.lg.jp/kotsu/webguide/ja/fare/fare_tika.html) |
| `kyoto-subway-04` | 北大路（kyoto-subway） | 鞍馬口（kyoto-subway） | `ic_card` | 2026-12-05 | OK / 220 | 2026-12-01 | [官方资料](https://www2.city.kyoto.lg.jp/kotsu/webguide/ja/fare/fare_tika.html) |
| `kyoto-subway-05` | 鞍馬口（kyoto-subway） | 今出川（kyoto-subway） | `ordinary_paper` | 2026-12-05 | OK / 220 | 2026-12-01 | [官方资料](https://www2.city.kyoto.lg.jp/kotsu/webguide/ja/fare/fare_tika.html) |
| `kyoto-subway-06` | 京都市役所前（kyoto-subway） | 三条京阪（地下鉄）（kyoto-subway） | `ordinary_paper` | 2026-12-05 | OK / 220 | 2026-12-01 | [官方资料](https://www2.city.kyoto.lg.jp/kotsu/webguide/ja/fare/fare_tika.html) |
| `kyoto-subway-07` | 京都駅（京都市営地下鉄）（kyoto-subway） | 竹田（地下鉄）（kyoto-subway） | `ic_card` | 2026-12-05 | OK / 260 | 2026-12-01 | [官方资料](https://www2.city.kyoto.lg.jp/kotsu/webguide/ja/fare/fare_tika.html) |
| `kyoto-subway-08` | 太秦天神川（kyoto-subway） | 六地蔵（kyoto-subway） | `ordinary_paper` | 2026-12-05 | OK / 360 | 2026-12-01 | [官方资料](https://www2.city.kyoto.lg.jp/kotsu/webguide/ja/fare/fare_tika.html) |
| `keihan-specific-01` | 大江橋（keihan） | 京橋（京阪）（keihan） | `ordinary_paper` | 2026-12-05 | OK / 180 | 2026-12-01 | [官方资料](https://www.keihan.co.jp/traffic/ticket/information/identify.html) |
| `through-takeda-01` | 九条（kyoto-subway） | 伏見（kintetsu） | `ordinary_paper` | 2026-12-05 | OK / 380 | 2026-12-01 | [官方资料](https://www.city.kyoto.lg.jp/kotsu/cmsfiles/contents/0000240/240757/R050401tikatetukinntetu.pdf) |
| `through-takeda-02` | 十条（kyoto-subway） | 伏見（kintetsu） | `ordinary_paper` | 2026-12-05 | OK / 380 | 2026-12-01 | [官方资料](https://www.city.kyoto.lg.jp/kotsu/cmsfiles/contents/0000240/240757/R050401tikatetukinntetu.pdf) |
| `through-takeda-03` | くいな橋（kyoto-subway） | 伏見（kintetsu） | `ordinary_paper` | 2026-12-05 | OK / 380 | 2026-12-01 | [官方资料](https://www.city.kyoto.lg.jp/kotsu/cmsfiles/contents/0000240/240757/R050401tikatetukinntetu.pdf) |
| `through-takeda-04` | 九条（kyoto-subway） | 近鉄丹波橋（kintetsu） | `ordinary_paper` | 2026-12-05 | OK / 380 | 2026-12-01 | [官方资料](https://www.city.kyoto.lg.jp/kotsu/cmsfiles/contents/0000240/240757/R050401tikatetukinntetu.pdf) |
| `through-takeda-05` | 十条（kyoto-subway） | 桃山御陵前（kintetsu） | `ordinary_paper` | 2026-12-05 | OK / 380 | 2026-12-01 | [官方资料](https://www.city.kyoto.lg.jp/kotsu/cmsfiles/contents/0000240/240757/R050401tikatetukinntetu.pdf) |
| `through-takeda-06` | くいな橋（kyoto-subway） | 桃山御陵前（kintetsu） | `ordinary_paper` | 2026-12-05 | OK / 380 | 2026-12-01 | [官方资料](https://www.city.kyoto.lg.jp/kotsu/cmsfiles/contents/0000240/240757/R050401tikatetukinntetu.pdf) |
| `through-takeda-07` | 京都駅（京都市営地下鉄）（kyoto-subway） | 伏見（kintetsu） | `ordinary_paper` | 2026-12-05 | OK / 430 | 2026-12-01 | [官方资料](https://www.city.kyoto.lg.jp/kotsu/cmsfiles/contents/0000240/240757/R050401tikatetukinntetu.pdf) |
| `through-takeda-08` | 京都駅（京都市営地下鉄）（kyoto-subway） | 近鉄丹波橋（kintetsu） | `ordinary_paper` | 2026-12-05 | OK / 430 | 2026-12-01 | [官方资料](https://www.city.kyoto.lg.jp/kotsu/cmsfiles/contents/0000240/240757/R050401tikatetukinntetu.pdf) |
| `through-misasagi-01` | 京阪山科（keihan） | 三条京阪（地下鉄）（kyoto-subway） | `ordinary_paper` | 2026-12-05 | OK / 390 | 2026-12-01 | [官方资料](https://www.city.kyoto.lg.jp/kotsu/page/0000204850.html) |
| `seat-shinkansen-01` | 京都駅（東海道新幹線）（jr-central） | 新大阪（東海道新幹線）（jr-central） | `ordinary_paper` + `limited_express_non_reserved` | 2026-12-05 | OK / 870 | 2026-12-01 | [官方资料](https://railway.jr-central.co.jp/ticket-rule/cjr-regulation/_pdf/000045002.pdf) |
| `seat-shinkansen-02` | 新大阪（東海道新幹線）（jr-central） | 京都駅（東海道新幹線）（jr-central） | `ordinary_paper` + `limited_express_non_reserved` | 2026-12-05 | OK / 870 | 2026-12-01 | [官方资料](https://railway.jr-central.co.jp/ticket-rule/cjr-regulation/_pdf/000045002.pdf) |
| `seat-shinkansen-03` | 京都駅（東海道新幹線）（jr-central） | 新大阪（東海道新幹線）（jr-central） | `ordinary_paper` + `limited_express_reserved` | 2026-12-05 | OK / 2290 | 2026-12-01 | [官方资料](https://railway.jr-central.co.jp/ticket-rule/cjr-regulation/_pdf/000045002.pdf) |
| `seat-shinkansen-04` | 京都駅（東海道新幹線）（jr-central） | 新大阪（東海道新幹線）（jr-central） | `ordinary_paper` + `limited_express_reserved` | 2026-12-05 | OK / 2500 | 2026-12-01 | [官方资料](https://railway.jr-central.co.jp/ticket-rule/cjr-regulation/_pdf/000045002.pdf) |
| `seat-haruka-01` | 京都駅（JR西日本）（jr-west） | 新大阪（JR西日本）（jr-west） | `ordinary_paper` + `limited_express_non_reserved` | 2026-12-05 | OK / 760 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/ticket/guide/ebook/pages/pageindices/index54.html) |
| `seat-haruka-02` | 京都駅（JR西日本）（jr-west） | 新大阪（JR西日本）（jr-west） | `ordinary_paper` + `limited_express_reserved` | 2026-12-05 | OK / 1290 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/ticket/guide/ebook/pages/pageindices/index54.html) |
| `seat-green-01` | 京都駅（東海道新幹線）（jr-central） | 新大阪（東海道新幹線）（jr-central） | `ordinary_paper` + `green_car` | 2026-12-05 | OK / 1300 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/ticket/guide/ebook/pages/pageindices/index56.html) |
| `seat-green-02` | 京都駅（JR西日本）（jr-west） | 新大阪（JR西日本）（jr-west） | `ordinary_paper` + `green_car` | 2026-12-05 | OK / 1300 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/ticket/guide/ebook/pages/pageindices/index56.html) |
| `seat-a-01` | 京都駅（JR西日本）（jr-west） | 大阪（jr-west） | `ordinary_paper` + `a_seat` | 2026-12-05 | OK / 840 | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/service/suwaloca/) |
| `seat-privace-01` | 大阪梅田（阪急）（hankyu） | 京都河原町（阪急）（hankyu） | `ordinary_paper` + `privace` | 2026-12-05 | OK / 500 | 2026-12-01 | [官方资料](https://www.hankyu.co.jp/privace/index.html) |
| `seat-privace-02` | 大阪梅田（阪急）（hankyu） | 十三（hankyu） | `ordinary_paper` + `privace` | 2026-12-05 | OK / 500 | 2026-12-01 | [官方资料](https://www.hankyu.co.jp/privace/index.html) |
| `seat-premium-01` | 淀屋橋（京阪）（keihan） | 三条（京阪）（keihan） | `ordinary_paper` + `premium_car` | 2026-12-05 | OK / 500 | 2026-12-01 | [官方资料](https://www.keihan.co.jp/traffic/ticket/information/terms/assets/pdf/terms-003-03.pdf) |
| `seat-premium-02` | 淀屋橋（京阪）（keihan） | 七条（京阪）（keihan） | `ordinary_paper` + `premium_car` | 2026-12-05 | OK / 500 | 2026-12-01 | [官方资料](https://www.keihan.co.jp/traffic/ticket/information/terms/assets/pdf/terms-003-03.pdf) |
| `seat-kintetsu-01` | 大阪難波（近鉄）（kintetsu） | 近鉄奈良（kintetsu） | `ordinary_paper` + `kintetsu_limited_express` | 2026-12-05 | OK / 520 | 2026-12-01 | [官方资料](https://www.kintetsu.co.jp/gyoumu/kippu/pdf/kirotei_20260314.pdf) |
| `seat-kintetsu-02` | 大阪難波（近鉄）（kintetsu） | 鶴橋（kintetsu） | `ordinary_paper` + `kintetsu_limited_express` + `hinotori_regular` | 2026-12-05 | OK / 100 | 2026-12-01 | [官方资料](https://www.kintetsu.co.jp/gyoumu/kippu/pdf/kirotei_20260314.pdf) |
| `seat-kintetsu-03` | 大阪難波（近鉄）（kintetsu） | 鶴橋（kintetsu） | `ordinary_paper` + `kintetsu_limited_express` + `hinotori_premium` | 2026-12-05 | OK / 300 | 2026-12-01 | [官方资料](https://www.kintetsu.co.jp/gyoumu/kippu/pdf/kirotei_20260314.pdf) |
| `reject-01` | 大阪（jr-west） | 京都駅（JR西日本）（jr-west） | `ordinary_paper` | 2025-03-31 | `STALE_RULE` / `null` | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `reject-02` | 新大阪（JR西日本）（jr-west） | 京都駅（JR西日本）（jr-west） | `ordinary_paper` | 2023-12-01 | `STALE_RULE` / `null` | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) |
| `reject-03` | 淀屋橋（京阪）（keihan） | 三条（京阪）（keihan） | `ordinary_paper` | 2025-09-30 | `STALE_RULE` / `null` | 2026-12-01 | [官方资料](https://www.keihan.co.jp/traffic/ticket/information/terms/assets/pdf/terms-003-01_20251001.pdf) |
| `reject-04` | 大阪難波（阪神）（hanshin） | 西九条（hanshin） | `ordinary_paper` | 2026-03-13 | `STALE_RULE` / `null` | 2026-12-01 | [官方资料](https://www.hanshin.co.jp/ticket/yakkan/pdf/hanshin-passenger.pdf) |
| `reject-05` | 京都駅（京都市営地下鉄）（kyoto-subway） | 竹田（地下鉄）（kyoto-subway） | `ordinary_paper` | 2025-09-30 | `STALE_RULE` / `null` | 2026-12-01 | [官方资料](https://www2.city.kyoto.lg.jp/kotsu/webguide/ja/fare/fare_tika.html) |
| `reject-06` | 梅田（osaka-metro） | 天王寺（地下鉄）（osaka-metro） | `ordinary_paper` | 2025-01-18 | `STALE_RULE` / `null` | 2026-12-01 | [官方资料](https://subway.osakametro.co.jp/guide/fare/fare/price.php) |
| `reject-07` | 京都駅（東海道新幹線）（jr-central） | 新大阪（東海道新幹線）（jr-central） | `ic_card` | 2026-12-05 | `UNSUPPORTED` / `null` | 2026-12-01 | [官方资料](https://railway.jr-central.co.jp/ticket-rule/cjr-regulation/_pdf/000045002.pdf) |
| `reject-08` | 新大阪（東海道新幹線）（jr-central） | 京都駅（東海道新幹線）（jr-central） | `ic_card` | 2026-12-05 | `UNSUPPORTED` / `null` | 2026-12-01 | [官方资料](https://railway.jr-central.co.jp/ticket-rule/cjr-regulation/_pdf/000045002.pdf) |
| `reject-09` | 京都駅（東海道新幹線）（jr-central） | 新大阪（東海道新幹線）（jr-central） | `ordinary_paper` + `limited_express_reserved` | 2026-03-15 | `MISSING_DATA` / `null` | 2026-12-01 | [官方资料](https://railway.jr-central.co.jp/ticket-rule/cjr-regulation/_pdf/000045169.pdf) |
| `reject-10` | 京都駅（東海道新幹線）（jr-central） | 新大阪（東海道新幹線）（jr-central） | `ordinary_paper` + `limited_express_reserved` | 2028-04-01 | `MISSING_DATA` / `null` | 2026-12-01 | [官方资料](https://railway.jr-central.co.jp/ticket-rule/cjr-regulation/_pdf/000045169.pdf) |
| `reject-11` | 京都駅（東海道新幹線）（jr-central） | 新大阪（東海道新幹線）（jr-central） | `ordinary_paper` + `green_car` | 2028-04-02 | `MISSING_DATA` / `null` | 2026-12-01 | [官方资料](https://railway.jr-central.co.jp/ticket-rule/cjr-regulation/_pdf/000045169.pdf) |
| `reject-12` | 京都駅（JR西日本）（jr-west） | 新大阪（JR西日本）（jr-west） | `ordinary_paper` + `limited_express_reserved` | 2027-04-01 | `MISSING_DATA` / `null` | 2026-12-01 | [官方资料](https://www.jr-odekake.net/ticket/guide/ebook/pages/pageindices/index54.html) |
| `reject-13` | 京都駅（東海道新幹線）（jr-central） | 新大阪（東海道新幹線）（jr-central） | `ordinary_paper` + `limited_express_non_reserved` | 2026-12-31 | `UNSUPPORTED` / `null` | 2026-12-01 | [官方资料](https://railway.jr-central.co.jp/nozomi/) |
| `reject-14` | 大阪難波（近鉄）（kintetsu） | 鶴橋（kintetsu） | `ordinary_paper` + `hinotori` | 2026-12-05 | `UNSUPPORTED` / `null` | 2026-12-01 | [官方资料](https://www.kintetsu.co.jp/gyoumu/kippu/pdf/kirotei_20260314.pdf) |
| `reject-15` | 大阪難波（近鉄）（kintetsu） | 鶴橋（kintetsu） | `ordinary_paper` + `kintetsu_limited_express` | 2026-12-05 | `UNSUPPORTED` / `null` | 2026-12-01 | [官方资料](https://www.kintetsu.co.jp/gyoumu/kippu/pdf/kirotei_20260314.pdf) |
| `reject-16` | 大阪難波（近鉄）（kintetsu） | 鶴橋（kintetsu） | `ordinary_paper` + `kintetsu_limited_express` + `hinotori_regular` + `hinotori_premium` | 2026-12-05 | `UNSUPPORTED` / `null` | 2026-12-01 | [官方资料](https://www.kintetsu.co.jp/gyoumu/kippu/pdf/kirotei_20260314.pdf) |
| `reject-17` | 淀屋橋（京阪）（keihan） | 三条（京阪）（keihan） | `ordinary_paper` | 2026-12-05 | `UNSUPPORTED` / `null` | 2026-12-01 | [官方资料](https://www.keihan.co.jp/traffic/liner/) |
| `reject-18` | 西九条（hanshin） | 近鉄日本橋（kintetsu） | `ic_card` | 2026-12-05 | `UNSUPPORTED` / `null` | 2026-12-01 | [官方资料](https://www.hanshin.co.jp/ticket/yakkan/pdf/hanshin-contacttransportation.pdf) |
| `reject-19` | 京都駅（京都市営地下鉄）（kyoto-subway） | 東寺（kintetsu） | `ic_card` | 2026-12-05 | `UNSUPPORTED` / `null` | 2026-12-01 | [官方资料](https://www.city.kyoto.lg.jp/kotsu/cmsfiles/contents/0000240/240757/R050401tikatetukinntetu.pdf) |
| `reject-20` | 大阪（jr-west） | 大阪（jr-west） | `ordinary_paper` | 2026-12-05 | `NOT_APPLICABLE` / `null` | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_00_futsu.pdf) |
| `reject-21` | 京都駅（近鉄）（kintetsu） | 京都駅（京都市営地下鉄）（kyoto-subway） | `ordinary_paper` | 2026-12-05 | `UNSUPPORTED` / `null` | 2026-12-01 | [官方资料](https://www.city.kyoto.lg.jp/kotsu/cmsfiles/contents/0000240/240757/R050401tikatetukinntetu.pdf) |
| `reject-22` | 大阪（jr-west） | 姫路（jr-west） | `ordinary_paper` | 2026-12-05 | `MISSING_DATA` / `null` | 2026-12-01 | [官方资料](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_00_futsu.pdf) |
