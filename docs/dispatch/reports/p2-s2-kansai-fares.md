# 交接报告 · P2-S2 关西运价

- **状态** `BLOCKED`
- **分支** `feat/p2-kansai-fares`
- **基线与暂停前实现 HEAD** `6ee0bcf`（包含 P2-W0 合并 `76fd655`）
- **工作树** `E:\Workteree\SENKIRO\p2-kansai-fares`
- **工具** Codex（GPT-6）

## 路径与里程碑

本次只新增本报告。

- [ ] M1 · JR 规则包。已读规范、契约和现有实现，已定位 JR 西日本官方规则入口与大阪电车特定区间官方价表。§5.3 的条文、各社 IC 与纸票同价情况及改定日期尚待逐条核实。[JR 西日本运输条款](https://www.jr-odekake.net/railroad/ticket/guide/stipulation/) · [大阪电车特定区间普通运价表](https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_00_futsu.pdf)
- [ ] M2 · 私铁、地铁和附加费。已确认近铁特别车厢两档价格及其购买条件，见下方契约申请。
- [ ] M3 · 方案运价与黄金对账。尚无黄金用例，真实数据端到端验证待 P2-D1 M1 合入。

## 实际执行的验证

- `pnpm install --offline --frozen-lockfile` · 默认沙箱尝试因工作树不可写返回 `EPERM`，获准后在同一路径重跑，退出码 0，离线安装 11 个工作区项目的锁定依赖。
- 包级 `check`、`test` 与全仓 `check`、`build`、`test` 未运行。按契约缺口停工要求，尚无代码里程碑。

## Contract Requests

**CR-01 · 在报价输入中明确选择「ひのとり」的特别车厢。** 近铁要求普通乘车券、特急券及特别车厢券。标准车厢和高级车厢是同一服务的两种选择。近铁官方价表 2026-03-14 版列明，1–40 公里档的成人特别车厢费分别为 100 日元和 300 日元。此处引用的是附加费，完整票价还须计入普通运价和特急料金。取得日期为 2026-11-30。[近铁特急券指南「特急 ひのとり」](https://www.kintetsu.co.jp/gyoumu/kippu/tokkyuuken/tokkyuuken.html) · [近铁旅客运价与营业里程表 §3「特別車両料金」](https://www.kintetsu.co.jp/gyoumu/kippu/pdf/kirotei_20260314.pdf) · [近铁「ひのとり」两档价表](https://www.kintetsu.co.jp/senden/hinotori/index.html)

`SurchargeType` 仅有 `hinotori`。单笔报价用 `FareQuoteRequest.surchargeType`，方案报价用 `ItineraryFareRide.surcharges`，Worker 对两者使用同一个枚举解析。`ServiceFareProducts.required` 虽能表示必选组，当前也只收到这一个值。同一日期、经路、车次及票种的两档选择会产生相同输入，无法唯一确定金额。

请主控裁定向后兼容的档位表达。最小改动建议是在保留 `hinotori` 的前提下新增 `hinotori_regular` 与 `hinotori_premium`，同步更新 Worker 解析。列车可用两个必选组表达 `[[kintetsu_limited_express], [hinotori_regular, hinotori_premium]]`。旧请求单传 `hinotori` 时，请明确返回未计价状态，直到乘客选定档位。契约验收应覆盖两种档位通过单笔及方案 Worker 入口、档位缺失或同选时拒绝，以及方案状态与首个未计价组件一致。

## 诚实性自检

- [ ] 非 `OK` 报价与方案金额为 `null`，`breakdown` 为空，全部组件 `OK` 才给总价。待实现及测试。
- [ ] 未核实连络运价 / 乘继折扣、季节日历外指定席、覆盖集外区段及 `unsupportedRequired` 均不给金额。待实现及测试。
- [ ] 两段 JR 之间隔有私铁时分别计价。待实现及测试。
- [x] 本报告引用的金额均直接来自运营商公示，未添加估算金额、插值或未经核实的黄金期望值。

## 恢复步骤

主控裁定并合入契约后，在本工作树执行 `git merge integration/phase-2`，继续 §5.3 的逐条核实和 M1 夹具开发。P2-D1 M1 如尚未合入，待合入后再合并集成分支并跑真实数据端到端对账。截至本报告，`integration/phase-2` 位于 `b763646`，P2-D1 M1 尚未合入。
