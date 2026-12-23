# Dispatch Report — P4-S6-D1 名古屋、札幌（含大通）站内 3D 数据包

- **Status**: `READY_FOR_MERGE`
- **Branch**: `claude/p4-hubs-nagoya-sapporo-f01682`
- **Base Commit**: `e74c274`
- **Head Commit**: 本报告所在提交；最后一个代码提交为 `2ddd183`，之后合入了 `integration/phase-4`（`b081f83`）
- **Model Used**: Claude Opus 5.6
- **资料查阅日**: 2026-12-23

## 1. Owned Paths Check

改动在 `ownedPaths` 内，另有一处例外：`tests/hubs.test.ts` 的穷举用例时限由 20 秒改为 60 秒，由主控授权。没有新增依赖，`pnpm-lock.yaml` 未改。

```text
docs/dispatch/reports/p4-hubs-nagoya-sapporo.md
packages/data-stations/package.json          （只加 ./nagoya、./sapporo 与描述）
packages/data-stations/src/index.ts          （只加两行导出）
packages/data-stations/src/nagoya.ts、src/nagoya/**
packages/data-stations/src/sapporo.ts、src/sapporo/**
packages/data-stations/tests/nagoya.test.ts、tests/sapporo.test.ts
packages/data-stations/tests/hubs.test.ts    （只改一处时限）
```

`src/nagoya/hub-builder.ts` 是通用录入工具，不含名古屋内容，札幌直接引用。这是两个数据包之间唯一的依赖。

登记行与 P4-S6-D2 冲突，已在本分支解决，两边都保留。

## 2. Milestones Completed

| 枢纽 | M1 来源、楼层、站台 | M2 检票口、垂直移动、换乘 | M3 寻路与三维核看 |
| --- | --- | --- | --- |
| 名古屋 | `0ece2c4` | `0ece2c4` | `0ece2c4` |
| 札幌 | `474b4dc` | `474b4dc` | `474b4dc`，看图后调整 `2ddd183` |

**偏离派单**：每个里程碑应单独提交，实际每处枢纽的三个里程碑合成一笔，札幌另加一笔看图后的调整。

### 规模

| 项目 | 名古屋 | 札幌（含大通） |
| --- | --- | --- |
| 地点 | 355：站台 18、大厅 36、通道 29、设施落脚点 253、出入口 19 | 415：站台 13、大厅 24、通道 60、设施落脚点 269、出入口 49 |
| 连接 | 501：步行 308、检票口 27、楼梯 95、扶梯 45、电梯 26 | 527：步行 342、检票口 16、楼梯 97、扶梯 39、电梯 33 |
| 楼层 | 7：B4F–B1F、M1F、1F、2F | 7：B4F–B1F、M1F、1F、2F |
| 运营商 / 车站实体 / 线路 / 来源 / 外链 | 5 / 5 / 9 / 14 / 5 | 2 / 3 / 6 / 11 / 2 |
| 推定连接 | 0 | 0 |
| 无台阶状态未知的连接 | 13 | 25 |

### 站台 ID 对照表

写入后不再改名。

**名古屋**

| 站台 ID | 运营商 | 线路 | 番线 | 模型楼层 |
| --- | --- | --- | --- | --- |
| `sk:place:nagoya:jr-central-platform-2` | JR東海 | 東海道線 | 2 | 2F |
| `sk:place:nagoya:jr-central-platform-3-4` | JR東海 | 東海道線 | 3・4 | 2F |
| `sk:place:nagoya:jr-central-platform-5-6` | JR東海 | 東海道線 | 5・6 | 2F |
| `sk:place:nagoya:jr-central-platform-7-8` | JR東海 | 中央線 | 7・8 | 2F |
| `sk:place:nagoya:jr-central-platform-10-11` | JR東海 | 中央線、関西線 | 10・11 | 2F |
| `sk:place:nagoya:jr-central-platform-12-13` | JR東海 | 関西線 | 12・13 | 2F |
| `sk:place:nagoya:shinkansen-platform-14-15` | JR東海 | 東海道・山陽新幹線 | 14・15 | 2F |
| `sk:place:nagoya:shinkansen-platform-16-17` | JR東海 | 東海道・山陽新幹線 | 16・17 | 2F |
| `sk:place:nagoya:aonami-platform-1-2` | あおなみ線 | あおなみ線（西名古屋港線） | 1・2 | 2F |
| `sk:place:nagoya:kintetsu-platform-1` | 近畿日本鉄道 | 近鉄名古屋線 | 1 | B1F |
| `sk:place:nagoya:kintetsu-platform-4-5` | 近畿日本鉄道 | 近鉄名古屋線 | 4・5 | B1F |
| `sk:place:nagoya:kintetsu-platform-3-4-arrivals` | 近畿日本鉄道 | （降车专用） | 3・4 | B1F |
| `sk:place:nagoya:kintetsu-platform-2-3` | 近畿日本鉄道 | 近鉄名古屋線 | 2・3 | B1F |
| `sk:place:nagoya:meitetsu-platform-1` | 名古屋鉄道 | 名古屋本線 | 1 | B1F |
| `sk:place:nagoya:meitetsu-platform-2-3` | 名古屋鉄道 | 名古屋本線 | 2・3 | B1F |
| `sk:place:nagoya:meitetsu-platform-4` | 名古屋鉄道 | 名古屋本線 | 4 | B1F |
| `sk:place:nagoya:subway-higashiyama-platform-1-2` | 名古屋市営地下鉄 | 東山線 | 1・2 | B2F |
| `sk:place:nagoya:subway-sakuradori-platform-3-4` | 名古屋市営地下鉄 | 桜通線 | 3・4 | B4F |

近铁 3・4 番线在两侧都有站台：`kintetsu-platform-3-4-arrivals` 只供下车，乘车站台是另外两座。

**札幌（含大通）**

| 站台 ID | 运营商 | 线路 | 番线 | 模型楼层 |
| --- | --- | --- | --- | --- |
| `sk:place:sapporo:jr-platform-2` | JR北海道 | 函館線 | 2 | 2F |
| `sk:place:sapporo:jr-platform-3-4` | JR北海道 | 函館線 | 3・4 | 2F |
| `sk:place:sapporo:jr-platform-5-6` | JR北海道 | 千歳線 | 5・6 | 2F |
| `sk:place:sapporo:jr-platform-7-8` | JR北海道 | 千歳線、函館線 | 7・8 | 2F |
| `sk:place:sapporo:jr-platform-9-10` | JR北海道 | 千歳線、函館線 | 9・10 | 2F |
| `sk:place:sapporo:jr-platform-11` | JR北海道 | 札沼線（学園都市線） | 11 | 2F |
| `sk:place:sapporo:subway-sapporo-namboku-platform-1-2` | 札幌市営地下鉄 | 南北線 | 1・2 | B2F |
| `sk:place:sapporo:subway-sapporo-toho-platform-1-2` | 札幌市営地下鉄 | 東豊線 | 1・2 | B2F |
| `sk:place:sapporo:subway-odori-namboku-platform-2` | 札幌市営地下鉄 | 南北線 | 2 | B2F |
| `sk:place:sapporo:subway-odori-namboku-platform-1` | 札幌市営地下鉄 | 南北線 | 1 | B2F |
| `sk:place:sapporo:subway-odori-tozai-platform-3-4` | 札幌市営地下鉄 | 東西線 | 3・4 | B3F |
| `sk:place:sapporo:subway-odori-toho-platform-2` | 札幌市営地下鉄 | 東豊線 | 2 | B4F |
| `sk:place:sapporo:subway-odori-toho-platform-1` | 札幌市営地下鉄 | 東豊線 | 1 | B4F |

### 统一楼层

- **名古屋**：M1F 是名铁检票层与近铁连络桥。名铁把自家站台印成 B2F，近铁把同一高度印成 B1F，两者之间的换乘口不画台阶，所以统一为 B1F。
- **札幌**：M1F 是 JR 图上的「地下1階」。南北线检票口也叫 B1，但两者之间有楼梯和电梯，实际低一层，所以地铁用 B1F。东丰线检票口 JR 印作 B2F，与南北线检票口之间是无台阶缓坡，模型画在同一层。
- **大通**：图上印的 B1–B4 已对照原图重新核对，直接采用。

各家原始层号写在楼层备注里，矛盾逐条登记在 `unconfirmed.ts`。

### 寻路穷举

端点是全部站台与出入口，逐步核对付费区边界、设施类型与连续性。

| 枢纽 | 端点 | 有序对 | 标准可达 | 只走电梯可达 | 只走电梯不可达 |
| --- | --- | --- | --- | --- | --- |
| 名古屋 | 37 | 1332 | 1332 | 872 | 460 |
| 札幌 | 62 | 3782 | 3782 | 702 | 3080 |

- 两处枢纽的任意两座站台之间，两种模式都走得通。
- 没有路线穿过第三家公司的付费区。

### 走不通的原因

全部是「只走电梯」模式，且至少一端是下列出入口：

- **名古屋 7 处**：地铁 1、3、5、7、13 番，近铁正面口，名铁名駅通口。官方图上只有楼梯或扶梯。近铁与名铁两处在同一段人行道上，彼此可通，但没有图画出它们与电梯相连的地面道路。
- **札幌 13 处**：さっぽろ 3、6、8、9、10、13、15B、16、17、19、20、21、22 番。
- **大通 22 处**：1、2、5、6、10、12、13、15、16、17、19、20、23、24、26、27、31–36 番。

出口本身没有电梯是现实如此。出口之间的地面人行道没有任何图可依据，属于资料不足；模型不把它们连起来，所以这些出口在模型里没有无台阶路线。

### 换乘判定

| 关系 | 判定 | 依据 |
| --- | --- | --- |
| JR 东海在来线 ↔ 新干线 | 改札内，过 1 个换乘检票口 | JR 东海构内图 |
| JR 东海在来线 ↔ 近铁 | 改札内，过 1 个换乘检票口 | 近铁构内图 |
| JR 东海在来线 ↔ あおなみ线 | 改札内，过 1 个换乘检票口 | あおなみ线构内图 |
| 名铁 ↔ 近铁 | 改札内，过 1 个换乘检票口 | 名铁与近铁构内图 |
| 东山线 ↔ 樱通线 | 同一付费区，不过闸 | 名古屋市构内图 |
| 名古屋其余各对 | 出站再进站，过 2 个检票口 | 各社构内图 |
| JR 札幌 ↔ 地铁 | 出站再进站 | JR 北海道与札幌市构内图 |
| さっぽろ 南北线 ↔ 东丰线 | **出站再进站**，30 分钟内；纸质票走两条线南改札口的黄色机器 | 札幌市「さっぽろ駅での乗り換え方法」 |
| 大通 三线之间 | 同一付费区，不过闸 | 札幌市构内图 |

只走电梯时，名古屋的近铁 ↔ JR、あおなみ线 ↔ JR 改为出站再进站，因为模型里经换乘检票口的走法没有全程电梯。

### 三维核看

用仓内现有预览页打开 3D 与 2D，临时脚本在仓外，用完已停。页面报错 0，绘制调用最多 9 次。

- 名古屋 29 张：`E:\Workteree\SENKIRO-evidence\2026-12-23\p4-hub-nagoya\`
- 札幌 29 张：`E:\Workteree\SENKIRO-evidence\2026-12-23\p4-hub-sapporo\`

**看图后的改动**

1. 札幌 1F 平面图原先被分成 20 栏，无法阅读。原因是平面图按楼面间距分栏，而各出口街面相距太远。把部分出口前的示意人行道画长，现在是一张图。各段之间仍留空隙，没有增加任何连接，寻路结果不变；测试固定了这两点。
2. 札幌 3D 首页的大通一侧立柱很密。大通有 28 个出入口加多组直达楼梯，设施数量属实。站名、楼层牌和路线都能看清，单层视图没有遮挡，因此保留。

### 名铁与札幌的手册核对

按主控补充，用 `jp-led-signage-reference.md` §4.2、§5.1 核对番线、方向和站名。

| 项目 | 结果 |
| --- | --- |
| 名铁 1 番（岐阜、犬山、津岛） | 一致 |
| 名铁 4 番（丰桥、机场、河和） | 一致 |
| 名铁 2・3 番 | 有出入。手册写「特别车专用上下车站台」，名铁官方图写的是所有乘客都在这里下车，只有特别车乘客在这里上车。按官方图录入 |
| JR 札幌 快速エアポート | 手册没写番线，运行方向没有矛盾 |

手册没附来源，所以没有列为数据来源。电子屏不在本单范围，没有画。

### 未确认事项

逐条写在两个 `unconfirmed.ts`（名古屋 14 条、札幌 21 条），包括缺什么、查过哪里、模型怎样处理。影响较大的：

- **无台阶未核实**：名铁唯一到地面的电梯在广小路口旁，名铁与其他各社之间的无台阶路线都经过这段街面；札幌是 JR 地下 1 层和地下步行空间。界面会标出「无台阶未核实」。
- **札幌在施工**：JR 部分依据 2026-10-21 的案内图，停用的楼梯、扶梯和电梯没有画。东侧一处楼梯 1F 图画叉、地下图写可用，没有建模。
- **距离缩短**：地下步行空间实际有几个街区长，模型画得很短，沿途出口没有建模。
- **大通**：7、8、11、22、25、30 番的标签指不清具体楼梯，没有建模，8 番和 30 番旁的地面电梯已建模；3、4、9 番封闭，图上没写年份。
- **番线方向**：JR 札幌只有 5・6 番和 11 番有官方文字，其余依据维基百科。
- **站台门**：JR 札幌、名铁和部分 JR 东海、近铁番线没有资料，留空。门的位置没有任何来源，`doorSyncAllowed` 为 `false`。
- **扶梯方向**：没有录入，模型里两个方向都能走。

## 3. Verification Results (Real Runs Only)

在合入最新 `integration/phase-4` 之后的 `b081f83` 上运行，之后只增加了本报告。

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `pnpm check` | `0` | Biome 1356 个文件无问题；类型检查 27/27，无缓存 |
| `pnpm --filter @senkiro/data-stations test` | `0` | 8 个文件、85 项通过，其中名古屋 12 项、札幌 12 项 |
| `pnpm build` | `0` | 27/27，无缓存 |
| 预览截图脚本（仓外，两处枢纽） | `0` | 页面报错 0 |

首次合入后，主控在多会话并行时测得穷举用例超时，断言没有失败。名古屋、札幌的穷举用例随后加了 60 秒时限，断言和数据没有改。改后 `vitest run --maxWorkers=2` 85 项全过；机器繁忙时用默认并行数跑过两次，名古屋与札幌通过，难波的同类用例超过默认的 5 秒。

集成树上的 `pnpm check`、`pnpm test`、`pnpm build` 在合入后运行，结果写在回交消息里。`pnpm test:e2e` 没有运行，派单未要求。

## 4. Contract Requests

横滨报告 §4 与难波・三宫报告 §4 已列的缺口不重复。新增：

1. **录入工具归位**：`nagoya/hub-builder.ts` 与 `namba/hub-model.ts` 作用相近，建议合并后移到公共目录。
2. **运营商配色**：`station-3d` 的 `OPERATOR_TINTS` 没有 `ksj-` 开头的付费区和 `jr-central-shinkansen`，这些区域显示为通用灰色。建议补上。
3. **同一运营商多座车站**：さっぽろ与大通共用一个付费区名。跨站路线目前靠过闸次数判断，没有「出站换乘」标记，30 分钟再入场规则也没有字段。
4. **平面图分栏**：互不相连的街面超过 11 块时，`floorLayout` 不再上下堆叠，每块各占一栏。建议给小块街面单独的排法。
5. **3D 出口立柱**：出口很多的枢纽，建议首页弱化通往地面的楼梯井。
6. **登记点**：两处枢纽还没有接进网页应用，需要改的文件与横滨报告 §4 相同。

## 5. Open-Source & Honesty Self-Check

- [x] 没有密钥、令牌、`.env` 或 `data/raw/`
- [x] 没有编造的车站、票价或时刻信息；未知用 `null`
- [x] 官方构内图只用来核对事实，没有描摹或入库；没有商标图形
- [x] 坐标是示意，数据、楼层备注和界面说明都写明
- [x] 没有核实的中文名保留日语原文（如 栄町、宮の沢、真駒内）
- [x] 无合成票证数据

## 6. 来源

用途与条款网址写在各自的 `sources.ts`。

**名古屋**

| 来源 | 许可 |
| --- | --- |
| [国土交通省　国土数値情報（鉄道データ）N02 2025年度版](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html) | CC BY 4.0 |
| [JR東海　名古屋駅 駅構内図](https://railway.jr-central.co.jp/station-guide/shinkansen/nagoya/map.html) | Publisher rights reserved. Consulted for station facts only. |
| [JR東海　名古屋駅 バリアフリー](https://railway.jr-central.co.jp/station-guide/shinkansen/nagoya/barrier-free.html) | Publisher rights reserved. Consulted for station facts only. |
| [名古屋鉄道　名鉄名古屋駅 構内図・立体図・バリアフリー経路図](https://www.meitetsu.co.jp/train/station_info/line01/station/1201.html) | Publisher rights reserved. Consulted for station facts only. |
| [名古屋铁道　无障碍信息（简体中文）](https://www.meitetsu.co.jp/chs/train/route/barrier_free/index.html) | Publisher rights reserved. Consulted for station facts only. |
| [近畿日本鉄道　近鉄名古屋駅 構内図](https://www.kintetsu.co.jp/soukatsu/kounai/pdf/nagoya.pdf) | Publisher rights reserved. Consulted for station facts only. |
| [近畿日本鉄道　のりかえ案内 名古屋駅から JR線（段差なく乗換可能なルート）](https://www.kintetsu.co.jp/station/station_info/pdf/Kintetsu-Nagoya_BF_01.pdf) | Publisher rights reserved. Consulted for station facts only. |
| [近畿日本鉄道　のりかえ案内 名古屋駅から 地下鉄東山線・桜通線（段差なく乗換可能なルート）](https://www.kintetsu.co.jp/station/station_info/pdf/Kintetsu-Nagoya_BF_04.pdf) | Publisher rights reserved. Consulted for station facts only. |
| [近畿日本铁道　从新干线站出发（简体中文）](https://www.kintetsu.co.jp/foreign/chinese-kan/access/superexpress.html) | Publisher rights reserved. Consulted for station facts only. |
| [名古屋市交通局　地下鉄駅構内図（交差駅）名古屋駅 H08・S02](https://data.bodik.jp/dataset/6f6485f7-19d9-47ec-a1bd-f740f442d2fe) | CC BY 4.0 |
| [あおなみ線（名古屋臨海高速鉄道）　名古屋駅 駅構内図](https://www.aonamiline.co.jp/train/an01-nagoya) | Publisher rights reserved. Consulted for station facts only. |
| [名古屋观光会展局　市内交通（简体中文）](https://www.nagoya-info.jp/zhcn/access/traffic/) | Publisher rights reserved. Consulted for station facts only. |
| [交通エコロジー・モビリティ財団　らくらくおでかけネット 名古屋駅](https://www.ecomo-rakuraku.jp/ja/station/名古屋/) | No reproduction, no commercial use. Consulted for station facts only. |
| [ウィキペディア日本語版　名古屋駅・名鉄名古屋駅・近鉄名古屋駅](https://ja.wikipedia.org/wiki/名古屋駅) | CC BY-SA 4.0 |

**札幌**

| 来源 | 许可 |
| --- | --- |
| [国土交通省　国土数値情報（鉄道データ）N02 2025年度版](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html) | CC BY 4.0 |
| [JR北海道　札幌駅 新幹線工事に伴う影響について（1階・地下1階 案内図、立体図）](https://www.jrhokkaido.co.jp/construction/) | Publisher rights reserved. Consulted for station facts only. |
| [JR北海道　札幌駅 11番ホームの使用開始について](https://www.jrhokkaido.co.jp/CM/Info/press/pdf/220817_KO_sapporo_st.pdf) | Publisher rights reserved. Consulted for station facts only. |
| [JR北海道・札幌駅総合開発　お客様通路の切替について（地下鉄東豊線さっぽろ駅とJR札幌駅）](https://www.jrhokkaido.co.jp/construction/pdf/information20240118.pdf) | Publisher rights reserved. Consulted for station facts only. |
| [JR北海道　新幹線工事に伴う札幌駅東西コンコースへの影響について（通路幅員縮小等）](https://www.jrhokkaido.co.jp/CM/Info/press/pdf/20240118_KO_turohukuinsyukusyou.pdf) | Publisher rights reserved. Consulted for station facts only. |
| [札幌市交通局　さっぽろ駅 構内図（南北線 N06・東豊線 H07）](https://www.city.sapporo.jp/documents/23641/sapporo.pdf) | Publisher rights reserved. Consulted for station facts only. |
| [札幌市交通局　大通駅 構内図（南北線 N07・東西線 T09・東豊線 H08）](https://www.city.sapporo.jp/documents/23641/oodooriekikounaizu355.pdf) | Publisher rights reserved. Consulted for station facts only. |
| [札幌市交通局　さっぽろ駅での乗り換え方法](https://www.city.sapporo.jp/st/s110/127449.html) | Publisher rights reserved. Consulted for station facts only. |
| [交通エコロジー・モビリティ財団　らくらくおでかけネット 大通駅・札幌駅](https://www.ecomo-rakuraku.jp/ja/station/odori) | No reproduction, no commercial use. Consulted for station facts only. |
| [ウィキペディア日本語版　札幌駅・さっぽろ駅・大通駅](https://ja.wikipedia.org/wiki/さっぽろ駅) | CC BY-SA 4.0 |
| [札幌观光协会　札幌的交通（简体中文）](https://www.sapporo.travel/zh/info/about/transportation-sapporo/) | Publisher rights reserved. Consulted for station facts only. |
