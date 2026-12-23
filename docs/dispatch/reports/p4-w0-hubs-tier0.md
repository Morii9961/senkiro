# P4-W0-R6 报告（涩谷、池袋、品川、博多站内图来源）

日期 2026-12-23。分支 `claude/p4-w0-hubs-tier0-1f9d13`。正文：[hubs-tier0.md](../phase-4/research/hubs-tier0.md)。

## 1. 结果

四站的来源、番线表、楼层、连接、图日期之后的变化、缺口、规模与拆单建议都已写完。建议 P4-S6-G 拆 4 张单，顺序博多 → 品川 → 池袋 → 涩谷（正文 §6）。

改动只有 `ownedPaths` 里的两个文件。中途一次额度用尽，额度重置后在同一分支续做。

## 2. 未核实与偏离

- 图日期之后的变化只做了搜索和少量页面检索。“没有找到公告”不等于“没有变化”。
- JR 东海、京急、JR 西日本、JR 九州的网站著作权条款页没有找到，记 `null`。
- 各站实际标高全部 `null`；东武图、JR 东海图、福冈地铁图上无日期。
- 无障碍设施页没有逐家单独阅读：部分运营商的无障碍信息取自构内图上的路线与电梯标注。
- 规模表里的检票口数和站台体数是按图清点的约数，建模时逐图复核。
- 京急 2026-09-12 切换仮下り線只读到媒体转述（乗りものニュース），没有打开京急原公告。
- 部分事实依据日语维基百科（CC BY-SA 4.0），正文逐处标明。

## 3. 验证

在本分支工作树上运行，只改了文档：

| 命令 | 退出码 |
|---|---|
| `pnpm install --frozen-lockfile --prefer-offline --ignore-scripts` | 0 |
| `pnpm check`（Biome 加 27 个 typecheck 任务，无缓存） | 0 |

按派单书 §4 没有运行 `pnpm test` 与 `pnpm build`。合入后在集成树上的结果见回交消息。

## 4. 边界自查

- 官方构内图只用来读事实；原始下载只放在会话临时目录，没有进 Git。
- 没有注册账号、没有过人机验证、没有下载 ODPT 或 G 空间数据。
- 请求用通用客户端标识，不含项目名。

## 5. 网址状态

下表是正文引用的网址及正文里按文件名提到的图，状态与日期取自本单抓取日志（每个网址取最后一次请求的结果）。

| 状态 | 日期 | 网址 |
|---|---|---|
| 200 | 2026-12-23 | <https://www.jreast.co.jp/estation/stations/808.html> |
| 200 | 2026-12-23 | <https://www.jreast.co.jp/estation/station/info.aspx?StationCd=808> |
| 200 | 2026-12-23 | <https://www.tokyometro.jp/station/shibuya/yardmap/index_print.html> |
| 200 | 2026-12-23 | <https://www.tokyometro.jp/station/shibuya/accessibility/index.html> |
| 200 | 2026-12-23 | <https://www.tokyu.co.jp/area/shibuya/station/> |
| 200 | 2026-12-23 | <https://www.tokyu.co.jp/railway/station_map/pdf/ty01-shibuya_2.pdf> |
| 200 | 2026-12-23 | <https://www.keio.co.jp/train/station/station_map/pdf/in01_shibuya.pdf> |
| 200 | 2026-12-23 | <https://www.keio.co.jp/train/station/station_map/pdf/in01_shibuya_floor_map.pdf> |
| 200 | 2026-12-23 | <https://ja.wikipedia.org/wiki/%E6%B8%8B%E8%B0%B7%E9%A7%85> |
| 200 | 2026-12-23 | <https://www.shibukei.com/headline/19736/> |
| 200 | 2026-12-23 | <https://www.shibukei.com/headline/19043/> |
| 200 | 2026-12-23 | <https://www.jreast.co.jp/press/> |
| 200 | 2026-12-23 | <https://www.re-shibuya.jp/information/progress/> |
| 200 | 2026-12-23 | <https://www.jreast.co.jp/estation/stations/108.html> |
| 200 | 2026-12-23 | <https://www.tokyometro.jp/station/ikebukuro/yardmap/index_print.html> |
| 200 | 2026-12-23 | <https://www.tokyometro.jp/station/ikebukuro/accessibility/index.html> |
| 200 | 2026-12-23 | <https://www.tobu.co.jp/railway/guide/station/info/7105.html> |
| 200 | 2026-12-23 | <https://www.tobu.co.jp/railway/guide/station/insidemap/?stationId=7105> |
| 200 | 2026-12-23 | <https://www.seiburailway.jp/railway/station/ikebukuro/> |
| 404 | 2026-12-23 | <https://www.city.toshima.lg.jp/documents/3071/ekikounaib2f-b1-02_1.pdf> |
| 404 | 2026-12-23 | <https://www.city.toshima.lg.jp/documents/3071/ekikounai-bi-b4-03_1.pdf> |
| 200 | 2026-12-23 | <https://ja.wikipedia.org/wiki/%E6%B1%A0%E8%A2%8B%E9%A7%85> |
| 200 | 2026-12-23 | <https://www.tobu.co.jp/sitepolicy/> |
| 200 | 2026-12-23 | <https://www.seiburailway.jp/policy/> |
| 200 | 2026-12-23 | <https://www.jreast.co.jp/estation/stations/788.html> |
| 200 | 2026-12-23 | <https://railway.jr-central.co.jp/station-guide/shinkansen/shinagawa/map.html> |
| 200 | 2026-12-23 | <https://www.keikyu.co.jp/ride/kakueki/KK01.html> |
| 200 | 2026-12-23 | <https://ja.wikipedia.org/wiki/%E5%93%81%E5%B7%9D%E9%A7%85> |
| 200 | 2026-12-23 | <https://carview.yahoo.co.jp/news/detail/0f5c7086c45f0d9e35670925f999437d4425e001/> |
| 200 | 2026-12-23 | <https://www.keikyu.co.jp/ir/aboutsite.html> |
| 200 | 2026-12-23 | <https://eki.jr-odekake.net/premises?id=0910127> |
| 200 | 2026-12-23 | <https://www.jrkyushu.co.jp/railway/station/1191771_1601.html> |
| 200 | 2026-12-23 | <https://www.jrkyushu.co.jp/railway/station/__icsFiles/afieldfile/2024/09/30/hakataeki_kounaizu20241001.pdf> |
| 200 | 2026-12-23 | <https://subway.city.fukuoka.lg.jp/eki/stations/hakata.php> |
| 200 | 2026-12-23 | <https://ja.wikipedia.org/wiki/%E5%8D%9A%E5%A4%9A%E9%A7%85> |
| 200 | 2026-12-23 | <https://subway.city.fukuoka.lg.jp/utility/> |
| 200 | 2026-12-23 | <https://subway.city.fukuoka.lg.jp/subway/about/material.php> |
| 200 | 2026-12-23 | <https://www.jreast.co.jp/en/site/rules.html/> |
| 200 | 2026-12-23 | <https://www.keio.co.jp/contact/site/> |
| 200 | 2026-12-23 | <https://www.tokyu.co.jp/use/> |
| 200 | 2026-12-23 | <https://www.tokyometro.jp/terms/index.html> |
| 200 | 2026-12-23 | <https://ckan.odpt.org/dataset/jrc_nwd_ikebukuro> |
| 200 | 2026-12-23 | <https://ckan.odpt.org/dataset/jrc_nwd_shinagawa> |
| 200 | 2026-12-23 | <https://ckan.odpt.org/dataset/jreast_tokyo_area> |
| 200 | 2026-12-23 | <https://developer.odpt.org/challenge_license> |
| 200 | 2026-12-23 | <https://www.jreast.co.jp/estation/stations/img/floormap/0808_1f-3f.png> |
| 200 | 2026-12-23 | <https://www.jreast.co.jp/estation/stations/img/floormap/0108_1f-2f.png> |
| 200 | 2026-12-23 | <https://www.jreast.co.jp/estation/stations/img/floormap/0108_b1.png> |
| 200 | 2026-12-23 | <https://www.jreast.co.jp/estation/stations/img/floormap/0108_all.png> |
| 200 | 2026-12-23 | <https://www.jreast.co.jp/estation/stations/img/floormap/0788_1f.png> |
| 200 | 2026-12-23 | <https://www.jreast.co.jp/estation/stations/img/floormap/0788_2f.png> |
| 200 | 2026-12-23 | <https://www.jreast.co.jp/estation/stations/img/floormap/0788_all.png> |
| 200 | 2026-12-23 | <https://railway.jr-central.co.jp/station-guide/shinkansen/shinagawa/_img/shinagawa_250305.gif> |
| 200 | 2026-12-23 | <https://www.keikyu.co.jp/ride/kakueki/img/KK01_im01.png> |
| 200 | 2026-12-23 | <https://www.seiburailway.jp/railway/station/image/SI01_1.png> |
| 200 | 2026-12-23 | <https://eki.jr-odekake.net/premises/0910127_da8d9568-04ba-42a6-a2f8-08d7d40c9881.pdf> |
| 200 | 2026-12-23 | <https://subway.city.fukuoka.lg.jp/eki/stations/img/map_hakata.jpg> |
| 200 | 2026-12-23 | <https://subway.city.fukuoka.lg.jp/eki/stations/img/map_hakata2.jpg> |

`https://carview.yahoo.co.jp/...` 一行是京急公告的媒体转载。抓取中另有猜测网址的 404 和个别一次性的 TLS 中断（`SSL: UNEXPECTED_EOF`），重试或换来源后解决，没有绕过任何访问限制。
