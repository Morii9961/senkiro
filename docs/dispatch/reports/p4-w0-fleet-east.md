# Dispatch Report — p4-w0-fleet-east（P4-W0-R4）

- **Status**: 第一批 `READY_FOR_MERGE`（N700S、225-100、E259 缺口）。第二批（Y500、E233-3000、E353、E5/H5、东京 Metro 17000/18000/2000、东急 2020、小田急 70000）**未开始**
- **Branch**: `claude/p4-w0-fleet-east-8da35c`
- **Base Commit**: `2ad3cac`
- **Head Commit**: 资料内容止于 `11448c2`；本报告是其后的提交
- **Model Used**: Claude Sonnet 5.6

## 1. Owned Paths Check

- 改动全部在 `ownedPaths` 内：`YES`
  - `docs/dispatch/phase-4/research/fleet-east.md`
  - `docs/dispatch/reports/p4-w0-fleet-east.md`

## 2. Milestones Completed

- [x] N700S 缺口（`0f4d5a4`）
- [x] 225-100、E259 缺口（`11448c2`）
- [ ] 关东与新干线其余车型

| 车型 | 开工判断 | 仍为 `null` |
|---|---|---|
| N700S | 够建模 | 量产车驾驶室实拍、こだま与自由席侧屏帧、轮换秒数、默认车次 |
| 225-100 | 够建模 | 100 番台专属运转台照（用 0 番台照片 + 文字差异）、车顶正上方照、100 番台侧屏实拍、车次号 |
| E259 | 可开工，缺两项 | 驾驶室照片、成田エクスプレス 侧屏行先帧、现行 N'EX 车内画面 |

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
- 上游会话额度两次中断，分段提交。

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

从 Y500 系开始，在 `fleet-east.md` 末尾续写，每款一次提交。

## 7. 已运行的检查

- 文档内全部 http(s) 链接逐个请求（2026-12-23，一次性脚本，仓外，客户端标识 `research-client/1.0`）：56 个，状态如下。
- `git log -1 --format="%(trailers:unfold)"`：提交后运行，只有一行署名。
- `pnpm install --frozen-lockfile --prefer-offline --ignore-scripts`（本工作树，`pnpm-lock.yaml` 未变）→ 完成。
- `pnpm check`（本工作树）→ Exit `0`，27/27 任务成功。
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
