# Dispatch Report — P4-S7 各社站台案内板、站名标与导向牌

- **Status**: `IN_PROGRESS`。引擎、11 种发车标、16 种站名标已完成；导向牌、乘车位置灯、站台门状态接口、JR 东日本迁入待续
- **Branch**: `claude/p4-station-systems-d71d48`
- **Head Commit**: 本报告所在提交；最后一个代码提交为 `5b90a01`
- **Model Used**: Claude Opus 5.6
- **资料查阅日**: 2026-12-24 至 2026-12-25

照片只用来观察，没有下载进仓库，本报告只列链接。标「保留所有权利」的页面只作核对。

## 1. Owned Paths Check

- 只新增或修改本单自己新增的文件：`packages/world-3d-runtime/src/boards/**`、`packages/world-3d-runtime/preview/**`、`packages/world-3d-runtime/tests/boards.test.ts`、本报告。
- 没有改动 `src/` 第一层的现有文件，也没有改动现有测试。`pnpm-lock.yaml` 未改，没有新增依赖，照片、贴图都没有进 Git。

## 2. 已完成

| 内容 | 提交 |
| --- | --- |
| 版式引擎、JR 西日本两块发车标 | `68bb2d9`（M1，已合入 `5439d11`） |
| 大阪地铁发车标、16 种站名标 | `5ef39c1` |
| 港未来线（左右两种）、名古屋市营、名铁、札幌市营、阪急、近铁、京都市营发车标 | `d5cf9e8` |
| 按 2025、2026 年照片订正环状线、御堂筋线、港未来线站名标 | `5be138f` |
| 名铁站名标的中文与韩文 | `5b90a01` |

B 单的用法：从 `BOARD_LAYOUTS`、`NAME_SIGN_LAYOUTS` 按编号取版式，填入 `BoardFields` 或 `NameSignFields`。缺的字段不显示，不会画出编造的内容。

## 3. 对 M1 的补正

M1 合入时大阪环状线那块板的依据是 2020–2021 年的照片。**现状已核实**：大阪站 1 番线 2026-02、2026-04、2026-05 的照片里仍是同一种三色板，没有换代。对照新照片补了三处 M1 没有做的内容：

1. 末行的在线位置（前两站 ⇨ 前一站 ⇨ 当駅，电车所在的站反白）。
2. 1 番线的抬头：番号在左时，线路符号靠左，下面有直通线路的小字母，方面占满右侧。
3. 英文种别居中。

2 番线只有 2020–2021 年的照片，2025 年以后的近照没有找到。它与 1 番线是同一批设备，但 2 番线抬头文字的**现状未核实**。

## 4. 发车标：照片与逐项对照

预览图在 `E:\Workteree\SENKIRO-evidence\2026-12-24\P4-S7\`，机位按照片的方向设置，画面里的车次是演示数据。

### 4.1 `jr-west-loop`：JR 西日本 大阪环状线

| 照片 | 拍摄 | 车站与站台 | 作者、许可 |
| --- | --- | --- | --- |
| [快速 東岸和田行き](https://kansai-jruser.com/archives/osaka-for-higashi-kishiwada.html) | 2026-02 | 大阪站 1 番线；日英、在线位置、进站都有 | 博客「関西のJRへようこそ！」，保留所有权利 |
| [快速 鳳行き](https://kansai-jruser.com/archives/osaka-rapid-for-otori.html) | 2026-05 | 大阪站 1 番线 | 同上 |
| [天王寺行き（内回り）](https://kansai-jruser.com/archives/osaka-for-tennoji-via-nishikujo.html) | 2026-05 | 大阪站 1 番线 | 同上 |
| [乗車位置 2021](https://kansai-jruser.com/archives/osaka-boarding-position2021.html) | 2020-09 至 2021-03 | 大阪站 1・2 番线 | 同上 |
| [接近表示](https://kansai-jruser.com/archives/train-approaching2.html) | 2020-09 | 大阪站 1・2 番线 | 同上 |

预览：`board-jr-west-loop-1-ja-idle.png`、`board-jr-west-loop-1-en-approaching.png`、`board-jr-west-loop-2-ja-approaching.png`

| 项目 | 实拍 | 模型 | 结论 |
| --- | --- | --- | --- |
| 屏 | 三色 LED，五行，每行 16 点 | 288 × 92 点，五行，行间空 3 点 | 一致；点数是数出来的 |
| 栏目 | 種別、乗車位置、時刻、行先、遅れ | 相同，日英两行 | 一致 |
| 内容颜色 | 普通绿、快速橙、时刻橙、行先绿 | 相同 | 一致 |
| 方面写法 | 「西九条・新今宮」压缩后接小字「方面」 | 相同 | 一致 |
| 在线位置 | 末行三个箭头形站名框，电车所在站反白 | 相同 | 一致；电车在两站之间时照片画一个小电车，**没有做** |
| 进站 | 首行时刻处反白「電車がまいります」与「Train Approaching」交替 | 相同 | 一致；交替间隔 2 秒为**默认值** |
| 抬头飞机图形 | 「関西空港」前有飞机图形 | 没有画 | **不符**，待补 |
| 字形 | 设备自带点阵字 | 由 Noto Sans JP 细化成单点笔画 | 近似，个别笔画不同 |
| 点距、箱体尺寸 | 照片无标尺 | 点距 6.5 mm，箱体由点数换算 | **推定** |

### 4.2 `jr-west-island`：JR 西日本 京都站在来线

| 照片 | 拍摄 | 车站与站台 | 作者、许可 |
| --- | --- | --- | --- |
| [はなあかり 敦賀行き](https://kansai-jruser.com/archives/kyoto-hana-akari-for-tsuruga.html) | 2025-07 | 京都站 | 同上博客，保留所有权利 |
| [120 分以上の遅れ](https://kansai-jruser.com/archives/kyoto-delay-120minutes-over.html) | 2025-03、2025-04 | 京都站 | 同上 |
| [新快速 大久保行き](https://kansai-jruser.com/archives/kyoto-special-rapid-for-okubo2025.html) | 2025-11 | 京都站 | 同上 |
| [瑞風](https://kansai-jruser.com/archives/kyoto-mizukaze-for-kyoto.html) | 2026-07 | 京都站 | 同上 |

预览：`board-jr-west-island-ja-idle.png`、`board-jr-west-island-en-approaching.png`

| 项目 | 实拍 | 模型 | 结论 |
| --- | --- | --- | --- |
| 屏 | 三色 LED，五行，两端有方向箭头 | 320 × 92 点，箭头相同 | 一致 |
| 抬头 | 背光，左右各一组番号、线路、方面 | 相同；只有一条线时合成一组 | 一致 |
| 晚点 | 红字「遅れ約10分」 | 相同 | 一致 |
| 进站 | 与环状线相同 | 相同 | 一致 |
| 点距、箱体尺寸 | 无标尺 | 6.5 mm | **推定** |

### 4.3 `osaka-metro`：大阪地铁 御堂筋线

| 照片 | 拍摄 | 车站与站台 | 作者、许可 |
| --- | --- | --- | --- |
| [大阪メトロなんば駅発車標 2番線新大阪行き.jpg](https://commons.wikimedia.org/wiki/File:%E5%A4%A7%E9%98%AA%E3%83%A1%E3%83%88%E3%83%AD%E3%81%AA%E3%82%93%E3%81%B0%E9%A7%85%E7%99%BA%E8%BB%8A%E6%A8%99_2%E7%95%AA%E7%B7%9A%E6%96%B0%E5%A4%A7%E9%98%AA%E8%A1%8C%E3%81%8D.jpg) | 2026-04-26 | なんば 2 番线，日文 | NatsuTV，CC0 |
| [大阪メトロなんば駅発車標 2番線新大阪行き英語.jpg](https://commons.wikimedia.org/wiki/File:%E5%A4%A7%E9%98%AA%E3%83%A1%E3%83%88%E3%83%AD%E3%81%AA%E3%82%93%E3%81%B0%E9%A7%85%E7%99%BA%E8%BB%8A%E6%A8%99_2%E7%95%AA%E7%B7%9A%E6%96%B0%E5%A4%A7%E9%98%AA%E8%A1%8C%E3%81%8D%E8%8B%B1%E8%AA%9E.jpg) | 2026-04-26 | なんば 2 番线，英文 | NatsuTV，CC0 |
| [大阪メトロ心斎橋駅発車標 1番線なかもず行き.jpg](https://commons.wikimedia.org/wiki/File:%E5%A4%A7%E9%98%AA%E3%83%A1%E3%83%88%E3%83%AD%E5%BF%83%E6%96%8E%E6%A9%8B%E9%A7%85%E7%99%BA%E8%BB%8A%E6%A8%99_1%E7%95%AA%E7%B7%9A%E3%81%AA%E3%81%8B%E3%82%82%E3%81%9A%E8%A1%8C%E3%81%8D.jpg) | 2026-04-26 | 心斎橋 1 番线，日文 | NatsuTV，CC0 |
| [大阪メトロ心斎橋駅発車標 1番線なかもず行き英語.jpg](https://commons.wikimedia.org/wiki/File:%E5%A4%A7%E9%98%AA%E3%83%A1%E3%83%88%E3%83%AD%E5%BF%83%E6%96%8E%E6%A9%8B%E9%A7%85%E7%99%BA%E8%BB%8A%E6%A8%99_1%E7%95%AA%E7%B7%9A%E3%81%AA%E3%81%8B%E3%82%82%E3%81%9A%E8%A1%8C%E3%81%8D%E8%8B%B1%E8%AA%9E.jpg) | 2026-04-26 | 心斎橋 1 番线，英文 | NatsuTV，CC0 |
| [梅田駅なかもず行き発車標.jpg](https://commons.wikimedia.org/wiki/File:%E6%A2%85%E7%94%B0%E9%A7%85%E3%81%AA%E3%81%8B%E3%82%82%E3%81%9A%E8%A1%8C%E3%81%8D%E7%99%BA%E8%BB%8A%E6%A8%99.jpg) | 2024-04-14 | 梅田 | CC0 |
| [発車標まとめ 2026 年版](https://osaka-subway.com/post-39509/) | 江坂 2021-02；本町、天王寺 2025-01 前后 | 江坂 1・2 番线的进站与发车画面 | Osaka-Subway.com，保留所有权利 |

预览：`board-osaka-metro-ja-idle.png`、`board-osaka-metro-ja-approaching.png`、`board-osaka-metro-en-dwelling.png`

| 项目 | 实拍 | 模型 | 结论 |
| --- | --- | --- | --- |
| 屏 | 全彩 LED，番号色板在侧面 | 448 × 160 点，色板随线路色 | 一致 |
| 先发、次发 | 洋红「先発 1st.」、蓝「次発 2nd.」 | 相同 | 一致 |
| 在线位置 | 站名、站号框与橙色空心箭头 | 相同 | 一致 |
| 进站 | 两节车厢图形加橙底「電車が到着します」 | 相同；车厢按线路色画 | 版式一致；车厢是简化图形 |
| 停车中 | 上行换成次发，橙底「電車が発車します　Train Departing」 | 相同 | 一致 |
| 进站时的时刻 | 2021 年的照片没有时刻；2022-12-10 起平时显示时刻 | 进站时保留时刻 | **推定**，缺 2023 年以后的进站照片 |
| 第三行 | 滚动宣传文字 | 留空 | 有意不做：没有可引用的正式文案 |
| 小型板 | 本町省略第三行，天王寺分成两块 | 没有做 | 缺口 |
| 点距、箱体尺寸 | 无标尺 | 4 mm | **推定** |

### 4.4 `minatomirai-left`、`minatomirai-right`：港未来线

| 照片 | 拍摄 | 车站与站台 | 作者、许可 |
| --- | --- | --- | --- |
| [Bashamichi-STA Home.jpg](https://commons.wikimedia.org/wiki/File:Bashamichi-STA_Home.jpg) | 2021-12-18 | 馬車道 1・2 番线 | MaedaAkihiko，CC BY-SA 4.0 |
| [Bashamichi Station 2022 Dec 20](https://commons.wikimedia.org/wiki/File:Bashamichi_Station_2022_Dec_20_various_01_57_11_438000.jpeg) | 2022-12-20 | 馬車道 | Nesnad，CC BY 4.0 |

预览：`board-minatomirai-left-ja-idle.png`、`board-minatomirai-right-ja-idle.png`

| 项目 | 实拍 | 模型 | 结论 |
| --- | --- | --- | --- |
| 抬头 | 白底，方面、英文、橙色小时钟，番号蓝圆 | 相同，左右镜像两种 | 一致 |
| 屏 | 三行 LED，种别与両数、行先、时刻 | 336 × 48 点 | 与 2021 年照片一致 |
| **现状** | 2022-12 的照片里已换成 LCD | 仍是 2021 年的 LED 板 | **不是现状**；LCD 那张太糊，看不清排版 |
| 箱体 2.2 × 0.42 × 0.22 m | 无标尺 | 同左 | **推定** |

要改成现状，缺一张 2023 年以后、能看清文字的 LCD 发车标照片。

### 4.5 `nagoya-subway`：名古屋市营 东山线

照片：[Subway Nagoya-STA Higashiyama-Line Platform1.jpg](https://commons.wikimedia.org/wiki/File:Subway_Nagoya-STA_Higashiyama-Line_Platform1.jpg)，2025-05-08，名古屋站 1 番线，MaedaAkihiko，CC0。预览：`board-nagoya-subway-ja-idle.png`

| 项目 | 实拍 | 模型 | 结论 |
| --- | --- | --- | --- |
| 屏 | 两行，时刻绿、行先橙 | 480 × 64 点 | 一致；照片上字小，点数为**推定** |
| 时钟 | 左端白色指针钟 | 相同，由 `clock` 驱动 | 一致 |
| 抬头 | 方面、英文、箭头、番号 | 相同 | 一致 |
| 英文画面、进站画面 | 没有拍到 | 只做日文，进站时保持平常画面 | 缺这两种照片 |
| 箱体 2.4 × 0.38 × 0.28 m | 无标尺 | 同左 | **推定** |

### 4.6 `meitetsu`：名铁名古屋站

| 照片 | 拍摄 | 车站与站台 | 作者、许可 |
| --- | --- | --- | --- |
| [「名鉄名古屋駅が分かりにくい」問題](https://note.com/3307meiden/n/n4b3020215a6b) | 文章 2022-02-28 | 名鉄名古屋，屏幕画面 | めいでん，保留所有权利 |
| [Electronic signage of Meitetsu-Nagoya Station on platform.JPG](https://commons.wikimedia.org/wiki/File:Electronic_signage_of_Meitetsu-Nagoya_Station_on_platform.JPG) | 2015-01-24 | 名鉄名古屋 2・3 番，箱体 | そらみみ，CC BY-SA 4.0 |
| [… platform 2.JPG](https://commons.wikimedia.org/wiki/File:Electronic_signage_of_Meitetsu-Nagoya_Station_on_platform_2.JPG) | 2015-01-25 | 同上 | 同上 |

预览：`board-meitetsu-ja-idle.png`

| 项目 | 实拍 | 模型 | 结论 |
| --- | --- | --- | --- |
| 屏 | LCD，三班：先発、次発、次々発 | 相同 | 一致 |
| 种别与行先 | 彩底种别字，行先彩色边框随方向变色 | 颜色由数据给 | 一致 |
| 抬头 | 「←3 特別車ご案内」 | 只有箭头与番号 | 有意省略：照片是特别车专用板 |
| 进站画面 | 没有拍到 | 保持平常画面 | 缺照片 |
| 箱体 1.25 × 1.08 × 0.42 m | 照片为 2015 年 | 同左 | **推定**；箱体照片较旧，现状未核实 |

### 4.7 `sapporo-subway`：札幌市营

照片：[札幌の地下鉄 5 年間の変化](https://note.com/kinnanpira/n/n02efbe3b1ae2)，文章 2026-12-16，2 番线（麻生行、新さっぽろ行），保留所有权利。预览：`board-sapporo-subway-ja-idle.png`

| 项目 | 实拍 | 模型 | 结论 |
| --- | --- | --- | --- |
| 屏 | LCD，一次一班，时刻、站号、行先，背景画 | 相同；背景是简化图形 | 版式一致 |
| 第二班 | 洋红「後発」 | 相同 | 一致 |
| 浅蓝第二语言行 | 照片拍到中文 | 英文 | **推定** |
| 轮换 | 间隔未知 | 5 秒一步，首班两步、后发一步 | **默认值** |
| 下方提示条 | 有时显示通过提示 | 留黑 | 没有做 |
| 进站画面 | 没有拍到 | 保持平常画面 | 缺照片 |
| 箱体 2.1 × 0.55 × 0.3 m | 无标尺 | 同左 | **推定** |

东丰线用另一种两行全彩 LED，没有做。

### 4.8 `hankyu`：阪急

| 照片 | 拍摄 | 车站与站台 | 作者、许可 |
| --- | --- | --- | --- |
| [Hankyu Osaka-umed Sta platform 3 …](https://commons.wikimedia.org/wiki/File:Hankyu_Osaka-umed_Sta_platform_3_Rapid_Limited_Exp_Kyoto-kawaramachi.jpg) | 2025-06-15 | 大阪梅田 3 号线 | NatsuTV，CC0 |
| [Kyoto-Kawaramachi-STA Platform1-3.jpg](https://commons.wikimedia.org/wiki/File:Kyoto-Kawaramachi-STA_Platform1-3.jpg) | 2025-06-16 | 京都河原町 1–3 号线，含「烏丸 ⇨ 当駅」 | MaedaAkihiko，CC0 |

预览：`board-hankyu-en-idle.png`、`board-hankyu-ja-approaching.png`

| 项目 | 实拍 | 模型 | 结论 |
| --- | --- | --- | --- |
| 屏 | 全彩 LED 三行：先后、时刻、种别色块、行先 | 384 × 76 点 | 一致 |
| 进站 | 「烏丸 ⇨ 当駅」 | 相同，前一站由数据给 | 一致 |
| 英文先后 | 拍到「Second」 | 首班写「First」 | 「First」为**推定** |
| 下两行 | 滚动案内文字 | 留空 | 有意不做：没有正式文案 |
| 箱体 1.95 × 0.42 × 0.34 m | 无标尺 | 同左 | **推定** |

### 4.9 `kintetsu`：近铁

照片：[近鉄京都駅・列車時刻表示（列車接近表示あり）.jpg](https://commons.wikimedia.org/wiki/File:%E8%BF%91%E9%89%84%E4%BA%AC%E9%83%BD%E9%A7%85%E3%83%BB%E5%88%97%E8%BB%8A%E6%99%82%E5%88%BB%E8%A1%A8%E7%A4%BA%EF%BC%88%E5%88%97%E8%BB%8A%E6%8E%A5%E8%BF%91%E8%A1%A8%E7%A4%BA%E3%81%82%E3%82%8A%EF%BC%89.jpg)，2017-04-19，京都站 1 番线，水瀬悠志，CC BY-SA 4.0。预览：`board-kintetsu-ja-approaching.png`

| 项目 | 实拍 | 模型 | 结论 |
| --- | --- | --- | --- |
| 屏 | LCD：时刻、种别、行先与站号、両数、停车站两行 | 相同 | 一致 |
| 进站 | 红字「電車にご注意ください」 | 相同 | 一致 |
| 先后 | 拍到「次発」 | 首班写「先発」 | 「先発」为**推定** |
| 停车站下的滚动文字 | 有 | 留空 | 有意不做 |
| 现状 | 照片为 2017 年 | 同左 | **现状未核实**，缺 2023 年以后的照片 |
| 箱体 1.55 × 0.77 × 0.26 m | 无标尺 | 同左 | **推定** |

### 4.10 `kyoto-subway`：京都市营 乌丸线

照片：[新しい発車標を見てきました](https://207hd.com/post-29505)，2023-01-06，九条站 1・2 番线，鉄道プレス，保留所有权利；这种板 2022-11 起启用。预览：`board-kyoto-subway-ja-idle.png`、`board-kyoto-subway-en-approaching.png`

| 项目 | 实拍 | 模型 | 结论 |
| --- | --- | --- | --- |
| 固定面板 | 线路色条、番号、方面、站号 | 相同，番号可在左或右 | 一致 |
| 屏 | LCD：先发大字、次发一行、在线位置一行 | 相同 | 一致 |
| 语言 | 日、英、中、韩轮换 | 日、英 | 缺中韩文，数据里没有 |
| 进站 | 「まもなく電車がまいります／The train will arrive shortly.」 | 相同 | 一致 |
| 发车前提示 | 只拍到一部分 | 没有做 | 缺完整照片 |
| 箱体 1.75 × 0.7 × 0.3 m | 无标尺 | 同左 | **推定** |

检票口与东西线的版本没有做。

## 5. 站名标：照片与逐项对照

预览文件名为 `name-<编号>.png`。尺寸比例从照片量得，绝对尺寸一律为**推定**。公司标志一律不画（README 规定），下表不再重复。字体是 Noto Sans JP，与各社专用字体有细微差别。

| 编号 | 照片 | 拍摄 | 车站 | 作者、许可 | 对照结论 |
| --- | --- | --- | --- | --- | --- |
| `jr-west-white` | [Osaka Station Sign (Osaka Loop Line) 2.jpg](https://commons.wikimedia.org/wiki/File:Osaka_Station_Sign_%28Osaka_Loop_Line%29_2.jpg) | 2019-02-01 | 大阪 | そらみみ，CC BY-SA 4.0 | 一致；照片较旧 |
| `jr-west-black` | [Kyobashi Station Sign (Osaka Loop Line) 3.jpg](https://commons.wikimedia.org/wiki/File:Kyobashi_Station_Sign_%28Osaka_Loop_Line%29_3.jpg) | 2019-02-03 | 京橋 | そらみみ，CC BY-SA 4.0 | 一致；照片较旧 |
| `osaka-metro` | [Nishinakajima-Minamigata](https://commons.wikimedia.org/wiki/File:Nishinakajima-Minamigata-STA_Name-sign.jpg) | 2026-07-19 | 西中島南方 | MaedaAkihiko，CC0 | 一致 |
| `kyoto-subway-dark` | [Shijo-STA Name-sign.jpg](https://commons.wikimedia.org/wiki/File:Shijo-STA_Name-sign.jpg) | 2026-05-30 | 四条（乌丸线） | MaedaAkihiko，CC0 | 一致 |
| `kyoto-subway-light` | [Karasuma-oike Tozai-Line](https://commons.wikimedia.org/wiki/File:Karasuma-oike-STA_Tozai-Line_Name-sign.jpg) | 2026-07-18 | 烏丸御池（东西线） | MaedaAkihiko，CC0 | 一致 |
| `nagoya-subway` | [Sakae-STA Meijo-Line Name-sign.jpg](https://commons.wikimedia.org/wiki/File:Sakae-STA_Meijo-Line_Name-sign.jpg) | 2026-02-18 | 栄（名城线） | MaedaAkihiko，CC0 | 一致；下缘的换乘行没有做。平安通的深色款没有做 |
| `hankyu` | [Karasuma](https://commons.wikimedia.org/wiki/File:Karasuma-STA_Name-sign.jpg) | 2026-06-21 | 烏丸 | MaedaAkihiko，CC0 | 一致 |
| `kintetsu` | [Kawachi-Eiwa](https://commons.wikimedia.org/wiki/File:Kawachi-Eiwa-STA_Name-sign.jpg) | 2026-11-23 | 河内永和 | MaedaAkihiko，CC0 | 一致 |
| `meitetsu` | [Inuyama-Yuen](https://commons.wikimedia.org/wiki/File:Inuyama-Yuen-STA_Name-sign.jpg) | 2026-02-18 | 犬山遊園 | MaedaAkihiko，CC0 | 一致，含中韩文 |
| `keihan` | [Temmabashi](https://commons.wikimedia.org/wiki/File:Keihan-Main-Line_Temmabashi-STA_Name-sign.jpg) | 2026-06-20 | 天満橋 | MaedaAkihiko，CC0 | 一致 |
| `jr-central` | [Shimada](https://commons.wikimedia.org/wiki/File:JRC_Shimada-STA_Name-sign.jpg) | 2026-05-05 | 島田 | MaedaAkihiko，CC0 | 一致；两侧立柱没有做 |
| `jr-hokkaido` | [Chitose](https://commons.wikimedia.org/wiki/File:JRH_Chitose-STA_Name-sign.jpg) | 2025-08-01 | 千歳 | MaedaAkihiko，CC0 | 牌面一致；白色管架没有做 |
| `tokyo-metro` | [Kita-sando](https://commons.wikimedia.org/wiki/File:Kita-sando-STA_Name-sign.jpg) | 2026-05-27 | 北参道 | MaedaAkihiko，CC0 | 一致 |
| `nankai` | [Nankai Sakaihigashi Sign2026.jpg](https://commons.wikimedia.org/wiki/File:Nankai_Sakaihigashi_Sign2026.jpg) | 2026-02-24 | 堺東 | 日根野，CC0 | 一致 |
| `sapporo-subway` | [Hosui Susukino Signs 1.jpg](https://commons.wikimedia.org/wiki/File:Hosui_Susukino_Signs_1.jpg) | 2012-05-09 | 豊水すすきの | Ninosan，CC0 | 与照片一致；**照片是 2012 年，现状未核实** |
| `minatomirai` | [みなとみらい線完乗記](https://note.com/arcenz603/n/nb07f3f507301) | 2025-11 下旬 | 横浜 | 有瀬のち，保留所有权利 | 一致；编号框里的浅蓝波纹没有画 |

港未来线的站名标原先按 2013 年的照片做，与 2025 年的实物不同（比例、色带白边、编号框两侧断开），已按新照片重做。

## 6. 默认值与推定汇总

- 日英轮换：JR 西日本 6 秒，其余 5 秒，都是**默认值**，照片只能证明会轮换。
- 名古屋市营、名铁、近铁、札幌市营只有日文画面的照片，所以不轮换。
- 没有进站照片的板（港未来线、名古屋市营、名铁、札幌市营）进站时保持平常画面，不自拟文字。测试固定了这份名单，并禁止「Now stopping」和单独的「停車致します。」。
- 所有点距与箱体尺寸都是**推定**。
- 车次与时刻是演示数据，预览页写明「演示运行：车次与时刻不是真实时刻表」。

## 7. 还缺的照片

1. 大阪站 2 番线：2025 年以后的抬头。
2. 御堂筋线：2023 年以后的进站画面。
3. 港未来线：能看清文字的 LCD 发车标。
4. 名古屋市营东山线：英文画面与进站画面。
5. 名铁名古屋：2023 年以后的箱体与进站画面。
6. 近铁：2023 年以后的 LCD 发车标。
7. 札幌市营：进站画面；2023 年以后的站名标。

## 8. 待续

导向牌（出口与换乘）、名铁乘车位置灯、站台门状态接口、16 块板同时更新的帧时间实测、`world-3d-motion` 慢用例的时限、JR 东日本迁入（等 V3-W4 合入）。

## 9. Validation Log

只列实际运行过的命令。

| 命令 | 位置 | 结果 |
| --- | --- | --- |
| `biome check --error-on-warnings src/boards preview tests/boards.test.ts` | 本分支 | 退出 0 |
| `tsc -p tsconfig.json --noEmit`（`world-3d-runtime`） | 本分支 | 退出 0 |
| `vitest run tests/boards.test.ts --maxWorkers=2` | 本分支 | 114 条通过 |
| `node preview/shots.mjs`（发车标 18 张、站名标 16 张） | 本分支，Chromium | 退出 0，页面没有报错 |

没有运行：网页里的实际加载、帧率与显存。
