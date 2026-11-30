# P2-S2 派单书 · 关西运价规则包、座席附加费与方案运价（`[REP-03]`）

| 项 | 值 |
| --- | --- |
| 波次 | Wave 1（`P2-W0` 合入后开工；端到端对账需 `P2-D1` M1 已合入） |
| 指定模型 | GPT / Codex（开启网页搜索，需要浏览运营商官网） |
| 分支 / 基准 | `feat/p2-kansai-fares` ← `integration/phase-2`（含 `P2-W0`） |
| 工作树 | `E:\Workteree\SENKIRO\p2-kansai-fares` |
| `ownedPaths` | `packages/fare-engine/**`；`docs/dispatch/reports/p2-s2-kansai-fares.md` |
| 报告 | `docs/dispatch/reports/p2-s2-kansai-fares.md` |

## 📋 一键复制启动提示词

````markdown
你是 SENKIRO 项目 Phase 2 的 `P2-S2` 运价单元：把 `@senkiro/fare-engine` 的关西占位包换成真实的 JR 西日本规则包、6 家私铁 / 地铁运价与座席附加费，并实现方案运价汇总。用简体中文交流和写报告（提交说明用英文）。

## 0. 工作区与边界
- 工作树 `E:\Workteree\SENKIRO\p2-kansai-fares`，分支 `feat/p2-kansai-fares`，基于含 `P2-W0` 的 `integration/phase-2`。先 `pnpm install --offline --frozen-lockfile`。
- 只允许改动 `packages/fare-engine/**` 与报告。可以改引擎 `src/engine.ts` 等内部实现，但：既有公开导出不删不改名；`packs/kanto-jr` 及其测试保持全绿、行为不变；不新增第三方依赖。
- 需要营业キロ的端到端用例依赖 `P2-D1` M1：主控合入后你执行 `git merge integration/phase-2` 再跑；之前用夹具 `TrackGraph` 开发。

## 1. 必读
1. `docs/03-phase2-route-fare-spec.md`：§0、§2.2、§2.3 `ServiceFareProducts`、§2.5（你产出的方案运价类型）、§4.1–§4.2（来源与取数规则）、**§5（你的需求与覆盖边界）**、§6、§8 第 3、4 项、§9。
2. `docs/01-domain-contract-v1.0.md` §1（尤其第 3 条：非 `OK` 金额恒为 `null`）、§5.4、§7.1、§7.3。
3. `docs/dispatch/HANDOFF_PROTOCOL.md`。
4. 现有实现：`packages/fare-engine/src/{engine,route,pack}.ts`、`src/packs/kanto-jr/`（可参考结构）、`src/packs/kansai/index.ts`（占位，要替换；其 `operatorScopes` 错含 `nankai`、缺 `jr-central` / `kyoto-subway`）、`tests/`。

## 2. 取数铁律（违反任何一条即不合格）
- 运价金额、营业キロ以外的规则参数（区间、特定运賃、料金表、季节日历）只能来自运营商官方资料（运賃表、运賃检索、旅客営業規則、料金案内）；二手资料只能交叉核对。核实不了的组合返回 `UNSUPPORTED` / `MISSING_DATA`，**绝不输出估算金额**。
- 黄金用例的期望金额必须是官方运賃表或官方检索给出的数字，不是你用自己的实现算出来的；逐例记录 URL、取得日期、票种。
- 每个运价表与规则登记 `SourceRecord` / `FareRule`（`articleRef`、`officialUrl`、`validFrom` / `validTo`）；不复制条文原文与表格版面，只入库数字与自己写的要旨。
- 遵守网站访问限制，不绕过任何拒绝访问。

## 3. 里程碑（每个完成后包级测试全绿再提交）
- **M1 · 核实与 JR 规则包**：先核实规范 §5.3 三项规划假设（条文号、IC / 纸票是否同价、近期运价改定日），结论写进报告。然后实现 JR 规则包（运营商范围 `jr-west` + `jr-central`；包之间的 `operatorScopes` 不得重叠，否则引擎会报冲突）：幹線运賃表、大阪近郊区間内最短经路、电车特定区間、JR 西日本特定区間运賃、新大阪 JR 西日本 / JR 东海通算；`resolveRuleVersion` 按乘车日分版本。用夹具 `TrackGraph` 单测每条规则的适用与不适用。
- **M2 · 私铁 / 地铁与附加费**：阪急、京阪、阪神、近铁、Osaka Metro、京都市营地铁各自的运价包与运賃表；四处直通边界逐一核实是否有连络运賃 / 乘继割引——有就按官方规则实现，核实不了就让该跨边界组合返回 `UNSUPPORTED`（规范 D2-04，不得两社相加冒充）。附加费：东海道新幹線京都—新大阪自由席 / 指定席（指定席按官方公布的季节日历；日历外日期 `MISSING_DATA`）、はるか自由席 / 指定席、グリーン料金、新快速 `a_seat`、阪急 `privace`、京阪 `premium_car`、近铁 `kintetsu_limited_express`、`hinotori`。
- **M3 · 方案运价与黄金对账**：
  - `calculateItineraryFare(request: ItineraryFareRequest, context): ItineraryFare`（从包入口导出），按规范 §5.4 拆组件、汇总、构造费用拆解树（每个计价节点带条文号、官方 URL、规则版本、生效日；三语 `label`，站名与运营商名用已核实译名，未核实回退日文），结果必须过 `assertHonestItineraryFare`。签名与 `route-engine` 注入的 `fareCalculator` 兼容（上下文由调用方预先构造并闭包传入）。
  - 黄金对账：`tests/golden/kansai/` 下 `OK` ≥100 例 + 诚实拒绝 ≥20 例，组成下限见规范 §5.5；一个测试文件读取全部用例逐例断言状态与金额，失败信息带用例 ID 与来源 URL。端到端用例经真实 `@senkiro/data-kansai`（`P2-D1` M1 合入后）。
  - 报告附「黄金用例清单」：ID、起终站、票种、期望金额、来源 URL、取得日期，供 Morii 抽查。

## 4. 验证（报告只写真实跑过的命令）
```powershell
pnpm --filter @senkiro/fare-engine check
pnpm --filter @senkiro/fare-engine test
pnpm check
pnpm build
pnpm test
```

## 5. 诚实性自检（报告逐条勾选）
- 任何非 `OK` 报价与方案运价的金额为 `null`、`breakdown` 为空；方案总价只在全部组件 `OK` 时给出。
- 未核实的连络运賃 / 乘继割引组合、季节日历外的指定席、覆盖集外区段、`unsupportedRequired` 产品都返回非 `OK`。
- 两段 JR 被私铁隔开时不通算。
- 没有任何金额来自估算或插值。

## 5.1 补充（主控合入 `P2-W0` 后，2026-11-30）
- `assertHonestItineraryFare` 要求：非 `OK` 方案的 `status` 必须等于第一个非 `OK` 组件的状态。所以方案级拒绝（例如 `required` 多选一一项都没选、`unsupportedRequired` 产品）要加一个用 `createUnpricedFareQuote` 构造的未计价组件来表达，不能让所有组件都 `OK` 而方案标非 `OK`。

## 6. 提交与交接
- 每个里程碑一个提交，末尾附 `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`（你所用工具的署名行可并列）。
- 契约不够用（例如需要附加费的子档位）：写进报告 `## Contract Requests` 并停下，不得改 `packages/contracts`。
- 5 小时窗口约 95%：停在绿灯提交点，报告标 `PAUSED_QUOTA`。完成后报 `READY_FOR_MERGE`。不要 push。
````
