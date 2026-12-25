# Dispatch Report — P4-S6-E 日本地下站台通用高精套件

- **Status**: `IN_PROGRESS`（M1 至 M3 已完成；M4 等 V3-W4 合入后核对轮廓格式）
- **Branch**: `claude/p4-underground-platform-f5eb1d`
- **Base Commit**: `da7881d`（含 `08c8528`）
- **Model Used**: Claude Opus 5.6
- **资料查阅日**: 2026-12-24

## 1. 实拍清单

照片都在 Wikimedia Commons，只用来观察，不入库，也没有复制进贴图。拍摄日取自文件页，没写的记「未注明」。

| 站 | 看什么 | 照片 | 作者 | 拍摄日 | 许可 |
|---|---|---|---|---|---|
| 大阪 大日 | 岛式、双排柱、无站台门、不锈钢与瓷板柱 | [Osaka-Metro Dainichi-STA Platform1-2](https://commons.wikimedia.org/wiki/File:Osaka-Metro_Dainichi-STA_Platform1-2.jpg) | MaedaAkihiko | 2024-12-28 | CC0 |
| 大阪 中百舌鳥 | 岛式、双排柱、天花中央拱形灯槽、有半高门 | [Osaka-metro Nakamozu-STA Platform1-2](https://commons.wikimedia.org/wiki/File:Osaka-metro_Nakamozu-STA_Platform1-2.jpg) | MaedaAkihiko | 2023-10-29 | CC0 |
| 大阪 京橋 | 岛式、单排中柱、两侧连续灯槽、有半高门 | [Osaka Metro Kyobashi station platform](https://commons.wikimedia.org/wiki/File:Osaka_Metro_Kyobashi_station_platform.jpg) | Niiryoku2910 | 2025-01-17 | CC BY-SA 4.0 |
| 大阪 鴫野 | 岛式、深灰地坪、弧形端板、有半高门 | [Osaka Metro Shigino station platform](https://commons.wikimedia.org/wiki/File:Osaka_Metro_Shigino_station_platform.jpg) | Niiryoku2910 | 2025-01-19 | CC BY-SA 4.0 |
| 大阪 清水 | 岛式、单柱、半高门戸袋 | [Osaka Metro Shimizu station platform](https://commons.wikimedia.org/wiki/File:Osaka_Metro_Shimizu_station_platform.jpg) | Niiryoku2910 | 2025-02-15 | CC BY-SA 4.0 |
| 大阪 今里 | 玻璃栏板扶梯与楼梯、瓷板墙 | [Imazatosuji line Imazato station platform](https://commons.wikimedia.org/wiki/File:Imazatosuji_line_Imazato_station_platform.jpg) | Niiryoku2910 | 2024-12-21 | CC BY 4.0 |
| 大阪 阿倍野 | 侧式、无柱、无站台门、圆弧轨侧墙 | [Osaka Metro Abeno Station platform](https://commons.wikimedia.org/wiki/File:Osaka_Metro_Abeno_Station_platform.jpg) | Niiryoku2910 | 2024-12-21 | CC BY 4.0 |
| 大阪 扇町 | 侧式、站台侧墙、有半高门 | [Osaka Metro Ogimachi station platform](https://commons.wikimedia.org/wiki/File:Osaka_Metro_Ogimachi_station_platform.jpg) | Niiryoku2910 | 2025-02-12 | CC BY-SA 4.0 |
| 大阪 梅田 | 岛式、无柱大拱顶 | [大阪メトロ梅田駅2番線ホーム](https://commons.wikimedia.org/wiki/File:%E5%A4%A7%E9%98%AA%E3%83%A1%E3%83%88%E3%83%AD%E6%A2%85%E7%94%B0%E9%A7%852%E7%95%AA%E7%B7%9A%E3%83%9B%E3%83%BC%E3%83%A0.jpg) | 小田急4000系ファン | 2023-11-23 | CC0 |
| 名古屋 名古屋（桜通線） | 楼梯、扶梯与电梯并列，电梯门与瓷板墙 | [名古屋市営地下鉄名古屋駅桜通線ホーム 01](https://commons.wikimedia.org/wiki/File:%E5%90%8D%E5%8F%A4%E5%B1%8B%E5%B8%82%E5%96%B6%E5%9C%B0%E4%B8%8B%E9%89%84%E5%90%8D%E5%8F%A4%E5%B1%8B%E9%A7%85%E6%A1%9C%E9%80%9A%E7%B7%9A%E3%83%9B%E3%83%BC%E3%83%A0_01.jpg) | 経済特区 | 2020-12-07 | CC BY-SA 4.0 |
| 名古屋 名古屋（桜通線） | 岛式、双排包板柱、连续灯槽 | [名古屋市営地下鉄名古屋駅桜通線ホーム 05](https://commons.wikimedia.org/wiki/File:%E5%90%8D%E5%8F%A4%E5%B1%8B%E5%B8%82%E5%96%B6%E5%9C%B0%E4%B8%8B%E9%89%84%E5%90%8D%E5%8F%A4%E5%B1%8B%E9%A7%85%E6%A1%9C%E9%80%9A%E7%B7%9A%E3%83%9B%E3%83%BC%E3%83%A0_05.jpg) | 経済特区 | 2020-12-07 | CC BY-SA 4.0 |
| 名古屋 徳重 | 扶梯口粉色门形壁龛、彩色柱头、有半高门 | [Tokushige station platform](https://commons.wikimedia.org/wiki/File:Tokushige_station_platform.jpg) | Niiryoku2910 | 2025-03-16 | CC BY-SA 4.0 |
| 名古屋 自由ヶ丘 | 半高门戸袋与门扇近景 | [NGO Chikusa Jiyugaoka Sta 20220704](https://commons.wikimedia.org/wiki/File:NGO_Chikusa_Jiyugaoka_Sta_20220704.jpg) | 円周率３パーセント | 2022-07-04 | CC BY-SA 4.0 |
| 名古屋 黒川 | 半高门开口、踏板与盲道 | [Kurokawa 20220513-02](https://commons.wikimedia.org/wiki/File:Kurokawa_20220513-02.jpg) | 円周率３パーセント | 2022-05-13 | CC BY-SA 4.0 |
| 名古屋 名古屋城（旧 市役所） | 无站台门的站台边、开缝边条与白色护栏 | [NGO Shiyakusho Sta 20200816-03](https://commons.wikimedia.org/wiki/File:NGO_Shiyakusho_Sta_20200816-03.jpg) | 円周率３パーセント | 2020-08-16 | CC BY-SA 4.0 |
| 札幌 麻生 | 岛式、双排圆柱、有半高门 | [Asabu station platform 20160207 201111](https://commons.wikimedia.org/wiki/File:Asabu_station_platform_20160207_201111.jpg) | Chuoterminal 02 from jawp | 2016-02-07 | CC BY 3.0 |
| 札幌 さっぽろ（東豊線） | 岛式、红色石材柱、抛光浅色地坪、有半高门 | [Toho-line Sapporo sta Platform](https://commons.wikimedia.org/wiki/File:Toho-line_Sapporo_sta_Platform.jpg) | Chuoterminal 02 | 2017-02-18 | CC BY-SA 4.0 |
| 札幌 すすきの | 侧式、线间混凝土柱、有半高门 | [Sapporo subway Susukino station platform 20160](https://commons.wikimedia.org/wiki/File:Sapporo_subway_Susukino_station_platform_20160207_203954.jpg) | Chuoterminal 02 from jawp | 2016-02-07 | CC BY 3.0 |
| 横浜高速 元町・中華街 | 岛式、无柱拱顶、双扶梯、有半高门 | [Motomachi-Chukagai-STA Home](https://commons.wikimedia.org/wiki/File:Motomachi-Chukagai-STA_Home.jpg) | MaedaAkihiko | 2021-12-18 | CC BY-SA 4.0 |
| 横浜高速 元町・中華街 | 岛式、无柱、加装站台门之前 | [Motomachi-Chukagai Station Platform](https://commons.wikimedia.org/wiki/File:Motomachi-Chukagai_Station_Platform.jpg) | RGB256 | 2010-03-15 | CC BY-SA 3.0 |
| 横浜高速 みなとみらい | 岛式、楼梯与扶梯口、玻璃边屏、彩色天花条 | [Minatomirai-STA Home](https://commons.wikimedia.org/wiki/File:Minatomirai-STA_Home.jpg) | MaedaAkihiko | 2021-12-18 | CC BY-SA 4.0 |
| 京都 烏丸御池（東西線） | 全高门正立面，用来量门扇、门楣与固定窗的比例 | [京都市営地下鉄烏丸御池駅東西線1番線ホームドア](https://commons.wikimedia.org/wiki/File:%E4%BA%AC%E9%83%BD%E5%B8%82%E5%96%B6%E5%9C%B0%E4%B8%8B%E9%89%84%E7%83%8F%E4%B8%B8%E5%BE%A1%E6%B1%A0%E9%A7%85%E6%9D%B1%E8%A5%BF%E7%B7%9A1%E7%95%AA%E7%B7%9A%E3%83%9B%E3%83%BC%E3%83%A0%E3%83%89%E3%82%A2.jpg) | NatsuTV | 2025-06-29 | CC0 |
| 京都 烏丸御池（東西線） | 岛式、有柱、有全高门、地面乘车位置带 | [Karasuma-Oike-STA Tozai-Line Platform1-2](https://commons.wikimedia.org/wiki/File:Karasuma-Oike-STA_Tozai-Line_Platform1-2.jpg) | MaedaAkihiko | 2026-06-20 | CC0 |
| 京都 烏丸御池（烏丸線） | 侧式、无柱、连续灯槽、浅色板墙、有半高门 | [Karasuma-oike-STA Karasuma-Line Platform1](https://commons.wikimedia.org/wiki/File:Karasuma-oike-STA_Karasuma-Line_Platform1.jpg) | MaedaAkihiko | 2026-06-20 | CC0 |
| 京都 東山 | 岛式、扶梯口瓷砖门形龛 | [京都市営地下鉄東山駅ホーム](https://commons.wikimedia.org/wiki/File:%E4%BA%AC%E9%83%BD%E5%B8%82%E5%96%B6%E5%9C%B0%E4%B8%8B%E9%89%84%E6%9D%B1%E5%B1%B1%E9%A7%85%E3%83%9B%E3%83%BC%E3%83%A0.jpg) | NatsuTV | 2025-06-29 | CC0 |
| 京都 太秦天神川 | 箱形断面：壁灯、电缆槽支架、立管、刚性接触轨 | [京都市営地下鉄太秦天神川駅2番線車止め](https://commons.wikimedia.org/wiki/File:%E4%BA%AC%E9%83%BD%E5%B8%82%E5%96%B6%E5%9C%B0%E4%B8%8B%E9%89%84%E5%A4%AA%E7%A7%A6%E5%A4%A9%E7%A5%9E%E5%B7%9D%E9%A7%852%E7%95%AA%E7%B7%9A%E8%BB%8A%E6%AD%A2%E3%82%81.jpg) | NatsuTV | 2025-06-29 | CC0 |
| 京阪 中之島 | 车站端墙与单线圆形洞口、管片、三层电缆槽 | [Tunnel for Nakanoshima Terminal - panoramio](https://commons.wikimedia.org/wiki/File:Tunnel_for_Nakanoshima_Terminal_-_panoramio.jpg) | Nagono | 2008-12-13 | CC BY-SA 3.0 |
| 東京メトロ 錦糸町 | 圆形断面管片、手孔、壁灯、架缆钩、人行道 | [Hanzomon-Kinshicho1](https://commons.wikimedia.org/wiki/File:Hanzomon-Kinshicho1.JPG) | The RW place | 未注明 | CC BY-SA 3.0 |
| 東京メトロ 住吉 | 站端墙上的单线圆形洞口、壁灯、刚性接触轨 | [Hanzomon-Sumiyoshi1](https://commons.wikimedia.org/wiki/File:Hanzomon-Sumiyoshi1.JPG) | The RW place | 未注明 | CC BY-SA 3.0 |
| 横浜市営 高田 | 侧式、半高门、轨侧墙灯带与管线 | [Yokohama-municipal-subway-G08-Takata-station-p](https://commons.wikimedia.org/wiki/File:Yokohama-municipal-subway-G08-Takata-station-platform-1.jpg) | LERK (talk · contribs) | 未注明 | CC BY 3.0 |

覆盖情况：

| 要求 | 照片 |
|---|---|
| 岛式 / 侧式 | 大日、中百舌鳥、京橋等 / 阿倍野、扇町、すすきの、烏丸御池（烏丸線） |
| 有柱 / 无柱 | 大日、麻生、さっぽろ / 梅田、元町・中華街、阿倍野 |
| 半高门 / 全高门 / 无门 | 中百舌鳥、黒川、烏丸線 / 烏丸御池（東西線） / 大日、阿倍野、名古屋城 |

两条隧道圆形断面取自东京地铁半藏门线，一条取自京阪中之岛线。大阪、名古屋、札幌没有找到能看清管片的开放许可照片，用到这几座城市时以圆形断面的通用外形对待。

## 2. 尺寸依据

| 项目 | 取值 | 依据 |
|---|---|---|
| 线路中心到站台边 | 1.6 m | `platform-plan.ts` 的 `PLATFORM_EDGE_M` |
| 站台面高于轨面 | 1.1 m | 同上，`PLATFORM_HEIGHT_M` |
| 列车半宽 | 1.534 m | 同上，`TRAIN_HALF_WIDTH_M` |
| 站台边盲道 | 距站台边 0.8 m 起，宽 0.3 m，内侧加一条内方线 | 已读原文。[国交省指南 2025 年版，铁轨道车站](https://www.mlit.go.jp/sogoseisaku/barrierfree/content/002028275.pdf) PDF 第 7 页：离隔 80 至 100 cm，内方线在点状块内侧，按 JIS T9251。[国交省 2016 至 2017 年度调查](https://www.mlit.go.jp/common/001238699.pdf) PDF 第 3 页：30 cm 块一列 |
| 站台门开口处盲道 | 与开口同宽，进深 60 cm 加内方线，与固定部分相隔 0.18 m | 已读原文。指南同页：开口全宽，进深 60 cm 程度；原则上不留间隙，不得已时不超过 30 cm |
| 站台门固定部内侧到车辆限界 | 固定部内侧距站台边 0.32 m，距车体约 0.39 m | 已读原文。指南同页：以 40 cm 程度为基本 |
| 半高门戸袋 | 高 1.3 m，厚 0.2 m；开口 2.0 m | 已读原文。[三菱电机技报 2010 年 10 月号](https://www.giho.mitsubishielectric.co.jp/giho/pdf/2010/1010153.pdf) PDF 第 2 页标准形：开口 2,000，高 1,300，厚 150，扉高 1,200 mm。[国交省新型站台门手引第 2 版](https://www.mlit.go.jp/common/001229893.pdf) PDF 第 44 页有一款进深 200 mm，第 64 页认为高 1,200 至 1,300 mm 妥当 |
| 单线圆形隧道 | 外径 6.6 m，内径取 6.0 m | 外径已读原文：地下铁博物馆的介绍，[QuizKnock](https://web.quizknock.com/chikahaku-repo)、[デイリー新潮](https://www.dailyshincho.jp/article/2021/06181102/?all=1)。内径是推定 |

**内径的误差**：QuizKnock 一文里，馆方用卷尺量展示的隧道壁厚 350 mm，照此内径是 5.9 m。没有说明是否含二次衬砌，所以仍按壁厚 0.3 m 推定，每侧差 5 cm。

**没有采用的来源**：早先引用的 `newswitch.jp`、`jcmanet.or.jp` 两处仍打不开，已由上表能读的原文替换，表里不再有只见过检索摘要的数字。

**悬吊导视牌**按两张实拍量比例，没有公开数字：

| 照片 | 量法 | 结果 |
|---|---|---|
| 名古屋站樱通线 01（见 §1） | 视平线取 1.6 m，牌底取 2.6 m | 高约 0.4 m，整牌宽约 5.6 m，两端接到墙面 |
| 中百舌鳥（见 §1） | 以同一深度的 0.65 m 立柱为尺 | 高约 0.4 m，宽约 3.6 m，两根细吊杆 |

插槽按宽 3.6 m、高 0.4 m、牌底 2.6 m 留位，出口牌与换乘牌各一处，牌面朝向行走方向。

**推定值**（没有找到公开数字，按照片比例估计）：圆形隧道内径、天花高度、灯槽宽度、全高门的门扇与门楣高度、站台门到站台边的距离、线间距 4.4 m、箱形断面净空、电缆槽与壁灯的高度、管片分块。

## 3. 模组尺寸表

坐标与现有套件一致：米制，X 沿线路，Y 向上，Z 向右。节距 12 m，X 从 −6 到 6。按派单书 2026-12-24 的增补分两类交付。

### 3.1 连续构件（横断面轮廓）

轮廓采用 `world-3d-motion/src/track-geometry/profiles.ts` 的 `Profile2`：`u` 是线路中心线右侧的米数，`v` 是高于轨面的米数，开口轮廓从左到右列点时法线朝上。唯一的数据源是 `blender-src/p4-underground-platform/sections.py`，GLB 里的直线段由它挤出，清单收同一份数据，测试核对两者一致。

| 构件 | 坐标基准 | 说明 |
|---|---|---|
| 边沿石、防滑条、排水槽、花岗岩带 | 线路，`u` 从 1.6 起 | 到站台边的距离固定，不随站台宽度缩放 |
| 盲道底板 | 线路，`u` 2.4 至 2.8 | 立体圆点与内方线另有 0.6 m 一件的 `tactile-studs`，按切线摆放 |
| 站台面 | 两条盲道内侧之间 | 宽度由运行时给出 |
| 站台侧墙 | 线路，站台面以下 | |
| 道床、轨道板 | 线路 | |
| 隧道壁（圆形、箱形）与站内轨侧墙 | 线路 | |
| 电缆管架 | 线路 | 线缆与托臂横档连续，托臂逐件 |
| 天花 | 站台中心线 | 派单书没有要求，直块在弯道上同样会错缝，所以一并给出 |

每样写明材质名与贴图每一循环的米数。GLB 里各是独立节点，可以单独隐藏。

### 3.2 逐件摆放的模组

| 模组 | 原点 | 说明 |
|---|---|---|
| `jp-ug-island-bay` 岛式标准节 | 站台面中心 | 本体宽 7.2 m，与 `BAY_WIDTH_M` 相同；含上表各直线段、灯槽与插槽 |
| `jp-ug-side-bay` 侧式标准节 | 站台面中心，站台边在 +Z | 本体宽 4.8 m |
| `jp-ug-island-end` 端头节 | 站台面中心，尽头在 +X | 另一端转 180° |
| `jp-ug-island-stair` 楼梯扶梯节 | 站台面中心，向 +X 上行 | 地下站往上走到站厅，站台面不开洞；清单写明天花开口与地面占用的精确范围 |
| `jp-ug-island-lift` 电梯节 | 站台面中心 | 门扇是可动节点 |
| `jp-ug-niche` 彩色壁龛 | `socket_niche` | 主色是单独一种材质，可由运行时换色 |
| `jp-ug-column-*` 立柱三种 | `socket_column_*` | 不锈钢、瓷板、石材 |
| `jp-ug-tactile-studs`、`jp-ug-boarding-mark` 盲道圆点、乘车位置贴花 | 站台边线，线路在 +Z | 贴花图案原创 |
| `jp-ug-sign-hanger` 导视牌吊架 | `socket_guide_exit`、`socket_guide_transfer` | 只有吊杆与空框，牌面由 P4-S7 提供 |
| `jp-ug-psd-half`、`jp-ug-psd-full` 站台门 | 站台边线、门中心 | 见下 |
| `jp-ug-trackway-single`、`-double` 站内轨行区 | 轨面，线路中心或两线中央 | 岛式两侧各一条单线；侧式中间一段双线 |
| `jp-ug-tunnel-circle`、`jp-ug-tunnel-box` 隧道 | 轨面，线路中心或两线中央 | 箱形的线路中心在 Z = ±2.2 |
| `jp-ug-portal-circle` 圆形洞口端墙 | 轨面、线路中心 | 站台尽头与圆形隧道之间 |

**站台门不按 12 m 做**：20 m 车的门距约 4.94 m，与 12 m 节距对不上，做进标准节里门会错位。所以每套门是一个以门中心为原点的单元，放在 `planBoardingDoors` 算出的每个车门处，相邻单元之间用一块可沿 X 伸缩的固定屏补满。

### 3.3 三角形与贴图占用

| 模组 | 三角形 | 文件 MB | 贴图占用 MiB |
|---|---:|---:|---:|
| `boarding-mark` | 4 | 0.32 | 11 |
| `column-steel` | 3,020 | 0.33 | 16 |
| `column-stone` | 1,084 | 2.76 | 64 |
| `column-tile` | 7,916 | 0.25 | 16 |
| `island-bay` | 308,410 | 7.83 | 213 |
| `island-end` | 273,522 | 7.80 | 213 |
| `island-lift` | 325,240 | 9.00 | 309 |
| `island-stair` | 428,320 | 8.68 | 277 |
| `niche` | 1,356 | 0.40 | 16 |
| `portal-circle` | 972 | 2.15 | 64 |
| `psd-full-filler` | 1,288 | 0.01 | 0 |
| `psd-full` | 24,356 | 0.12 | 0 |
| `psd-half-filler` | 776 | 0.01 | 0 |
| `psd-half` | 25,244 | 0.12 | 0 |
| `side-bay` | 155,766 | 7.28 | 213 |
| `sign-hanger` | 876 | 0.01 | 0 |
| `tactile-studs` | 5,736 | 0.02 | 0 |
| `trackway-double` | 69,890 | 2.46 | 64 |
| `trackway-single` | 46,310 | 4.01 | 144 |
| `tunnel-box` | 91,294 | 2.54 | 64 |
| `tunnel-circle` | 45,592 | 4.07 | 128 |

合计 1,816,972 个三角形，60.2 MB。贴图占用按 RGBA8 加 mipmap 计。各模组共用材质，按材质名去重后全套是 528 MiB；运行时应按材质名只加载一次。

一节岛式站（标准节加两侧轨行区）是 401,030 个三角形，高架套件 `jp-platform-bay-v3.glb` 是 349,736。

### 3.4 与高架套件的差别

- 缺 `socket_rack`。高架的线缆架挂在雨棚下，地下站的位置被天花遮住，线缆架改在轨行区的 `cable_runs`。
- 不透明材质都是单面，玻璃是双面。抽查的 `jp-platform-bay-v3.glb` 与阪急 9300 头车全部是双面。
- 楼梯节的站厅平台伸到 x = 9.4，在相邻节天花之上。相邻节应是标准节或端头节，不能再放一个楼梯节。

## 4. 检查

`audit.py` 读回导出的 GLB，21 个模组全部通过：

| 检查 | 做法 |
|---|---|
| 列车净空 | 半宽 1.534 m、轨面以上 0.12 至 3.75 m 的车体盒，不与任何部件相交 |
| 可动部件 | 站台门、电梯门、端头检修门各走 21 步，与固定部件不相交。查出并改掉两处：全高门扇顶进门楣，检修门铰链碰立柱 |
| 共用设备 | 发车标、时钟、自动售货机等放到插槽上，不与模组相交 |
| 背面 | 从人能到的位置各发 1,500 条射线，找朝向错误的面。故意翻转模型能报错。查出并改掉七处反向面与两处漏缝 |
| 其他 | 必需节点、节长 12 m、单双面标志、地坪粗糙度实测 0.220 至 0.416 |

射线检查忽略每处不超过 2 条的命中，那是擦过共用边的数值误差。

审片图在 `E:\Workteree\SENKIRO-evidence\2026-12-24\p4-underground-platform\`，`m2` 是岛式站与隧道，`m3` 是楼梯、电梯、站台门与侧式站。

M1 合入时的命令结果（集成树，合并提交 `5e61635`）：`pnpm check` 退出 0，`pnpm build` 退出 0；`pnpm test` 第一次退出 1，`rail-3d-pipeline` 的 vitest 进程内存不足，不是断言失败，单独重跑 19 条全过；改 `--concurrency=4` 再跑全量退出 0。

### 4.1 轮廓与扫掠接口核对（对照 V3-W4 `0be377a`）

已对照合入 `integration/phase-4`（`0be377a`）的 `packages/world-3d-runtime/src/station-layer.ts`、`packages/world-3d-runtime/src/platform-plan.ts` 与 `packages/world-3d-motion/src/track-geometry/{profiles,sweep}.ts` 逐项核验，并跑通独立脚本核对：

- **数据源一致性**：`sections.py` 的 99 条截面（62 条闭合、18 条 `bothSides`、18 个唯一节点名）与 `p4-underground-platform.ts` 中的 `SECTIONS`、`OPENINGS` 逐字段完全一致（`SECTIONS_EXACT_MATCH: True`、`OPENINGS_EXACT_MATCH: True`）。
- **`Profile2` 与 `sweepProfile` 兼容性**：
  - 62 条闭合截面全部为顺时针绕向（有向面积 `< 0`，外法线朝左垂直方向 `(-dv, du) / len`），与 `profiles.ts` 约定完全一致。
  - `rail-left` 与 `profiles.ts` 的 `railProfile()` 同为 16 点，最大偏差 `1.11e-16 m`。
  - 99 条截面连同 18 条 `bothSides` 镜像共 117 条在半径 300 m 弯道上用 `world-3d-motion` `sweepProfile` 扫掠全部通过（`badNormals: 0`、`badBounds: 0`）；平地水平面（`edge-stone`/`edge-band`/`tactile-*`/`paving`/`side-paving`）法线严格朝 `+Y`，顶棚底面（`trackway-soffit`/`double-soffit`）法线严格朝 `-Y`。
  - 全部贴图截面的 `textureRepeatM[1]` 均整除 `pitchM = 12 m`，直段衔接无花纹跳变。
- **给后续 P4-S6-B 的接线说明**：
  1. **不能直接复用 V3-W4 的 `PlatformSweepBuilder`**：合入后的 `station-layer.ts`（L131–L194、L234–L287、L642–L914）未调用 `sweepProfile`，而是按高架标准节写死了 `SWEEP_STEP_M = 2.0`、`COPING_WIDTH_M = 0.58`、`TACTILE_WIDTH_M = 0.6` 与下降楼梯洞口 `STAIR_OPEN_START_M = -4.5` / `STAIR_OPEN_END_M = 3.3` / `STAIR_OPEN_HALF_Z_M = 1.5`。P4-S6-B 接入地下站时，应直接调用 `@senkiro/world-3d-motion` 的 `sweepProfile`（输入 `undergroundProfile(section, { extraWidthM, mirror })`），或在 `station-layer.ts` 旁新增接受 `Profile2` 的扫掠分支。
  2. **UV 轴顺序差异**：V3-W4 `PlatformSweepBuilder` 使用 `uv = [沿线里程 / paverU, 横向 / paverV]`；而 `sweepProfile`（`sweep.ts` L135–L136）输出 `uv = [截面周长米数, 沿线里程米数]`。接入地下站贴图时必须按 `textureRepeatM = [acrossM, alongM]` 设置 `texture.repeat.set(1 / acrossM, 1 / alongM)` 并启用 `RepeatWrapping`。
  3. **三套 `frame` 坐标换算**：
     - `frame: 'track'`：`u` 自轨心向右、`v` 自轨面向上，直接喂给 `sweepStations(track, ...)`。`platform-plan.ts` 中 `side === 'right'` 取 `mirror: false`；`side === 'left'` 取 `mirror: true`（`sweep.ts` 定义 `+u` 朝右，而 `platform-plan.ts` 中 `lx, lz` 朝左）。
     - `frame: 'platform'`：`u` 自站台中心线、`v` 自站台面（`PLATFORM_HEIGHT_M = 1.1 m`），按站台中心线、`y = railTopY + 1.1`、`cantRad = 0` 构造 `SweepStation[]`。
     - `frame: 'back'`：侧式站台，`u` 自背墙朝轨道方向、`v` 自站台面（`1.1 m`）；加宽时 `undergroundProfile` 按完整 `extraWidthM` 外移（`frame: 'platform'` 仅移 `extraWidthM / 2`）。
  4. **加宽规则与固定边缘**：`edge-*`、`tactile-*`、`platform-side` 位于 `track` 坐标系，距 `platformEdgeM = 1.6 m` 固定不动，禁止随站宽缩放；仅 `widensBeyondM !== null` 的截面（`paving`、`side-paving`、`ceiling-*`）通过 `extraWidthM` 展宽。
  5. **楼梯/电梯净空差异**：地下 `island-stair` 向上通往站厅，`openings['island-stair'].floor === null`（站台面**不开洞**），仅在 `ceiling: { fromX: -3.6, toX: 6.0, halfWidthM: 1.82 }` 范围内跳过内侧天花、`ceiling-vault` 与对应灯槽，并在 `footprint: { fromX: -4.95, toX: 6.0, halfWidthM: 1.97 }` 内避开立柱、长椅与乘车位置贴花。`island-lift` 为 `floor: null, ceiling: null, footprint: { fromX: -2.1, toX: 1.63, halfWidthM: 1.45 }`。
  6. **隐藏直段节点、材质去重与 SSR**：使用曲线扫掠时隐藏 `module.sweptNodes` 所列直段节点，保留 `placedNodes` 与全部 `socket_*`。按 `mat_ug_*` 材质名共享材质与贴图（去重后 528 MiB）。若需启用 V3-W4 同款 SSR 地面反射，可在扫掠的 `paving` 网格上挂载 `aFacade = MIRROR_CLASS.satinFloor` 与 `mesh.layers.enable(MIRROR_LAYER)`；但不要直接套用 `reflectCanopyTubes`（其着色器写死了高架雨棚灯管 `TUBE_Y_M = 3.42, TUBE_Z_M = 2.39, TUBE_X_M = 3, TUBE_HALF_M = 2.14` 且依赖 `aPlatCoord`/`aPlatTangent`）。

## 5. Contract Requests

无。契约改动只有派单书写明的一项：`RESOURCE_PACK_KINDS` 增加 `station-kit`，并补一条用例。
