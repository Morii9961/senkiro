# SENKIRO 全域领域契约规范 v1.0（Domain Contract v1.0）

> **文档版本**：`v1.0` · 2026-11-28  
> **适用范围**：SENKIRO 主线 Monorepo（`packages/*`、`apps/*`）及后续全部 Phase 0–6 开发  
> **前序基准**：升级并取代原型阶段契约 [00-shared-contract.md](./00-shared-contract.md)；与 [plan-v1.0.md](./plan-v1.0.md) 保持 100% 一致。  
> **权威实现包**：`@senkiro/contracts`（`packages/contracts`）。所有跨包类型、ID 校验、三语回退与诚实性守卫均以本规范为准。

---

## 1. 不可妥协的诚实性与开源铁律（Hard Invariants）

1. **禁止编造任何铁路事实**：不得编造站点、线路、站号、番线、出入口、营业キロ、票价、时刻、列车位置、车型编组或法规条文。未知字段一律写 `null`，前端通过 `<UnknownValue />` 等显式组件诚实呈现「未知 / 未核实」。
2. **每条可见实体必可溯源**：所有业务实体均携带 `provenance: Provenance`（`sourceIds[]`、`dataNature`、`lastVerifiedAt`），且每条 `sourceId` 均可在 `SourceRecord` 注册表中查到发布方、URL、获取日期与许可矩阵（`commercialUse`、`redistribution`、`shareAlike`）。
3. **非 `OK` 运价金额恒为 `null`**：`FareQuote.status` 为 `NOT_APPLICABLE | MISSING_DATA | UNSUPPORTED | STALE_RULE | ERROR` 之一时，`totalAmountYen` 必须为 `null`，严禁输出估算或部分拼接的精确日元金额；`breakdown` 必须为空数组 `[]`。
4. **合成与推算数据醒目标注**：`dataNature === 'synthetic'` 或时刻表精度为 `frequency` / `demo_synthetic` 时，数据层、领域层与 UI 层必须三处同步标明，不可误认为官方实时或逐班精确数据。
5. **数字纪念车票防伪冒硬锁**：`CommemorativeTicket` 仅限非有效收藏卡，渲染器必须强制绘制 `SAMPLE · 記念用 · 乗車不可` 水印（受代码与单测硬守卫保护），**严禁生成任何可被设备识别的 QR 码、一维条码或磁条编码**。
6. **四维个人足迹防误计原则**：
   - 坐过线路部分区段（`RideSegment`）绝不计为 100% 完乘；完乘度严格按已乘 `TrackSegment` 实际覆盖计算。
   - 列车经过但未实际上下车或换乘的站（`visitKind: 'passed_through'`）绝不计入 `VisitedStation` 到访统计，亦不触发 `MunicipalityVisit` 行政区点亮。
7. **ODbL Share-Alike 物理隔离**：源于 OpenStreetMap（ODbL 1.0，`shareAlike: true`）的数据（如 `TrackVerticalAttribute`、`urban-chunks` 建筑分块）必须存于物理独立文件/数据集，仅通过稳定的 `SkId` 在视图或展示层按需关联，严禁污染 CC BY / 商业主数据集。

---

## 2. 一级多语言规范（`zh-CN / ja / en`）

自 Phase 0 起确立 **简体中文 / 日语 / 英语** 三语一级标准（决策 D-05）：

```ts
export type Locale = 'zh-CN' | 'ja' | 'en';

export interface LocalizedNames {
  ja: string | null;
  ja_kana: string | null;
  en: string | null;
  zh: string | null; // 简体中文；未核实译名必须保持 null，绝不机翻编造
}

export interface ResolvedLocalizedName {
  text: string;
  resolvedLocale: Locale | 'unknown';
  isFallback: boolean;
}
```

### 纯函数 `resolveLocalizedName(names: LocalizedNames, preferred: Locale)` 回退规则
1. 若 `preferred === 'zh-CN'`：优先 `names.zh` → 回退 `names.ja`（`isFallback: true`）→ 再回退 `names.en`（`isFallback: true`）。
2. 若 `preferred === 'ja'`：优先 `names.ja` → 回退 `names.en`（`isFallback: true`）→ 再回退 `names.zh`（`isFallback: true`）。
3. 若 `preferred === 'en'`：优先 `names.en` → 回退 `names.ja`（`isFallback: true`）→ 再回退 `names.zh`（`isFallback: true`）。
4. 若全部为 `null` 或空白字符串，返回 `{ text: '—', resolvedLocale: 'unknown', isFallback: true }`（UI 层结合具体语种展示未知文案）。

---

## 3. 全局稳定实体 ID 规范（`SkId`）

### 3.1 标准四段式格式

正式主线统一采用四段式小写 slug：

```text
sk:<entity>:<scope>:<slug>
```

- **`<entity>`（`EntityIdPrefix`）**：
  `operator | line | segment | station | complex | interchange | level | place | gate | link | service | trip | stoptime | through | rule | product | quote | pass | vehicle | ride | ticket | municipality | source`
- **`<scope>`**：小写字母/数字/连字符（`^[a-z0-9-]+$`），表示所属区域、运营商或枢纽作用域。常用示例：
  - 运营商级/全局：`jp`、`jr-west`、`jr-east`、`hankyu`、`keihan`、`osaka-metro`、`toei`
  - 区域级：`kansai`、`kanto`、`chubu`
  - 枢纽级：`umeda`、`kyoto`、`shinjuku`、`tokyo`、`namba`
- **`<slug>`**：小写字母/数字/连字符（`^[a-z0-9-]+$`），在 `<entity>:<scope>` 内全局唯一。

**标准示例**：
- `sk:operator:jp:jr-west`
- `sk:line:kansai:jr-west-kyoto`
- `sk:station:kansai:jr-west-osaka`
- `sk:station:kansai:hankyu-osaka-umeda`
- `sk:complex:kansai:osaka-umeda`
- `sk:complex:kansai:kyoto`
- `sk:place:umeda:jr-osaka-1f-midosuji-gate`
- `sk:station:kanto:jr-east-shinjuku`
- `sk:vehicle:kansai:jr-west-223-2000`
- `sk:source:jp:mlit-ksj-n02-24`

### 3.2 正则与 Lab 历史三段式兼容

- 正式校验正则：`^sk:(operator|line|segment|station|complex|interchange|level|place|gate|link|service|trip|stoptime|through|rule|product|quote|pass|vehicle|ride|ticket|municipality|source):[a-z0-9-]+:[a-z0-9-]+$`
- **向后兼容辅助器**：`packages/contracts` 提供 `parseLegacyLabId(rawId, defaultScope, options?)`，用于从 Lab A/B/C 三段式 ID（`sk:<type>:<slug>`）平滑规范化迁移至 v1.0 四段式，新写入主库与 SQLite 的数据一律只允许 v1.0 四段式 `SkId`：
  - **无歧义别名映射（`LEGACY_ENTITY_ALIASES`）**：`platform | concourse | landing | entrance | area` → `place`；`vertical | elevator | escalator | stairs` → `link`。
  - **歧义或非实体前缀拒绝自动猜测**：`passage`（在不同 Lab 中有时表示区域 `place`、有时表示连接 `link`）、`physical_track`、`direction`、`context`、`update`、`block` 必须由调用方显式传入 `options.entity`，否则抛 `SkIdError`。
  - **严格保留原大小写**：不静默将 slug 转小写或改写标点，防止误合并不同原型实体（校验仍要求 `[a-z0-9-]+`）。

---

## 4. 通用基础字段（`BaseEntity` 与 `SourceRecord`）

```ts
export type DataNature =
  | 'official'
  | 'licensed-third-party'
  | 'derived'
  | 'manual-verified'
  | 'synthetic'
  | 'unknown';

export type LicensePermission = 'yes' | 'no' | 'conditional' | 'unknown';

export interface SourceRecord {
  id: SkId<'source'> | string;
  title: string;
  publisher: string;
  url: string | null;
  retrievedAt: string;           // ISO-8601 date
  sourceDate: string | null;     // 原件印制或发布日期
  license: string;
  licenseUrl: string | null;
  commercialUse: LicensePermission;
  redistribution: LicensePermission;
  shareAlike: boolean | 'unknown';
  attributionText: string;
  notes: string;
}

export interface Provenance {
  sourceIds: string[];
  dataNature: DataNature;
  lastVerifiedAt: string | null; // ISO-8601 date
  note?: string;
}

export interface BaseEntity<T extends EntityIdPrefix = EntityIdPrefix> {
  id: SkId<T>;
  externalIds: Record<string, string>; // 如 { odpt: "...", ksj: "...", osm: "..." }
  names: LocalizedNames;
  provenance: Provenance;
  validFrom: string | null;      // 业务生效日期，未知填 null
  validTo: string | null;        // 业务失效日期，现行未知填 null
}
```

---

## 5. 五张严格分离但同源对齐的领域图

### 5.1 图 1 · 轨道拓扑图（`TrackGraph`）

表示物理线路、运营商归属、实体区段几何与复合换乘群：

- **`Operator`**：`category: 'jr' | 'metro' | 'toei' | 'private' | 'third_sector' | 'monorail' | 'tram'`、`brandColor: string`、`coverageStatus: 'full' | 'partial' | 'none'`、`coverageNotes: string`。
- **`RailLine`**：`operatorId: SkId<'operator'>`、`color: string`、`stationCodePrefix: string | null`、`lineClass: 'shinkansen' | 'trunk' | 'local_line' | 'metro' | 'private' | 'unknown'`、`stationIds: SkId<'station'>[]`、`coverageStatus`。
- **`TrackSegment`**：`fromStationId`、`toStationId`、`railLineIds[]`、`operatorId`、`geometry: [number, number][]`（`[lon, lat]`）、`operatingKm: number | null`、`distanceNature: DataNature`、`lineClass`、`isShinkansen: boolean`、`parallelConventionalLineId: SkId<'line'> | null`、`fareZoneTags: string[]`（替代旧东京布尔字段，例如 `'suburban:tokyo'`、`'suburban:osaka'`、`'tariff:keihanshin'`）。
- **`TrackVerticalAttribute`**（ODbL 物理隔离附加层）：`trackSegmentId: SkId<'segment'>`、`verticalClass: 'elevated' | 'at_grade' | 'underground' | 'unknown'`、`verticalOrder: number | null`、`elevationM: number | null`、`provenance`。
- **`Station`**：`operatorId`、`railLineIds[]`、`stationComplexId: SkId<'complex'> | null`、`stationCode: string | null`、`coordinates: [number, number]`、`municipalityCode: string | null`、`wardOrCity: string | null`、`fareZoneTags: string[]`。
- **`StationComplex`**：`stationIds: SkId<'station'>[]`、`coordinates: [number, number]`、`wardOrCity: string | null`、`explicitlyExcluded: Array<{ name: string; stationId?: SkId<'station'>; reason: string; reasonNames?: LocalizedNames }>`（防止如「JR 京都 vs 河原町」「新宿 vs 西武新宿」误合并；`reasonNames` 见 §7.2）。
- **`Interchange`**：`fromStationId`、`toStationId`、`stationComplexId`、`gateType: 'in_gate' | 'out_of_gate' | 'unknown'`、`walkingMinutes: number | null`、`stepFree: boolean | null`、`notes: string | null`。

### 5.2 图 2 · 车站室内三维空间图（`StationGraph`）

融合 Lab B（梅田命令式合批）与 Lab C（新宿 10 层与 2D 横向分栏）的统一枢纽模型，驱动 `<StationExplorer />` 与 2D/3D 无台阶寻路：

- **置信度与付费区词表**：
  - `GeometryConfidence = 'verified' | 'schematic' | 'unknown'`
  - `ExistenceConfidence = 'verified' | 'unverified'`
  - `ConnectionConfidence = 'verified' | 'inferred'`
  - `StepFree = boolean | null`
  - `FareZone = 'unpaid' | 'roadway' | \`paid:${string}\``（如 `'paid:jr-west'`、`'paid:osaka-metro'`）
  - `PlanPoint = { x: number; z: number }`、`PlanRect = { x0: number; z0: number; x1: number; z1: number }`
- **`StationLevel`**（`BaseEntity<'level'>`）：`complexId: SkId<'complex'>`、`stationId: SkId<'station'> | null`、`operatorId: SkId<'operator'> | null`、`label: string`（如 `"B1F"`）、`ordinal: number`（全站唯一垂直基准）、`elevation: number`、`elevationNote: string`。
- **`StationPlace`**（`BaseEntity<'place'>`）：`complexId`、`levelId: SkId<'level'>`、`stationId: SkId<'station'> | null`、`kind: 'platform' | 'concourse' | 'passage' | 'entrance' | 'landing'`、`fareZone: FareZone`、`manager: 'railway' | 'commercial' | 'public-road' | 'unknown' | null`、`footprint: PlanRect[]`、`anchor: PlanPoint`、`existence: ExistenceConfidence`、`geometryConfidence: GeometryConfidence`、`asOf: string | null`、`tracks?: PlatformTrack[]`、`terminus?: SourcedFact<{ end: 'x-' | 'x+' | 'z-' | 'z+' }>`、`leadsTo?: LocalizedNames`。
  - `PlatformTrack`：`number: string`、`services: Array<{ railLineId: SkId<'line'>; towards: LocalizedNames }>`、`side?: 'z-' | 'z+' | 'x-' | 'x+' | null`、`platformDoors?: SourcedFact<{ status: 'installed' | 'planned' | 'none'; since: string | null }>`。
- **`StationLink`**（`BaseEntity<'link'>`）：`complexId`、`kind: 'passage' | 'gate' | 'stairs' | 'escalator' | 'elevator'`、`fromPlaceId: SkId<'place'>`、`toPlaceId: SkId<'place'>`、`direction: 'both' | 'forward' | 'unknown'`、`connection: ConnectionConfidence`、`stepFree: StepFree`、`hasSteps: boolean | null`、`gateKind?: 'ticket' | 'transfer'`、`position?: PlanPoint`、`hoursNote?: string | null`、`declaredSpan?: [SkId<'level'>, SkId<'level'>] | null`。
- **`StationExternalLink`**：`{ kind: 'official_floor_map' | 'official_timetable' | 'operator_info' | 'accessibility_info' | 'other'; label: LocalizedNames; url: string; operatorId: SkId<'operator'> | null; stationId: SkId<'station'> | null; sourceId: string | null }`（只指向官方页面外链，不复制原文内容）。
- **`StationHubDataset`**：打包导出某枢纽的完整自包含数据结构：`{ complex, operators, lines, stations, levels, places, links, externalLinks?: StationExternalLink[], sources, disclaimer: LocalizedNames }`。
- **寻路策略与结果（`StationRouteQuery / StationRouteResult`）**：
  - `StationRouteQuery`：`{ complexId, fromPlaceId, toPlaceId, mode: 'standard' | 'step_free', allowInferred?: boolean }`。
  - `StationRouteStep`：`{ index, linkId, kind, fromPlaceId, toPlaceId, fromLevelId, toLevelId, stepFree, connection }`。
  - `StationRouteFound`：`{ reachable: true, mode, steps: StationRouteStep[], levelSequence: SkId<'level'>[], gatePasses, levelChanges, inferredLinkCount, unconfirmedStepFreeCount, distanceMeters: number | null, durationMinutes: number | null }`（尚无实测距离与耗时来源前，`distanceMeters` 与 `durationMinutes` 恒为 `null`）。
  - `StationRouteNotFound`：`{ reachable: false, mode, reason: 'unknown-place' | 'unreachable' | 'step-free-unavailable', detail: string, steps: [] }`，绝不穿过 `'roadway'` 或未核实的跨社闸内连接。

### 5.3 图 3 · 运营服务图（`ServiceGraph`）

- **`ServicePattern`**（`BaseEntity<'service'>`）：`operatorId`、`railLineIds[]`、`serviceCategory: string`（如 `新快速`、`特急`、`普通`）、`stopStationIds[]`、`throughServiceId: SkId<'through'> | null`。
- **`Trip`**（`BaseEntity<'trip'>`）：`servicePatternId`、`trainNumber: string | null`（严禁内部 `tripId` 冒充正式列车番号）、`direction`、`calendarId: string`、`vehicleSeriesId?: SkId<'vehicle'> | null`、`schedulePrecision: 'timetable' | 'frequency' | 'demo_synthetic'`。
- **`StopTime`**（`BaseEntity<'stoptime'>`）：`tripId`、`stationId`、`sequence: number`、`arrivalTime: string | null`（支持跨日 `24:35`）、`departureTime: string | null`、`platformNumber: string | null`。
- **`ThroughService`**（`BaseEntity<'through'>`）：`boundaryStationId`、`fromRailLineId`、`toRailLineId`、`operatorIds[]`、`serviceDescription`、`notes`。
- **`OperationalStatus`**（`R-07` 诚实降级结构）：`lineId`、`status: 'normal' | 'delayed' | 'suspended' | 'unavailable'`、`message: LocalizedNames | null`、`observedAt: string | null`、`sourceId: string | null`、`dataNature: DataNature`。无授权数据源时固定返回 `'unavailable'`。

### 5.4 图 4 · 运价与通票规则图（`FarePassGraph`）

- **`FareRule`**（`BaseEntity<'rule'>`）：`ruleId`、`operatorScope`（如 `'jr-west'`、`'jr-east'`、`'kansai-private'`）、`articleRef`、`officialUrl`、`category`（`'base_fare' | 'specific_section' | 'suburban_area' | 'shinkansen_equivalence' | 'local_line_conversion' | 'cross_company' | 'surcharge' | 'pass'`）、`summary`、`preconditions[]`、`exceptions[]`。
- **`TicketType`**：`'ordinary_paper' | 'ic_card'`。
- **`SurchargeType`**：`'none' | 'limited_express_non_reserved' | 'limited_express_reserved' | 'green_car' | 'gran_class' | 'privace' | 'premium_car' | 'kintetsu_limited_express' | 'hinotori'`。
- **6 态结果与可辨识联合（`FareQuote = PricedFareQuote | UnpricedFareQuote`）**：
  - `PricedFareQuote`：`status: 'OK'`、`totalAmountYen: number`、`breakdown: FareBreakdownItem[]`（非空且各明细求和等于 `totalAmountYen`）；
  - `UnpricedFareQuote`：`status: 'NOT_APPLICABLE' | 'MISSING_DATA' | 'UNSUPPORTED' | 'STALE_RULE' | 'ERROR'`、`totalAmountYen: null`、`breakdown: []`（编译期与运行时双锁，可通过 `createUnpricedFareQuote()` 与 `assertHonestFareQuote(draft)` 校验）；
  - 未校验草稿使用 `FareQuoteDraft`；公共字段含 `actualPath: ResolvedPath | null`、`billedPath: ResolvedPath | null`、`pathsDiffer: boolean`、`pathDiffSummary: string | null`、`explanation: FareExplanationStep[]`、`ruleVersionUsed: string | null`、`isSyntheticTariff: boolean`、`tariffDisclaimer: string | null`。
  - `ResolvedPath` 以 `commonFareZoneTags: string[]` 替代旧东京布尔字段；`FareQuoteRequest.routePreference` 为 `'shortest' | 'shinkansen' | \`pack:${string}\``，禁止在核心契约硬编码地域旁路名。
- **区域插件化接口**：
  - `TariffProvider`：`{ id, operatorScope, ruleVersion, validFrom, validTo, isSynthetic, disclaimer, lookupBaseFare(input: TariffLookupInput): TariffLookupResult }`（返回 `{ status: 'OK', amountYen, ruleId } | { status: UnpricedFareQuoteStatus, amountYen: null, reason }`）。
  - `RegionalFareRulePack`：`{ id, region, operatorScopes, ruleVersion, validFrom, validTo, rules, fareZoneTags, tariffProviders, appliesTo(context: FareRulePackContext): boolean, evaluate(context: FareRulePackContext): FareRulePackOutcome }`（按区域/运营商挂载近郊区间、第69条、特定运賃与座席附加规则，彻底消除引擎内的地域硬编码）。
- **`PassProduct` & `PassEligibility`**（`BaseEntity<'pass'>`）：`issuerOperatorId`、`validityDays`、`coveredSegmentIds` / `coveredLineIds`、`excludedTrainCategories[]`（如 Nozomi/Mizuho 限制）、`requiresSupplementFor[]`、`officialPriceYen: number | null`、`rulesSummary`。

### 5.5 图 5 · 个人旅程与同构同步图（`JourneyGraph`）

服务于 `packages/local-db`（同构 SQLite）与 `packages/journey-store`（Phase 3+）：

- **`RideRecord`**（`BaseEntity<'ride'>`）：`travelDate: string`、`originStationId: SkId<'station'>`、`destinationStationId: SkId<'station'>`、`segmentIds: SkId<'segment'>[]`、`lineId: SkId<'line'> | null`、`vehicleSeriesId: SkId<'vehicle'> | null`、`trainNumber: string | null`、`farePaidYen: number | null`、`notes: string | null`、`createdAt: string`、`updatedAt: string`。
- **`RideSegment`**：`rideId: SkId<'ride'>`、`segmentId: SkId<'segment'>`、`direction: 'forward' | 'reverse' | 'unknown'`、`operatingKm: number | null`。
- **`VisitedStation`**：`rideId: SkId<'ride'>`、`stationId: SkId<'station'>`、`visitKind: 'boarded' | 'alighted' | 'transferred' | 'passed_through'`（**统计到访站数时 SQL `WHERE visit_kind != 'passed_through'`**）。
- **`MunicipalityVisit`**：`municipalityCode: string`、`names: LocalizedNames`、`prefectureCode: string`、`firstVisitedAt: string`、`triggeredByRideId: SkId<'ride'>`（仅由实际上下/换乘站触发）。
- **`VehicleSeries`**（`BaseEntity<'vehicle'>`）：`operatorId`、`seriesCode: string`、`inServicePeriod: string | null`、`carCountOptions: number[]`、`assignedLineIds: SkId<'line'>[]`、`factConfidence: 'verified' | 'representative' | 'unknown'`。
- **`CommemorativeTicket`**（`BaseEntity<'ticket'>`）：`rideId: SkId<'ride'> | null`、`templateId: 'jnr-seiji' | 'showa-b-ticket' | 'kansai-maroon'`、`displayOrigin: LocalizedNames`、`displayDestination: LocalizedNames`、`travelDate: string`、`seatClassLabel: string | null`、`nonValidWatermark: 'SAMPLE · 記念用 · 乗車不可'`（**字面量强制校验**）、`allowsBarcode: false`（**类型级恒定 `false`**）。
- **`SyncOpLogEntry`**（HLC 幂等同步日志表结构）：
  ```ts
  export interface SyncOpLogEntry {
    opId: string;
    hlc: string;                 // Hybrid Logical Clock: <iso_or_ms>-<counter>-<nodeId>
    entityType: 'ride' | 'ride_segment' | 'visited_station' | 'municipality_visit' | 'ticket';
    entityId: string;
    op: 'upsert' | 'delete';
    payloadJson: string | null;  // delete 时可为 null
    syncedAt: string | null;     // 本地未同步为 null
    createdAt: string;
  }
  ```

---

## 6. 全局 URL 深链与模块联动契约（`AppSearchParams`）

由 `TanStack Router` + `Zod` 强类型驱动，保证 Web 与移动端（Expo `"use dom"`）深链一致：

```ts
export type AppRegion = 'kansai' | 'kanto';
export type AppModule = 'atlas' | 'route' | 'tickets' | 'journey' | 'profile';
export type AppTheme = 'light' | 'dark';

export interface AppSearchParams {
  region: AppRegion;               // 默认 'kansai'
  module: AppModule;               // 默认 'atlas'
  station?: SkId<'station'>;
  complex?: SkId<'complex'>;
  line?: SkId<'line'>;
  hub?: 'umeda' | 'kyoto' | 'shinjuku';
  level?: string;                  // 枢纽楼层 ID 或 label
  selection?: string;              // 站内选中的 place/link ID
  from?: string;                   // 换乘起点（站或站内节点）
  to?: string;                     // 换乘终点
  stepFree?: boolean;              // 无台阶模式
  lang: Locale;                    // 默认 'zh-CN'
  theme: AppTheme;                 // 默认 'dark' 或按系统偏好
}
```

---

## 7. v1.0 增补记录（向后兼容，`DOMAIN_CONTRACT_VERSION` 保持 `'1.0'`）

以下字段均为**可选**增补，不改变任何既有字段语义；未实现增补项的 v1.0 数据包与规则包无需改动即可继续注册。权威定义以 `@senkiro/contracts` 源码为准。

### 7.1 Phase 0 · `P0-W2` 契约上提（2026-11-28，合入 `integration/phase-0@eb77275`）

- **§5.2 `StationHubDataset`** 增加 `planNorth?: PlatformSide`：2D 平面图指北方位。缺省表示方位未核实，渲染端不得自行猜测。梅田为 `'z-'`，新宿为 `'x-'`（`packages/contracts/src/station.ts`）。
- **§5.4 `TariffProvider`** 增加 `sourceIds?: readonly string[]`：该运价表依据的 `SourceRecord` ID 列表。
- **§5.4 `RegionalFareRulePack`** 增加六个可选钩子，引擎在规则包未实现时走默认行为（`packages/contracts/src/fare.ts`）：
  - `precheck?(context: FarePrecheckContext): FareRuleRejection | null`：路径解析前的票种 / 覆盖范围检查，`null` 表示放行。
  - `resolveRoutePreference?(request: FareQuoteRequest): FareRulePreferencePlan | FareRuleRejection | null`：解析 `pack:*` 等路线偏好。计划只含线路 / 车站 ID 数组与布尔开关，不引用 `domain-core` 类型。
  - `resolveRuleVersion?(travelDate: string): string | null`：乘车日生效的规则版本，`null` 表示无版本生效。
  - `computeValidityAndStopover?(context: FareBillingContext): FareValidityResult`：有效期与途中下车判定。
  - `pricingUnits?(context: FareBillingContext): readonly FarePricingUnit[]`：通算或分运营商计费单元，缺省为每运营商一个单元。
  - `lookupSurcharge?(context: FareBillingContext): SurchargeQuoteResult`：特急 / 座席附加费查询。
- 配套类型 `FareRuleRejection`、`FarePrecheckContext`、`FareRulePreferencePlan`、`FareBillingContext`、`FareValidityResult`、`FarePricingUnit`、`PricedSurchargeQuote`、`SurchargeQuoteResult`，以及运行时守卫 `isFareRuleRejection(value)`。规则包拒绝报价时必须返回带 `reason` 的 `FareRuleRejection`（状态为 `UnpricedFareQuoteStatus`），不得以缺字段对象表达拒绝。
- `@senkiro/fare-engine` 的 `pack.ts` 仅保留旧名的 `@deprecated` 类型别名。其中 `FareRoutingOptions` 已等同于 `FareRulePreferencePlan`，不再接受 P0-S1 时期的 `search` 字段。

### 7.2 Phase 1 · 防误并说明三语化（2026-11-28 主控冻结，由 `P1-W2` M0 实现）

- **§5.1 `StationComplex.explicitlyExcluded[]`**（`StationComplexExclusion`，`packages/contracts/src/track.ts`）增加 `reasonNames?: LocalizedNames`：排除原因的三语说明。`reason: string` 保持必填、语义不变，作为原文与旧数据兼容字段。
  ```ts
  export interface StationComplexExclusion {
    name: string;
    stationId?: SkId<'station'>;
    reason: string;
    reasonNames?: LocalizedNames; // 新增；说明性文字，ja_kana 恒为 null
  }
  ```
- **展示规则**：存在 `reasonNames` 时按 §2 `resolveLocalizedName(reasonNames, locale)` 回退显示；`reasonNames` 缺省或四个字段全为 `null` 时显示 `reason` 原文。被排除站的名称优先用 `stationId` 在同一数据包中解析到的 `Station.names`，解析不到时显示 `name` 原文。
- **诚实性**：`reasonNames` 是说明性文字，不是专有名称，可依据已核实事实（距离、方位、所属商圈 / 复合体）三语撰写；其中出现的站名仍须使用已核实译名，未核实时保留日文原名，不得机翻编造。距离、方位等数字须与 `reason` 一致。

### 7.3 Phase 2 · 路由、方案运价与 Worker 协议（2026-11-30 主控冻结，由 `P2-W0` 实现）

权威形状见 [03-phase2-route-fare-spec.md §2](./03-phase2-route-fare-spec.md)；本节只登记增补清单，全部向后兼容。

- **§3 `SkId`**：`EntityIdPrefix` 增加 `area`（商圈，`sk:area:<scope>:<slug>`），正式校验正则同步加入。
- **§5.3 `ServiceGraph`**：新增 `HeadwayBand`、`StopOffset`、`ServiceFrequency`、`ServiceFareProducts`；`ServicePattern.fareProducts?`、`ServiceGraph.frequencies?` 两个可选字段。`ServiceFrequency.schedulePrecision` 恒为 `'frequency'`，`provenance.sourceIds` 必须非空。
- **§5.4 `FarePassGraph`**：`SurchargeType` 增加 `'a_seat'`，以及 CR-01 的 `'hinotori_regular'`、`'hinotori_premium'`（旧值 `'hinotori'` 保留但不表示档位，规则包对其返回 `UNSUPPORTED`）；新增方案运价 `ItineraryFareRide`、`ItineraryFareRequest`、`ItineraryFareComponent`、`FareExplanationNode`、`ItineraryFare = PricedItineraryFare | UnpricedItineraryFare` 与守卫 `assertHonestItineraryFare()`。诚实性与 §1.3 相同：全部组件 `OK` 才有总价，否则 `totalAmountYen: null`。
- **§5.2 `StationGraph`**：新增 `HubTransferMetrics`、`HubTransferProfile`（站内寻路离线生成的换乘画像）。`@senkiro/station-3d` 增加不依赖 React / three 的子路径 `./route`。
- **新增路由契约（`route.ts`）**：`RouteSortStrategy`、`RoutePlaceRef`、`RouteTimeConstraint`、`RouteQuery`、`RouteArea`、`RouteDuration`、`RouteRideLeg`、`RouteTransferLeg`（`walkingMinutes` 类型恒为 `null`）、`HubTransferPreview`、`RouteWarning`、`RouteItinerary`、`RoutePlanResult` 及守卫。
- **新增 Worker 协议（`route-worker.ts`）**：`ROUTE_WORKER_PROTOCOL_VERSION = 1`、`RouteWorkerRequest`、`RouteWorkerResponse` 与不抛异常的解析器。
- **§6 `AppSearchParams`**：新增可选 `date`、`time`、`timeMode`、`sort`、`ticket`、`plan`、`hubFrom`、`hubTo`；既有 `from` / `to` 解析规则不变，语义明确为路线起终点（写入 `SkId`，读取用 `parseRoutePlaceRef`）。


### 7.4 Phase 3 · Journey 覆盖率、读写接口与行政区

- `computeJourneyCoverage(segments, riddenSegmentIds)` 使用当前范围的区段目录，按 ID 去重，与已乘 ID 交集。空目录为 0% 且未完乘。已知营业公里分别加总分子、分母，未知段计入区段分母及 `unknownKmSegments`，已知公里分母为零时 `knownKmRatio` 为 null。历史 `computeLineCoverage` 在任一距离未知时仍返回 `kmRatio: null`。
- `JourneyAccess.confirmRides` 接收一次确认键、统一乘车日、至少一腿 `JourneyRideInput`。调用方分配稳定 ride ID，原样重试重放同序回执。确认键与原输入冲突、重复腿 ID、乘车日不一致或证据非法时整批失败。编辑保留 ID 和创建时间，撤销以 ride ID 逆转最近一次可撤销操作，删除以 ride ID 定位。每次成功写入原子维护事实、行政区证据及 HLC，失败回执由 `JourneyResult` 表示，无部分成功。找不到记录或撤销历史返回 `NOT_FOUND`。
- `readJourney` 接收区域、目录版本与日期，可按真实区段的线路和公司过滤。一次读取在同一快照返回合格记录时间轴、覆盖率、四维计数和点亮 ID。合格事实排除合成记录，保留合法的 `unknown` 来源。空范围返回空快照。市区町村、府县按同次乘车的实访证据去重，车辆只计用户明确确认的非空系列 ID。历史区段只通过有来源、有效且唯一的映射关联目录，未匹配的记录仍保留在时间轴。
- `readTicketCandidate(rideId)` 返回合格乘车及站名输入。不存在、已删除或合成的乘车返回成功 null。适用区域名由票面层依据已核实规则解析。保存和读取 `CommemorativeTicket` 保留固定水印、禁码和稳定 ticket ID，脱离乘车的收藏保留原样，引用为 null。`JourneyPosterInput` 同时携带已关联的收藏快照和与统计筛选一致的点亮数据，关联 ride 必须仍在同一快照的合格时间轴中。
- `JourneyBackupPayload` 使用 JSON/CSV 文本或 SQLite 字节。`inspectBackup` 只校验并返回格式和 schema 版本，`restoreBackup` 另需明确确认替换、重新校验并原子恢复。JSON 沿用 `schemaVersion: 1`，SQLite 沿用 v1 六表，CSV v1 须无损表达同六表、引用、日志和空值。所有格式保留原始库内探针，个人查询统一应用合格过滤。备份错误、版本不支持、未确认替换有独立错误码。
- 行政区 `Municipality` 使用五字符字符串代码、两字符府县码、三语名称、来源和有效期。有效期起点含、终点不含，单一行政区版本不可用于其生效起点以前的归属。政令市以区计数。边界使用经度在前的 GeoJSON Polygon 或 MultiPolygon。关西行政区为独立数据入口，未知或有歧义的站点归属返回 null。

---

## 8. v1.1 增补记录（`DOMAIN_CONTRACT_VERSION = '1.1'`，`P3.5-F1` 票册券面持久化）

本节增补由 `P3.5-F1` 冻结并实施，权威定义以 `@senkiro/contracts` 源码为准。

### 8.1 `CommemorativeTicket` 增补三个必填可空字段

- **`fareProductKind: MuseumFareProductKind | null`**：取值 `'jr-fare' | 'jr-ltd-exp-unreserved' | 'jr-ltd-exp-reserved' | 'private-fare' | null`。
  - **`null` 的含义**：v1 旧票或未选择票种的纪念样式。
  - **旧票显示**：按原 `templateId` 渲染，详情注明“未记录票种”。
  - **备份恢复**：v1 备份缺少此键时取 `null`；遇到未知枚举值时整份拒收（不静默改写、不单行跳过、原库不动），并在错误信息中指出票 ID。
- **`face: MuseumTicketFace | null`**：包含 `kind` 与 7 个券面字段（`issuerLabel`、`trainName`、`departureTime`、`arrivalTime`、`car`、`seat`、`amountYen`），每项为 `{ value, status, sourceRef }`，其中 `status` 为 `'ride-confirmed' | 'quote-verified' | 'product-rule' | 'missing'`，且 `value === null` 与 `status === 'missing'` 须一致，`face.kind` 须与 `fareProductKind` 一致。
  - **`null` 的含义**：无持久化券面（旧票、未选择票种、或恢复时券面校验被丢弃）。
  - **旧票显示**：按 `templateId` 回退渲染（JR 券种用 `jnr-seiji`，私铁券种用 `kansai-maroon`）。
  - **备份恢复**：缺键取 `null`；券面结构或语义校验失败时丢弃该 `face` 置为 `null`，票本身与 `fareProductKind` 保留。
- **`partSet: CommemorativeTicketPartSet | null`**：结构为 `{ setId: string; part: number; partCount: number }`（`1 <= part <= partCount`）。
  - **`null` 的含义**：单张纪念票（含单张保存的普通券/私铁券或 v1 旧票）。
  - **旧票显示**：按单张显示。
  - **备份恢复**：缺键取 `null`；同一 `setId` 缺联时，剩下的各联独立显示，不补造缺失联。

### 8.2 `JourneyBackupInfo.schemaVersion`（`1 | 2`）

- **`inspectBackup(backup)`**：返回备份文件本身的 schema 版本——v1 备份文件（JSON `schemaVersion: 1`、CSV 首行 `senkiro-journey,1`、SQLite 文件头 `PRAGMA user_version = 1`）返回 `schemaVersion: 1`；v2 备份返回 `schemaVersion: 2`。
- **`restoreBackup({ backup, confirmReplace })`**：在校验（含 v1 SQLite 事务升级与 JSON/CSV 归一化）并原子替换当前库后，一律返回迁移完成后的当前库版本 `schemaVersion: 2`。

## 9. v1.2 增补记录（`DOMAIN_CONTRACT_VERSION = '1.2'`，`P3.5-W4-S6` 仿真乘车券版式）

本节由总控 2026-12-12 批复 `P3.5-W4-S6` S0 请示 CR-1 后实施，权威定义以 `@senkiro/contracts` 源码为准。

### 9.1 `MuseumTicketFace.styleId`（可选键）

- **类型**：`styleId?: TicketFaceStyleId`，枚举 `TICKET_FACE_STYLE_IDS`：`'jr-east' | 'jr-central' | 'jr-west' | 'hankyu' | 'hanshin' | 'keihan' | 'kintetsu' | 'nankai' | 'osaka-metro' | 'kyoto-subway' | 'tokyo-metro' | 'toei' | 'renraku-jr-private' | 'generic-original'`；判定函数 `isTicketFaceStyleId`。
- **语义**：只决定券面的纸色、地纹、字体气质与字段顺序（参照各运营方真实票面，见 `docs/mvp-revision-data/round-2/real-tickets.md`）；不增加任何事实字段，不引入标志图形或机读要素。`generic-original` 是 SENKIRO 原创版式，用于没有参考票面的运营方及多家私铁之间的乘车。
- **缺键的含义**：v1.1 写入的券面。按 `P3.5-F1` 的券面渲染，不在读取时推断补写。新版式只写入新票，或用户主动切换后保存。
- **结构校验**：`assertValidCommemorativeTicket` 接受该键；键存在但不是枚举值时报 `unknown face.styleId`。
- **存储与备份**：`face` 本就是 JSON 列，SQLite 表结构与 `SCHEMA_VERSION`（2）不变，备份格式版本仍为 2，无迁移。导入时 `styleId` 不合法视同券面校验失败：丢弃该 `face`、保留票；没有 `styleId` 的 v2 券面照常导入。

## 10. v1.3 增补记录（`DOMAIN_CONTRACT_VERSION = '1.3'`，`P4-W0-S1` Phase 4 契约冻结）

本节增补由 `P4-W0-S1` 实施，权威定义以 `@senkiro/contracts` 源码为准。已有类型只增不改，`SyncOpLogEntry`、`PassProduct`、`PassEligibility`、`FareQuote` 的形状不变，SQLite 与备份格式版本也不变。每个守卫收集全部问题后抛出一个 `ContractViolationError`。

### 10.1 多设备同步（`sync.ts`）

- **排序**：`compareHlc` 依次比较时间数值、计数器数值、`nodeId` 码点。计数器没有补零，时间又有毫秒和 ISO 两种写法，因此禁止按字符串排序 HLC。HLC 相同时再比 `opId` 码点（`compareSyncOps`）。
- **合并**：`resolveSyncOps` 对每个 `(entityType, entityId)` 取排序最大的操作，`delete` 同等参与。结果与到达顺序、重复次数无关，也可以分批累积。墓碑必须永久保留，丢掉墓碑会让迟到的旧 `upsert` 把实体带回来。
- **幂等**：同一 `opId` 且内容相同是重复；内容不同是冲突，服务端答 `OP_ID_CONFLICT`，不覆盖原操作。
- **可同步实体**：`ride` 与 `ticket`。本地代码不写 `ride_segment`、`visited_station`、`municipality_visit` 操作，这三类答 `UNSUPPORTED_ENTITY_TYPE`；它们的行随 `ride` 的 `payload` 一起走。`municipality_visits` 是全部乘车的聚合，合并后重算。
- **推送**：每次至多 200 条，逐条答 `accepted`、`duplicate` 或 `rejected`（带 `SyncRejectionCode`）。`checkSyncOp` 在客户端推送前和服务端入库前各跑一次；`dataNature: 'synthetic'` 的乘车不得离开设备。
- **拉取**：每次至多 500 条。`SyncCursor` 是服务端按账户单调序号的不透明字符串，不是 HLC，也不能由 HLC 推出，否则迟到的旧时钟操作会被其他设备漏掉。
- **时钟**：操作的 HLC 至多超前服务器 5 分钟，超过答 `CLOCK_TOO_FAR_AHEAD`；没有下限，离线多久都可以补推。
- **账户**：`AccountExportResponse.backup` 就是现有 JSON 备份，可直接恢复。`AccountDeletionResponse` 只在物理删除提交之后发出。

### 10.2 通票（`pass.ts`）

- **`PassProductDetail`** 扩展 `PassProduct`：价格分旅客类别、购买渠道、使用日类型与购买日期；有效期分连续天数、任选天数、连续小时；发售期与利用期分开；`requirements` 外层全部满足、内层任选其一。查不到的一律为 `null`。
- **覆盖例外 `PassCoverageRule`** 优先于覆盖名单：`train_supplement`（Nozomi、Mizuho 特例券）、`separate_fare_section`（第三部门等他社区间）、`pass_through_section`（通过特例区间，只可在列出的车站上下车）。
- **逐段状态**：`covered`、`supplement_required`、`not_covered`、`unverified`。各段依次拼接必须正好等于该乘车段的 `segmentIds`；`unverified` 不得当作已覆盖。
- **比较 `PassComparison`**：任何一项金额未知，`totalAmountYen` 与 `savingYen` 就为 `null`，并列入 `unknownItemIds`。总额一律由 `totalPassCost` 计算，结果须过 `assertPassComparison`。

### 10.3 长距离运价（`long-distance.ts`）

特定都区市内与山手线内（`CityZoneResult`）、途中下车与有效天数（`StopoverResult`）、分割乘车券（`SplitTicketResult`）沿用六态 `FareQuoteStatus`：

- **`OK` 表示已判定**，“都区市内不适用”也是 `OK`。其余状态不得携带任何判定字段。
- 除 `ERROR` 外，每个结果至少引用一条规则，且条文与官方网址齐全。
- 都区市内按中心站的营业公里判断，不按乘车站判断。
- 分割只比较基本运价；各部分必须首尾相接并正好拼成原路线。

### 10.4 仓外资源包（`resource-pack.ts`）

- **`parseResourcePackIndex`** 校验 `pack-index.json`，形状见 [Phase 4 看板 §4](dispatch/phase-4/README.md)。未知 `kind`、未知键、空文件、空署名都会报错。
- **路径**：只允许由字母、数字、`.`、`_`、`-` 组成的相对路径段，段尾不能是点；忽略大小写后不得重复。
- **SHA-256** 为 64 位小写十六进制，`builtFrom.commit` 为 40 位提交号。
- **`assertResourcePackFiles`** 比较实际读到的字节数与 SHA-256。文件缺失或不符时抛错，调用方不得静默换成别的内容。

### 10.5 运行日历与时刻表包（P4-S9）

- `ServiceGraph.calendars?` 按 `Trip.calendarId` 引用。ISO 运行日按周一至周日的七个布尔值或 `dayType`（由调用方提供当地节假日分类）判定。停运优先于加开，再看起讫日（含两端）与常规规则。仅临时开行用全假周表加 `addedDates`。缺日历时返回未知，旧包可继续传入解析函数。
- `StopTime.publishedTime?` 保留未区分到发的单一公布时刻（神户），此时到发字段仍为 null，不推算停站时长。
- `StopTime` 沿用 00–47 小时，25:07 仍归原运行日。资源包 `kind` 新增 `timetable`，路径为 `timetables/<运营社>/<版本>/`，索引与校验规则沿用 §10.4。

## 11. 站内图的可选增补（`DOMAIN_CONTRACT_VERSION` 保持 `'1.3'`）

以下都是**可选**字段，旧数据包不改也能通过校验。权威定义在 `packages/contracts/src/station.ts`。

### 11.1 `P4-S11`（2026-12-27）

- **`StationHubDataset.paidAreaWays?: SourcedFact<StationPaidAreaWay>[]`**：官方图从检票口到检票口连续画出、供其他公司乘客借道的付费区走法，也就是「不穿过第三家公司付费区」已确认的例外。`StationPaidAreaWay` 是 `{ fareZone, gateIds }`，`gateIds` 至少两道，都必须是该付费区的检票口。目前池袋（西武、东武）和品川（JR 东日本）共三条。
- **`StationRouteViaPaidArea.reason?: StationPaidAreaReason`**：为什么借道。`'drawn_on_operator_plan'` 是官方图画出；`'only_way_in_model'` 是模型里没有别的路，模型没有收录全部站外道路，不代表现实中必须进站；`'only_confirmed_way'` 只用于「已核实走法」，表示另有不借道的路但含未核实段。寻路器总会填写。
- **`StationRouteViaPaidArea.drawnWay?: SourcedFact<{ gateIds }>`**：路线从上述检票口进、从另一道出时，附上那张图的来源与说明，只与 `'drawn_on_operator_plan'` 同时出现。两个字段都不说明需要什么车票。
- 寻路规则不变：先比较「不借道第三家」，只有别的路都走不通时才借道，并写进 `viaPaidAreas`。

### 11.2 `P4-S6-F` 已实施、当时没有登记的字段（2026-12-24，`360f35e`）

- **`StationLink.ways?: PassageWay[]`**：`passage` 用什么方式克服高差，取 `'ramp' | 'moving_walkway' | 'steps' | 'escalator' | 'elevator'`，有几种列几种。两端同层时表示半层高差；只有坡道和动く歩道可以连接两层。坡度没有来源时，`stepFree` 写 `null`，「只走电梯」把它计入未核实段。
- **`StationRouteFound.viaPaidAreas?: StationRouteViaPaidArea[]`**：路线进入的第三家付费区，含步骤序号、付费区和运营公司。
- **`StationPlace.sharedStationIds?`**：共用这个地点的其他车站实体。
- **`PlatformTrack.terminus?`** 与 **`PlatformTrack.sameTrackAs?`**：单条番线的尽头；与它是同一条股道的其他番号，两边必须互相写明。
