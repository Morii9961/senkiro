# P4-W0-R7 · S5-D 20 车系缺失实拍与数据缺口专项调研

查阅与核验日期：**2026-12-25 至 2026-12-26**。照片仅作目视核查，未将任何图片或 PDF 二进制提交入 Git；下文仅记录页面网址、拍摄日期、作者、许可及直读参数。

本文在 [fleet-batch-1.md](fleet-batch-1.md)、[fleet-east.md](fleet-east.md)、[fleet-west.md](fleet-west.md) 与 [p4-w0-fleet-east.md §6](../../reports/p4-w0-fleet-east.md) 的基础上，按 **S5-D1（7 款）/ S5-D2（7 款 + PRiVACE `2359`）/ S5-D3（6 款）** 汇总补齐的实拍链接、灯组行列、LED 点阵比例、现行时刻表默认车次、转向架轴距/轮径/中心距、门宽、近铁 80000 `サ80300`（41 席）修正依据，以及仍查不到需保留 `null` 或「不做驾驶室」的诚实清单。

## 0. 证据分级标记

| 标记 | 含义 |
|---|---|
| **[厂]** | 车辆厂技报、运营商官方 PDF / 官网 |
| **[刊]** | 铁路专业刊物及其网站（含鉄道ホビダス「台車近影」） |
| **[百科]** | 日文维基百科信息框或正文（注引刊物但本单未逐条复查纸刊原页） |
| **[爱好者]** | `mothji52` LED 资料室、`dkkawachi` 诸元库、`RailFile.jp`、`coocan` 等第三方整理站 |
| **[照]** | 对 Wikimedia Commons 实拍图目视核验（前会话 `47bd162d` 落盘缩略图复核） |
| `null` | 已检索但未取得可核实公开依据，绝不臆造 |

> **统一提示**：本文只记录文档依据，未修改任何代码或旧调研文件。所有车体电子屏停留秒数除 **JR 西日本 323 系** 由连拍 EXIF 时间戳直接证得约 3 秒外，其余车系若无官方或连拍证据均标 `null`。

---

## 1. 总览矩阵（20 车系）

### 1.1 S5-D1（Tier 1 · 7 车系）

| 车系 ID | 转向架型号 | 中心距 / 轴距 / 轮径 (mm) | 门宽 (mm) | 前面 LED 点阵 | 侧面 LED 点阵 | 尾灯亮实拍 (Commons) | 现行参考车次 |
|---|---|---|---|---|---|---|---|
| `323` | WDT63C / WTR246H·I | `13,800` / `2,100` / `860` | `1,300` | 左右分屏（种别+行先，点阵 `null`） | 一体全彩（点阵 `null`，3s 轮换） | 已补（CC BY 4.0） | 见 [fleet-west.md](fleet-west.md) §1 |
| `y500` | TS-1019A / TS-1020A | `13,800` / `2,100` / `null` | `1,300` | 更新前 `32×32 / 72×48 / 96×32`；全彩 `32×32 / 48×32 / 96×32` | 更新前 `64×32 / 96×32`；全彩 `144×24`；Y517F 侧面 `彩Vision` LCD | 已补（CC BY-SA 3.0） | 见 [fleet-east.md](fleet-east.md) §4 |
| `e233-3000` | DT71 / TR255·TR255A | `13,800`（`null` 直源）/ `null`（百科未录）/ `null`（百科未录） | 普通 `1,300` / 绿车 `810` | `160×32` + 列番 `64×16` | `128×32` | 已补（CC0 + CC BY-SA 2.1 jp） | `2548Y` 普通小金井行（实拍确认） |
| `315` | C-DT69 / C-T257 | `13,800` / `2,100` / `860` | `1,300` | 种别 `80×32` / 行先 `80×32` | `176×32` | 已补（CC BY-SA 3.0） | `5605M` 快速瑞浪 / `3634M` 普通名古屋（照片） |
| `metro-17000` | FS781 | `null` / `null` / `null` | `null` | 运番 `48×32` / 行先 `160×32` | `160×32` | 已补（CC BY 3.0） | 见 [fleet-east.md](fleet-east.md) §7 |
| `metro-18000` | FS781（同系） | `null` / `null` / `null` | `null` | 运番 `48×32` / 行先 `160×32` | `160×32` | **`null`（Commons 无）** | 见 [fleet-east.md](fleet-east.md) §8 |
| `tokyu-2020` | TS-1041 / TS-1042·A | `13,800` / `2,100` / `860` | `1,300` | 运番 `96×24` / 种别+行先 `288×48` | `128×32` | 已补（CC BY-SA 4.0） | 见 [fleet-east.md](fleet-east.md) §10 |

### 1.2 S5-D2（Tier 2 · 7 车系 + 阪急 9300 PRiVACE `2359`）

| 车系 ID | 转向架型号 | 中心距 / 轴距 / 轮径 (mm) | 门宽 (mm) | 默认涂装 / 特殊要求 | 驾驶室照 | 现行时刻表 / 默认车次 |
|---|---|---|---|---|---|---|
| `hankyu-2300`（+ 9300 PRiVACE `2359`） | 见官方及 [fleet-west.md](fleet-west.md) §2 | 见 `null` 说明 | 见 [fleet-west.md](fleet-west.md) | 9304F 第 4 车大阪梅田端置入 PRiVACE `2359`（40 席） | 已补 `2302F`（CC BY-SA 4.0） | [官方 PRiVACE 首页](https://www.hankyu.co.jp/privace/index.html)（子页时刻表直链 404，保留首页） |
| `keihan-8000` | KW-88 / KW-88B（M/8800T）· FS517D（其余 T） | `null`（未取直源）/ `2,100` / `860` | `null`（见旧文） | 含 Premium Car 时刻表 | 见 [fleet-west.md](fleet-west.md) §3 | [京阪 Premium Car 时刻表](https://www.keihan.co.jp/traffic/premiumcar/about/) |
| `kintetsu-80000` | KD323（M）/ KD323A（Tc·T） | `null` / `null` / `null` | `null` | **必修 `サ80300`（41 席）**：6 辆第 4 车 / 8 辆第 6 车 | 见 [fleet-west.md](fleet-west.md) §4 | `2026-03-14` 官方 PDF：`ひのとり 7` 号 大阪难波 `07:00` → 名古屋 `09:12` |
| `hanshin-1000` | SS171M / SS171T | 先头 `12,980`·中间 `12,880` / `2,100` / `860` | `1,300` | **双涂装默认朱红 Re Vermilion**（橙色可切换） | 已补（CC BY-SA 4.0） | [阪神官方车站时刻表入口](https://www.hanshin.co.jp/station/) |
| `jr-west-281` | WDT55 / WTR239 | `null` / `null` / `null` | `1,010` | 补齐车顶俯视实拍（双 `WAU703` + 浅蓝 `JR` 大标） | **`null`（不做驾驶室）** | [JR 西日本 はるか 官方页](https://www.jr-odekake.net/railroad/train/haruka/) |
| `meitetsu-2000` | SS164（M）/ SS064（T） | `null` / `2,100` / `860`（SS064） | `null`（见旧文） | 补齐 2026 全彩 LED 侧面实拍（`2003F`） | 见 [fleet-west.md](fleet-west.md) §7 | [名铁官方时刻表入口](https://www.meitetsu.co.jp/train/guidance/timetable/index.html) |
| `odakyu-70000` | NS-101（M）/ NS-101T·TA·TB（T） | `null` / `2,100` / 动 `860`·拖 `810` | 见 `GSE_70000.pdf`（门宽 `null`） | 官方 7 辆 400 席位图已核；尾灯亮实拍已补 | 见 [fleet-east.md](fleet-east.md) §11 | `2026-03-14` 官方 PDF：`はこね27号`（`0727`，`13:20` 固定 `展`/GSE） |

### 1.3 S5-D3（Tier 2/3 · 6 车系）

| 车系 ID | 转向架型号 | 中心距 / 轴距 / 轮径 (mm) | 门宽 (mm) | LED 点阵 / 关键实拍 | 驾驶室照 | 现行参考车次 |
|---|---|---|---|---|---|---|
| `e5-h5` | N-DT209 / N-TR7008 | `null` / `null` / `860` | `null`（见旧文/备注） | E5 `U14` 与 H5 `H2` **双尾灯点亮实拍已补** | H5 驾驶室 `null`（见 [fleet-east.md](fleet-east.md) §6） | `はやぶさ17号`（见 [fleet-east.md](fleet-east.md) §6） |
| `e353` | DT81·DT82A / TR265·A | `null`（见旧文）/ `null` / `null` | `null` | 侧面 `128×32`；尾灯点亮（`Azusa 33`）与车顶 `T'c-8` 实拍已补 | 见 [fleet-east.md](fleet-east.md) §5 | `あずさ33号`（`33M`，实拍记录）/ `あずさ5号`（LED 实拍） |
| `osaka-metro-400` | SS-191M / SS-191T（WS-400） | `null` / `null` / `null` | `null` | 前面 `96×32` / 侧面 `160×32`（`C10 コスモスクエア`）；驾驶室已补 | 已补（CC0） | 官网 403，保留 [fleet-west.md](fleet-west.md) |
| `metro-2000` | SC108 | `null` / `2,000` / `860` | `null` | 运番 `32×32` / 前面行先·侧面 `128×32`；丸窗与尾灯亮已补 | 见 [fleet-east.md](fleet-east.md) §9 | 官网 403，仅第三方参考 |
| `jr-hokkaido-733-3000` | N-DT733·A·B / N-TR733·A | `null` / `null` / `810` | `1,200`（`coocan` 1000 番台） | 补齐 `B3109` 特别快速机场 82 与 `N-DT733` 转向架近照 | **`null`（不做驾驶室）** | `Special Rapid Airport 82`（`B3109` 实拍） |
| `hakodate-9600` | SS05（住友金属） | 回转中心距 `8,600` / `1,600` / `610` | `null` | `9604` 5 号蓝系全彩 LED 与尾灯亮实拍已补 | **`null`（不做驾驶室）** | `2026-05-10` 官方 CSV：2 系統谷地頭 `09:34→10:21` / 5 系統どつく `10:14→11:01` |

---

## 2. S5-D1（Tier 1）逐车详细补缺

### 2.1 JR 西日本 323 系（`323`）

- **尺寸与转向架**：
  - 车体基本尺寸 [百科]（[日文维基 323 系](https://ja.wikipedia.org/wiki/JR%E8%A5%BF%E6%97%A5%E6%9C%AC323%E7%B3%BB%E9%9B%BB%E8%BB%8A)）：连结面间全长 `20,000 mm`，车体长 `19,500 mm`（先头 `19,570 mm`），车体宽/全幅 `2,950 mm`，车体高 `3,630 mm`（先头 `3,680 mm`），受电弓折叠全高 `4,085 mm`。
  - 转向架型号：动力 `WDT63C`、拖车 `WTR246H`·`WTR246I`（轻量化无摇枕轴梁式，抗蛇行减振器仅准备工事）[百科]；[JR 西日本《技術の泉》No.36](https://www.westjr.co.jp/company/action/technology/technical/pdf/36_3.pdf) [厂] 确认构造同 227 系族。
  - **转向架中心距 `13,800 mm`、固定轴距 `2,100 mm`、门宽 `1,300 mm`**（双开×3/侧）[爱好者]（[dkkawachi 323 诸元](https://dkkawachi.web.fc2.com/rail_photograph/jrwest/ec_323_0-04.html)）。
  - **车轮直径 `860 mm`** [刊]（[鉄道ホビダス WDT63A/WTR246C（225 系同族台车）](https://rail.hobidas.com/bogie/archives/2010/09/wdt63awtr246c_j.html) 亦确认 `軸距：2100mm`、`車輪径：860mm`；另参考 [近畿车辆产品页](https://www.kinkisharyo.co.jp/ourproducts/?offset=60&)）。
- **灯组行列与车顶排布** [照]：
  - 泪滴形灯壳：上部/外侧为红色尾灯，下部两颗白光 LED 投影灯为前照灯；`LS20` 尾灯实拍清晰可见红灯亮、白灯灭。
  - 车顶：每节车沿中线布置 **2 台 `WAU708B`** 浅灰圆角空调罩；先头车驾驶室顶靠前 1 根小型直立天线；单臂受电弓布置在 `クモハ323`（1 号车）后位、`モハ323-0`（前后双弓：后常用+前预备）与 `モハ323-500` 后位。**纯正俯视屋顶照：`null`（Commons 未收）**。
- **LED 轮换周期与停留秒数** [照]：
  - `mothji52` 未收录 323 系（对应 URL HTTP 404），故**精确点阵行列数：`null`**。
  - 侧面全彩 LED 实拍 EXIF 时间戳严格递增 **3 秒**：`17:50:46`（路线英文）→ `17:50:49`（经由日文）→ `17:50:52`（经由英文），证实侧面三帧轮换间隔约 **3 秒**。前面为左右双屏：左 `O 普通 / Local`（红方底白字 `O`），右 `大阪環状線 / Osaka Loop Line`。

| 用途 | 拍摄日 | 作者 · 许可 | 尺寸 (px) | Wikimedia Commons 页面 |
|---|---|---|---|---|
| 侧面 LED 帧 1（路线英文） | 2020-03-18 17:50:46 | SEASONposter · CC BY-SA 4.0 | 4592×2576 | [File:JRW_series323_destination-01.jpg](https://commons.wikimedia.org/wiki/File:JRW_series323_destination-01.jpg) |
| 侧面 LED 帧 2（经由日文） | 2020-03-18 17:50:49 | SEASONposter · CC BY-SA 4.0 | 4592×2576 | [File:JRW_series323_destination-02.jpg](https://commons.wikimedia.org/wiki/File:JRW_series323_destination-02.jpg) |
| 侧面 LED 帧 3（经由英文） | 2020-03-18 17:50:52 | SEASONposter · CC BY-SA 4.0 | 4592×2576 | [File:JRW_series323_destination-03.jpg](https://commons.wikimedia.org/wiki/File:JRW_series323_destination-03.jpg) |
| 正面 Mc323-1（LS01） | 2016-12-03 | Hahifuheho · CC0 | 3456×4608 | [File:JR_West_Mc_323-1_Front_Morinmiya.jpg](https://commons.wikimedia.org/wiki/File:JR_West_Mc_323-1_Front_Morinmiya.jpg) |
| **尾灯点亮**（LS20） | 2024-11-19 | S5A-0043 · CC BY 4.0 | 5257×2957 | [File:(JPN-Osaka)_JR_West_323_series_LS20_@_Osaka_2024-11-19_-_1.jpg](https://commons.wikimedia.org/wiki/File:%28JPN-Osaka%29_JR_West_323_series_LS20_%40_Osaka_2024-11-19_-_1.jpg) |
| 斜前/车顶轮廓（LS20） | 2024-11-19 | S5A-0043 · CC BY 4.0 | 4994×3995 | [File:(JPN-Osaka)_JR_West_323_series_LS20_@_Osaka_2024-11-19_-_2.jpg](https://commons.wikimedia.org/wiki/File:%28JPN-Osaka%29_JR_West_323_series_LS20_%40_Osaka_2024-11-19_-_2.jpg) |
| 斜前/车顶空调与双弓（LS08） | 2025-05-08 | Takeshi Aida · CC BY-SA 2.0 | 7123×4749 | [File:JR_323_大阪環状線,_大阪城公園駅_(20250508)_(54549653540).jpg](https://commons.wikimedia.org/wiki/File:JR_323_%E5%A4%A7%E9%98%AA%E7%92%B0%E7%8A%B6%E7%B7%9A%2C_%E5%A4%A7%E9%98%AA%E5%9F%8E%E5%85%AC%E5%9C%92%E9%A7%85_%2820250508%29_%2854549653540%29.jpg) |

---

### 2.2 横滨高速铁道 Y500 系（`y500`）

- **转向架与门宽** [爱好者]（[dkkawachi 东急 5000 系（同族诸元）](https://dkkawachi.web.fc2.com/rail_photograph/tokyu/tokyu_5000_g2.html)）：**转向架中心距 `13,800 mm`、固定轴距 `2,100 mm`、门宽 `1,300 mm`**；轮径未在该表列出，标 **`null`**。
- **LED 点阵行列数** [爱好者]：
  - 更新前（种别全彩/行先三色）：延续 [fleet-east.md](fleet-east.md) §4（前面运番 `32×32` / 种别 `72×48` / 行先 `96×32`，侧面种别 `64×32` / 行先 `96×32`）。
  - 全彩 LED 更新版（2024 年 2–3 月施工，`mothji52` 明文注明含 `[LED取替により消滅済]横浜高速Y517F`）：
    - 前面（[mothji52 前面全彩 LED](https://mothji52.ldblog.jp/tokyu/5050series/dest/full/front.html)）：**运番 `32×32` / 种别 `48×32` / 行先 `96×32`**。
    - 侧面（[mothji52 侧面全彩 LED](https://mothji52.ldblog.jp/tokyu/5050series/dest/full/side.html)）：**`144×24`**。
- **Y517F 灯组与 2024 后更新实拍** [照]：
  - Y517F（原东急 5050 系）上部外侧为圆形前照灯，下部蓝裙边为细长横缝式红色尾灯。
  - **2024-02-16 全彩 LED 更新实拍**已补（涩谷站）；**2025-12-10 Y517F 侧面 `彩Vision` LCD 实拍**已补（替换传统 LED）；**2026-04-12 / 2026-06-28 Y517F 车内 17 英寸门上 LCD**已补。
  - 2026 年 2 月后 Y517F 新换前面 LED 的 Commons 实拍：**`null`（未收录）**。

| 用途 | 拍摄日 | 作者 · 许可 | 尺寸 (px) | Wikimedia Commons 页面 |
|---|---|---|---|---|
| Y517F 进站灯组与正面（2024 后） | 2024-10-06 | シンプルですけど機能的なベッド · CC BY-SA 4.0 | 3642×2428 | [File:YOKOHAMA_MINATOMIRAI_Rwy_Y500series_Y517F_arriving_at_Shin-Takashima_station.jpg](https://commons.wikimedia.org/wiki/File:YOKOHAMA_MINATOMIRAI_Rwy_Y500series_Y517F_arriving_at_Shin-Takashima_station.jpg) |
| Y517F 侧面 LCD（彩Vision） | 2025-12-10 | Kyogo210wiki · CC BY-SA 4.0 | 4032×3024 | [File:Minatomirai_LCD_Y517.jpg](https://commons.wikimedia.org/wiki/File:Minatomirai_LCD_Y517.jpg) |
| Y517F 车内 17 英寸 LCD（2026-04） | 2026-04-12 | Kyogo210wiki · CC BY-SA 4.0 | 4032×3024 | [File:Minatomirai_Line_Y500_inside_LCD.jpg](https://commons.wikimedia.org/wiki/File:Minatomirai_Line_Y500_inside_LCD.jpg) |
| Y517F 车内信息 LCD（2026-06） | 2026-06-28 | Kaze315 · CC BY-SA 4.0 | 4608×3456 | [File:YMR_seriesY500-Y517F_information_LCD.jpg](https://commons.wikimedia.org/wiki/File:YMR_seriesY500-Y517F_information_LCD.jpg) |
| 全彩 LED 更新实拍（涩谷） | 2024-02-16 | 胃フィ · CC BY-SA 4.0 | 2879×2159 | [File:Y500_full_color_LED.jpg](https://commons.wikimedia.org/wiki/File:Y500_full_color_LED.jpg) |
| **尾灯点亮**（Y511） | 2006-08-18 | Rsa · CC BY-SA 3.0 | 1600×1200 | [File:Y511.JPG](https://commons.wikimedia.org/wiki/File:Y511.JPG) |
| **尾灯点亮**（Y513 涩谷） | 2006-09-19 | Ogiyoshisan · CC BY-SA 3.0 | 1280×960 | [File:YM_Y513_in_Shibuya_st_DSCN2569_20060919.JPG](https://commons.wikimedia.org/wiki/File:YM_Y513_in_Shibuya_st_DSCN2569_20060919.JPG) |

---

### 2.3 JR 东日本 E233 系 3000 番台（`e233-3000`）

- **LED 点阵行列数** [爱好者]（[mothji52 E233 系 3000 番台](https://mothji52.ldblog.jp/jreast/e233-3000series/dest.html)）：**前面种别+行先 `160×32` / 列番 `64×16` / 侧面 `128×32`**。
- **转向架与尺寸** [爱好者]（[日本を走る鉄道車両図鑑 E233 系](https://train.mi-ktt.ne.jp/jre/e233/)）：连结面间全长 `20,000 mm`，车体宽 `2,950 mm`（全幅 `2,966 mm`），车体高 `3,620 mm`（空调上面全高 `4,016.5 mm`），地板高 `1,130 mm`，转向架为轴梁式无摇枕 `DT71`（动）/ `TR255`·`TR255A`（拖）。该站与日文维基摘要未给出精确的 `台車中心間距離`、`固定軸距`、`車輪径`、`扉幅` 直读数值，因此严格保留为 **`null`（未从本次核查页面直读）**（普通车 `1,300 mm` / 绿色车 `810 mm` 门宽若无一手直源，建议沿用 [fleet-east.md](fleet-east.md) §5 或施工前核《鉄道ファン》附表）。
- **灯组与尾灯实拍** [照]：
  - **2025-10-19 平塚站实拍**（CC0）：上部方向幕两侧内角矩形红色尾灯双双点亮。
  - **2026-04-16 `U626` `2548Y` 跨线桥俯拍**（CC BY-SA 2.1 jp）：清晰确认后尾灯点亮（左侧清晰红灯、右侧被架空门型梁遮挡）、左风挡下部白 LED 列番 **`2548Y`**、车顶 1 台圆角空调与 2 根小型天线、先头车无受电弓，次节车升起 1 台单臂受电弓。
  - 真实车次示范（来自实拍元数据）：`2548Y` 湘南新宿ライン普通 小金井行（逗子 16:33 → 池袋 17:46 → 小金井 19:10）。

| 用途 | 拍摄日 | 作者 · 许可 | 尺寸 (px) | Wikimedia Commons 页面 |
|---|---|---|---|---|
| **尾灯点亮**（平塚站） | 2025-10-19 | 延岡 · CC0 | 3024×4032 | [File:平塚駅に停車しているJR東日本e233系.jpg](https://commons.wikimedia.org/wiki/File:%E5%B9%B3%E5%A1%9A%E9%A7%85%E3%81%AB%E5%81%9C%E8%BB%8A%E3%81%97%E3%81%A6%E3%81%84%E3%82%8BJR%E6%9D%B1%E6%97%A5%E6%9C%ACe233%E7%B3%BB.jpg) |
| 俯视尾部+车顶+`2548Y`（U626） | 2026-04-16 | トトト · CC BY-SA 2.1 jp | 3008×2000 | [File:Treinstel_E233_U626_als_een_stoptrein_naar_Koganei_(treinnummer：_2548Y)_rijdt_in_de_bocht_tussen_Ikebukuro_en_Ōtsuka,_-16_april_2026_17：47.jpg](https://commons.wikimedia.org/wiki/File:Treinstel_E233_U626_als_een_stoptrein_naar_Koganei_%28treinnummer%EF%BC%9A_2548Y%29_rijdt_in_de_bocht_tussen_Ikebukuro_en_%C5%8Ctsuka%2C_-16_april_2026_17%EF%BC%9A47.jpg) |
| 前面表示器正视（上野东京线） | 2015-03-15 | Toshinori baba · CC BY-SA 4.0 | 4608×3072 | [File:Ueno_tokyo_line_E233_the_front_indicate.JPG](https://commons.wikimedia.org/wiki/File:Ueno_tokyo_line_E233_the_front_indicate.JPG) |
| 高崎线直通斜前（U628） | 2020-11-23 | MaedaAkihiko · CC BY-SA 4.0 | 3829×2553 | [File:Takasaki-Line-Series-E233.jpg](https://commons.wikimedia.org/wiki/File:Takasaki-Line-Series-E233.jpg) |
| 侧面 LED 实拍（东海道线） | 2008-03-26 | Shokawasharyo-commons · CC BY-SA 3.0 | 1600×1200 | [File:JRE_E233-3000_LED.jpg](https://commons.wikimedia.org/wiki/File:JRE_E233-3000_LED.jpg) |
| 侧面 LED 实拍（宇都宫线） | 2013-03-16 | East Japan · CC BY-SA 3.0 | 1209×899 | [File:JRE_E233-3000_LED_Utsunomiya_Line.jpg](https://commons.wikimedia.org/wiki/File:JRE_E233-3000_LED_Utsunomiya_Line.jpg) |

---

### 2.4 JR 东海 315 系（`315`）

- **LED 点阵行列数** [爱好者]（[mothji52 JR 东海 315 系](https://mothji52.ldblog.jp/jrcentral/315series/dest.html)）：**前面种别 `80×32` / 行先 `80×32` · 侧面 `176×32`**。
- **转向架与轮径**：`C-DT69` / `C-T257`，中心距 `13,800 mm`、轴距 `2,100 mm`、**轮径 `860 mm`**、门宽 `1,300 mm`（日本车辆制造官方页 `jrc315.htm` 已于前会话核对；因本轮仅固化已落地元数据，详见 [fleet-west.md](fleet-west.md) §8）。
- **绿色「区間快速」LED 与尾灯实拍** [照]：
  - `C11` 编成实拍清晰呈现**绿色「区間快速」**与「瑞浪」。
  - `C108`（3000 番台武丰线）呈现英文绿色 `Semi Rapid` + `Taketoyo`。
  - `C5-C4` 合影照片展示 `C4` 内侧红色尾灯点亮，并附实拍当日车次元数据：`5605M` 快速瑞浪行（名古屋 12:02 → 多治见 12:40 → 瑞浪 12:52）、`3634M` 普通名古屋行（12:45 发）。

| 用途 | 拍摄日 | 作者 · 许可 | 尺寸 (px) | Wikimedia Commons 页面 |
|---|---|---|---|---|
| **绿色「区間快速」**（C11，春日井） | 2025-05-08 | MaedaAkihiko · CC0 | 2600×1734 | [File:JRC_Series315-0_C11.jpg](https://commons.wikimedia.org/wiki/File:JRC_Series315-0_C11.jpg) |
| 绿色 `Semi Rapid`（C108，武丰线） | 2024-04-20 | ButuCC · CC BY-SA 4.0 | 1991×1494 | [File:JR-C_Taketoyo_Line_315-3000_series.jpg](https://commons.wikimedia.org/wiki/File:JR-C_Taketoyo_Line_315-3000_series.jpg) |
| **尾灯点亮**（C5 与 C4，多治见） | 2022-03-13 | Rsa · CC BY-SA 3.0 | 4711×2635 | [File:JR_Central_315_C5-C4_20220313.jpg](https://commons.wikimedia.org/wiki/File:JR_Central_315_C5-C4_20220313.jpg) |
| 侧面全彩 LED（クハ315-15） | 2025-01-18 | MaedaAkihiko · CC0 | 2553×1702 | [File:JRC_Kuha315-15_Outside-LED.jpg](https://commons.wikimedia.org/wiki/File:JRC_Kuha315-15_Outside-LED.jpg) |
| 侧面 LED 快速名古屋 | 2022-03-13 | Rsa · CC BY-SA 3.0 | 4693×2588 | [File:JRCentral315_sideLEDboard_Rapid_for_nagoya_20220313.jpg](https://commons.wikimedia.org/wiki/File:JRCentral315_sideLEDboard_Rapid_for_nagoya_20220313.jpg) |

---

### 2.5 东京地铁 17000 系（`metro-17000`）

- **LED 点阵行列数** [爱好者]（[mothji52 东京地铁 17000 系](https://mothji52.ldblog.jp/tokyometro/17000series/dest.html)）：**前面运番 `48×32` / 前面行先·侧面 `160×32`**。
- **基本尺寸与 `null` 项** [百科]（[日文维基 17000 系](https://ja.wikipedia.org/wiki/%E6%9D%B1%E4%BA%AC%E3%83%A1%E3%83%88%E3%83%AD17000%E7%B3%BB%E9%9B%BB%E8%BB%8A)）：连结面全长 `20,470 / 20,000 mm`，车体长 `20,005 / 19,500 mm`，车体宽 `2,800 mm`（全幅 `2,848 mm`），车体高 `3,635 mm`（空调 `4,022 mm` / 折叠弓 `4,080 mm`），地板高 `1,140 mm`，转向架 `FS781`（单连杆式带摇枕，M/T 同型）。**转向架中心距、固定轴距、车轮直径、门宽在本次核查的一手/百科页均未收录，诚实标 `null`**。
- **灯组与尾灯实拍** [照]：2020-05-16 合影实拍（与 08 系同框，CC BY 3.0）清晰可见下部/外侧椭圆灯罩内弧形红色尾灯点亮。

| 用途 | 拍摄日 | 作者 · 许可 | 尺寸 (px) | Wikimedia Commons 页面 |
|---|---|---|---|---|
| **尾灯点亮**（与 08 系合影） | 2020-05-16 | 日頃の行い · CC BY 3.0 | 817×513 | [File:Tokyo_Metro_17000_series_and_08_series_20200516.jpg](https://commons.wikimedia.org/wiki/File:Tokyo_Metro_17000_series_and_08_series_20200516.jpg) |
| 正斜前（17105F 和光市行） | 2021-06-06 | MaedaAkihiko · CC BY-SA 4.0 | 3818×2545 | [File:Tokyo-Metro-Series17000_17005.jpg](https://commons.wikimedia.org/wiki/File:Tokyo-Metro-Series17000_17005.jpg) |
| 东武直通（17103F 新木场行） | 2021-07-23 | MaedaAkihiko · CC BY-SA 4.0 | 4431×2954 | [File:Tokyo-Metro_Series17000-17103.jpg](https://commons.wikimedia.org/wiki/File:Tokyo-Metro_Series17000-17103.jpg) |
| 东急直通 F-liner（17106F） | 2024-12-01 | MaedaAkihiko · CC0 | 3871×2581 | [File:Tokyo-Metro_Series17000-17106.jpg](https://commons.wikimedia.org/wiki/File:Tokyo-Metro_Series17000-17106.jpg) |
| 侧面全彩 LED 实拍 | 2021-06-06 | MaedaAkihiko · CC BY-SA 4.0 | 5472×3648 | [File:Tokyo-Metro-Series17000_LED.jpg](https://commons.wikimedia.org/wiki/File:Tokyo-Metro-Series17000_LED.jpg) |

---

### 2.6 东京地铁 18000 系（`metro-18000`）

- **LED 点阵行列数** [爱好者]（[mothji52 东京地铁 18000 系](https://mothji52.ldblog.jp/tokyometro/18000series/dest.html)）：**前面运番 `48×32` / 前面行先·侧面 `160×32`**。实拍确认东急/东武直通时显示终点站番号徽标（如 `DT 27`、`DT 22`、`Z 14`），非统一紫色 `Z` 圆标。
- **转向架与门宽 `null` 说明**：[日文维基 18000 系](https://ja.wikipedia.org/wiki/%E6%9D%B1%E4%BA%AC%E3%83%A1%E3%83%88%E3%83%AD18000%E7%B3%BB%E9%9B%BB%E8%BB%8A) 信息框未在抓取中给出完整 `台車中心間距離 / 固定軸距 / 車輪径 / 扉幅`，保持 **`null`**。
- **尾灯亮实拍缺口**：经核查 Commons 全量 18000 系候选图片，**无一张点亮尾灯的照片**，诚实标 **`null`**。灯壳几何结构可由 `18007` 与 `18004` 斜前照确认：斜梯形灯罩内上部 4 颗白光前照灯 LED，下部为细长红灯条位置。

| 用途 | 拍摄日 | 作者 · 许可 | 尺寸 (px) | Wikimedia Commons 页面 |
|---|---|---|---|---|
| 首发日实拍（18000 系） | 2021-08-07 | Dtdurdursrysgu · CC BY-SA 4.0 | 4608×3456 | [File:18000系.jpg](https://commons.wikimedia.org/wiki/File:18000%E7%B3%BB.jpg) |
| 斜前（18007F 急行中央林间） | 2024-01-27 | MaedaAkihiko · CC0 | 3887×2591 | [File:Tokyo-Metro_Series18000-18007.jpg](https://commons.wikimedia.org/wiki/File:Tokyo-Metro_Series18000-18007.jpg) |
| 斜前（18004F 急行中央林间） | 2023-02-18 | MaedaAkihiko · CC BY-SA 4.0 | 3458×2305 | [File:Tokyo-Metro_Series18000-18004.jpg](https://commons.wikimedia.org/wiki/File:Tokyo-Metro_Series18000-18004.jpg) |
| 侧面 LED（各停 长津田） | 2021-08-23 | Rsa · CC BY-SA 3.0 | 2241×1508 | [File:Tokyo-Metro-Series18000_local_Nagatsuta_LED.jpg](https://commons.wikimedia.org/wiki/File:Tokyo-Metro-Series18000_local_Nagatsuta_LED.jpg) |
| 侧面 LED 特写（急行 `DT27`） | 2021-09-16 | 特急スカイツリートレイン · CC0 | 4000×1804 | [File:Tokyo_Metoro_18000_distinction_information-Exp.DT27.jpg](https://commons.wikimedia.org/wiki/File:Tokyo_Metoro_18000_distinction_information-Exp.DT27.jpg) |
| 上部车侧细节（18101F） | 2021-08-23 | Rsa · CC BY-SA 3.0 | 4588×3194 | [File:Tokyo_Metro_18101_The_top_partside.jpg](https://commons.wikimedia.org/wiki/File:Tokyo_Metro_18101_The_top_partside.jpg) |

---

### 2.7 东急 2020 系（`tokyu-2020`）

- **尺寸与转向架** [厂] + [百科] + [爱好者]（J-TREC 技报 `jtr07_050-061.pdf`、`[dkkawachi 2020 系系族]` [tokyu_6020-04.html](https://dkkawachi.web.fc2.com/rail_photograph/tokyu/tokyu_6020-04.html)、[日文维基 2020 系](https://ja.wikipedia.org/wiki/%E6%9D%B1%E6%80%A52020%E7%B3%BB%E9%9B%BB%E8%BB%8A)）：
  - 连结面全长 `20,470 mm`（先头）/ `20,000 mm`（中间），车体宽 `2,778 mm`（侧灯全幅 `2,826 mm`），车体高 `3,620 mm`（全高 `4,046 mm`），地板高 `1,130 mm`。
  - 转向架 `TS-1041`（动）/ `TS-1042`·`TS-1042A`（拖）：**中心距 `13,800 mm`、固定轴距 `2,100 mm`、轮径 `860 mm`**（前会话已核 J-TREC `jtr07_050-061.pdf` 图 8/表 2），**门宽 `1,300 mm`**（双开×4/侧）。
- **LED 点阵行列数** [爱好者]（[mothji52 东急 2020 系](https://mothji52.ldblog.jp/tokyu/2020series/dest.html)）：**前面运番 `96×24` / 前面种别+行先 `288×48` · 侧面 `128×32`**。
- **尾灯亮实拍** [照]：曳舟站与 8500 系合影实拍（2021-01-07，CC BY-SA 4.0）清晰确认顶部 LED 横条两侧两盏红尾灯点亮。

| 用途 | 拍摄日 | 作者 · 许可 | 尺寸 (px) | Wikimedia Commons 页面 |
|---|---|---|---|---|
| **尾灯点亮**（曳舟站） | 2021-01-07 | Wikimizuki · CC BY-SA 4.0 | 2706×3609 | [File:Tokyu_Series_8500_and_Series_2020_with_TOKYO_SKYTREE.jpg](https://commons.wikimedia.org/wiki/File:Tokyu_Series_8500_and_Series_2020_with_TOKYO_SKYTREE.jpg) |
| 斜前（2126F 急行中央林间） | 2021-04-12 | MaedaAkihiko · CC BY-SA 4.0 | 3775×2517 | [File:Tokyu-Series2020-2126F.jpg](https://commons.wikimedia.org/wiki/File:Tokyu-Series2020-2126F.jpg) |
| 斜前（2141F 急行中央林间） | 2021-10-14 | MaedaAkihiko · CC BY-SA 4.0 | 5199×3466 | [File:Tokyu-Series2020-2141F.jpg](https://commons.wikimedia.org/wiki/File:Tokyu-Series2020-2141F.jpg) |
| 春日部站（2122F） | 2021-05-25 | LERK · CC BY-SA 4.0 | 4032×2268 | [File:Tokyu-railway-2122F-20210525-144352.jpg](https://commons.wikimedia.org/wiki/File:Tokyu-railway-2122F-20210525-144352.jpg) |
| 春日部站（2137F） | 2021-05-25 | LERK · CC BY-SA 4.0 | 4032×2268 | [File:Tokyu-railway-2137F-20210525-140400.jpg](https://commons.wikimedia.org/wiki/File:Tokyu-railway-2137F-20210525-140400.jpg) |
| 早期实拍（各停 押上行） | 2018-07-19 | 小田 花丸 · CC BY-SA 4.0 | 5152×3603 | [File:東急2020系.jpg](https://commons.wikimedia.org/wiki/File:%E6%9D%B1%E6%80%A52020%E7%B3%BB.jpg) |

---

## 3. S5-D2（Tier 2）逐车详细补缺与 `サ80300` 纠偏专节

### 3.1 近铁 80000 系「ひのとり」（`kintetsu-80000`）与 `サ80300`（41 席）修正依据

> [!IMPORTANT]
> 本节直接服务后续 `packages/rolling-stock/src/seat-layout/data/kintetsu-80000.ts` 的 `サ80300`（`wheelchairCar`）缺口修复。本调研单严禁改代码，仅提供可追溯的一手依据与坐标规范。

- **官方权威出处** [厂]：
  - [近铁「ひのとり」官方宣传册 PDF（`?v=2026`）](https://www.kintetsu.co.jp/senden/hinotori/assets/pdf/hinotori_leaf.pdf?v=2026)（p.2 含 6 辆/8 辆编成与平面配置图）
  - [近铁 2026-03-14 改点官方时刻表 PDF（大阪难波→名古屋）](https://www.kintetsu.co.jp/railway/Dia/pdf/A_osakanamba_nagoya.pdf)
- **编成车号与定员** [厂] + [百科]（[日文维基 80000 系](https://ja.wikipedia.org/wiki/%E8%BF%91%E9%89%8480000%E7%B3%BB%E9%9B%BB%E8%BB%8A)）：
  - **6 辆编成**（公开定员 239 席）：第 **4** 号车为 **`サ80300`（41 席）**。
  - **8 辆编成**（公开定员 327 席）：第 **6** 号车为 **`サ80300`（41 席）**。
- **`サ80300` 车内平面与 `kintetsu-80000.ts` 坐标对照**（`left` = 名古屋端，`right` = 大阪端；`y=130` = A/B 侧，`y=2160` = C/D 侧）：
  1. **名古屋端甲板（`left` 端）**：`C/D` 侧为男厕所（`♂`）+ 弧形多功能无障碍厕所（`多目的トイレ`）；`A/B` 侧为洗手间 + 行李架（`荷物置きスペース`）。大阪端仅贯通门无休息座/储物柜。
  2. **客室座席（合计 `40 + 1 = 41` 席）**：
     - 靠大阪端 **10 排 × 2+2**（`A/B`、`C/D` = **40 席**）。
     - 最靠名古屋端第 11 排：`D` 窗侧（`y=2160`）为 **1 个轮椅无障碍单人席**，对面 `A/B` 侧（`y=130..1130`）为开放式 **轮椅停放空间**。
  3. **席号编号说明**：官方手册照片证实普通车厢排号自 `1` 起算，但未直接给出 `サ80300` 单人轮椅席售票席号。第三方无障碍游记（[Urban Liner plus 实测](https://mai0623.cocolog-nifty.com/barrierfree/2021/12/post-d8adfc.html)）与 [Yahoo! 知恵袋回答](https://detail.chiebukuro.yahoo.co.jp/qa/question_detail/q14264618179) 称近铁特急轮椅单人席售票号常编为 **`31D`**（31 系列专用码），因尚无近铁 `ひのとり` 第 4/6 号车官方席位截图直证，建议代码注释注明次级来源或保持 `numbered: false` 避免臆造。
- **基本尺寸与 `null` 项** [百科]：连结面全长 `21,600 mm`（先头）/ `20,500 mm`（中间），车体长 `21,350 / 20,000 mm`，车体宽 `2,790 mm`（全幅 `2,800 mm`），全高 `4,135 mm`，地板高 `1,140 mm`（高床 `1,860 mm`），转向架 `KD323`（M）/ `KD323A`（Tc/T）。转向架中心距、轴距、轮径、门宽：**`null`**。
- **2026-03-14 平日默认车次（官方 PDF 直读）**：**特急 `ひのとり 7` 号**，大阪难波 `07:00` → 大阪上本町 `07:03` → 鹤桥 `07:06` → 大和八木 `07:29` → 津 `08:24` → 近铁名古屋 `09:12`（红鸟图标标注为 `ひのとり`；每整点 `:00` 多为 `ひのとり`，`:30` 为 `アーバンライナー`）。
- **Commons 高清实拍（全 `サ80300` 关键设施）**：

| 用途 | 拍摄日 | 作者 · 许可 | 尺寸 (px) | Wikimedia Commons 页面 |
|---|---|---|---|---|
| 轮椅旁单人席 | 2020-07-27 | ちょろ · CC BY-SA 4.0 | 5480×2740 | [File:Kintetsu_80000_One_Seat.jpg](https://commons.wikimedia.org/wiki/File:Kintetsu_80000_One_Seat.jpg) |
| 轮椅停放空间 | 2020-07-27 | ちょろ · CC BY-SA 4.0 | 5480×2740 | [File:Kintetsu_80000_Wheelchair_space.jpg](https://commons.wikimedia.org/wiki/File:Kintetsu_80000_Wheelchair_space.jpg) |
| 多功能厕所外观（弧形门） | 2020-07-27 | ちょろ · CC BY-SA 4.0 | 5480×2740 | [File:Kintetsu_80000_Multipurpose_toilet_outside.jpg](https://commons.wikimedia.org/wiki/File:Kintetsu_80000_Multipurpose_toilet_outside.jpg) |
| 多功能厕所内部 | 2020-07-27 | ちょろ · CC BY-SA 4.0 | 5480×2740 | [File:Kintetsu_80000_Multipurpose_toilet_inside.jpg](https://commons.wikimedia.org/wiki/File:Kintetsu_80000_Multipurpose_toilet_inside.jpg) |
| 普通车客室全景 | 2024-07-25 | LMP 2001 · CC BY-SA 4.0 | 4000×3000 | [File:Kintetsu_80000_series_standard_car_interior_at_Osaka-Namba_2024-07-25.jpg](https://commons.wikimedia.org/wiki/File:Kintetsu_80000_series_standard_car_interior_at_Osaka-Namba_2024-07-25.jpg) |

> 另附第三方综合资料：[おでかけライフ 80000 系介绍](https://odekake.life/kintetsu_80000_hinotori/)、[atpress 首发报道](https://www.atpress.ne.jp/news/203600)。

---

### 3.2 阪急 2300 系 + 阪急 9300 系 PRiVACE `2359`（`hankyu-2300`）

- **PRiVACE `2359` 编入位置** [爱好者] + [厂]：`9304F` 从大阪梅田方数第 **4** 辆编入 `T2350` 形 `C#2359`（40 席，[RailFile 2359](https://railfile.jp/hankyu/car/2024/07/2359.html)、[RailFile 9304F](https://railfile.jp/hankyu/formation/2024/07/9304f.html)、[阪急 PRiVACE 官方页](https://www.hankyu.co.jp/privace/index.html)）。
- **Commons 补齐实拍**：

| 用途 | 拍摄日 | 作者 · 许可 | 尺寸 (px) | Wikimedia Commons 页面 |
|---|---|---|---|---|
| 2302F 驾驶室 | 2025-09-27 | にぶさま · CC BY-SA 4.0 | 2048×1536 | [File:Hankyu_2300_2302F_2302_Driving_Cab.jpg](https://commons.wikimedia.org/wiki/File:Hankyu_2300_2302F_2302_Driving_Cab.jpg) |
| PRiVACE 行先表示（准特急） | 2026-08-10 | にぶさま · CC BY-SA 4.0 | 2048×1536 | [File:Hankyu_2300_PRiVACE_Semi-Limited-Express_Kyoto-kawaramachi.jpg](https://commons.wikimedia.org/wiki/File:Hankyu_2300_PRiVACE_Semi-Limited-Express_Kyoto-kawaramachi.jpg) |
| PRiVACE 车内全景 | 2024-08-09 | Niiryoku2910 · CC BY 4.0 | 4000×3000 | [File:Hankyu_series_second_2300_PRiVACE.jpg](https://commons.wikimedia.org/wiki/File:Hankyu_series_second_2300_PRiVACE.jpg) |

---

### 3.3 京阪 8000 系（`keihan-8000`）

- **转向架实测参数** [刊]（[鉄道ホビダス KW-88 / KW-88B](https://rail.hobidas.com/bogie/archives/2008/07/kw88kw88b_8000.html)）：M 车 `KW-88`、双层 8800 形 T 车 `KW-88B`，**固定轴距 `2,100 mm`、车轮直径 `860 mm`、轨距 `1,435 mm`**；其余 T 车为住友金属 `FS517D`。转向架中心距本次未取得官方/刊物直源，标 **`null`**。
- **官方时刻表入口**：[京阪 Premium Car 时刻表与费用](https://www.keihan.co.jp/traffic/premiumcar/about/)（注：普通车站时刻表直链抓取失败，仅采用此已验 200 官方页）。

---

### 3.4 阪神 1000 系（`hanshin-1000`）

- **涂装决策**：按 Phase 4 决议，建模同时制作旧橙色与 **Re Vermilion（朱红）** 两套涂装并可切换，**默认朱红**。
- **尺寸与转向架** [爱好者] + [刊]（[dkkawachi 阪神 1000 诸元](http://dkkawachi.web.fc2.com/rail_photograph/hanshin/hanshin_1000-04.html)、[鉄道ホビダス SS171M/SS171T](https://rail.hobidas.com/bogie/archives/2006/12/ss171mss171t_10.html)）：
  - 连结面全长 `18,980 mm`（先头）/ `18,880 mm`（中间），车体长 `18,380 / 18,180 mm`，车体宽 `2,750 mm`，车体高 `4,060 mm`（折弓 `4,085 mm`）。
  - **转向架中心距：先头 `12,980 mm` / 中间 `12,880 mm`**；**固定轴距 `2,100 mm`、车轮直径 `860 mm`**（`SS171M` / `SS171T`，轨距 `1,435 mm`）；**门宽 `1,300 mm`**（双开×3/侧）；空调 `CU703A` ×2。
- **官方时刻表入口**：[阪神电车车站时刻表门户](https://www.hanshin.co.jp/station/)。
- **Commons 补齐实拍（含朱红新涂装与尾灯亮）**：

| 用途 | 拍摄日 | 作者 · 许可 | 尺寸 (px) | Wikimedia Commons 页面 |
|---|---|---|---|---|
| **Re Vermilion 朱红**（1202F 尼崎） | 2025-09-14 | にぶさま · CC BY-SA 4.0 | 2048×1536 | [File:Hanshin_1000_1202F_Re_Vermilion.jpg](https://commons.wikimedia.org/wiki/File:Hanshin_1000_1202F_Re_Vermilion.jpg) |
| **Re Vermilion 朱红**（1205F 近铁直通） | 2026-11-23 | MaedaAkihiko · CC0 | 2592×1728 | [File:Hanshin_Series1000R-1205.jpg](https://commons.wikimedia.org/wiki/File:Hanshin_Series1000R-1205.jpg) |
| 鹤桥站实拍（旧橙涂装/尾灯） | 2019-11-17 | Cheng-en Cheng · CC BY-SA 2.0 | 6000×4000 | [File:Hanshin_1000_series_at_Tsuruhashi_Station_2019-11-17_(49925899682).jpg](https://commons.wikimedia.org/wiki/File:Hanshin_1000_series_at_Tsuruhashi_Station_2019-11-17_%2849925899682%29.jpg) |
| 驾驶室（生驹站） | 2024-10-14 | ガラスパゴス · CC BY-SA 4.0 | 4000×3000 | [File:Hanshin_1000_Series_cab.jpg](https://commons.wikimedia.org/wiki/File:Hanshin_1000_Series_cab.jpg) |

---

### 3.5 JR 西日本 281 系「はるか」（`jr-west-281`）

- **尺寸与门宽** [百科] + [爱好者]（[日文维基 281 系](https://ja.wikipedia.org/wiki/JR%E8%A5%BF%E6%97%A5%E6%9C%AC281%E7%B3%BB%E9%9B%BB%E8%BB%8A)、[jrrollingstock 281](https://jrrollingstock.travel.coocan.jp/intercity/281~jp.html)）：连结面全长 `20,000 mm`（先头 `20,740 mm`），车体宽 `2,915 mm`，空调全高 `3,935 mm`（折弓 `4,140 mm`），地板高 `1,160 mm`，转向架 `WDT55` / `WTR239`（中心距/轴距/轮径未取得直源，标 **`null`**），**门宽 `1,010 mm`**。
- **驾驶室**：**未查到可用实拍 → 按派单结论「不做驾驶室」**。
- **官方入口**：[JR 西日本「はるか」列车页](https://www.jr-odekake.net/railroad/train/haruka/)。
- **Commons 补齐实拍（含车顶俯视）**：

| 用途 | 拍摄日 | 作者 · 许可 | 尺寸 (px) | Wikimedia Commons 页面 |
|---|---|---|---|---|
| **车顶俯视**（双 `WAU703` + `JR` 大标） | 2011-09-25 | W0746203-1 · CC BY-SA 3.0 | 797×1200 | [File:JRW_series281_roof.jpg](https://commons.wikimedia.org/wiki/File:JRW_series281_roof.jpg) |
| 外观高清（野田站，2025） | 2025-05-07 | Takeshi Aida · CC BY-SA 2.0 | 6872×4581 | [File:JR_281_はるか_Haruka,_野田駅_(20250507)_(54549551448).jpg](https://commons.wikimedia.org/wiki/File:JR_281_%E3%81%AF%E3%82%8B%E3%81%8B_Haruka%2C_%E9%87%8E%E7%94%B0%E9%A7%85_%2820250507%29_%2854549551448%29.jpg) |

---

### 3.6 名铁 2000 系「ミュースカイ」（`meitetsu-2000`）

- **尺寸与转向架** [百科] + [刊]（[日文维基 2000 系](https://ja.wikipedia.org/wiki/%E5%90%8D%E9%89%842000%E7%B3%BB%E9%9B%BB%E8%BB%8A)、[鉄道ホビダス SS064](https://rail.hobidas.com/bogie/archives/2005/09/ss0642000.html)）：全长 `19,600 (19,415) mm`，全幅 `2,700 mm`，屋顶高 `3,638.5 mm`（空调 `4,038.5 mm` / 折弓 `4,095 mm`）。`SS064`（T 车，M 车为 `SS164`）：**固定轴距 `2,100 mm`、车轮直径 `860 mm`**（轨距 `1,067 mm`，含空气弹簧车体倾斜控制）。转向架中心距与门宽本次未取直源，标 **`null`**。
- **官方时刻表入口**：[名铁时刻表总入口](https://www.meitetsu.co.jp/train/guidance/timetable/index.html)。
- **Commons 补齐实拍（2026 全彩 LED）**：

| 用途 | 拍摄日 | 作者 · 许可 | 尺寸 (px) | Wikimedia Commons 页面 |
|---|---|---|---|---|
| 侧面全彩 LED（2003F） | 2026-01-05 | ButuCC · CC BY-SA 4.0 | 716×517 | [File:LED_Outside_Information_Board_of_Meitetsu_2003_Formation.jpg](https://commons.wikimedia.org/wiki/File:LED_Outside_Information_Board_of_Meitetsu_2003_Formation.jpg) |

---

### 3.7 小田急 70000 形 GSE（`odakyu-70000`）

- **官方席位图与尺寸** [厂] + [百科]（[小田急 GSE 70000 官方席位 PDF](https://www.odakyu.jp/romancecar/features/line_up/70000/seat/pdf/GSE_70000.pdf)、[日文维基 70000 形](https://ja.wikipedia.org/wiki/%E5%B0%8F%E7%94%B0%E6%80%A570000%E5%BD%A2%E9%9B%BB%E8%BB%8A)）：
  - 7 辆编成合计 400 席，4 号车含无障碍位与多功能室，受电弓位于 2 号及 6 号车。
  - 全长 `21,300 mm`（1/7 号车）/ `20,000 mm`（2–6 号车），全幅 `2,878 mm`，全高 `4,057 mm`（折弓 `4,100 mm`），地板高 `1,150 mm`。
  - 日本车辆 `NS-101`（动）/ `NS-101T·TA·TB`（拖）：**固定轴距 `2,100 mm`、轮径：动力 `860 mm` / 付随 `810 mm`**。转向架中心距与门宽：**`null`**。
- **2026-03-14 平日下行时刻表核验** [厂]（[官方 PDF `weekday_down2026.pdf`](https://www.odakyu.jp/romancecar/timetable/doc/260314/weekday_down2026.pdf)、[上行页](https://www.odakyu.jp/romancecar/timetable/weekday/up/)）：
  - **重要纠偏**：`はこね3号`（`0003`，新宿 `10:00` → 箱根汤本 `11:27`）在 2026-03-14 平日表中标 **`▲`（按运行日变更车型）**。
  - **明确固定 `展`（GSE 70000 形）下行车次**：
    - `0727` **`はこね27号`**：新宿 `13:20` → 町田 `13:48` → 海老名 `13:58` → 本厚木 `14:03` → 秦野 `14:17` → 小田原 `14:33` → 箱根汤本 `14:56`
    - `0729` **`はこね29号`**：新宿 `16:00` → 箱根汤本 `17:37`
    - `0601` **`ホームウェイ1号`**：新宿 `17:00` → 箱根汤本 `18:28`
    - `0611` **`ホームウェイ11号`**：新宿 `19:40` → 小田原 `20:43`
    - `0687` **`ホームウェイ87号`**：新宿 `20:20` → 藤沢 `21:20`
    - `0621` **`ホームウェイ21号`**：新宿 `22:00` → 小田原 `23:01`
- **Commons 补齐实拍（含尾灯亮与贯通端玻璃妻面）**：

| 用途 | 拍摄日 | 作者 · 许可 | 尺寸 (px) | Wikimedia Commons 页面 |
|---|---|---|---|---|
| **尾灯点亮**（新宿站，下部圆红灯） | 2020-03-21 | Ka23 13 · CC BY 4.0 | 4608×2592 | [File:Odakyu70000series_20200321_200744.jpg](https://commons.wikimedia.org/wiki/File:Odakyu70000series_20200321_200744.jpg) |
| 外观走行（はこね7号） | 2024-05-03 | MaedaAkihiko · CC0 | 2736×1824 | [File:Odakyu_Series70000_Hakone-7.jpg](https://commons.wikimedia.org/wiki/File:Odakyu_Series70000_Hakone-7.jpg) |
| 客室与甲板玻璃妻面 | 2018-03-31 | Toshinori baba · CC BY-SA 4.0 | 4608×3072 | [File:Odakyu_70000_series_tsumamem.jpg](https://commons.wikimedia.org/wiki/File:Odakyu_70000_series_tsumamem.jpg) |

---

## 4. S5-D3（Tier 2/3）逐车详细补缺

### 4.1 新干线 E5 系 / H5 系（`e5-h5`）

- **轮径参考** [爱好者]（[gcy E526 资料页](https://gcy.jp/rpe/models/e5/e526/)）：`860 mm`。转向架中心距、固定轴距、裙板遮挡本体特写仍标 **`null`**（见 [fleet-east.md](fleet-east.md) §6）。
- **尾灯亮实拍**：**E5（`U14`）与 H5（`H2`）双车同框点亮红色尾灯**（上部黑眉灯罩两端红灯亮起，中间 4 颗前照灯熄灭）。

| 用途 | 拍摄日 | 作者 · 许可 | 尺寸 (px) | Wikimedia Commons 页面 |
|---|---|---|---|---|
| **E5+H5 双车尾灯点亮**（新函馆北斗） | 2016-04-06 | Rsa · CC BY-SA 3.0 | 3648×2736 | [File:JRH_H5_H2_JRE_E5_U14_Shin-Hakodate-Hokuto_Station_north_20160406.jpg](https://commons.wikimedia.org/wiki/File:JRH_H5_H2_JRE_E5_U14_Shin-Hakodate-Hokuto_Station_north_20160406.jpg) |
| E5 仙台站外观 | 2017-02-01 | bryan... · CC BY-SA 2.0 | 4032×3024 | [File:Shinkansen_E5_at_Sendai_Station_(Miyagi)_2017-02-01.jpg](https://commons.wikimedia.org/wiki/File:Shinkansen_E5_at_Sendai_Station_%28Miyagi%29_2017-02-01.jpg) |

---

### 4.2 JR 东日本 E353 系（`e353`）

- **尺寸与转向架** [百科]（[日文维基 E353 系](https://ja.wikipedia.org/wiki/JR%E6%9D%B1%E6%97%A5%E6%9C%ACE353%E7%B3%BB%E9%9B%BB%E8%BB%8A)）：全幅 `2,920 mm`，空调全高 `4,054 mm`（局部 `3,950 mm`），地板高 `1,130 mm`；转向架 `DT81`·`DT82A`（动）/ `TR265`·`TR265A`（拖，带抗蛇行减振器）。固定轴距、轮径、门宽：**`null`**（中心距参见 [fleet-east.md](fleet-east.md) §5）。
- **尾灯亮、车顶与 LED 实拍** [照]：`あずさ33号`（`33M`，`S120+S209`）尾灯 3 点红色 LED 灯簇于竖条灯槽顶部点亮；`T'c-8` 车顶实拍（2026-03-07）已补。

| 用途 | 拍摄日 | 作者 · 许可 | 尺寸 (px) | Wikimedia Commons 页面 |
|---|---|---|---|---|
| **尾灯点亮**（あずさ33号 / `33M`） | 2022-07-18 | 007 Tanuki · CC BY-SA 2.1 jp | 3008×2000 | [File:Treinstellen_E353_S120_en_S209_als_de_exprestrein_‘Azusa_33’_naar_Matsumoto_op_tijd_vertrekt_vanaf_spoor_9_te_station_Shinjuku,_-18_juli_2022_15：00.jpg](https://commons.wikimedia.org/wiki/File:Treinstellen_E353_S120_en_S209_als_de_exprestrein_%E2%80%98Azusa_33%E2%80%99_naar_Matsumoto_op_tijd_vertrekt_vanaf_spoor_9_te_station_Shinjuku%2C_-18_juli_2022_15%EF%BC%9A00.jpg) |
| **车顶实拍**（クハE352-8） | 2026-03-07 | SEMISAYAMASHI · CC BY-SA 4.0 | 4054×2703 | [File:JR_East_E353_rooftop_T'c-8_20260307-IMG_1596.jpg](https://commons.wikimedia.org/wiki/File:JR_East_E353_rooftop_T%27c-8_20260307-IMG_1596.jpg) |
| 侧面 LED（あずさ81号 松本行） | 2026-02-22 | MaedaAkihiko · CC0 | 1861×1240 | [File:JRE_Saha-E353-20_Outside-LED.jpg](https://commons.wikimedia.org/wiki/File:JRE_Saha-E353-20_Outside-LED.jpg) |
| 侧面 LED（あずさ5号 南小谷行） | 2025-02-11 | D.Rapid · CC BY-SA 4.0 | 5184×3888 | [File:Series_E353_LED_Destination_display.jpg](https://commons.wikimedia.org/wiki/File:Series_E353_LED_Destination_display.jpg) |

---

### 4.3 Osaka Metro 400 系（`osaka-metro-400`）

- **尺寸与 `null` 项** [百科]（[日文维基 400 系](https://ja.wikipedia.org/wiki/%E5%A4%A7%E9%98%AA%E5%B8%82%E9%AB%98%E9%80%9F%E9%9B%BB%E6%B0%97%E8%BB%8C%E9%81%93400%E7%B3%BB%E9%9B%BB%E8%BB%8A)）：连结面全长 `18,900 mm`（先头）/ `18,700 mm`（中间），车体长 `18,200 / 18,000 mm`，车体宽 `2,800 mm`，车体高 `3,735 mm`（前头部 `3,745 mm`），地板高 `1,150 mm`，转向架 `SS-191M / SS-191T`（Metro 形式 `WS-400`）。转向架中心距、轴距、轮径、门宽与车顶正俯视：**`null`**。
- **LED 点阵行列数** [爱好者]（[mothji52 Osaka Metro 400 系](https://mothji52.ldblog.jp/osakametro/400series/dest.html)）：**前面 `96×32` · 侧面 `160×32`**。

| 用途 | 拍摄日 | 作者 · 许可 | 尺寸 (px) | Wikimedia Commons 页面 |
|---|---|---|---|---|
| 侧面全彩 LED（402-07，`C10`） | 2023-11-04 | MaedaAkihiko · CC0 | 5092×3394 | [File:Osaka-Metro_Series400-402-07_Outside-LED.jpg](https://commons.wikimedia.org/wiki/File:Osaka-Metro_Series400-402-07_Outside-LED.jpg) |
| 驾驶室（409-07） | 2023-11-04 | MaedaAkihiko · CC0 | 5471×3647 | [File:Osaka-Metro_Series400-409-07_Cab.jpg](https://commons.wikimedia.org/wiki/File:Osaka-Metro_Series400-409-07_Cab.jpg) |
| 外观斜前（406-01 九条站） | 2024-02-17 | Himeji-Higashi11184 · CC BY-SA 4.0 | 5264×3504 | [File:Osaka-Metro_Series400-01_(2024-02-17).jpg](https://commons.wikimedia.org/wiki/File:Osaka-Metro_Series400-01_%282024-02-17%29.jpg) |

---

### 4.4 东京地铁 2000 系（`metro-2000`）

- **转向架实测参数** [厂]（[日本车辆制造官方页 `trta2000.htm`](https://www.n-sharyo.co.jp/business/tetsudo/pages/trta2000.htm)）：`SC108` 转向架，**固定轴距 `2,000 mm`、车轮直径 `860 mm`**。转向架中心距与门宽：**`null`**。
- **LED 点阵行列数** [爱好者]（[mothji52 东京地铁 2000 系](https://mothji52.ldblog.jp/tokyometro/2000series/dest.html)）：**前面运番 `32×32` / 前面行先·侧面 `128×32`**。
- **缺口**：集电靴近照因站台屏蔽门遮挡仍为 **`null`**；官方时刻表站内返回 403，保留第三方参考。尾灯亮实拍与丸窗实拍已补。

| 用途 | 拍摄日 | 作者 · 许可 | 尺寸 (px) | Wikimedia Commons 页面 |
|---|---|---|---|---|
| **尾灯点亮**（2109F 御茶之水） | 2023-08-06 | N509FZ · CC BY-SA 4.0 | 5184×3456 | [File:Tokyo_Metro_2109F_leaving_Ochanomizu_(20230806113326).jpg](https://commons.wikimedia.org/wiki/File:Tokyo_Metro_2109F_leaving_Ochanomizu_%2820230806113326%29.jpg) |
| 丸窗外观特写 | 2024-05-11 | Nori Norisa · CC BY 2.0 | 4032×3024 | [File:丸い窓の地下鉄丸ノ内線_(53747424013).jpg](https://commons.wikimedia.org/wiki/File:%E4%B8%B8%E3%81%84%E7%AA%93%E3%81%AE%E5%9C%B0%E4%B8%8B%E9%89%84%E4%B8%B8%E3%83%8E%E5%86%85%E7%B7%9A_%2853747424013%29.jpg) |
| 前面 LED（池袋行） | 2019-02-24 | ソバ · CC BY-SA 4.0 | 3734×2800 | [File:TokyoMetro2000-LED_Front_For_Ikebukuro.jpg](https://commons.wikimedia.org/wiki/File:TokyoMetro2000-LED_Front_For_Ikebukuro.jpg) |

---

### 4.5 JR 北海道 733 系 3000 番台（`jr-hokkaido-733-3000`）

- **尺寸与转向架** [百科] + [爱好者]（[日文维基 733 系](https://ja.wikipedia.org/wiki/JR%E5%8C%97%E6%B5%B7%E9%81%93733%E7%B3%BB%E9%9B%BB%E8%BB%8A)、[jrrollingstock 733-1000](https://jrrollingstock.travel.coocan.jp/Urban/733-1000~jp.html)）：连结面全长 `21,670 mm`（先头）/ `21,300 mm`（中间），车体长 `21,200 / 20,800 mm`，车体宽 `2,892 mm`（全幅 `2,915.3 mm`），空调全高 `4,045 mm`（折弓 `4,260 mm`），地板高 `1,050 mm`；转向架 `N-DT733/A/B`·`N-TR733/A`，**车轮直径 `810 mm`**。`coocan`（1000 番台）记门宽 `1,200 mm`（与旧文维基所记 `1,150 mm` 存在 50 mm 差异，建议施工核实）。转向架中心距与固定轴距：**`null`**。
- **驾驶室**：**未查到实拍 → 按派单结论「不做驾驶室」**。

| 用途 | 拍摄日 | 作者 · 许可 | 尺寸 (px) | Wikimedia Commons 页面 |
|---|---|---|---|---|
| 快速机场外观（クハ733-3110） | 2018-08-16 | Suikotei · CC BY-SA 4.0 | 2875×2156 | [File:Kuha_733-3110_Airport_at_Sapporo_Station.jpg](https://commons.wikimedia.org/wiki/File:Kuha_733-3110_Airport_at_Sapporo_Station.jpg) |
| 特别快速机场 82（`B3109`） | 2024-08-30 | MaedaAkihiko · CC0 | 2437×1625 | [File:JRH_Series733_B3109.jpg](https://commons.wikimedia.org/wiki/File:JRH_Series733_B3109.jpg) |
| `N-DT733` 转向架近照 | 2012-02-08 | DAJF · CC BY-SA 3.0 | 2400×1108 | [File:N-DT733_bogie_733_Hyogo_20120208.JPG](https://commons.wikimedia.org/wiki/File:N-DT733_bogie_733_Hyogo_20120208.JPG) |

---

### 4.6 函馆市电 9600 形（`hakodate-9600`）

- **尺寸与转向架** [百科] + [爱好者]（[日文维基 9600 形](https://ja.wikipedia.org/wiki/%E5%87%BD%E9%A4%A8%E5%B8%82%E4%BA%A4%E9%80%9A%E5%B1%809600%E5%BD%A2%E9%9B%BB%E8%BB%8A)、[山根纪念 LRV 诸元](https://yamane-memorial.main.jp/lrvshogen7.htm)）：全长 `13,250 mm`（`6,150 + 6,150 mm`），车体宽 `2,340 mm`，折弓全高 `3,700 mm`，地板高 `380–465 mm`，轨距 `1,372 mm`；住友金属 `SS05` 转向架：**回转中心距 `8,600 mm`、固定轴距 `1,600 mm`、车轮直径 `610 mm`**。门宽：**`null`**。
- **驾驶室**：**未查到实拍 → 按派单结论「不做驾驶室」**。
- **2026-05-10 官方超低床时刻表 CSV** [厂]（[目录页](https://www.city.hakodate.hokkaido.jp/docs/2014012100939/)、[平日往路 CSV](https://www.city.hakodate.hokkaido.jp/docs/2014012100939/file_contents/jikoku_weekday_20260510_low_iki.csv)）：
  - **2 系統 谷地頭行**：湯の川 `09:34` → 五稜郭公園前 `09:50` → 函館駅前 `10:07` → 十字街 `10:13` → 谷地頭 `10:21`
  - **5 系統 函館どつく前行**：湯の川 `10:14` → 五稜郭公園前 `10:30` → 函館駅前 `10:47` → 十字街 `10:53` → 函館どつく前 `11:01`

| 用途 | 拍摄日 | 作者 · 许可 | 尺寸 (px) | Wikimedia Commons 页面 |
|---|---|---|---|---|
| 9604 全面广告车外观（五稜郭） | 2023-12-23 | 掬茶 · CC0 | 4853×3235 | [File:Hakodate-City-Tram_Type9600-9604_Dec_2023.jpg](https://commons.wikimedia.org/wiki/File:Hakodate-City-Tram_Type9600-9604_Dec_2023.jpg) |
| 9604 全彩行先/系统表示器 1 | 2018-10-11 | BATACHAN · CC BY-SA 4.0 | 1080×1440 | [File:函館市交通局9600形電車・フルカラー表示の行先・系統表示器となっている9604号.jpg](https://commons.wikimedia.org/wiki/File:%E5%87%BD%E9%A4%A8%E5%B8%82%E4%BA%A4%E9%80%9A%E5%B1%809600%E5%BD%A2%E9%9B%BB%E8%BB%8A%E3%83%BB%E3%83%95%E3%83%AB%E3%82%AB%E3%83%A9%E3%83%BC%E8%A1%A8%E7%A4%BA%E3%81%AE%E8%A1%8C%E5%85%88%E3%83%BB%E7%B3%BB%E7%B5%B1%E8%A1%A8%E7%A4%BA%E5%99%A8%E3%81%A8%E3%81%AA%E3%81%A3%E3%81%A6%E3%81%84%E3%82%8B9604%E5%8F%B7.jpg) |
| 9604 全彩行先/系统表示器 2（含尾灯） | 2018-10-13 | BATACHAN · CC BY-SA 4.0 | 3072×2304 | [File:函館市交通局9600形電車・フルカラー表示の行先・系統表示器となっている9604号-2.jpg](https://commons.wikimedia.org/wiki/File:%E5%87%BD%E9%A4%A8%E5%B8%82%E4%BA%A4%E9%80%9A%E5%B1%809600%E5%BD%A2%E9%9B%BB%E8%BB%8A%E3%83%BB%E3%83%95%E3%83%AB%E3%82%AB%E3%83%A9%E3%83%BC%E8%A1%A8%E7%A4%BA%E3%81%AE%E8%A1%8C%E5%85%88%E3%83%BB%E7%B3%BB%E7%B5%B1%E8%A1%A8%E7%A4%BA%E5%99%A8%E3%81%A8%E3%81%AA%E3%81%A3%E3%81%A6%E3%81%84%E3%82%8B9604%E5%8F%B7-2.jpg) |

---

## 5. 诚实缺口汇总（仍为 `null` / 不做驾驶室）

| 类别 | 涉及车系 | 具体缺口 | 处理口径 |
|---|---|---|---|
| **不做驾驶室** | `jr-west-281`、`jr-hokkaido-733-3000`、`hakodate-9600` | 无可引用驾驶室实拍 | 建模阶段跳过驾驶室内饰 |
| **Commons 无尾灯点亮照** | `metro-18000` | 全量 29 张候选均未点亮尾灯 | 依灯罩几何建模，不臆造发光亮度细节 |
| **纯正俯视车顶照缺失** | `323`、`osaka-metro-400`、`odakyu-70000` | 无正上方垂直俯拍 | 依斜俯拍与公开设备布置建模 |
| **Y517F 2026-02 后前面 LED** | `y500` | 新换非轮播全彩屏未收 Commons | 标 `null`，先用 2024-10 Y517F 与 2024-02 全彩照 |
| **LED 点阵行列数缺失** | `323` | `mothji52` 未收录（404） | 标 `null`，按 4592×2576 实拍比例目测制作 |
| **集电靴近照缺失** | `metro-2000` | 站台屏蔽门遮挡 | 标 `null` |
| **官方时刻表 403** | `metro-17000`、`metro-18000`、`metro-2000`、`tokyu-2020`、`osaka-metro-400`、`keihan-8000`（普通站表） | 脚本请求被拦 | 不绕过，沿用已核直通方官方表或第三方参考 |
| **转向架中心距/轴距/轮径/门宽** | `metro-17000`、`metro-18000`、`osaka-metro-400`、`kintetsu-80000`、`jr-west-281`（中心距/轴距/轮径）、`e5-h5`（中心距/轴距）、`e353`（轴距/轮径/门宽）、`y500`（轮径）、`metro-2000`（中心距/门宽）、`jr-hokkaido-733-3000`（中心距/轴距）、`meitetsu-2000`（中心距/门宽）、`keihan-8000`（中心距）、`odakyu-70000`（中心距/门宽）、`hakodate-9600`（门宽） | 本次已核页面未录一手数值 | 统一标 `null`，不得由同厂车型臆测填死 |
| **`サ80300` 售票席号 `31D`** | `kintetsu-80000` | 仅第三方游记/问答提及，缺官方席位图直证 | 代码实现时注释标次级来源或设为不编号 |
| **733 门宽差异** | `jr-hokkaido-733-3000` | 维基引用记 `1,150 mm` vs `coocan` 1000 番台记 `1,200 mm` | 两值并列备案，待核原刊《Rail Journal》548 号 |
