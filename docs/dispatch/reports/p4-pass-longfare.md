# Dispatch Report — P4-S3 · 长距离运价规则与通票回本引擎（p4-pass-longfare）

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p4-pass-longfare`
- **Base Commit**: `8eae0fc`
- **Code Commits**:
  - M1 `aecc2f3` — JR 基本运价与都区市内
  - M2 `b1c4cba` — 途中下车、有效期、分割票、并行线与第三部门连络
  - M3 `8def417` — 八款通票数据包与覆盖判定
  - M4 `d44ee97`、`31dafc8` — 多日行程对比与收尾修正
- **Head Commit**: 本报告提交后的 `HEAD`（完整值见回交消息）
- **Model Used**: `Claude Opus 5.6`

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- `git diff --name-only 8eae0fc...HEAD`：
  - `docs/dispatch/reports/p4-pass-longfare.md`
  - `packages/fare-engine/package.json`（加两个子路径导出、两个开发依赖）
  - `packages/fare-engine/src/long-distance/`：18 个文件
  - `packages/fare-engine/src/passes/`：12 个文件
  - `packages/fare-engine/tests/`：6 个测试文件、2 个夹具
- `packs/kansai`、`packs/kanto-jr` 与它们的测试没有改动。契约没有改动。
- 分支里的 `pnpm-lock.yaml` 与基线相同。开发依赖是工作区内的包，锁文件在合入后于集成树重锁。

## 2. Milestones Completed

- [x] M1 · JR 基本运价与都区市内
- [x] M2 · 途中下车、有效期与分割票核验
- [x] M3 · 八款通票数据包与覆盖判定
- [x] M4 · 多日行程回本对比

本包测试从基线的 6 个文件增至 12 个，共 569 条。本单新增的都在 `long-distance-*.test.ts` 与 `pass-*.test.ts`，用例名里注明了【官例】【判】【算】。

### 2.1 八款通票各自能用到什么程度

共 17 个产品，编号为 `sk:pass:jp:<slug>`。「可算」指价格与覆盖都有官方依据，行程里各段单买票价已知时能得出差额。

| 通票 | 产品 | 程度 | 仍受限的地方 |
|---|---|---|---|
| JAPAN RAIL PASS | 普通／绿色 × 7／14／21 日 | 可算 | 价格分渠道，没选渠道时为 `null`。のぞみ・みずほ 专用券已录全区间价（大人、儿童）。末日零点以后未写明，标未核实 |
| 関西ワイドエリアパス | 5 日 | 可算 | 亀山–柘植、総社–倉敷、吉備線在官方图上看不清归属，标未核实 |
| 北陸アーチパス | 7 日 | 可算 | はやぶさ・こまち 的另购特急券没有公布的单独金额，只能取行程里同段的特急料金；亀山–柘植、辰野支线、七尾–和倉温泉、サンライズ 未核实 |
| 山陽・山陰エリアパス | 7 日 | 可算 | 亀山–柘植、博多南線、サンライズ 未核实 |
| KANSAI RAILWAY PASS LITE | 2／3 日 | 大人可算 | 官网没写购买资格，资格一律 `unverified`；儿童价 `null`；西信貴鋼索線未核实 |
| Tokyo Subway Ticket | 24／48／72 小时 | 可算，条件较多 | 需要出发时刻；没有时刻时次日的乘车标未核实。目前没有东京地铁的运价数据，JR 东日本近郊也只有示例票价，所以现阶段只展示覆盖，不给差额 |
| エンジョイエコカード | 1 日 | 可算 | 年末年始（12/29–1/3 的平日）适用平日价还是假日价由官方另定，价格为 `null` |
| 青春18きっぷ | 3／5 日 | 可算 | 只有 2026 年度三季；ホームライナー 的整理券金额 `null`；特例区间坐指定席标未核实 |

### 2.2 天数口径

| 口径 | 产品 |
|---|---|
| 零点换日，至末日 24:00 | 三款 JR 西日本通票 |
| 3:00 换日 | LITE |
| 到末日末班车 | 青春18 |
| 首次进站起算小时 | Tokyo Subway Ticket |
| 打印日期当天 | エンジョイエコカード |
| 连续日历日，零点后归属未写明 | JAPAN RAIL PASS |

- `flexible_days`（任意日）也已实现，但八款里没有一款是这种，只用构造产品测过。
- 契约只给行程的出发时刻。末日深夜换乘后的第二趟车，若出发后 180 分钟内可能跨过换日点，标未核实。180 分钟是本单的假设，不是条款。

### 2.3 第 86 条车站名单复核

对照 JR 西日本 2026-10-01 版《旅客営業規則》附图 PDF 第 25–27 页，**十一个市逐站全部一致**，没有标未核实的站。唯一差异是字形：调研写「下祇園」，国家目录写「下祗園」，是同一站。

站数：东京 77、横浜 44、名古屋 13、京都 16、大阪 54、神戸 19、広島 39、北九州 28、福岡 18、仙台 27、札幌 26；第 87 条山手线内 37。

### 2.4 通票区段边界复核

三款 JR 西日本通票都看了官方区段图，JR 西日本 51 条线逐条归类，测试里有清单。看不清的区段见 2.1，没有按印象补。

### 2.5 与调研不同的地方

- **第三部门通过连络（调研 §7）**，按 JR 東海公布的别表：
  - IGR＋青い森 的组合只在 JR 北海道与 JR 东日本之间。
  - 青い森 八戸–青森 只限 JR 东日本各站 ↔ 八戸線；八戸–野辺地、野辺地–青森 是 JR 六社 ↔ 大湊線。
  - あいの風＋IR 富山–津幡 不含 JR 九州；富山–高岡 不含 JR 四国、九州。
  - 别表写「各駅」时不含大湊線、七尾線、越美北線，除非表中点名。
- **北陸アーチ**：官方图写明普通车指定席次数不限，调研记为 `null`。
- **JAPAN RAIL PASS**：普通版配不到绿色车厢的 NOZOMI MIZUHO Ticket；在外日本人的条件是连续居住 10 年以上，且只能在海外代理店买；指定券上限 110 趟。
- **LITE**：最迟启用日为 2027-03-31，且购买后 3 个月内有效。

### 2.6 全国营业公里数据的缺口与建议来源

- 国家目录（`@senkiro/data-japan`）只有站与线路，没有站间营业公里、换算公里、擬制公里，也没有区段 ID。
- 所以全国范围内的 JR 长距离票现在一律返回 `MISSING_DATA`，除非调用方提供公里数。取数接口是 `OperatingKmSource`。
- 最少要采的字段：公司、线路、两端站、营业公里、地方线的换算公里（四国、九州为擬制公里）、线路是幹線还是地方交通線。
- 建议来源，**都没有核实是否可取、可用**：国土交通省监修《鉄道要覧》（线路级公里）；JR 各社官网公布的线路与站间公里资料。本单搜索没有找到官方的机器可读版本。时刻表书籍有完整公里数，但涉及版权，不建议直接转录。
- 不要用坐标估算。100 公里、200 公里分界差 0.1 公里就会改变结论。

### 2.7 仍为 `null` 或未实现

**运价**

- IC 票的长距离运价；2026-03-14 以前购买的票。
- 第 70 条第 2 项京葉線过蘇我的情形；名古屋附近站的无障碍料金，在缺「区间外第一站」公里数时。
- 四国、北海道 10 公里以下，以及九州、四国全程地方线时的跨社加算。
- 连络票的有效期与途中下车；调研没列出的第三部门组合。
- のぞみ 指定席改定后总价只有发布里印出的区间。
- 分割点是否要求列车停车、特急券能否分段买：没有条文，结果里写明「未定」，不当作允许。

**通票**

- LITE 的儿童价与购买资格；Tokyo Subway Ticket 与北陸アーチ 旧价期间的儿童价。
- はやぶさ・こまち 特急券、各种ライナー与寝台的附加金额。
- JRP 官网价的结束日；青春18 2027 年度；LITE 2027-04 以后的版本。
- 巴士与渡轮不在行程模型里，没有判定。

### 2.8 给 P4-S4 的接线入口

放在 Worker 里动态引入，不要从主线程入口静态引入。

```ts
import {
  comparePassTrip,       // (PassTripRequest, PassTripContext) => PassComparison，已过 assertPassComparison
  PASS_PRODUCTS,         // 17 个 PassProductDetail，供列表与条款展示
  ticketsFromItineraryFare, // 现有 calculateItineraryFare 的结果 → 单买票
  ticketFromQuote,       // 单张 FareQuote（含长距离报价）→ 单买票
  quoteSectionsWith,     // 用现有引擎给通票未覆盖的部分重新报价
  lineSection,           // 全国线路没有区段 ID 时，自造粗粒度区段
} from '@senkiro/fare-engine/passes';
import {
  quoteLongDistanceFare, quoteTicketsForRoute, resolveCityZones,
  resolveStopover, quoteSplitTickets, splitRouteAt, quoteThroughConnection,
} from '@senkiro/fare-engine/long-distance';
```

- `PassTripContext.getSegment` 在关西、关东直接传 `TrackGraphIndex.getSegment`；`quoteSection` 传 `quoteSectionsWith((request) => calculateItineraryFare(request, context))`。
- `lineSection` 的一段不能跨过通票边界，否则判为未核实。请在边界站拆开。
- 界面要让用户选 **购买渠道** 与 **购买日**，并填资格陈述；渠道为空时 JRP 价格为 `null`。
- 首个使用日在通票价格项的说明里：`cost.items[0].explanation` 中 `details` 为 `First day of use: YYYY-MM-DD` 的一步。
- 差额为 `null` 时，原因在 `cost.unknownItemIds` 指向的费用项的 `unknownReason`。
- 对比按「整趟行程用一张通票」计算。一日券在多日行程里只算一天，没有算买两张的方案。
- `reason`、`summary` 是英文，`articleRef` 是官方原文标题。中文文案由界面按 `ruleId` 与 `status` 映射。
- 票价引擎只算大人；儿童行程的单买价为 `null`，差额也就为 `null`。

## 3. Verification Results (Real Runs Only)

在本分支代码提交 `31dafc8` 上运行（其后只加了本报告），`TURBO_CACHE_DIR` 指向本工作树。

| 命令 | 退出码 | 摘要 |
|---|---|---|
| `pnpm check` | 0 | 25 个任务成功（23 个取自几分钟前同一工作树的缓存） |
| `pnpm test` | 0 | 46 个任务成功（44 个取自缓存），`@senkiro/fare-engine` 569 条全部实跑通过 |
| `pnpm build` | 0 | 25 个任务成功（23 个取自缓存） |

缓存来自提交 `d44ee97` 上的首轮全仓运行：`pnpm check` 25 个任务全部实跑，三条命令退出码也都是 0。

**网页包体**

- 本分支入口 `index-*.js` 为 602.42 kB（gzip 190.01 kB），路线 Worker 为 553.77 kB。
- 合并前的集成线（`9e3e6f2`）入口为 602.42 kB（gzip 190.00 kB），路线 Worker 同为 553.77 kB，文件名哈希也相同。
- 在构建出的全部 JS 里搜不到通票数据，说明两个新子路径还没有进入网页。**入口包体没有变大。**
- gzip 差 0.01 kB 来自两棵树的代码不同，不是本单引入的：网页没有引用本单新增的任何模块。

**没跑的**：端到端测试（Playwright）、浏览器里的实际使用。合入集成线后的三条命令结果写在回交消息里。

**偏离派单书**：派单书写「不合并」，按 README §3 第 11 条改为由本会话自己合入 `integration/phase-4`；不碰 `main`，不推送。

## 4. Contract Requests

没有改契约。下列情形契约放不下，现有做法写在括号里。

1. `FareQuoteRequest` 没有购买日（由 `LongDistanceFareInput.purchaseDate` 另传）。
2. `PathLeg` 没有换算公里与擬制公里（写进说明步骤）。
3. 横浜的都区市内有横浜与新横浜两个中心站，`FareCityZone` 只能放一个（在引擎内部区分）。
4. `CityZoneResult` 不能表达「区不可能套用，但中心站公里未知」。
5. 报价没有儿童类别。
6. `pass_through_section`、`separate_fare_section` 必须有区段 ID，全国第三部门没有（覆盖条件放在引擎的 `PassTerms.corridors`）。建议加「线路＋车站」形式。
7. `train_supplement` 不能按公司或线路限定（青春18 选项券用了占位类别名）。
8. 部分覆盖的线路无法用车站表达，只看 `coveredLineIds` 与 `coveredSegmentIds` 会漏掉（完整范围在 `PassTerms.parts`）。
9. `PassValidity` 没有换日时刻与「购买后最迟启用期限」（放在 `PassTerms.dayRule`、`startLimits`）。
10. `PassOption` 没有首个使用日（写进价格项说明）。
11. 发行者不能是集团。JR グループ 与 スルッとKANSAI 用了 `sk:operator:jp:jr-group`、`sk:operator:jp:surutto-kansai`，**目录里没有这两个运营商**，界面查名称时要兜底。
12. 行程没有各趟车的上车时刻，末日深夜换乘只能标未核实。

以上由主控决定是否排入下一版契约。

## 5. Open-Source & Honesty Self-Check

- 没有新增第三方依赖。运行时代码不引入 `@senkiro/data-japan` 与 `@senkiro/data-kansai`，二者只供测试。
- 价格、条款都附官方网址，`articleRef` 用官方标题，没有转录长段原文。没有提交官方图或 PDF。
- 官方页打不开的：`www.tokyometro.jp`、`www.kotsu.metro.tokyo.jp`、`www.jreast.co.jp` 拒绝自动访问，没有绕过。Tokyo Subway Ticket 的购买资格文字来自搜索引擎收录的官网内容，**没有直接读到原页**，上线前宜人工打开核对一次。
- 三份线路、车站、区段对照表由脚本从现有目录生成，脚本没有入库；测试核对每个 ID 存在，且区段表与车站表一致。
- 日本节假日只录了 2026、2027 两年，已与内阁府公布的清单核对；范围外的日别为未知。
- 没有做网页界面，没有在浏览器里跑过。
