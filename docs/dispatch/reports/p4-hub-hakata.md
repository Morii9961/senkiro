# Dispatch Report — P4-S6-G1 博多站内 3D 数据包

- **Status**: `READY_FOR_MERGE`
- **Branch**: `claude/p4-hub-hakata-a4432f`
- **Base Commit**: `136b801`
- **Head Commit**: 本报告所在提交；最后一个代码提交为 `b646b45`
- **Model Used**: Claude Opus 5.6
- **资料查阅日**: 2026-12-23

## 1. Owned Paths Check

改动都在派单给 G1 的范围内。没有新增依赖，`pnpm-lock.yaml` 未改。

```text
docs/dispatch/reports/p4-hub-hakata.md
packages/data-stations/package.json          （只加 ./hakata 与描述）
packages/data-stations/src/index.ts          （只加一行导出）
packages/data-stations/src/hakata.ts、src/hakata/**
packages/data-stations/tests/hakata.test.ts
附加任务：
packages/data-stations/src/hub-kit/**
packages/data-stations/src/nagoya/hub-builder.ts、namba/hub-model.ts   （各留一行转出）
packages/data-stations/src/tokyo/model.ts                              （通用部分移走，只留东京自己的内容）
packages/data-stations/src/{nagoya,sapporo,namba,sannomiya,shinagawa}/**（只改引用行）
packages/data-stations/tests/{namba,sannomiya,kyoto,yokohama}.test.ts  （各加一行时限）
```

品川在本单进行期间先合入，所以它的 6 处引用行也一并改到新目录。`package.json` 的描述行与品川冲突，已在本分支解决，两边都保留。

## 2. Milestones Completed

| 里程碑 | 提交 |
| --- | --- |
| M1 来源、楼层、站台 | `070a799` |
| M2 检票口、垂直移动、通道、换乘 | `f9ea355` |
| M3 寻路、无台阶、三维核看 | `d3839e7` |
| 附加 1：四处穷举用例 60 秒时限 | `164a7b6` |
| 附加 2：公共录入工具移到 `src/hub-kit/` | `213506b`，品川引用 `b646b45` |

### 规模

| 项目 | 数量 |
| --- | --- |
| 地点 | 293：站台 9、大厅 19、通道 24、设施落脚点 215、出入口 26 |
| 连接 | 403：步行 248、检票口 16、楼梯 64、扶梯 45、电梯 30 |
| 楼层 | 9：B5F–B1F、1F、M2F、2F、3F |
| 运营商 / 车站实体 / 线路 / 来源 / 外链 | 3 / 3 / 10 / 9 / 3 |
| 推定连接 | 0 |
| 无台阶状态未知的连接 | 9 |

### 站台 ID 对照表

写入后不再改名。

| 站台 ID | 车站实体 | 线路 | 番线 | 模型楼层 |
| --- | --- | --- | --- | --- |
| `sk:place:hakata:jr-kyushu-platform-1-2` | JR九州 | 鹿児島線、日豊線 | 1・2 | 2F |
| `sk:place:hakata:jr-kyushu-platform-3-4` | JR九州 | 鹿児島線、長崎線 | 3・4 | 2F |
| `sk:place:hakata:jr-kyushu-platform-5-6` | JR九州 | 鹿児島線、久大線 | 5・6 | 2F |
| `sk:place:hakata:jr-kyushu-platform-7-8` | JR九州 | 鹿児島線、篠栗線 | 7・8 | 2F |
| `sk:place:hakata:shinkansen-platform-11-12` | JR西日本 | 九州新幹線、博多南線、東海道・山陽新幹線 | 11・12 | 3F |
| `sk:place:hakata:shinkansen-platform-13-14` | JR西日本 | 九州新幹線、博多南線、東海道・山陽新幹線 | 13・14 | 3F |
| `sk:place:hakata:shinkansen-platform-15-16` | JR西日本 | 九州新幹線、博多南線、東海道・山陽新幹線 | 15・16 | 3F |
| `sk:place:hakata:subway-airport-platform-1-2` | 福岡市地下鉄 | 空港線 | 1・2 | B3F |
| `sk:place:hakata:subway-nanakuma-platform-3-4` | 福岡市地下鉄 | 七隈線 | 3・4 | B5F |

- 11 番线只发九州新干线和博多南线，不发山阳新干线。
- 新干线车站归 JR 西日本管理（维基百科），所以 11～16 番线挂在 JR 西日本的车站实体下；九州新干线的线路仍属 JR 九州。

### 统一楼层

JR 印 1F～3F，地铁印 B1F～B5F，两家的 1F 都是地面，标号没有矛盾，直接采用。只有 JR 的「中2F」改写为 `M2F`，与其他枢纽一致，原文写在楼层备注里。

### 容易混淆的名称

- **「中央口」与「中央改札口」**：前者是 JR，在 1F（`jr-kyushu-central-gate`）；后者是地铁，在 B2F（`subway-central-gate`）。三种语言都带运营商前缀，两处的备注互相指明，测试固定了这一点。
- **中2F 东侧通路**：JR 西日本印「中二階東通路」，JR 九州印「中２階北通路」，是同一条。只用一个 ID（`jr-kyushu-east-passage`），另一名称写在备注里。
- **北口**：JR 西日本的无障碍页仍用旧名「東口改札」，已在备注说明。

### 寻路穷举

端点是全部站台与出入口，逐步核对付费区边界、设施类型与连续性。

| 模式 | 端点 | 有序对 | 可达 | 不可达 |
| --- | --- | --- | --- | --- |
| 标准 | 35 | 1190 | 1190 | 0 |
| 只走电梯 | 35 | 1190 | 756 | 434 |

- 任意两座站台之间，两种模式都走得通。
- 没有路线穿过第三家公司的付费区。
- 只走电梯去 1～8 番线都从北口进，与 JR 西日本公布的路线一致。

### 走不通的原因

全部是「只走电梯」模式，且至少一端是这 7 个地铁出口：西8、西11、西20、西21、東4、東5、東6。它们在马路对面，图上只画了楼梯或扶梯，也没有图把门前人行道和电梯连起来。前者是现实如此，后者是资料不足。

### 换乘判定

| 关系 | 判定 | 依据 |
| --- | --- | --- |
| JR 在来线之间 | 站内，不过闸（经中2F 两条通路） | JR 西日本构内图 |
| JR 在来线 ↔ 新干线 | 站内，过 1 个换乘检票口（中央・北乗換口） | JR 西日本构内图 |
| 山阳 ↔ 九州新干线 | 站内，同一组站台 | JR 西日本构内图 |
| 空港线 ↔ 七隈线 | 站内，不过闸（B4F 换乘通道） | 福冈市地铁构内图 |
| JR ↔ 地铁 | **出站再进站**，过 2 个检票口 | 两家构内图，检票口各自独立 |

3F 的新干线换乘口已在 2022 年 2 月末关闭（维基百科），没有建模。

### 三维核看

用仓内现有预览页打开 3D 与 2D，临时脚本在仓外，用完已停。32 张截图，页面报错 0，绘制调用最多 9 次。

- 目录：`E:\Workteree\SENKIRO-evidence\2026-12-23\p4-hub-hakata\`
- **3D 首页图**：`E:\Workteree\SENKIRO-evidence\2026-12-23\p4-hub-hakata\01-3d-home-light.png`

**看图后的改动**

1. 博多口广场的板原先太大，盖住了西侧地下几层。缩小约三成并把几个出口移近，现在地下各层都能看清。
2. 中文「中2阶」读不通，改为「中 2 层」。

1F 的 3D 单层视图里，博多口广场上出口很多，标签放不下时会自动收起几个（例如西17、西22）；平面图和「本层地点」列表里都在。

### 未确认事项

共 19 条，逐条写在 `src/hakata/unconfirmed.ts`。影响较大的：

- **JR 九州的图没有重新打开**：网站对本次请求返回 403，没有绕过。JR 九州的事实取自同一天的来源调研（`research/hubs-tier0.md` §4）。与 JR 西日本图不同之处以后者为准。
- **7・8 番线直通 IC 检票口**：两份资料都提到它，但没有写在哪一层，JR 西日本图也没画。没有建模。
- **通往商场的 5 个检票口**（アミュプラザ口、阪急百貨店口、東急ハンズ口、マイング口、博多シティ3階改札口）：检票口已建，商场内部到地面的路线没有图可依据，止于检票口外。
- **两处站前广场是否平坦**：地铁图把广场和 JR 中央大厅画成一个面，但没有来源写明无台阶。经过这里的路线在界面上标「无台阶未核实」，JR 与七隈线之间的只走电梯路线属于这一类。
- **ひかり広場的第二台电梯**：图上画了，没有编号和停靠层，没有建模。
- **地铁图没有日期**；四条地铁番线的站台门没有启用日期，记 `null`。
- **站台门**：新干线站台只查到「安全柵」（2007 年 12 月起），没有登记为站台门。所有门的位置都没有来源，`doorSyncAllowed` 为 `false`。

**与来源调研不一致的一处**：调研写在来线上空的复合大楼「以 2028 年末竣工为目标」。维基百科现记载 JR 九州已在 2025-09-26 取消该项目。模型没有画它，已写进排除清单。

2026 年的检票口与通道变更搜过一次，没有找到启用或封闭公告；这不能当作「确认没有」。

### 附加任务

**时限**：难波、三宫、京都、横滨的穷举用例各加 `60_000`，断言没有改。

**公共目录** `src/hub-kit/`：

| 文件 | 内容 |
| --- | --- |
| `parts.ts` | 三份工具里重复的部分，合并为一份：名称、矩形切割、落脚点、步行连接、楼梯组、电梯 |
| `hub-builder.ts` | 原 `nagoya/hub-builder.ts`，名古屋、札幌、品川、博多使用 |
| `hub-model.ts` | 原 `namba/hub-model.ts`，难波、三宫使用 |

- `tokyo/model.ts` 剩下的是东京专用内容（线路 ID、JR 东日本的站台门来源、按车站传入的付费区），不是通用工具，所以留在原处，没有改成一行转出。
- `nagoya/hub-builder.ts` 与 `namba/hub-model.ts` 各留一行 `export *`，涩谷、池袋合入后可以删。
- **数据相同的证明**：把每座枢纽的两个导出按原字段顺序写成 JSON，移动前后逐字节比较。先比本分支移动前后的 10 座枢纽（含博多），合入品川后再与集成分支 `88c8361` 比较 10 座既有枢纽（含品川），全部一致。

## 3. Verification Results (Real Runs Only)

在合入 `integration/phase-4`（`88c8361`）之后的 `b646b45` 上运行，之后只增加了本报告。

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `pnpm check` | `0` | 27 个任务成功，没有使用缓存 |
| `vitest run`（`@senkiro/data-stations` 全部 11 个文件，分两组并行） | `0`、`0` | 48 + 75 = 123 项通过，其中博多 13 项 |
| `pnpm build` | `0` | 构建任务 27 successful, 27 total |
| 预览截图脚本（仓外） | `0` | 32 张，页面报错 0 |
| 数据对比脚本（仓外） | `0` | 10 座既有枢纽逐字节一致 |

第一次截图时脚本在写汇总文件前被时限截断，改数据后完整重拍了一遍，目录里是重拍的结果。

集成树上的 `pnpm check`、`pnpm test`、`pnpm build` 在合入后运行，结果写在回交消息里。`pnpm test:e2e` 没有运行，派单未要求。

## 4. Contract Requests

横滨、难波・三宫、名古屋・札幌三份报告 §4 已列的缺口不重复。新增：

1. **单条番线的尽头**：`terminus` 只能写在整座站台上。博多 8 番线和 11 番线是尽头线，同岛的 7、12 番线不是，目前只能写在备注里，3D 不会画车挡。
2. **单向设施**：`bank` 现在可以给单台设备写运行方向（公共目录合并后三套工具都支持）。博多暂未使用，ひかり広場只上行的扶梯写在备注里。
3. **商场一侧的检票口**：没有字段表示「出去之后是商场，离开商场的路线不在模型内」，目前靠 `manager: 'commercial'` 和备注说明。
4. **横滨与京都的工具**：`yokohama/model.ts`、`kyoto/model.ts` 与 `hub-kit/parts.ts` 也有重复，不在本单范围，没有动。
5. **登记点**：博多还没有接进网页应用，需要改的文件与横滨报告 §4 相同。

## 5. Open-Source & Honesty Self-Check

- [x] 没有密钥、令牌、`.env` 或 `data/raw/`
- [x] 没有编造的车站、票价或时刻信息；未知用 `null`
- [x] 官方构内图只用来核对事实，没有描摹或入库；没有商标图形
- [x] 坐标是示意，数据、楼层备注和界面说明都写明
- [x] 没有核实的中文名保留日语原文（如アミュプラザ口、新幹線中央口）
- [x] JR 线路颜色没有来源，统一用公司色，代码注释里写明
- [x] 没有注册账号，没有使用 ODPT 数据，没有绕过 403
- [x] 无合成票证数据

## 6. 来源

用途与条款网址写在 `src/hakata/sources.ts`。

| 来源 | 许可 |
| --- | --- |
| [国土交通省　国土数値情報（鉄道データ）N02 2025年度版](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html) | CC BY 4.0 |
| [JR西日本　博多駅 構内図](https://eki.jr-odekake.net/premises?id=0910127)（2025-09-18） | 未找到全站条款页；只读事实 |
| [JR西日本　博多駅 バリアフリー情報](https://eki.jr-odekake.net/barrierfree?id=0910127) | 未找到全站条款页；只读事实 |
| [JR九州　博多駅 構内図](https://www.jrkyushu.co.jp/railway/station/1191771_1601.html)（2024 年 10 月，经来源调研读取） | 未找到全站条款页；只读事实 |
| [福岡市交通局　博多駅 構内図・階層図](https://subway.city.fukuoka.lg.jp/eki/stations/hakata.php) | 保留权利；只读事实 |
| [福冈市交通局　地铁路线图（简体中文）](https://subway.city.fukuoka.lg.jp/cha/route/) | 保留权利；只读事实 |
| [Fukuoka City Transportation Bureau　Route map (English)](https://subway.city.fukuoka.lg.jp/eng/route/) | 保留权利；只读事实 |
| [交通エコロジー・モビリティ財団　らくらくおでかけネット 博多駅](https://www.ecomo-rakuraku.jp/ja/station/博多/) | 禁止复制与商用；只读事实 |
| [ウィキペディア日本語版　博多駅](https://ja.wikipedia.org/wiki/博多駅) | CC BY-SA 4.0 |
