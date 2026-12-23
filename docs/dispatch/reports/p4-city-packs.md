# Dispatch Report — P4-S6-C 京都、横滨、名古屋与大阪难波的城市包配置

- **Status**: `READY_FOR_MERGE`
- **Branch**: `claude/p4-city-packs-c1bdd7`（桌面版建立）
- **Worktree**: `E:\Workteree\SENKIRO\p4-city-packs-c1bdd7`
- **Base Commit**: `462d069`
- **Head Commit**: 本报告所在提交；最后一个代码提交为 `9738959`
- **Model Used**: Claude Opus 5.6
- **资料查阅日**: 2026-12-23

## 1. Owned Paths Check

除主控追加授权的一处外，改动全部在 `ownedPaths` 内：`YES`。`pnpm-lock.yaml`、schema 和现有三份 JSON 都没有改。

追加授权（主控，2026-12-23）：`http-fetcher.ts` 的 `DEFAULT_USER_AGENT` 从 `senkiro-city-3d-compiler/0 (offline city pack compiler)` 改为 `city-pack-compiler/0`。只改了这个常量，单独提交；没有测试断言旧值。

```text
docs/dispatch/reports/p4-city-packs.md
packages/city-3d-compiler/src/compiler/sources/http-fetcher.ts
packages/city-3d-core/src/builtin-city-packs.ts
packages/city-3d-core/src/city-packs/kyoto-station-shijo.json
packages/city-3d-core/src/city-packs/nagoya-meieki-sakae.json
packages/city-3d-core/src/city-packs/osaka-namba.json
packages/city-3d-core/src/city-packs/yokohama-minatomirai.json
packages/city-3d-core/tests/city-pack-config.test.ts
packages/world-3d-motion/tests/smooth-track.test.ts
```

`world-3d-motion` 只改了一条断言：原来写死三座城市的分带 `[6674, 6677, 6680]`，现在按登记顺序逐城核对 `[cityId, epsg]`。该用例的长度、切线和曲率阈值都没有动。

## 2. Milestones Completed

- [x] M1 京都、横滨、名古屋配置与登记：`2887d6e`
- [x] M2 大阪难波配置：`dc15715`
- [x] M3 编译可行性与本报告

## 3. 四城数据

| 城市 | 分带 | PLATEAU 年度 / 规格 | 列入的建筑 LOD | 道路 | 设备、树木、桥 | 瓦片：走廊 / 全 bbox |
|---|---|---|---|---|---|---|
| 京都 `kyoto-station-shijo` | VI · 6674 | 2025 / 5.0 | 左京 2；中京、东山、下京 2–3；南 2 | LOD1 全市；LOD3 局部 | LOD3 局部 | 79 / 165 |
| 横滨 `yokohama-minatomirai` | IX · 6677 | 2024 / 4.1 | 神奈川 2；西、中 2–3 | LOD1 全市；LOD3 局部 | LOD3 | 66 / 182 |
| 名古屋 `nagoya-meieki-sakae` | VII · 6675 | 2022 / 4.1 | 五区都是 2 | LOD1 全市 | 无 | 82 / 128 |
| 大阪难波 `osaka-namba` | VI · 6674 | 2025 / 5.0 | 西、浪速 2；中央 2–3；天王寺 1 | LOD1 全市 | 无 | 57 / 80 |

### 行政区占 bbox 的比例

按国土数值情报 N03-2026（2026-01-01）在每个 bbox 内取 250×250 个点计算。

| 城市 | 占比 |
|---|---|
| 京都 | 下京 39.16%、东山 30.10%、中京 18.86%、南 10.33%、左京 1.56% |
| 横滨 | 西 49.01%、神奈川 20.96%、中 16.56%；其余 13.47% 不属任何区（海面） |
| 名古屋 | 中 47.68%、中村 37.17%、西 7.54%、东 6.82%、中川 0.78% |
| 难波 | 浪速 50.64%、中央 36.47%、西 9.98%、天王寺 2.92% |

占到面积的区全部列入，没有遗漏。编译器按约 1 km 网格读 CityGML，不按区筛选，所以 bbox 边缘的邻区建筑本来就会编入；列全各区才能让瓦片包的来源记录与实际相符。

### 与调研草案的差别

1. **补上左京区 `26103_bldg_lod2` 与中川区 `23110_bldg_lod2`。** 草案因占比小没有列。
2. **难波不列 LOD3 道路、设备和树木。** 调研 §1.8 说大阪这几个图层「包围盒含难波」。逐层展开后，根包围盒确实盖到难波，但 bbox 内的叶子瓦片是 0；CityGML 压缩包里这六个网格也没有 `frn`、`veg` 文件。道路改用覆盖全市的 `27100_tran_lod1`。
3. **车站编号补齐。** 草案写成 `null` 的 8 个站（新高岛、港未来、樱木町，以及名古屋全部），现在都能在 `@senkiro/data-japan/stations` 查到。该目录在调研之后才合入。四份配置里没有 `null`。
4. **坐标重算为 N02-25 站台线段的长度中点**，与全国目录口径一致。改动最大的是横滨 JR，约 44 m；名古屋 JR 约 51 m；其余在 10 m 以内。
5. **横滨走廊改从港未来线自己的站台出发。** 草案用的是 JR 站台。新增锚点 `yokohama-minatomirai-line`。
6. **京都烏丸线补上五条站。** 草案从京都直接跳到四条。

### 线路走向与车站顺序

沿 N02-25 线路几何求最短路，六条走廊的车站都在线上，顺序正确。

| 走廊 | 区间 | 直线 m | 线路 m | 营业公里 |
|---|---|---|---|---|
| 烏丸线 | 京都→五条→四条 | 975、821 | 893、839 | 1.0、0.8 |
| 阪急京都线 | 烏丸→京都河原町 | 757 | 731 | 0.9 |
| 港未来线 | 横滨→新高岛→港未来 | 623、720 | 831、747 | 0.8、0.9 |
| 东山线 | 名古屋→伏见→荣 | 1275、1022 | 1533、1025 | 1.4、1.0 |
| 千日前线 | 樱川→难波→日本桥 | 828、659 | 925、614 | 1.1、0.7 |
| 近铁难波线 | 大阪难波→近铁日本桥 | 653 | 625 | 0.8 |

「线路」一列在线路顶点之间计算，起止点取离站台中点最近的顶点，所以会比直线短几十米。烏丸、阪急、近铁的营业公里取自仓内 `data-kansai` 的 `operating-km.ts`；另外三条取自日文维基百科的线路条目（[港未来线](https://ja.wikipedia.org/wiki/横浜高速鉄道みなとみらい線)、[东山线](https://ja.wikipedia.org/wiki/名古屋市営地下鉄東山線)、[千日前线](https://ja.wikipedia.org/wiki/Osaka_Metro千日前線)，2026-12-23 读取，CC BY-SA，仅引用里程数字）。**这三条没有找到公司官网的逐站里程。**

测试容差：直线距离不超过营业公里加 0.1 km，不小于营业公里的 70%。下限由弯道和站台中点偏移决定，最紧的是千日前线樱川→难波（75%）。

相邻锚点之间是直线。港未来线在横滨站外最多偏离实际线路 218 m，东山线在名古屋站外最多偏离 307 m，都在各自 500 m 的走廊宽度内。**这些折线只用来选瓦片，不能当轨道。**

## 4. 数据网址

2026-12-23 请求四份配置里的全部网址，包括 bbox 内每一张 DEM 瓦片和抽查的航拍瓦片，共 139 个：131 个 206，7 个 200。余下 1 个是国土地理院大地水准面页，Python 因服务器的旧式 TLS 协商无法连接，改用 `curl` 得到 200。没有失效网址。

| 城市 | DEM5A z15 | DEM10B z14 | 航拍 z18（抽查） |
|---|---|---|---|
| 京都 | 12/12 | 4/4 | 4/4 |
| 横滨 | 16/16 | 6/6 | 4/4 |
| 名古屋 | 15/15 | 6/6 | 4/4 |
| 难波 | 9/9 | 4/4 | 4/4 |

另外展开了全部 3D Tiles 图层的瓦片树：最终列入的每个图层在各自 bbox 内都有叶子瓦片。

## 5. 编译可行性

编译器支持 `--tiles=tx_ty`，可以只编一小块。CityGML 压缩包（1.6–2.8 GB）通过 Range 请求只取需要的网格，没有整包下载；整文件下载的只有 OSM 区域包，都不到 1 GB。

每城试编一块 256 m 瓦片，输出在 `E:\Workteree\SENKIRO-packs\city-trial\<cityId>\`，没有进 Git。`compile` 与 `verify` 退出码都是 0。

| 城市 | 瓦片 | 位置 | 建筑（实际 LOD） | 道路三角形 | 树 / 设备 | 地形缺值 | 大小 |
|---|---|---|---|---|---|---|---|
| 京都 | `-87_-440` | JR 京都站 | 28（LOD2） | 1995 | 1 / 5 | 0 | 0.7 MiB |
| 横滨 | `-72_-235` | 港未来站 | 14（LOD2） | 4976 | 232 / 2 | 0 | 0.7 MiB |
| 名古屋 | `-101_-360` | 名铁、近铁名古屋站 | 15（LOD2 10、LOD1 5） | 4986 | 0 / 11 | 0 | 0.7 MiB |
| 难波 | `-180_-578` | Osaka Metro 难波站 | 144（全部 LOD1） | 10081 | 0 / 13 | 0 | 0.9 MiB |

地形全部来自 DEM5A。OSM 快照：关西、中部是 2026-12-22，关东是本机缓存的 `kanto-261220`。只编了单块瓦片，**没有验证相邻瓦片的接缝，也没有在渲染器里看过画面**。耗时几乎都在下载（当时约 0.3–1.3 MB/s），不能用来估算全量编译时间。

### 实际建筑 LOD

目录里的图层名只说明「该区有 LOD2」，不代表处处都有。下表逐栋统计 bbox 内 CityGML 的几何，口径与编译器相同。

| 城市 | bbox 内建筑 | LOD2 | LOD1 | 说明 |
|---|---|---|---|---|
| 京都 | 35390 | 34592（98%） | 798（2%） | 最完整 |
| 横滨 | 14900 | 3647（24%） | 11253（76%） | 车站东侧、港未来、樱木町多为 LOD2；车站西南的住宅区几乎全是 LOD1 |
| 名古屋 | 14794 | 4984（34%） | 9810（66%） | LOD2 集中在名站到荣之间；荣以东基本是 LOD1 |
| 难波 | 11341 | 1601（14%） | 9740（86%） | **北纬 34.6667° 以南一栋 LOD2 都没有**，南海难波站、难波公园一带只有方盒 |

### 给 P4-S6-B 的命令

在 `packages\city-3d-compiler` 下运行：

```powershell
node --max-old-space-size=12288 src/cli.ts compile --city kyoto-station-shijo --out E:\Workteree\SENKIRO-packs\kyoto-station-shijo
```

```powershell
node --max-old-space-size=12288 src/cli.ts compile --city yokohama-minatomirai --out E:\Workteree\SENKIRO-packs\yokohama-minatomirai
```

```powershell
node --max-old-space-size=12288 src/cli.ts compile --city nagoya-meieki-sakae --out E:\Workteree\SENKIRO-packs\nagoya-meieki-sakae
```

```powershell
node --max-old-space-size=12288 src/cli.ts compile --city osaka-namba --out E:\Workteree\SENKIRO-packs\osaka-namba
```

编完用 `node src/cli.ts verify --pack <目录>` 校验。

### 预计下载量（默认走廊范围）

| 城市 | 建筑 CityGML（压缩 → 解压） | 设备 + 树木 | OSM 区域包 | 航拍 / DEM 瓦片数 |
|---|---|---|---|---|
| 京都 | 149 MB → 1.86 GB | 35 MB → 266 MB | 关西 358 MB | 约 532 / 21 |
| 横滨 | 87 MB → 0.94 GB | 7 MB → 61 MB | 关东 532 MB | 约 441 / 22 |
| 名古屋 | 57 MB → 0.70 GB | 无 | 中部 526 MB | 约 442 / 21 |
| 难波 | 31 MB → 0.63 GB | 无 | 关西，与京都共用 | 约 330 / 21 |

数字来自压缩包目录和瓦片网格计算，不含目录本身的几 MB。航拍数按外接矩形计，实际略少。合计约 1.8 GB。

## 6. 已知缺口

- **横滨不能用 `--scope bbox` 编译。** 见 §7 第 1 条。默认走廊范围不受影响。
- **名古屋**只有 2022 年度，没有 LOD3，也没有设备、树木和桥梁。行道树与路灯只能来自 OSM。
- **难波**没有 PLATEAU 设备和树木，南半部建筑只有 LOD1（见 §5）。要做南海难波一带的近景，需要另找建筑来源或手工精模。
- **LOD3 建筑目前用不上**：带 LOD3 的建筑同时有 LOD2，而编译器优先取 LOD2。涉及 bbox 的网格里，京都有 138 栋（全在祇园四条所在网格），横滨 127 栋，难波 0 栋；难波的 `27128_bldg_lod3` 图层在 bbox 内有瓦片，但对应 CityGML 里没有 LOD3 几何。
- **京都 LOD3 道路与设备**只在 135.7710–135.7752 E、35.0039–35.0067 N，即鸭川东岸祇园四条一带。调研写的「四条河原町」偏西了；河原町和京都站都不在里面。
- **横滨 LOD3 道路**在 bbox 内只到马车道、关内一侧（139.6328 E 以东、35.4503 N 以南），不含横滨站和港未来。
- **当前编译器不使用道路和桥梁图层**：只读 `bldg`、`veg`、`frn`，道路面来自 OSM。`tran` 与 `brid` 条目目前只作数据登记。
- `citygmlZipUrl` 沿用现有三城的 `-latest` 写法，PLATEAU 更新后内容会变；瓦片包的清单会记录实际解析到的文件。

## 7. Contract Requests

1. **编译器无法读取解压后超过 512 MB 的 GML。** `plateau-source.ts` 把整个文件解码成一个字符串，而 V8 的上限是 0x1fffffe8（约 5.37 亿）个字符。横滨 `udx/frn/53391530_frn_6697_op.gml` 解压后 659.6 MB。实际编译 bbox 东南角的瓦片 `-71_-239`，在 `plateau-source.ts:56` 报 `Cannot create a string longer than 0x1fffffe8 characters`，退出码 1。需要改成分段解析。3D V3 合流后处理即可，不挡 P4-S6-B 的走廊编译。
2. `city-3d-core` 的测试用相对路径引用 `data-japan/src`，与 `fare-engine` 现有写法相同，没有改 `package.json`。代价是只改 `data-japan` 时，Turbo 可能沿用 `city-3d-core` 的测试缓存。想消除的话，可以给 `city-3d-core` 加一条开发依赖。

## 8. Verification Results (Real Runs Only)

在本工作树：

| 命令 | 退出码 | 结果 |
|---|---|---|
| `city-3d-core`：`pnpm test` | 0 | 127 条通过 |
| `city-3d-core`：`pnpm typecheck` | 0 | |
| `city-3d-compiler`：`pnpm test` | 0 | 174 条通过 |
| `city-3d-compiler`：`pnpm typecheck` | 0 | |
| `world-3d-motion`：`pnpm test` | 0 | 64 条通过；改断言前有 1 条失败（城市数量写死） |
| `world-3d-motion`：`pnpm typecheck` | 0 | 在 M1 时运行；M2 只多加一行断言，由集成树复查 |
| `world-3d-renderer`：`pnpm test` | 0 | 17 条通过，未改该包 |
| `pnpm exec biome check --error-on-warnings .` | 0 | 全仓 |
| 编译器 `compile` / `verify`，四城各一块 | 0 / 0 | 见 §5 |
| 编译器 `compile`，横滨 `-71_-239` | 1 | 预期中的失败，见 §7 |

集成树的 `pnpm check`、`pnpm test`、`pnpm build` 在合入后运行，退出码与网页入口包体对比写在回交消息里，不在本文件中预填。

没有做：全量瓦片编译、相邻瓦片接缝检查、渲染器画面检查、Playwright。

## 9. Open-Source & Honesty Self-Check

- [x] 没有提交密钥、`.env`、原始下载或瓦片
- [x] 没有编造车站、坐标或里程；三条线路的里程来源已注明是维基百科
- [ ] 对外请求不带项目信息：**有一段时间没有做到**，见下

### 旧客户端标识的影响范围

编译器原来的标识 `senkiro-city-3d-compiler/0 (offline city pack compiler)` 含项目名，我在试编途中才发现。发现后停掉了试编，用预加载脚本换成通用标识续跑，源码随后也改了。标识里没有姓名或邮箱。带旧标识的请求如下：

| 运行 | 收到旧标识的网站 |
|---|---|
| 读四城 CityGML 压缩包目录 | `api.plateauview.mlit.go.jp`、`assets.cms.plateau.reearth.io` |
| 横滨试编（港未来一块，从头到尾） | 上面两个，加 `cyberjapandata.gsi.go.jp` |
| 横滨第二块（中途停掉，只读到建筑） | 同上 |
| 京都、名古屋试编的前半段（停掉前） | 上面三个，加 `download.geofabrik.de` |

横滨用的关东 OSM 包来自本机缓存，那次没有请求 Geofabrik。网址核对脚本用的一直是通用标识 `research-link-check/1.0`。V3 阶段编东京、大阪、札幌时，编译器同样会带旧标识，那部分不在本单范围。
