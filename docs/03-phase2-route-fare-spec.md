# Phase 2 技术规范：多运营商可解释换乘与关西票价闭环（`SENKIRO Route` + `Tickets Core` Spec v1.0）

> **文档版本**：`v1.0` · 2026-11-30 · `P2-Coord`（Claude）冻结  
> **集成基线**：`integration/phase-2`（基于 `origin/main@cca0715`）  
> **上位文档**：[plan-v1.0.md](./plan-v1.0.md) §3 Phase 2、[01-domain-contract-v1.0.md](./01-domain-contract-v1.0.md)（本规范的契约增补登记在其 §7.3）、[02-phase1-atlas-spec.md](./02-phase1-atlas-spec.md)（关西 `SkId` 注册表，Phase 2 原字复用）  
> **派单总览**：[dispatch/phase-2/README.md](./dispatch/phase-2/README.md)

本规范冻结 Phase 2 的契约形状、Worker 协议、数据源与许可、运价覆盖边界、深链协议和 Exit Gate 2。派单书只引用本规范的章节，不另起定义；实现中发现本规范不够用，按交接规程写 `## Contract Requests`，由主控改规范。

---

## 0. 开局现状与 Phase 2 决策

### 0.1 代码与数据现状（主控 2026-11-30 在 `cca0715` 读取）

| 项 | 现状 | 对 Phase 2 的影响 |
| --- | --- | --- |
| `@senkiro/data-kansai` | 878 站、908 区段；`operatingKm` 全为 `null`；32 个 `Interchange.walkingMinutes` 全为 `null`；无任何 `ServicePattern` / 时刻 / 发车间隔 | 路由和 JR 运价都缺输入，必须由数据单元 `P2-D1` 补（§4） |
| `@senkiro/fare-engine` | 引擎按「起终点运营商都在同一规则包」选包，一次报价只算一个规则包、一种附加费；`packs/kansai` 是 `UNSUPPORTED` 占位（`operatorScopes` 含 `nankai`，缺 `jr-central`、`kyoto-subway`） | 多社方案要拆成多个运价组件再汇总（§2.5、§5）；占位包由 `P2-S2` 替换 |
| `@senkiro/station-3d` | 站内寻路 `routesFrom` / `findStationRoute` 是纯函数，但包只有 `.` 一个出口，且对 `react` / `three` 有 peer 依赖 | Worker 不能导入整个包；`P2-W0` 增加纯函数子路径 `./route`（§2.6） |
| `<StationExplorer />` | 无「预填起终点路线」的 props；Web 槽位 `StationExplorerSlotProps` 也没有 | `P2-S3` 增加（§7） |
| `apps/web` 路线模块 | `RouteModule` 把 URL `from` / `to` 当自由文本存 | `P2-S3` 改为站点选择器，`from` / `to` 改存 `SkId`（§7.1） |

### 0.2 Phase 2 决策（主控冻结）

| 编号 | 决策 |
| --- | --- |
| **D2-01 · 波次** | `P2-W0`（契约 + `station-3d/route` 子路径）与 `P2-D1` M1（营业キロ，不依赖新契约）同时开工；`P2-W0` 合入后放行 `P2-S1` / `P2-S2` / `P2-S3` 并行；`P2-D1` M2 起合入 `P2-W0` 再继续。四路汇合后 `P2-W2` 接线并跑 Exit Gate 2。 |
| **D2-02 · 时刻精度** | 仓库内的关西时刻数据一律是 **`frequency`**：官方公布的标准所要时分 + 发车间隔带，人工读取、逐条登记 `SourceRecord`。不生成任何「几点几分发车」的班次。逐班 `timetable` 只允许两种来源：许可明确允许再分发的开放数据（候选：京都市营地铁 ODPT GTFS，§4.2），或本机 `.gitignore` 的本地构建层（D-03 第二层，不进仓库、不进 E2E）。 |
| **D2-03 · 换乘时间** | 站内寻路的 `distanceMeters` / `durationMinutes` 与 `Interchange.walkingMinutes` 继续为 `null`。路由需要的换乘时间由 **SENKIRO 换乘预留规则 `sk-transfer-allowance-v1`**（§3.4）按过闸数、换层数推算，结果标为「估算」，界面必须写明「非实测步行时间」。 |
| **D2-04 · 多社运价** | 方案票价 = 若干运价组件（每个组件是一张诚实的 `FareQuote`）。全部组件为 `OK` 才给方案总价；任一组件非 `OK`，方案总价为 `null`，组件各自展示。跨社直通处是否存在连络运赁 / 乘继割引，未核实前该组合返回 `UNSUPPORTED`，**不得用两社运价相加冒充**。 |
| **D2-05 · 商圈** | 新增实体前缀 `area`（`sk:area:<scope>:<slug>`），用「商圈」把不在同一复合体、但乘客会当作同一出发地的车站并列（如梅田七站 + 淀屋橋 + 新大阪）。商圈只表示「可选起点」，不表示站间可步行，也不给步行时间。 |
| **D2-06 · Worker 边界** | 路由与运价计算在 Web Worker 内运行，消息协议冻结于 `@senkiro/contracts`（§2.7）。`route-engine` 不依赖 `fare-engine`，运价由 Worker 宿主注入；真正的 Worker 入口文件在 `apps/web`，由 `P2-W2` 接线。 |
| **D2-07 · 黄金对账** | `P2-S2` 交付 ≥100 例 `OK` 黄金用例 + ≥20 例诚实拒绝用例；每例期望金额取自运营商官方运价表或官方检索结果，记录 URL 与取得日期。Exit Gate 2 由 Morii 抽查 10 例。 |
| **D2-08 · 关东** | Phase 2 只做关西。`RouteQuery.region === 'kanto'` 返回 `UNSUPPORTED_REGION`；关东运价包（`packs/kanto-jr`）原样保留，不扩充。 |

---

## 1. 波次与单元

```mermaid
flowchart LR
    C["P2-Coord<br/>本规范 + 派单书"] --> W0["Wave 0 · P2-W0<br/>contracts + station-3d/route"]
    C --> D1a["Wave 0/1 · P2-D1 M1<br/>营业キロ（无新契约）"]
    W0 --> S1["Wave 1 · P2-S1<br/>route-engine"]
    W0 --> S2["Wave 1 · P2-S2<br/>fare-engine 关西包"]
    W0 --> S3["Wave 1 · P2-S3<br/>Route / Tickets UI"]
    W0 --> D1b["Wave 1 · P2-D1 M2–M3<br/>发车间隔 / 商圈 / 站名"]
    D1a --> D1b
    S1 --> W2["Wave 2 · P2-W2<br/>Worker 接线 + Exit Gate 2"]
    S2 --> W2
    S3 --> W2
    D1b --> W2
```

| 单元 | 内容 | 依赖 | `ownedPaths` 见 |
| --- | --- | --- | --- |
| `P2-W0` | §2 全部契约类型、守卫与单测；`station-3d` 的 `./route` 纯函数子路径 | 无 | [p2-w0-contracts-brief.md](./dispatch/phase-2/p2-w0-contracts-brief.md) |
| `P2-D1` | 关西覆盖集的营业キロ、`ServiceFrequency`、商圈注册表、覆盖集站名三语；Phase 1 数据遗留 | M1 无；M2 起依赖 `P2-W0` | [p2-d1-kansai-data-brief.md](./dispatch/phase-2/p2-d1-kansai-data-brief.md) |
| `P2-S1` | `packages/route-engine`：网络索引、RAPTOR（`timetable` / `frequency` 两种时间模型）、商圈展开、直通识别、四种排序、换乘画像生成器、Worker 消息处理器 | `P2-W0` | [p2-s1-route-engine-brief.md](./dispatch/phase-2/p2-s1-route-engine-brief.md) |
| `P2-S2` | `packages/fare-engine`：关西规则包（JR 西日本 + 6 家私铁 / 地铁 + 座席附加费）、方案运价汇总 `calculateItineraryFare`、黄金对账 | `P2-W0`；端到端对账需 `P2-D1` M1 | [p2-s2-kansai-fares-brief.md](./dispatch/phase-2/p2-s2-kansai-fares-brief.md) |
| `P2-S3` | `apps/web` 规划器、方案对比、费用拆解树、票价计算器、站内换乘预览；`<StationExplorer />` 预填路线 | `P2-W0` | [p2-s3-route-ui-brief.md](./dispatch/phase-2/p2-s3-route-ui-brief.md) |
| `P2-W2` | Worker 入口接线、真实数据联调、Exit Gate 2 E2E、Phase 1 遗留收尾 | 全部 Wave 1 | [p2-w2-exit-gate-brief.md](./dispatch/phase-2/p2-w2-exit-gate-brief.md) |

---

## 2. 冻结契约（`P2-W0` 实现于 `@senkiro/contracts`）

全部为**增补**：不删除、不改名、不改变任何既有字段语义；`DOMAIN_CONTRACT_VERSION` 保持 `'1.0'`。下列代码是形状规范，`P2-W0` 可以补 JSDoc、守卫与 Zod 解析器，但不得改字段名、可选性与联合成员。

### 2.1 实体前缀 `area`（`ids.ts`）

- `EntityIdPrefix` 增加 `'area'`；正式校验正则相应加入 `area`。
- `parseLegacyLabId` 的别名表不变（Lab 数据没有商圈）。

### 2.2 枚举增补（`fare.ts`）

```ts
// SurchargeType 增加一个成员（JR 西日本 新快速 Aシート 座席指定券）
| 'a_seat'
```

`P2-W0` 必须在全仓 `pnpm typecheck` 下确认没有穷举 `switch` 因此报错；若有，写入报告的 `## Contract Requests`，不得越界修改其他包。

**CR-01 增补（2026-11-30 主控裁定，回应 `P2-S2`）**：ひのとり的特别车辆费分レギュラー / プレミアム两档，金额不同。`SurchargeType` 再增加两个成员，保留 `'hinotori'` 不删：

```ts
| 'hinotori_regular'  // ひのとり レギュラー車両 特別車両料金
| 'hinotori_premium'  // ひのとり プレミアム車両 特別車両料金
```

- 旧值 `'hinotori'` 不表示任何档位：规则包收到它一律返回 `UNSUPPORTED`（原因写明「未指定ひのとり座席档位」），不得默认按某一档计价。
- ひのとり列车的 `ServiceFareProducts.required` 写成 `[['kintetsu_limited_express'], ['hinotori_regular', 'hinotori_premium']]`；数据与界面一律使用新成员。
- 通用规则：`required` 的每一组是「恰好选一项」。一组一项都没选，或同一组选了两项以上（如同时选两档），该方案 `UNSUPPORTED`，按 §2.5 守卫以未计价组件表达。
- 界面与其他包里按 `SurchargeType` 建的文案 / 映射表不得写成穷举的 `Record<SurchargeType, …>`，必须有「未知成员显示原值」的兜底，以免以后再增成员时类型报错。

### 2.3 运营服务增补（`service.ts`）

```ts
/** 一个服务模式在某个时段的发车间隔带（官方公布的「日中 15 分間隔」之类）。 */
export interface HeadwayBand {
  dayType: 'weekday' | 'saturday' | 'holiday' | 'saturday_holiday' | 'daily';
  /** 服务时刻 `HH:MM`，可跨日（`24:30`）。区间左闭右开。 */
  fromTime: string;
  toTime: string;
  /** 官方写「10〜15分間隔」时 min=10、max=15；写「15分間隔」时两者相等。 */
  headwayMinutesMin: number;
  headwayMinutesMax: number;
}

/** 标准所要时分：相对首站发车的分钟数；未核实的站写 null（引擎不得在该站上下车）。 */
export interface StopOffset {
  stationId: SkId<'station'>;
  arrivalOffsetMinutes: number | null;
  departureOffsetMinutes: number | null;
}

/** `frequency` 精度的服务数据（D2-02）。每个方向单独一条。 */
export interface ServiceFrequency {
  servicePatternId: SkId<'service'>;
  stopOffsets: StopOffset[]; // 顺序与 ServicePattern.stopStationIds 完全一致
  headways: HeadwayBand[];
  schedulePrecision: 'frequency';
  provenance: Provenance; // sourceIds 必须非空；dataNature 为 'manual-verified' 或 'official'
  validFrom: string | null;
  validTo: string | null;
}

/** 列车要求或可选的座席 / 特急产品。required 的每一项是「多选一」。 */
export interface ServiceFareProducts {
  required: SurchargeType[][]; // 例：はるか [['limited_express_non_reserved','limited_express_reserved']]
  optional: SurchargeType[];   // 例：阪急特急 ['privace']、京阪特急 ['premium_car']
  /** 必须购买但 SurchargeType 无法表达的产品（如京阪ライナー券），出现即该列车运价 UNSUPPORTED。 */
  unsupportedRequired: string[];
}

// ServicePattern 增加可选字段：
//   fareProducts?: ServiceFareProducts;   // 缺省 = 未核实，引擎视为 { required: [], optional: [], unsupportedRequired: [] } 并给警告
// ServiceGraph 增加可选字段：
//   frequencies?: ServiceFrequency[];
```

守卫：`assertServiceFrequency(freq, pattern)` 校验 `stopOffsets` 与站序一致、偏移单调不减、`headwayMinutesMin <= headwayMinutesMax`、`sourceIds` 非空。

### 2.4 路由查询与方案（新文件 `route.ts`）

```ts
export const ROUTE_SORT_STRATEGIES = ['fastest', 'cheapest', 'fewest_transfers', 'step_free'] as const;
export type RouteSortStrategy = (typeof ROUTE_SORT_STRATEGIES)[number];

export type RoutePlaceRef =
  | { kind: 'station'; stationId: SkId<'station'> }
  | { kind: 'complex'; complexId: SkId<'complex'> }
  | { kind: 'area'; areaId: SkId<'area'> };

export type RouteTimeConstraint =
  | { kind: 'depart_at'; date: string; time: string } // YYYY-MM-DD + 服务时刻 HH:MM
  | { kind: 'arrive_by'; date: string; time: string }
  | { kind: 'any_time'; date: string };               // 取该日类型 12:00 所在的发车间隔带

export interface RouteQuery {
  region: AppRegion;
  origin: RoutePlaceRef;
  destination: RoutePlaceRef;
  time: RouteTimeConstraint;
  sort: RouteSortStrategy;
  ticketType: TicketType;
  maxTransfers: number;      // 默认 3，上限 5
  maxItineraries: number;    // 默认 8，上限 12
  allowShinkansen: boolean;  // 默认 true
  allowSurchargeTrains: boolean; // 默认 true；false 时排除 required 非空的列车
  transferAllowance: 'standard' | 'relaxed'; // §3.4
}

/** 商圈：乘客视为同一出发地 / 目的地的一组独立车站（D2-05）。 */
export interface RouteArea extends BaseEntity<'area'> {
  region: AppRegion;
  members: Array<{
    stationId: SkId<'station'>;
    role: 'core' | 'nearby';
    /** 三语说明，例如「不在梅田复合体内，需另行前往」；不含步行时间。 */
    accessNote: LocalizedNames | null;
  }>;
}

export interface RouteDuration {
  nature: 'timetable' | 'frequency';
  /** timetable：三者相等。frequency：min = 乘车 + 换乘预留；expected 加半个间隔；max 加整个间隔。 */
  minMinutes: number;
  expectedMinutes: number | null; // 任一乘车段间隔未知 → null
  maxMinutes: number | null;
}

export interface RouteRideLeg {
  kind: 'ride';
  id: string;                          // 方案内唯一，如 'r0'
  servicePatternId: SkId<'service'>;
  serviceCategory: string;             // 运营商原文，如 '新快速'、'特急'
  tripId: SkId<'trip'> | null;         // frequency 模式恒为 null
  trainNumber: string | null;          // 只放官方列车番号；frequency 模式恒为 null
  operatorIds: SkId<'operator'>[];     // 直通时多于一个，按乘车顺序
  railLineIds: SkId<'line'>[];
  throughServiceId: SkId<'through'> | null;
  boardStationId: SkId<'station'>;
  alightStationId: SkId<'station'>;
  stopStationIds: SkId<'station'>[];   // 含上下车站
  segmentIds: SkId<'segment'>[];       // Phase 3 记录乘车的输入
  departureTime: string | null;        // frequency 模式恒为 null
  arrivalTime: string | null;
  rideMinutes: number;
  headway: { min: number; max: number } | null;
  schedulePrecision: SchedulePrecision;
  fareProducts: ServiceFareProducts | null; // null = 未核实
  provenance: Provenance;
}

export interface HubTransferPreview {
  hub: AppHub;
  fromPlaceId: SkId<'place'>;
  toPlaceId: SkId<'place'>;
  stepFree: boolean;
}

export interface RouteTransferLeg {
  kind: 'transfer';
  id: string;                          // 如 't0'
  fromStationId: SkId<'station'>;
  toStationId: SkId<'station'>;        // 同站同台换乘时与 from 相同
  complexId: SkId<'complex'> | null;
  gateType: 'same_station' | 'in_gate' | 'out_of_gate' | 'unknown';
  gatePasses: number | null;           // 来自换乘画像；无画像为 null
  levelChanges: number | null;
  stepFree: boolean | null;            // true 仅当画像存在无台阶路线
  inferredLinkCount: number | null;
  allowanceMinutes: number;            // §3.4 推算值
  allowanceBasis: 'hub-profile' | 'interchange' | 'same-station' | 'default';
  allowancePolicy: 'sk-transfer-allowance-v1';
  walkingMinutes: null;                // Phase 2 恒为 null（D2-03）
  preview: HubTransferPreview | null;  // 有站内模型时给出，供「查看站内 3D/2D 换乘导览」
}

export type RouteLeg = RouteRideLeg | RouteTransferLeg;

export type RouteWarningCode =
  | 'frequency-schedule'      // 含按发车间隔估算的乘车段
  | 'transfer-estimated'      // 含 §3.4 估算换乘
  | 'endpoint-differs'        // 实际起 / 终站与用户所选站不同（商圈展开）
  | 'step-free-unverified'    // 有换乘无台阶信息未核实
  | 'fare-products-unverified'
  | 'fare-unavailable';       // 方案总价为 null

export interface RouteWarning {
  code: RouteWarningCode;
  legIds: string[];
  message: LocalizedNames;
}

export interface RouteItinerary {
  id: string;                          // `itin-` + 8–16 位小写十六进制，由腿序列确定性哈希
  originStationId: SkId<'station'>;
  destinationStationId: SkId<'station'>;
  legs: RouteLeg[];                    // ride / transfer 交替，首尾为 ride
  duration: RouteDuration;
  transfers: number;
  operatorIds: SkId<'operator'>[];
  usesShinkansen: boolean;
  requiresSurcharge: boolean;
  stepFree: boolean | null;            // 全部换乘 stepFree===true 才为 true；任一 false 为 false；否则 null
  gatePasses: number | null;           // 所有换乘之和；任一为 null 则为 null
  schedulePrecision: SchedulePrecision; // 各乘车段中最弱的一档
  fare: ItineraryFare | null;          // 运价阶段填入；null = 尚未计算
  warnings: RouteWarning[];
  provenance: Provenance;
}

export interface RoutePlanResult {
  query: RouteQuery;
  status: 'OK' | 'NO_ROUTE' | 'INVALID_QUERY' | 'UNSUPPORTED_REGION' | 'MISSING_DATA';
  statusReason: string;
  itineraries: RouteItinerary[];       // 已按 query.sort 排序
  expandedOriginIds: SkId<'station'>[];
  expandedDestinationIds: SkId<'station'>[];
  networkVersion: string;
  computeMs: number;
}
```

`P2-W0` 同时提供：`parseRoutePlaceRef(value: string): RoutePlaceRef | null`（按 `SkId` 前缀识别 station / complex / area）、`isItineraryId(value)`、`DEFAULT_ROUTE_QUERY_OPTIONS`、`assertRouteItinerary(it)`（腿交替、首尾为 ride、`walkingMinutes === null`、frequency 段无时刻无列车番号、`stepFree` / `gatePasses` 汇总与腿一致）。

### 2.5 方案运价（`fare.ts` 增补）

```ts
/** 方案运价的输入：只含运价需要的乘车事实，不引用 route-engine 类型。 */
export interface ItineraryFareRide {
  legId: string;
  operatorIds: SkId<'operator'>[];
  railLineIds: SkId<'line'>[];
  segmentIds: SkId<'segment'>[];
  boardStationId: SkId<'station'>;
  alightStationId: SkId<'station'>;
  servicePatternId: SkId<'service'>;
  serviceCategory: string;
  throughServiceId: SkId<'through'> | null;
  /** 乘客为这段乘车选择的附加产品；空数组 = 不买任何附加产品。 */
  surcharges: SurchargeType[];
}

export interface ItineraryFareRequest {
  itineraryId: string;
  travelDate: string;
  ticketType: TicketType;
  rides: ItineraryFareRide[];
}

export interface ItineraryFareComponent {
  id: string;                          // 如 'base:jr' 'base:hankyu' 'surcharge:r1:premium_car'
  kind: 'base_fare' | 'surcharge';
  legIds: string[];
  operatorIds: SkId<'operator'>[];
  quote: FareQuote;                    // 每个组件自身都是诚实报价
}

/** 费用拆解树的节点；由组件的 breakdown 与 explanation 派生。 */
export interface FareExplanationNode {
  id: string;
  label: LocalizedNames;
  amountYen: number | null;            // 非 OK 节点恒为 null
  status: FareQuoteStatus;
  rule: { ruleId: string; articleRef: string; officialUrl: string; ruleVersion: string | null; validFrom: string | null } | null;
  children: FareExplanationNode[];
}

interface ItineraryFareCommon {
  itineraryId: string;
  travelDate: string;
  ticketType: TicketType;
  components: ItineraryFareComponent[];
  tree: FareExplanationNode[];
  disclaimers: string[];
  statusReason: string;
}

export interface PricedItineraryFare extends ItineraryFareCommon {
  status: 'OK';
  totalAmountYen: number;              // = 各组件 totalAmountYen 之和
}

export interface UnpricedItineraryFare extends ItineraryFareCommon {
  status: UnpricedFareQuoteStatus;     // 取最先出现的非 OK 组件状态
  totalAmountYen: null;
}

export type ItineraryFare = PricedItineraryFare | UnpricedItineraryFare;
```

守卫 `assertHonestItineraryFare(fare)`：`OK` ⇔ 组件非空且全部 `OK`，且总额等于组件之和；非 `OK` 时总额为 `null`；树中非 `OK` 节点的 `amountYen` 为 `null`。另提供 `createUnpricedItineraryFare()`。

### 2.6 换乘画像与 `station-3d/route`

```ts
// station.ts 增补
export interface HubTransferMetrics {
  fromPlaceId: SkId<'place'>;
  toPlaceId: SkId<'place'>;
  gatePasses: number;
  levelChanges: number;
  steps: number;
  inferredLinkCount: number;
  unconfirmedStepFreeCount: number;
}

/** 枢纽内「某站某线站台 → 另一站另一线站台」的换乘画像，由站内寻路离线生成。 */
export interface HubTransferProfile {
  complexId: SkId<'complex'>;
  hub: AppHub;
  fromStationId: SkId<'station'>;
  fromLineId: SkId<'line'>;            // TrackGraph 登记线路（新宿经 hub-lines 别名换算）
  toStationId: SkId<'station'>;
  toLineId: SkId<'line'>;
  standard: HubTransferMetrics | null; // null = 模型内不可达
  stepFree: HubTransferMetrics | null; // null = 无无台阶路线或未核实
  modelAsOf: string;                   // 生成所用数据包的版本 / 日期
}
```

`P2-W0` 在 `packages/station-3d` 增加子路径出口 `@senkiro/station-3d/route` → `src/route-core.ts`，只再导出 `graph/build`、`graph/policy`、`route/search`、`route/transfers` 中的纯函数与类型，并用单测断言该模块图不导入 `react`、`react-dom`、`three`。`P2-S1` 的画像生成器只能经此子路径使用站内寻路。

### 2.7 Worker 消息协议（新文件 `route-worker.ts`）

```ts
export const ROUTE_WORKER_PROTOCOL_VERSION = 1 as const;

export type RouteWorkerRequest =
  | { type: 'init'; requestId: string; protocolVersion: 1; region: AppRegion }
  | { type: 'plan'; requestId: string; query: RouteQuery }
  | { type: 'fare'; requestId: string; request: ItineraryFareRequest }   // 切换座席后重算
  | { type: 'quote'; requestId: string; request: FareQuoteRequest }     // 票价计算器单段报价
  | { type: 'cancel'; requestId: string; targetRequestId: string };

export type RouteWorkerErrorCode =
  | 'protocol-mismatch' | 'not-initialized' | 'invalid-message' | 'unsupported-region' | 'internal';

export type RouteWorkerResponse =
  | { type: 'ready'; requestId: string; protocolVersion: 1; region: AppRegion; networkVersion: string; buildMs: number }
  | { type: 'plan-result'; requestId: string; result: RoutePlanResult }
  | { type: 'fare-result'; requestId: string; fare: ItineraryFare }
  | { type: 'quote-result'; requestId: string; quote: FareQuote }
  | { type: 'cancelled'; requestId: string }
  | { type: 'error'; requestId: string; code: RouteWorkerErrorCode; message: string };
```

规则：消息只含结构化克隆安全的纯数据；每个请求恰好一个响应；`cancel` 之后被取消请求只回 `cancelled`；未 `init` 先 `plan` 回 `not-initialized`。`P2-W0` 提供 `parseRouteWorkerRequest(value: unknown)` / `parseRouteWorkerResponse(value: unknown)`（Zod，失败返回 `null`，不抛异常）。

### 2.8 URL 深链增补（`app-search-params.ts`）

既有 `from` / `to` / `stepFree` 的解析规则不变（仍是自由文本，保证不破坏 `apps/web` 现有测试）；语义改为「路线起终点」，由 `P2-S3` 只写入 `SkId`，读取时用 `parseRoutePlaceRef`。新增可选参数：

| 参数 | 值 | 解析失败 |
| --- | --- | --- |
| `date` | `YYYY-MM-DD`（真实日历日） | 丢弃 |
| `time` | `HH:MM`（`serviceTimeToMinutes` 可解析） | 丢弃 |
| `timeMode` | `'depart' \| 'arrive' \| 'any'` | 丢弃 |
| `sort` | `RouteSortStrategy` | 丢弃 |
| `ticket` | `'ic' \| 'paper'` | 丢弃 |
| `plan` | `isItineraryId` | 丢弃 |
| `hubFrom` / `hubTo` | `SkId<'place'>` | 丢弃 |

`serializeAppSearchParams` 相应输出这些键，并保持往返一致；契约单测覆盖逐项回退与往返。

---

## 3. 路由引擎要求（`P2-S1`）

### 3.1 网络与索引

- 输入：`RouteNetworkInput { region, trackGraph, serviceGraph, areas: RouteArea[], hubTransferProfiles: HubTransferProfile[] }`（类型定义在 `route-engine` 内，字段均来自契约）。
- 构建期把站点、服务模式、停站序列、换乘边压成 `Int32Array` / `Float64Array` CSR 扁平数组；`networkVersion` 为输入数据的确定性哈希。
- 只使用 `ServiceFrequency` 中偏移非 `null` 的停站上下车；没有 `ServiceFrequency` 的服务模式不参与 `frequency` 路由。
- **逐班运行日（2026-11-30 主控裁定，回应 `P2-S1` 契约请求）**：Phase 2 不新增日历契约。`RouteNetworkInput` 增加可选的 `resolveServiceDay?: (calendarId: string, date: string) => boolean | null`（`route-engine` 内部类型）。`timetable` 索引只收录 `schedulePrecision === 'timetable'` 且有 `StopTime` 的班次，查询日由该函数判定：`true` 收录，`false` 或 `null`（未知）或未提供函数时一律**不**当作运行，不得按标识字符串猜测、不得默认每天运行。同一服务模式在查询日有可用逐班数据时用 `timetable`，否则有 `ServiceFrequency` 时退回 `frequency`，两者都没有则不参与路由。正式的日历契约（有效期、星期规则、加开 / 停运例外）等真正有可再分发的逐班数据时再冻结。

### 3.2 算法

- 核心为分轮 RAPTOR：第 k 轮 = 最多 k 段乘车。两种时间模型共用一套轮次结构：
  - `timetable`：标准最早到达，标签为时刻；仅用于本地层与测试夹具。
  - `frequency`：标签为三元组 `[min, expected, max]` 分钟；上车等待取 `[0, headway/2, headway]`（按 §2.4 `any_time` 或出发时刻所在的间隔带）；`expected`/`max` 遇到未知间隔变为 `null` 并在比较时排在已知值之后。
- 直通识别：同一 `ServicePattern` 跨越 `ThroughService` 边界时是一段乘车，不计换乘；`RouteRideLeg.operatorIds` 列出全部运营商。
- **直通边界交接（2026-12-01 主控裁定，回应 `P2-D1` M2）**：四组直通的边界站在数据里各有两个车站实体（如阪急与 Osaka Metro 的天神橋筋六丁目），轨道区段在两者之间断开。不新增任何轨道区段，也不新增数据字段；`route-engine` 按以下规则把服务模式中相邻的两站识别为「边界交接」：两站之间没有区段路径、属于同一 `StationComplex`、该模式的 `throughServiceId` 所指 `ThroughService.boundaryStationId` 是其中之一、两站运营商不同且都在 `ThroughService.operatorIds` 内。交接不计换乘、不产生区段、不加时间（两站的 `StopOffset` 相等）；`stopStationIds` 保留两个实体，运价按运营商在此处分段。不满足全部条件的断开一律仍判为无效模式。
- 商圈 / 复合体展开：起终点展开为成员站；每个成员起点至少保留一条最优方案（可达且不超过 `maxTransfers` 时），使梅田 → 四条能同时出现 JR / 阪急 / 京阪 / 新干线方案；最终去重后截到 `maxItineraries`。
- 帕累托：每对（起点站，终点站）保留 `(expectedMinutes, transfers, requiresSurcharge)` 上的非支配解。

### 3.3 排序

| `sort` | 主键 | 次键 |
| --- | --- | --- |
| `fastest` | `duration.expectedMinutes`（`null` 置后）→ `minMinutes` | 换乘数、总价 |
| `cheapest` | `fare.totalAmountYen`（无总价置后，并加 `fare-unavailable` 警告） | `expectedMinutes` |
| `fewest_transfers` | `transfers` | `expectedMinutes` |
| `step_free` | `stepFree===true` 在前，`null` 次之，`false` 剔除 | 换乘数、`expectedMinutes` |

`cheapest` 需要运价：引擎先产出方案，再调用注入的 `fareCalculator(request: ItineraryFareRequest): ItineraryFare` 填 `fare`；未注入时 `cheapest` 退化为 `fastest` 并在 `statusReason` 写明。

### 3.4 换乘预留规则 `sk-transfer-allowance-v1`（D2-03）

这是 SENKIRO 的建模假设，不是事实；数值写死在 `route-engine` 并随方案输出 `allowancePolicy`。

| 情形（`allowanceBasis`） | `standard` 预留 | 说明 |
| --- | --- | --- |
| `same-station`：同一车站实体内换乘 | 3 分 | 无画像时 |
| `hub-profile`：有换乘画像 | 3 分 + 2 × `gatePasses` + 2 × `levelChanges` | 取 `standard` 指标；`step_free` 排序取 `stepFree` 指标 |
| `interchange`：仅有 `Interchange` | `in_gate` 6 分；`out_of_gate` 10 分 | |
| `default`：其他（`gateType: 'unknown'`） | 12 分 | |

`relaxed` = `standard` × 1.5 向上取整。界面必须把这一数字写成「换乘预留约 N 分（估算，非实测步行时间）」。

### 3.5 性能

在 Node 基准中（报告写明 CPU 型号）：单站 → 单站查询 p95 ≤ 25 ms；商圈 → 商圈查询 p95 ≤ 100 ms；索引构建 ≤ 500 ms。单测里的断言放宽到 4 倍，防止机器抖动误报。

### 3.6 换乘画像生成器

- `route-engine` 内的脚本经 `@senkiro/station-3d/route` 与 `@senkiro/data-stations` 生成三枢纽的 `HubTransferProfile[]`，输出入库为 `src/generated/hub-transfers.ts`；运行时代码只导入生成物。
- 站台到 `TrackGraph` 线路的对应：关西用站台 `tracks[].services[].railLineId` 原值；新宿经 `@senkiro/data-kansai/hub-lines` 别名换算（Phase 2 路由不用关东，但生成物三枢纽一并产出，供 Phase 4）。
- 单测重新生成并与入库版本逐项比对（漂移守卫）。

---

## 4. 数据源与许可矩阵

### 4.1 新增 / 沿用的来源

| Source ID（建议） | 内容 | 许可与边界 | `redistribution` | 用途 |
| --- | --- | --- | --- | --- |
| `sk:source:jp:mlit-ksj-n02-24` | 沿用：线站几何 | CC BY 4.0 互换 | `yes` | 不含营业キロ |
| `sk:source:jp:<operator>-fare-tables` | 各社官方运賃表 / 运賃检索 / 料金表 | 各社版权页；只人工读取金额事实 | `no` | 运价表、附加费、黄金期望值 |
| `sk:source:jp:jr-west-ryokaku-kisoku` | JR 西日本旅客営業規則（官方公开条文） | 只引用条文号与要旨，不复制原文 | `no` | 规则包 `FareRule.articleRef` |
| `sk:source:jp:<operator>-operating-km` | 各社公布的駅間キロ程 / 営業キロ（官网路线资料、公开的统计或有价证券报告） | 只读取数字事实 | `no` | `TrackSegment.operatingKm` |
| `sk:source:jp:<operator>-timetable-facts` | 官方时刻表 / 路线指南上的标准所要时分与发车间隔 | 只读取数字事实；**不入库任何时刻表副本** | `no` | `ServiceFrequency` |
| `sk:source:kyoto:odpt-kyoto-subway-gtfs` | 京都市营地铁 GTFS（公共交通オープンデータセンター，需注册取得 consumerKey；Transitland 显示有效期 2026-03-14〜2027-03-31） | **许可未核实**：`P2-D1` M0 核查；确认允许再分发前不得入库，key 只放环境变量 | 未核实 | 若许可允许：乌丸线 / 东西线的 `timetable` 精度 |
| `sk:source:jp:cao-syukujitsu` | 内阁府「国民の祝日」CSV | 政府标准利用规约（CC BY 4.0 互换，`P2-S1` 复核） | `yes` | 平日 / 休日判定 |

主控 2026-11-30 检索未发现 JR 西日本、阪急、京阪、近铁、阪神、Osaka Metro 公开的可再分发 GTFS；这六家在 Phase 2 只有 `frequency` 精度。数据单元可以再查，查到也要先过许可。

### 4.2 取数规则

1. **一手优先**：金额与营业キロ以运营商官方资料为准。二手资料（Wikipedia、爱好者站点、书籍）只能做交叉核对，不能做唯一来源；只找到二手资料的数字写 `null`，列入报告的未核实表。
2. **黄金用例的期望值**必须是运营商官方运价表或官方检索给出的金额（不是自己算出来的），逐例记录 URL、取得日期与票种。
3. **每个数字可溯源**：`operatingKm` 的 `distanceNature` 为 `'manual-verified'`，区段 `provenance.sourceIds` 增加对应来源；`ServiceFrequency.provenance.sourceIds` 非空。
4. **不复制版面**：不截图入库，不描图，不复制表格原文；入库的只有数字和自己写的说明。
5. **受限网页不抓取**：遵守各站 robots 与访问拒绝，不绕过任何访问限制；拿不到就写 `null` 并报告。

**2026-11-30 主控增补（审核 `P2-D1` M0 后）**：

6. **官方检索结果算一手**：运营商官网的运賃 / 经路检索页面显示的两站营业キロ或运价，可作为一手来源（记录检索条件与日期）；人工逐条查询，不批量自动抓取。
7. **由官方时刻表整理所要时分与发车间隔**：可从运营商官方的站时刻表或列车时刻页人工整理——停站偏移取主要日间时段内一列代表列车的到发时刻差；发车间隔带取一个参考站逐小时的最小 / 最大发车间隔，间隔模式变化处分带。`provenance.dataNature` 用 `'manual-verified'`，`note` 写明参考站、时刻表版本日期与整理方法。仓库只存整理出的分钟数，不存任何发车时刻、列车番号或时刻表副本（D-03）。
8. **法定同一线路**：JR 东海旅客営業規則第 16 条把新幹線与并行在来线在营业上视为同一线路，因此京都—新大阪新幹線区段可以使用 JR 西日本公布的在来线京都—新大阪营业キロ，`note` 写明两条依据。
9. **许可如实登记**：没有开放许可的官网资料登记 `redistribution: 'no'`；带开放许可的数据集（如京都市站间距离 XLSX，CC BY 4.0）按实际许可登记 `redistribution: 'yes'` 并填 `attributionText`。

### 4.3 Phase 2 关西覆盖集（营业キロ与发车间隔的最低范围）

`P2-D1` 必须覆盖下列线路的全部区段营业キロ与主要服务模式的 `ServiceFrequency`（双方向，平日与土休日）；覆盖集外的区段保持 `null`，路由与运价对其诚实返回不可用。

| 运营商 | 线路（`sk:line:kansai:*`） | 服务模式下限 |
| --- | --- | --- |
| JR 西日本 | `jr-west-kyoto`、`jr-west-kobe`（大阪—三ノ宮）、`jr-west-biwako`（山科—京都）、`jr-west-loop`、`jr-west-tozai`、`jr-west-tokaido-express`（はるか经由部分） | 新快速、快速、普通；特急はるか（京都—新大阪—大阪） |
| JR 东海 | `jr-central-tokaido-shinkansen`（京都—新大阪） | のぞみ / ひかり / こだま（按停站分别建模） |
| 阪急 | `hankyu-kyoto`、`hankyu-senri`、`hankyu-kobe`（梅田—神戸三宮）、`hankyu-takarazuka`（梅田—十三） | 特急 / 準特急 / 急行 / 普通；与堺筋线直通模式 |
| 京阪 | `keihan-main`、`keihan-oto`、`keihan-nakanoshima`、`keihan-keishin` | 快速特急「洛楽」、特急、急行、普通；京津线与东西线直通 |
| 近铁 | `kintetsu-kyoto`、`kintetsu-nara`、`kintetsu-namba`、`kintetsu-osaka`（大阪上本町—布施，阪神なんば线直通列车的经路） | 特急、急行、普通；与乌丸线直通；与阪神なんば线直通 |
| 阪神 | `hanshin-main`（梅田—神戸三宮）、`hanshin-namba` | 直通特急 / 快速急行 / 普通 |
| Osaka Metro | `osaka-metro-midosuji`、`osaka-metro-sakaisuji`、`osaka-metro-tanimachi`、`osaka-metro-yotsubashi`、`osaka-metro-chuo` | 各线普通 |
| 京都市营地铁 | `kyoto-subway-karasuma`、`kyoto-subway-tozai` | 各线普通 |

服务模式的线路范围以运营商实际运行为准；表中「大阪—三ノ宮」等是最低范围，可以多做，不能少做。

**2026-11-30 主控裁定（审核 `P2-D1` M0 后）**：

- **はるか**：现有图里没有新大阪—大阪（うめきた地下ホーム，经梅田货物线）的物理区段。Phase 2 只建京都—新大阪区间（现有 JR 京都线区段）；新大阪—大阪不建，也不借用东海道本线区段冒充，登记为已知缺口。
- **Osaka Metro 中央线**：沿用现有图的长田—コスモスクエア；夢洲延伸不在 KSJ N02-24 图中，Phase 2 不新增区段，登记为已知缺口。
- **阪急大阪梅田—十三**：不改 KSJ 的线路归属；各条平行区段都按阪急别表的大阪梅田—中津—十三官方数字填写。
- **Osaka Metro 运价计算キロ**：同一线路相邻站对的值可以作为 `operatingKm`，前提是沿线累加与 Osaka Metro 公布的该线营业キロ一致；不一致就写 `null` 并报告。
- **M1 验收**：覆盖集区段以全部非 `null` 为目标；穷尽一手来源后仍缺的，列入「残留 `null` 清单」交主控批准，单测断言残留清单与实际完全一致（不多不少），不因此一直阻塞。

### 4.4 商圈注册表（冻结 ID，由 `P2-D1` 实现为 `kansaiRouteAreas`）

| `SkId<'area'>` | `core` 成员（`sk:station:kansai:*`） | `nearby` 成员 |
| --- | --- | --- |
| `sk:area:kansai:osaka-umeda` | 梅田七站（与 `sk:complex:kansai:osaka-umeda` 完全一致） | `keihan-yodoyabashi`、`osaka-metro-yodoyabashi`、`jr-west-shinosaka`、`jr-central-shinosaka` |
| `sk:area:kansai:kyoto-station` | 京都四站（与 `sk:complex:kansai:kyoto` 完全一致） | — |
| `sk:area:kansai:kyoto-shijo` | `hankyu-kyoto-kawaramachi`、`keihan-gion-shijo` | `hankyu-karasuma`、`kyoto-subway-shijo` |

`nearby` 成员必须有三语 `accessNote`，只写已核实事实（属于哪个商圈、相对方位），不写步行时间。`P2-D1` 实现前须核对上述站 ID 在 `kansaiTrackGraph` 中存在；不存在就报告，不得新造。

---

## 5. 关西运价覆盖边界（`P2-S2`）

### 5.1 必须支持（Exit Gate 2）

| 类别 | 内容 |
| --- | --- |
| JR 西日本普通运賃 | 覆盖集内各站间；幹線运賃表、大阪近郊区間内的最短经路计算、电车特定区間运賃、JR 西日本的特定区間运賃（与私铁竞争区间的特定运賃）；新大阪 JR 西日本 / JR 东海的通算与边界 |
| JR 特急料金 | 东海道新幹線 京都—新大阪 自由席 / 指定席特急券（指定席按乘车日的季节区分）、在来线特急はるか 自由席 / 指定席、グリーン料金、新快速 Aシート |
| 私铁 / 地铁普通运賃 | 阪急、京阪、阪神、近铁、Osaka Metro、京都市营地铁：各自的运賃表，IC 与纸票按官方是否同价分别处理 |
| 直通分段计费 | 阪急↔堺筋线（天神橋筋六丁目）、近铁京都线↔乌丸线（竹田）、京阪京津线↔东西线（御陵）、阪神なんば线↔近铁奈良线（大阪難波）：各社运价分别计算；存在连络运賃 / 乘继割引的按官方规则，未核实的组合 `UNSUPPORTED`（D2-04） |
| 座席附加费 | 阪急 PRiVACE、京阪 Premium Car、近铁特急料金、ひのとり特別車両料金 |

### 5.2 诚实拒绝（必须返回非 `OK`，不得给金额）

- 覆盖集外区段营业キロ为 `null` → `MISSING_DATA`。
- 规则包有效期外的乘车日 → `STALE_RULE`；指定席季节日历未核实的日期 → `MISSING_DATA`。
- 南海、JR 东海在来线、`unsupportedRequired` 产品（如京阪ライナー券）、往返 / 定期 / 回数 / 企划票 → `UNSUPPORTED`。
- 同一方案两段 JR 被私铁隔开 → 两张独立 JR 乘车券，不得通算。

### 5.3 待 `P2-S2` 核实的规划假设（规划书写法不一定准确）

- 规划书写「第156/157条 大阪近郊区間、第69条第6/7号、第70条大阪太线通过特例」：条文号与要旨以 JR 西日本现行旅客営業規則为准，逐条核对后写入 `FareRule.articleRef`；对不上的在报告中更正。
- 规划书写「IC 1円 / 纸票 10円」：关西各社 IC 与纸票是否同价逐社核对；同价时两种票种返回相同金额并在说明中注明。
- 2026-12 前后的运价改定：逐社确认乘车日所适用的版本与已公布的改定日，按版本分段登记 `validFrom` / `validTo`。

### 5.4 方案运价拆分（`calculateItineraryFare`）

1. 基本运价组件：相邻乘车段按运价体系合并——JR 西日本 + JR 东海为一个 JR 组件（通算一张乘车券）；其他运营商各自一个组件；直通乘车段按运营商边界拆开。
2. 附加费组件：每段乘车的每个 `surcharges` 成员一个组件；`required` 未满足（未选择多选一中的任何一项）时该方案 `UNSUPPORTED`，原因写明缺哪种票。
3. 每个组件调用规则包得到诚实 `FareQuote`；按 §2.5 汇总并构造费用拆解树，树的每个计价节点带条文号、官方 URL、规则版本与生效日。

### 5.5 黄金对账（D2-07）

- 文件：`packages/fare-engine/tests/golden/kansai/*.json`（或 `.ts`），每例字段：`id`、起终站 `SkId`、经路（必要时的 `segmentIds`）、`travelDate`、`ticketType`、`surcharges`、`expectedStatus`、`expectedYen`（`OK` 时）、`source { url, retrievedAt, note }`。
- 组成下限：JR 西日本 ≥35（含特定区間运賃、近郊区間选择经路、新大阪边界、新幹線与はるか特急券、グリーン、Aシート）；六家私铁 / 地铁各 ≥8；直通分段 ≥8；座席附加费 ≥10；合计 `OK` ≥100。另有诚实拒绝 ≥20 例。
- 端到端用例（经真实 `@senkiro/data-kansai` 路径）依赖 `P2-D1` M1 合入；之前可先用夹具 `TrackGraph` 验证规则与运价表。

---

## 6. 诚实性与界面标注（全体单元）

1. `frequency` 乘车段不显示任何「几点几分」；时长写成「约 N 分（每 M 分钟一班）」，并带数据性质标签「官方标准所要时分 + 发车间隔估算，非逐班时刻」。数据层（`schedulePrecision`）、领域层（`RouteWarning`）、界面三处一致（契约 §1.4）。
2. 换乘预留写「估算」；`walkingMinutes` 永远不显示成数字。
3. 方案总价为 `null` 时显示「票价无法确定」及原因，不显示任何部分合计；单个组件为 `OK` 时可以显示该组件金额。
4. 商圈展开导致起 / 终站不同时，方案卡显眼标出「从 ○○ 站出发」（`endpoint-differs`），这是规划书要求的「防走错提示」。
5. 未核实的无台阶信息显示为「未核实」，不当作可通行。
6. 所有新界面文案三语（`zh-CN` / `ja` / `en`）；站名未核实译名时回退日文（D-05）。

---

## 7. 方案卡 ↔ 站内 3D/2D 深链协议

### 7.1 路线模块 URL

```text
?module=route&from=<station|complex|area SkId>&to=<...>&date=2026-12-05&time=09:00&timeMode=depart&sort=fastest&ticket=ic&plan=<itin-…>
```

- `apps/web` 读写一律经 `useAppSearch()` / `useUpdateSearch()`（沿用 Phase 1 §5.2 规则）。
- `plan` 指向当前展开的方案；页面刷新后用同一查询重算，若方案 ID 不再出现，清除 `plan` 并提示「方案已变化」。

### 7.2 打开站内换乘导览

点击换乘步骤的「查看站内 3D/2D 换乘导览」（仅 `preview !== null` 时出现）：

```ts
update({ hub: preview.hub, hubFrom: preview.fromPlaceId, hubTo: preview.toPlaceId, stepFree: preview.stepFree || undefined });
// module 保持 'route'；HubPanel 打开对应枢纽
```

- `HubPanel` 把 `hubFrom` / `hubTo` 传给 `<StationExplorer />` 新增的可选 props `routeFromId` / `routeToId`；两者都有效时，打开即显示该路线（含步骤卡），`stepFree` 决定寻路模式。
- 关闭导览：`update({ hub: undefined, hubFrom: undefined, hubTo: undefined })`，回到方案卡，`plan` 不变。
- `hubFrom` / `hubTo` 不属于该枢纽数据包时忽略并提示，不报错。
- `<StationExplorer />` 的既有 props、`data-*` / ARIA 属性与站内 `SkId` 不变。

---

## 8. Exit Gate 2 验收标准

1. 全仓 `pnpm check && pnpm build && pnpm test` 全绿（Biome 0 错 0 警，严格编译）；新包 `@senkiro/route-engine` 纳入 Turborepo。
2. 路由：「`sk:area:kansai:osaka-umeda` → `sk:area:kansai:kyoto-shijo`」与「→ `sk:area:kansai:kyoto-station`」在真实数据上同时给出 JR（新快速）、阪急、京阪、新干线 / はるか 四类方案，起终站差异有提示；四种排序结果符合 §3.3；性能满足 §3.5（主控复跑基准）。
3. 直通：阪急↔堺筋线、近铁↔乌丸线、京阪京津线↔东西线、阪神↔近铁 各至少一条方案被识别为一段乘车、运价按 §5.4 分段（或诚实 `UNSUPPORTED`），且费用拆解树逐级可展开、带条文号与生效期。
4. 运价：黄金对账 `OK` ≥100 + 拒绝 ≥20 全过；Morii 抽查 10 例与官方金额一致；座席切换（如京阪普通座席 ↔ Premium Car、新幹線自由席 ↔ 指定席）后总价与拆解树同步更新。
5. 站内跳转：梅田、京都各至少一条方案的换乘步骤可一键打开预填起终点的 `<StationExplorer />`，`stepFree` 方案打开时为无台阶模式；关闭后回到原方案。
6. 诚实性：E2E 断言 `frequency` 方案无「几点几分」、换乘预留带「估算」、总价未知时无金额、关东查询返回不支持。
7. Playwright Exit Gate 2 E2E 在 Chromium（硬件 GPU + SwiftShader）、Firefox、WebKit 全绿；入口 chunk 仍在 200 kB gzip 预算内，路由数据与引擎只在 Worker / 懒加载块中。
8. 结构化 `RouteItinerary`（含 `segmentIds`）可直接作为 Phase 3「记录本次乘车」的输入：`P2-W2` 交付一个从方案生成 `RideRecord` 草稿的纯函数单测（不落库）。

---

## 9. 未核实事项登记（开局时）

| 事项 | 负责核实 |
| --- | --- |
| 京都市营地铁 ODPT GTFS 的许可与再分发条件 | `P2-D1` M0 |
| 规划书引用的 JR 西日本旅客営業規則条文号（§5.3） | `P2-S2` M1 |
| 关西各社 IC / 纸票是否同价、近期运价改定日 | `P2-S2` M1 |
| 四处直通边界是否有连络运賃 / 乘继割引 | `P2-S2` M2 |
| 新幹線指定席季节日历（2026–2027 年度）的官方公布 | `P2-S2` M2 |
| 内阁府祝日 CSV 的许可文本 | `P2-S1` M1 |
| §4.4 商圈成员站 ID 是否都存在于 `kansaiTrackGraph` | `P2-D1` M2 |
