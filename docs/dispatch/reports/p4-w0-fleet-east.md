# Dispatch Report — p4-w0-fleet-east（P4-W0-R4）

- **Status**: `READY_TO_MERGE`。此前三次合入：`9463714`、`0b2f8dd`、`bb229a7`。本次合入：其余 9 款的灯组排布与屏面比例。仍缺的照片见 §6

- **Branch**: `claude/p4-w0-fleet-east-8da35c`
- **Base Commit**: `2ad3cac`
- **Head Commit**: 本报告所在提交

- **Model Used**: Claude Sonnet 5.6

## 1. Owned Paths Check

- 改动全部在 `ownedPaths` 内：`YES`
  - `docs/dispatch/phase-4/research/fleet-east.md`
  - `docs/dispatch/reports/p4-w0-fleet-east.md`

## 2. Milestones Completed

- [x] N700S 缺口（`0f4d5a4`）
- [x] 225-100、E259 缺口（`11448c2`）
- [x] Y500（`29c1dca`）、E233-3000（`af7bf0c`）、E353（`851b959`）、E5/H5（`f790508`）
- [x] 17000（`61af512`）、18000（`6f4864d`）、2000（`81e6fa0`）
- [x] 东急 2020（`b3e9d48`）、小田急 70000（`28404e1`）、视角总表（`b916496`、`d31770c`）

| 车型 | 开工判断 | 仍为 `null` |
|---|---|---|
| N700S | 够建模 | 量产车驾驶室实拍、こだま与自由席侧屏帧、轮换秒数；默认车次的 N700S 担当只有第三方依据 |
| 225-100 | 够建模 | 100 番台专属运转台照、车顶正上方照、100 番台侧屏实拍 |
| E259 | 可开工，缺两项 | 驾驶室照片、成田エクスプレス 侧屏行先帧、现行 N'EX 车内画面 |
| Y500 | 够建模 | 门宽与台车中心距公开值（有固定轴距与照片量测参考值） |
| E233-3000 | 够建模 | 行先单帧、轮换秒数 |
| E353 | 够建模 | 车顶俯视、轴距、轮径 |
| E5 / H5 | 够建模 | H5 驾驶室与车顶、台车本体（裙板遮住）、台车尺寸 |
| 17000 / 18000 / 2000 | 够建模 | 门宽、台车尺寸；2000 的集电靴近照与官方时刻表核对 |
| 东急 2020 | 够建模 | 门宽、台车尺寸 |
| 小田急 70000 | 外观与客室够建模 | 营运中的侧屏与车内停车站画面、车顶正俯视 |

**订正首批资料**：E233-3000 门上车内屏是点阵 LED，不是液晶（`fleet-batch-1.md` §4.2 不在本单写入范围，订正写在 `fleet-east.md` §5.1）。

**补查与默认车次核对**（提交 `8e282bf` 至 `780b5a8`）：第二批初版缺的正前、正侧、驾驶室、车底多数已补上（§4.补、5.6、6.补–12.补）。默认车次查了 JR 东日本、JR 西日本、横滨高速铁道、西武、东急、小田急的官方时刻表或运行计划。E5/H5 默认车次由はやぶさ21号改为 17 号，小田急定为はこね3号。

**官方来源打不开的**
- 东京 Metro 官网与东急车站时刻表页对脚本返回 403，没有改用浏览器绕过。17000 用西武官方时刻表、18000 与 2020 用东急官方运行计划表代替；2000 只有第三方参考。
- JR 东海 `N700S-every.pdf` 请求返回 200，内置浏览器打不开，文件带加密标记，没有解密。车次用 JR 东日本官方列车页核对，N700S 担当引第三方清单。

**灯组排布**（N700S §1.7、225-100 §2.8、E259 §3.8）：依据是逐张放大看过的 Commons 照片与日文维基。225-100 每侧两只圆灯是雾灯加前照灯，不是两只前照灯。

**其余 9 款的灯组排布与屏面比例**（`fleet-east.md` 各章末两节；提交 `c717713` 与本报告所在提交）

| 车型 | 侧面屏点阵 | 前面屏点阵 | 灯组里要注意的 |
|---|---|---|---|
| Y500 | 种别 64×32 + 行先 96×32 | 种别 48×32 + 行先 96×32 | 前照灯点阵与维基的 2020 年改 LED 记载对不上，以照片为准 |
| E233-3000 | 128×32 | 160×32 | 尾灯在方向幕灯箱里，前照灯在灯箱外 |
| E353 | 128×32 | 无 | 尾灯是灯槽顶端的横红条 |
| E5 / H5 | 168×48 | 无 | 灯全在风挡上沿的灯带里 |
| 17000 | 160×32 | `null` | 红色尾灯条在两颗圆灯下方 |
| 18000 | 160×32 | 行约 32，列 `null` | 红条熄灭时几乎看不出，要单独建 |
| 2000 | 128×32 | 运番 32×32 + 行先 128×32 | 灯框是钥匙形；订正了原先写的「圆形」 |
| 东急 2020 | 128×32（列数推得） | `null` | 下部 4 簇、上部 2 簇 |
| 小田急 70000 | `null` | 无 | 前照灯在展望窗上方两角，尾灯在车头最下部 |

N700S、225-100、E259 本单没有量屏面比例：`s5-c2-c3-fleet-batch-2.md` 已要求建模单开工时自己量。

**与发车标手册的差异**（给 3D 线）

| 车型 | 手册说法 | 实拍 |
|---|---|---|
| 225-100 | §2.2 前面「红/白 新快速」 | 黑底蓝色字，英文行蓝紫底白字 |
| N700S | §6 こだま蓝 | 车身屏没有找到照片（站台屏支持） |
| E259 | 无专节 | — |

**证据强度与偏离**

- 225 的受电弓、空调、运转台差异，E259 的受电弓、屋顶高、涂装、驾驶台构造来自日文维基，没有读一手资料。
- しおさい侧屏与现行车内屏、尾久公开照片、N700S 驾驶台只有链接级来源（版权归原站）。
- 照片在内置浏览器中查看，没有下载入库。
- 一张图片首次请求返回 502，重试返回 200。
- 会话额度中断过，分段提交。

## 3. Verification Results (Real Runs Only)

见 §7（在本报告提交前运行的项目）。合入后的三条命令结果写在给主控的消息里。

## 4. Contract Requests (if any)

- None。

**给建模与主控的提示**

- E259 前面没有行先屏；「SERIES E259」字样与 N'EX 标志属于商标图形，是否出现由主控定。
- 发车标手册 §2.2 的 225 系 100 番台新快速颜色建议改为蓝字（本单不改该文件）。

## 5. Open-Source & Honesty Self-Check

- [x] No API keys, tokens, `.env` or `data/raw/` committed
- [x] No fabricated station/fare/schedule facts; unknowns use `null`
- [x] 照片未入库，只记页面网址、作者、许可

## 6. 仍缺的照片与续作

本单收尾，不需要续作。下面是还没找到、以后遇到可以补的照片。

| 车型 | 缺的照片 |
|---|---|
| Y500 | Y517F 的灯组；侧面屏与前面屏的正对照（量外框）；2024 年以后的前面屏 |
| E233-3000 | 前面屏的正对照（量外框） |
| E353 | 许可清楚的尾灯亮照片（现为个人站链接）；驾驶室、车顶的实拍缺口见正文 |
| E5 / H5 | H5 尾灯亮；量产先行车 U1 的灯组；许可清楚的尾灯亮照片 |
| 17000 | 前面屏高清正对照；只亮尾灯的照片；许可清楚的尾灯亮照片 |
| 18000 | 前面屏高清正对照（要看得见未点亮灯点）；许可清楚的尾灯亮照片 |
| 2000 | 前面屏框线清楚的照片 |
| 东急 2020 | 前面屏高清正对照；侧面屏高清正对照；许可清楚的尾灯亮照片 |
| 小田急 70000 | 营运中显示列车信息的侧面屏正对照；能读出编成号的灯组照片 |
| 各款 | §2 表「仍为 `null`」一列的驾驶室、车底、尺寸项 |

## 7. 已运行的检查

- 文档内全部 http(s) 链接逐个请求（2026-12-23，一次性脚本，仓外，客户端标识 `research-client/1.0`）：去重 146 个，146 个返回 200。
- `git log -1 --format="%(trailers:unfold)"`：提交后运行，只有一行署名。
- `pnpm install --frozen-lockfile --prefer-offline --ignore-scripts`（本工作树，`pnpm-lock.yaml` 未变）→ 完成。
- `pnpm check`（本工作树）→ Exit `0`，27/27 任务成功（第一批、第二批合入前各运行一次）。
- 本工作树未运行 `pnpm test`、`pnpm build`（本单只改文档）；合入后在集成树运行。
- 本次新增链接（相对 `461d70a`）逐个请求（2026-12-24，同一脚本）：结果见 §9。
- 本次合入前在本工作树运行 `pnpm check`：Exit `0`。

## 8. 链接请求结果（2026-12-23）

| 状态 | URL |
|---|---|
| 200 | <https://news.mynavi.jp/article/20180310-n700s/> |
| 200 | <https://commons.wikimedia.org/wiki/File:JR_Central_N700S_Front_Kyoto_20180727.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Shinkansen_platform_at_Tokyo_Station_22.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Shinkansen_platform_at_Tokyo_Station_30.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:SN-Nagoya-station-platform-012.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:SN-Nagoya-station-platform-004.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:SN-Nagoya-station-platform-008.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:%E4%BF%AE%E5%AD%A6%E6%97%85%E8%A1%8C%E5%B0%82%E7%94%A8%E5%88%97%E8%BB%8A.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokaido_Shinkansen_N700S_in_Tokyo_Station_-2.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:N700S_727-8104_Outside-LED.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:%E3%81%8B%E3%82%82%E3%82%81_34%E5%8F%B7_%E5%8D%9A%E5%A4%9A%E8%A1%8C%E3%81%8D.jpg> |
| 200 | <https://ja.wikipedia.org/wiki/JR%E8%A5%BF%E6%97%A5%E6%9C%AC225%E7%B3%BB%E9%9B%BB%E8%BB%8A> |
| 200 | <https://commons.wikimedia.org/wiki/File:225-0_cab.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:225-700_cab.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Series-225-100-I12-S.Rapid.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:JR_West_225-100_S.Rapid_Tsuruga_20191115.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:225-I9.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Series-225-100-U9-Local.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Series225-U6-S.Rapid_(2021-11-24).jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Series225-I10_(2021-09-29).jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:225-100_S.Rapid.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:225-700_Type_curtain%E3%83%BBdirection_curtain.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:225-100_Inside_the_car.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:HID_225-100.jpg> |
| 200 | <http://b767-281.cocolog-nifty.com/blog/2015/02/2014-3-e259-ne0.html> |
| 200 | <https://ja.wikipedia.org/wiki/JR%E6%9D%B1%E6%97%A5%E6%9C%ACE259%E7%B3%BB%E9%9B%BB%E8%BB%8A> |
| 200 | <https://commons.wikimedia.org/wiki/File:JRE_Series-E259R-Ne003.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:JR%E6%9D%B1%E6%97%A5%E6%9C%AC%EF%BC%A5259%E7%B3%BB%E9%9B%BB%E8%BB%8A%EF%BC%88%E3%81%97%E3%81%8A%E3%81%95%E3%81%84%E3%83%BB%E9%8A%9A%E5%AD%90%E9%A7%85%EF%BC%8920250914-P1072809.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:JRE_E259_between_Sakura_and_Monoi_2024-09-22_2.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:JR_E259_%E6%88%90%E7%94%B0%E3%82%A8%E3%82%AF%E3%82%B9%E3%83%97%E3%83%AC%E3%82%B9_Narita_Express_%E6%81%B5%E6%AF%94%E5%AF%BF%E9%A7%85_(20251229).jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Narita_Express_Tokyo_Station_2016-12-29.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:JR_East_E259_at_Narita_Airport_Terminal_1_Station.JPG> |
| 200 | <https://commons.wikimedia.org/wiki/File:E259_series_Narita_Express_dividing_at_Tokyo_Station_20110211.jpg> |
| 200 | <http://b767-281.cocolog-nifty.com/blog/images/2015/02/24/e259_ne003_141115_12.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokyo---Ebisu-and-Shibuya---2026-02-04_127.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokyo---Ebisu-and-Shibuya---2026-02-04_130.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokyo---Ebisu-and-Shibuya---2026-02-04_133.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:JR-EastE259-AU302A.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:JR_east_E259_TIMS_box.jpg> |
| 200 | <http://b767-281.cocolog-nifty.com/blog/images/2015/02/24/e259_ne003_141115_6.jpg> |
| 200 | <http://b767-281.cocolog-nifty.com/blog/images/2015/02/24/e259_ne003_141115_7.jpg> |
| 200 | <http://b767-281.cocolog-nifty.com/blog/images/2015/02/25/tr262ae259_140524_3.jpg> |
| 200 | <https://pass-case.com/wp-content/uploads/2026/12/o1080060715413586906.jpg> |
| 200 | <https://pass-case.com/wp-content/uploads/2026/12/o1080060715413586927.jpg> |
| 200 | <https://www.youtube.com/watch?v=ikGyOubT--4> |
| 200 | <https://mirai-report.com/e/naritaexpress_e259train> |
| 200 | <https://pass-case.com/area/kanto/chiba/p-15735> |
| 200 | <https://pass-case.com/wp-content/uploads/2026/12/o1080060715413625761.jpg> |
| 200 | <https://pass-case.com/wp-content/uploads/2026/12/o1080060715413587349.jpg> |
| 200 | <https://pass-case.com/wp-content/uploads/2026/12/o1080060715413590990.jpg> |
| 200 | <https://pass-case.com/wp-content/uploads/2026/12/o1080060715413587692.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:N%27EX_E259_monitor.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:LCD_on_E259_entrance.JPG> |
| 200 | <https://commons.wikimedia.org/wiki/File:Location_indicator_E259.JPG> |
| 200 | <https://commons.wikimedia.org/wiki/File:LCD_JR_E259.JPG> |
| 200 | <https://commons.wikimedia.org/wiki/File:JR_East_E259_Information_monitor.jpg> |
| 200 | <https://ja.wikipedia.org/wiki/%E6%A8%AA%E6%B5%9C%E9%AB%98%E9%80%9F%E9%89%84%E9%81%93Y500%E7%B3%BB%E9%9B%BB%E8%BB%8A> |
| 200 | <https://commons.wikimedia.org/wiki/File:Yokohama-Series-Y502.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Yokohama-Kosoku-Y500.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:YOKOHAMA_MINATOMIRAI_Rwy_Y500series_Y517F_arriving_at_Shin-Takashima_station.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Y504-side-tsunashima.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Yokohama_Y500_kurumaisu_pictogram.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Yokohama-Minatomirai-Y500-pantograph.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Yokohama_Minatomirai_Railway_Y500_syanai.JPG> |
| 200 | <https://commons.wikimedia.org/wiki/File:Yokohama-Minatomirai-Y500-interior.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Y500_full_color_LED.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Minatomirai_LCD_Y517.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Minatomirai_Line_Y500_inside_LCD.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:YMR_seriesY500_information_LCD.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Yokohama_Minatomirai_Railway_Y500_information_display_001.JPG> |
| 200 | <https://commons.wikimedia.org/wiki/File:JR_East_E233-3000_-_inside_-_sep_18_2016.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:JRE_E233-3000_Door-LED.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Series-E233-3000_Inside_Display.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:JRE_E233-3000_LED.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:JRE_E233-3000_LED_Utsunomiya_Line.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:JRE_seriesE233train_type3000_LEDdirectioninfomationboard_forkuroiso.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Ueno_tokyo_line_E233_the_front_indicate.JPG> |
| 200 | <https://commons.wikimedia.org/wiki/File:Series-E233-3000-E11.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Series-E233-3000-E6.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:JR_East_E233_pantograph_PS33D_M3403_20260213-IMG_1227.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Treinstel_E233_U626_als_een_stoptrein_naar_Koganei_%28treinnummer%EF%BC%9A_2548Y%29_rijdt_in_de_bocht_tussen_Ikebukuro_en_%C5%8Ctsuka%2C_-16_april_2026_17%EF%BC%9A47.jpg> |
| 200 | <https://ja.wikipedia.org/wiki/JR%E6%9D%B1%E6%97%A5%E6%9C%ACE353%E7%B3%BB%E9%9B%BB%E8%BB%8A> |
| 200 | <https://commons.wikimedia.org/wiki/File:E353_Seat_Occupied_State_Lamp.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Series_E353_S101_in_Shinjuku_Station_03.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:JRE_Series-E353-S211_Fuji-kaiyu-15.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:SeriesE353-S210%EF%BC%8BS117_Train_coupling_part.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:JR_East_E353_rooftop_T%27c-8_20260307-IMG_1596.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:JR_East_E353_pantograph_PS39_M-14_20260307-IMG_1604.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:JRE_Kuha-E352-9_Inside.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:JRE_Saro-E353-9_Inside.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:JRE_Saha-E353-20_Outside-LED.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Series_E353_LED_Destination_display.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Series_E353-LED_Kaiji-35.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Ome-limited-express-e353-destination.jpg> |
| 200 | <https://ja.wikipedia.org/wiki/%E6%96%B0%E5%B9%B9%E7%B7%9AE5%E7%B3%BB%E3%83%BBH5%E7%B3%BB%E9%9B%BB%E8%BB%8A> |
| 200 | <https://commons.wikimedia.org/wiki/File:Shinkansen_H5_Hokkaido%2BHayabusa_logo_%2830701758971%29.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:E5_Shinkansen_Ordinary_Class_Interior.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:E5_Shinkansen_Green_Class_Interior_2.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Series_E5_Gran-class-seat.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:H525-102_inside_20160406.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:H5%E3%83%BBH514-3.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Series-E5-U2_Hayabusa-30.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Shinkansen_E5_at_Nasu-Shiobara_Station.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:H5-Hayabusa.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:H5%E7%B3%BB_H1%E7%B7%A8%E6%88%90_%E4%BB%99%E5%8F%B0%E9%A7%85%E5%85%A5%E7%B7%9A.JPG> |
| 200 | <https://commons.wikimedia.org/wiki/File:Series_E514-17_Outside-LED.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Series_H525-404_Outside_LED.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Shinkansen_E5_Hayabusa_LED_display_%2830790273805%29.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:JRE_Series-E5-E523-1_Inside-LED.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Shinkansen_E5_LED_display_%2830699721201%29.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Shinkansen_E5_LED_information_board_%2830154741313%29.jpg> |
| 200 | <https://ja.wikipedia.org/wiki/%E6%9D%B1%E4%BA%AC%E3%83%A1%E3%83%88%E3%83%AD17000%E7%B3%BB%E9%9B%BB%E8%BB%8A> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokyo-Metro_Series17000-17103.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokyo-Metro_Series17000-17188.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokyo-Metro-Series17000_Inside.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokyo_Metro_17000_series_pantograph_PT7174-B_M17202_20260306-IMG_0590.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokyo-Metro-Series17000_LED.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokyo-Metro-Series17000_Inside_Digital-Signage.jpg> |
| 200 | <https://ja.wikipedia.org/wiki/%E6%9D%B1%E4%BA%AC%E3%83%A1%E3%83%88%E3%83%AD18000%E7%B3%BB%E9%9B%BB%E8%BB%8A> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokyo-Metro_Series18000-18004.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokyo-Metro-Series18000_Inside.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokyo-Metro-Series18000_local_Nagatsuta_LED.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokyo_Metoro_18000_distinction_information-Exp.DT27.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokyo-Metro-Series18000_Digital-Signage.jpg> |
| 200 | <https://ja.wikipedia.org/wiki/%E6%9D%B1%E4%BA%AC%E3%83%A1%E3%83%88%E3%83%AD2000%E7%B3%BB%E9%9B%BB%E8%BB%8A> |
| 200 | <https://commons.wikimedia.org/wiki/File:Marunouchi-Line_Series2000-2025.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Marunouchi_Line_2000_Front_20190224.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokyo-Metro_Series2000-2134.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:%E4%B8%B8%E3%81%84%E7%AA%93%E3%81%AE%E5%9C%B0%E4%B8%8B%E9%89%84%E4%B8%B8%E3%83%8E%E5%86%85%E7%B7%9A_%2853747424013%29.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokyo-Metro_Series2000-2118_Inside.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:TokyoMetro2000-LED_For_Ogikubo.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:TokyoMetro2000-LED_Front_For_Ikebukuro.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokyo-Metro_Series2000_LCD.jpg> |
| 200 | <https://ja.wikipedia.org/wiki/%E6%9D%B1%E6%80%A52020%E7%B3%BB%E9%9B%BB%E8%BB%8A> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokyu-Series2020-2141F.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokyu-Series2020-2126F.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokyu_2020_kei_interior.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:%E6%9D%B1%E6%80%A52020%E7%B3%BB%E3%82%AF%E3%83%8F2141%E8%BB%8A%E5%86%85.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokyu_2020_kei_display.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokyu_2020_kei_tsumamen_display.jpg> |
| 200 | <https://ja.wikipedia.org/wiki/%E5%B0%8F%E7%94%B0%E6%80%A570000%E5%BD%A2%E9%9B%BB%E8%BB%8A> |
| 200 | <https://commons.wikimedia.org/wiki/File:Odakyu_Series70000_Hakone-7.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:OER_70000_series_GSE_at_Odawara_Station_2025-03-19.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:70000_Series_GSE_EMU_Odakyu_Electric_Railway.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Odakyu_Series70000-70001_Inside.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Odakyu_Series70000-70051_Observation-seat.jpg> |

## 9. 链接请求结果（2026-12-24 新增链接）

共 76 个，76 个返回 200。

| 状态 | URL |
|---|---|
| 200 | https://www.jreast-timetable.jp/2701/train/000/001231.html |
| 200 | https://capsulehotel-shibuya.jp/n700s-timetable-daily/ |
| 200 | https://railway.jr-central.co.jp/pwd/_pdf/N700S-every.pdf |
| 200 | https://ja.wikipedia.org/wiki/%E6%96%B0%E5%B9%B9%E7%B7%9AN700S%E7%B3%BB%E9%9B%BB%E8%BB%8A |
| 200 | https://commons.wikimedia.org/wiki/File:JRC_N700S_series_J1.jpg |
| 200 | https://commons.wikimedia.org/wiki/File:JR_Series-N700S-J30_Nozomi-4.jpg |
| 200 | https://timetable.jr-odekake.net/train-timetable/64141?date=20261224 |
| 200 | https://commons.wikimedia.org/wiki/File:JRW_Series_225-100_set_I10_Test_Run_passing_through_Maiko_station.jpg |
| 200 | https://commons.wikimedia.org/wiki/File:Series-225-100-I8.jpg |
| 200 | https://commons.wikimedia.org/wiki/File:JRW_Series_225-100_set_U6_Mc225106.jpg |
| 200 | https://www.jreast-timetable.jp/2701/train/035/038151.html |
| 200 | https://commons.wikimedia.org/wiki/File:2010-07-05_E259_at_Shinagawa_station.jpg |
| 200 | https://commons.wikimedia.org/wiki/File:JRE_Series-E259-Ne007.jpg |
| 200 | https://commons.wikimedia.org/wiki/File:E259%E7%B3%BB_Ne001%E7%B7%A8%E6%88%90%28%E6%96%B0%E5%A1%97%E8%A3%85%296%E4%B8%A1%E3%81%AB%E3%82%88%E3%82%8B%E3%81%97%E3%81%8A%E3%81%95%E3%81%841%E5%8F%B7%E9%8A%9A%E5%AD%90%E8%A1%8C%E3%80%82%E5%B0%8F%E5%B2%A9%E9%A7%85%E3%81%AB%E3%81%A6.jpg |
| 200 | https://commons.wikimedia.org/wiki/File:Narita_Express_at_Shibuya_station,_heading_towards_Shinjuku.jpg |
| 200 | https://commons.wikimedia.org/wiki/File:Narita_EXP.49_CE91A474-4238-41D2-9311-D47F00206CC8.jpg |
| 200 | https://www.mm21railway.co.jp/station/timestable/yokohama/pdf/yokohama_timeschedule.pdf |
| 200 | https://commons.wikimedia.org/wiki/File:Y511.JPG |
| 200 | https://commons.wikimedia.org/wiki/File:Minato_Mirai_Line_Y511_with_commemorative_plaque.jpg |
| 200 | https://railf.jp/news/2018/06/04/202000.html |
| 200 | https://railfile.jp/mm21/car/2004/02/y503.html |
| 200 | https://railfile.jp/mm21/series/y500/ |
| 200 | https://www.youtube.com/watch?v=PrutEvK0tyM |
| 200 | https://www.jumper-coupler.com/bogie/tokyu-TS1019.html |
| 200 | https://www.jametro.or.jp/subway/japan/yokohama-kousoku/guide.html |
| 200 | https://w0s.jp/tokyu/truck/ts1000 |
| 200 | https://www.jreast-timetable.jp/2701/train/035/037151.html |
| 200 | https://commons.wikimedia.org/wiki/File:JRE_E233-3000.jpg |
| 200 | https://www.jreast-timetable.jp/2701/train/060/063431.html |
| 200 | https://response.jp/article/2015/08/02/257056.html |
| 200 | https://response.jp/article/2015/08/04/257151.html |
| 200 | https://railfile.jp/east/car/2018/03/mc_e353-1.html |
| 200 | https://www.jreast-timetable.jp/2701/train/110/110621.html |
| 200 | https://railfile.jp/east/car/2023/10/e514-51.html |
| 200 | https://railfile.jp/east/series/e5/ |
| 200 | https://railfile.jp/hokkaido/car/2014/11/h514-1.html |
| 200 | https://f.hatena.ne.jp/iwase_akihiko/20090619192645 |
| 200 | https://trafficnews.jp/post/92426 |
| 200 | https://www.seiburailway.jp/railways/2026digitaltimetable/ |
| 200 | https://news.mynavi.jp/article/20200812-17000/ |
| 200 | https://trafficnews.jp/post/99226 |
| 200 | https://railfile.jp/tokyometro/car/2020/11/17103.html |
| 200 | https://news.railway-pressnet.com/archives/14221 |
| 200 | https://www.tokyu.co.jp/special/hitomachimirai-train/timetable/Dento_35a.pdf |
| 200 | https://response.jp/article/img/2021/06/06/346476/1640269.html |
| 200 | https://news.railway-pressnet.com/archives/24659 |
| 200 | https://railfile.jp/tokyometro/car/2020/10/18001.html |
| 200 | https://response.jp/article/img/2021/06/06/346476/1640280.html |
| 200 | https://transit.yahoo.co.jp/timetable/22932/3280 |
| 200 | https://response.jp/article/img/2018/10/14/315023/1348367.html |
| 200 | https://g-gauge.world.coocan.jp/PROTOTYPE/METRO/METRO-2000.html |
| 200 | https://response.jp/article/img/2018/10/14/315023/1348375.html |
| 200 | https://response.jp/article/img/2018/10/14/315023/1348371.html |
| 200 | https://blog-nanpyong.cocolog-nifty.com/blog/images/2017/11/28/img_5619.jpg |
| 200 | https://blog-nanpyong.cocolog-nifty.com/blog/images/2017/11/28/img_5624.jpg |
| 200 | https://blog-nanpyong.cocolog-nifty.com/blog/2017/11/2020-3b62.html |
| 200 | https://blog-nanpyong.cocolog-nifty.com/blog/images/2017/11/28/img_5673.jpg |
| 200 | https://railfile.jp/tokyu/car/2017/12/2921.html |
| 200 | https://blog-nanpyong.cocolog-nifty.com/blog/images/2017/11/28/img_5840.jpg |
| 200 | http://www.ekimeguri.com/lines/private-kanto/tokyu-dento/2020/16.jpg |
| 200 | http://www.ekimeguri.com/lines/private-kanto/tokyu-dento/2020.html |
| 200 | https://blog-nanpyong.cocolog-nifty.com/blog/images/2017/11/28/img_5866.jpg |
| 200 | https://blog-nanpyong.cocolog-nifty.com/blog/images/2017/11/28/img_5923.jpg |
| 200 | https://blog-nanpyong.cocolog-nifty.com/blog/images/2017/11/28/img_5649_2.jpg |
| 200 | https://blog-nanpyong.cocolog-nifty.com/blog/images/2017/11/28/img_5635.jpg |
| 200 | http://www.ekimeguri.com/lines/private-kanto/tokyu-dento/2020/6.jpg |
| 200 | http://www.ekimeguri.com/lines/private-kanto/tokyu-dento/2020/14.jpg |
| 200 | https://www.odakyu.jp/romancecar/timetable/doc/260314/weekday_down2026.pdf |
| 200 | https://response.jp/imgs/zoom/1252650.jpg |
| 200 | https://response.jp/article/2017/12/06/303406.html |
| 200 | https://response.jp/article/img/2017/12/06/303406/1252610.html |
| 200 | https://trafficnews.jp/photo/79177 |
| 200 | https://railfile.jp/odakyu/car/2019/10/70051.html |
| 200 | https://www.youtube.com/watch?v=VmYmONyxTXQ |
| 200 | https://www.youtube.com/watch?v=A0Yi1hPMAi8 |
| 200 | https://www.youtube.com/watch?v=1ggm9AuQ60E |
- 本次（灯组与屏面比例）在 2026-12-25 请求了相对 `5ccaaa8` 新增行里的全部链接，结果见 §10。
- 本次提交前在本工作树运行 `pnpm check`：Exit `0`。

## 10. 链接请求结果（2026-12-25 本次新增行）

共 47 个，46 个返回 200。`raillab.jp/photo/278992` 对脚本返回 403，没有换客户端标识重试；该页 2026-12-24 在内置浏览器里打开看过。

| 状态 | URL |
|---|---|
| 200 | <https://commons.wikimedia.org/wiki/File:Yokohama-Kosoku-Y500.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:%E6%A8%AA%E6%B5%9C%E9%AB%98%E9%80%9F%E9%89%84%E9%81%93Y500%E7%B3%BB507F.png> |
| 200 | <https://commons.wikimedia.org/wiki/File:Yokohama_Minatomirai_Railway_Y500.JPG> |
| 200 | <https://commons.wikimedia.org/wiki/File:Y511.JPG> |
| 200 | <https://commons.wikimedia.org/wiki/File:Y500_full_color_LED.jpg> |
| 200 | <https://ja.wikipedia.org/wiki/JR%E6%9D%B1%E6%97%A5%E6%9C%ACE233%E7%B3%BB%E9%9B%BB%E8%BB%8A> |
| 200 | <https://commons.wikimedia.org/wiki/File:E233-3000_E08_20161112.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Syonan-Shinjuku_Line_E233-3000_Series_20190924.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:SeriesE233-3000-U224.jpg> |
| 200 | <https://funini.com/train/tokyo/jre/e233_tokaido/00.jpg> |
| 200 | <https://funini.com/train/tokyo/jre/e233_tokaido/04.jpg> |
| 200 | <https://funini.com/train/tokyo/jre/e233_tokaido/> |
| 200 | <https://commons.wikimedia.org/wiki/File:JRE_E233-3000_LED.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Ueno_tokyo_line_E233_the_front_indicate.JPG> |
| 200 | <https://ja.wikipedia.org/wiki/JR%E6%9D%B1%E6%97%A5%E6%9C%ACE353%E7%B3%BB%E9%9B%BB%E8%BB%8A> |
| 200 | <https://commons.wikimedia.org/wiki/File:Series_E353_S107.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Series-E353-S116.jpg> |
| 200 | <https://ameblo.jp/yamaguche2008/entry-12833095636.html> |
| 200 | <https://commons.wikimedia.org/wiki/File:JRE_Saha-E353-20_Outside-LED.jpg> |
| 200 | <https://ja.wikipedia.org/wiki/%E6%96%B0%E5%B9%B9%E7%B7%9AE5%E7%B3%BB%E3%83%BBH5%E7%B3%BB%E9%9B%BB%E8%BB%8A> |
| 200 | <https://commons.wikimedia.org/wiki/File:Series-E5-U15_Yamabiko-50.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:JRH_Series-H5_H1.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:H5%E7%B3%BB_H2%E7%B7%A8%E6%88%90_%E7%9B%9B%E5%B2%A1%E9%A7%85%E5%85%A5%E7%B7%9A.JPG> |
| 200 | <https://www.cafe-dragoon.net/trip/train/e5/e5_02.html> |
| 200 | <https://commons.wikimedia.org/wiki/File:Series_E514-17_Outside-LED.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Series_H525-404_Outside_LED.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokyo_Metro_17000_series_T%C5%8Dky%C5%AB_T%C5%8Dyoko_Line_20210423.jpg> |
| 200 | <https://travel.watch.impress.co.jp/docs/news/1307783.html> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokyo-Metro-Series17000_LED.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokyo_Metro_18000_Series_18101F_20210807.jpg> |
| 200 | <https://2nd-train.net/topicsphotos/id/106161/> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokyo_Metoro_18000_distinction_information-Line.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Marunouchi_Line_2000_Ogikubo_20190302c.jpg> |
| 200 | <https://ja.wikipedia.org/wiki/%E6%9D%B1%E4%BA%AC%E3%83%A1%E3%83%88%E3%83%AD2000%E7%B3%BB%E9%9B%BB%E8%BB%8A> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokyo-Metro_Series2000-2134.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokyo-Metro_Series2000-2026.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Marunouchi_Line_2000_Front_20190224.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:TokyoMetro2000-LED_For_Ogikubo.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:TokyoMetro2000-LED_Front_For_Ikebukuro.jpg> |
| 200 | <https://ja.wikipedia.org/wiki/%E6%9D%B1%E6%80%A52020%E7%B3%BB%E9%9B%BB%E8%BB%8A> |
| 200 | <https://commons.wikimedia.org/wiki/File:Tokyu-Series2020-2141F.jpg> |
| 403 | <https://raillab.jp/photo/278992> |
| 200 | <http://www.ekimeguri.com/lines/private-kanto/tokyu-dento/2020/6.jpg> |
| 200 | <https://ja.wikipedia.org/wiki/%E5%B0%8F%E7%94%B0%E6%80%A570000%E5%BD%A2%E9%9B%BB%E8%BB%8A> |
| 200 | <https://commons.wikimedia.org/wiki/File:Odakyu-Series70000_GSE.jpg> |
| 200 | <https://commons.wikimedia.org/wiki/File:Odakyu70000series_20200321_200744.jpg> |
| 200 | <https://www.youtube.com/watch?v=FMyce64beNU> |
