# Dispatch Report — P4-S6-A 横滨六社复合体站内 3D 数据包

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p4-hub-yokohama`
- **Base Commit**: `c21d4c8`
- **Head Commit**: 本报告所在提交；最后一个代码提交为 `b487686`
- **Model Used**: Claude Opus 5.6
- **资料查阅日**: 2026-12-22

## 1. Owned Paths Check

- 改动全部在 `ownedPaths` 内：`YES`。`pnpm-lock.yaml` 未改，没有新增依赖。
- `git diff --name-only c21d4c8...HEAD`：

```text
docs/dispatch/reports/p4-hub-yokohama.md
packages/data-stations/package.json
packages/data-stations/src/index.ts
packages/data-stations/src/yokohama.ts
packages/data-stations/src/yokohama/index.ts
packages/data-stations/src/yokohama/jr-east.ts
packages/data-stations/src/yokohama/keikyu.ts
packages/data-stations/src/yokohama/levels.ts
packages/data-stations/src/yokohama/model.ts
packages/data-stations/src/yokohama/public.ts
packages/data-stations/src/yokohama/sotetsu.ts
packages/data-stations/src/yokohama/sources.ts
packages/data-stations/src/yokohama/subway.ts
packages/data-stations/src/yokohama/tokyu-minatomirai.ts
packages/data-stations/src/yokohama/unconfirmed.ts
packages/data-stations/tests/yokohama.test.ts
```

## 2. Milestones Completed

- [x] M1 来源、楼层与六社站台：`c69e589`
- [x] M2 改札、垂直移动、通道与换乘：`42511a6`
- [x] M3 全对寻路、无台阶路线与三维核看：`b487686`

### 规模

| 项目 | 数量 |
| --- | --- |
| 地点 | 257：站台 12、大厅 26、通道 9、设施落脚点 203、出入口 7 |
| 连接 | 385：步行 224、检票口 15、换乘检票口 1、楼梯 71、扶梯 45、电梯 29 |
| 楼层 | 6：B5F、B3F、B2F、B1F、1F、2F |
| 运营商 / 车站实体 / 线路 / 来源 / 外链 | 6 / 6 / 12 / 15 / 6 |
| 推定连接 | 2；其余 383 条有来源 |

### 寻路穷举

端点为 12 个站台和 7 个出入口，共 342 个有序对，逐步核对了付费区边界、设施类型与连续性。

| 模式 | 可达 | 不可达 | 路线里的推定或未确认连接 |
| --- | --- | --- | --- |
| 标准 | 342 | 0 | 推定 0 |
| 只走电梯 | 306 | 36 | 0 |

12 个站台之间两种模式都全部可达。关掉有开放时间的 JOINUS 电梯（7:00–23:00）后，站台之间的无台阶路线仍全部可达（改走相铁 1 楼检票口）。没有路线穿过第三家公司的付费区。

### 换乘判定

| 关系 | 判定 | 依据 |
| --- | --- | --- |
| JR ↔ 京急 | 改札内，过 1 个换乘检票口 | JR 与京急构内图；交通エコモ財団换乘指南 |
| 东急东横线 ↔ 港未来线 | 同一站台直通，不过闸 | 东急与横滨高速铁道构内图 |
| 其余 13 对 | 出站再进站，过 2 个检票口 | 六社构内图；换乘指南逐对文字 |

### 无台阶缺口

- **みなみ東口（36 对，全部缺口）**：现实如此。JR、横滨市和无障碍指南画出的都只有楼梯，没有电梯或坡道。
- **五处检票口本身有无台阶未知**（`stepFree: null`）：JR 北改札、JR シァル改札、京急南改札、相铁五番街口、蓝线あざみ野侧检票口。属于资料不足。JR 明示北改札没有到站台的电梯；京急南改札区也没有电梯。无台阶路线都不经过这五处。
- **京急 → 东急的走法**：模型走京急北改札，换乘指南走中央改札。两条都成立，但指南说北改札的电动轮椅宽度须小于 900 mm。界面目前不能提示这一点。

### 三维核看

用仓内现有预览页（临时启动脚本在仓外，端口 27631，已停）打开 3D 和 2D，共 26 张截图，浅色、深色、中日英、窄屏和路线都有。页面报错 0，3D 标签重叠 0。看图后改了四处：

1. 电梯上下不垂直，楼梯图标互相压住：重排坐标。
2. JR 9・10 的番线标签被面板裁掉：JR 站台南端加长一段示意长度。
3. 加长后默认镜头转到西侧，蓝线站台挡住东急站台：缩小 JOINUS 1F 的示意面积，并用测试固定「B1F 面积最大」。
4. 相铁 1 楼检票口原先走推定街道：改接有依据的みなみ西口广场。

截图与 `shots.json`：`E:\Workteree\SENKIRO-evidence\2026-12-22\p4-hub-yokohama\`

### 未确认事项

逐条写在 `unconfirmed.ts`，包含缺什么、查过哪些来源、模型怎么处理：

- 东急与港未来线在站台上的分界位置。站台整体记为东急管理。
- 西口电梯是否停 B2F：相铁图画了，JR、东急和无障碍指南没有。模型不画。
- CIAL 地下 1 层到中央通路、五番街口到みなみ西口：两条推定连接。
- 蓝线出口 1–5 侧与 6–10 侧的地下通道是否相通。模型不连。
- 部分出口电梯的其他停靠层（北西口 2F，东口与北东口 B 的 B2F）。
- 相铁降车侧有没有站台门。模型留空，只标乘车侧。
- 扶梯运行方向、出口之间的地面道路、地下街，以及 2019 年开通的 JOINUS 地下连通道。
- 站台门开口位置没有任何来源，`doorSyncAllowed` 为 `false`。

另有两点：京急检票层在无障碍指南的文字里叫「1階」，京急自己的图是 B1F，模型用 B1F 并在楼层备注里并列。站台门启用日期只引自维基百科，各社原公告没有逐一打开。

## 3. Verification Results (Real Runs Only)

在代码提交 `b487686` 上运行，之后只增加了本报告。

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `pnpm check` | `0` | Biome 1138 个文件无问题；类型检查 25/25，无缓存 |
| `pnpm --filter @senkiro/data-stations test` | `0` | 4 个文件、35 项通过，其中横滨 12 项 |
| `pnpm build` | `0` | 25/25，无缓存 |
| 26 张预览截图脚本（仓外临时脚本，Chrome） | `0` | 页面报错 0，3D 标签重叠 0 |

- 没有运行：全仓 `pnpm test` 和 `pnpm test:e2e`，派单未要求。横滨还没有接进网页应用，所以只在预览页里看过。

## 4. Contract Requests

**接入产品需要改的登记点**（都在本单 `ownedPaths` 之外，未改）：

1. `packages/contracts/src/app-search-params.ts` 的 `APP_HUBS`、`HUB_REGION`
2. `apps/web/src/slots/adapters/station-explorer.tsx` 的数据包列表
3. `packages/route-engine/scripts/generate-hub-transfers.ts`
4. `packages/station-3d` 的 `preview/main.tsx`、`scripts/preview.mjs`、`scripts/shots.mjs`
5. `packages/data-stations/tests/hubs.test.ts`、`platform-names.test.ts` 的枢纽列表

**公共能力缺口**：

1. 一个站台只能挂一个车站实体。东急与横滨高速铁道共用站台，所以 3D 站名只显示东急东横线。建议允许多个 `stationId`。
2. 默认镜头由面积最大的楼层决定，改一点示意面积就会翻转。建议给横滨在 `presentation.ts` 里登记固定镜头。
3. 开放时间和备注不参与寻路，轮椅宽度限制也没有字段。
4. `StationHubDataset` 没有 `doorSyncAllowed`，目前只能放在 `unconfirmed.ts`。

**需要 Morii 决定**：相铁的网站条款要求设链接前先告知，因此没有放相铁的乘客外链，构内图只列在来源里。要放的话，请先由 Morii 联系相铁。京急条款要求链接首页，外链已按此设置。

## 5. Open-Source & Honesty Self-Check

- [x] 没有密钥、令牌、`.env` 或 `data/raw/`
- [x] 没有编造的车站、票价或时刻信息；未知用 `null`，推定标 `inferred`
- [x] 官方构内图只用来核对事实，没有下载、描摹或入库；没有商标图形
- [x] 坐标是示意，数据、楼层备注和界面说明都写明不能量距离
- [x] 无合成票证数据

## 6. 做下一座枢纽的步骤

1. **先定范围**：列出运营商、车站实体、名字相近但不属于本站的车站。
2. **收资料**：各社构内图、横跨各社的联合图、无障碍指南、网站条款。联合图定相对位置，无障碍指南定换乘走法。
3. **先做站台**：番线、方向、站台门、楼层，跑通注册与命名测试。
4. **再连通**：检票口、每部电梯的停靠层、楼梯扶梯、通道、出口。
5. **把不确定的写下来**，再写测试：推定清单、检票口清单、换乘矩阵、全对穷举。
6. **打开预览看图**，按遮挡和标签调坐标，每次调完重跑测试。

### 容易出错的地方

- **各社楼层叫法不同**：同一层会出现 1階 和 B1F。先统一楼层，再抄番号。
- **电梯停靠层各图不一**：逐部对照，矛盾时取多数来源并登记。
- **同名大厅未必相通**：京急三块付费区、JR 北改札都只经站台相连。
- **捷径会骗过寻路**：路线过闸数相同时按段数选，推定的街道可能抢走有依据的路线。要打印每一对实际走法。
- **站台所属不等于线路所属**：按线路的运营商推导「任意两社」，否则会漏掉横滨高速铁道。
- **降车侧和乘车侧要分开**：站台门资料通常只按番线写。
- **面积影响镜头，设施密度影响标签**：改完坐标，3D 首页和每层平面图都要重看。
- **链接也受条款约束**：有的公司只许链接首页，有的要求事先告知。

## 7. 来源

| 来源 | 用途 |
| --- | --- |
| [JR東日本 構内図](https://www.jreast.co.jp/estation/stations/1638.html) · [駅情報](https://www.jreast.co.jp/estation/station/info.aspx?StationCd=1638) · [時刻表](https://timetables.jreast.co.jp/timetable/list1638.html) | 3–10 番线、六处检票口与时间、楼扶梯和电梯 |
| [東急電鉄 構内図](https://www.tokyu.co.jp/area/yokohama/station/) | B5F 站台、B3F 检票口、电梯停靠层 |
| [横浜高速鉄道 構内図](https://www.mm21railway.co.jp/station/yokohama/stationmap.html) · [简体中文版](https://www.mm21railway.co.jp/global/chinese_kan/station/yokohama/stationmap.html) | 共用站台、中文译名 |
| [京浜急行電鉄 駅情報](https://www.keikyu.co.jp/ride/kakueki/KK37.html) | 两座站台、三块付费区、JR 换乘口 |
| [相模鉄道 駅情報](https://www.sotetsu.co.jp/train/stations/yokohama/) | 2F 终点站台、三处检票口 |
| [横浜市交通局 駅情報](https://navi.hamabus.city.yokohama.lg.jp/koutuu/pc/detail/Station?id=00000838) | 蓝线站台、检票口、出口 1–10 |
| [横浜市 駅構内案内図](https://www.city.yokohama.lg.jp/kurashi/machizukuri-kankyo/kotsu/tetsudo/saku-seibi/yokoturo.html) · [简体中文页](https://www.city.yokohama.lg.jp/lang/residents/zh-s/bus-subway/default20200310.html) | 六社相对位置、公共电梯、中文译名 |
| [交通エコモ財団 乗り換え案内](https://www.ecomo.or.jp/barrierfree/transfer/yokohama/) · [らくらくおでかけネット](https://www.ecomo-rakuraku.jp/ja/station/横浜/) | 各社之间的无台阶走法、站台门、电梯时间 |
| [ウィキペディア「横浜駅」](https://ja.wikipedia.org/wiki/横浜駅)（CC BY-SA 4.0） | 站台门启用日期 |
| [国土数値情報 N02-24](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02.html) | 车站代码与坐标 |

各社条款页记录在 `sources.ts` 的 `licenseUrl`。
