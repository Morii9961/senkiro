# Dispatch Report — P4-S6-D2 难波、三宫站内 3D 数据包

- **Status**: `READY_FOR_MERGE`
- **Branch**: `claude/p4-hubs-namba-sannomiya-733871`
- **Base Commit**: `e74c274`
- **Head Commit**: 本报告所在提交；最后一个代码提交为 `b801a0b`
- **Model Used**: Claude Opus 5.6
- **资料查阅日**: 2026-12-23

## 1. Owned Paths Check

- 改动全部在 `ownedPaths` 内：`YES`。没有新增依赖，`pnpm-lock.yaml` 未改。

```text
docs/dispatch/reports/p4-hubs-namba-sannomiya.md
packages/data-stations/package.json          （只加 ./namba、./sannomiya 与描述）
packages/data-stations/src/index.ts          （只加两行导出）
packages/data-stations/src/namba.ts、src/namba/**
packages/data-stations/src/sannomiya.ts、src/sannomiya/**
packages/data-stations/tests/namba.test.ts、tests/sannomiya.test.ts
```

三宫直接引用 `src/namba/hub-model.ts` 里的建模工具函数，没有再复制一份横滨的 `model.ts`。这是两个数据包之间唯一的依赖。

## 2. Milestones Completed

| 枢纽 | M1 来源、楼层、站台 | M2 检票口、垂直移动、换乘 | M3 寻路与三维核看 |
| --- | --- | --- | --- |
| 难波 | `d650f87` | `d650f87` | `d650f87`，看图后调整 `13ae5d9` |
| 三宫 | `b801a0b` | `b801a0b` | `b801a0b` |

**偏离派单**：派单要求每个里程碑单独提交。难波的 M1–M3 合成一笔，另加一笔看图后的调整；三宫三个里程碑合成一笔。

### 规模

| 项目 | 难波 | 三宫 |
| --- | --- | --- |
| 地点 | 230：站台 17、大厅 34、通道 9、设施落脚点 156、出入口 14 | 178：站台 10、大厅 36、通道 6、设施落脚点 113、出入口 13 |
| 连接 | 319：步行 194、检票口 15、楼梯 51、扶梯 31、电梯 28 | 243：步行 149、检票口 11、楼梯 34、扶梯 25、电梯 24 |
| 楼层 | 7：B3F、B2F、B1F、OCAT B1F、1F、2F、3F | 6：B3F、B2F、B1F、1F、2F、3F |
| 运营商 / 车站实体 / 线路 / 来源 / 外链 | 5 / 5 / 9 / 14 / 4 | 5 / 6 / 7 / 20 / 4 |
| 推定连接 | 0 | 1 |

### 站台 ID 对照表

供 D4 定列车停靠。写入后不再改名。

| 站台 ID | 楼层 | 番线 | 线路 |
| --- | --- | --- | --- |
| `sk:place:namba:midosuji-platform-1` | B2F | 1 | 御堂筋线 |
| `sk:place:namba:midosuji-platform-2` | B2F | 2 | 御堂筋线 |
| `sk:place:namba:yotsubashi-platform-1-2` | B2F | 1・2 | 四桥线 |
| `sk:place:namba:sennichimae-platform-1-2` | B3F | 1・2 | 千日前线 |
| `sk:place:namba:kintetsu-platform-1-2` | B3F | 1・2 | 近铁难波线 |
| `sk:place:namba:hanshin-platform-3` | B3F | 3 | 阪神难波线 |
| `sk:place:namba:jr-platform-1-2` | B2F | 1・2 | 大和路线 |
| `sk:place:namba:jr-platform-3-4` | B2F | 3・4 | 大和路线 |
| `sk:place:namba:nankai-platform-9` | 3F | 9 | 南海本线、机场线 |
| `sk:place:namba:nankai-platform-7-8` | 3F | 7・8 | 南海本线、机场线 |
| `sk:place:namba:nankai-platform-6-7-arrivals` | 3F | 6・7 | 降车专用 |
| `sk:place:namba:nankai-platform-5-6` | 3F | 5・6 | 南海本线、机场线 |
| `sk:place:namba:nankai-platform-4-5-arrivals` | 3F | 4・5 | 降车专用 |
| `sk:place:namba:nankai-platform-3-4` | 3F | 3・4 | 高野线 |
| `sk:place:namba:nankai-platform-2-3-arrivals` | 3F | 2・3 | 降车专用 |
| `sk:place:namba:nankai-platform-1-2` | 3F | 1・2 | 高野线 |
| `sk:place:namba:nankai-platform-0` | 3F | 0 | 高野线 |
| `sk:place:sannomiya:jr-platform-1-2` | 3F | 1・2 | JR 神户线 |
| `sk:place:sannomiya:jr-platform-3-4` | 3F | 3・4 | JR 神户线 |
| `sk:place:sannomiya:hankyu-platform-1-2` | 3F | 1・2 | 阪急神户高速线 |
| `sk:place:sannomiya:hankyu-platform-3-4` | 3F | 3・4 | 阪急神户线 |
| `sk:place:sannomiya:hanshin-platform-1-2` | B2F | 1・2 | 阪神本线 |
| `sk:place:sannomiya:hanshin-platform-3` | B2F | 3 | 阪神本线 |
| `sk:place:sannomiya:seishin-platform-1` | B2F | 1 | 西神・山手线 |
| `sk:place:sannomiya:seishin-platform-2` | B3F | 2 | 西神・山手线 |
| `sk:place:sannomiya:kaigan-platform-1-2` | B2F | 1・2 | 海岸线 |
| `sk:place:sannomiya:port-liner-platform-1-2` | 3F | 1・2 | 港湾人工岛线 |

阪急神户三宫的 2 番与 3 番是同一条轨道的两侧；南海降车站台与相邻乘车站台也共用轨道。阪神 2 番是夹在两座站台之间的尽头线。

### 寻路穷举

端点为全部站台和出入口，逐步核对付费区边界、设施类型、单向通行和连续性。测试里固定了下面的数字。

| 枢纽与模式 | 有序对 | 可达 | 不可达 |
| --- | --- | --- | --- |
| 难波 标准 | 930 | 930 | 0 |
| 难波 只走电梯 | 930 | 812 | 118 |
| 三宫 标准 | 506 | 506 | 0 |
| 三宫 只走电梯 | 506 | 420 | 86 |

- 任意两座站台，两种模式都能算出路线。没有路线穿过第三家公司的付费区。
- **难波的 118 对缺口**全部涉及 31 号或 32 号出口。两处在大阪地铁和大阪市的图上都只有楼梯，现实如此。
- **三宫的 86 对缺口**全部涉及西神・山手线西出口 1 或海岸线出口 3。官方图上也只有楼梯。

### 换乘判定

| 枢纽 | 改札内 | 其余 | 依据 |
| --- | --- | --- | --- |
| 难波 | 大阪地铁三线之间；近铁 ↔ 阪神 | 出站再进站，过两个检票口 | 大阪地铁构内图的三线不出闸换乘路线；近铁、阪神两家构内图画的是同一组检票口 |
| 三宫 | 无 | 六座车站两两之间都要出站再进站 | 各社构内图的检票口与神户市三层详图 |

三宫西神・山手线换海岸线也要出闸。维基百科说 90 分钟内可用一张车票连续乘车，没有查到官方页面，所以只写在来源备注里，不影响路线。

### 无台阶路线里的未确认段

- 难波：千日前线东检票口、近铁・阪神东检票口本身有无台阶没有资料。避开这两处后，有电梯的端点之间仍全部有已确认的无台阶路线，测试已锁定。
- 三宫：地铁连接通道到 Santica、Santica 到海岸线、阪急西口到东口的地面道路，共三段。两座地铁站的无障碍图都指向 Santica，但中段没有任何图画出。避开这三段后，除海岸线外的 9 座站台之间仍全部有已确认的无台阶路线。
- 界面会把这些段标为未确认。

### 三维核看

预览的临时启动脚本放在仓外，端口 27561，跑完自动关闭。每个枢纽拍了默认视角（浅色、深色、日文、英文）、转动视角、逐层 3D 和逐层 2D，难波 19 张、三宫 17 张，控制台报错 0。

- **难波改了一处**：默认镜头从南侧看，南海 3F 挡住御堂筋线和近铁站台。南海整体东移，也更接近实地。改后重拍、重跑测试。
- **三宫没有因看图改动**。六座车站在默认视角里都看得见。
- 默认视角的英文标签较长，靠近左上角的说明框，没有互相遮住。
- 没有拍路线高亮和窄屏，标签重叠是目视检查，没有用脚本量。

截图：`E:\Workteree\SENKIRO-evidence\2026-12-23\p4-hub-namba\`、`E:\Workteree\SENKIRO-evidence\2026-12-23\p4-hub-sannomiya\`

### 未确认事项

全部逐条写在两个 `unconfirmed.ts` 里，包含查过哪些来源、模型怎么处理。`doorSyncAllowed` 均为 `false`。主要几条：

**难波**

- OCAT 通道东端标 B1F、西端标 B2F，JR 检票层又标 B1F。通道画在 B1F，JR 检票层单设 `OCAT B1F`。
- JR 西日本站内图返回 403，没有绕过。JR 检票口到站台只有大阪市列出的两部电梯，楼梯扶梯没有资料，未画。
- 近铁・阪神站台门没有记录，留空，不写“没有”。
- 南海降车站台的用途、0・1 番车挡位置、1 号电梯的 B1F 停靠、24 号出口电梯的时间都有出入。

**三宫**

- **JR 三ノ宮**：同样 403。检票口和电梯来自 2018 年以前的无障碍图，西口扶梯来自神户新闻。这是全单依据最弱的一块。
- **施工**：JR 新站楼建设中，按阪神 2025-12-31 的图建模，临时楼梯已注明日期。神户市的图已画上未完工的站楼和巴士总站，这些没有建模。
- 阪急不写层号，JR 站台层号也没有来源。阪急检票层按无障碍图定为 2F，两家站台画在 3F。
- ポートライナー检票层自家写 2F，神户市写三层高度。按自家的写。
- JR 西口与ポートライナー之间的天桥现在能否通行没有资料，不连。
- 唯一的推定连接：阪急西口到东口的地面道路。没有它，路线会穿过阪急付费区。
- 海岸线有没有站台门没有资料，留空。
- 实地各线是西南—东北走向。模型按官方图的画法放成水平，所以指北针只是大致方向。

站台门启用日期多数只引自维基百科，各社公告没有逐一打开。

## 3. Verification Results (Real Runs Only)

在代码提交 `b801a0b` 上运行，之后只增加了本报告。

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `pnpm check` | `0` | Biome 1333 个文件无问题；类型检查 27/27，无缓存 |
| `pnpm --filter @senkiro/data-stations test` | `0` | 6 个文件、61 项通过，其中难波 13 项、三宫 13 项 |
| `pnpm build` | `0` | 27/27，无缓存 |

合入后在集成树上的结果随合并提交号一起报给主控。两座枢纽还没有接进网页应用，只在预览页里看过。

## 4. Contract Requests

横滨报告 §4 已列的登记点和能力缺口同样适用，不重复。新增：

1. **跨层坡道**：通道不能改变楼层，OCAT 连接通道只能画在一层。建议支持带坡度的连接。
2. **按番线标车挡**：`terminus` 只能挂整座站台。阪神三宫 2 番是尽头线，同一站台的 1 番是贯通线，现在标不了。
3. **一条轨道两侧站台**：没有字段表示两座站台共用一条轨道。阪急三宫 2・3 番、南海降车站台都是这样，列车接入时需要。
4. **线路类别**：`LineClass` 没有新交通一类，ポートライナー暂用 `unknown`。
5. **建模工具归位**：`namba/hub-model.ts` 已被两个数据包使用。建议移到公共目录，后续枢纽共用。

## 5. Open-Source & Honesty Self-Check

- [x] 没有密钥、令牌、`.env` 或 `data/raw/`
- [x] 没有编造的车站、票价或时刻信息；未知用 `null`，推定标 `inferred`
- [x] 官方构内图只用来核对事实，没有描摹或入库；核对用的临时下载在仓外
- [x] 坐标是示意，数据、楼层备注和界面说明都写明不能量距离
- [x] OpenStreetMap 只取番线方位，按 ODbL 署名
- [x] 无合成票证数据

## 6. 来源

每条来源的网址、日期、条款和用途都在 `src/namba/sources.ts` 与 `src/sannomiya/sources.ts`。

| 枢纽 | 运营商 | 公共机构与其他 |
| --- | --- | --- |
| 难波 | 南海、近铁、阪神、Osaka Metro 的构内图；Osaka Metro 简体中文页 | 大阪市难波地区无障碍地图与文字版；交通エコモ財団；维基百科；OpenStreetMap；国土数值情报 |
| 三宫 | 阪急、阪神、神户市交通局的构内图与无障碍图；神户新交通车站页 | 神户市道路特定事业计划详图；中央区役所指路页；交通エコモ財団；神户新闻；维基百科；OpenStreetMap；国土数值情报 |
