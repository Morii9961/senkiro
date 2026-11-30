# 交接报告 · P2-S2 关西运价

- **状态** `IN_PROGRESS`
- **分支** `feat/p2-kansai-fares`
- **本轮集成基线** `5d77039`（含 CR-01 与 P2-D1 M1）
- **工作树** `E:\Workteree\SENKIRO\p2-kansai-fares`
- **工具** Codex（GPT-6）

## 路径与里程碑

本轮只修改 fare-engine 和本报告。

- [x] M1 · JR 规则包与夹具测试。
- [ ] M2 · 私铁、地铁和附加费。已确认近铁特别车厢两档价格及其购买条件，见下方契约申请。
- [ ] M3 · 方案运价与黄金对账。尚无黄金用例。P2-D1 M1 已合入。

## M1 · JR 规则核实（规范 §5.3）

- 大阪近郊区间适用第 156 条第 2 号ロ与第 157 条第 2 项。普通票按合资格经路中的最低运价计价，适用范围内不能折返、重复经过同一站或途中出闸。第 69 条第 1 项第 6 号是山科—近江盐津以远的湖西线特例，第 7 号是大阪以远经环状线至天王寺以远的天满侧特例，所涉线路或端点超出营业キロ覆盖集。第 70 条的粗线图适用于东京。 [JR 西日本第 3 章](https://www.jr-odekake.net/ticket/guide/assets/pdf/stipulation/2026/covenant2-03.pdf) · [第 4 章](https://www.jr-odekake.net/ticket/guide/assets/pdf/stipulation/2024/covenant2-04.pdf) · [近郊区间说明](https://www.jr-odekake.net/ticket/guide/ebook/pages/pageindices/index47.html)
- 干线采用第 77 / 84 条表 A。大阪电车特定区间适用第 78 / 84 / 140 条，价表含车站无障碍费。特别区间适用第 79 条第 1 项及别表第 2 号イの 7。新干线京都—新大阪按 JR 东海第 16 条视为同线，JR 西日本第 80 条第 1 项第 1 号允许采用适用的电车特定或特别区间运价。新大阪连续同向跨 JR 西日本、JR 东海时用一笔里程计价。 [干线表 A](https://www.jr-odekake.net/ticket/guide/ebook/pages/pageindices/index18.html) · [电车特定](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_00_futsu.pdf) · [特别区间](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf) · [JR 东海旅客营业规则](https://railway.jr-central.co.jp/ticket-rule/cjr-regulation/_pdf/000044970.pdf)
- ICOCA 第 19 条按成人单程普通运价扣款，按最低运价、同价取短的顺序计价。JR 西日本关西在来线覆盖内使用与纸票相同的运价表。京都—新大阪新干线普通纸票与 Smart EX、IC 定期等商品条件不同，普通储值 IC 请求返回未计价。 [ICOCA 约款](https://www.jr-odekake.net/icoca/pdf/covenant_iccard.pdf) · [JR 东海 TOICA 新干线说明](https://toica.jr-central.co.jp/howto/railway/shinkansen.html)
- 京阪神 JR 改定于 2025-04-01 实施。普通运价按 2025-04-01 至 2026-03-13、2026-03-14 起的规则版本登记，已核实的价格表相同。截至 2026-11-30，尚未在核对的运营商资料中发现覆盖集 JR 普通运价于 2026 年 12 月改定的公告。 [JR 西日本改定公告](https://www.westjr.co.jp/press/article/2024/05/page_25166.html) · [2026 年规则修订](https://www.jr-odekake.net/ticket/guide/assets/pdf/stipulation/2026/passenger_business_rules0227.pdf)
- 京阪 2025-10-01 实施普通运价改定并取消原先单收的无障碍费。近铁现行官方表标为 2026-03-14。其余私铁、地铁的票种条款与价格版次将在 M2 按运营商登记。 [京阪运价改定](https://www.keihan.co.jp/traffic/unchinkaitei_2025/) · [近铁价表索引](https://www.kintetsu.co.jp/gyoumu/kippu/eigyoukirotei.html)

## 实际执行的验证

- `pnpm install --offline --frozen-lockfile` · 默认沙箱尝试因工作树不可写返回 `EPERM`，获准后在同一路径重跑，退出码 0，离线安装 11 个工作区项目的锁定依赖。
- M1 合并集成后重跑离线安装，退出码 0，共 12 个工作区项目。M1 的 `pnpm --filter @senkiro/fare-engine check` 通过，`pnpm --filter @senkiro/fare-engine test` 通过（53 例）。全仓验证留在本轮 M3。

## Contract Requests

**CR-01 · 已裁定并合入 `c9f4f67`。** 近铁要求普通乘车券、特急券及特别车厢券。标准车厢和高级车厢是同一服务的两种选择。近铁官方价表 2026-03-14 版列明，1–40 公里档的成人特别车厢费分别为 100 日元和 300 日元。此处引用的是附加费，完整票价还须计入普通运价和特急料金。取得日期为 2026-11-30。[近铁特急券指南「特急 ひのとり」](https://www.kintetsu.co.jp/gyoumu/kippu/tokkyuuken/tokkyuuken.html) · [近铁旅客运价与营业里程表 §3「特別車両料金」](https://www.kintetsu.co.jp/gyoumu/kippu/pdf/kirotei_20260314.pdf) · [近铁「ひのとり」两档价表](https://www.kintetsu.co.jp/senden/hinotori/index.html)

`SurchargeType` 仅有 `hinotori`。单笔报价用 `FareQuoteRequest.surchargeType`，方案报价用 `ItineraryFareRide.surcharges`，Worker 对两者使用同一个枚举解析。`ServiceFareProducts.required` 虽能表示必选组，当前也只收到这一个值。同一日期、经路、车次及票种的两档选择会产生相同输入，无法唯一确定金额。

主控裁定采用新增 `hinotori_regular`、`hinotori_premium` 并保留旧值。Worker 解析测试已随契约合入，旧值拒绝与每个必选组恰选一项留在运价实现。

## 诚实性自检

- [ ] 非 `OK` 报价与方案金额为 `null`，`breakdown` 为空，全部组件 `OK` 才给总价。待实现及测试。
- [ ] 未核实连络运价 / 乘继折扣、季节日历外指定席、覆盖集外区段及 `unsupportedRequired` 均不给金额。待实现及测试。
- [ ] 两段 JR 之间隔有私铁时分别计价。待实现及测试。
- [x] 本报告引用的金额均直接来自运营商公示，未添加估算金额、插值或未经核实的黄金期望值。

## 后续工作

继续 M2 的六家运价、四处直通与附加费，之后做 M3 和真实数据黄金对账。
