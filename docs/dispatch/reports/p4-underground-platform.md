# Dispatch Report — P4-S6-E 日本地下站台通用高精套件

- **Status**: `READY_FOR_MERGE`（M1 至 M4 全里程碑完成：21 件 GLB 已出包至仓外、清单与 SHA-256 已同步、Blender 净空/碰撞/背面审计与 5 视角 Cycles 审片通过、`gltf-validator` 与测试/检查/构建全部退出 0）
- **Branch**: `claude/p4-underground-platform-f5eb1d`
- **Base Commit**: `f1a3282`（已合入最新 `integration/phase-4` `cc3cebe`，含 3D V3 `0be377a`、P4-S6-B1 `0663785` 与 P4-S7 `8ca81b7`）
- **Model Used**: Claude Opus 5.6（M1–M3）；Gemini 4 Neon · High（M4 轮廓核验、出包、审片与收官校验）
- **资料查阅日**: 2026-12-24
- **M4 出包目录**: `E:\Workteree\SENKIRO-packs\p4-station-kit\underground\2026.12.25-1\`（版本 `2026.12.25-1`，构建源提交 `f1a328210bbc3ece5c980ac23cf11937517e9032`，含 `pack-index.json`，无 `.glb` 进 Git）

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

### 3.3 21 件资产表（版本 `2026.12.25-1`，Draco L8/Q16）

| 模组 | 文件 | 三角形 | 字节数 | 贴图占用 MiB | SHA-256 |
|---|---|---:|---:|---:|---|
| `boarding-mark` | `jp-ug-boarding-mark.glb` | 4 | 315,440 | 10.67 | `ff7154988660b307ef23f9b02ced40fc4155d9743eef896e484dd5d70ddc513d` |
| `column-steel` | `jp-ug-column-steel.glb` | 3,020 | 333,328 | 16.00 | `2e5ea366c148dd656d22167928a5d1a1d1fbd3346b4f9137c66071613a4c07f6` |
| `column-stone` | `jp-ug-column-stone.glb` | 1,084 | 2,760,952 | 64.00 | `882a43242f74ad604a5a9e4a9ce5fdc795b32a663f6bdd881eec6bcc95df1adb` |
| `column-tile` | `jp-ug-column-tile.glb` | 7,916 | 247,128 | 16.00 | `0fcfd1856715632b842edb9f9ccdbbd3d080fb69edc410a2f27c414e6665dcde` |
| `island-bay` | `jp-ug-island-bay.glb` | 308,410 | 7,832,720 | 213.00 | `40ecbf3ed4ff31eeae2ef0a9d01a1c1177763e56ed53b9ba6986b66b0d8570f2` |
| `island-end` | `jp-ug-island-end.glb` | 273,522 | 7,804,088 | 213.00 | `16adf5dbf50177f6c67eabf63c127977e2560347967f8c8e5868821c175a2aa6` |
| `island-lift` | `jp-ug-island-lift.glb` | 325,240 | 9,000,052 | 309.00 | `e60037158249498aab08467abf529cafec2e173eabba0febd2caba3a08e22db2` |
| `island-stair` | `jp-ug-island-stair.glb` | 428,320 | 8,681,040 | 277.00 | `411b13439b8f54c36b7b72decce226ecad67c65e2191b0b6995b632f97de5f61` |
| `niche` | `jp-ug-niche.glb` | 1,356 | 396,404 | 16.00 | `ddc92f61c07cbf161b3162d447064aa0a22e477c57b46103a7c523eeb847940c` |
| `portal-circle` | `jp-ug-portal-circle.glb` | 972 | 2,148,764 | 64.00 | `6451e49159a4668c107c85a8306919f34893c0b745cb969cef05be67b5b21726` |
| `psd-full-filler` | `jp-ug-psd-full-filler.glb` | 1,288 | 12,592 | 0.00 | `a0a3d63e3e3ea8fc020b8f8c3089c126ffd0217ae6bd1dab00bb1d2a2a5f078c` |
| `psd-full` | `jp-ug-psd-full.glb` | 24,356 | 116,260 | 0.00 | `ca47a587a20043f829f4c679ea4b685e447aaf26daa4630559472e7e59a3ab82` |
| `psd-half-filler` | `jp-ug-psd-half-filler.glb` | 776 | 6,708 | 0.00 | `eb7264bf6c783ca0bc30f77e524f9a0d82658b05aa40c854b0e8384c4e1eae3b` |
| `psd-half` | `jp-ug-psd-half.glb` | 25,244 | 123,624 | 0.00 | `55324ffab62f6257b01b7f143a69124a94825290dbdda5680d4de6df53212a5c` |
| `side-bay` | `jp-ug-side-bay.glb` | 155,766 | 7,281,588 | 213.00 | `a37eff59e04268fdbff8aa72e47c993d6aa8e83bf0ddf076a43dfb883a2f40f0` |
| `sign-hanger` | `jp-ug-sign-hanger.glb` | 876 | 5,904 | 0.00 | `9181d1fab8564bf23a2ec5403e8637367877cf96c7d5837a450247aa141d0ccb` |
| `tactile-studs` | `jp-ug-tactile-studs.glb` | 5,736 | 16,688 | 0.00 | `29ffa1f8d882636177ed5944ba40166d6aada5ee0de7968ba8518240c5f7203b` |
| `trackway-double` | `jp-ug-trackway-double.glb` | 69,890 | 2,460,052 | 64.00 | `91bf6406b8e996bfcf4f393a821dfe2e8284354fee1f695f8986dd03327733ca` |
| `trackway-single` | `jp-ug-trackway-single.glb` | 46,310 | 4,005,740 | 144.00 | `41897ecfe99661bee919bf65c39f1abebf9ac4bd1986d8b9f4eb37d63a147634` |
| `tunnel-box` | `jp-ug-tunnel-box.glb` | 91,294 | 2,541,648 | 64.00 | `687619e6f3b20af58bc5d0198adc41ca573f3ebcb815ba23f1d428ecedc03345` |
| `tunnel-circle` | `jp-ug-tunnel-circle.glb` | 45,592 | 4,067,680 | 128.00 | `813e99f4e72d86332b873a96edbc1ac15fd46d37cf75f6a4cb5d9c5ffcb1f39e` |

合计 **1,816,972 个三角形**，**60,158,400 字节（57.37 MiB / 60.16 MB）**。贴图占用按 RGBA8 加 mipmap 计；各模组共用材质，按材质名去重后全套是 **528 MiB**；运行时应按 `mat_ug_*` 材质名只加载一次。

一节岛式站（标准节加两侧轨行区）是 401,030 个三角形，高于高架套件 `jp-platform-bay-v3.glb` 的 349,736。

### 3.4 与高架套件的差别

- 缺 `socket_rack`。高架的线缆架挂在雨棚下，地下站的位置被天花遮住，线缆架改在轨行区的 `cable_runs`。
- 不透明材质都是单面，玻璃是双面。抽查的 `jp-platform-bay-v3.glb` 与阪急 9300 头车全部是双面。
- 楼梯节的站厅平台伸到 x = 9.4，在相邻节天花之上。相邻节应是标准节或端头节，不能再放一个楼梯节。

## 4. 检查、审片与验证命令

### 4.0 M4 出包审计、净空与碰撞结果

在 Blender 5.3.1 下全量重导 21 件 GLB（Draco L8/Q16）并执行 `audit.py` 读回校验，**21/21 全部 `OK`**：

| 检查项 | 做法 | M4 实测结果 |
|---|---|---|
| 列车净空 | 半宽 `1.534 m`（`TRAIN_HALF_WIDTH_M`）、轨面以上 `0.12–3.75 m` 车体包围盒与所有站台/轨行区/隧道/站台门网格 BVH 相交及内点检测 | 21/21 零干涉（站台边距轨心 `1.600 m`，站台面高于轨面 `1.100 m`） |
| 可动部件碰撞 | `psd-half`（`door_L`/`door_R`，行程 `±0.97 m`）、`psd-full`（`door_L`/`door_R`，行程 `±0.97 m`）、`island-lift`（`lift_door_L`/`lift_door_R`，行程 `±0.485 m`）、`island-end`（`end_gate`，旋转 `-95°`）各分 21 步（`t = 0..1`）扫掠碰撞检测 | 全程 0 干涉，无碰门楣、戸袋、立柱或围栏 |
| 共用设备挂载 | 将既有 `v2-shared` 发车标（`atos-*`）、时钟、时刻屏、车掌复示器、求助箱、紧急停车按钮、自动售货机、垃圾桶放上对应 `socket_*` 做 BVH 碰撞检查 | 0 干涉 |
| 背面与单双面 | 每个模组从人眼可达点各发 1,500 条射线检测反向面（忽略每处 ≤2 条共用边误差）；逐材质校对 `doubleSided` 仅对玻璃启用 | 21/21 通过，0 反向面报错、0 漏缝 |
| 地坪粗糙度与节距 | 读回导出 GLB 内 `paving_orm` 贴图绿色通道 0.1%–99.9% 分位；检查所有标准/轨行/隧道节长 `12.000 m` 与必需节点 | 地坪粗糙度实测 `0.220–0.416`（符合 README §7.2）；节距与必需节点全部合规 |
| Khronos `gltf-validator` | `gltf-validator@2.0.0-dev.3.10` 逐件校验 `E:\Workteree\SENKIRO-packs\p4-station-kit\underground\2026.12.25-1\jp-ug-*.glb` | **21/21 全部 0 错误、0 警告**（共 588 条信息项，Draco 几何另由 Blender 回读验证） |

### 4.0.1 5 视角 Cycles 审片（40 samples，GPU OptiX）与目视自查

M4 最终审片输出在 `E:\Workteree\SENKIRO-evidence\2026-12-25\p4-underground-platform\`（早期 M2/M3 过程图留存于 `2026-12-24\p4-underground-platform\`），均由导出的 21 件 GLB 按清单插槽拼装出 7 节岛式站（6 节含楼梯/电梯/站台门 + 端头）与两侧圆形盾构隧道：

| 视角 | 审片完整路径 | 目视自查结论 |
|---|---|---|
| 人眼高度 | `E:\Workteree\SENKIRO-evidence\2026-12-25\p4-underground-platform\01-eye.png` | **通过**：立柱底座落地密合，地坪花岗岩粗糙度与灯槽倒影连续自然，盲道与内方线连贯，导视牌吊架于 `z = ±1.62 m` 接至平顶吊板、远景发车标挂在纵梁上，无穿模/悬空/材质断层/真实商标。 |
| 站台端 | `E:\Workteree\SENKIRO-evidence\2026-12-25\p4-underground-platform\02-platform-end.png` | **通过**：白色端头栏杆与可开启检修门法兰底座紧贴地坪与边沿石，下轨检修梯、端墙检修门、三层电缆槽转入洞口衔接干净，拱顶与端墙交线无漏光。 |
| 隧道口 | `E:\Workteree\SENKIRO-evidence\2026-12-25\p4-underground-platform\03-portal.png` | **通过**：圆形洞口止口环与错缝盾构管片（含手孔与拼缝）、三层电缆架、刚性接触轨与红色绝缘子、右侧疏散通道与壁灯/不锈钢扶手均安装牢固，无接缝错位或反向面。 |
| 扶梯口 | `E:\Workteree\SENKIRO-evidence\2026-12-25\p4-underground-platform\10-escalator.png` | **通过**：红色马赛克彩色壁龛（运行时可变色）与天花/地面密合，楼梯与玻璃斜桁架扶梯、防滑踏步、黄边梳齿板、橡胶扶手带进箱及梯口加宽盲道贴合准确，无穿模。 |
| 站台门近景 | `E:\Workteree\SENKIRO-evidence\2026-12-25\p4-underground-platform\13-psd-half.png` | **通过**：半高门在 55% 开启状态门扇顺滑缩入戸袋无穿模，花纹钢板踏板与黑黄警示带齐平站台边，门前 60 cm 加宽盲道与内侧内方线符合国交省 2025 指南；本视角下轨面被站台边沿遮挡仅见对侧轨壁下部与道床边沿，属正常透视遮挡。 |

### 4.0.2 实跑验证命令与退出码

| 命令 | 退出码 | 结果摘要 |
|---|---:|---|
| `blender.exe -b --factory-startup --python-exit-code 1 -P build.py -- --art ... --out ...` | `0` | 生成 13 套程序化 PBR 贴图与乘车贴花，导出 21 件 Draco L8/Q16 GLB |
| `python pack.py --glb ... --out E:\Workteree\SENKIRO-packs\p4-station-kit --version 2026.12.25-1 --commit f1a328210bbc3ece5c980ac23cf11937517e9032 --manifest packages/rail-3d-assets/src/manifests/p4-underground-platform.ts` | `0` | 写入 `2026.12.25-1` 仓外包与 `pack-index.json`，同步清单 |
| `blender.exe -b --factory-startup --python-exit-code 1 -P audit.py -- --glb E:\Workteree\SENKIRO-packs\p4-station-kit\underground\2026.12.25-1 --shared packages/rail-3d-assets/assets/glb` | `0` | 21/21 全部 `OK`，地坪粗糙度 `0.220–0.416` |
| `blender.exe -b --factory-startup --python-exit-code 1 -P review.py -- ... --samples 40 --only 01-eye 02-platform-end 03-portal 10-escalator 13-psd-half` | `0` | 5 张 1920×1080 Cycles OptiX 审片生成完毕，渲染锁已释放 |
| `npm exec --yes --ignore-scripts --package=gltf-validator@2.0.0-dev.3.10 -- node <validator> E:\Workteree\SENKIRO-packs\p4-station-kit\underground\2026.12.25-1` | `0` | 21/21 文件全部 `errors=0, warnings=0`（588 infos） |
| `$env:SENKIRO_PACKS_DIR='E:\Workteree\SENKIRO-packs'; pnpm --filter @senkiro/rail-3d-assets test -- --maxWorkers=2` | `0` | 13 个测试文件 / 167 条用例全部通过（含 `p4-underground-platform.test.ts` 14/14 实跑无跳过） |
| `pnpm check` | `0` | Biome 检查 1,594 文件 0 错 0 警；`turbo run typecheck` 28/28 包通过 |
| `pnpm build` | `0` | `turbo run build` 28/28 包构建成功 |

未在本工作树内执行全仓 `pnpm test`（未取全局测试锁，按交接指令只在本分支完成单包测试、`pnpm check` 与 `pnpm build`，等待主控统一验收合入）。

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
