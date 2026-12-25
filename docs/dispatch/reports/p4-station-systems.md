# Dispatch Report — P4-S7 各社站台案内板、站名标与导向牌

- **Status**: `READY_FOR_MERGE`（M1–M6 全部收官：12 种发车标、17 种站名标、16 种悬吊出口/换乘导视牌、动态设施接口、V3-W4 合流与 JR 东日本迁入接线、16 块板性能实测与审片复核全部完成）
- **Branch**: `claude/p4-station-systems-d71d48`
- **Merge Base**: `0be377a`（`integration/phase-4`，经纯 `--no-ff` 合并提交 `83bf0c8` 同步至本分支，无署名）
- **Head Commit**: 本报告所在提交
- **Model Used**: Claude Opus 5.6（M1–M5 前半段）+ Gemini 4 Neon（V3-W4 合流、导视牌、动态设施、M6 JR 东日本迁入、审片与收官验证）
- **资料查阅日**: 2026-12-24 至 2026-12-25

照片只用来观察，没有下载进仓库，本报告只列链接。标「保留所有权利」的页面只作核对。

## 1. Owned Paths Check

- 工作树 `E:\Workteree\SENKIRO\p4-station-systems-d71d48` 开工时工作区干净（`apps/web/src/assets/fonts/*` 经 `git checkout --` 复查无脏改动），未触碰 `apps/web/**`、`packages/rail-3d-assets/**`、`rail-alignments/*.json` 或 `pnpm-lock.yaml`。
- 先执行 `git merge --no-ff --no-edit integration/phase-4`（`83bf0c8`）完整合入 `0be377a`（V3-W4），再完成 M2–M6。
- 新增/改动限定在 `packages/world-3d-runtime/src/{boards/**,departure-board.ts,station-signage-canvas.ts,station-layer.ts,index.ts}`、`packages/world-3d-runtime/preview/**`、`packages/world-3d-runtime/tests/{boards.test.ts,city-agnostic.test.ts}` 与本报告。
- 无新增依赖，无照片/贴图/审片大图入 Git（全部审片图保存在仓外 `E:\Workteree\SENKIRO-evidence\2026-12-25\p4-station-systems\`）。

## 2. 已完成

| 内容 | 提交 |
| --- | --- |
| 版式引擎、JR 西日本两块发车标 | `68bb2d9`（M1，已合入 `5439d11`） |
| 大阪地铁发车标、16 种站名标 | `5ef39c1` |
| 港未来线（左右两种）、名古屋市营、名铁、札幌市营、阪急、近铁、京都市营发车标 | `d5cf9e8` |
| 按 2025、2026 年照片订正环状线、御堂筋线、港未来线站名标 | `5be138f` |
| 名铁站名标的中文与韩文 | `5b90a01` |
| V3-W4 合流同步（`integration/phase-4` `0be377a`） | `83bf0c8` |
| 16 种悬吊出口/换乘导视牌、动态设施接口、JR 东日本迁入与接线、递归 `city-agnostic.test.ts`、多社预览与 16 块板性能实测 | 本次提交 |

`packages/world-3d-runtime/src/index.ts` 已重新导出 `BOARD_LAYOUTS`、`NAME_SIGN_LAYOUTS`、`GUIDE_SIGN_LAYOUTS`、`StationBoard`、`NameSign`、`GuideSign`、`BoardingLampBar`、`FIVE_COLOR_BOARDING_LAMPS`、`FOUR_COLOR_BOARDING_LAMPS`、`computePlatformDoorState`、`syncStationFacilities`、`updateAnalogClockHands`、`formatPlatformClock`、`analogClockPanel` 等全部公共入口，供 P4-S6-B 与 P4-S6-E 直接接入。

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

## 8. 悬吊出口/换乘导视牌（16 种，纯数据驱动）

代码位于 `src/boards/guide-sign-fields.ts`、`src/boards/guide-sign.ts`、`src/boards/guide-signs.ts` 与 `src/boards/jr-east.ts`（`jrEastGuideSign`）；示例数据位于 `preview/guide-samples.ts`（全部采用真实车站出口/检票口名与换乘线路，禁止只写泛化「出口 / のりかえ」；运行时 `src/boards/**` 零硬编码城市/站名/坐标）。

### 8.1 配色规范依据与诚实说明

以下导视牌配色角色依据各运营社公开サインマニュアル/更新报道核对；**绝对物理尺寸、字号间距与矢量象形图在无正面带标尺实拍原图时一律标为推定（`推定`）**：

| 编号 | 配色体系依据（查阅日 2026-12-25） | 关键视觉特征与状态 |
| --- | --- | --- |
| `jr-east` | V3-W4 `station-signage-canvas.ts`（`0be377a`）1:1 迁入 | 亮黄出口块 `#ffd400` + 下箭头/楼梯图标 + 白底 `[JC][JB][JA][JS]`（黄色 `[JB]` 带黑框）+ 底部他社条；`backlit-acrylic` 自发光无雾材质 |
| `jr-west-white` / `jr-west-black` | JR 西日本站台白底 / 大厅黑底指引规范（[toretabi.jp](https://www.toretabi.jp/)、[osaka.lg.jp 梅田地区导视规则](https://www.pref.osaka.lg.jp/)） | 站台白底防眩、大厅黑底白字；亮黄出口块 + 方框线路记号 + 暗边框黄标 |
| `osaka-metro` | Osaka Metro 更新导视体系（[207hd.com](https://207hd.com/)） | 黑底 `#111316` + 线路色条 + 黄色编号出口块（`1`/`4`）+ 圆形地铁标（`M`/`N`/`Y`） |
| `minatomirai` | 港未来线深海蓝 + 黄色出口编号规范 | 藏青底 `#0e172c` + 黄色出口编号块 + 方形换乘标 |
| `nagoya-subway` | 名古屋市交通局一体导视手册（[city.nagoya.jp](https://www.city.nagoya.jp/)、[trei.jp](https://www.trei.jp/)） | 洁白底 + JIS 安全黄出口编号块 + 地铁圆标（`H`/`M`）与名铁方标（`ST`）混排 |
| `meitetsu` | 名铁猩红 `#d6203a` 顶带 + 暗灰底 | 含底部双行 `specialNote` 特别车乘车提示条（`推定` 排版） |
| `sapporo-subway` | 札幌市营地铁 1980s 黑底反白手册（[207hd.com](https://207hd.com/)） | 黑底 `#0b0c0e` + 黄色降车/出口区 `#f4e022` + 线路圆标 |
| `hankyu` | 阪急栗色/深藏青克制美学 | `#1b0d14` + 金色细线 `#d4b16a` + 暖白出口块 `#f4f0e6`（无杂色） |
| `kintetsu` | 近铁深色底高对比 + 线路色方标（[kintetsu.co.jp](https://www.kintetsu.co.jp/)） | 深藏青底 + 亮黄出口块 + 底部双行 `specialNote` 特急券引导 |
| `kyoto-subway` | 京都市营地铁现行蓝色手册（[mosha2.jp](https://mosha2.jp/)） | 靛蓝底 `#0f1b33` + 亮黄出口编号块 + 圆形/方形混排换乘标 |
| `jr-central` | JR 东海橙 `#f77321` + 深灰 + 白三色（[jr-central.co.jp](https://jr-central.co.jp/)） | 极简功能主义，区分在来线与新干线指引 |
| `jr-hokkaido` | JR 北海道萌黄 `#68c043` + 高对比黑底 + 机场图标 | 支持 `airport` 飞机象形图 + 双行 `specialNote`（uシート指定席提示） |
| `keihan` | 京阪深靛蓝 + 优雅红紫/金细线 | 底部双行 `specialNote`（6 号车プレミアムカー提示） |
| `nankai` | 南海难波站 SDA 金奖/Good Design 更新体系（[nankai.co.jp](https://www.nankai.co.jp/)、[prtimes.jp](https://prtimes.jp/)） | 暗炭底 + 双色 Connected Line（蓝 `#005bac` / 橙 `#f39800`）+ 青黄 `#ffe23a` 出口块 + 机场图标 |
| `tokyo-metro` | 东京地铁 2004 更新规范（[dailyportalz.jp](https://dailyportalz.jp/)、[rei-jp.com](https://rei-jp.com/)） | 深灰底 + 温莎黄 `#ffd200` 胶囊出口编号 + 圆形地铁环（`C`/`F`）与方形 JR 标（`JY`）混排 |

所有 16 款导视牌均支持按条目指定 `shape: 'circle' | 'square'`、方向箭头（`down`/`up`/`left`/`right`）与矢量象形图（`stairs`/`airport`/`exit`/`elevator`/`none`），缺失可选字段时干净省略、不出 `—`。

## 9. 动态设施接口与 M6 JR 东日本迁入

### 9.1 动态设施（`src/boards/facilities.ts`）

- **站台走针时钟**：`updateAnalogClockHands(clock, hour)`（已接入 `station-layer.ts` 驱动 GLB 指针）、`formatPlatformClock(hour)`、`analogClockPanel(id, sizePx)`（canvas 面板驱动）。
- **分色乘车位置灯**：`BoardingLampBar`，提供 5 色（`FIVE_COLOR_BOARDING_LAMPS`：蓝/绿/水色/黄/紫）与 4 色（`FOUR_COLOR_BOARDING_LAMPS`：蓝/绿/水色/黄）纯配色板（标签由数据层传入，不出现城市/站名）。`approaching` 时目标灯以 `0.5 s` 周期闪烁、`dwelling` 常亮、`idle` 低亮待机；状态未变时返回 `false` 跳过 GPU 材质写入。
- **站台门状态接口（对接 P4-S6-E）**：`PlatformDoorStatus = 'closed' | 'opening' | 'open' | 'closing'`、`PlatformDoorState`（含 `progress: 0..1`、`installed: boolean | null`、`syncedTrainId`）、`computePlatformDoorState(...)`（未安装或未知诚实返回 `closed / 0`）与 `PlatformDoorSink`。
- **单列车状态同步**：`syncStationFacilities(snapshot, bindings)` 将时钟、乘车位置灯、站台门状态绑定至同一份列车快照。

### 9.2 M6 · JR 东日本迁入与接线

- 新增 `src/boards/jr-east.ts`：`jrEastBoard` + `jrEastBoardFields`、`jrEastNameSign` + `jrEastNameFields`、`jrEastGuideSign` + `jrEastGuideFields`。
  - **严格保留无白雾自发光亚克力材质**（V3-W4 R2）：`materialMode: 'backlit-acrylic'` 在 `createSignFaceMaterial` 内直接构造 `MeshStandardMaterial({ color: 0x000000, emissiveMap: texture, emissive: 0xffffff, emissiveIntensity: 0.95 (day) / 0.78 (night), roughness: 1.0, metalness: 0.0, envMapIntensity: 0.0 })`，**绝不经 `this.#lit(...)` 包裹**（金属外框与吊杆仍保持 `#lit`）。
  - **用语红线**：`jrEastBoard` 接近态在第二行闪烁红字 `電車がまいります` / `Train Approaching`（`everyS: 0.7, of: 3, is: [0, 1]`）；停车态保持两行正常班次，**零 `"Now stopping"`，零孤立 `"停車致します。"`**。
  - **像素管线对齐**：`jrEastBoard` LED 面板使用 `kind: 'text'`（`fillText` + `toDiodes`）而非细化点阵字形，保持与原 `DepartureBoard` 同构。
- `src/station-layer.ts` 已改接 `StationBoard` + `jrEastBoard`、`jrEastNameSign`、`jrEastGuideSign`、`createSignFaceMaterial`、`paintPanel` 与 `updateAnalogClockHands`。
- `src/departure-board.ts` 与 `src/station-signage-canvas.ts` 收敛为薄兼容包装层，保留 `atosBoardMessage` 等既有导出，无重复绘制代码。
- **引擎按需重绘修复**：`src/boards/painter.ts` 中 `PanelInputs.turns` 增加 `phases` 作用域过滤，避免 `jr-east`（`0.7 s` 闪烁）与 `jr-west`（`2 s` 交替）在 `idle` 态下触发无意义的定时重绘。
- **`tests/city-agnostic.test.ts` 升级**：递归扫描 `src/` 及 `src/boards/**` 全部 `.ts` 文件（70 条用例全过，扩展了大阪/京都/名古屋/札幌/横滨等词表，仅放行运营社固有标识）。

## 10. 16 块板同时更新性能实测与审片证据

### 10.1 Chromium 实测（`preview/?kind=bench`，`bench-16-boards.png`）

| 指标 | 实测值 | 说明 |
| --- | --- | --- |
| 同时挂载板数 | `16` | 混合 12 种版式（`jr-east`、`jr-west`、`osaka-metro`、`minatomirai`、`nagoya-subway`、`meitetsu`、`sapporo-subway`、`hankyu`、`kintetsu`、`kyoto-subway`） |
| 初始绘制次数 `initRedraws` | `43` | 每块面板首帧各绘一次 |
| 待机 120 帧增量 `idleRedrawDelta` | **`0`** | 按需脏重绘生效，零无效重绘 |
| 待机平均帧时间 `idleAvgFrameMs` | **`0.0808 ms`** | 16 块板每帧纯状态比对总耗时 |
| 切换 20 帧重绘次数 `switchRedrawDelta` | `440` | 强制 16 块板同时切语言 + 切进站/停车/待机 + 闪烁步进（最坏场景） |
| 切换平均 / P95 / 最大帧时间 | `73.16 ms` / `483.4 ms` / `483.4 ms` | 峰值出现在首次触发全量点阵字形细化缓存（冷启动）时；常规站台每次仅 1–2 块板变化且语言切换错开 |

### 10.2 审片证据目录与逐张核看结果

目录：`E:\Workteree\SENKIRO-evidence\2026-12-25\p4-station-systems\`（全部 8 张截图零页面错误，已委派独立审片子代理逐张核看并对照 V3-W4 `05`/`06` 参考图）：

- `jr-east-board-ja-idle.png` — **PASS**（顶栏 `[JY]` 与两行 24 点阵齐整清晰）
- `jr-east-board-ja-approaching.png` — **PASS**（第二行红字 `電車がまいります` 清晰无叠压）
- `jr-east-board-en-dwelling.png` — **PASS**（停车态保持两行正常班次，零 `"Now stopping"` / 零 `"停車致します。"`）
- `jr-east-name.png` — **PASS**（`SJK`、`[JY 17]`、`山`/`区`、4 国语、黑字邻站绿箭头带与 `[JY 18]` 与 V3-W4 `06` 一致）
- `jr-east-guide.png` — **PASS**（黄底具体出口名 `Central East / East & West Exits`、白底带黑框 `[JB]` 与底部他社条与 V3-W4 `05` 一致）
- `all-guides.png` — **PASS**（首轮检出 `jr-west-black` `[A]` 间距偏紧、4 家 `specialNote` 单行偏挤、`nagoya-subway`/`jr-west-white` 徽章描边偏弱与 `tokyo-metro` `[JY]` 未区分方标，已全部修复为双行备注条、14 px 栏间距、加粗描边及按条目区分 `circle`/`square` 后复核 **PASS**；注：`jr-hokkaido` 与 `nankai` 第 2 行为机场飞机图标，对应空港快线备注）
- `facilities.png` — **PASS**（5 色 / 4 色乘车位置灯 `idle`/`approaching`/`dwelling` 与 `12:08` 指针时钟正确，图注统一为 `(target: green)`）
- `bench-16-boards.png` — **PASS**（性能数据见 §10.1）

## 11. Validation Log

只列实际运行过的命令（工作树 `E:\Workteree\SENKIRO\p4-station-systems-d71d48`，`TURBO_CACHE_DIR` 隔离至工作树 `.turbo\cache`）：

| 命令 | 结果 | 退出码 |
| --- | --- | --- |
| `npx biome check --write packages/world-3d-runtime` | 85 文件干净 | `0` |
| `node packages/world-3d-runtime/preview/shots.mjs`（8 张预览/基准图，含修复后 3 张重拍） | 零页面错误 | `0` |
| `pnpm --filter @senkiro/world-3d-runtime test` | 9/9 文件，295/295 用例通过（含 `boards.test.ts` 162/162、`city-agnostic.test.ts` 70/70 递归、`signage.test.ts` 11/11、`world-scene.test.ts` 12/12 含 10× 零泄漏） | `0` |
| `pnpm --filter @senkiro/world-3d-runtime build` | `tsc -p tsconfig.build.json` 通过 | `0` |
| `pnpm check` | `biome check --error-on-warnings .`（1592 文件）+ `turbo run typecheck`（28/28 包）通过 | `0` |

未运行：全仓 `pnpm test`（按内存硬规则避免多会话并发 OOM）、`apps/web` E2E 与真实浏览器长时显存压测。
