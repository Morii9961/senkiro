# Dispatch Report — p4-w0-fleet-east（P4-W0-R4）

- **Status**: `READY_FOR_MERGE`。第一批（N700S、225-100、E259 缺口）已合入 `9463714`；第二批（Y500、E233-3000、E353、E5/H5、东京 Metro 17000/18000/2000、东急 2020、小田急 70000）已写完
- **Branch**: `claude/p4-w0-fleet-east-8da35c`
- **Base Commit**: `2ad3cac`
- **Head Commit**: 资料内容止于 `d31770c`；本报告是其后的提交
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
| N700S | 够建模 | 量产车驾驶室实拍、こだま与自由席侧屏帧、轮换秒数、默认车次 |
| 225-100 | 够建模 | 100 番台专属运转台照（用 0 番台照片 + 文字差异）、车顶正上方照、100 番台侧屏实拍、车次号 |
| E259 | 可开工，缺两项 | 驾驶室照片、成田エクスプレス 侧屏行先帧、现行 N'EX 车内画面 |

| Y500 | 够建模 | 驾驶室、车底、门宽与台车尺寸 |
| E233-3000 | 够建模 | 行先单帧、轮换秒数 |
| E353 | 外观与客室够建模 | 驾驶室、车内屏画面、台车近照 |
| E5 / H5 | 外观与客室够建模 | 驾驶室、车顶、转向架、座距 |
| 17000 / 18000 / 2000 | 够建模 | 驾驶室、车底 |
| 东急 2020 | 够建模 | 驾驶室、车底、侧屏实拍 |
| 小田急 70000 | 外观与客室够建模 | **屏幕实拍帧**、运转室 |

**订正首批资料**：E233-3000 门上车内屏是点阵 LED，不是液晶（`fleet-batch-1.md` §4.2 不在本单写入范围，订正写在 `fleet-east.md` §5.1）。

**第二批偏离**：只查了日文维基与 Commons 分类，没有逐车查链接级来源；多数车的正前、正侧为 `null`（见 §13）；默认车次只有 E233-3000 带车次号，各车都没有对官方时刻表。

**与发车标手册的差异**（给 3D 线）

| 车型 | 手册说法 | 实拍 |
|---|---|---|
| 225-100 | §2.2 前面「红/白 新快速」 | 黑底蓝色字，英文行蓝紫底白字 |
| N700S | §6 こだま蓝 | 车身屏没有找到照片（站台屏支持） |
| E259 | 无专节 | — |

**证据强度与偏离**

- 225 的受电弓、空调、运转台差异，E259 的受电弓、屋顶高、涂装、驾驶台构造来自日文维基，没有读一手资料。
- E259 默认画面（しおさい3号 銚子行 10:10）取自爱好者站照片，没有对官方时刻表。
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

## 6. Resume Instructions

不适用。可继续补的项见 `fleet-east.md` §13。

## 7. 已运行的检查

- 文档内全部 http(s) 链接逐个请求（2026-12-23，一次性脚本，仓外，客户端标识 `research-client/1.0`）：去重 146 个，146 个返回 200。
- `git log -1 --format="%(trailers:unfold)"`：提交后运行，只有一行署名。
- `pnpm install --frozen-lockfile --prefer-offline --ignore-scripts`（本工作树，`pnpm-lock.yaml` 未变）→ 完成。
- `pnpm check`（本工作树）→ Exit `0`，27/27 任务成功（第一批、第二批合入前各运行一次）。
- 本工作树未运行 `pnpm test`、`pnpm build`（本单只改文档）；合入后在集成树运行。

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
