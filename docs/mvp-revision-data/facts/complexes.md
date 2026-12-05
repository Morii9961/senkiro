# 四个车站复合体：设施成员与换乘

查阅日均为 2026-12-04。站页未标版本的关系表示查阅日观察，有效期起止 `null`。复合体 ID 用于地图聚合，服务和票价的选站端点用成员站 ID。有闸机证据时，按具体线路对登记。平台、车站闸口、公共通道各有自己的边界。以下站页的线路或换乘图只用来证实站/线路/换乘关系。未逐日核对其中列车停靠，服务字段为 `null`。

## 九段下

`sk:complex:kanto:tokyo-metro-003650`。图 7 选中都营成员，因此详情只列新宿线。该点另有一个东京 Metro 成员，和都营点相近。

| 命题、成员 ID | 运营商 | 所属线 ID、正式标识 | 换乘依据 |
| --- | --- | --- | --- |
| K-C01 `sk:station:kanto:tokyo-metro-003650` 九段下 / Kudanshita | `sk:operator:jp:tokyo-metro` | `sk:line:kanto:tokyo-metro-tozai` 東西線 / Tozai Line / 东西线 T07。`sk:line:kanto:tokyo-metro-hanzomon` 半蔵門線 / Hanzomon Line / 半藏门线 Z06 | [Metro 站页](https://www.tokyometro.jp/station/kudanshita/index.html) 站头和时刻表。 |
| K-C02 `sk:station:kanto:toei-003657` 九段下 / Kudanshita | `sk:operator:jp:toei` | `sk:line:kanto:toei-shinjuku` 新宿線 / Shinjuku Line / 新宿线 S-05 | [都营站页](https://www.kotsu.metro.tokyo.jp/subway/stations/kudanshita.html) 站头、换乘和构内图。[两社联合公告](https://www.kotsu.metro.tokyo.jp/pickup_information/news/pdf/2019/sub_p_20200213_h_01.pdf#page=1) 第 1 页设备 (1)/(2)，共用闸机自 2020-03-14 启用，换乘电梯自 2020-03-28 启用。 |

既有连接 `sk:interchange:kanto:tokyo-metro-003650--toei-003657` 的 `gateType` 可核为 `in_gate`。三线共闸提供无需出闸的换乘。选站提供两个运营商 ID。T07 和 Z06 属于同一个 Tokyo Metro 成员。

## 神保町

`sk:complex:kanto:tokyo-metro-003652`。图 9 的 Tokyo Metro 卡只列 Z，另一成员标 I-10。既有都营设施同时收录三田线与新宿线，单值字段只显示 I-10。

| 命题、成员 ID | 运营商 | 所属线 ID、正式标识 | 换乘依据 |
| --- | --- | --- | --- |
| J-C01 `sk:station:kanto:tokyo-metro-003652` 神保町 / Jimbocho | `sk:operator:jp:tokyo-metro` | `sk:line:kanto:tokyo-metro-hanzomon` 半蔵門線 / Hanzomon Line / 半藏门线 Z07 | [Metro 站页](https://www.tokyometro.jp/station/jimbocho/index.html) 站头和换乘。[2026-09 修订构内图](https://www.tokyometro.jp/station/jimbocho/yardmap/index_print.html) 神保町交差点方面改札及都营换乘层。 |
| J-C02 `sk:station:kanto:toei-003660` 神保町 / Jimbocho | `sk:operator:jp:toei` | `sk:line:kanto:toei-mita` 三田線 / Mita Line / 三田线 I-10。`sk:line:kanto:toei-shinjuku` 新宿線 / Shinjuku Line / 新宿线 S-06 | [都营站页](https://www.kotsu.metro.tokyo.jp/subway/stations/jimbocho.html) 两线路站头、构内图和 Metro 换乘。[东京 Metro 营业指南](https://www.tokyometro.jp/support/guide/operation/pdf/information_20250315.pdf#page=8) 第 8 页都营出闸换乘站名单。 |

既有 `sk:interchange:kanto:tokyo-metro-003652--toei-003660` 可核为 `out_of_gate`。只确认跨社路径，单独的都营线路对之站台间步时保持 `null`。九段下与神保町同为两社相近落点，且在半藏门、新宿两线上相邻。两处各有独立站号和设施 ID，且出闸语义不同，不可并为同站。[都营九段下站下站指引](https://www.kotsu.metro.tokyo.jp/subway/stations/kudanshita.html)

## 饭田桥

`sk:complex:kanto:iidabashi`。图 8 的复合体只列东京 Metro 和都营。运营商另外明确列出 JR 东日本饭田桥换乘，开工树未解析出可选 JR 设施实体。

| 命题、成员 ID | 运营商 | 所属线 ID、正式标识 | 换乘依据 |
| --- | --- | --- | --- |
| I-C01 `sk:station:kanto:tokyo-metro-iidabashi` 飯田橋 / Iidabashi | `sk:operator:jp:tokyo-metro` | `sk:line:kanto:tokyo-metro-tozai` 東西線 / Tozai Line / 东西线 T06。`sk:line:kanto:tokyo-metro-yurakucho` 有楽町線 / Yurakucho Line / 有乐町线 Y13。`sk:line:kanto:tokyo-metro-namboku` 南北線 / Namboku Line / 南北线 N10 | [Metro 站页](https://www.tokyometro.jp/station/iidabashi/index.html) 站头三线。[换乘 FAQ](https://ssl.tokyometro.jp/support/faq_answer?faqno=OpenFAQ-000204&lang=ja) 东西线与有乐町线、南北线出闸。[设备页](https://www.tokyometro.jp/station/iidabashi/accessibility/index.html) 东西线连络通道列在闸外电梯项。 |
| I-C02 `sk:station:kanto:toei-iidabashi` 飯田橋 / Iidabashi | `sk:operator:jp:toei` | `sk:line:kanto:toei-oedo` 大江戸線 / Oedo Line / 大江户线 E-06 | [都营站页](https://www.kotsu.metro.tokyo.jp/subway/stations/iidabashi.html) 站头、Metro 三线和 JR 换乘。[东京 Metro 换乘时间说明](https://www.tokyometro.jp/ticket/guide/transfertime/index.html) 都营大江户线一栏列饭田桥出闸。60 分钟是换乘票务条件，步行实耗暂无。 |
| I-C03 JR 东日本 飯田橋 / Iidabashi，外部键 JR East StationCD=99，库内站 ID `null` | `sk:operator:jp:jr-east` | 中央・総武線各駅停車 / Chuo-Sobu Line (Local) / 中央·总武缓行 JB16。正式线路/候选站关系交 Map 核定纳入范围 | [JR 东日本站页](https://www.jreast.co.jp/estation/station/info.aspx?StationCD=99) 站号和站内图。[Metro 换乘通知](https://www.tokyometro.jp/info/208141.html?height=650&width=816) 指引从 Metro 出口往 JR。两社间独立闸口。 |

既有 `sk:interchange:kanto:tokyo-metro-iidabashi--toei-iidabashi` 可核为 `out_of_gate`。东西线连络道跨空间较长，营业说明和通道即换乘依据。其他线对继续按各闸机证据。JR 外部条目可展示，正式落地前由总控放行相应 ID 与实体。

## 难波

`sk:complex:kansai:osaka-namba`。图 2 显示 4 站 4 社，近铁与阪神的标签重叠在一个点。四个既有 ID 原样保留，南海换乘只用外部参照。

| 命题、成员 ID | 运营商 | 所属线 ID、正式标识 | 换乘依据 |
| --- | --- | --- | --- |
| N-C01 `sk:station:kansai:osaka-metro-namba` なんば / Namba | `sk:operator:jp:osaka-metro` | `sk:line:kansai:osaka-metro-midosuji` 御堂筋線 / Midosuji Line / 御堂筋线 M20。`sk:line:kansai:osaka-metro-yotsubashi` 四つ橋線 / Yotsubashi Line / 四桥线 Y15。`sk:line:kansai:osaka-metro-sennichimae` 千日前線 / Sennichimae Line / 千日前线 S16 | [Metro Y15 站图](https://subway.osakametro.co.jp/station_guide/Y/Y15/map.php) 站头、相互换乘和出口。JR、近铁/阪神、南海位于各自闸口。 [近铁构内图](https://www.kintetsu.co.jp/soukatsu/kounai/nanba.html) 2026-03-14 版列闸口及路线。 |
| N-C02 `sk:station:kansai:kintetsu-osaka-namba` 大阪難波 / Osaka-Namba | `sk:operator:jp:kintetsu` | `sk:line:kansai:kintetsu-namba` 難波線 / Namba Line / 难波线，运营商旅客编组页面列 A「難波線・奈良線」，A01 | [近铁站号与朝向](https://www.kintetsu.co.jp/station/index.html?route=o) A01。[近铁构内图](https://www.kintetsu.co.jp/soukatsu/kounai/nanba.html) 东西两闸、近铁及阪神站台、向 JR/地铁/南海的闸外步行。 |
| N-C03 `sk:station:kansai:hanshin-osaka-namba` 大阪難波 / Osaka-Namba | `sk:operator:jp:hanshin` | `sk:line:kansai:hanshin-namba` 阪神なんば線 / Hanshin Namba Line / 阪神难波线 HS 41，仓库兼容写法 HS-41 | [阪神站页](https://www.hanshin.co.jp/station/osakanamba.html) 双方向时刻表「奈良方面」「尼崎方面」。[阪神官方编号图](https://www.hanshin.co.jp/global/cin/pdf/map.pdf#page=1) HS 41。[阪神站图](https://www.hanshin.co.jp/uploads/guidemap/32c0365128497b7237fdd883eb67bc231e44ee51.pdf#page=1) 2024-07-06 版与近铁构内图交叉定位同一闸内设施。 |
| N-C04 `sk:station:kansai:jr-west-jr-namba` JR難波 / JR Namba | `sk:operator:jp:jr-west` | `sk:line:kansai:jr-west-yamatoji` 大和路線 Q，JR-Q17 | [JR 构内图](https://eki.jr-odekake.net/premises?id=0620833) 天王寺、奈良、高田方向。[JR 编号图](https://www.jr-odekake.net/eki/pdf/stationnumber.pdf#page=1) JR-Namba。[近铁至 JR 路线图](https://www.kintetsu.co.jp/station/station_info/pdf/Osaka-Namba_04.pdf#page=1) 2026-01-20 版，第 1 页从西闸往 OCAT、JR 难波。 |
| N-C05 南海 なんば / Namba，外部 NK 01，库中显式排除，站 ID `null` | 南海电铁，外部 | 南海本線 / Nankai Line / 南海本线。运营商页面另列高野線 / Koya Line / 高野线方向 | [南海站页](https://www.nankai.co.jp/traffic/station/namba.html) 线路、站号。[近铁构内图](https://www.kintetsu.co.jp/soukatsu/kounai/nanba.html) 东闸和至南海闸口步行指引。 |

近铁—阪神同站台设施，局部班次跨社直通。对应 `sk:interchange:kansai:kintetsu-osaka-namba--hanshin-osaka-namba` 保持 `in_gate`，直通关联另用 `sk:through:kansai:hanshin-namba-kintetsu-nara`。近铁给出的 4/5/6/9/11 分钟以该方站台中央至接续方闸口为端点。此处留在来源语境。闸机、商业通道和步行节点可定位，跨站格的双向站台间步时保持 `null`。

## 反例与交付边界

- N-X01：近铁 A01 与阪神 HS 41 在基线坐标完全相同，共用设施，且都叫大阪難波。Map 仍向下钻交付两个成员站。Route 只有确认的服务可跨公司直通。同一 `ksjGroup`、名称、坐标均无权覆盖 `stationId`。
- N-X02：Osaka Metro なんば S16 和都营 东大岛 S-16 的标识去标点后同为 S16。查询索引要能返回两个候选，实体身份使用稳定站 ID。字面站号检索按 `operatorId + railLineId + normalizedCode` 限定。 [Osaka Metro S16](https://subway.osakametro.co.jp/station_guide/S/s16/index.php) · [都营东大岛](https://www.kotsu.metro.tokyo.jp/subway/stations/higashi-ojima.html)
- J-X01：九段下—神保町有两条线路相连，保持两个复合体。绘制线的交点无权新增换乘关系。
- I-X01：饭田桥的站点卡与复合体卡分别承载成员和枢纽。JR JB16 仅展示外部证据入口，正式录入须有下游可解析 ID。
