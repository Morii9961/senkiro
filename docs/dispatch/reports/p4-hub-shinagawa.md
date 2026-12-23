# Dispatch Report — P4-S6-G2 品川站内 3D 数据包

- **Status**: `READY_FOR_MERGE`
- **Branch**: `claude/p4-hub-shinagawa-86bf6a`
- **Base Commit**: `136b801`；完工前已并入 `integration/phase-4` 的 `806eec7`
- **Head Commit**: 本报告所在提交；数据与测试的最后状态为 `f81d82b`
- **Model Used**: Claude Opus 5.6
- **资料查阅日**: 2026-12-23

## 1. Owned Paths Check

- 改动全部在 `ownedPaths` 内：`YES`。`pnpm-lock.yaml` 未改，没有新增依赖，没有图片或模型进 Git。

```text
docs/dispatch/reports/p4-hub-shinagawa.md
packages/data-stations/package.json
packages/data-stations/src/index.ts
packages/data-stations/src/shinagawa.ts
packages/data-stations/src/shinagawa/index.ts
packages/data-stations/src/shinagawa/jr-east.ts
packages/data-stations/src/shinagawa/keikyu.ts
packages/data-stations/src/shinagawa/levels.ts
packages/data-stations/src/shinagawa/public.ts
packages/data-stations/src/shinagawa/registry.ts
packages/data-stations/src/shinagawa/shinkansen.ts
packages/data-stations/src/shinagawa/sources.ts
packages/data-stations/src/shinagawa/unconfirmed.ts
packages/data-stations/tests/shinagawa.test.ts
```

## 2. Milestones Completed

- [x] M1、M2 来源、楼层、站台、改札、垂直移动与换乘：`7de9195`（两个里程碑一起提交，没有分开）
- [x] M3 全对寻路、无台阶路线与三维核看：`42512e0`、`18d9ffe`

### 规模

| 项目 | 数量 |
| --- | --- |
| 地点 | 170：站台 12、大厅 11、通道 3、设施落脚点 140、出入口 4 |
| 连接 | 248：步行 148、检票口 5、换乘检票口 3、楼梯 48、扶梯 28、电梯 16 |
| 楼层 | 4：1F、2F、京急站台、京急跨線橋 |
| 运营商 / 车站实体 / 线路 / 来源 / 外链 | 3 / 3 / 9 / 13 / 4 |
| 推定连接 | 0 |

### 京急部分怎样整体替换

京急的楼层、站台、闸机、楼扶梯、与 JR 的连接、来源和未确认项全部在 `src/shinagawa/keikyu.ts`。它只从外面取两处：JR 中央改札内大厅和高輪口 1F。地平化后重写这一个文件，保持导出形状即可。测试会把这个文件的内容整个抽掉，确认其余部分仍通过校验，并且 14 个端点之间全部可达。

### 寻路穷举

端点为 12 个站台和 4 个出入口，共 240 个有序对，逐步核对连续性、付费区边界和设施类型。

| 模式 | 可达 | 不可达 | 含「台阶未知」路段的路线（其中站台之间） |
| --- | --- | --- | --- |
| 标准 | 240 | 0 | 26（10） |
| 只走电梯 | 240 | 0 | 0 |

- **有一处偏离验收**：派单要求没有路线穿过第三家公司的付费区。新干线与京急 1 番线之间有 4 个有序对（两座新干线站台，来回各一）会穿过 JR 東日本付费区。JR 東日本图上，红色无障碍线从新干线南のりかえ口连续画到京急線のりかえ専用改札，两道换乘闸机都是现实存在的，所以照实建模。测试把这一对写成唯一例外，其余 236 对都不允许。两道闸机连续使用需要什么车票没有核实，已登记。
- 新干线与京急 2・3 番线之间，寻路器选的是出站走法：新幹線南口 → 自由通路 → 高輪口 → 京急高輪口改札。两种走法都是两道闸机。
- 标准模式里的「台阶未知」来自北改札、新幹線北口和北のりかえ口：图上没有写这里有无台阶。

### 换乘判定

| 关系 | 判定 | 依据 |
| --- | --- | --- |
| JR 在来线各站台之间 | 改札内 | JR 東日本构内图 |
| JR 在来线 ↔ 新干线 | 过 1 个换乘检票口（南或北） | JR 東日本与 JR 東海构内图 |
| JR 在来线 ↔ 京急 | 过 1 个换乘检票口 | JR 東日本图「京急線のりかえ専用改札」与京急图 |
| 新干线 ↔ 京急 | 过 2 个检票口，站内或出站 | 同上，见「寻路穷举」 |
| 任一站台 ↔ 出入口 | 过 1 个检票口 | 各家构内图 |

- **南北不相通**：JR 和新干线各有南北两块改札内大厅，彼此只能经站台相通。两处北侧大厅都没有电梯。测试固定了这两点。
- 京急 1 番与 2・3 番之间：标准模式走跨線橋，只走电梯时经 1F 高輪口改札内的两部电梯。
- 线网登记里 JR 東日本 ↔ 京急写的是 `out_of_gate`（出站换乘），与构内图不符，见 §5。

### 三维核看

用仓外临时脚本（端口 27641，已停）打开 3D 与 2D，23 张截图：全部楼层（展开、叠合、转动、中日英、深浅色、512 宽）、四层各自的 3D 与 2D、两条路线。页面与控制台报错 0，3D 标签重叠 0，3D 首页 4 次绘制调用、约 12 万三角形。

看图后改了四处示意位置：京急换乘口的电梯移到楼梯北侧（先前放反了），京急大厅两部电梯、7・8 番线电梯 D 和港南口出口标记移开，不再被旁边的图标压住。

- 1F 平面图楼扶梯图标很密，中央一排仍彼此挨着，放大才能逐个点选。
- 512 宽时首页放不下京急和 JR 東海的站名标签，切到单层可见。
- 京急付费区没有专用底色，显示为灰蓝色。

截图：`E:\Workteree\SENKIRO-evidence\2026-12-23\p4-hub-shinagawa\`，3D 首页为其中的 `light-3d-home.png`。

### 站台 ID、线路与番线

| 站台 ID（前缀 `sk:place:shinagawa:`） | 楼层 | 番线与线路 |
| --- | --- | --- |
| `jr-east-platform-1` | 1F | 1 山手線内回り |
| `jr-east-platform-3-4` | 1F | 3 山手線外回り；4 京浜東北線（東京・大宮方面） |
| `jr-east-platform-5-6` | 1F | 5 京浜東北線（大井町・横浜・大船方面）；6 宇都宮線・高崎線 |
| `jr-east-platform-7-8` | 1F | 7 宇都宮線・高崎線；8 臨時ホーム（无常规线路） |
| `jr-east-platform-9-10` | 1F | 9 常磐線（水戸・いわき方面）；10 常磐線（柏・土浦方面） |
| `jr-east-platform-11-12` | 1F | 11 東海道線、常磐線；12 東海道線 |
| `jr-east-platform-13-14` | 1F | 13、14 総武線（快速） |
| `jr-east-platform-15` | 1F | 15 横須賀線 |
| `jr-central-platform-21-22` | 1F | 21、22 東海道・山陽新幹線（東京方面） |
| `jr-central-platform-23-24` | 1F | 23、24 東海道・山陽新幹線（名古屋・新大阪方面） |
| `keikyu-platform-1` | 京急站台 | 1 京急本線（羽田空港・横浜・三浦海岸方面） |
| `keikyu-platform-2-3` | 京急站台 | 2 京急本線（新橋・日本橋・成田空港方面）；3 京急本線（横浜・横須賀中央方面） |

JR 没有 2 番线：山手線外回り在 2021-12-05 移到 3 番线后，2 番成为欠番。

站台门：1、3、4、5、21、23、24 番线记为已装；22 番线记为没有（固定栅栏）；京急三条线记为没有（京急说明为固定栅栏）；6–15 番线没有新资料，留空。3 番和 23 番的启用日为 `null`。

## 3. 统一楼层与资料矛盾

| 楼层 | 层序 | JR 東日本 | JR 東海 | 京急 |
| --- | --- | --- | --- | --- |
| 1F | 0 | 1F：全部站台、高輪口、港南口 | 站台与港南口 | 高輪口改札内（图未印层号） |
| 2F | 1 | 2F：改札内大厅、自由通路 | 改札层 | — |
| 京急站台 | 1.5 | 从 2F 上台阶或电梯到京急换乘口 | — | 站台，**官方层号 `null`** |
| 京急跨線橋 | 2.5 | — | — | 跨線橋，**官方层号 `null`** |

- 契约的 `label` 不能写 `null`，所以数据里用 `KK`、`KK bridge` 作参数名，界面显示「京急站台」「京急天桥」，楼层备注写明 `Printed floor label: null`。
- 京急放在 2F 之上半层，依据是 JR 東日本图从 2F 画台阶和电梯上到换乘口。实际高差没有资料，楼层间距一律为示意。

### 京急地面化工程

- **原公告已找到**：京急 2026-08-26「[泉岳寺駅～品川駅間仮下り線切替工事のお知らせ](https://www.keikyu.co.jp/report/2026/report2026082601.html)」，9 月 12 日终列车后切换。公告写明时刻不变，「品川駅のお客様の動線」不受影响。
- 京急构内图日期是 2026-02-26，早于切换。依公告沿用这张图。
- **仍有风险**：工程进度页 9 月和 12 月的照片显示，品川站在建仮駅舎，下行站台在做仮設化。没有查到改札或楼梯已经移动的公告，也没有日期，登记为未确认。京急出新图时应重新核对。

### 未确认事项

21 条逐条写在 `unconfirmed.ts` 与 `keikyu.ts`，包含缺什么、查过哪些来源、模型怎么处理。上文没有提到的要点：

- 11 番线的東海道線：JR 图只印线名，没有单独印方向，按横浜・小田原方面录入。
- 高輪口北侧、北侧大厅、3–14 番线北端的工事区画没有建；JR 图注明施工期间可能变更。
- エキュート売場与其上一层没有建；中央新幹線、南北線和地平化后的京急站台没有建。
- 港南口 1F 广场的边界没有资料，画成一块示意区域。高輪口与港南口之间只连自由通路。
- 京急 3 番线泉岳寺端是尽头，2 番线贯通。契约只能标整座站台的端头，因此只写备注，不画车挡。
- 扶梯方向没有录成单向；JR 東海写明 21・22 只有上行、23・24 只有下行，写在备注里。
- 站台门开口位置没有任何来源，`doorSyncAllowed` 为 `false`。

**资料单更正**：资料单把京急的条款写为 `null`，实际有[网站使用说明](https://www.keikyu.co.jp/website-guide.html)，限私人使用，未经许可不得转载。这里只读事实。

## 4. Contract Requests

前几单已列的（两站一枢纽、同层坡道、寻路器不限制第三家付费区、五处接入登记）不再重复。新增：

1. 楼层没有「官方未印层号」的表达，`label` 必填。
2. 尽头线只能标在整座站台上，不能标在单条番线上。
3. 录入工具不能写扶梯方向（契约本身支持）。
4. 京急没有付费区配色，`paid:keikyu` 显示默认色。横滨包同样有京急。
5. 站台门状态只有已装、计划、没有三种，固定栅栏只能写成「没有」加备注。

## 5. 单外发现

`packages/data-kansai/src/kanto-preview/generated/kanto-meta.ts` 的换乘登记 `jr-east-shinagawa--keikyu-shinagawa` 写 `gateType: 'out_of_gate'`，备注「京急連絡改札・改札外乗換」。两家构内图都画有改札内的换乘专用闸机。该文件不在本单范围，没有改。

## 6. Verification Results (Real Runs Only)

在 `f81d82b` 上运行，之后只增加了本报告。

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `pnpm check` | `0` | Biome 1,380 个文件无问题；类型检查 27/27，无缓存 |
| `pnpm --filter @senkiro/data-stations test` | `0` | 10 个文件、110 项通过，其中品川 13 项 |
| `pnpm build` | `0` | 27/27，无缓存 |
| 23 张预览截图脚本（仓外临时脚本，Chrome） | `0` | 页面与控制台报错 0 |

- 没有在本分支运行全仓 `pnpm test`：合入后在集成树取锁再跑，结果见给主控的汇报。`pnpm test:e2e` 没有运行，派单未要求。
- 品川还没有接进网页应用，只在预览页里看过。

## 7. 来源

| 资料 | 网址 | 资料自身日期 |
| --- | --- | --- |
| JR東日本 品川駅 構内図（1F、2F、立体図）与英文版 | <https://www.jreast.co.jp/estation/stations/788.html>、<https://www.jreast.co.jp/e/stations/e788.html> | 2026 年 11 月 |
| JR東日本 山手線外回り移设发布稿 | <https://www.jreast.co.jp/press/2021/tokyo/20210914_to01.pdf> | 2021-09-14 |
| JR東海 品川駅 構内図、无障碍页 | <https://railway.jr-central.co.jp/station-guide/shinkansen/shinagawa/map.html> | 未标日期 |
| 京急 品川駅 構内図 | <https://www.keikyu.co.jp/ride/kakueki/KK01.html> | 2026-02-26 |
| 京急 仮下り線切替公告 | <https://www.keikyu.co.jp/report/2026/report2026082601.html> | 2026-08-26 |
| 京急 工程进度页 | <https://www.keikyu.co.jp/shinagawarittaikousa/progress.html> | 2026 年 12 月 |
| 京急 2026 年度设备投资计划（发布稿转载） | <https://digitalpr.jp/r/134357> | 2026-05-11 |
| らくらくおでかけネット 品川 | <https://www.ecomo-rakuraku.jp/ja/station/品川> | 2019-04-01 |
| 鉄道コム 新干线站台门专栏 | <https://www.tetsudo.com/column/1724/> | 2026 年 12 月 |

另查阅：[ウィキペディア「品川駅」](https://ja.wikipedia.org/wiki/品川駅)（CC BY-SA 4.0）、[国土数値情報 N02-24](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02.html)（车站代码）。各社条款页记录在 `licenseUrl`。

- JR 東日本页面用命令行读取时返回 403。之后没有再用命令行尝试，改在内置浏览器里正常打开同一公开页面阅读，没有登录，也没有出现验证。
- JR 東日本 2021 年发布稿只读到搜索摘要，没有打开原文。京急固定栅栏一句出自发布稿转载站，京急自己的 PDF 没有下载成功。
- 没有使用 ODPT 数据，没有注册账号。

## 8. Open-Source & Honesty Self-Check

- [x] 没有密钥、令牌、`.env` 或 `data/raw/`
- [x] 没有编造的车站、票价或时刻信息；未知用 `null` 或登记为未确认
- [x] 官方构内图只用来核对事实，没有描摹或入库；没有商标图形
- [x] 坐标是示意，数据、楼层备注和界面说明都写明不能量距离
- [x] 无合成票证数据
