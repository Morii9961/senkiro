# Dispatch Report — P1-S4 三枢纽站内事实核查、站台命名统一与 3D/2D 收尾打磨

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p1-station-polish`
- **Base Commit**: `d48eb36`（`integration/phase-1`）
- **Head Commit**: 本报告所在提交（代码最后一笔为 `0635203`）
- **Model Used**: Claude Opus 5.5（Claude Code）
- **范围**: `[REP-01]` 京都事实核查（M1）、梅田与新宿站台命名套用 R1 模板（M2）、枢纽专用逻辑迁入 `presentation.ts`（M3）、楼层胶囊与标签打磨及三站复拍（M4）。

## 1. Owned Paths Check

- 改动全部落在 `packages/data-stations/**`、`packages/station-3d/**` 与本报告内：`YES`
- 未改 `apps/web/**`、`packages/contracts/**`、`packages/data-kansai/**`、根 `package.json`、`pnpm-lock.yaml`；未新增依赖。
- 未改任何 `SkId`；两个包的公开导出名、`<StationExplorer />` props、`apps/web` 用到的 `data-*` 属性与 ARIA 名称均未改。
- 截图只在 Git 忽略的 `artifacts/p1-s4-shots/`；`git ls-files | grep .png` 为 0，`git status --short` 干净。

<details>
<summary><code>git diff --name-only d48eb36...HEAD</code></summary>

```text
docs/dispatch/reports/p1-s4-station-polish.md
packages/data-stations/src/kyoto/jr-central.ts
packages/data-stations/src/kyoto/jr-west.ts
packages/data-stations/src/kyoto/model.ts
packages/data-stations/src/kyoto/sources.ts
packages/data-stations/src/kyoto/subway.ts
packages/data-stations/src/shinjuku-places.ts
packages/data-stations/src/umeda.ts
packages/data-stations/tests/kyoto.test.ts
packages/data-stations/tests/platform-names.test.ts
packages/station-3d/scripts/shots.mjs
packages/station-3d/src/scene/floorColumn.ts
packages/station-3d/src/scene/labelModel.ts
packages/station-3d/src/scene/labels.ts
packages/station-3d/src/scene/presentation.ts
packages/station-3d/src/ui/RoutePanel.tsx
packages/station-3d/src/ui/RoutePicker.tsx
packages/station-3d/src/ui/StationExplorer.module.css
packages/station-3d/src/ui/StationExplorer.tsx
packages/station-3d/tests/floor-column.test.ts
packages/station-3d/tests/labels.test.ts
packages/station-3d/tests/presentation.test.tsx
```

</details>

## 2. Milestones Completed

| 里程碑 | 状态 | 提交 | 包级检查 |
| --- | --- | --- | --- |
| M1 京都事实核查 | 完成 | `cd2b767` | `data-stations` check / build / test：17 项通过；`station-3d` test 121 项通过 |
| M2 梅田、新宿站台命名 | 完成 | `f351b3e` | `data-stations` 23 项通过；`station-3d` 121 项通过 |
| M3 枢纽逻辑迁入 `presentation.ts` | 完成 | `d3a0607` | `station-3d` check / build / test：128 项通过 |
| M4 3D/2D 打磨与三站复拍 | 完成 | `0635203` | 全仓 check / build / test 与 E2E 见 §3 |
| M5 交接报告 | 完成 | 本提交 | — |

### M1 京都铁路事实核查

**做法**：逐条对照各社官方页面与官方 PDF。JR 西日本构内图 PDF（2026-01-31）、京都市交通局 K11 构内图 PDF（2026-08-07）、近铁「段差なく乗換可能なルート」PDF（2026-01-20）和 JR 东海两份新闻稿 PDF 都由抓取工具存到本地后用视觉读取，只核对事实，没有描图，也没有复制图片或大段原文。核对深度一栏中：「全文」指页面或 PDF 整份读过，「图面」指在构内图上读到对应的标注或符号，「摘要」指只读到维基百科的模型摘要，不作为唯一依据。

**修正与降级**（ID 均未改，未删任何地点）：

1. **新干线站台门来源张冠李戴，已修正**。`000028623.pdf` 实为 2015-12-02 京都全站台完工通知，写明 12 番线 2015-01-15、11 番线 2015-03-20 投用，13、14 番只有预定日期。`000036207.pdf` 实为 2018-01-25 新横滨通知，附表列出京都 11–14 番全部已设。12 番的日期原先挂在后者名下，现已改挂到前者。13、14 番的 `since` 仍为 `null`，只有预定日，实际投用日未核实。两条 `SourceRecord` 的标题、日期与说明已按原件改正。
2. **地铁站台扶梯方向，已修正**。K11 构内图上 4 组「楼梯＋扶梯」的扶梯全部标注为上行（站台→站厅），4 条扶梯连接改为 `direction: 'forward'`。数量与原数据一致。另：市交通局文字页（2014 年页，信息截至 2021-04-01）写的是「扶梯 1 座」，与 2026 年图不符，以较新的图为准。
3. **JR 地下东口付费通道，部分降级为 `connection: 'inferred'`**（12 条，每条带 `provenance.note`）。JR 西日本构内图只画出以下几条：地下东口付费通道有楼梯通往 0 番，有上行扶梯通往 2F 新干线东换乘口，有扶梯和楼梯通往 1F 八条东口付费厅。图上看不到下列连接：到 2·3、4·5、6·7 番的直达梯道，三条「另一侧楼梯」，以及到 0、2·3、4·5、10 番的扶梯。到 8·9、10 番的那几条，图上画的是先到八条东口付费厅，而不是直上站台。这些连接都降为推定，没有删除。
4. **八条东口营业时间 `06:50–23:00`**：构内图注记一致，保留。

**降级的影响**：常规与无台阶两种模式的 552/552 全对穷举仍然通过。路由默认 `allowInferred = true`；被降级的都是楼梯和扶梯，无台阶路线本来就不经过它们。「仅用已核实无台阶连接」的 506/506 测试也仍然通过。没有为测试补造任何连接。

**核查表**

| 事实 | 数据中的值 | 来源 URL | 核对深度 | 结论 |
| --- | --- | --- | --- | --- |
| JR 西番线集合 | 0、2–10、30–34 | https://eki.jr-odekake.net/premises?id=0610116 | 全文 | 一致 |
| 0 番停靠 | 琵琶湖线、湖西线、雷鸟 | 同上 | 全文 | 一致（官方另列草津线、Hida，数据为子集，未补） |
| 2·3 番 | 琵琶湖线、湖西线 | 同上 | 全文 | 一致 |
| 4·5 番 | JR 京都线往大阪方向 | 同上 | 全文 | 一致 |
| 6·7 番 | JR 京都线、Haruka | 同上 | 全文 | 一致（官方另列黑潮、Super Hakuto，数据为子集） |
| 8·9·10 番 | 奈良线 | 同上 | 全文 | 一致 |
| 30 番 | Haruka、山阴特急 | 同上 | 全文 | 一致 |
| 31 番 | 嵯峨野线、山阴特急 | 同上 | 全文 | 一致 |
| 32·33 番 | 嵯峨野线 | 同上 | 全文 | 一致 |
| 34 番仅下车 | `services: []`，名称带（仅下车） | 同上 | 全文 | 一致 |
| 30–34 在 0 番西端同层（1F） | 嵯峨野连接区平接 | JR 西构内图 PDF（premises 页内链接） | 图面 | 一致 |
| `terminus`：10 番 x-，30–34 x+ | — | 同上 | 图面 | 一致（方向只能从图上推断，9 番单独头端仍按 S3 记入 `unconfirmed.ts`） |
| 中央口闸 1F | 1F | https://eki.jr-odekake.net/barrierfree?id=0610116 | 全文 | 一致 |
| 西口闸 2F | 2F | 同上 | 全文 | 一致 |
| 地下东口闸 | B1F（构内图标 B2F） | 同上 + 构内图 PDF | 全文 + 图面 | 一致（两份官方资料楼层标号不同，层级注记保留） |
| 八条东口闸 1F，6:50–23:00 | 1F，`hoursNote` | 构内图 PDF | 图面 | 一致 |
| 西跨线桥各岛电梯、上下行扶梯与楼梯 | 每岛电梯＋楼梯＋扶梯 | 无障碍页（改札内表：0、2–14、30–33 番均有电梯及上下行扶梯） | 全文 | 一致 |
| 地下东口→0 番楼梯 | stairs | 构内图 PDF（编号 13） | 图面 | 一致 |
| 地下东口→0、2·3、4·5、10 番扶梯 | escalator | 构内图 PDF | 图面（未见） | **降级为未核实（inferred）** |
| 地下东口→2·3、4·5、6·7 番楼梯及三条「另一侧楼梯」 | stairs | 构内图 PDF | 图面（未见） | **降级为未核实（inferred）** |
| 地下东口→8·9、10 番 | stairs / escalator | 构内图 PDF（编号 17、18 通往 1F 八条东口付费厅） | 图面 | **降级为未核实（inferred）**，实际路径经八条东口厅 |
| 地下东口→2F 东换乘口扶梯 | escalator | 构内图 PDF（编号 7） | 图面 | 一致 |
| 10 番→东换乘口楼梯 | stairs | 构内图 PDF（八条口侧「2F へ」楼梯） | 图面 | 一致 |
| 新干线 11·12 往东京，13·14 往新大阪 | — | 维基百科逐字句 + JR 西构内图「东京方面／博多方面」 | 全文 + 图面 | 一致 |
| 新干线站台在 3F，中央口与两处换乘口在 2F，八条口与八条东口在 1F | — | JR 西构内图 PDF | 图面 | 一致 |
| 11·12 番电梯由 1F 八条口直达 3F | elevator，`declaredSpan` | https://www2.city.kyoto.lg.jp/tokei/trafficpolicy/barrier/basic/kyoto/text/text06.html | 全文（编码乱码，倾向一致） | 一致（沿用 S3） |
| 11 番站台门 2015-03-20 | `since` | https://jr-central.co.jp/news/release/_pdf/000028623.pdf | 全文 | 一致 |
| 12 番站台门 2015-01-15 | `since` | 同上 | 全文 | **已修正**（来源改挂此件） |
| 13·14 番站台门 | installed，`since: null` | 同上 + https://jr-central.co.jp/news/release/_pdf/000036207.pdf | 全文 | 一致（`since` 维持 null，只有预定日） |
| JR 西 2 番门 2022-03-06、5 番门 2022-10-19 | `since` | 两份 JR 西 PDF（S3 已核）+ 维基逐字句 | 摘要 + S3 | 一致 |
| JR 西 3·4 番门 installed | `since: null` | `251010_00_press_homesaku_kaishi.pdf`、`260624_press_tetsudoubarrier-free.pdf` | 沿用 S3，本轮未重读 | 未变 |
| 近铁 4 线头端，站台与闸同在 2F，车挡在东端（x+） | — | 近铁 PDF https://www.kintetsu.co.jp/station/station_info/pdf/Kyoto_BF_01.pdf | 图面 | 一致 |
| 近铁检票口名为「近鉄改札口」，到新干线中央口约 10 m 平路 | gate stepFree true | 同上 + https://www.kintetsu.co.jp/soukatsu/kounai/kyoto.html | 全文 + 图面 | 一致 |
| 近铁有无直通 JR 的换乘闸 | 无 | 同上；维基逐字记载 1997 年分离 | 全文 | 一致 |
| 近铁各番线与「降车ホーム」的对应 | 4 个单线站台，均有往奈良的服务 | 近铁 PDF 图上有「降車ホーム」字样 | 图面 | **未能核实**：降车站台是哪一条看不出，数据未改，列为未核实 |
| 地铁 1 番往竹田、奈良，2 番往国际会馆，岛式 1 面 2 线 | — | https://www2.city.kyoto.lg.jp/kotsu/tikadia/hyperdia/menu0221.htm | 全文 | 一致 |
| 地铁 4 处检票口（北、中央1、中央2、南） | 4 gates | https://www.city.kyoto.lg.jp/kotsu/page/0000009812.html | 全文 | 一致 |
| 站台电梯在中央1与南检票口一侧 | elevator ×2 | 同上 + K11 构内图 PDF | 全文 + 图面 | 一致 |
| 4 座站台扶梯，均为上行 | 4 escalators | K11 构内图 PDF https://www2.city.kyoto.lg.jp/kotsu/tikadia/img/map/sta/pdf/k11map.pdf | 图面 | **已修正**（改为 `forward`） |
| 5 番出入口电梯、八条口连络通道电梯、Porta 电梯 | elevator | 0000009812 页 | 全文 | 一致 |
| 地铁站台门 2015-12-12 投用 | `since` | https://www.city.kyoto.lg.jp/kotsu/page/0000219240.html；https://www.city.kyoto.lg.jp/kotsu/page/0000204846.html | 全文 | 一致 |
| JR 地下东口开在 Kotochika 一侧（与地铁闸外相邻） | gate 自 kotochika | K11 构内图 PDF（「JR 改札口（地下东口）」） | 图面 | 一致 |

`distanceMeters`、`durationMinutes` 保持 `null`。新增测试 `keeps the P1-S4 re-check outcome…` 固定了上述降级集合、扶梯方向、营业时间注记和站台门来源。

### M2 站台命名（R1 模板）

- **规则**：番线照印。连续 3 个及以上写「1–4」，两个写「1·2」，日文用「・」。合并编号（如 `3・4`）先拆开再去重。线路信息不写进站台名，不用「在来线」「conventional」等行业用语，仅下车站台加括注。前缀用各社乘客案内的惯用叫法。同一枢纽里会撞名的站（新宿三丁目、新宿西口），在前缀前加站名。
- **测试**：新增 `tests/platform-names.test.ts`。三站共 67 个站台的三语名称都匹配模板正则（番线标签由 `tracks` 计算），同一车站只用一个前缀（新宿三丁目的东京地铁站允许两个：丸之内线、副都心线），三语各自唯一，且名称里不出现「在来」「conventional」「号線」「番線ホーム」「中2F」。既有三语唯一性和穷举测试仍然通过。`git diff` 中只有 `names` 改动，没有 ID 变化。
- **取舍**：阪急的乘客案内写「1号線」，这里按 R1 统一写成「1番のりば」（番号本身照印）。如需保留「号線」，只要改前缀表和测试正则。各前缀的中文和英文译名都是通行译名（谷町线、四桥线、丸之内线、副都心线、大江户线、京王新线）；没有可靠译名的，本轮没有遇到。

| 地点 | 原名（ja / en / zh） | 新名（ja / en / zh） |
| --- | --- | --- |
| `umeda:jr-3-4` | 大阪 3・4番のりば / Osaka platforms 3 / 4 / 大阪 3·4 号站台 | JR 3・4番のりば / JR Platforms 3·4 / JR 3·4 号站台 |
| `umeda:jr-1-2` | 大阪 1・2番のりば / Osaka platforms 1 / 2 / 大阪 1·2 号站台 | JR 1・2番のりば / JR Platforms 1·2 / JR 1·2 号站台 |
| `umeda:jr-5-6` | 大阪 5・6番のりば / Osaka platforms 5 / 6 / 大阪 5·6 号站台 | JR 5・6番のりば / JR Platforms 5·6 / JR 5·6 号站台 |
| `umeda:jr-7-8` | 大阪 7・8番のりば / Osaka platforms 7 / 8 / 大阪 7·8 号站台 | JR 7・8番のりば / JR Platforms 7·8 / JR 7·8 号站台 |
| `umeda:jr-9-10` | 大阪 9・10番のりば / Osaka platforms 9 / 10 / 大阪 9·10 号站台 | JR 9・10番のりば / JR Platforms 9·10 / JR 9·10 号站台 |
| `umeda:jr-11` | 大阪 11番のりば / Osaka platforms 11 / 大阪 11 号站台 | JR 11番のりば / JR Platform 11 / JR 11 号站台 |
| `umeda:jr-21-22` | うめきた 21・22番 / Umekita platforms 21 / 22 / 梅北 21·22 号站台 | JR 21・22番のりば / JR Platforms 21·22 / JR 21·22 号站台 |
| `umeda:jr-23-24` | うめきた 23・24番 / Umekita platforms 23 / 24 / 梅北 23·24 号站台 | JR 23・24番のりば / JR Platforms 23·24 / JR 23·24 号站台 |
| `umeda:metro-1` | 御堂筋線 梅田 1番線 / Midosuji Line · Umeda platform 1 / 御堂筋线 梅田 1 号站台 | 御堂筋線 1番のりば / Midosuji Line Platform 1 / 御堂筋线 1 号站台 |
| `umeda:hk-1` | 阪急 1号線 / Hankyu track 1 / 阪急 1 号站台 | 阪急 1番のりば / Hankyu Platform 1 / 阪急 1 号站台 |
| `umeda:hk-2` | 阪急 2号線 / Hankyu track 2 / 阪急 2 号站台 | 阪急 2番のりば / Hankyu Platform 2 / 阪急 2 号站台 |
| `umeda:hk-3` | 阪急 3号線 / Hankyu track 3 / 阪急 3 号站台 | 阪急 3番のりば / Hankyu Platform 3 / 阪急 3 号站台 |
| `umeda:hk-4` | 阪急 4号線 / Hankyu track 4 / 阪急 4 号站台 | 阪急 4番のりば / Hankyu Platform 4 / 阪急 4 号站台 |
| `umeda:hk-5` | 阪急 5号線 / Hankyu track 5 / 阪急 5 号站台 | 阪急 5番のりば / Hankyu Platform 5 / 阪急 5 号站台 |
| `umeda:hk-6` | 阪急 6号線 / Hankyu track 6 / 阪急 6 号站台 | 阪急 6番のりば / Hankyu Platform 6 / 阪急 6 号站台 |
| `umeda:hk-7` | 阪急 7号線 / Hankyu track 7 / 阪急 7 号站台 | 阪急 7番のりば / Hankyu Platform 7 / 阪急 7 号站台 |
| `umeda:hk-8` | 阪急 8号線 / Hankyu track 8 / 阪急 8 号站台 | 阪急 8番のりば / Hankyu Platform 8 / 阪急 8 号站台 |
| `umeda:hk-9` | 阪急 9号線 / Hankyu track 9 / 阪急 9 号站台 | 阪急 9番のりば / Hankyu Platform 9 / 阪急 9 号站台 |
| `umeda:hs-1-2` | 阪神 1・2番のりば / Hanshin platforms 1・2 / 阪神 1·2 号站台 | 阪神 1・2番のりば / Hanshin Platforms 1·2 / 阪神 1·2 号站台 |
| `umeda:hs-3-4` | 阪神 3・4番のりば / Hanshin platforms 3・4 / 阪神 3·4 号站台 | 阪神 3・4番のりば / Hanshin Platforms 3·4 / 阪神 3·4 号站台 |
| `umeda:higashi-2` | 東梅田 2番線 / Higashi-Umeda platform 2 / 东梅田 2 号站台 | 谷町線 2番のりば / Tanimachi Line Platform 2 / 谷町线 2 号站台 |
| `umeda:higashi-1` | 東梅田 1番線 / Higashi-Umeda platform 1 / 东梅田 1 号站台 | 谷町線 1番のりば / Tanimachi Line Platform 1 / 谷町线 1 号站台 |
| `umeda:kita-1-2` | 北新地 1・2番線 / Kitashinchi platforms 1 / 2 / 北新地 1·2 号站台 | JR東西線 1・2番のりば / JR Tozai Line Platforms 1·2 / JR东西线 1·2 号站台 |
| `umeda:nishi-1-2` | 西梅田 1・2番線 / Nishi-Umeda platforms 1 / 2 / 西梅田 1·2 号站台 | 四つ橋線 1・2番のりば / Yotsubashi Line Platforms 1·2 / 四桥线 1·2 号站台 |
| `shinjuku:jr-east-shinjuku-1-2` | 1・2番線ホーム / Platforms 1–2 / 1·2号站台 | JR 1・2番のりば / JR Platforms 1·2 / JR 1·2 号站台 |
| `shinjuku:jr-east-shinjuku-3-4` | 3・4番線ホーム / Platforms 3–4 / 3·4号站台 | JR 3・4番のりば / JR Platforms 3·4 / JR 3·4 号站台 |
| `shinjuku:jr-east-shinjuku-5-6` | 5・6番線ホーム / Platforms 5–6 / 5·6号站台 | JR 5・6番のりば / JR Platforms 5·6 / JR 5·6 号站台 |
| `shinjuku:jr-east-shinjuku-7-8` | 7・8番線ホーム / Platforms 7–8 / 7·8号站台 | JR 7・8番のりば / JR Platforms 7·8 / JR 7·8 号站台 |
| `shinjuku:jr-east-shinjuku-9-10` | 9・10番線ホーム / Platforms 9–10 / 9·10号站台 | JR 9・10番のりば / JR Platforms 9·10 / JR 9·10 号站台 |
| `shinjuku:jr-east-shinjuku-11-12` | 11・12番線ホーム / Platforms 11–12 / 11·12号站台 | JR 11・12番のりば / JR Platforms 11·12 / JR 11·12 号站台 |
| `shinjuku:jr-east-shinjuku-13-14` | 13・14番線ホーム / Platforms 13–14 / 13·14号站台 | JR 13・14番のりば / JR Platforms 13·14 / JR 13·14 号站台 |
| `shinjuku:jr-east-shinjuku-15-16` | 15・16番線ホーム / Platforms 15–16 / 15·16号站台 | JR 15・16番のりば / JR Platforms 15·16 / JR 15·16 号站台 |
| `shinjuku:keio-shinjuku-1-2` | 1・2番線ホーム / Platforms 1–2 / 1·2号站台 | 京王 1・2番のりば / Keio Platforms 1·2 / 京王 1·2 号站台 |
| `shinjuku:keio-shinjuku-3` | 3番線ホーム / Platform 3 / 3号站台 | 京王 3番のりば / Keio Platform 3 / 京王 3 号站台 |
| `shinjuku:keio-shinjuku-alighting` | 降車専用ホーム（2・3番線） / Alighting-only platform (tracks 2–3) / 下车专用站台（2·3号线） | 京王 2・3番のりば（降車専用） / Keio Platforms 2·3 (arrivals only) / 京王 2·3 号站台（仅下车） |
| `shinjuku:odakyu-shinjuku-2-3` | 2・3番ホーム / Platforms 2–3 / 2·3号站台 | 小田急 2・3番のりば / Odakyu Platforms 2·3 / 小田急 2·3 号站台 |
| `shinjuku:odakyu-shinjuku-4-5` | 4・5番ホーム / Platforms 4–5 / 4·5号站台 | 小田急 4・5番のりば / Odakyu Platforms 4·5 / 小田急 4·5 号站台 |
| `shinjuku:odakyu-shinjuku-6` | 6番ホーム（降車ホーム） / Platform 6 (alighting only) / 6号站台（下车专用） | 小田急 6番のりば（降車専用） / Odakyu Platform 6 (arrivals only) / 小田急 6 号站台（仅下车） |
| `shinjuku:odakyu-shinjuku-7` | 7番ホーム（降車ホーム） / Platform 7 (alighting only) / 7号站台（下车专用） | 小田急 7番のりば（降車専用） / Odakyu Platform 7 (arrivals only) / 小田急 7 号站台（仅下车） |
| `shinjuku:odakyu-shinjuku-8-9` | 8・9番ホーム / Platforms 8–9 / 8·9号站台 | 小田急 8・9番のりば / Odakyu Platforms 8·9 / 小田急 8·9 号站台 |
| `shinjuku:odakyu-shinjuku-10` | 10番ホーム（降車ホーム） / Platform 10 (alighting only) / 10号站台（下车专用） | 小田急 10番のりば（降車専用） / Odakyu Platform 10 (arrivals only) / 小田急 10 号站台（仅下车） |
| `shinjuku:keio-new-line-shinjuku-4-5` | 4・5番線ホーム / Platforms 4–5 / 4·5号站台 | 京王新線 4・5番のりば / Keio New Line Platforms 4·5 / 京王新线 4·5 号站台 |
| `shinjuku:toei-oedo-shinjuku-6-7` | 6・7番線ホーム / Platforms 6–7 / 6·7号站台 | 都営大江戸線 6・7番のりば / Toei Oedo Line Platforms 6·7 / 都营大江户线 6·7 号站台 |
| `shinjuku:tokyo-metro-shinjuku-1-2` | 1・2番線ホーム / Platforms 1–2 / 1·2号站台 | 東京メトロ丸ノ内線 1・2番のりば / Tokyo Metro Marunouchi Line Platforms 1·2 / 东京地铁丸之内线 1·2 号站台 |
| `shinjuku:seibu-shinjuku-1` | 1番ホーム / Platform 1 / 1号站台 | 西武 1番のりば / Seibu Platform 1 / 西武 1 号站台 |
| `shinjuku:seibu-shinjuku-2-3` | 2・3番ホーム / Platforms 2–3 / 2·3号站台 | 西武 2・3番のりば / Seibu Platforms 2·3 / 西武 2·3 号站台 |
| `shinjuku:tokyo-metro-shinjuku-sanchome-1-2` | 新宿三丁目駅 1・2番線ホーム / Shinjuku-sanchome platforms 1–2 / 新宿三丁目站 1·2号站台 | 新宿三丁目 丸ノ内線 1・2番のりば / Shinjuku-sanchome Marunouchi Line Platforms 1·2 / 新宿三丁目 丸之内线 1·2 号站台 |
| `shinjuku:tokyo-metro-shinjuku-sanchome-3-4` | 新宿三丁目駅 3・4番線ホーム / Shinjuku-sanchome platforms 3–4 / 新宿三丁目站 3·4号站台 | 新宿三丁目 副都心線 3・4番のりば / Shinjuku-sanchome Fukutoshin Line Platforms 3·4 / 新宿三丁目 副都心线 3·4 号站台 |
| `shinjuku:toei-shinjuku-sanchome-1-2` | 新宿三丁目駅 1・2番線ホーム / Shinjuku-sanchome platforms 1–2 / 新宿三丁目站 1·2号站台 | 新宿三丁目 都営新宿線 1・2番のりば / Shinjuku-sanchome Toei Shinjuku Line Platforms 1·2 / 新宿三丁目 都营新宿线 1·2 号站台 |
| `shinjuku:toei-shinjuku-nishiguchi-1-2` | 新宿西口駅 1・2番線ホーム / Shinjuku-nishiguchi platforms 1–2 / 新宿西口站 1·2号站台 | 新宿西口 大江戸線 1・2番のりば / Shinjuku-nishiguchi Oedo Line Platforms 1·2 / 新宿西口 大江户线 1·2 号站台 |

### M3 枢纽专用逻辑迁入 `presentation.ts`

- `StationPresentation` 新增三个开关：`localizedFloorNames`（楼层名取自 level 数据）、`detailsOnSelect`（选中设施时展开导视并切到详情页签）、`compactFloors`（楼层用紧凑菜单）。三个开关都只对京都打开，默认关闭。
- 新增纯函数 `floorDisplayName(dataset, ordinal, locale)`。`StationExplorer.tsx` 里的 `isKyoto` 分支删除，组件中不再出现任何具体枢纽 ID。新增测试扫描 `src/ui/` 的 4 个组件，确认不含 `sk:complex:`。
- **证明行为一致**：`tests/presentation.test.tsx` 内嵌迁移前的楼层名规则 `legacyFloorName`，三站逐层、三语与新函数逐一相等。渲染测试断言 `data-compact-floors` 只在京都出现，点选平面图地点后只有京都切到详情页签。我把这组渲染测试放到迁移前的 `StationExplorer.tsx` 和 `presentation.ts` 上跑过：三站行为断言全部通过；唯一失败的是「UI 不含枢纽 ID」这一条，正是本次要消除的旧状态。
- 新宿分层展开层距 `explode.step: 6` 未改。

### M4 3D/2D 收尾打磨

| # | 问题 | 原因 | 修复 |
| --- | --- | --- | --- |
| 1 | 新宿首屏与展开态的楼层胶囊引线横穿模型 | `floorColumn()` 把所有胶囊锁在左侧一列，锚到各层最左角；新宿 4F、3F 在模型右侧，引线约 450 px | 重写 `floorColumn()`：胶囊仍自上而下严格按楼层排序、互不重叠；每个胶囊在本层楼板外缘（凸包角点，以及确实落在楼板边上的边中点）附近找位置。代价函数排除「压住其他楼层」，并惩罚引线长度、超过 80 px 的部分、压在楼板上的长度、与其他引线缠绕，以及把后续楼层挤离本层的程度。模型铺满画面（近景）时，允许胶囊直接落在本层楼板端头，不画引线。左侧列只作兜底。引线没有删除 |
| 2 | 新宿顶部按钮有 B5F、B7F，首屏胶囊只到 B4F | 两层并非被遮挡，而是标签名额：新宿首屏 ≤ 18，10 个站名占满后只剩 8 个楼层名额，面积最小的 B5F、B7F 被丢掉 | 楼层胶囊视为模型的楼层轴，不再占用站名名额，每层都列出。其他标签的名额 = max(站名数, 原上限 − 楼层数)，所以京都、梅田首屏的标签集合与改前相同。截图工装的 M4 改为分开计数（`labels` / `floorBadges` / `total`），见 §6 |
| 3 | 京都「京都站（东海道新干线）」站名与下方线路胶囊轻微重叠 | 站名行实际 17 px 高、胶囊只隔 2 px；该胶囊文字「东海道新干线」与站名括注重复 | 线路胶囊的文字已经包含在站名里时不再显示；站名行改为块级、行高 18 px，胶囊上边距 3 px |
| 4 | 京都 1F 与 B1F 胶囊几乎重合 | 同 #1，B1F 被压在 1F 正下方，两条引线几乎重合 | 新布局下 1F 贴在 1F 西端，B1F 贴在地下 B1F 楼板旁，相距约 120 px；引线间距 < 8 px 计为缠绕并加罚 |
| 5 | （复拍中发现）英文路线面板与起终点下拉显示「中2F」 | `RoutePanel`、`RoutePicker` 直接用 `level.label` | 改用与楼层按钮相同的 `floorLabel(levels, ordinal, locale)`，英文显示「M2F」，中文显示「2 层夹层」；新增回归测试 |
| 6 | （复拍中发现）梅田 B1F 单层图胶囊悬在两块楼板之间的空白处 | 凸包边中点落在碎片楼层的空隙上 | 只取落在本层楼板边上的边中点（距楼板边 < 1.5 px） |

测试：`tests/floor-column.test.ts` 改写。三站在展开和叠放两种状态下：每层都有胶囊，数量等于不同 ordinal 数；严格按楼层排序、不重叠；没有胶囊压住其他楼层；引线不缠绕；展开态引线 ≤ 60 px，叠放态 ≤ 120 px。压在楼板上的长度，京都 ≤ 40 px，梅田、新宿 ≤ 6 px（只是角点擦边）。另有合成用例，证明胶囊会贴在远离左侧的楼层旁，而不是拉一条长引线。`labels.test.ts` 新增一条测试，确认站名下不再出现重复的线路胶囊。

**截图**：同一工装、同一参数拍摄（`pnpm --filter @senkiro/station-3d shots -- --hub=all --dir=p1-s4-shots --tag <tag>`，`SENKIRO_PREVIEW_PORT=27541`）。工装新增 `--dir=` 参数，默认值仍为 `p1-s3-shots`。

| 轮次 | 目录 | 结果 | 发现并处理的问题 |
| --- | --- | --- | --- |
| 改前 | `m4-before/` | 61 张，0 项失败（`--no-fail`） | 复现主控指出的四个问题 |
| 1 | `m4-try1/` | 61 张，新宿 M4 两项失败 | 列出全部楼层后新宿首屏标签总数为 20 → 改为楼层轴单独计数 |
| 2 | `m4-try2/` | 61 张，0 失败 | 京都近景 B2F 引线横穿约 440 px → 允许胶囊落在本层楼板端头 |
| 3 | `m4-try3/` | 61 张，0 失败 | 近景 B2F 仍有一条长引线（跨空白处）→ 超过 80 px 的部分加倍计价 |
| 4 | `m4-try4/` | 61 张，0 失败 | 梅田 B1F 胶囊悬空、英文路线面板出现「中2F」→ 修复 #5、#6 |
| 最终 | `m4-after/` | **61 张，0 项失败** | — |

**主控点名的同机位前后对照**（改前 `m4-before/`，改后 `m4-after/`，文件名相同）：

- `shinjuku-dark-3d-home.png`：改前 8 个胶囊排在左列，4F、3F、B3F、B4F 的引线横穿模型；改后 10 个胶囊都在本层旁边，B5F、B7F 出现。B7F 的引线沿模型右缘下行约 110 px，没有压住模型（叠放态下深层楼层被上层挤到下方）。
- `shinjuku-dark-3d-exploded.png`：改后每层胶囊都贴在本层西端或外缘，引线约 6–20 px。
- `kyoto-dark-3d-home.png`：东海道新干线站名下的重复胶囊去掉，不再重叠；1F 与 B1F 胶囊明显分开。

**首屏指标（深色）**

| 车站 | M1 宽 × 高 | M2 L* 中位 / 5% | 标签（改前 → 改后） | M5 标签面积 | M9 |
| --- | --- | --- | --- | --- | --- |
| 京都 | 87.4% × 57.0%（不变） | 78 / 41（不变） | 12（含 5 楼层）→ 站名等 7 + 楼层 5 = 12 | 9.3% → 9.0% | 4 |
| 梅田 | 88.0% × 76.6%（不变） | 74 / 39（不变） | 16（含 6 楼层）→ 10 + 6 = 16 | 6.6% → 7.0% | 4 |
| 新宿 | 87.7% × 51.0%（不变） | 72 / 41（不变） | 18（含 8 楼层）→ 10 + 10 = 20 | 13.4% → 15.4% | 4 |

**审片清单（C1–C10，逐张）**：61 张最终图里，约 35 张是单独全尺寸打开看的：三站首屏（深、浅）、新宿展开与低角度展开、三站近景、京都和梅田的单层、路线、逐步、选中、嵌入 896 与 512、京都日文和英文首屏、来源弹窗、多张 2D。其余约 26 张用 3 × 3 缩略拼版过了一遍；这些图在前几轮已逐张看过，本轮的改动只影响楼层胶囊和路线面板文字。

- C1 构图、C2 材质：M1、M2 数值与改前一致，没有裁切，深色主题模型仍为浅色材质。
- C3 楼层可读：三站展开态各层楼板边缘可见；楼层胶囊齐全并与本层对齐（新宿由 8 个增至 10 个）。
- C4 标签：零重叠（M5）；引线不交叉、不穿过其他标签；首屏只有站名、线路胶囊、楼层胶囊和主出入口。
- C5 命名：三站站台名套用 R1；路线面板楼层名已本地化；没有行业用语。
- C6 禁令：没有幽灵实心板、悬空连线、整块涂色、扶梯箭头。
- C7 路线：连续、有白边与箭头、有「出发 / 到达」，逐步聚焦只显示两层，底部有步骤条（本轮未改）。
- C8 2D：M6、M7 为 0，图例、罗盘、番线胶囊、两句页脚都在（本轮未改 2D 代码）。
- C9 界面：M10、M11 通过，弹窗不透明、可滚动。
- C10 主题一致：M12 通过。

截图只存放在本机 `artifacts/p1-s4-shots/`，没有入库。主控复跑时请用同一命令。

## 3. Verification Results (Real Runs Only)

| 命令 | 实际结果 |
| --- | --- |
| `pnpm install --offline --frozen-lockfile` | 开工时退出 0 |
| `pnpm check` | 退出 0。Biome 检查 326 个文件，类型检查 10/10 任务 |
| `pnpm build` | 退出 0，10/10 任务 |
| `pnpm test --force` | 退出 0，17/17 任务，共 **503 项**：contracts 83、domain-core 47、local-db 29、fare-engine 45、data-pipeline 8、ui-kit 31、data-kansai 12、**station-3d 131**、**data-stations 23**、web 94 |
| `pnpm test:e2e` | 默认端口 27410 被另一会话的服务器占用，第一次没有启动（`already used`）。没有动那台服务器，改用配置支持的 `SENKIRO_E2E_PORT=27419` 复跑：**20/20 通过** |
| `shots --hub=all --dir=p1-s4-shots --tag m4-after` | 退出 0，61 张截图，0 项失败（Chrome，硬件 WebGL2） |
| 渲染行为测试回放到迁移前代码 | 三站行为断言通过；「UI 不含枢纽 ID」按预期失败（见 M3） |

## 4. Contract Requests (if any)

- 无。
- 后续可考虑：近铁降车站台、JR 9 番单独头端，都需要比站台更细的「股道级」字段（`terminus` 或「仅下车」标记放到 `PlatformTrack` 上）。本轮未动契约。

## 5. Open-Source & Honesty Self-Check

- [x] 未提交密钥、`.env`、`data/raw/`、运营商图片或截图。
- [x] 官方构内图只用于核对事实，没有描图，没有复制图片或大段原文。每条结论都写了来源 URL 与核对深度。
- [x] 找不到依据的降为 `connection: 'inferred'`（附 `provenance.note`），没有删除，也没有编造；`distanceMeters` / `durationMinutes` 保持 `null`。
- [x] 新增的胶囊布局只是画法，代码注释写明了规则；楼层、站台事实没有因版面改动。

## 6. 假设、取舍与未做事项

- **M4 指标口径（需主控确认）**：风格定稿 §8 要求「每层一个楼层胶囊」，同时规定新宿首屏标签 ≤ 18。新宿有 10 座车站、10 个楼层，两条规定不能同时满足。本轮把楼层胶囊算作楼层轴，不计入 M4 名额（工装仍记录 `total`，新宿为 20）。如主控坚持 ≤ 18 包含楼层，回退办法是在 `labels.ts` 恢复楼层名额上限、在 `shots.mjs` 恢复总数口径；那样 B5F、B7F 会再次缺席，需要在 UI 上另作说明。
- **叠放态的长引线**：新宿叠放首屏的 B7F（约 110 px），以及旋转后叠放态的 B4F–B7F（120–190 px），引线沿模型外侧下行、不压模型。原因是胶囊必须按楼层上下排序，深层楼层又被上层遮住。展开态没有这个问题。
- **京都 3F 引线擦边**：3F（新干线站台）在画面上被低楼层的投影四面包围，引线约 50 px，擦过下层楼板 16–40 px，测试已设上限。
- **事实层面未能核实**：近铁哪一面是降车站台；地下东口到 2–7 番是否另有直达梯道；新干线 13、14 番站台门实际投用日；JR 西 3·4 番站台门的投用日（沿用 S3）；JR 东海构内图（图片）与无障碍页（编码乱码）未能逐项读出，新干线楼层只依据 JR 西构内图上画出的新干线部分确认。
- **未补的数据**：0 番、6·7 番的部分特急和支线服务（草津线、Hida、黑潮、Super Hakuto）。官方列有，数据只是子集，本轮没有补，可在后续数据任务中加入。
- **梅田、新宿未做逐条事实核查**：本轮按派单只核查京都；梅田、新宿只做了命名。

## 7. Resume Instructions

不适用（`READY_FOR_MERGE`）。主控复跑：

```powershell
$env:SENKIRO_PREVIEW_PORT='27541'; node packages/station-3d/scripts/preview.mjs
```

```powershell
$env:SENKIRO_PREVIEW_PORT='27541'; pnpm --filter @senkiro/station-3d shots -- --hub=all --dir=p1-s4-shots --tag coord-check
```
