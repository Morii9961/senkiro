# Dispatch Report — P3.5-W1-S4 · 票种与纪念票收藏（mvpr-museum）

- **Status**: `PAUSED_QUOTA`
- **Branch**: `feat/mvpr-museum`
- **Base Commit**: `626cc8505ac93e03fa978de44809d1ac46c9f85b`（W0-S1、W0-S2 合入后的 Wave 1 放行提交）
- **Head Commit**: 本报告所在提交（只新增本报告，无代码改动）
- **Model Used**: Claude Opus 5.5

## 1. 开工基线（2026-12-05 核对）

- 路径 `E:\Workteree\SENKIRO\mvpr-museum`，分支 `feat/mvpr-museum`，HEAD `626cc85…`，`git status --porcelain` 为 0 行。
- 集成树 `integration/phase-3.5` 此时为 `5ca629e`，比放行提交多 3 个文档提交（W0-S3 退回与看板），`p3.5-w1-s4-museum.md` 无变化，无需同步。

## 2. Owned Paths Check

- 本次只新增 `docs/dispatch/reports/mvpr-museum.md`，在 ownedPaths 内：`YES`。

## 3. 已完成 / 未完成

- [x] 通读派单全文、Phase 3.5 README、`original.md`、`sources.md`、`HANDOFF_PROTOCOL.md`。
- [x] 通读 W0-S2 台账：`references/tickets.md`、`jr-rules.md`、`official-assets.md`。
- [x] 通读现有实现：`city-zone.ts`、`templates/specs.ts`、`render-ticket.ts`、`guard.ts`，以及契约 `CommemorativeTicket`、`JourneyTicketCandidate`、`assertValidCommemorativeTicket`。
- [ ] S0 取样矩阵（尚未写）
- [ ] S1 产品字段（券种、附加券关系、空值）
- [ ] S2 规则复核（200.0/200.1、资料不足、特急券回退等）
- [ ] S3 渲染与收藏（新版式）
- [ ] S4 导出与四种条码阳性对照/零检出
- [ ] S5 1440×900 与 390×844 双主题实拍
- 未打开 16 张原图，未运行任何构建或测试。

## 4. Verification Results (Real Runs Only)

- `git -C E:\Workteree\SENKIRO\mvpr-museum status --porcelain` → 0 行（开工时）。
- 未运行 `pnpm` 检查、单测、构建或 E2E。

## 5. 阅读中确认的事实与设计约束（供接手使用）

- 契约 `JourneyTicketCandidate` 只有 `ride`、`originNames`、`destinationNames`，没有券种、发行方、车次、车厢、座位、金额字段。`CommemorativeTicket` 只有 `templateId`（`jnr-seiji / showa-b-ticket / kansai-maroon`）、显示端点、`travelDate`、`seatClassLabel`。因此券种必须由调用方显式传入，不能从站名或颜色推出。要持久化券种、发行方、车次、车席，需写 Contract Requests，并说明旧票如何显示、如何恢复映射。
- 现有 `resolveTicketDisplayEndpoints`：只要满足同一区域、`km > 200`、`exitsAndReentersZone === false` 且有来源，就显示区域名，但它**不区分券种**。派单要求只有普通券才显示区域名，特急券一律回退实站，所以需要在本包内增加显式 `fareProductKind`（例如 `ordinary | unreserved-express | reserved-express | private-base | private-reserved`），并新增反例：特急券 + 200.1 km → 实站。
- 区域成员现为京都 4 站、大阪 7 站、神户 2 站。代码注释引用的是 jreast 链接，W0-S2 的依据是 JR 西 2026-10-01 版第 86 条第 3 章第 24–27 页，ruleRef 应改指该页。
- 图 13 / 14 记录的事实（详见 tickets.md）：13A 是普通乘车券，下半部被遮挡，站对、金额、日期、纸幅均为空。13B 是自由席特急券，可见京都→天王寺和 ¥1,200（这只属于该张实物），车次和座位不适用。14A/14B 是 JR 东日本指定席特急券，可分为券种 → 区间 → 乘车日/发到时刻/列车名号 → 车厢座位/禁烟/金额 → 发售日期地点；不在八社范围内，只参考分组方式。版式参考：JR 西普通券（第 189 条，5.75×3 cm）、JR 西指定席（第 223 条，按票种/区间/指定内容三行）、京阪/阪神/Osaka Metro 单程券（「站名→XXX 円区間」，顶行写运营方）。所有样图都只作参考，不能复刻底纹、JR 标、票号或二维码。
- 证据不足的单元：阪急、近铁、京都市交通局的纸券图样；JR 东海独立普通券；阪神、Osaka Metro、京都市的附加券。

## 6. Contract Requests

- 暂无已提交的请求。预计需要：券种、发行方、列车名号、车厢座位、核实金额。在提交请求前，先写清旧票的显示和恢复映射（旧 templateId 显示为「券种未记录」，端点保留原值）。

## 7. Open-Source & Honesty Self-Check

- [x] 未提交密钥、`.env` 或 raw 数据
- [x] 未编造站名、票价或时刻
- [x] 没有代码改动，水印和条码守卫保持原样

## 8. Resume Instructions

1. 在 `E:\Workteree\SENKIRO\mvpr-museum` 核对 HEAD 是本报告提交，且工作区干净。
2. 打开 `E:\Workteree\SENKIRO-evidence\2026-12-04\originals\12.png`、`13.jpg`、`14.jpg` 目视对照，再写 S0 矩阵（来源样例 → 字段顺序/字重/纸幅 → 原创模板 → 场景，八社逐家标出已见样张、仅有文字或待授权）。
3. 在 `packages/ticket-museum` 增加显式券种输入和版式规格，修改 `city-zone.ts`：非普通券一律回退实站，并补 200.0/200.1、同区、非 JR、非有限值、资料不足、特急券等反例测试。旧三个 templateId 继续兼容。
4. 重做票面（基础券与特急券分联、印字层级、车次/区间/席别；缺值留空），保持 `SAMPLE · 記念用 · 乗車不可` 永久水印和 `inspectRenderedSvgSafety`。
5. 运行 `pnpm --filter @senkiro/ticket-museum check typecheck test`，再跑 Web 的 tickets-museum 测试和 `apps/web/tests/tickets-museum/e2e-and-capture.mjs`。从真实下载目录逐件打开 SVG/PNG/海报，先做四种条码的阳性对照，再扫描零检出。
6. 按 S5 机位实拍并完成本报告，改为 `READY_FOR_MERGE`。
