# Dispatch Report — P4-S6-D3 东京・大手町站内 3D 数据包

- **Status**: `READY_FOR_MERGE`
- **Branch**: `claude/p4-hub-tokyo-dc7c29`
- **Base Commit**: `e74c274`；完工前已并入 `integration/phase-4` 的 `53c9539`
- **Head Commit**: 本报告所在提交；最后一个代码提交为 `4c49c6b`
- **Model Used**: Claude Opus 5.6
- **资料查阅日**: 2026-12-23

## 1. Owned Paths Check

- 改动全部在 `ownedPaths` 内：`YES`。`pnpm-lock.yaml` 未改，没有新增依赖，没有图片或模型进 Git。
- `git diff --name-only integration/phase-4...HEAD`：

```text
docs/dispatch/reports/p4-hub-tokyo.md
packages/data-stations/package.json
packages/data-stations/src/index.ts
packages/data-stations/src/tokyo.ts
packages/data-stations/src/tokyo/index.ts
packages/data-stations/src/tokyo/jr-east.ts
packages/data-stations/src/tokyo/jr-shinkansen.ts
packages/data-stations/src/tokyo/jr-underground.ts
packages/data-stations/src/tokyo/levels.ts
packages/data-stations/src/tokyo/model.ts
packages/data-stations/src/tokyo/public.ts
packages/data-stations/src/tokyo/sources.ts
packages/data-stations/src/tokyo/subway.ts
packages/data-stations/src/tokyo/unconfirmed.ts
packages/data-stations/tests/tokyo.test.ts
```

登记行冲突只有 `packages/data-stations/package.json` 的 `description` 一处，两边枢纽名都保留。

## 2. Milestones Completed

- [x] M1 来源、楼层与全部站台：`367ef37`、`039bd6d`
- [x] M2 改札、垂直移动、通道与换乘：`ef2354f`
- [x] M3 全对寻路、无台阶路线与三维核看：`46cde2c`、`4c49c6b`

### 规模

| 项目 | 数量 |
| --- | --- |
| 地点 | 529：站台 21、大厅 51、通道 32、设施落脚点 401、出入口 24 |
| 连接 | 810：步行 468、检票口 37、换乘检票口 6、楼梯 123、扶梯 113、电梯 63 段 |
| 楼层 | 8：B5F、B4F、B3F、B2F、B1F、1F、M2F、2F |
| 运营商 / 车站实体 / 线路 / 来源 / 外链 | 4 / 5 / 22 / 12 / 5 |
| 推定连接 | 4；其余 806 条有来源 |

### 寻路穷举

端点为 21 个站台和 24 个出入口，共 1,980 个有序对（站台之间 420 对），逐步核对连续性、付费区边界和设施类型。

| 模式 | 可达 | 不可达 | 含推定连接的路线（其中站台之间） | 含「台阶未知」路段的路线（其中站台之间） |
| --- | --- | --- | --- | --- |
| 标准 | 1,980 | 0 | 479（20） | 1,493（224） |
| 只走电梯 | 1,806 | 174 | 930（166） | 1,278（198） |

- **不可达的 174 对全部涉及丸の内三丁目的两处京葉线出口，是现实如此**：JR 图上这两处只有楼梯或扶梯。站台之间两种模式都全部可达。
- **没有路线穿过第三家公司的付费区**，测试对两种模式的每一步都检查。JR 東日本的在来线与新干线两块付费区按同一家公司算。
- **「台阶未知」很多，属于资料不足**：三田線与 JR、三田線与 Metro 之间，以及大手町的千代田、半蔵門、丸ノ内与 JR 之间，都要走一段没有标明有无台阶的通道或人行道。界面会标「未核实」，不能当作已确认的无障碍路线。
- JR 在来线、総武地下、東京站丸ノ内線、東西線四组之间，只用已核实的无台阶连接就能全部互通，另有测试固定。

### 换乘判定

| 关系 | 判定 | 依据 |
| --- | --- | --- |
| JR 在来线、総武地下、京葉地下之间 | 改札内 | JR 東日本构内图 |
| JR 在来线 ↔ JR 東日本新干线、JR 東海新干线；两种新干线之间 | 过 1 个换乘检票口 | JR 東日本与 JR 東海构内图 |
| 大手町的千代田、東西、半蔵門、丸ノ内之间 | 改札内 | 東京メトロ构内图 |
| 三田線 ↔ 東京メトロ任一线 | 出站再进站，过 2 个检票口 | 都营立体图与 Metro 构内图：两家付费区不相连 |
| JR ↔ 東京メトロ、都营任一线；東京站丸ノ内線 ↔ 大手町各线（步行） | 出站再进站，过 2 个检票口 | 见 §3 的连接依据 |

- 只走电梯时，大手町的 Metro 线路之间多数要出站再进站：各线电梯通到不同的检票厅，付费区内只有楼梯扶梯相连。大手町丸ノ内線 1、2 番线之间也是如此。
- 只走电梯进出 JR 東日本新干线时，会先过换乘检票口再出站，因为新干线自己的检票口没有无台阶标示。

### 三维核看

用仓外临时脚本（端口 27631，已停）打开 3D 与 2D，27 张截图：3D 全部楼层（展开、叠合、转动、中英文、深浅色、512 宽）、八层各自的 3D 与 2D、两条路线。页面与控制台报错 0。3D 首页 4 次绘制调用、约 41 万三角形。看图后改了一处：1F 平面图因街面出口分散，拆成 9 栏；把示意的出口范围放宽后是 4 栏。

- 首页可见 M2F 与 1F 部分被 2F 站台遮住，切到单层可看全。
- 1F 平面图里 JR 改札内的楼扶梯图标很密，放大才能逐个点选。这一层实际就有约 60 组设施，没有删减。
- 标签重叠没有用脚本统计，只凭截图看过。

截图：`E:\Workteree\SENKIRO-evidence\2026-12-23\p4-hub-tokyo\`

### 站台 ID、线路与番线

| 站台 ID（前缀 `sk:place:tokyo:`） | 楼层 | 番线与线路 |
| --- | --- | --- |
| `jr-east-platform-1-2` | 2F | 1：中央線（快速）；2：中央線（快速） |
| `jr-east-platform-3-4` | 2F | 3：京浜東北線；4：山手線 |
| `jr-east-platform-5-6` | 2F | 5：山手線；6：京浜東北線 |
| `jr-east-platform-7-8` | 2F | 7：常磐線（快速）、宇都宮線、高崎線；8：常磐線（快速）、宇都宮線、高崎線 |
| `jr-east-platform-9-10` | 2F | 9：東海道線；10：東海道線 |
| `jr-east-sobu-platform-1-2` | B5F | 2：横須賀・総武快速線；1：横須賀・総武快速線 |
| `jr-east-sobu-platform-3-4` | B5F | 4：横須賀・総武快速線、成田エクスプレス；3：横須賀・総武快速線、成田エクスプレス |
| `jr-east-keiyo-platform-1-2` | B4F | 2：京葉線、武蔵野線；1：京葉線、武蔵野線 |
| `jr-east-keiyo-platform-3-4` | B4F | 4：京葉線、武蔵野線；3：京葉線、武蔵野線 |
| `jr-east-shinkansen-platform-20-21` | 2F | 20：東北・北海道新幹線、山形新幹線、秋田新幹線、上越新幹線、北陸新幹線；21：東北・北海道新幹線、山形新幹線、秋田新幹線、上越新幹線、北陸新幹線 |
| `jr-east-shinkansen-platform-22-23` | 2F | 22：東北・北海道新幹線、山形新幹線、秋田新幹線、上越新幹線、北陸新幹線；23：東北・北海道新幹線、山形新幹線、秋田新幹線、上越新幹線、北陸新幹線 |
| `jr-central-platform-14-15` | 2F | 14：東海道新幹線；15：東海道新幹線 |
| `jr-central-platform-16-17` | 2F | 16：東海道新幹線；17：東海道新幹線 |
| `jr-central-platform-18-19` | 2F | 18：東海道新幹線；19：東海道新幹線 |
| `tokyo-metro-marunouchi-platform` | B2F | 2：丸ノ内線；1：丸ノ内線 |
| `tokyo-metro-chiyoda-platform` | B2F | 6：千代田線；5：千代田線 |
| `tokyo-metro-tozai-platform` | B3F | 4：東西線；3：東西線 |
| `tokyo-metro-hanzomon-platform` | B4F | 7：半蔵門線；8：半蔵門線 |
| `tokyo-metro-marunouchi-platform-1` | B1F | 1：丸ノ内線 |
| `tokyo-metro-marunouchi-platform-2` | B1F | 2：丸ノ内線 |
| `toei-mita-platform` | B2F | 2：都営三田線；1：都営三田線 |

东京站丸ノ内線是 `tokyo-metro-marunouchi-platform`，大手町站是带 `-1`、`-2` 的两座。

## 3. 事实核对

### 统一楼层

| 模型楼层 | ordinal | JR 東日本・東海 | 東京メトロ 東京 | 大手町五线 |
| --- | --- | --- | --- | --- |
| 2F | 2 | 2F：1–10、20–23、14–19 番线 | — | — |
| M2F | 1 | 新干线 M2F（中 2 层） | — | — |
| 1F | 0 | 1F | 地面 | 地面 |
| B1F | −1 | B1F：丸の内地下、GRANSTA、八重洲地下 | B1F 检票口 | C/D/E 通道与检票口；丸ノ内線站台（未印楼层，见下） |
| B2F | −2 | 京葉 B2F | 站台（图未印层号） | 東西線检票口；三田線、千代田線站台（未印）；半蔵門線东侧大厅（B2F） |
| B3F | −3 | 京葉 B3F | — | 東西線站台（B3F）；半蔵門線西侧大厅（B3F） |
| B4F | −4 | 京葉 B4F 站台；総武 B4F 大厅 | — | 半蔵門線站台（未印） |
| B5F | −5 | 総武・横須賀 B5F 站台 | — | — |

- **中央線 1・2 番线**：JR 東日本图标 2F；维基百科写“3 階相当”。采用官方标注 2F。
- **大手町丸ノ内線站台**：官方图没有印层号，画在大手町二丁目检票厅下方半层，比印有 B2F 的半蔵門線换乘厅高一层。放在 B1F，与检票厅同层；检票厅到站台的楼梯、扶梯、电梯写在通道备注里。
- **検票口旧名**：無障碍页与 2013 年平面图仍用“中央口／中央東口／丸の内方面改札”等旧名，现行构内图已改名。采用现行构内图。
- 楼层间距一律为示意。

### 站台番线与左右

- 2F 由西（丸の内）向东（八重洲）：1・2、3・4、5・6、7・8、9・10、20・21、22・23、14・15、16・17、18・19。
- 総武地下由西向东：4・3、2・1。京葉地下由南向北：4・3、2・1，端头在西侧。
- 東京メトロ 東京：2（西，池袋）、1（东，荻窪）。
- 大手町：三田 2（西）、1（东）；千代田 6（西）、5（东）；東西 4（南）、3（北）；半蔵門 7（南）、8（北）；丸ノ内为两座侧式站台，2（西北，池袋）、1（东南，荻窪）。

电子屏手册 §3–§5 没有东京站和大手町站的内容；§1、§6 提到的 1・2 番线（中央線快速）、総武・横須賀地下和东海道新干线，与上面一致。

### 出站换乘与地下通道的依据

| 连接 | 依据 | 无台阶 |
| --- | --- | --- |
| JR 丸の内地下 ↔ 東京メトロ 東京 | 两家图都画出，同层相接 | 是 |
| JR 丸の内地下 ↔ 東西線東改札 | JR 图写“東京メトロ東西線大手町駅へ”；Metro 无障碍页写“東改札〜JR東京駅丸の内口”有电梯 | 是 |
| JR 八重洲地下（キャラクターストリート北端）↔ 東西線東改札 | 两家图都画出；Metro 图为楼梯与上行扶梯 | 否 |
| 三田線 ↔ JR 丸の内北口 | 都营出口指南：D1、D3 出口往 JR 東京駅丸の内北口 | 地面路段未核实 |
| 行幸地下通路、二重橋前方面、各大厦内部通路 | 没有运营商图覆盖全段 | 不连，登记未确认 |

### 未确认事项

15 条逐条写在 `unconfirmed.ts`，包含缺什么、查过哪些来源、模型怎么处理。要点：

- **四条推定的地面人行道**：D6、D7 出口到丸の内一丁目人行道，国际论坛出口到丸の内站前广场，大手町 A5 与 E1 出口之间。没有它们，只走电梯时会缺路或被迫穿过 Metro 付费区。
- **鎌倉橋方面改札外的 A1、A2 出口没有画**：那里与车站其余部分只有地面相通，画出来所有路线都要穿过 Metro 付费区。
- **C14 电梯与東西線西改札之间**：2026 年构内图把电梯画到 B2F，但无台阶线只到 B1F；无障碍页还有旧提示说不能无台阶到達東西線。记为未知。
- **大手町只画有电梯的出口和 D1、D3**，其余楼梯出口没有画。
- **JR 1、2、7–10 番线、総武地下、京葉地下共 14 条番线**：没有找到站台门的官方说明，留空。20–23 番线记为计划中。
- 扶梯方向只有 Metro 写明「上行」的按单向处理，其余可双向通行。
- 站台门开口位置没有任何来源，`doorSyncAllowed` 为 `false`。

## 4. Contract Requests

横滨报告 §4 已列的不再重复；东京同样需要那五处接入登记。新增：

1. **两座车站、一个枢纽**：线网登记里东京站与大手町站是两个独立的 complex，这个数据包用一个 `sk:complex:kanto:tokyo` 装下五个车站实体。接入网页时要决定大手町站从哪里打开它。
2. **没有「同层坡道或半层台阶」这种连接**。大手町丸ノ内線检票厅到站台、大手門厅到改札内通道，都只能写成同层步行加备注，界面看不出那里有楼梯和电梯。
3. **寻路器不限制第三家公司的付费区**，目前靠数据保证。调用时若设 `allowInferred: false` 又只走电梯，JR 到大手町千代田、半蔵門、丸ノ内和三田線会从 Metro 付费区穿过（过 4 个检票口）。建议在寻路器里加规则。
4. `paid:jr-east-shinkansen` 与 `paid:jr-east` 是同一家公司的两块付费区，契约没有字段表达，测试里用前缀归并。

## 5. Verification Results (Real Runs Only)

在 `4c49c6b` 上运行，之后只增加了本报告。

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `pnpm check` | `0` | Biome 1,369 个文件无问题；类型检查 27/27，无缓存 |
| `pnpm --filter @senkiro/data-stations test` | `0` | 9 个文件、97 项通过，其中东京 12 项 |
| `pnpm build` | `0` | 27/27，无缓存 |
| 27 张预览截图脚本（仓外临时脚本，Chrome） | `0` | 页面与控制台报错 0 |

- `pnpm check` 第一次退出 `1`：当时测试目录里有我放的临时统计文件，格式不合规。删掉后重跑为上表结果。
- 没有在本分支运行全仓 `pnpm test`：合入后在集成树取锁再跑，结果见给主控的汇报。`pnpm test:e2e` 没有运行，派单未要求。
- 东京还没有接进网页应用，只在预览页里看过。

## 6. 来源

| 资料 | 网址 | 资料自身日期 |
| --- | --- | --- |
| JR東日本 東京駅 構内図（全部图幅）与英文版 | <https://www.jreast.co.jp/estation/stations/1039.html>、<https://www.jreast.co.jp/e/stations/e1039.html> | 2026 年 9 月 |
| JR東海 東京駅 構内図、無障碍页 | <https://railway.jr-central.co.jp/station-guide/shinkansen/tokyo/map.html> | 未标日期 |
| 東京メトロ 東京駅 構内図、無障碍页 | <https://www.tokyometro.jp/station/tokyo/yardmap/index_print.html> | 2026 年 9 月 |
| 東京メトロ 大手町駅 構内図、無障碍页（日、英、简体中文） | <https://www.tokyometro.jp/station/otemachi/yardmap/index_print.html> | 2026 年 6 月 |
| 都営地下鉄 大手町駅 立体図 | <https://www.kotsu.metro.tokyo.jp/subway/stations/otemachi.html> | 未标日期 |
| らくらくおでかけネット 東京、大手町 | <https://www.ecomo-rakuraku.jp/ja/station/大手町（東京）/> | 大手町平面图为 2013 年 9 月 |
| JR東日本 新干线站台门发布稿 | <https://www.jreast.co.jp/press/2025/20251007_ho01.pdf> | 2025-10-07 |

都营页面这次在内置浏览器里正常打开，没有出现机器人验证，因此没有绕过任何验证。所有图只读事实，没有下载、描摹或入库。

另查阅：[ウィキペディア「東京駅」](https://ja.wikipedia.org/wiki/東京駅)（CC BY-SA 4.0，只用于记录 1・2 番线楼层的矛盾）、[国土数値情報 N02-24](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02.html)（车站代码）。各社条款页记录在 `sources.ts` 的 `licenseUrl`。

## 7. Open-Source & Honesty Self-Check

- [x] 没有密钥、令牌、`.env` 或 `data/raw/`
- [x] 没有编造的车站、票价或时刻信息；未知用 `null`，推定标 `inferred`
- [x] 官方构内图只用来核对事实，没有下载、描摹或入库；没有商标图形
- [x] 坐标是示意，数据、楼层备注和界面说明都写明不能量距离，两站间距经过压缩
- [x] 无合成票证数据
