# 派单报告 · P2-D1 关西铁路数据

- Status: READY_FOR_MERGE (M3.1)
- **分支**：`feat/p2-d1-kansai-data`
- **基线**：`integration/phase-2@74f93bf`（含 M2/M3 合入点 `d163027`）
- **最新验证数据状态**：M3.1 两条真实查询均通过四类方案联调，全仓强制验证通过。M2（`b56f4fa`）与 M3 已合入（M1 已于 `3a58591` 合入，315/359，44 段获批留空；M4 与 P2-S2 四组直通联调通过；覆盖集三语站名、Phase 1 §5.8-2 与 §5.8-6 收口完成）。
- **执行工具**：Codex（M0–M1 及 M2 初版 `ec32124`） → Gemini（M2 `b56f4fa` 与 M3 全部完成） → Codex（M3.1）
- **核查日期**：2026-11-30 至 2026-12-02

## M3.1 联调补丁

### 变更与取数

- 从 `c8e3596` 快进到 `origin/integration/phase-2@74f93bf`，包含 M2/M3 合入点 `d163027`。本补丁只改关西手工路由数据、单测和本报告。
- 五个指定模式共修正 **70 个**常规中间停靠站的单行时刻。京阪特急双向各 4 处，中之島普通顺向 31 处、逆向 30 处，ひのとり顺向大阪上本町 1 处。公开分钟偏移同时用于到达和发车。四组跨社直通裁剪起跑边界的 `[null, 0]`、首站到达与末站发车的 `null` 保持原样。ひのとり顺向鶴橋的到达偏移仍是 `null`，本次修正范围是既有 `[null, N]` 的常规中间站。
- 新增 **6 条**东海道新干线 `ServiceFrequency`，覆盖のぞみ、ひかり、こだま双向。JR 西日本站时刻表取 2026 年 12 月 3–4 日平日与 5–6 日土休日四日样本。分别以京都和新大阪为参考站，按较早发车所在的小时整理该日相邻同类别间隔，计算同日型两张站表的逐小时最小值和最大值，跨整点的间隔计入较早发车所在小时。代表列车取 12 月 5 日中午的官方详细页，所要时分为首站发车到次站到达的分钟差。合并相邻且范围相同的小时带。
- 11:00–15:00 内三类双向、两种日型均有可核实的间隔。其余时段未核实逐小时间隔，保持无 `HeadwayBand`。站时刻表样本用于频率估算。运行数据只保存派生分钟数与来源登记。

| 方向 | 类别 | 代表所要时分 | 平日 11 / 12 / 13 / 14 时（分） | 土休日 11 / 12 / 13 / 14 时（分） |
| --- | --- | ---: | --- | --- |
| 京都 → 新大阪 | のぞみ | 13 | 2–13 / 3–13 / 3–15 / 3–16 | 2–13 / 2–13 / 2–15 / 3–15 |
| 京都 → 新大阪 | ひかり | 13 | 29–31 / 29–31 / 29–30 / 30 | 29–31 / 29–31 / 29–30 / 30 |
| 京都 → 新大阪 | こだま | 15 | 60 / 60 / 60 / 60 | 60 / 60 / 60 / 60 |
| 新大阪 → 京都 | のぞみ | 13 | 3–21 / 3–15 / 3–15 / 6–15 | 3–15 / 3–15 / 3–15 / 3–9 |
| 新大阪 → 京都 | ひかり | 13 | 30 / 30 / 30 / 30 | 30 / 30 / 30 / 30 |
| 新大阪 → 京都 | こだま | 15 | 60 / 60 / 60 / 60 | 60 / 60 / 60 / 60 |

新增 14 条 `SourceRecord` 的发布方均为 JR 西日本，取得日为 2026-12-02，再分发均登记为 `no`。

| 来源 ID | 官方页面 |
| --- | --- |
| `sk:source:kansai:route-jr-west-shinkansen-west-dec03` | [京都駅発 東海道新幹線 2026-12-03](https://timetable.jr-odekake.net/station-timetable/2784005001?date=20261203) |
| `sk:source:kansai:route-jr-west-shinkansen-west-dec04` | [京都駅発 東海道新幹線 2026-12-04](https://timetable.jr-odekake.net/station-timetable/2784005001?date=20261204) |
| `sk:source:kansai:route-jr-west-shinkansen-west-dec05` | [京都駅発 東海道新幹線 2026-12-05](https://timetable.jr-odekake.net/station-timetable/2784005001?date=20261205) |
| `sk:source:kansai:route-jr-west-shinkansen-west-dec06` | [京都駅発 東海道新幹線 2026-12-06](https://timetable.jr-odekake.net/station-timetable/2784005001?date=20261206) |
| `sk:source:kansai:route-jr-west-shinkansen-west-nozomi-sample` | [東海道新幹線 京都発 のぞみ 代表列車](https://timetable.jr-odekake.net/train-timetable/230681?date=20261205) |
| `sk:source:kansai:route-jr-west-shinkansen-west-hikari-sample` | [東海道新幹線 京都発 ひかり 代表列車](https://timetable.jr-odekake.net/train-timetable/81581?date=20261205) |
| `sk:source:kansai:route-jr-west-shinkansen-west-kodama-sample` | [東海道新幹線 京都発 こだま 代表列車](https://timetable.jr-odekake.net/train-timetable/314851?date=20261205) |
| `sk:source:kansai:route-jr-west-shinkansen-east-dec03` | [新大阪駅発 東海道新幹線 2026-12-03](https://timetable.jr-odekake.net/station-timetable/2815002002?date=20261203) |
| `sk:source:kansai:route-jr-west-shinkansen-east-dec04` | [新大阪駅発 東海道新幹線 2026-12-04](https://timetable.jr-odekake.net/station-timetable/2815002002?date=20261204) |
| `sk:source:kansai:route-jr-west-shinkansen-east-dec05` | [新大阪駅発 東海道新幹線 2026-12-05](https://timetable.jr-odekake.net/station-timetable/2815002002?date=20261205) |
| `sk:source:kansai:route-jr-west-shinkansen-east-dec06` | [新大阪駅発 東海道新幹線 2026-12-06](https://timetable.jr-odekake.net/station-timetable/2815002002?date=20261206) |
| `sk:source:kansai:route-jr-west-shinkansen-east-nozomi-sample` | [東海道新幹線 新大阪発 のぞみ 代表列車](https://timetable.jr-odekake.net/train-timetable/17811?date=20261205) |
| `sk:source:kansai:route-jr-west-shinkansen-east-hikari-sample` | [東海道新幹線 新大阪発 ひかり 代表列車](https://timetable.jr-odekake.net/train-timetable/82101?date=20261205) |
| `sk:source:kansai:route-jr-west-shinkansen-east-kodama-sample` | [東海道新幹線 新大阪発 こだま 代表列車](https://timetable.jr-odekake.net/train-timetable/315901?date=20261205) |

### 真实数据联调

在指定工作树用 `node --input-type=module` 从源码构建关西路由网络和运价上下文。使用 `2026-12-05 12:00` 出发、`ordinary_paper`、`maxItineraries: 12`，两次查询均从 `sk:area:kansai:osaka-umeda` 出发。类别按实际乘车段计数，个别方案同时含两类。

| 目的商圈 | 状态 | 方案总数 | JR 新快速 | 阪急 | 京阪 | 东海道新干线 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `sk:area:kansai:kyoto-shijo` | `OK` | 12 | 4 | 5 | 3 | 1 |
| `sk:area:kansai:kyoto-station` | `OK` | 12 | 7 | 1 | 1 | 4 |

- 京都四条返回京阪特急淀屋橋 → 祇園四条，**0 换乘**，期望 54 分钟，运价 `OK`、490 日元。该查询的新干线方案经のぞみ到京都，再接续至四条，运价 `OK`、1,950 日元。
- 京都站返回新大阪 → 京都的のぞみ直达，期望 17.5 分钟，运价 `OK`、1,450 日元。另有两条经京都站后再乘车的候选保留 `NOT_APPLICABLE` 与空总价。验收所要求的四类方案均已出现。

数据重建前设置 `$env:SENKIRO_RAW_DIR = 'E:\SENKIRO\.local-raw-backup\a-tokyo-atlas-fare\raw'`。全仓检查前在 PowerShell 设置 `$env:TURBO_FORCE = 'true'`。

| 运行命令 | 实际结果 |
| --- | --- |
| `git status --short --branch`、`git fetch origin`、`git merge origin/integration/phase-2 --no-edit`、`pnpm install --offline --frozen-lockfile` | 均退出 0，快进至 `74f93bf`，12 个工作区项目的锁定依赖齐全。 |
| `node --input-type=module` | 两条真实查询均通过四类方案断言，京都四条查询另断言京阪 0 换乘直达。 |
| `pnpm --filter @senkiro/data-kansai check` | 退出 0，检查 41 个文件。 |
| `pnpm --filter @senkiro/data-kansai test` | 退出 0，8 个测试文件、66 项通过。 |
| 指定 `SENKIRO_RAW_DIR` 后运行 `pnpm --filter @senkiro/data-kansai data:build` 和 `git status --short` | 均退出 0。13 个既有生成 TypeScript 文件和 3 份 PMTiles 的 SHA-256 前后逐一相同，状态中只有三个手工文件。 |
| `pnpm check` | 退出 0，Biome 421 个文件，11 / 11 个任务。 |
| `pnpm build` | 退出 0，11 / 11 个任务。 |
| `pnpm test` | 退出 0，19 / 19 个任务，11 个包合计 940 项通过。 |

<details>
<summary>真实数据探针与关键输出</summary>

在工作树根目录执行：

```powershell
@'
import assert from 'node:assert/strict';
import { DEFAULT_ROUTE_QUERY_OPTIONS } from './packages/contracts/src/index.ts';
import { kansaiTrackGraph } from './packages/data-kansai/src/index.ts';
import { kansaiRouteNetwork } from './packages/data-kansai/src/route.ts';
import { TrackGraphIndex } from './packages/domain-core/src/index.ts';
import { calculateItineraryFare, createFareEngineContext } from './packages/fare-engine/src/index.ts';
import { createKansaiFarePacks } from './packages/fare-engine/src/packs/kansai/index.ts';
import { buildRouteNetwork, hubTransferProfiles, planRoute } from './packages/route-engine/src/index.ts';

const graph = new TrackGraphIndex(kansaiTrackGraph);
const fareContext = {
  ...createFareEngineContext(graph, createKansaiFarePacks(graph)),
  serviceFareProducts: new Map(kansaiRouteNetwork.serviceGraph.servicePatterns
    .filter(p => p.fareProducts !== undefined).map(p => [p.id, p.fareProducts])),
};
const network = buildRouteNetwork({ region: 'kansai', trackGraph: kansaiTrackGraph, hubTransferProfiles, ...kansaiRouteNetwork });
const patterns = {
  'JR新快速': leg => leg.operatorIds.includes('sk:operator:jp:jr-west') && leg.serviceCategory === '新快速',
  '阪急': leg => leg.operatorIds.includes('sk:operator:jp:hankyu'),
  '京阪': leg => leg.operatorIds.includes('sk:operator:jp:keihan'),
  '東海道新幹線': leg => leg.railLineIds.includes('sk:line:kansai:jr-central-tokaido-shinkansen'),
};
let ok = true;
for (const area of ['kyoto-shijo', 'kyoto-station']) {
  const result = planRoute(network, {
    ...DEFAULT_ROUTE_QUERY_OPTIONS,
    region: 'kansai',
    origin: { kind: 'area', areaId: 'sk:area:kansai:osaka-umeda' },
    destination: { kind: 'area', areaId: 'sk:area:kansai:' + area },
    time: { kind: 'depart_at', date: '2026-12-05', time: '12:00' },
    ticketType: 'ordinary_paper',
    maxItineraries: 12,
  }, { fareCalculator: request => calculateItineraryFare(request, fareContext) });
  const families = Object.fromEntries(Object.entries(patterns).map(([key, match]) => [key, result.itineraries.filter(route => route.legs.some(leg => leg.kind === 'ride' && match(leg))).length]));
  const direct = result.itineraries.find(route => route.transfers === 0 &&
    route.originStationId === 'sk:station:kansai:keihan-yodoyabashi' &&
    route.destinationStationId === 'sk:station:kansai:keihan-gion-shijo');
  console.log(JSON.stringify({ area, status: result.status, count: result.itineraries.length, families, direct: direct ? { transfers: direct.transfers, expectedMinutes: direct.duration.expectedMinutes, fare: direct.fare?.status, yen: direct.fare?.totalAmountYen } : null }));
  for (const route of result.itineraries) {
    console.log(JSON.stringify([route.originStationId.split(':').at(-1), route.destinationStationId.split(':').at(-1), route.transfers, route.duration.expectedMinutes, route.fare?.status, route.fare?.totalAmountYen, route.legs.filter(leg=>leg.kind==='ride').map(leg=>[leg.serviceCategory,leg.operatorIds.map(id=>id.split(':').at(-1))])]));
  }
  if (result.status !== 'OK' || Object.values(families).some(count => count < 1) || (area === 'kyoto-shijo' && !direct)) ok = false;
}
assert.ok(ok, 'Both queries must retain all four families and Kyoto Shijo must include direct Keihan');
'@ | node --input-type=module
```

```text
{"area":"kyoto-shijo","status":"OK","count":12,"families":{"JR新快速":4,"阪急":5,"京阪":3,"東海道新幹線":1},"direct":{"transfers":0,"expectedMinutes":54,"fare":"OK","yen":490}}
{"area":"kyoto-station","status":"OK","count":12,"families":{"JR新快速":7,"阪急":1,"京阪":1,"東海道新幹線":4},"direct":null}
```

</details>

## M3 · 站名三语、Phase 1 遗留与直通联调

### 1. 基线同步与 M4 + P2-S2 四组直通端到端联调

- **基线同步**：在 M2 提交 `b56f4fa` 之上无冲突合入 `origin/integration/phase-2@8c98e6c`（含 `P2-S1` M4 `9976cce` 与 `P2-S2` Osaka Metro 补丁 `cb88a69`，合并提交 `7e13fc0`），执行 `pnpm install --offline --frozen-lockfile` 退出 `0`，`pnpm-lock.yaml` 无变化。
- **真实数据路由与分社计价验证**：使用 `@senkiro/route-engine` 与 `@senkiro/fare-engine` 对关西真实图与时刻表（73 组频率中 71 组进入时刻班次；`keihan-keishin-local-reverse` 与全空偏移的 `hankyu-kyoto-sakaisuji-semi-express-forward` 按引擎规则过滤）复验全部四组跨运营商直通边界：
  - **阪急 ↔ Osaka Metro 堺筋线**（`hankyu-kyoto-senri-osaka-metro-sakaisuji`）：`hankyu-senri-sakaisuji-local-forward`（北千里 → 天下茶屋，`ordinary_paper`）返回 `status: OK`、`transfers: 0`，运价合计 `¥530`（阪急 `¥240` + Osaka Metro `¥290`，规则含 `hankyu-metro-paper-connection`）；`hankyu-kyoto-sakaisuji-local-forward`（淡路 → 堺筋本町，`ic_card`）返回 `transfers: 0`，运价合计 `¥340`（阪急 `¥160` + Osaka Metro `¥180`，含 `hankyu-metro-connection` 联络折扣）。
  - **近铁京都线 ↔ 京都市营地铁乌丸线**（`kintetsu-kyoto-kyoto-subway-karasuma`）：`kyoto-subway-karasuma-kintetsu-kyoto-local-forward`（国際会館 → 新田辺，`ic_card`）返回 `status: OK`、`transfers: 0`，运价合计 `¥760`（京都市営地下鉄 `¥330` + 近鉄 `¥430`，规则含 `kyoto-kintetsu-takeda-connection`）。
  - **京阪京津线 ↔ 京都市营地铁东西线**（`keihan-keishin-kyoto-subway-tozai`）：`keihan-keishin-kyoto-subway-tozai-local-reverse`（三条京阪 → びわ湖浜大津，`ic_card`）返回 `status: OK`、`transfers: 0`，运价合计 `¥470`（京都市営地下鉄 `¥210` + 京阪 `¥260`，规则含 `kyoto-keihan-misasagi-connection` 联络折扣）。
  - **阪神なんば线 ↔ 近铁难波线・奈良线**（`hanshin-namba-kintetsu-nara`）：`hanshin-namba-kintetsu-nara-local-reverse`（東花園 → 尼崎，`ordinary_paper`）返回 `status: OK`、`transfers: 0`，运价合计 `¥700`（近鉄 `¥360` + 阪神 `¥340`，规则含 `hanshin-namba-addition`、`hanshin-kintetsu-namba-connection`）。另 `hanshin-namba-kintetsu-nara-rapid-express-reverse` 因既有图 `尼崎—大物` 平行复线拓扑原因，路由已合并为 `transfers: 0`（82 分钟），但 `segmentsCount: 0`，`fare-engine` 诚实返回 `MISSING_DATA`（属既有区段几何对齐范畴，M3 不改动既有生成物）。

### 2. 覆盖集三语站名补齐（`src/kansai/manual/station-names.ts`）

- 采用手动覆盖层 `applyKansaiStationNames`（仅填充为 `null` 的字段，严格保留既有生成物 `generated/kansai-stations.ts` 中已完整的 **54 站**——含覆盖集内 46 站与覆盖集外 8 站），共登记 **310 个**覆盖集车站的官方核实三语字段：

| 运营商 | 覆盖集站数 | `ja_kana` 已填（新增） | `en` 已填（新增） | `zh` 已填（新增） |
| --- | ---: | ---: | ---: | ---: |
| JR 西日本 | 57 | 57（+49） | 57（+49） | 57（+49） |
| JR 东海 | 2 | 2（+0） | 2（+0） | 2（+0） |
| 阪急电铁 | 52 | 52（+45） | 52（+45） | 52（+45） |
| 京阪电气铁道 | 53 | 53（+45） | 53（+45） | 53（+45） |
| 近畿日本铁道 | 49 | 49（+45） | 49（+45） | 49（+45） |
| 阪神电气铁道 | 41 | 3（+0） | 41（+38） | 40（+37） |
| 京都市营地铁 | 31 | 31（+25） | 31（+25） | 31（+25） |
| Osaka Metro | 71 | 10（+2） | 71（+63） | 71（+63） |
| **覆盖集小计** | **356** | **257（+211）** | **356（+310）** | **355（+309）** |
| **全图 878 站合计** | **878** | **265** | **364** | **363** |

#### M3 三语站名未核实表

| 运营商 / 车站 | 留空字段 | 数量 | 原因与已排查的一手官方来源 |
| --- | --- | ---: | --- |
| Osaka Metro（`あびこ`、`なかもず` 与既有 8 站除外） | `ja_kana: null` | 61 | 仅我孫子（`あびこ`）、中百舌鳥（`なかもず`）在官网日文各站列表直接印出平假名；其余 61 站排查官网 `furigana-subway`（HTTP 403）、`kensaku.osakametro.co.jp` 与 `20250119_ryokakueigyoukisoku_bessi.pdf`（TLS 握手失败）及 `om_boarding.html` / `om_m11_tt.html`（无平假名），无可靠一手平假名来源，诚实留空。 |
| 阪神电气铁道（除既有 3 站） | `ja_kana: null` | 38 | 排查官网各站页（`hanshin/station/*.html`）、`station/list.html`、`station/service/station.html` 及 `hanshin-passenger.pdf`，均无站名平假名读音，诚实留空。 |
| 阪神 HS13 `鳴尾・武庫川女子大前`（`sk:station:kansai:hanshin-ksj-007033`） | `zh: null` | 1 | 官方 `stopstation.pdf` 与 `global/en/pdf/map.pdf` 已采用 `Naruo-Mukogawajoshidai-Mae`，而简中官方路线图 `global/cin/pdf/map.pdf` 仍标注 2019 年更名前旧名「鸣尾」；按不臆造译名原则 `zh` 保留 `null`。 |

#### M3 一手来源登记（18 条 `KANSAI_STATION_NAME_SOURCES`）

全部 18 条 `SourceRecord` 的 `retrievedAt` 均为 `2026-12-01`、`license` 为 `Official operator publication. Factual station names only.`、`commercialUse: 'conditional'`、`redistribution: 'no'`、`shareAlike: false`：

| SourceId（省略 `sk:source:kansai:`） | 发布方 | 官方页面 / PDF |
| --- | --- | --- |
| `station-names-jr-west-eki` | JR西日本 | `https://www.jr-odekake.net/railroad/eki/` |
| `station-names-jr-west-sc-map` | JR西日本 | `https://www.westjr.co.jp/global/sc/timetable/pdf/ubn_sc.pdf` |
| `station-names-hankyu-ja` | 阪急電鉄 | `https://www.hankyu.co.jp/station/kyoto/index.html` |
| `station-names-hankyu-en` | 阪急電鉄 | `https://www.hankyu.co.jp/en/station/index.html` |
| `station-names-hankyu-ch` | 阪急電鉄 | `https://www.hankyu.co.jp/ch/station/index.html` |
| `station-names-keihan-station` | 京阪電気鉄道 | `https://www.keihan.co.jp/traffic/station/` |
| `station-names-keihan-cn-map` | 京阪電気鉄道 | `https://www.keihan.co.jp/travel/cn/pdf/trains/information-for-travelers/routemap_and_stations.pdf` |
| `station-names-kintetsu-ja` | 近畿日本鉄道 | `https://www.kintetsu.co.jp/station/` |
| `station-names-kintetsu-en` | 近畿日本鉄道 | `https://eki.kintetsu.co.jp/english/T1` |
| `station-names-kintetsu-zh` | 近畿日本鉄道 | `https://eki.kintetsu.co.jp/chinese-kan/T1` |
| `station-names-hanshin-stops` | 阪神電気鉄道 | `https://www.hanshin.co.jp/station/pdf/stopstation.pdf` |
| `station-names-hanshin-en` | 阪神電気鉄道 | `https://www.hanshin.co.jp/global/en/pdf/map.pdf` |
| `station-names-hanshin-cin` | 阪神電気鉄道 | `https://www.hanshin.co.jp/global/cin/pdf/map.pdf` |
| `station-names-kyoto-ja-en` | 京都市交通局 | `https://www2.city.kyoto.lg.jp/kotsu/webguide/ja/tika/tika_route_info.html` |
| `station-names-kyoto-sc` | 京都市交通局 | `https://www2.city.kyoto.lg.jp/kotsu/webguide/sc/tika/travel_time.html` |
| `station-names-osaka-metro-ja` | Osaka Metro | `https://subway.osakametro.co.jp/station_guide/` |
| `station-names-osaka-metro-en` | Osaka Metro | `https://subway.osakametro.co.jp/en/station_guide/` |
| `station-names-osaka-metro-cn` | Osaka Metro | `https://subway.osakametro.co.jp/cn/station_guide/` |

### 3. Phase 1 遗留收口（§5.8-2、§5.8-6 / §5.4）与 ODPT 裁定

- **Phase 1 §5.8-2 关东演示来源分离**：`packages/data-kansai/src/kanto-preview/index.ts` 从 `kantoTrackGraph.sources` 过滤掉 `sk:source:kanto:synthetic-fare-tariff` 并单独导出 `kantoSyntheticFareSources`；`packages/data-kansai/tests/kanto-preview.test.ts`（4 项测试）验证关东图内没有任何实体引用该 ID 且既有来源保持不变。
- **Phase 1 §5.8-6 / §5.4 原始数据目录去硬编码**：`packages/data-pipeline/src/ksj-reader.ts` 移除旧绝对路径 `E:/SENKIRO/.local-raw-backup/a-tokyo-atlas-fare/raw`，改用相对仓库路径 `data/raw`（`.gitignore` 中 `**/data/raw/` 已忽略）与 `SENKIRO_RAW_DIR` 环境变量优先解析，并在缺失 KSJ 压缩包时抛出明确的 `SENKIRO_RAW_DIR` 提示；`packages/data-pipeline/tests/ksj-split.test.ts`（4 项测试）验证了默认路径、环境变量覆盖与缺包提示。
- **京都市营地铁 ODPT GTFS**：依据 README §6.2 与 M0 许可裁定（`redistribution: 'no'`），本里程碑按要求继续跳过，不纳入构建输入。

### 4. M3 验证记录与独占路径核查

- **包级测试**：`pnpm --filter @senkiro/data-kansai test` 通过 **8 个文件、58 项测试**；`pnpm --filter @senkiro/data-pipeline test` 通过 **3 个文件、9 项测试**。
- **构建重跑与逐字节一致性**：设置 `SENKIRO_RAW_DIR=E:\SENKIRO\.local-raw-backup\a-tokyo-atlas-fare\raw` 运行 `pnpm --filter @senkiro/data-kansai data:build` 退出 `0`，**16 个既有生成物**（13 个 TS + 3 个 PMTiles）构建前后 SHA-256 校验 **`0 / 16` 差异**，生成目录与 `tiles` `git diff --exit-code` 返回 `0`。
- **全工作区校验**：`pnpm check`（`biome check --error-on-warnings .` 检查 421 个文件 0 错误、`turbo run typecheck` **11 / 11** 成功）、`pnpm build`（**11 / 11** 成功）、`pnpm test`（**19 / 19** 成功，全工作区 **86 个测试文件、932 项测试**全部通过，含 `@senkiro/web` 11 个文件 161 项）。
- **独占路径检查**：M3 变更全部位于 `packages/data-kansai/**`、`packages/data-pipeline/**` 与本报告内；`pnpm-lock.yaml` 与全部既有 `SkId` 保持不变。

## M2 接续说明（Gemini）

- **基线同步**：从 `feat/p2-d1-kansai-data@6f21d3e` 接手，合并 `origin/integration/phase-2@5cbb642`（合并提交 `7550715`），运行 `pnpm install --offline --frozen-lockfile` 退出 `0`，`pnpm-lock.yaml` 无变化。
- **四组跨运营商直通**：已按规范 §3.1 与 Phase 2 README §6.9（主控裁定 `2b84658`）补齐阪急↔Osaka Metro 堺筋线、近铁京都线↔京都市营地铁乌丸线、京阪京津线↔京都市营地铁东西线、阪神なんば线↔近铁难波线・奈良线全部四组双向直通 `ServicePattern` 与 `ServiceFrequency`（共 16 个直通方向）。每个模式均保留相邻两个既有边界站 ID、设置严格相等的边界 `StopOffset` 并引用既有 `throughServiceId`。
- **边界路由联调说明**：当前基线 `origin/integration/phase-2@5cbb642` 尚未合入 `P2-S1` M4（`route-engine` 直通边界交接实现）。数据包侧已完整就绪；同一乘车段、不计换乘及运价按运营商分段的真实端到端验证待 `P2-S1` M4 合入集成分支后复验。
- **51 个待核实方向推进**：在官方一手网页/时刻表上继续核实并补齐了 **26 个** 方向（另新补齐 `jr-west-rapid-reverse` 全部 18 站精确到发偏移）：阪急补齐全部剩余 **14 个** 方向（含京都线与神户线準特急仅早晚运行时段）、近铁补齐 **8 个** 方向（含 `kintetsu-hinotori-reverse` 逆向名古屋→大阪難波 60 分钟间隔与鶴橋—大阪難波实测偏移）、京阪京津线补齐 **2 个** 方向、阪神なんば线反向补齐 **2 个** 方向。尚无一手连续时段或停站证据的 **25 个** 方向诚实不建 `ServiceFrequency`（或保留 `null` 偏移）。
- **独占路径检查**：相对 `origin/integration/phase-2...HEAD` 的变更文件均位于 `packages/data-kansai/**` 与本报告内；`pnpm-lock.yaml`、16 份既有生成物及所有既有 `SkId` 均保持逐字节不变。

## M2 · 服务模式、发车间隔与商圈

主控已在 `3a58591` 合入 M1，并批准 44 段 Osaka Metro 营业キロ残留。M2 包含 `P2-W0`、`P2-S1`（M1–M3）、`P2-S2`、`P2-S3` 与 `CR-01` 冻结契约，并遵循 `2b84658` 直通边界裁定。

### 覆盖统计

| 运营商 | 单向服务模式数 | `ServiceFrequency` 数 | 同时有平日及土休日班距的频率数 |
| --- | ---: | ---: | ---: |
| JR 西日本 | 12 | 6 | 6 |
| JR 东海 | 6 | 0 | 0 |
| 阪急电铁 | 26 | 26 | 24 |
| 京阪电气铁道 | 12 | 8 | 8 |
| 近铁电铁 | 12 | 9 | 9 |
| 阪神电气铁道 | 12 | 6 | 6 |
| Osaka Metro | 10 | 10 | 10 |
| 京都市营地铁 | 8 | 8 | 7 |
| 合计 | **98** | **73** | **70** |

- 覆盖集营业キロ已填 **315 / 359**。本次补齐三语站名 **0** 站，留待 M3。
- 新增三个商圈，覆盖 19 个唯一车站。每个 `core` 集合与既有复合体一致，六个 `nearby` 成员都有日文、英文和简中说明。
- `@senkiro/data-kansai/route` 导出 `kansaiRouteNetwork = { serviceGraph, areas }`、`kansaiRouteAreas` 和 `kansaiRouteSources`。路由来源随子路径交付，Atlas 的导入路径保持隔离。
- 代表班次按官方单车时刻详情（阪急 `timetable.php`、近铁 `T7`、JR 西日本 `train-timetable`）或交通局公开概算所要时分整理偏移，频率按参考站和日型录入核实时段；缺整段证据时只建已核实日型/时段（`hankyu-kyoto-sakaisuji-semi-express-{forward,reverse}` 仅土休日日间运行、`kyoto-subway-karasuma-kintetsu-nara-express-reverse` 仅平日傍晚有连续直通间隔证据）。已录入区间详见各 `ServiceFrequency.provenance.note`。
- ひのとり的两个方向均使用 `[['kintetsu_limited_express'], ['hinotori_regular', 'hinotori_premium']]`。PRiVACE 与 Premium Car 的可选产品取运营商规则，实际供应仍看具体车辆。のぞみ全席指定期间按运价规则处理。 [のぞみ指定席公告](https://railway.jr-central.co.jp/nozomi/)
- はるか按裁定覆盖京都—新大阪。中央线按现有图覆盖到コスモスクエア，概算时分也从该站起算。

### 四组直通登记（§3.1 / §6.9）

| 既有直通 ID（省略 `sk:through:kansai:`） | 边界站对（省略 `sk:station:kansai:`，两站 `StopOffset` 严格相等） | 已登记直通模式（均含 `-forward` 与 `-reverse`） | 一手资料 |
| --- | --- | --- | --- |
| `hankyu-kyoto-senri-osaka-metro-sakaisuji` | `hankyu-tenjimbashisuji-rokuchome` ↔ `osaka-metro-tenjimbashisuji-rokuchome` | `hankyu-senri-sakaisuji-local`（北千里↔天下茶屋）、`hankyu-kyoto-sakaisuji-local`（高槻市↔天下茶屋）、`hankyu-kyoto-sakaisuji-semi-express`（京都河原町↔天下茶屋，土休日） | `route-hankyu-kitasenri-*`、`route-hankyu-takatsuki-*`、`route-hankyu-awaji-*`、`route-hankyu-kawaramachi-holiday`、`route-metro-sakaisuji-reverse-timetable` |
| `kintetsu-kyoto-kyoto-subway-karasuma` | `kyoto-subway-takeda` ↔ `kintetsu-takeda` | `kyoto-subway-karasuma-kintetsu-kyoto-local`（国際会館↔新田辺）、`kyoto-subway-karasuma-kintetsu-nara-express`（国際会館↔近鉄奈良） | `route-kyoto-subway-kokusaikaikan`、`route-kyoto-subway-travel-data`、`route-kintetsu-takeda-down-weekday`、`route-kintetsu-shintanabe-up-*`、`route-kintetsu-nara-up-weekday` |
| `keihan-keishin-kyoto-subway-tozai` | `keihan-misasagi` ↔ `kyoto-subway-misasagi` | `keihan-keishin-kyoto-subway-tozai-local`（びわ湖浜大津↔太秦天神川） | `route-kyoto-subway-misasagi-uzumasa`、`route-kyoto-subway-uzumasa`、`route-kyoto-subway-travel-data` |
| `hanshin-namba-kintetsu-nara` | `hanshin-osaka-namba` ↔ `kintetsu-osaka-namba` | `hanshin-namba-kintetsu-nara-rapid-express`（神戸三宮↔近鉄奈良）、`hanshin-namba-kintetsu-nara-local`（尼崎↔東花園） | `route-kintetsu-namba-nara-*`、`route-kintetsu-namba-hanshin-*`、`route-kintetsu-nara-up-*`、`route-kintetsu-higashi-hanazono-*` |

### 未核实表

服务模式 ID 省略共同前缀 `sk:service:kansai:`。花括号表示两个方向。原 51 个缺失频率方向已核实补齐 **26 个**（阪急 26 个方向、京阪京津线、阪神なんば线反向、近铁京都线特急正向与京都/奈良急行及京都普通、ひのとり逆向均已录入），其余 **25 个** 方向尚无完整一手连续班距证据，诚实不建 `ServiceFrequency`。`ServiceFrequency` 中未列出的时段缺逐小时证据，均无 `HeadwayBand`。首站到达和末站发车为裁剪边界的结构性 `null`。

| 运营商 | 尚无 `ServiceFrequency` 的 25 个方向 | 缺项原因及已查来源 |
| --- | --- | --- |
| JR 西日本 | `jr-west-local-{forward,reverse}`、`jr-west-tozai-local-{forward,reverse}`、`jr-west-loop-local-{forward,reverse}` | 公开停站图可确认服务范围，环状线、东西线及普通车的分方向日间班距尚未核实。 `route-jr-west-stops`、`route-jr-west-loop-stops` |
| JR 东海 | `jr-central-nozomi-{forward,reverse}`、`jr-central-hikari-{forward,reverse}`、`jr-central-kodama-{forward,reverse}` | 官方停站资料可核对三种列车。在线时刻表未显示站点数字，官方新干线 PDF 的到发资料未能可靠读取。 [各站时刻表](https://railway.jr-central.co.jp/time-schedule/search/) · [官方 PDF](https://railway.jr-central.co.jp/pwd/_pdf/N700S-every.pdf) |
| 京阪 | `keihan-rakuraku-{forward,reverse}`、`keihan-express-{forward,reverse}` | 已查 2026-08-22 改点公告与两份京阪本线平日全列车时刻表；京津线双向已核实补齐，洛楽（全指定坐席/少数临时直达班次）与急行缺完整双日型连续班距证据。 `route-keihan-2026-revision`、`route-keihan-timetable-forward`、`route-keihan-timetable-reverse` |
| 近铁 | `kintetsu-kyoto-limited-express-reverse`、`kintetsu-nara-local-{forward,reverse}` | 京都线特急正向、京都线急行/普通双向、奈良线急行双向及 ひのとり 逆向已核实补齐；奈良线普通双向与京都线特急逆向尚缺可录入的连续班距与代表停站时分核对。 `route-kintetsu-stops`、`route-kintetsu-meihan-timetable` · [各站时刻表][kintetsu-timetable-index] |
| 阪神 | `hanshin-direct-limited-express-{forward,reverse}`、`hanshin-main-local-{forward,reverse}`、`hanshin-namba-rapid-express-forward`、`hanshin-namba-local-forward` | なんば线反向双向已由近铁大阪難波官方时刻表核实补齐；直通特急、本线普通及なんば线正向尚缺分日型站点发车连续分钟证据。 `route-hanshin-stops`、`route-hanshin-2025-revision` |

| 方向 | 未核实到达偏移（为 `null`） | 未核实发车偏移（为 `null`） | 原因及已查来源 |
| --- | --- | --- | --- |
| `keihan-limited-express-forward` | 北浜、天満橋、七条（京阪）、祇園四条（京阪） | 无 | 官方代表班次或时刻表只公开所列中间站的发车时分。 `sk:source:kansai:route-keihan-2026-revision`、`sk:source:kansai:route-keihan-timetable-forward` |
| `keihan-limited-express-reverse` | 祇園四条（京阪）、七条（京阪）、天満橋、北浜 | 无 | 官方代表班次或时刻表只公开所列中间站的发车时分。 `sk:source:kansai:route-keihan-2026-revision`、`sk:source:kansai:route-keihan-timetable-reverse` |
| `keihan-nakanoshima-local-forward` | 渡辺橋、大江橋、なにわ橋、天満橋、野江、関目、森小路、千林、滝井、土居、西三荘、門真市、古川橋、大和田、寝屋川市、光善寺、枚方公園、御殿山、牧野、橋本、石清水八幡宮、伏見桃山、墨染、藤森、伏見稲荷、鳥羽街道、東福寺（京阪）、七条（京阪）、清水五条、祇園四条（京阪）、神宮丸太町 | 无 | 官方代表班次或时刻表只公开所列中间站的发车时分。 `sk:source:kansai:route-keihan-2026-revision`、`sk:source:kansai:route-keihan-timetable-forward` |
| `keihan-nakanoshima-local-reverse` | 神宮丸太町、祇園四条（京阪）、清水五条、七条（京阪）、東福寺（京阪）、鳥羽街道、伏見稲荷、藤森、墨染、伏見桃山、石清水八幡宮、橋本、牧野、御殿山、枚方公園、光善寺、大和田、古川橋、門真市、西三荘、土居、滝井、千林、森小路、関目、野江、天満橋、なにわ橋、大江橋、渡辺橋 | 无 | 官方代表班次或时刻表只公开所列中间站的发车时分。 `sk:source:kansai:route-keihan-2026-revision`、`sk:source:kansai:route-keihan-timetable-reverse` |
| `keihan-keishin-local-reverse` | 上栄町、大谷、追分、四宮、京阪山科、御陵（京阪） | びわ湖浜大津、上栄町、大谷、追分、四宮、京阪山科 | 仅御陵駅太秦天神川方面时刻表可核实班距及区间起点，京阪大津线侧各站中间偏移尚未逐站查验，`null` 保留结构，全区间仅参考班距边界。 `sk:source:kansai:route-kyoto-subway-misasagi-uzumasa` |
| `kintetsu-hinotori-forward` | 大阪上本町、鶴橋 | 无 | 官方代表班次或时刻表只公开所列中间站的发车时分。 `sk:source:kansai:route-kintetsu-meihan-timetable` |
| `hankyu-kyoto-sakaisuji-semi-express-forward` | 烏丸（阪急）起至天下茶屋共 29 站 | 京都河原町（阪急）起至動物園前共 29 站 | 仅河原町駅土休日时刻表可确认直通班距时段与发车频次，尚未抓取正向单班全停站明细；全线停站偏移保留 `null`（边界两站均严格相等为 `[null, null]`）。 `sk:source:kansai:route-hankyu-kawaramachi-holiday` |
| `kyoto-subway-karasuma-kintetsu-nara-express-forward` | 松ヶ崎、北山、北大路、鞍馬口、今出川、丸太町、烏丸御池、四条（地下鉄）、五条、京都駅（京都市営地下鉄）、九条、十条、くいな橋、竹田（地下鉄）、竹田（近鉄） | 国際会館、松ヶ崎、北山、北大路、鞍馬口、今出川、丸太町、烏丸御池、四条（地下鉄）、五条、京都駅（京都市営地下鉄）、九条、十条、くいな橋 | 地铁乌丸线与近铁竹田发急行已核实两段边界及近铁段逐站偏移，地铁段逐站急行直通微调时分暂留 `null`。 `sk:source:kansai:route-kyoto-subway-kokusaikaikan`、`sk:source:kansai:route-kintetsu-takeda-down-weekday` |
| `keihan-keishin-kyoto-subway-tozai-local-forward` | 上栄町、大谷、追分、四宮、京阪山科、御陵（京阪）、御陵（地下鉄） | びわ湖浜大津、上栄町、大谷、追分、四宮、京阪山科 | 地铁东西线（御陵→太秦天神川）已有官方所要时分，京阪京津线侧（びわ湖浜大津→御陵）逐站到发偏移暂留 `null`。 `sk:source:kansai:route-kyoto-subway-misasagi-uzumasa`、`sk:source:kansai:route-kyoto-subway-travel-data` |
| `hanshin-namba-kintetsu-nara-rapid-express-forward` | 魚崎、西宮、今津、甲子園、武庫川、尼崎、西九条、九条、ドーム前、桜川、大阪難波（阪神）、大阪難波（近鉄） | 神戸三宮（阪神）、魚崎、西宮、今津、甲子園、武庫川、尼崎、西九条、九条、ドーム前、桜川 | 近铁段（大阪難波→近鉄奈良）已有官方站点时刻与发车间隔，阪神段（神戸三宮→大阪難波）逐站到发偏移暂留 `null`。 `sk:source:kansai:route-kintetsu-namba-nara-weekday`、`sk:source:kansai:route-kintetsu-namba-nara-holiday` |
| `hanshin-namba-kintetsu-nara-local-forward` | 大物、出来島、福、伝法、千鳥橋、西九条、九条、ドーム前、桜川、大阪難波（阪神）、大阪難波（近鉄） | 尼崎、大物、出来島、福、伝法、千鳥橋、西九条、九条、ドーム前、桜川 | 近铁段（大阪難波→東花園）已有官方站点时刻与发车间隔，阪神なんば线区段（尼崎→大阪難波）逐站到发偏移暂留 `null`。 `sk:source:kansai:route-kintetsu-namba-nara-weekday`、`sk:source:kansai:route-kintetsu-namba-nara-holiday` |

以下 **78 个** 方向的附加费组合未核实（含 16 个直通普通/准急/急行/快速急行方向），省略 `fareProducts`。大阪和京都市营地铁的普通模式也省略该字段，相关来源用于停站与分钟数。新快速 A シート与快速 うれしート仅在部分班次编组，已查 JR 西日本站时刻表，整条模式未登记为可选附加费。京阪 `ライナー` 另有必需的指定券，现有数据未纳入该模式。 [京阪ライナー](https://www.keihan.co.jp/traffic/liner/)

| 运营商 | 未登记附加费组合的模式（78 个） | 已查一手来源 |
| --- | --- | --- |
| JR 西日本 | `jr-west-special-rapid-{forward,reverse}`、`jr-west-rapid-{forward,reverse}`、`jr-west-local-{forward,reverse}`、`jr-west-tozai-local-{forward,reverse}`、`jr-west-loop-local-{forward,reverse}` | `route-jr-west-stops`、`route-jr-west-loop-stops`、`route-jr-west-osaka-*`、`route-jr-west-kyoto-*`、`route-jr-west-rapid-reverse-sample` |
| 阪急 | `hankyu-kyoto-local-{forward,reverse}`、`hankyu-kyoto-semi-express-{forward,reverse}`、`hankyu-senri-local-{forward,reverse}`、`hankyu-kobe-limited-express-{forward,reverse}`、`hankyu-kobe-semi-limited-express-{forward,reverse}`、`hankyu-kobe-local-{forward,reverse}`、`hankyu-takarazuka-express-{forward,reverse}`、`hankyu-takarazuka-local-{forward,reverse}`、`hankyu-senri-sakaisuji-local-{forward,reverse}`、`hankyu-kyoto-sakaisuji-local-{forward,reverse}`、`hankyu-kyoto-sakaisuji-semi-express-{forward,reverse}` | `route-hankyu-kyoto-stops`、`route-hankyu-kobe-stops`、`route-hankyu-takarazuka-stops`、`route-hankyu-umeda-*`、`route-hankyu-kitasenri-*`、`route-hankyu-takatsuki-*`、`route-hankyu-sannomiya-*`、`route-hankyu-juso-*`、`route-hankyu-awaji-*` |
| 京阪 | `keihan-express-{forward,reverse}`、`keihan-nakanoshima-local-{forward,reverse}`、`keihan-keishin-local-{forward,reverse}`、`keihan-keishin-kyoto-subway-tozai-local-{forward,reverse}` | `route-keihan-2026-revision`、`route-keihan-timetable-forward`、`route-keihan-timetable-reverse`、`route-keihan-keishin-stops`、`route-kyoto-subway-misasagi-*`、`route-kyoto-subway-uzumasa` |
| 近铁 | `kintetsu-kyoto-express-{forward,reverse}`、`kintetsu-kyoto-local-{forward,reverse}`、`kintetsu-nara-express-{forward,reverse}`、`kintetsu-nara-local-{forward,reverse}` | `route-kintetsu-stops`、`route-kintetsu-meihan-timetable`、`route-kintetsu-kyoto-down-*`、`route-kintetsu-nara-up-*`、`route-kintetsu-saidaiji-kyoto-*`、`route-kintetsu-namba-nara-*` |
| 阪神 | `hanshin-direct-limited-express-{forward,reverse}`、`hanshin-main-local-{forward,reverse}`、`hanshin-namba-rapid-express-{forward,reverse}`、`hanshin-namba-local-{forward,reverse}`、`hanshin-namba-kintetsu-nara-rapid-express-{forward,reverse}`、`hanshin-namba-kintetsu-nara-local-{forward,reverse}` | `route-hanshin-stops`、`route-hanshin-2025-revision`、`route-kintetsu-namba-hanshin-*`、`route-kintetsu-namba-nara-*`、`route-kintetsu-nara-up-*`、`route-kintetsu-higashi-hanazono-*` |
| Osaka Metro | `osaka-metro-midosuji-local-{forward,reverse}`、`osaka-metro-sakaisuji-local-{forward,reverse}`、`osaka-metro-tanimachi-local-{forward,reverse}`、`osaka-metro-yotsubashi-local-{forward,reverse}`、`osaka-metro-chuo-local-{forward,reverse}` | `route-osaka-metro-stops`、`route-metro-*-{timetable,travel}` |
| 京都市营地铁 | `kyoto-subway-karasuma-local-{forward,reverse}`、`kyoto-subway-tozai-local-{forward,reverse}`、`kyoto-subway-karasuma-kintetsu-kyoto-local-{forward,reverse}`、`kyoto-subway-karasuma-kintetsu-nara-express-{forward,reverse}` | `route-kyoto-subway-travel`、`route-kyoto-subway-travel-data`、`route-kyoto-subway-{kokusaikaikan,takeda,rokujizo,uzumasa}`、`route-kintetsu-takeda-down-weekday`、`route-kintetsu-shintanabe-up-*`、`route-kintetsu-nara-up-weekday` |

### 运行时来源

以下 **94 条** 来源均登记 `redistribution: 'no'`，取得日期见表。仓库只保留分钟数、停站事实、产品标签和来源登记。

| `SourceRecord.id` | 发布方 | 取得日期 | URL |
| --- | --- | --- | --- |
| `sk:source:kansai:route-keihan-timetable-forward` | 京阪電気鉄道 | 2026-12-01 | [京阪本線・中之島線・鴨東線 平日上り時刻表](https://www.keihan.co.jp/traffic/time-fare/pdf/time01-1.pdf) |
| `sk:source:kansai:route-keihan-timetable-reverse` | 京阪電気鉄道 | 2026-12-01 | [京阪本線・中之島線・鴨東線 平日下り時刻表](https://www.keihan.co.jp/traffic/time-fare/pdf/time01-2.pdf) |
| `sk:source:kansai:route-kyoto-subway-travel-data` | 京都市交通局 | 2026-12-01 | [地下鉄所要時分 表示データ](https://www2.city.kyoto.lg.jp/kotsu/webguide/js/disp_tika_travel_time.js) |
| `sk:source:kansai:route-kyoto-subway-rokujizo` | 京都市交通局 | 2026-12-01 | [六地蔵駅 太秦天神川方面時刻表](https://www2.city.kyoto.lg.jp/kotsu/tikadia/hyperdia/012300.htm) |
| `sk:source:kansai:route-kyoto-subway-uzumasa` | 京都市交通局 | 2026-12-01 | [太秦天神川駅 六地蔵方面時刻表](https://www2.city.kyoto.lg.jp/kotsu/tikadia/hyperdia/013901.htm) |
| `sk:source:kansai:route-jr-west-stops` | JR西日本 | 2026-11-30 | [JR京都線・JR神戸線・琵琶湖線 停車駅案内](https://www.jr-odekake.net/station/pdf/teisya_03.pdf) |
| `sk:source:kansai:route-jr-west-loop-stops` | JR西日本 | 2026-11-30 | [大阪環状線・JR東西線 停車駅案内](https://www.jr-odekake.net/station/pdf/teisya_02.pdf) |
| `sk:source:kansai:route-jr-west-haruka` | JR西日本 | 2026-11-30 | [特急はるか 2026年春ダイヤ 時刻表](https://www.jr-odekake.net/railroad/train/haruka/pdf/jikokuhyo.pdf) |
| `sk:source:kansai:route-jr-west-haruka-guide` | JR西日本 | 2026-11-30 | [はるか 列車案内](https://www.jr-odekake.net/railroad/train/haruka/) |
| `sk:source:kansai:route-jr-central-stops` | JR東海 | 2026-11-30 | [東海道新幹線の停車駅](https://travel.jr-central.co.jp/plan/tokushu/shinkansen/station/) |
| `sk:source:kansai:route-jr-central-seats` | JR東海 | 2026-11-30 | [東海道新幹線の座席の種類](https://travel.jr-central.co.jp/plan/tokushu/shinkansen/seat/) |
| `sk:source:kansai:route-hankyu-kyoto-stops` | 阪急電鉄 | 2026-11-30 | [阪急京都線 停車駅のご案内](https://www.hankyu.co.jp/station/pdf/map_railway_kyoto.pdf) |
| `sk:source:kansai:route-hankyu-kobe-stops` | 阪急電鉄 | 2026-11-30 | [阪急神戸線 停車駅のご案内](https://www.hankyu.co.jp/station/pdf/map_railway_kobe.pdf) |
| `sk:source:kansai:route-hankyu-takarazuka-stops` | 阪急電鉄 | 2026-11-30 | [阪急宝塚線 停車駅のご案内](https://www.hankyu.co.jp/station/pdf/map_railway_takarazuka.pdf) |
| `sk:source:kansai:route-hankyu-privace` | 阪急電鉄 | 2026-11-30 | [PRiVACE 時刻表・料金](https://www.hankyu.co.jp/privace/info/index.html) |
| `sk:source:kansai:route-keihan-stops` | 京阪電気鉄道 | 2026-11-30 | [About Keihan's Train Lines](https://www.keihan.co.jp/travel/en/trains/about-keihans-train-lines.html) |
| `sk:source:kansai:route-keihan-2026-revision` | 京阪電気鉄道 | 2026-11-30 | [2026年8月22日 京阪線ダイヤ変更](https://www.keihan.co.jp/corporate/info/release/assets/260626_keihan-railway2.pdf) |
| `sk:source:kansai:route-keihan-keishin-stops` | 京阪電気鉄道 | 2026-11-30 | [びわ湖浜大津 方面別時刻表・停車駅](https://www.keihan.co.jp/traffic/station/611/info.html) |
| `sk:source:kansai:route-keihan-premium-car` | 京阪電気鉄道 | 2026-11-30 | [プレミアムカーのご案内](https://www.keihan.co.jp/traffic/premiumcar/about/) |
| `sk:source:kansai:route-kintetsu-stops` | 近畿日本鉄道 | 2026-11-30 | [停車駅のご案内](https://www.kintetsu.co.jp/railway/rosen/stop.pdf?20260121=) |
| `sk:source:kansai:route-kintetsu-express-fares` | 近畿日本鉄道 | 2026-11-30 | [特急券のご案内](https://www.kintetsu.co.jp/gyoumu/Express/A10002.html) |
| `sk:source:kansai:route-kintetsu-hinotori` | 近畿日本鉄道 | 2026-11-30 | [ひのとりについて](https://www.kintetsu.co.jp/senden/hinotori/about/) |
| `sk:source:kansai:route-hanshin-stops` | 阪神電気鉄道 | 2026-11-30 | [停車駅案内図](https://www.hanshin.co.jp/station/pdf/stopstation.pdf) |
| `sk:source:kansai:route-hanshin-2025-revision` | 阪神電気鉄道 | 2026-11-30 | [2025年2月22日にダイヤ改正を実施します](https://www.hanshin.co.jp/press/docs/20241205-toshikoutsu-daiyakaisei.pdf) |
| `sk:source:kansai:route-osaka-metro-stops` | Osaka Metro | 2026-11-30 | [路線図・停車駅](https://subway.osakametro.co.jp/station_guide/) |
| `sk:source:kansai:route-kyoto-subway-travel` | 京都市交通局 | 2026-11-30 | [地下鉄所要時分](https://www2.city.kyoto.lg.jp/kotsu/webguide/ja/tika/travel_time.html) |
| `sk:source:kansai:route-jr-west-osaka-weekday` | JR西日本 | 2026-11-30 | [大阪駅 JR京都線 京都方面 平日時刻表](https://timetable.jr-odekake.net/station-timetable/2796011001?date=20261130) |
| `sk:source:kansai:route-jr-west-osaka-holiday` | JR西日本 | 2026-11-30 | [大阪駅 JR京都線 京都方面 休日時刻表](https://timetable.jr-odekake.net/station-timetable/2796011001?date=20260830) |
| `sk:source:kansai:route-jr-west-kyoto-weekday` | JR西日本 | 2026-11-30 | [京都駅 JR京都線 大阪方面 平日時刻表](https://timetable.jr-odekake.net/station-timetable/2784011001?date=20261127) |
| `sk:source:kansai:route-jr-west-kyoto-holiday` | JR西日本 | 2026-11-30 | [京都駅 JR京都線 大阪方面 休日時刻表](https://timetable.jr-odekake.net/station-timetable/2784011001?date=20261129) |
| `sk:source:kansai:route-hankyu-umeda-weekday` | 阪急電鉄 | 2026-11-30 | [大阪梅田駅 京都線 平日時刻表](https://www.hankyu.co.jp/station/html/HK-01_ky_2_w.html) |
| `sk:source:kansai:route-hankyu-umeda-holiday` | 阪急電鉄 | 2026-11-30 | [大阪梅田駅 京都線 土曜・休日時刻表](https://www.hankyu.co.jp/station/html/HK-01_ky_2_h.html) |
| `sk:source:kansai:route-hankyu-kawaramachi-weekday` | 阪急電鉄 | 2026-11-30 | [京都河原町駅 平日時刻表](https://www.hankyu.co.jp/station/html/HK-86_ky_1_w.html) |
| `sk:source:kansai:route-hankyu-kawaramachi-holiday` | 阪急電鉄 | 2026-11-30 | [京都河原町駅 土曜・休日時刻表](https://www.hankyu.co.jp/station/html/HK-86_ky_1_h.html) |
| `sk:source:kansai:route-kyoto-subway-kokusaikaikan` | 京都市交通局 | 2026-11-30 | [国際会館駅 竹田方面時刻表](https://www2.city.kyoto.lg.jp/kotsu/tikadia/hyperdia/021100.htm) |
| `sk:source:kansai:route-kyoto-subway-takeda` | 京都市交通局 | 2026-11-30 | [竹田駅 国際会館方面時刻表](https://www2.city.kyoto.lg.jp/kotsu/tikadia/hyperdia/022501.htm) |
| `sk:source:kansai:route-metro-midosuji-forward-timetable` | Osaka Metro | 2026-12-01 | [江坂 時刻表](https://kensaku.osakametro.co.jp/timetable/subway/dia/station/25850/1019/1) |
| `sk:source:kansai:route-metro-midosuji-forward-travel` | Osaka Metro | 2026-12-01 | [midosuji 乗降位置案内 所要時分](https://subway.osakametro.co.jp/station_guide/library/joukouichi/m_nakamozu.png) |
| `sk:source:kansai:route-metro-midosuji-reverse-timetable` | Osaka Metro | 2026-12-01 | [なかもず 時刻表](https://kensaku.osakametro.co.jp/timetable/subway/dia/station/26088/1019/2) |
| `sk:source:kansai:route-metro-midosuji-reverse-travel` | Osaka Metro | 2026-12-01 | [midosuji 乗降位置案内 所要時分](https://subway.osakametro.co.jp/station_guide/library/joukouichi/m_minohkayano.png) |
| `sk:source:kansai:route-metro-sakaisuji-forward-timetable` | Osaka Metro | 2026-12-01 | [天神橋筋六丁目 時刻表](https://kensaku.osakametro.co.jp/timetable/subway/dia/station/26061/1024/1) |
| `sk:source:kansai:route-metro-sakaisuji-forward-travel` | Osaka Metro | 2026-12-01 | [sakaisuji 乗降位置案内 所要時分](https://subway.osakametro.co.jp/station_guide/library/joukouichi/k_tengachaya.png) |
| `sk:source:kansai:route-metro-sakaisuji-reverse-timetable` | Osaka Metro | 2026-12-01 | [天下茶屋 時刻表](https://kensaku.osakametro.co.jp/timetable/subway/dia/station/26059/1024/2) |
| `sk:source:kansai:route-metro-sakaisuji-reverse-travel` | Osaka Metro | 2026-12-01 | [sakaisuji 乗降位置案内 所要時分](https://subway.osakametro.co.jp/station_guide/library/joukouichi/k_tenjinbashisuji.png) |
| `sk:source:kansai:route-metro-tanimachi-forward-timetable` | Osaka Metro | 2026-12-01 | [大日 時刻表](https://kensaku.osakametro.co.jp/timetable/subway/dia/station/26040/1020/1) |
| `sk:source:kansai:route-metro-tanimachi-forward-travel` | Osaka Metro | 2026-12-01 | [tanimachi 乗降位置案内 所要時分](https://subway.osakametro.co.jp/station_guide/library/joukouichi/t_yaominami_5.gif) |
| `sk:source:kansai:route-metro-tanimachi-reverse-timetable` | Osaka Metro | 2026-12-01 | [八尾南 時刻表](https://kensaku.osakametro.co.jp/timetable/subway/dia/station/26227/1020/2) |
| `sk:source:kansai:route-metro-tanimachi-reverse-travel` | Osaka Metro | 2026-12-01 | [tanimachi 乗降位置案内 所要時分](https://subway.osakametro.co.jp/station_guide/library/joukouichi/t_dainichi_3.gif) |
| `sk:source:kansai:route-metro-yotsubashi-forward-timetable` | Osaka Metro | 2026-12-01 | [西梅田 時刻表](https://kensaku.osakametro.co.jp/timetable/subway/dia/station/26102/1021/1) |
| `sk:source:kansai:route-metro-yotsubashi-forward-travel` | Osaka Metro | 2026-12-01 | [yotsubashi 乗降位置案内 所要時分](https://subway.osakametro.co.jp/station_guide/library/joukouichi/y_suminoekoen_2.png) |
| `sk:source:kansai:route-metro-yotsubashi-reverse-timetable` | Osaka Metro | 2026-12-01 | [住之江公園 時刻表](https://kensaku.osakametro.co.jp/timetable/subway/dia/station/25990/1021/2) |
| `sk:source:kansai:route-metro-yotsubashi-reverse-travel` | Osaka Metro | 2026-12-01 | [yotsubashi 乗降位置案内 所要時分](https://subway.osakametro.co.jp/station_guide/library/joukouichi/y_nishiumeda_2.png) |
| `sk:source:kansai:route-metro-chuo-forward-timetable` | Osaka Metro | 2026-12-01 | [コスモスクエア 時刻表](https://kensaku.osakametro.co.jp/timetable/subway/dia/station/29217/1022/1) |
| `sk:source:kansai:route-metro-chuo-forward-travel` | Osaka Metro | 2026-12-01 | [chuo 乗降位置案内 所要時分](https://subway.osakametro.co.jp/station_guide/library/joukouichi/c_nagata.png) |
| `sk:source:kansai:route-metro-chuo-reverse-timetable` | Osaka Metro | 2026-12-01 | [長田 時刻表](https://kensaku.osakametro.co.jp/timetable/subway/dia/station/26093/1022/2) |
| `sk:source:kansai:route-metro-chuo-reverse-travel` | Osaka Metro | 2026-12-01 | [chuo 乗降位置案内 所要時分](https://subway.osakametro.co.jp/station_guide/library/joukouichi/c_yumeshima.png) |
| `sk:source:kansai:route-kintetsu-meihan-timetable` | 近畿日本鉄道 | 2026-12-01 | [名阪特急の時刻表](https://www.kintetsu.co.jp/railway/Dia/pdf/A_osakanamba_nagoya.pdf) |
| `sk:source:kansai:route-jr-west-haruka-forward-sample` | JR西日本 | 2026-12-01 | [特急はるか 京都・新大阪間 日中列車 時刻詳細](https://timetable.jr-odekake.net/train-timetable/256961?date=20261007) |
| `sk:source:kansai:route-jr-west-haruka-reverse-sample` | JR西日本 | 2026-12-01 | [特急はるか 新大阪・京都間 日中列車 時刻詳細](https://timetable.jr-odekake.net/train-timetable/257201?date=20261006) |
| `sk:source:kansai:route-jr-west-rapid-reverse-sample` | JR西日本 | 2026-12-01 | [快速 姫路発野洲行（758T）時刻詳細](https://timetable.jr-odekake.net/train-timetable/322271?date=20261130) |
| `sk:source:kansai:route-hankyu-kitasenri-weekday` | 阪急電鉄 | 2026-12-01 | [北千里駅 千里線 天下茶屋・大阪梅田方面 平日時刻表](https://www.hankyu.co.jp/station/html/HK-95_se_1_w.html) |
| `sk:source:kansai:route-hankyu-kitasenri-holiday` | 阪急電鉄 | 2026-12-01 | [北千里駅 千里線 天下茶屋・大阪梅田方面 土曜・休日時刻表](https://www.hankyu.co.jp/station/html/HK-95_se_1_h.html) |
| `sk:source:kansai:route-hankyu-takatsuki-weekday` | 阪急電鉄 | 2026-12-01 | [高槻市駅 京都線 大阪梅田方面 平日時刻表](https://www.hankyu.co.jp/station/html/HK-72_ky_1_w.html) |
| `sk:source:kansai:route-hankyu-takatsuki-holiday` | 阪急電鉄 | 2026-12-01 | [高槻市駅 京都線 大阪梅田方面 土曜・休日時刻表](https://www.hankyu.co.jp/station/html/HK-72_ky_1_h.html) |
| `sk:source:kansai:route-hankyu-awaji-senri-reverse-weekday` | 阪急電鉄 | 2026-12-01 | [淡路駅 千里線 北千里方面 平日時刻表](https://www.hankyu.co.jp/station/html/HK-63_se_2_w.html) |
| `sk:source:kansai:route-hankyu-awaji-kyoto-reverse-weekday` | 阪急電鉄 | 2026-12-01 | [淡路駅 京都線 京都河原町方面 平日時刻表](https://www.hankyu.co.jp/station/html/HK-63_ky_2_w.html) |
| `sk:source:kansai:route-hankyu-awaji-kyoto-reverse-holiday` | 阪急電鉄 | 2026-12-01 | [淡路駅 京都線 京都河原町方面 土曜・休日時刻表](https://www.hankyu.co.jp/station/html/HK-63_ky_2_h.html) |
| `sk:source:kansai:route-hankyu-umeda-kobe-weekday` | 阪急電鉄 | 2026-12-01 | [大阪梅田駅 神戸線 平日時刻表](https://www.hankyu.co.jp/station/html/HK-01_ko_2_w.html) |
| `sk:source:kansai:route-hankyu-umeda-kobe-holiday` | 阪急電鉄 | 2026-12-01 | [大阪梅田駅 神戸線 土曜・休日時刻表](https://www.hankyu.co.jp/station/html/HK-01_ko_2_h.html) |
| `sk:source:kansai:route-hankyu-sannomiya-weekday` | 阪急電鉄 | 2026-12-01 | [神戸三宮駅 神戸線 大阪梅田方面 平日時刻表](https://www.hankyu.co.jp/station/html/HK-16_ko_1_w.html) |
| `sk:source:kansai:route-hankyu-sannomiya-holiday` | 阪急電鉄 | 2026-12-01 | [神戸三宮駅 神戸線 大阪梅田方面 土曜・休日時刻表](https://www.hankyu.co.jp/station/html/HK-16_ko_1_h.html) |
| `sk:source:kansai:route-hankyu-umeda-takarazuka-weekday` | 阪急電鉄 | 2026-12-01 | [大阪梅田駅 宝塚線 平日時刻表](https://www.hankyu.co.jp/station/html/HK-01_ta_2_w.html) |
| `sk:source:kansai:route-hankyu-umeda-takarazuka-holiday` | 阪急電鉄 | 2026-12-01 | [大阪梅田駅 宝塚線 土曜・休日時刻表](https://www.hankyu.co.jp/station/html/HK-01_ta_2_h.html) |
| `sk:source:kansai:route-hankyu-juso-takarazuka-weekday` | 阪急電鉄 | 2026-12-01 | [十三駅 宝塚線 大阪梅田方面 平日時刻表](https://www.hankyu.co.jp/station/html/HK-03_ta_1_w.html) |
| `sk:source:kansai:route-hankyu-juso-takarazuka-holiday` | 阪急電鉄 | 2026-12-01 | [十三駅 宝塚線 大阪梅田方面 土曜・休日時刻表](https://www.hankyu.co.jp/station/html/HK-03_ta_1_h.html) |
| `sk:source:kansai:route-kyoto-subway-misasagi-hamaotsu` | 京都市交通局 | 2026-12-01 | [御陵駅 びわ湖浜大津・六地蔵方面時刻表](https://www2.city.kyoto.lg.jp/kotsu/tikadia/hyperdia/013001.htm) |
| `sk:source:kansai:route-kyoto-subway-misasagi-uzumasa` | 京都市交通局 | 2026-12-01 | [御陵駅 太秦天神川方面時刻表](https://www2.city.kyoto.lg.jp/kotsu/tikadia/hyperdia/013000.htm) |
| `sk:source:kansai:route-kintetsu-namba-hanshin-weekday` | 近畿日本鉄道 | 2026-12-01 | [大阪難波駅 神戸三宮（阪神）方面 平日時刻表](https://eki.kintetsu.co.jp/norikae/T5?USR=PC&slCode=350-0&d=2&dw=0) |
| `sk:source:kansai:route-kintetsu-namba-hanshin-holiday` | 近畿日本鉄道 | 2026-12-01 | [大阪難波駅 神戸三宮（阪神）方面 土休日時刻表](https://eki.kintetsu.co.jp/norikae/T5?USR=PC&slCode=350-0&d=2&dw=1) |
| `sk:source:kansai:route-kintetsu-namba-nara-weekday` | 近畿日本鉄道 | 2026-12-01 | [大阪難波駅 近鉄奈良・名古屋方面 平日時刻表](https://eki.kintetsu.co.jp/norikae/T5?USR=PC&slCode=350-0&d=1&dw=0) |
| `sk:source:kansai:route-kintetsu-namba-nara-holiday` | 近畿日本鉄道 | 2026-12-01 | [大阪難波駅 近鉄奈良・名古屋方面 土休日時刻表](https://eki.kintetsu.co.jp/norikae/T5?USR=PC&slCode=350-0&d=1&dw=1) |
| `sk:source:kansai:route-kintetsu-higashi-hanazono-weekday` | 近畿日本鉄道 | 2026-12-01 | [東花園駅 大阪難波・尼崎方面 平日時刻表](https://eki.kintetsu.co.jp/norikae/T5?USR=PC&slCode=350-11&d=1&dw=0) |
| `sk:source:kansai:route-kintetsu-higashi-hanazono-holiday` | 近畿日本鉄道 | 2026-12-01 | [東花園駅 大阪難波・尼崎方面 土休日時刻表](https://eki.kintetsu.co.jp/norikae/T5?USR=PC&slCode=350-11&d=1&dw=1) |
| `sk:source:kansai:route-kintetsu-nara-up-weekday` | 近畿日本鉄道 | 2026-12-01 | [近鉄奈良駅 大阪難波・神戸三宮・京都・国際会館方面 平日時刻表](https://eki.kintetsu.co.jp/norikae/T5?USR=PC&slCode=350-23&d=1&dw=0) |
| `sk:source:kansai:route-kintetsu-nara-up-holiday` | 近畿日本鉄道 | 2026-12-01 | [近鉄奈良駅 大阪難波・神戸三宮・京都・国際会館方面 土休日時刻表](https://eki.kintetsu.co.jp/norikae/T5?USR=PC&slCode=350-23&d=1&dw=1) |
| `sk:source:kansai:route-kintetsu-kyoto-down-weekday` | 近畿日本鉄道 | 2026-12-01 | [京都駅 近鉄奈良・橿原神宮前方面 平日時刻表](https://eki.kintetsu.co.jp/norikae/T5?USR=PC&slCode=360-0&d=1&dw=0) |
| `sk:source:kansai:route-kintetsu-kyoto-down-holiday` | 近畿日本鉄道 | 2026-12-01 | [京都駅 近鉄奈良・橿原神宮前方面 土休日時刻表](https://eki.kintetsu.co.jp/norikae/T5?USR=PC&slCode=360-0&d=1&dw=1) |
| `sk:source:kansai:route-kintetsu-takeda-down-weekday` | 近畿日本鉄道 | 2026-12-01 | [竹田駅 近鉄奈良方面 平日時刻表](https://eki.kintetsu.co.jp/norikae/T5?USR=PC&slCode=360-4&d=2&dw=0) |
| `sk:source:kansai:route-kintetsu-shintanabe-up-weekday` | 近畿日本鉄道 | 2026-12-01 | [新田辺駅 京都・国際会館方面 平日時刻表](https://eki.kintetsu.co.jp/norikae/T5?USR=PC&slCode=360-15&d=1&dw=0) |
| `sk:source:kansai:route-kintetsu-shintanabe-up-holiday` | 近畿日本鉄道 | 2026-12-01 | [新田辺駅 京都・国際会館方面 土休日時刻表](https://eki.kintetsu.co.jp/norikae/T5?USR=PC&slCode=360-15&d=1&dw=1) |
| `sk:source:kansai:route-kintetsu-saidaiji-kyoto-weekday` | 近畿日本鉄道 | 2026-12-01 | [大和西大寺駅 京都・国際会館方面 平日時刻表](https://eki.kintetsu.co.jp/norikae/T5?USR=PC&slCode=360-25&d=1&dw=0) |
| `sk:source:kansai:route-kintetsu-saidaiji-kyoto-holiday` | 近畿日本鉄道 | 2026-12-01 | [大和西大寺駅 京都・国際会館方面 土休日時刻表](https://eki.kintetsu.co.jp/norikae/T5?USR=PC&slCode=360-25&d=1&dw=1) |
| `sk:source:kansai:route-kintetsu-nagoya-namba-weekday` | 近畿日本鉄道 | 2026-12-01 | [近鉄名古屋駅 大阪難波方面 平日時刻表](https://eki.kintetsu.co.jp/norikae/T5?USR=PC&slCode=413-1&d=1&dw=0) |
| `sk:source:kansai:route-kintetsu-nagoya-namba-holiday` | 近畿日本鉄道 | 2026-12-01 | [近鉄名古屋駅 大阪難波方面 土休日時刻表](https://eki.kintetsu.co.jp/norikae/T5?USR=PC&slCode=413-1&d=1&dw=1) |

## Contract Requests

四组现实直通已按集成裁定（`2b84658`，规范 §3.1、Phase 2 README §6.9）在数据包侧全部落库：保留 `kansaiTrackGraph` 相邻两个运营商边界站 ID，在 `ServicePattern` 中引用既有 `throughServiceId`，并在 `ServiceFrequency.stopOffsets` 对边界两站使用严格相等的 `StopOffset`。当前集成基线 `origin/integration/phase-2@5cbb642` 尚未合入 `P2-S1` M4（`route-engine` 直通边界交接实现），因此同一乘车段、不计换乘及运价按运营商分段的真实端到端路由验证须待 `P2-S1` M4 合入后补验。

| 既有直通 ID（省略 `sk:through:kansai:`） | 边界站对（省略 `sk:station:kansai:`） | 一手资料 |
| --- | --- | --- |
| `hankyu-kyoto-senri-osaka-metro-sakaisuji` | `hankyu-tenjimbashisuji-rokuchome` ↔ `osaka-metro-tenjimbashisuji-rokuchome` | [阪急京都河原町土休时刻](https://www.hankyu.co.jp/station/html/HK-86_ky_1_h.html) · [天下茶屋发时刻](https://kensaku.osakametro.co.jp/timetable/subway/dia/station/26059/1024/2) |
| `kintetsu-kyoto-kyoto-subway-karasuma` | `kintetsu-takeda` ↔ `kyoto-subway-takeda` | [京都市所要时分][kyoto-subway-travel-time] · [两线停站][kintetsu-timetable-index] |
| `keihan-keishin-kyoto-subway-tozai` | `keihan-misasagi` ↔ `kyoto-subway-misasagi` | [京都市东西线站表](https://www2.city.kyoto.lg.jp/kotsu/tikadia/hyperdia/line01.htm) · [京阪びわ湖浜大津](https://www.keihan.co.jp/traffic/station/611/info.html) |
| `hanshin-namba-kintetsu-nara` | `hanshin-osaka-namba` ↔ `kintetsu-osaka-namba` | [阪神停站图](https://www.hanshin.co.jp/station/pdf/stopstation.pdf) · [近铁停站图](https://www.kintetsu.co.jp/railway/rosen/stop.pdf?20260121=) |

此前路由器接入探针发现的两类路径歧义保持记录：大阪环状线每个相邻停站对均连通，搜索会因为另一侧环路而拒绝选择；阪神快速急行在尼崎与西九条间经过大物，阪神本线与なんば线在尼崎—大物间的平行区段使搜索判为歧义，需由路由器选择有序轨道路径。

### 实际验证

- `pnpm install --offline --frozen-lockfile`：退出 `0`，`pnpm-lock.yaml` 无变化。
- `pnpm --filter @senkiro/data-kansai test`：通过，**7 个文件、53 项测试**（含 `kansai-route.test.ts` 5 项：频率契约、98 个服务模式相邻站物理连通与 4 组直通边界等值检验、3 商圈成员、CR-01、ODbL 隔离与索引校验）。
- `pnpm --filter @senkiro/data-pipeline test`：通过，**3 个文件、8 项测试**。
- `pnpm --filter @senkiro/data-kansai data:build`：退出 `0`。**16 个既有生成物**（13 个 TypeScript 文件 + 3 个 PMTiles 文件）构建前后 SHA-256 校验 **`0 / 16` 差异**，生成目录与 tiles 的 `git diff --exit-code` 返回 `0`。
- `pnpm check`、`pnpm build`、`pnpm test`：均退出 `0`（`biome check --error-on-warnings .` 检查 419 个文件 0 错误；Turborepo 分别报告 **11 / 11**、**11 / 11**、**19 / 19** 个成功任务；`@senkiro/web` 测试 11 个文件、161 项通过）。

### 后续衔接（M2 合入后）

M2 数据、四组跨运营商直通边界、频率补充核实与报告均已完成并可合入（`READY_FOR_MERGE (M2)`）。待 `P2-S1` M4 合入 `integration/phase-2` 后，使用 `route-engine` 复验四组直通的单乘车段、零换乘与按运营商分段计价；随后按主控安排推进 **M3**（三语站名与 Phase 1 遗留收口）。

## M1 · 营业キロ交接

- [x] M0 · 来源盘点与主控确认。
- [x] M1 · 已核实营业キロ、来源登记、残留清单和验证。
- [x] M2 · 服务模式、四组直通、发车间隔、商圈与路由子路径（`READY_FOR_MERGE (M2)`，`b56f4fa`）。
- [x] M3 · 站名三语、Phase 1 遗留收口与直通联调（`READY_FOR_MERGE (M3)`）。

### 覆盖与取数

覆盖集共有 **359 个区段**，填充 **315 / 359**，残留 **44** 个 `null`。覆盖集外 549 个区段为 `null`。本里程碑登记 15 条运行时 `SourceRecord`。本次新增服务模式、`ServiceFrequency`、补齐三语站名均为 0。

里程 overlay 由关西包加载，已填区段标记 `distanceNature: 'manual-verified'`，并在原有 `provenance.sourceIds` 上追加来源。区段、站点和线路沿用原有 `SkId`。既有公开出口与 `RegionalAtlasBundle` 形状保持一致。

- JR 西日本 58 个相邻站对在官网「マイ・ダイヤ」逐条查询。查询日 2026-11-30，出发条件为日本当地 21:22，起讫条件为 overlay 中各行和上一行的站名，逐条核对选中的 JR 车站与结果的 `JR営業キロ`。桂川、山崎、京橋、住吉、野田、福島等同名候选核对所属府县。沿线端点与区段统计、京阪神输送图和官方运价手册对账。[マイ・ダイヤ](https://www.jr-odekake.net/railroad/mydia/) · [JR 区段统计][jr-west-operating-km] · [JR 神户线端点][jr-west-kobe-km] · [JR 环状线端点][jr-west-kinki-transport-2023]
- 京都—新大阪新干线为 **39.0 km**。该区间的营业キロ按 JR 东海旅客营业规则第 16 条采用 JR 西日本在来线京都—新大阪公布值，区段溯源同时登记这两条依据。[JR 东海规则][jr-central-line-rules] · [JR 西日本站对][jr-west-kyoto-shinosaka-km]
- 阪急大阪梅田—中津—十三按官方的 0.9 km、1.5 km 填写。阪急京都线现有大阪梅田—十三边用公布的 2.4 km，原线路归属照旧。近铁大阪上本町—布施纳入 `kintetsu-osaka` 覆盖，三段合计 4.1 km。[阪急营业キロ表][hankyu-operating-km] · [近铁营业キロ表][kintetsu-operating-km]
- 京阪使用同线官方累计值的相邻差，近铁和阪神使用营业规则的站对表。京都两线采用市交通局公开 XLSX 的相邻站距，按 CC BY 4.0 登记 `redistribution: 'yes'`、许可链接和归属文字。[京阪営業キロ程][keihan-operating-km] · [近铁营业キロ表][kintetsu-operating-km] · [阪神营业キロ表][hanshin-operating-km] · [京都距离表][kyoto-subway-operating-km]
- はるか沿既有 JR 京都线覆盖京都—新大阪。新大阪—大阪うめきた地下站经梅田货物线缺现有物理边，登记为覆盖边界。中央线范围为コスモスクエア—长田，梦洲延伸不在 KSJ N02-24 生成图，两处均不计入 359 个区段的分母。[はるか指南][jr-west-haruka-guide] · [うめきた开业][jr-west-umekita-access] · [中央线端点][osaka-metro-chuo-service] · [梦洲延伸][osaka-metro-chuo-extension]

| 线路 ID 后缀 | 填充 / 覆盖区段 | 官方端点营业キロ（km） |
| --- | ---: | --- |
| `jr-west-kyoto` | 16 / 16 | 42.8 |
| `jr-west-kobe` | 14 / 14 | 30.6 |
| `jr-west-biwako` | 1 / 1 | 5.5 |
| `jr-west-loop` | 19 / 19 | 21.7 |
| `jr-west-tozai` | 8 / 8 | 12.5 |
| `jr-west-tokaido-express` | 0 / 0 | 京都—新大阪沿 JR 京都线 39.0 |
| `jr-central-tokaido-shinkansen` | 1 / 1 | 39.0 |
| `hankyu-kyoto` | 27 / 27 | 47.7 |
| `hankyu-senri` | 10 / 10 | 13.6 |
| `hankyu-kobe` | 15 / 15 | 32.3 |
| `hankyu-takarazuka` | 2 / 2 | 2.4 |
| `keihan-main` | 39 / 39 | 49.3 |
| `keihan-oto` | 2 / 2 | 2.3 |
| `keihan-nakanoshima` | 4 / 4 | 3.0 |
| `keihan-keishin` | 6 / 6 | 7.5 |
| `kintetsu-kyoto` | 25 / 25 | 34.6 |
| `kintetsu-nara` | 18 / 18 | 26.7 |
| `kintetsu-namba` | 2 / 2 | 2.0 |
| `kintetsu-osaka` | 3 / 3 | 4.1 |
| `hanshin-main` | 31 / 31 | 31.2 |
| `hanshin-namba` | 10 / 10 | 10.1 |
| `osaka-metro-midosuji` | 19 / 19 | 24.5 |
| `osaka-metro-sakaisuji` | 0 / 9 | 8.5（站对表未通过累加核验） |
| `osaka-metro-tanimachi` | 0 / 25 | 28.1（站对表未通过累加核验） |
| `osaka-metro-yotsubashi` | 0 / 10 | 11.4（站对表未通过累加核验） |
| `osaka-metro-chuo` | 13 / 13 | 17.9 |
| `kyoto-subway-karasuma` | 14 / 14 | 13.7 |
| `kyoto-subway-tozai` | 16 / 16 | 17.5 |

### 残留 `null` 清单

Osaka Metro 的旅客营业规则别表 2 公布了相邻站对的运价计算キロ。御堂筋线和中央线沿线累加分别为 24.5 km 和 17.9 km，可用。谷町线累加 **28.3 km**，有价证券报告营业キロ **28.1 km**。四桥线为 **11.8 km / 11.4 km**，堺筋线为 **8.1 km / 8.5 km**。已核对运营商安全报告、有价证券报告、运价检索说明和国交省线路资料。可取得的资料未给出能解决差异的独立站间营业キロ表。按 §4.3 裁定，以下三组共 44 个区段保留 `null`，交主控验收。单测按区段 ID 断言清单与实际完全一致。[运价计算キロ表][osaka-metro-fare-km] · [运营商有价证券报告](https://disclosure2dl.edinet-fsa.go.jp/searchdocument/pdf/S100YMEB.pdf) · [运营商安全报告](https://www.osakametro.co.jp/safety/library/anzenhoukokusho/2021/2021_anzenhoukokusho_all2.pdf) · [国交省资料](https://www.mlit.go.jp/common/001750981.pdf) · [官方查询说明][osaka-metro-journey-search]

#### `osaka-metro-tanimachi`（25 个）

| 现有站对 | `TrackSegment.id` |
| --- | --- |
| 大日 — 守口 | `sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-006835-osaka-metro-ksj-006883` |
| 守口 — 太子橋今市 | `sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-006883-osaka-metro-ksj-006922` |
| 太子橋今市 — 千林大宮 | `sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-006922-osaka-metro-ksj-006952` |
| 千林大宮 — 関目高殿 | `sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-006952-osaka-metro-ksj-007002` |
| 関目高殿 — 野江内代 | `sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007002-osaka-metro-ksj-007030` |
| 野江内代 — 都島 | `sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007030-osaka-metro-ksj-007032` |
| 天神橋筋六丁目（地下鉄） — 都島 | `sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-tenjimbashisuji-rokuchome-osaka-metro-ksj-007032` |
| 天神橋筋六丁目（地下鉄） — 中崎町 | `sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-tenjimbashisuji-rokuchome-osaka-metro-ksj-007040` |
| 中崎町 — 東梅田 | `sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007040-osaka-metro-higashiumeda` |
| 東梅田 — 南森町 | `sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-higashiumeda-osaka-metro-ksj-007087` |
| 南森町 — 天満橋 | `sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007087-osaka-metro-ksj-007148` |
| 天満橋 — 谷町四丁目 | `sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007148-osaka-metro-ksj-007194` |
| 谷町四丁目 — 谷町六丁目 | `sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007194-osaka-metro-ksj-007245` |
| 谷町六丁目 — 谷町九丁目 | `sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007245-osaka-metro-ksj-007306` |
| 谷町九丁目 — 四天王寺前夕陽ヶ丘 | `sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007306-osaka-metro-ksj-007382` |
| 四天王寺前夕陽ヶ丘 — 天王寺（地下鉄） | `sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007382-osaka-metro-tennoji` |
| 天王寺（地下鉄） — 阿倍野 | `sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-tennoji-osaka-metro-ksj-007460` |
| 阿倍野 — 文の里 | `sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007460-osaka-metro-ksj-007486` |
| 文の里 — 田辺 | `sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007486-osaka-metro-ksj-007519` |
| 田辺 — 駒川中野 | `sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007519-osaka-metro-ksj-007543` |
| 駒川中野 — 平野 | `sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007543-osaka-metro-ksj-007546` |
| 平野 — 喜連瓜破 | `sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007546-osaka-metro-ksj-007581` |
| 喜連瓜破 — 出戸 | `sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007581-osaka-metro-ksj-007582` |
| 出戸 — 長原 | `sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007582-osaka-metro-ksj-007594` |
| 長原 — 八尾南 | `sk:segment:kansai:osaka-metro-tanimachi-osaka-metro-ksj-007594-osaka-metro-ksj-007618` |

#### `osaka-metro-yotsubashi`（10 个）

| 现有站对 | `TrackSegment.id` |
| --- | --- |
| 西梅田 — 肥後橋 | `sk:segment:kansai:osaka-metro-yotsubashi-osaka-metro-nishiumeda-osaka-metro-ksj-007143` |
| 肥後橋 — 本町 | `sk:segment:kansai:osaka-metro-yotsubashi-osaka-metro-ksj-007143-osaka-metro-ksj-007195` |
| 本町 — 四ツ橋 | `sk:segment:kansai:osaka-metro-yotsubashi-osaka-metro-ksj-007195-osaka-metro-ksj-007268` |
| 四ツ橋 — なんば（Osaka Metro） | `sk:segment:kansai:osaka-metro-yotsubashi-osaka-metro-ksj-007268-osaka-metro-namba` |
| なんば（Osaka Metro） — 大国町 | `sk:segment:kansai:osaka-metro-yotsubashi-osaka-metro-namba-osaka-metro-ksj-007395` |
| 大国町 — 花園町 | `sk:segment:kansai:osaka-metro-yotsubashi-osaka-metro-ksj-007395-osaka-metro-ksj-007454` |
| 花園町 — 岸里 | `sk:segment:kansai:osaka-metro-yotsubashi-osaka-metro-ksj-007454-osaka-metro-ksj-007493` |
| 岸里 — 玉出 | `sk:segment:kansai:osaka-metro-yotsubashi-osaka-metro-ksj-007493-osaka-metro-ksj-007533` |
| 玉出 — 北加賀屋 | `sk:segment:kansai:osaka-metro-yotsubashi-osaka-metro-ksj-007533-osaka-metro-ksj-007544` |
| 北加賀屋 — 住之江公園 | `sk:segment:kansai:osaka-metro-yotsubashi-osaka-metro-ksj-007544-osaka-metro-ksj-007580` |

#### `osaka-metro-sakaisuji`（9 个）

| 现有站对 | `TrackSegment.id` |
| --- | --- |
| 天神橋筋六丁目（地下鉄） — 扇町 | `sk:segment:kansai:osaka-metro-sakaisuji-osaka-metro-tenjimbashisuji-rokuchome-osaka-metro-ksj-007061` |
| 扇町 — 南森町 | `sk:segment:kansai:osaka-metro-sakaisuji-osaka-metro-ksj-007061-osaka-metro-ksj-007087` |
| 南森町 — 北浜 | `sk:segment:kansai:osaka-metro-sakaisuji-osaka-metro-ksj-007087-osaka-metro-ksj-007141` |
| 北浜 — 堺筋本町 | `sk:segment:kansai:osaka-metro-sakaisuji-osaka-metro-ksj-007141-osaka-metro-ksj-007190` |
| 堺筋本町 — 長堀橋 | `sk:segment:kansai:osaka-metro-sakaisuji-osaka-metro-ksj-007190-osaka-metro-ksj-007254` |
| 長堀橋 — 日本橋 | `sk:segment:kansai:osaka-metro-sakaisuji-osaka-metro-ksj-007254-osaka-metro-ksj-007312` |
| 日本橋 — 恵美須町 | `sk:segment:kansai:osaka-metro-sakaisuji-osaka-metro-ksj-007312-osaka-metro-ksj-007399` |
| 恵美須町 — 動物園前 | `sk:segment:kansai:osaka-metro-sakaisuji-osaka-metro-ksj-007399-osaka-metro-ksj-007430` |
| 動物園前 — 天下茶屋 | `sk:segment:kansai:osaka-metro-sakaisuji-osaka-metro-ksj-007430-osaka-metro-ksj-007483` |

### 新增运行时来源

| `SourceRecord.id` | 发布方 | 取得日期 | `redistribution` | 一手来源 |
| --- | --- | --- | --- | --- |
| `sk:source:jp:jr-west-mydia-operating-km` | JR西日本 | 2026-11-30 | `no` | [マイ・ダイヤ（時刻・運賃検索）](https://www.jr-odekake.net/railroad/mydia/) |
| `sk:source:jp:jr-west-operating-km` | JR西日本 | 2026-11-30 | `no` | [データで見るJR西日本2025：区間平均通過人員](https://www.westjr.co.jp/company/info/issue/data/pdf/data2025_08.pdf) |
| `sk:source:jp:jr-west-kobe-km` | JR西日本 | 2026-11-30 | `no` | [JR西日本 きっぷのルール 2026年12月号](https://www.jr-odekake.net/ticket/guide/ebook/pages/pageindices/index15.html) |
| `sk:source:jp:jr-west-kinki-transport-2023` | JR西日本 | 2026-11-30 | `no` | [データで見るJR西日本2023：京阪神近郊の輸送](https://www.westjr.co.jp/company/info/issue/data/pdf/data2023.pdf) |
| `sk:source:jp:jr-west-kyoto-shinosaka-km` | JR西日本 | 2026-11-30 | `no` | [J-WESTチケットレス 設定区間・おねだん](https://tickets.jr-odekake.net/shohindb/view/consumer/tokutoku/download.html?fileId=20251016182529564&newwindow=true) |
| `sk:source:jp:jr-central-line-rules` | JR東海 | 2026-11-30 | `no` | [旅客営業規則 第16条](https://railway.jr-central.co.jp/ticket-rule/cjr-regulation/_pdf/000044970.pdf) |
| `sk:source:jp:hankyu-operating-km` | 阪急電鉄 | 2026-11-30 | `no` | [旅客営業規則 別表第1号 営業キロ程表](https://www.hankyu.co.jp/traveler/01_ryoryaku.pdf) |
| `sk:source:jp:keihan-operating-km` | 京阪電気鉄道 | 2026-11-30 | `no` | [営業キロ程](https://www.keihan.co.jp/traffic/ticket/information/kirotei.html) |
| `sk:source:jp:kintetsu-operating-km` | 近畿日本鉄道 | 2026-11-30 | `no` | [旅客運賃表・営業キロ程表 旅客営業規則別表第3号](https://www.kintetsu.co.jp/gyoumu/kippu/pdf/kirotei_20260314.pdf) |
| `sk:source:jp:hanshin-operating-km` | 阪神電気鉄道 | 2026-11-30 | `no` | [阪神線 旅客営業規則 別表1号 営業キロ程表](https://www.hanshin.co.jp/ticket/yakkan/pdf/hanshin-passenger.pdf) |
| `sk:source:jp:osaka-metro-fare-km` | Osaka Metro | 2026-11-30 | `no` | [旅客営業規則 別表2 運賃計算キロ程表](https://subway.osakametro.co.jp/guide/libray/unsoyakan/20250119_ryokakueigyoukisoku_bessi.pdf) |
| `sk:source:jp:osaka-metro-operating-totals-2026` | 大阪市高速電気軌道 | 2026-11-30 | `no` | [有価証券報告書 第9期 鉄道事業の設備](https://disclosure2dl.edinet-fsa.go.jp/searchdocument/pdf/S100YMEB.pdf) |
| `sk:source:jp:osaka-metro-chuo-service` | Osaka Metro | 2026-11-30 | `no` | [中央線のダイヤ改正について](https://subway.osakametro.co.jp/news/news_release/20241213_chuo_line_dia.php) |
| `sk:source:kyoto:kyoto-subway-white-paper-2024` | 京都市交通局 | 2026-11-30 | `no` | [令和6年度交通事業白書](https://www.city.kyoto.lg.jp/kotsu/cmsfiles/contents/0000073/73257/hakusyo06.pdf) |
| `sk:source:kyoto:kyoto-subway-operating-km` | 京都市交通局 | 2026-11-30 | `yes` | [京都市営地下鉄 駅間距離・運賃](https://data.city.kyoto.lg.jp/resource/?id=125) |

### 实际验证

- `pnpm --filter @senkiro/data-kansai test` 通过，6 个文件、48 项。包括 24 条已填路径的官方总长核对（误差 ≤ 0.05 km）、残留 ID 精确匹配、覆盖集外里程和溯源、`assertOdbLIsolation` 及 `TrackGraphIndex.issues.length === 0`。
- `pnpm --filter @senkiro/data-pipeline test` 通过，3 个文件、8 项。
- `pnpm --filter @senkiro/data-kansai data:build` 通过。构建前后逐文件 SHA-256 核对，13 个生成 TypeScript 文件和 3 个 PMTiles 档案共 16 个文件的字节一致。`git status --short` 和该范围的 `git diff --exit-code` 确认生成物无变更。
- `pnpm check`、`pnpm build`、`pnpm test` 均退出 0。Turborepo 分别报告 10 / 10、10 / 10 与 18 / 18 个任务成功，包含共享缓存命中。Web 测试有 jsdom 的 `scrollTo()` 未实现日志，8 个文件、121 项通过。

### 路径与恢复

- M1 仅变更 `packages/data-kansai/` 内的 overlay、加载入口和测试，以及本报告。原件、逐班时刻、API key 均未入库。
- 实作基线为主控裁定提交 `6ee0bcff3f4228e7809872960b69dce9a8d4ac54`。M1 无契约变更申请。
- 主控确认残留清单并合入 M1 后，进入 M2 前同步集成分支。按 §4.2 第 7 条从运营商官方时刻表整理代表列车停站偏移与分时段间隔，只存分钟数和取数说明。按 §4.4 核验既有成员站 ID。京都 ODPT GTFS 仍沿用 M0 许可结论。

## M0 · 来源盘点存档

### 1. 里程碑与覆盖统计

- [x] M0 · 逐线盘点一手来源，核查京都市营地铁 ODPT 许可。
- [ ] M1 · 营业キロ overlay、来源登记与验证。
- [ ] M2 · 服务模式、发车间隔、商圈与路由子路径出口。
- [ ] M3 · 站名三语、关东地图归属与原始数据目录配置。

现有生成图包含 908 个区段。按 §4.3 的 27 个线路 ID，以点名区间的现有端点路径裁切，最低范围内有 **356 个区段、354 个站，营业キロ已填 0 / 356**。将这 27 个 ID 在生成图中的全线路分别计入，去重后是 **0 / 415**，含可扩范围。はるか的标注线有 0 个专属区段，其可复用的京都—新大阪—大阪既有区段计在 JR 京都线。M0 新增 0 个服务模式、0 条 `ServiceFrequency`、0 个三语站名、0 个运行时 `SourceRecord`。

### 2. 逐线来源与未核实表

线路 ID 省略 `sk:line:kansai:` 前缀。区段数是最低范围的现有图统计。**已读**表示打开一手原件并读到对应数值或站名，限定条件写在同一格。**缺**表示没找到满足粒度、日期或许可要求的原件，或页面打不开，格内附已查来源。站名的「已读入口」表示来源可打开、能核对线路与部分站名，逐站逐语的确认留到 M3。下表缺项是 M0 建立的待核实清单，此时各区段营业キロ仍全部为 `null`，所有列出的服务模式及停站偏移均待 M2 建立。

| 线路和区段数 | 营业キロ | 官方标准所要时分 | 官方发车间隔与待建模式 | 站名证据（假名／英文／简中） |
| --- | --- | --- | --- | --- |
| jr-west-kyoto · 16 | 已读京都—大阪 42.8 km。缺完整相邻站值。[JR 区段统计][jr-west-operating-km] | 已读 2023 年日间最快 28 分钟。缺双向分种别的逐停站偏移。[输送图][jr-west-kinki-transport-2023] | 已读历史的分种别间隔。缺 2026 平日／土休日新快速、快速、普通的完整分时与双向证据。[历史改点][jr-west-kinki-2022-service] [现行基线改点][jr-west-kinki-2026-service] | 已读入口。[日][jr-west-station-ja] [英][jr-west-station-en] [简中][jr-west-station-zh] |
| jr-west-kobe · 14（大阪—三ノ宮） | 已读目标端点 30.6 km。缺完整相邻站值。[JR 运价手册][jr-west-kobe-km] | 已读大阪—姬路日间最快 61 分钟。缺目标区间及类别偏移。[输送图][jr-west-kinki-transport-2023] | 已读历史新快速朝段等间隔。缺现行双向新快速、快速、普通平日／土休日各带。[历史改点][jr-west-kinki-2022-service] [现行基线改点][jr-west-kinki-2026-service] | 已读入口。[日][jr-west-station-ja] [英][jr-west-station-en] [简中][jr-west-station-zh] |
| jr-west-biwako · 1（山科—京都） | 已读整线 75.4 km。缺目标站对直接公布值。[输送图][jr-west-kinki-transport-2023] | 已读整线日间最快 66 分钟。缺山科—京都按新快速、快速、普通的双向标准时分。[输送图][jr-west-kinki-transport-2023] | 缺现行两类日期、各方向和种别的发车间隔。[现行基线改点][jr-west-kinki-2026-service] | 已读入口。[日][jr-west-station-ja] [英][jr-west-station-en] [简中][jr-west-station-zh] |
| jr-west-loop · 19 | 已读环一周 21.7 km。营业线区资料另列天王寺—新今宮 20.7 km。缺各相邻站，需按环线实际经路核对。[输送图][jr-west-kinki-transport-2023] [营业线区][jr-west-line-sections] | 已读环行日间最快 39 分钟。缺内外回各停站偏移和实际服务种别。[输送图][jr-west-kinki-transport-2023] | 已读历史朝段变化。缺现行双向普通及经此线的快速在平日、土休日的完整间隔。[历史改点][jr-west-kinki-2022-service] [现行基线改点][jr-west-kinki-2026-service] | 已读入口。[日][jr-west-station-ja] [英][jr-west-station-en] [简中][jr-west-station-zh] |
| jr-west-tozai · 8 | 已读京橋—尼崎 12.5 km。缺八个相邻段数据。[JR 区段统计][jr-west-operating-km] | 已读日间最快 18 分钟。缺逐停站标准偏移。[输送图][jr-west-kinki-transport-2023] | 缺普通、快速等实际适用直通类别的双向及日型间隔。[现行基线改点][jr-west-kinki-2026-service] | 已读入口。[日][jr-west-station-ja] [英][jr-west-station-en] [简中][jr-west-station-zh] |
| jr-west-tokaido-express · 0（はるか） | 已读停站与大阪地下站接入事实。缺路径及营业キロ经路的对应，需主控确认标注线处理。[はるか指南][jr-west-haruka-guide] [うめきた开业][jr-west-umekita-access] | 已读京都、新大阪、大阪停站及班次差异。缺目标站对双向公布的标准时分。[はるか指南][jr-west-haruka-guide] | 缺特急はるか京都—新大阪—大阪的平日／土休日明确时段与区间间隔。[はるか指南][jr-west-haruka-guide] [现行基线改点][jr-west-kinki-2026-service] | 已读停站及名称入口。[日][jr-west-station-ja] [英][jr-west-station-en] [简中][jr-west-station-zh] |
| jr-central-tokaido-shinkansen · 1（京都—新大阪） | 已读新干线全线营业キロ，另在 JR 西日本在来线资料读到京都—新大阪 39.0 km。JR 东海第 16 条提供营业上同线认定，目标新干线站对的直接数字原件未找到。待主控确认该规则与在来线数字可否合并作为本段营业キロ证据。[JR 东海 Fact Sheet][jr-central-operating-km] [旅客营业规则][jr-central-line-rules] [JR 西日本站对][jr-west-kyoto-shinosaka-km] | 已读三种列车均停京都、新大阪及全线示例时分。缺该站对按のぞみ／ひかり／こだま的双向标准时分。[官方输送资料][jr-central-service-guide] [停站指南][jr-central-tours-service-guide] | 缺目标站对分三种列车、双向及日型的明确区间间隔。[官方输送资料][jr-central-service-guide] [停站指南][jr-central-tours-service-guide] | 已读假名及英语，两站简中官方实写待核。[假名][jr-central-station-kana] [京都][jr-central-station-kyoto] [新大阪][jr-central-station-shinosaka] |
| hankyu-kyoto · 27 | 已读别表第 1 号。京都本线法定端点是十三，图含大阪梅田—十三服务边。M1 核对独立站对及端点基准。[阪急规则][hankyu-operating-km] | 缺特急、準特急、急行、普通按实际停站的标准偏移。已读指定座席服务信息。[京都线资料][hankyu-kyoto-service] | 缺四类适用模式及堺筋直通的双向、平日／土休日明确间隔。公告的指定座席班次数不能代替全类别间隔。[京都线资料][hankyu-kyoto-service] | 已读入口。[日][hankyu-station-kyoto-ja] [英][hankyu-station-en] [简中][hankyu-station-zh] |
| hankyu-senri · 10 | 已读别表及北千里—天神橋筋六丁目 13.6 km。[阪急规则][hankyu-operating-km] | 缺普通与堺筋直通的逐停站偏移。[阪急站序][hankyu-station-kyoto-ja] [官方直通表][kinki-through-operation] | 缺普通及堺筋直通的双向、两类日期间隔。[阪急站序][hankyu-station-kyoto-ja] [官方直通表][kinki-through-operation] | 已读入口。[日][hankyu-station-kyoto-ja] [英][hankyu-station-en] [简中][hankyu-station-zh] |
| hankyu-kobe · 15（大阪梅田—神戸三宮） | 已读别表站对。[阪急规则][hankyu-operating-km] | 已读大阪梅田—六甲缩短约 5 分钟。缺各类标准绝对所要时分及偏移。[神户线改点][hankyu-kobe-takarazuka-service] | 缺特急、準特急、急行、普通按实际运行的现行方向／日型完整间隔。[神户线改点][hankyu-kobe-takarazuka-service] | 已读入口。[日][hankyu-station-kobe-ja] [英][hankyu-station-en] [简中][hankyu-station-zh] |
| hankyu-takarazuka · 2（大阪梅田—十三） | 已读别表站对含中津。大阪梅田—宝塚全线 24.5 km。[阪急规则][hankyu-operating-km] | 已读部分急行时长改善。缺大阪梅田—十三按各类及普通停中津的偏移。[宝塚线改点][hankyu-kobe-takarazuka-service] | 缺急行、普通等实际运行模式的现行完整方向／日型间隔。[宝塚线改点][hankyu-kobe-takarazuka-service] | 已读入口。[日][hankyu-station-takarazuka-ja] [英][hankyu-station-en] [简中][hankyu-station-zh] |
| keihan-main · 39 | 已读逐站累计キロ程。M1 核对同名站及各分支的起算点。[京阪キロ程][keihan-operating-km] | 已读历史洛楽淀屋橋—出町柳、特急京橋—祇園四条的时长变化。缺现行洛楽、特急、急行、普通逐停站时分。[历史改点][keihan-main-service-2021] | 已读 2026-08-22 后日间淀屋橋—出町柳特急 12 分钟，公告分平日与土休日。缺洛楽、急行及其他时段。[现行改点][keihan-daytime-service-2026] | 已读假名与多语入口。[假名][keihan-operating-km] [英][keihan-station-en] [简中][keihan-station-zh] |
| keihan-oto · 2 | 已读以淀屋橋起算、经三条至出町柳的累计值。[京阪キロ程][keihan-operating-km] | 缺三条、神宮丸太町、出町柳分实际停站种别偏移。[历史改点][keihan-main-service-2021] [现行改点][keihan-daytime-service-2026] | 已读经过鸭东线的淀屋橋—出町柳特急 12 分钟、中之島—出町柳普通 24 分钟日间带。缺洛楽、急行及其余时段。[现行改点][keihan-daytime-service-2026] | 已读假名与多语入口。[假名][keihan-operating-km] [英][keihan-station-en] [简中][keihan-station-zh] |
| keihan-nakanoshima · 4 | 已读以中之島起算的逐站累计值。[京阪キロ程][keihan-operating-km] | 缺按实际适用种别的沿线标准偏移。[现行改点][keihan-daytime-service-2026] | 已读日间两种不同终点普通分别每 24 分钟。每个模式单独登记。缺完整双向日期与其余时段证据。[现行改点][keihan-daytime-service-2026] | 已读假名与多语入口。[假名][keihan-operating-km] [英][keihan-station-en] [简中][keihan-station-zh] |
| keihan-keishin · 6 | 已读以御陵起算的逐站累计值。[京阪キロ程][keihan-operating-km] | 京都交通局有直通所要时分入口。缺按两方向完整核对的逐停站实际值。[京都地铁直通指南][kyoto-subway-travel-time] | 已读 2018 年日间 10:00–15:00 约 20 分钟的历史公告。缺现行平日／土休日普通直通间隔。[大津线改点][keihan-keishin-service-2018] | 已读假名、大津线英文。简中入口已读，京津线逐站简中待核。[假名][keihan-operating-km] [英][keihan-otsu-station-en] [简中][keihan-station-zh] |
| kintetsu-kyoto · 25 | 已读别表第 3 号，含京都线逐站距离。[近铁营业キロ表][kintetsu-operating-km] | 已读特急运行区间。缺特急、急行、普通和乌丸直通分方向的标准逐站时分。[近铁特急][kintetsu-express-guide] [京都地铁直通指南][kyoto-subway-travel-time] | 缺各模式双向、两类日期的明确间隔带。[官方时刻入口][kintetsu-timetable-index] [官方直通表][kinki-through-operation] | 已读入口。[日][kintetsu-station-ja] [英][kintetsu-station-en] [简中][kintetsu-station-zh] |
| kintetsu-nara · 18 | 已读别表第 3 号，按法定布施—近铁奈良核对。[近铁营业キロ表][kintetsu-operating-km] | 已读特急区间。缺特急、急行、普通、阪神快速急行等的目标站对标准时分。[近铁特急][kintetsu-express-guide] [阪神改点][hanshin-daytime-service] | 缺上述类别及阪神直通的完整方向、日期与间隔。[官方时刻入口][kintetsu-timetable-index] [阪神改点][hanshin-daytime-service] | 已读入口。[日][kintetsu-station-ja] [英][kintetsu-station-en] [简中][kintetsu-station-zh] |
| kintetsu-namba · 2 | 已读别表第 3 号，按法定大阪难波—大阪上本町核对。[近铁营业キロ表][kintetsu-operating-km] | 已读阪神快速急行部分方向的跨线示例。缺近铁线内特急、急行、普通停站偏移。[阪神改点][hanshin-daytime-service] [近铁特急][kintetsu-express-guide] | 缺近铁线内以上类别和阪神直通的双向、两类日期带。[官方时刻入口][kintetsu-timetable-index] [阪神改点][hanshin-daytime-service] | 已读入口。[日][kintetsu-station-ja] [英][kintetsu-station-en] [简中][kintetsu-station-zh] |
| hanshin-main · 31（大阪梅田—神戸三宮） | 已读别表 1 的站对矩阵，含本线。[阪神规则][hanshin-operating-km] | 已读快速急行大阪难波前往神戸三宮的调整后平均 41 分钟。缺目标范围直通特急、快速急行、普通各自偏移。[阪神改点][hanshin-daytime-service] | 已读部分时段种别间隔。缺目标范围直通特急、快速急行、普通两类日期与双向完整间隔。[阪神改点][hanshin-daytime-service] | 已读入口。[日][hanshin-station-ja] [英][hanshin-station-en] [简中][hanshin-station-zh] |
| hanshin-namba · 10 | 已读别表 1 的站对矩阵，含なんば线。[阪神规则][hanshin-operating-km] | 已读跨线快速急行部分方向平均时分。缺区间各停站及普通偏移。[阪神改点][hanshin-daytime-service] | 已读平日、土休日午间至傍晚普通约 10 分钟，公告口径包含準急／区間準急。缺单一类别的间隔、明确带边界及近铁直通的完整间隔。[阪神改点][hanshin-daytime-service] | 已读入口。[日][hanshin-station-ja] [英][hanshin-station-en] [简中][hanshin-station-zh] |
| osaka-metro-midosuji · 19 | 已读运价计算キロ表，江坂—东三国 2.0 km。需复核相邻站的计量经路及整线端点。[运价计算表][osaka-metro-fare-km] | 缺双向普通的官方标准逐站时分。[官方查询说明][osaka-metro-journey-search] | 缺双向普通平日和土休日的公开间隔带。[官方查询说明][osaka-metro-journey-search] | 已读入口。[日][osaka-metro-station-ja] [英][osaka-metro-station-en] [简中][osaka-metro-station-zh] |
| osaka-metro-sakaisuji · 9 | 已读站对矩阵。需复核相邻站经路和端点基准。[运价计算表][osaka-metro-fare-km] | 缺普通与阪急直通的双向标准时分。[官方查询说明][osaka-metro-journey-search] [官方直通表][kinki-through-operation] | 缺普通／阪急直通的双向和两类日期间隔。[官方查询说明][osaka-metro-journey-search] | 已读入口。[日][osaka-metro-station-ja] [英][osaka-metro-station-en] [简中][osaka-metro-station-zh] |
| osaka-metro-tanimachi · 25 | 已读站对矩阵。需复核相邻站经路及全线营业キロ基准，端点间最短运价经路可能绕行。[运价计算表][osaka-metro-fare-km] | 缺双向普通标准逐站时分。[官方查询说明][osaka-metro-journey-search] | 缺双向普通平日／土休日明确间隔。[官方查询说明][osaka-metro-journey-search] | 已读入口。[日][osaka-metro-station-ja] [英][osaka-metro-station-en] [简中][osaka-metro-station-zh] |
| osaka-metro-yotsubashi · 10 | 已读站对矩阵。需复核相邻站经路及全线端点营业キロ。[运价计算表][osaka-metro-fare-km] | 缺双向普通标准逐站时分。[官方查询说明][osaka-metro-journey-search] | 缺双向普通平日／土休日明确间隔。[官方查询说明][osaka-metro-journey-search] | 已读入口。[日][osaka-metro-station-ja] [英][osaka-metro-station-en] [简中][osaka-metro-station-zh] |
| osaka-metro-chuo · 13（现有图长田—コスモスクエア） | 已读矩阵及该端点 17.9 km。另已读梦洲延伸 3.2 営業 km。梦洲区段不在现有生成图。[运价计算表][osaka-metro-fare-km] [改点及端点][osaka-metro-chuo-service] [延伸公告][osaka-metro-chuo-extension] | 已读大阪港—コスモスクエア走行调整公告。缺双向可直接使用的绝对标准逐站时分。[中央线改点][osaka-metro-chuo-service] | 已读 2025 改点后，平日朝高峰既有图范围 3 分 20 秒至 4 分。缺精确起止、现行适用性、土休日和其他时段。[中央线改点][osaka-metro-chuo-service] | 已读入口。[日][osaka-metro-station-ja] [英][osaka-metro-station-en] [简中][osaka-metro-station-zh] |
| kyoto-subway-karasuma · 14 | 已读站对距离 XLSX。国際会館—松ヶ崎 1.6 km、国際会館—竹田 13.7 km，后者与官方白书一致。[距离表][kyoto-subway-operating-km] [白书][kyoto-subway-white-paper-2024] | 已读端点概览 26 分钟，2024 年度白书表定 27 分 30 秒。口径不同，逐站、方向与竹田跨界模式仍需核对。[概览][kyoto-subway-line-overview] [白书][kyoto-subway-white-paper-2024] [所要时分][kyoto-subway-travel-time] | 已读 2024 年度日间 11:00–15:00 为 7 分 30 秒。缺平日／土休日与近铁直通拆分、现行适用性的证据。[白书][kyoto-subway-white-paper-2024] [改点][kyoto-subway-diamond-2025] | 已读假名和多语入口。[假名][kyoto-subway-travel-time] [英][kyoto-subway-station-en] [简中][kyoto-subway-station-zh] |
| kyoto-subway-tozai · 16 | 已读距离 XLSX。六地蔵—石田 1.1 km、六地蔵—太秦天神川 17.5 km，后者与白书一致。[距离表][kyoto-subway-operating-km] [白书][kyoto-subway-white-paper-2024] | 已读端点概览 34 分钟，2024 年度白书表定 34 分 30 秒。逐站、方向和御陵跨界模式待核。[概览][kyoto-subway-line-overview] [白书][kyoto-subway-white-paper-2024] [所要时分][kyoto-subway-travel-time] | 已读 2024 年度日间 11:00–15:00 为 7 分 30 秒。缺平日／土休日、京津直通拆分及现行适用范围。[白书][kyoto-subway-white-paper-2024] [改点][kyoto-subway-diamond-2025] | 已读假名和多语入口。[假名][kyoto-subway-travel-time] [英][kyoto-subway-station-en] [简中][kyoto-subway-station-zh] |

跨社服务均未建模。近畿运输局的相互直通表是四组模式的边界交叉核对资料。M2 仍需逐组、逐方向确认阪急—堺筋、近铁京都—乌丸、京津—东西、阪神なんば—近铁奈良的实际运行区间、停站、偏移、间隔和附加产品。附加票的必需／可选／不支持必需标记 M0 尚未查全。土休日精度只用于官方同时覆盖的日型，时刻表的发车时间和公布的每小时班次数只供核对，不能据此生成间隔。未核实的营业キロ或停站偏移在实现时保留 `null`，缺官方时段的间隔带不建，站名按逐站逐语实写证据补齐。[官方直通表][kinki-through-operation]

近铁简中导览 PDF 未能打开，已打开运营商简中路线图入口。京都市官网 2024 简中网图 PDF 请求超时，交通局的市巴士与地铁指南简中网图可打开。简中来源未实写的站名待 M3 核实。[近铁简中导览 PDF][kintetsu-guidebook-zh] [近铁简中线路图][kintetsu-station-zh] [京都市 2024 简中网图][kyoto-subway-map-zh-2024] [京都交通局简中网图][kyoto-subway-station-zh]

### 3. 京都市营地铁 GTFS 许可结论

- 京都市交通局在 ODPT 官方目录的 **20260703 GTFS／GTFS-JP** 资源标为「公共交通开放数据基本许可」，目录注明 Challenge 2026 期间限定公开，并要求遵循提供方的特定利用条件。官方目录只提供数据资源，开发者站说明注册后发放 API key。[数据目录][odpt-kyoto-subway-gtfs] [版本资源][odpt-kyoto-subway-resource] [开发者站][odpt-developer]
- 官方许可页面的直接文本打开显示 JavaScript 壳，另从同一官方 URL 的已索引正文读到许可限制。基本许可允许依条件开发并发布成果，禁止将原数据、复制件及可恢复全部或大部分原数据的派生数据，以第三方可复用形式发布、再分发、传输或转让，除非取得中心事前书面同意，或特定利用条件另有规定。官方开发指引和许可比较材料也明确有再分发限制。[基本许可][odpt-basic-license] [开发指引][odpt-developer-guideline] [官方许可比较][odpt-license-comparison]
- **结论**：未找到该版本允许本项目再分发的特定条款或书面许可。以 `redistribution: 'no'` 处置，GTFS 下载与导入不启动，M3 跳过该导入脚本。若后续取得明确授权，先回报主控核对授权对象、期限和派生物条件。
- 京都市站间距离 XLSX 是另一份独立发行的资料。门户标为 CC BY 4.0，已从公开下载表单在内存中核对两线样例与端点。M0 曾按当时派单拟登记 `redistribution: 'no'`，引用距离数字事实。M1 已依主控裁定按实际 CC BY 4.0 许可更新。[京都距离表][kyoto-subway-operating-km]

### 4. 主控确认事项与后续工作

1. **现有拓扑与最低范围**。建议 M1 以表中 356 个现有区段为最低范围。はるか标注线没有物理边，M2 应先核实其现有路径与大阪地下站经路的对应，再以实际路径建模式。阪急京都本线以十三为法定端点，另核实图中的大阪梅田—十三服务边。近铁奈良线与难波线的法定分界分别在布施及大阪上本町，阪神直通的路径校验须覆盖其间既有近铁大阪线连接。[はるか指南][jr-west-haruka-guide] [阪急规则][hankyu-operating-km] [近铁规则][kintetsu-operating-km]
2. **中央线端点**。当前生成图终点是コスモスクエア，梦洲延伸在 2025 年开通，请确认 M1 用现有图的长田—コスモスクエア作为端点。若要求覆盖梦洲，需先明确注册与生成物限制下该区段如何纳入。[中央线改点][osaka-metro-chuo-service] [延伸公告][osaka-metro-chuo-extension]
3. **M1 验收缺口**。JR 西日本部分区段目前只有干线端点或历史汇总，JR 东海目标站对缺直接标明新干线营业キロ的原件，已有在来线站对数字与 JR 东海同线规则供主控核对。Osaka Metro 已有站对运价计算キロ资料，仍需核对物理经路与独立端点长度。只录入核实的相邻站对或同经路的官方累计差值，不按距离、票价区间或列车运行时间推断。若继续找不到一手值，保留 `null` 并报告，全部非空验收未达时维持阻塞。[JR 区段统计][jr-west-operating-km] [JR 东海规则][jr-central-line-rules] [JR 西日本站对][jr-west-kyoto-shinosaka-km] [Osaka Metro 运价计算表][osaka-metro-fare-km]
4. **M2、M3**。M2 合入 P2-W0 后按 §4.4 核对三个商圈的既有成员 ID、core 复合体成员及 nearby 三语 accessNote。M3 在 overlay 补齐有证据的站名，处理关东 Atlas 的 Lab A 合成运价归属，并调整 `ksj-reader.ts` 的原始数据路径解析。M0 没有契约变更申请。

### 5. 实际验证与变更范围

- `pnpm install --offline --frozen-lockfile`，退出 0。首次调用因指定工作树位于沙箱可写根之外返回 EPERM，经授权在指定工作树重试成功，锁文件无变更。
- 在指定工作树用 `git status --short --branch` 与 `git log -1 --format=%H` 核实分支、基线与起始状态。只读 Node 盘点生成的区段文件，以命名端点做路径检查，核对上述区段分母及营业キロ空值。只读核查京都市公开 XLSX 使用公开表单和 工作区附带的 Python 的 openpyxl，文件仅在内存中处理。
- 交接报告是 M0 唯一变更。阶段性包测试、`data:build` 及全仓 check／build／test 留给代码里程碑，本次未运行。
- 只登记报告中的一手来源及少量核对样例。无 API key、原始文件、图片或时刻表副本入库。

### 6. 来源清单

以下为候选 `SourceRecord`、许可核查与访问失败记录。取得或尝试日期均为 2026-11-30。运行时登记时按独立 URL 复用 ID，再补齐契约要求的标题、许可信息和归属文字。

| `SourceRecord` ID | 发布方 | 取得日期 | `redistribution` | 已查看的原件 |
| --- | --- | --- | --- | --- |
| `sk:source:jp:jr-west-operating-km` | JR 西日本 | 2026-11-30 | `no` | [2024 年度区段统计，京都—大阪 42.8 km，京橋—尼崎 12.5 km][jr-west-operating-km] |
| `sk:source:jp:jr-west-line-sections` | JR 西日本 | 2026-11-30 | `no` | [营业线区、各分支的计量范围][jr-west-line-sections] |
| `sk:source:jp:jr-west-kinki-transport-2023` | JR 西日本 | 2026-11-30 | `no` | [京阪神近郊输送图，历史端点里程及日间最短时间][jr-west-kinki-transport-2023] |
| `sk:source:jp:jr-west-kobe-km` | JR 西日本 | 2026-11-30 | `no` | [官方电子手册 2026 年 12 月号，三ノ宮距大阪 30.6 km][jr-west-kobe-km] |
| `sk:source:jp:jr-west-kinki-2026-service` | JR 西日本 | 2026-11-30 | `no` | [2026 春京阪神改点，涉及新快速、快速等变更][jr-west-kinki-2026-service] |
| `sk:source:jp:jr-west-kinki-2022-service` | JR 西日本 | 2026-11-30 | `no` | [2022 春历史改点，部分京都／神户线与环状线的间隔][jr-west-kinki-2022-service] |
| `sk:source:jp:jr-west-haruka-guide` | JR 西日本 | 2026-11-30 | `no` | [はるか停站指南及停站差异][jr-west-haruka-guide] |
| `sk:source:jp:jr-west-umekita-access` | JR 西日本 | 2026-11-30 | `no` | [大阪站うめきた开业后的接入与停靠][jr-west-umekita-access] |
| `sk:source:jp:jr-west-station-ja` | JR 西日本 | 2026-11-30 | `no` | [日文站点入口，逐站核对假名][jr-west-station-ja] |
| `sk:source:jp:jr-west-station-zh` | JR 西日本 | 2026-11-30 | `no` | [京阪神简中路线图，逐站检查是否实际列出简中][jr-west-station-zh] |
| `sk:source:jp:jr-west-station-en` | JR 西日本 | 2026-11-30 | `no` | [京阪神英文路线图][jr-west-station-en] |
| `sk:source:jp:jr-central-operating-km` | JR 东海 | 2026-11-30 | `no` | [官方 Fact Sheet，新干线全线数据，缺京都—新大阪站对][jr-central-operating-km] |
| `sk:source:jp:jr-central-line-rules` | JR 东海 | 2026-11-30 | `no` | [第 16 条的营业线路认定，核对规则时使用][jr-central-line-rules] |
| `sk:source:jp:jr-central-service-guide` | JR 东海 | 2026-11-30 | `no` | [列车类别及全线速度／时间资料][jr-central-service-guide] |
| `sk:source:jp:jr-central-tours-service-guide` | JR 东海 Tours | 2026-11-30 | `no` | [列车类别、停站和举例，缺京都—新大阪完整标准时分与间隔][jr-central-tours-service-guide] |
| `sk:source:jp:jr-central-station-kana` | JR 东海 | 2026-11-30 | `no` | [站名读音一览][jr-central-station-kana] |
| `sk:source:jp:jr-central-station-kyoto` | JR 东海 | 2026-11-30 | `no` | [京都站英文站名][jr-central-station-kyoto] |
| `sk:source:jp:jr-central-station-shinosaka` | JR 东海 | 2026-11-30 | `no` | [新大阪站英文站名][jr-central-station-shinosaka] |
| `sk:source:jp:hankyu-operating-km` | 阪急电铁 | 2026-11-30 | `no` | [2026-03-18 版旅客营业规则第 4 条、别表第 1 号][hankyu-operating-km] |
| `sk:source:jp:hankyu-kyoto-service` | 阪急电铁 | 2026-11-30 | `no` | [京都线指定座席运转变化，特定产品的班次数][hankyu-kyoto-service] |
| `sk:source:jp:hankyu-kobe-takarazuka-service` | 阪急电铁 | 2026-11-30 | `no` | [神户线／宝塚线改点与所要时间变化][hankyu-kobe-takarazuka-service] |
| `sk:source:jp:hankyu-station-kyoto-ja` | 阪急电铁 | 2026-11-30 | `no` | [京都／千里线站序及日文站点入口][hankyu-station-kyoto-ja] |
| `sk:source:jp:hankyu-station-kobe-ja` | 阪急电铁 | 2026-11-30 | `no` | [神户线日文站点入口][hankyu-station-kobe-ja] |
| `sk:source:jp:hankyu-station-takarazuka-ja` | 阪急电铁 | 2026-11-30 | `no` | [宝塚线日文站点入口][hankyu-station-takarazuka-ja] |
| `sk:source:jp:hankyu-station-zh` | 阪急电铁 | 2026-11-30 | `no` | [简中线路与站点入口][hankyu-station-zh] |
| `sk:source:jp:hankyu-station-en` | 阪急电铁 | 2026-11-30 | `no` | [英文线路与站点入口][hankyu-station-en] |
| `sk:source:jp:keihan-operating-km` | 京阪电气铁道 | 2026-11-30 | `no` | [本线／鸭东线、中之岛线、京津线累计里程及假名][keihan-operating-km] |
| `sk:source:jp:keihan-daytime-service-2026` | 京阪电气铁道 | 2026-11-30 | `no` | [2026-08-22 改点，平日和土休日、分种别分区段][keihan-daytime-service-2026] |
| `sk:source:jp:keihan-main-service-2021` | 京阪电气铁道 | 2026-11-30 | `no` | [历史洛楽与特急的用时变化，供核对][keihan-main-service-2021] |
| `sk:source:jp:keihan-keishin-service-2018` | 京阪电气铁道 | 2026-11-30 | `no` | [历史京津线与东西线直通的日间间隔和区间][keihan-keishin-service-2018] |
| `sk:source:jp:keihan-station-zh` | 京阪电气铁道 | 2026-11-30 | `no` | [简中线路指南及站名][keihan-station-zh] |
| `sk:source:jp:keihan-station-en` | 京阪电气铁道 | 2026-11-30 | `no` | [英文线路指南及站名][keihan-station-en] |
| `sk:source:jp:keihan-otsu-station-en` | 京阪电气铁道 | 2026-11-30 | `no` | [大津线英文乘车范围图][keihan-otsu-station-en] |
| `sk:source:jp:kintetsu-operating-km` | 近畿日本铁道 | 2026-11-30 | `no` | [旅客营业规则别表第 3 号][kintetsu-operating-km] |
| `sk:source:jp:kintetsu-express-guide` | 近畿日本铁道 | 2026-11-30 | `no` | [特急区间与产品指南][kintetsu-express-guide] |
| `sk:source:jp:kintetsu-timetable-index` | 近畿日本铁道 | 2026-11-30 | `no` | [列车时刻与服务模式，供站序核对][kintetsu-timetable-index] |
| `sk:source:jp:kintetsu-station-ja` | 近畿日本铁道 | 2026-11-30 | `no` | [日文车站资料入口][kintetsu-station-ja] |
| `sk:source:jp:kintetsu-station-zh` | 近畿日本铁道 | 2026-11-30 | `no` | [简中线路图入口][kintetsu-station-zh] |
| `sk:source:jp:kintetsu-station-en` | 近畿日本铁道 | 2026-11-30 | `no` | [英文线路图][kintetsu-station-en] |
| `sk:source:jp:hanshin-operating-km` | 阪神电气铁道 | 2026-11-30 | `no` | [2026-03-14 版旅客营业规则第 22 条、别表 1][hanshin-operating-km] |
| `sk:source:jp:hanshin-daytime-service` | 阪神电气铁道 | 2026-11-30 | `no` | [2025 改点公告中的分区段所要时间和间隔][hanshin-daytime-service] |
| `sk:source:jp:hanshin-station-ja` | 阪神电气铁道 | 2026-11-30 | `no` | [日文站点按线路索引][hanshin-station-ja] |
| `sk:source:jp:hanshin-station-zh` | 阪神电气铁道 | 2026-11-30 | `no` | [简中线路图][hanshin-station-zh] |
| `sk:source:jp:hanshin-station-en` | 阪神电气铁道 | 2026-11-30 | `no` | [英文线路图][hanshin-station-en] |
| `sk:source:jp:osaka-metro-fare-km` | Osaka Metro | 2026-11-30 | `no` | [别表 2，公布站对运价计算キロ。采用前核实同线相邻站对的计量经路][osaka-metro-fare-km] |
| `sk:source:jp:osaka-metro-chuo-extension` | Osaka Metro | 2026-11-30 | `no` | [梦洲开业与延伸营业キロ][osaka-metro-chuo-extension] |
| `sk:source:jp:osaka-metro-chuo-service` | Osaka Metro | 2026-11-30 | `no` | [中央线 2025 改点，明确区段及朝高峰间隔][osaka-metro-chuo-service] |
| `sk:source:jp:osaka-metro-journey-search` | Osaka Metro | 2026-11-30 | `no` | [时刻及路径查询说明，确认经路口径][osaka-metro-journey-search] |
| `sk:source:jp:osaka-metro-station-ja` | Osaka Metro | 2026-11-30 | `no` | [日文线路与车站页入口][osaka-metro-station-ja] |
| `sk:source:jp:osaka-metro-station-zh` | Osaka Metro | 2026-11-30 | `no` | [简中线路与车站页入口][osaka-metro-station-zh] |
| `sk:source:jp:osaka-metro-station-en` | Osaka Metro | 2026-11-30 | `no` | [英文线路与车站页入口][osaka-metro-station-en] |
| `sk:source:kyoto:kyoto-subway-operating-km` | 京都市交通局 | 2026-11-30 | `no` | [站间距 XLSX，门户标 CC BY 4.0。项目仅登记数字事实][kyoto-subway-operating-km] |
| `sk:source:kyoto:kyoto-subway-white-paper-2024` | 京都市交通局 | 2026-11-30 | `no` | [令和 6 年度交通事业白书，端点总长、表定时分与历史间隔][kyoto-subway-white-paper-2024] |
| `sk:source:kyoto:kyoto-subway-travel-time` | 京都市交通局 | 2026-11-30 | `no` | [标准所要时分入口、站点假名及直通区段说明][kyoto-subway-travel-time] |
| `sk:source:kyoto:kyoto-subway-line-overview` | 京都市交通局 | 2026-11-30 | `no` | [两线端点所要时分与线路概况][kyoto-subway-line-overview] |
| `sk:source:kyoto:kyoto-subway-diamond-2025` | 京都市交通局 | 2026-11-30 | `no` | [2025-02-22 改点公告，用于核对历史白书适用期][kyoto-subway-diamond-2025] |
| `sk:source:kyoto:kyoto-subway-station-zh` | 京都市交通局 | 2026-11-30 | `no` | [简中地铁路网图][kyoto-subway-station-zh] |
| `sk:source:kyoto:kyoto-subway-station-en` | 京都市交通局 | 2026-11-30 | `no` | [英文站点指引][kyoto-subway-station-en] |
| `sk:source:kyoto:odpt-kyoto-subway-gtfs` | 京都市交通局／公共交通开放数据中心 | 2026-11-30 | `no` | [GTFS 目录，仅作许可核查。禁入库][odpt-kyoto-subway-gtfs] |
| `sk:source:jp:odpt-basic-license` | 公共交通开放数据中心 | 2026-11-30 | `no` | [ODPT 基本许可官方文本][odpt-basic-license] |
| `sk:source:jp:kinki-through-operation` | 国土交通省近畿运输局 | 2026-11-30 | `no` | [相互直通运营路线与运营商][kinki-through-operation] |
| `sk:source:kyoto:odpt-kyoto-subway-resource` | 京都市交通局／公共交通开放数据中心 | 2026-11-30 | `no` | [20260703 版资源许可标记][odpt-kyoto-subway-resource] |
| `sk:source:jp:odpt-developer` | 公共交通开放数据中心 | 2026-11-30 | `no` | [开发者注册与 API key 取得条件][odpt-developer] |
| `sk:source:jp:odpt-developer-guideline` | 公共交通开放数据中心 | 2026-11-30 | `no` | [基本许可所引用的开发指引][odpt-developer-guideline] |
| `sk:source:jp:odpt-license-comparison` | 公共交通开放数据协议会 | 2026-11-30 | `no` | [官方说明各许可及再分发差异][odpt-license-comparison] |
| `sk:source:jp:jr-west-kyoto-shinosaka-km` | JR 西日本 | 2026-11-30 | `no` | [在来线特急区间资料，京都—新大阪 39.0 km][jr-west-kyoto-shinosaka-km] |
| `sk:source:jp:kintetsu-guidebook-zh` | 近畿日本铁道 | 2026-11-30 | `no` | [简中导览 PDF，打不开，仅记录检索][kintetsu-guidebook-zh] |
| `sk:source:kyoto:kyoto-subway-map-zh-2024` | 京都市交通局 | 2026-11-30 | `no` | [2024 简中路网图，直接请求超时，仅记录检索][kyoto-subway-map-zh-2024] |

### 7. M0 停止点（归档）

收到主控对 M0 来源清单的确认后开始 M1。在同一工作树用现有图端点核对获准范围和一手营业キロ，先完成有证据的数据，再通过营业キロ、许可隔离、图索引和生成物字节一致性验证。M1 达标后更新为 `READY_FOR_MERGE (M1)` 并提交，通知主控。进入 M2 前合入 `integration/phase-2` 取得 P2-W0 契约。

[jr-west-operating-km]: https://www.westjr.co.jp/company/info/issue/data/pdf/data2025_08.pdf
[jr-west-line-sections]: https://www.westjr.co.jp/company/info/issue/data/pdf/data2025_07.pdf
[jr-west-kinki-transport-2023]: https://www.westjr.co.jp/company/info/issue/data/pdf/data2023.pdf
[jr-west-kobe-km]: https://www.jr-odekake.net/ticket/guide/ebook/pages/pageindices/index15.html
[jr-west-kinki-2026-service]: https://www.westjr.co.jp/press/article/items/251212_00_press_daiyakaisei_kinkiarea_1.pdf
[jr-west-kinki-2022-service]: https://www.westjr.co.jp/press/article/items/211217_05_kaisei.pdf
[jr-west-haruka-guide]: https://www.jr-odekake.net/railroad/train/haruka/
[jr-west-umekita-access]: https://www.westjr.co.jp/press/article/2023/03/page_22068.html
[jr-west-station-ja]: https://www.jr-odekake.net/railroad/eki/
[jr-west-station-zh]: https://www.westjr.co.jp/global/sc/timetable/pdf/ubn_sc.pdf
[jr-west-station-en]: https://www.westjr.co.jp/global/en/timetable/pdf/ubn_en.pdf
[jr-central-operating-km]: https://company.jr-central.co.jp/ir/factsheets/_pdf/factsheets2025-02-02.pdf
[jr-central-line-rules]: https://railway.jr-central.co.jp/ticket-rule/cjr-regulation/_pdf/000044970.pdf
[jr-central-service-guide]: https://company.jr-central.co.jp/sustainability/social/service/
[jr-central-tours-service-guide]: https://travel.jr-central.co.jp/plan/tokushu/shinkansen/station/
[jr-central-station-kana]: https://railway.jr-central.co.jp/business-hours/st_name.pdf
[jr-central-station-kyoto]: https://railway.jr-central.co.jp/station-guide/shinkansen/kyoto/
[jr-central-station-shinosaka]: https://railway.jr-central.co.jp/station-guide/shinkansen/shin-osaka/
[hankyu-operating-km]: https://www.hankyu.co.jp/traveler/01_ryoryaku.pdf
[hankyu-kyoto-service]: https://www.hankyu.co.jp/privace/news/13801.html
[hankyu-kobe-takarazuka-service]: https://www.hankyu.co.jp/topics/detail/013718.html
[hankyu-station-kyoto-ja]: https://www.hankyu.co.jp/station/kyoto/index.html
[hankyu-station-kobe-ja]: https://www.hankyu.co.jp/station/kobe/index.html
[hankyu-station-takarazuka-ja]: https://www.hankyu.co.jp/station/takarazuka/index.html
[hankyu-station-zh]: https://www.hankyu.co.jp/ch/station/index.html
[hankyu-station-en]: https://www.hankyu.co.jp/en/station/index.html
[keihan-operating-km]: https://www.keihan.co.jp/traffic/ticket/information/kirotei.html
[keihan-daytime-service-2026]: https://www.keihan.co.jp/corporate/info/release/assets/260626_keihan-railway2.pdf
[keihan-main-service-2021]: https://www.keihan.co.jp/corporate/info/release/assets/pdf/2021-08-20_keihan-diagram.pdf
[keihan-keishin-service-2018]: https://www.keihan.co.jp/corporate/info/release/assets/pdf/2018-01-26_otsu.pdf
[keihan-station-zh]: https://www.keihan.co.jp/travel/cn/trains/about-keihans-train-lines.html
[keihan-station-en]: https://www.keihan.co.jp/travel/en/trains/about-keihans-train-lines.html
[keihan-otsu-station-en]: https://www.keihan.co.jp/travel/en/pdf/trains/passes-for-visitors-to-japan/Validarea_Otsu.pdf
[kintetsu-operating-km]: https://www.kintetsu.co.jp/gyoumu/kippu/pdf/kirotei_20260314.pdf
[kintetsu-express-guide]: https://www.kintetsu.co.jp/gyoumu/Express/A10002.html
[kintetsu-timetable-index]: https://www.kintetsu.co.jp/tetsudo/zenekijikoku.html
[kintetsu-station-ja]: https://www.kintetsu.co.jp/station/
[kintetsu-station-zh]: https://www.kintetsu.co.jp/foreign/chinese-kan/about/station/route_map/index.html
[kintetsu-station-en]: https://www.kintetsu.co.jp/foreign/assets/ticket/krp/pdf/route_map_en.pdf
[hanshin-operating-km]: https://www.hanshin.co.jp/ticket/yakkan/pdf/hanshin-passenger.pdf
[hanshin-daytime-service]: https://www.hanshin.co.jp/press/docs/20241205-toshikoutsu-daiyakaisei.pdf
[hanshin-station-ja]: https://www.hanshin.co.jp/station/
[hanshin-station-zh]: https://www.hanshin.co.jp/global/cin/pdf/map.pdf
[hanshin-station-en]: https://www.hanshin.co.jp/global/en/pdf/map.pdf
[osaka-metro-fare-km]: https://subway.osakametro.co.jp/guide/libray/unsoyakan/20250119_ryokakueigyoukisoku_bessi.pdf
[osaka-metro-chuo-extension]: https://subway.osakametro.co.jp/news/news_release/20240905_chuo_line_enshin.php
[osaka-metro-chuo-service]: https://subway.osakametro.co.jp/news/news_release/20241213_chuo_line_dia.php
[osaka-metro-journey-search]: https://kensaku.osakametro.co.jp/route/howto.html
[osaka-metro-station-ja]: https://subway.osakametro.co.jp/station_guide/
[osaka-metro-station-zh]: https://subway.osakametro.co.jp/cn/station_guide/
[osaka-metro-station-en]: https://subway.osakametro.co.jp/en/station_guide/
[kyoto-subway-operating-km]: https://data.city.kyoto.lg.jp/resource/?id=125
[kyoto-subway-white-paper-2024]: https://www.city.kyoto.lg.jp/kotsu/cmsfiles/contents/0000073/73257/hakusyo06.pdf
[kyoto-subway-travel-time]: https://www2.city.kyoto.lg.jp/kotsu/webguide/ja/tika/travel_time.html
[kyoto-subway-line-overview]: https://www.city.kyoto.lg.jp/kotsu/page/0000094752.html
[kyoto-subway-diamond-2025]: https://www.city.kyoto.lg.jp/kotsu/page/0000336506.html
[kyoto-subway-station-zh]: https://www2.city.kyoto.lg.jp/kotsu/webguide/files/tikamap/sc.pdf
[kyoto-subway-station-en]: https://www2.city.kyoto.lg.jp/kotsu/webguide/en/tika/travel_time.html
[odpt-kyoto-subway-gtfs]: https://ckan.odpt.org/dataset/kyoto_municipal_transportation_kyoto_city_subway_gtfs
[odpt-basic-license]: https://developer.odpt.org/terms/data_basic_license.html
[kinki-through-operation]: https://wwwtb.mlit.go.jp/kinki/content/000324368.pdf
[odpt-kyoto-subway-resource]: https://ckan.odpt.org/dataset/kyoto_municipal_transportation_kyoto_city_subway_gtfs/resource/e5ad5273-fd1f-4c80-b5c8-cdfcde2c4bd8
[odpt-developer]: https://developer.odpt.org/
[odpt-developer-guideline]: https://developer.odpt.org/terms/data_basic_use_guideline.html
[odpt-license-comparison]: https://challenge2025.odpt.org/materials/webinar01-01-3.pdf
[jr-west-kyoto-shinosaka-km]: https://tickets.jr-odekake.net/shohindb/view/consumer/tokutoku/download.html?fileId=20251016182529564&newwindow=true
[kintetsu-guidebook-zh]: https://www.kintetsu.co.jp/foreign/guidebook/chinese-kan/pdf/img-krp5day-zh-kan.pdf
[kyoto-subway-map-zh-2024]: https://www.city.kyoto.lg.jp/kotsu/cmsfiles/contents/0000008/8995/kantai_240529.pdf
