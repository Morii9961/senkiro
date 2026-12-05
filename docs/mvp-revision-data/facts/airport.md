# 关西机场线：线路、日期服务、实际运用证据

命题查阅日为 2026-12-04。排定服务日期按日本当地时间。运营商发布资料的版本或生效点按行标注，欠缺的日期起止、具体编组和车次分配为 `null`。

## 线路与站号

| 命题 / 站 ID | 成员、运营商与线路 | 规范站号与对照 | 定位和效力 |
| --- | --- | --- | --- |
| A-L01 `sk:line:kansai:jr-west-kansai-airport` | `sk:operator:jp:jr-west`。関西空港線 / Kansai-airport Line / 关西机场线。日根野—临空城—关西机场 | 线路方框为 JR S，站号由三站分别登记。R 是阪和线，Nankai 的 NK 单独编号 | [JR 编号图](https://www.jr-odekake.net/eki/pdf/stationnumber.pdf#page=1) 第 1 页左下蓝色机场支线及左上省略 JR- 的图例，图面截至 2020-03-14。[JR 2026 営業線区](https://www.westjr.co.jp/company/info/issue/data/pdf/data2026_07.pdf#page=2) 关西空港线两段。2026-12-04 用[大阪府车站表](https://www.pref.osaka.lg.jp/o130170/kenshi_kikaku/bf_jyoho/jr.html) 对照三站当前文字号。 |
| A-N01 `sk:station:kansai:jr-west-ksj-008072` | 日根野 / ひねの / Hineno / 日根野。JR 西日本，S 与 `sk:line:kansai:jr-west-hanwa` 的 R 分岔 | JR-S45（线路 S）、JR-R45（线路 R） | JR 编号图「Hineno」旁并排双号。大阪府表分别查「JR阪和線」「JR関西空港線」。往机场与往天王寺侧分别核时刻。 |
| A-N02 `sk:station:kansai:jr-west-ksj-007996` | りんくうタウン / Rinkū-town（JR 图面，检索兼容 Rinku Town）/ 临空城，JR 西日本关西机场线 | JR-S46，同址南海空港线 NK 31 | JR 编号图分岔中间站。[JR 构内图](https://eki.jr-odekake.net/premises?id=0622601) 机场方向 2 番、日根野方向 3 番。[南海站页](https://www.nankai.co.jp/traffic/station/rinkutown.html) 站头、JR 接续与 NK 31。 |
| A-N03 `sk:station:kansai:jr-west-ksj-007958` | 関西空港 / かんさいくうこう / Kansai-airport / 关西机场，JR 西日本关西机场线 | JR-S47，南海空港线 NK 32 | JR 编号图 KIX 气泡右侧。[南海空港线路图](https://www.nankai.co.jp/traffic/railway.html?line=airport_line) NK 32。[JR 上行表](https://timetable.jr-odekake.net/line-timetable/2283?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) 起点排定去日根野。 |

A-K01/A-K02：JR 2026 年版「営業線区」表（第 2 页，関西空港線）核出日根野—临空城 4.2 km、临空城—关西机场 6.9 km，后一段列 JR 第二种铁路事业。JR [加算运费说明](https://www.jr-odekake.net/ticket/guide/assets/pdf/kansai01.pdf#page=2) 第 2 页分段表及 [JR 2025 营业线路表](https://www.westjr.co.jp/company/info/issue/data/pdf/data2025_07.pdf#page=2) 交叉确认。A-K01 的生成段为 `sk:segment:kansai:jr-west-kansai-airport-jr-west-ksj-007996-jr-west-ksj-008072`。A-K02 为 `sk:segment:kansai:jr-west-kansai-airport-jr-west-ksj-007958-jr-west-ksj-007996`。两段的 `operatingKm` 均为 `null`。表中距离是营业里程，给 Route/Journey 作受控落地，图上折线长度不参与。南海同址编号及基础设施共用不等同于 JR 服务跨到南海。

## 服务按日期、车次、方向核对

上下行表都用天王寺、日根野、临空城、关西机场行与列车番号对列。表中的「レ」按通过，空格或「||」按该表无本站到发或未走该支线。以下为 2026-12-04 排定代表车次，运营商均为 JR 西日本。时间只有到发证据的行才用于停靠。

| 命题 | 服务与日期车次 | 区间、方向和可复查读数 | 证据 |
| --- | --- | --- | --- |
| A-S01 | 関空快速 / Airport Rapid / 关空快速，5101M、4120M。生产服务 ID `null` | 下行 5101M 天王寺 05:25 发、日根野 05:59 到、临空城 06:04 发、关西机场 06:10 到。上行 4120M 关西机场 08:04 发、临空城 08:10 发、日根野 08:16 到、天王寺 08:55 到 | [下行固定日](https://timetable.jr-odekake.net/line-timetable/2280?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) · [上行固定日](https://timetable.jr-odekake.net/line-timetable/2283?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) |
| A-S02 | 特急はるか / HARUKA / 关空特急 HARUKA，1001M、1002M。既有 `sk:service:kansai:jr-west-haruka-forward` / `sk:service:kansai:jr-west-haruka-reverse` 仅覆盖京都—新大阪 | 下行 1 号天王寺 06:37 发、机场 07:10 到。上行 2 号机场 06:31 发、日根野 06:40 到、天王寺 07:20 到。两班均经临空城不停。示例 1 号在日根野也通过。 | [下行](https://timetable.jr-odekake.net/line-timetable/2280?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) 1001M · [上行](https://timetable.jr-odekake.net/line-timetable/2283?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) 1002M · [JR HARUKA 产品页](https://www.jr-odekake.net/railroad/train/haruka/) |
| A-S03 | 普通 / Local / 普通，3901M、3910M。生产服务 ID `null` | 下行 3901M 临空城 05:38 发、关西机场 05:44 到。当日该车天王寺栏无到发。上行 3910M 机场 23:24 发、临空城 23:30 发，日根野侧终到。 | [下行](https://timetable.jr-odekake.net/line-timetable/2280?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) · [上行](https://timetable.jr-odekake.net/line-timetable/2283?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) 同列机场支线各站 |
| A-S04 | 直通快速 / Direct Rapid / 直通快速，4302M。生产服务 ID `null` | 上行关西机场 05:50 发、临空城 05:55 发、日根野 06:00 到，经阪和线到天王寺 06:36。环状线外回 06:38 发。反向同类命题保留 `null` | [上行](https://timetable.jr-odekake.net/line-timetable/2283?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) · [环状线外回](https://timetable.jr-odekake.net/line-timetable/2863?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) 同车号 |
| A-X01 | 紀州路快速 / Kishuji Rapid / 纪州路快速。`5505H` | 可在天王寺与关空快速 5105M 同时发车，日根野后 5505H 往和歌山。两列机场站的行格不同 | [下行](https://timetable.jr-odekake.net/line-timetable/2280?arv_node=&day=4&dep_node=&hour=&index=&min=&month=12&year=2026) 5505H 与 5105M 对列 |

A-X02 用于 Route 与 Journey 回归：关西机场→临空城可以引用关空快速有停靠的样例，HARUKA 1/2 号停靠关系不得作为同区段的可选乘车腿。旅客可报告其他日期的临时停靠或换车，业务记录保留用户自述来源。A-X03：日期表里 43 号等个别 HARUKA 在日根野有到发，1 号则以通过符号标识。服务级停站推导须保留分支，避免给所有 HARUKA 一份共同全停表。A-X04：`sk:service:kansai:jr-west-haruka-*` 的现有范围仅到新大阪。把已核天王寺或机场记录直接交给该 pattern 会生成断链或报价误判，需由 W1-S2 更新各方向的 stops、经路和票务数据后联测。

## 车系运用

本表的常态候选只表示一手资料支持的适用范围。日期表未载明编组时，用户在 Journey 仍须确认实际乘坐。番台、具体列车与临时运营各有时间维度。

| 命题 | 车系 ID 或外部编号 | 用于服务、区段及时期 | 一手原页与定位 |
| --- | --- | --- | --- |
| A-V01 | `sk:vehicle:jp:jr-west-223`，223系 | 关空/纪州路快速的候选车系有事实支持。2018-03-17 改点资料直接覆盖阪和线天王寺—日根野快速和普通（附例外范围），后续年表列 223/225 统型。2026-12-04 的具体编组及番台仍待交路证据。 | [JR 西日本 2018 改点资料](https://www.westjr.co.jp/press/article/items/171215_00_keihanshin_1.pdf#page=5) 第 5 页天王寺—日根野，及 [JR 西日本公司年表](https://www.westjr.co.jp/company/info/issue/data/pdf/data2026_10.pdf#page=8) 京阪神近郊・阪和線。 |
| A-V02 | `sk:vehicle:jp:jr-west-225`，225系 5000 番台 | JR 西日本商事 2011-12 公告确认 5000 番台用于大阪环状线—机场/和歌山的关空快速和纪州路快速。225 系保留候选，具体车次的车组和该番台适用终点 `null`。 | [JR 西日本公告](https://www.westjr.co.jp/press/article/2011/12/page_1183.html) 首段后，5000 番台与 0 番台用途两句。225 系 0 番台新快速画像不作为关空快速番台事实。 |
| A-V03 | 223 系 0/2500、225 系 5100 番台，系列 ID 同上 | 0/2500 和 5100 记为待查番台，缺直连 2026-12-04 列车、机场区段、具体番台的一手交路表。可用历史阪和线 225 增备资料提示人工查找。 | [JR 西日本 2016 公告目录](https://www.westjr.co.jp/press/?area=9&category=99&month=0&newsSubmit.x=75&newsSubmit.y=18&year=2016) 2016-06-20 阪和线新型 225 系条目。[JR 2018 改点](https://www.westjr.co.jp/press/article/items/171215_00_keihanshin_1.pdf#page=5) 适用线区。 |
| A-V04 | `sk:vehicle:jp:jr-west-281`，281系 | HARUKA 历史基本编组与常态候选。1994-09-04 旅客服务启用。当日 1/2 号的实际编组 `null`。 | [JR 西日本沿革](https://www.westjr.co.jp/company/info/history/) 1994 年 9 月 4 日条。[JR 2019 新车公告](https://www.westjr.co.jp/press/article/2019/06/page_14402.html) 比较既有 281 系和增结 271 系。 |
| A-V05 | JR 西日本 271系，现有车辆目录 series ID `null` | HARUKA 3 辆增结用途。2020-03-14 开始营业，能作为 HARUKA 候选外部车系。生产纳入由 Vehicles 决定。具体车次是否增结保持未知。 | [JR 2019 新车公告](https://www.westjr.co.jp/press/article/2019/06/page_14402.html) 车型、编成、开始时间。[JR 2020 先行展示公告](https://www.westjr.co.jp/press/article/2020/02/page_15655.html) 271 系、运营起日。 |
| A-V06 | 事件史，临时运用 | 2018 年台风恢复期，9 月 8 日起运行区间暂到临空城。JR 指示 HARUKA 旅客在日根野换乘关空快速。仅用于明确时期的历史记录。 | [JR 西日本 2018 运行公告](https://www.westjr.co.jp/press/article/2018/09/page_13015.html) 第 1 项复运区间与换乘。 |
| A-U01 | 现场用途和编组 `null` | 当日普通、直通快速及 JR 关空快速的具体车号、番台，与 HARUKA 具体编成，均待一手交路/运营日志。 | 日期时刻表只支持列车服务和站序。用户自述可保存为自述事实。 |

A-X05：车辆归属同一公司只是检索条件。225 系代表模型无法确定每日车组。JR 西日本图鉴里存在 281 系也不能用在关空快速。271 系仍待正式车辆 ID 落地。南海同址站号、KIX 航空代码、JR 线路 S 和列车产品名 HARUKA 分属不同字段。官方线路方框、图像和照片的授权由 [W0-S2 References 来源表](../../dispatch/mvp-revision/sources.md#官方符号和授权入口反馈-13) 核定，消费者可先使用本表的文字号和线路名。
