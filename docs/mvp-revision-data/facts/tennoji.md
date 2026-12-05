# 天王寺：站、停靠服务、换乘成员

本表查阅日为 2026-12-04。服务日、时刻均按日本当地日期和时间。区间时刻表的到发栏可证明当天排定停靠。通过符号、空格、线路图和站台的一般指引分别保留其原有含义。现场应到、实到和临时停运记录仍缺。资料未给出的有效期起止均记为 `null`，查阅日只表示本次证据观察时间。

## 一、JR 站实际所属线路

设施成员 `sk:station:kansai:jr-west-tennoji`，运营商 `sk:operator:jp:jr-west`，产品复合体 `sk:complex:kansai:tennoji`。图 6 这三条所属线与开工树的 `railLineIds` 一致，但站号字段为 `null`。站名官方写法为 天王寺 / てんのうじ / Tennoji。

| 命题 | 稳定线路 ID | 营业名称、站号 | 办理方向及原页定位 | 适用时间 |
| --- | --- | --- | --- | --- |
| T-L01 | `sk:line:kansai:jr-west-loop` | 大阪環状線 / Osaka Loop Line / 大阪环状线，O → JR-O01 | [天王寺 JR 构内图](https://eki.jr-odekake.net/premises?id=0620831) →「のりば案内」内回经鹤桥、京桥 11/12 番，外回经弁天町、西九条 14/17/18 番。站号见[JR 编号图，第 1 页](https://www.jr-odekake.net/eki/pdf/stationnumber.pdf#page=1) 的 Tennoji 标注。 | 站图版 2026-11-02，现行站台表于查阅日核对 |
| T-L02 | `sk:line:kansai:jr-west-yamatoji` | 法定线名 関西本線，营业案内 大和路線 / Yamatoji Line / 大和路线，Q → JR-Q20 | [大和路线上行区间表](https://timetable.jr-odekake.net/line-timetable/2298?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) 标题并列本线名。[JR 构内图](https://eki.jr-odekake.net/premises?id=0620831) → 王寺、奈良侧 15/16 番，JR 难波侧 17/18 番。[JR 编号图](https://www.jr-odekake.net/eki/pdf/stationnumber.pdf#page=1) Tennoji。 | 上行表 2026-12-04，站图版 2026-11-02 |
| T-L03 | `sk:line:kansai:jr-west-hanwa` | 阪和線 / Hanwa Line / 阪和线，R → JR-R20 | [JR 构内图](https://eki.jr-odekake.net/premises?id=0620831) → 鳳・和歌山侧 1/3/4/7/8/15 番。[JR 编号图](https://www.jr-odekake.net/eki/pdf/stationnumber.pdf#page=1) Tennoji。[JR 営業線区表](https://www.westjr.co.jp/company/info/issue/data/pdf/data2026_07.pdf#page=2) 阪和線起点。 | 站图版 2026-11-02，営業線区为 2026 年版 |

R/S 分岔在日根野。JR 构内图在天王寺的「のりば案内」也使用「関西空港線」「きのくに線」「和歌山線」指引相应搭车方向。把这些作为营业引导或列车经路登记，所属线仍为上表三条。西九条换乘 Universal City 一般指引和当天确有部分直通普通列车是两条关系，分别取证。 [JR 构内图](https://eki.jr-odekake.net/premises?id=0620831) · [机场线范围及服务](airport.md)

## 二、该站当天排定停靠服务

每行以本站到发栏定位一班代表列车。表中命题 ID 稳定，车次键包含服务日、运营商、方向和列车番号，跨线改号时仍保留各区间的原号。服务库已有的两个 ID 组见表后，其余命题当前没有同范围生产服务 ID。站台号是车次行的属性。

| 命题 | 服务或服务分支 | 方向与停靠读数（JST） | 2026-12-04 运营商原页、所在列 |
| --- | --- | --- | --- |
| T-S01 | 大阪环状线 普通 | 内回鹤桥侧 04:49 发。外回西九条侧 04:52 发 | [内回](https://timetable.jr-odekake.net/line-timetable/2861?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) 1303 列／天王寺始发。[外回](https://timetable.jr-odekake.net/line-timetable/2863?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) 1306 列／天王寺始发 |
| T-S02 | 関空快速 | 下行关西机场 05:25 发，3 番。上行机场往大阪方面 08:55 到，18 番 | [下行固定日](https://timetable.jr-odekake.net/line-timetable/2280?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) 5101M 列。[上行固定日](https://timetable.jr-odekake.net/line-timetable/2283?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) 4120M 列 |
| T-S03 | 紀州路快速 | 下行和歌山方向 06:13 发。上行和歌山经天王寺往大阪方面 08:55 到 | [下行](https://timetable.jr-odekake.net/line-timetable/2280?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) 5505H。[上行](https://timetable.jr-odekake.net/line-timetable/2283?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) 4520H。两列在部分区间与关空快速同刻，日根野以南目的地分开 |
| T-S04 | 関空特急 はるか / HARUKA | 关西机场方向 1 号 06:37 发，15 番。京都侧 2 号 07:20 到，18 番 | [下行](https://timetable.jr-odekake.net/line-timetable/2280?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) 1001M。[上行](https://timetable.jr-odekake.net/line-timetable/2283?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) 1002M |
| T-S05 | 特急 くろしお | 南纪方向 1 号 07:59 发。新大阪侧 2 号 06:00 到 | [下行](https://timetable.jr-odekake.net/line-timetable/2280?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) 51M。[上行](https://timetable.jr-odekake.net/line-timetable/2283?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) 2052M。停靠天王寺和驶入机场支线是独立命题 |
| T-S06 | 阪和线 普通／区間快速／快速／R快速 | 下行阪和方向分别 05:11、07:02、07:23、19:22 发。反向本站到可见 05:07 普通、06:54 区间快速、05:48 快速、06:08 R快速 | [下行](https://timetable.jr-odekake.net/line-timetable/2280?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) 1505H、2301H、3101H、3123H。[上行](https://timetable.jr-odekake.net/line-timetable/2283?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) 1502H、2302H、3102H、3104H |
| T-S07 | 直通快速 | 从关西机场出发，天王寺往大阪侧 06:36 到，外回 06:38 发 | [关西机场线・阪和线上行](https://timetable.jr-odekake.net/line-timetable/2283?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) 与[大阪环状线外回](https://timetable.jr-odekake.net/line-timetable/2863?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) 均定位 4302M。当天另一方向同种别停靠 `null` |
| T-S08 | 大和路线 普通、区間快速、快速、Q快速、Q区間快速、大和路快速、Q大和路快速 | 王寺・奈良方向 05:18、06:45、18:41、07:19、20:07、10:00、10:15 发，按左栏顺序 | [大和路线上行](https://timetable.jr-odekake.net/line-timetable/2298?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) 天王寺／発，对应 1704K、302Y、414K、304K、430Y、3338K、3340K。[大和路线下行](https://timetable.jr-odekake.net/line-timetable/2299?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) 普通 1701K 在天王寺 05:09 发。环状线段和大和路线段种别显示可变，按各原表列读取 |
| T-S09 | 通勤特急 らくラクやまと | 王寺・奈良方向 20:05 发，反向 07:57 发 | [大和路线上行](https://timetable.jr-odekake.net/line-timetable/2298?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) 1092M 与[下行](https://timetable.jr-odekake.net/line-timetable/2299?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) 1091M，天王寺発。[专列页](https://www.jr-odekake.net/railroad/train/rakuraku_yamato/) 停车站 |
| T-S10 | 直通 JR ゆめ咲線的普通 | 往樱岛 07:58 发。从樱岛侧到天王寺 09:19 到 | [往樱岛](https://timetable.jr-odekake.net/line-timetable/2278?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) 2363E。[反向](https://timetable.jr-odekake.net/line-timetable/2279?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) 1376E。各列在原表两段都有到发，其他标注西九条换乘的列车维持原义 |

生产 ID：环状线普通 `sk:service:kansai:jr-west-loop-local-forward`／`sk:service:kansai:jr-west-loop-local-reverse` 的既有 stop 列表已含天王寺。方向以各 pattern 的站序解释。`sk:service:kansai:jr-west-haruka-forward`／`sk:service:kansai:jr-west-haruka-reverse` 当前只覆盖京都—新大阪，本站关系是待落地的新证据。其余日期行以命题 ID＋日期＋方向＋车次定位，后续由 W1-S2 分配生产 pattern ID。参见 `route-services.ts` 的 `specs`。

无排定停靠证据的样例 T-U01：共同画在京阪神图上的「新快速」不能据图加入天王寺。按本站所核时刻范围保留 `null`，后续以明确车次、日期和本站到发原页补证。T-U02：T-S07 的机场侧反方向、T-S09 除表内样例以外的日期或列车以及 T-S10 逐趟直通均须按各自日期/车次评估。

### 独立复核样例

| 命题 | 复核路径 | 结论 |
| --- | --- | --- |
| T-L01 | Terra 独立打开 JR 天王寺构内图 → 在来线站台栏，核对内回和外回。站图版本 2026-11-02 | 支持 JR 天王寺所属大阪环状线。内回 11/12、外回 14/17/18 |
| T-S02 | Terra 独立打开 JR 2280 当日区间表，看到 2026-12-04 和往关西机场、和歌山的下行标题。列车番号第 5 个车次 5101M，与天王寺／発对列 | 确认 05:25 排定停靠。本次另从固定日 HTML 的「天王寺のりば」同列读得 3 番，Terra 的独立复核范围为服务日期、方向和排定发车时刻 |

## 三、同一产品复合体的其他运营商成员

| 命题 | 稳定设施 ID、运营商 | 线路 / 站号、方向 | 换乘依据与有效日 |
| --- | --- | --- | --- |
| T-C01 | `sk:station:kansai:osaka-metro-tennoji`，`sk:operator:jp:osaka-metro` | `sk:line:kansai:osaka-metro-midosuji` 御堂筋線 / Midosuji Line / 御堂筋线 M23，新大阪侧与なかもず侧。`sk:line:kansai:osaka-metro-tanimachi` 谷町線 / Tanimachi Line / 谷町线 T27，大日侧与八尾南侧 | [M23 站页](https://subway.osakametro.co.jp/station_guide/M/m23/) 与 [T27 站页](https://subway.osakametro.co.jp/station_guide/T/t27/) 的站名、线路、时刻表方向及构内图。站内两地铁线有专用换乘通道。JR 换乘经独立闸口。[JR 连接交通](https://eki.jr-odekake.net/transfer?id=0620831)。动态站页查阅日 2026-12-04 |
| T-C02 | `sk:station:kansai:kintetsu-osaka-abenobashi`，`sk:operator:jp:kintetsu` | `sk:line:kansai:kintetsu-minamiosaka` 南大阪線 / Minami-Osaka Line / 南大阪线 F01，往河堀口侧，本站始终点 | [F 南大阪线站号图](https://www.kintetsu.co.jp/station/index.html?route=o) F01，「乗り換え」。[大阪阿部野桥构内图](https://www.kintetsu.co.jp/soukatsu/kounai/abenobashi.html) 2026-08-01 版，「のりかえ案内」经西改札分别到 JR、M、T 闸口，标示设有无台阶路线 |
| T-C03 | 阪堺电轨 天王寺駅前 / Tennoji-Ekimae，外部参照 HN 01（既有产品站、线路 ID 均 `null`） | 上町線 / Uemachi Line / 上町线 HN，往阿倍野—住吉侧，时刻可见浜寺駅前及我孫子道方向 | [阪堺站页](https://www.hankai.co.jp/route/hn01) 站头、时刻表。[阪堺路線図](https://www.hankai.co.jp/route/) 上町线。[大阪阿部野桥构内图](https://www.kintetsu.co.jp/soukatsu/kounai/abenobashi.html) 西闸至阪堺站。相邻可步行，产品复合体目前包含 JR、Metro、近铁三个成员。此处登记外部站。查阅日 2026-12-04 |

实体反例 T-X01：Osaka Metro 阿倍野 / Abeno 为相邻下一站（T28、`sk:station:kansai:osaka-metro-ksj-007460`），与 M23/T27 天王寺及 F01 大阪阿部野桥分列。相似站名与地上邻接不产生换乘边或合并。 [阿倍野站页](https://subway.osakametro.co.jp/station_guide/T/t28/)
