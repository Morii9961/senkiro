# Dispatch Report — P4-S6-B1 城市编译器加固与六城瓦片编译

- **Status**: `READY_FOR_MERGE`
- **Branch**: `claude/p4-city-tiles-build-a20817`（桌面版建立）
- **Worktree**: `E:\Workteree\SENKIRO\p4-city-tiles-build-a20817`
- **Base Commit**: `3db9624`（并已通过 `--no-ff` 同步合入 `integration/phase-4 @ 0be377a`，合并提交 `b4bf959`）
- **Head Commit**: 本报告所在提交；最后一个代码提交为 `319cd0f`
- **Model Used**: Claude Opus 5.6（主施工）/ Gemini（最终收口核验）

## 1. Owned Paths Check

最终改动全部在 `ownedPaths` 内：`YES`。

```text
docs/dispatch/reports/p4-city-tiles-build.md
packages/city-3d-compiler/README.md
packages/city-3d-compiler/src/**
packages/city-3d-compiler/tests/**
packages/city-3d-core/src/city-packs/osaka-loop-line.json
packages/city-3d-core/src/city-packs/tokyo-yamanote-loop.json
packages/city-3d-core/tests/city-pack-config.test.ts
```

中途有过两处写区外的单行改动：`world-3d-motion` 的一条城市清单断言，和 `world-3d-runtime` 的 `street-glow.ts` 的一处注释。主控当时批准，后来改为不登记全环配置，两处都已在 `117599b` 撤回。瓦片、原始下载都没有进 Git；`packs/tokyo-yamanote-west` 没有动。

## 2. Milestones

- [x] M1 重试与断点续编：`83147d1`；补 `--retries`：`d972e49`
- [x] M2 按建筑分段解析：`0b09131`
- [x] M3 六城瓦片：全部编完并通过校验；配套 `index` 命令 `0d7cbcd`，超长建筑修复 `2572382`，水面瓦片修复 `319cd0f`
- [x] M4 全环配置（只干跑）：`e438db3`、`117599b`

M1、M2 先合入一次（`b47333c`），札幌、难波、梅田三城再合入一次（`04094cc`）。

## 3. 编译器改动

1. **重试**：读取内容、查大小、解析跳转三种请求共用一套重试。断网和 5xx 会重试，404 等立即报错。只有应答成功的地址才写进缓存。次数用 `--retries` 指定，默认 3，单次等待上限 30 秒。
2. **断点续编**：原来没有，新加。每编完一块就在 `<输出>/.compile-state/` 记一笔；重跑时先核对大小、CRC-32 并解码，通过才保留。配置、选项、瓦片清单或来源文件变了，旧进度作废。**改编译器代码不会使旧进度失效**，需要手动删掉该目录，README 已写明。续编后清单里的 `compileSeconds` 只算最后一次。
3. **分段解析**：按字节扫描 CityGML，一次取一个要素，不再把整个文件变成一个字符串。
4. **`index` 命令**：校验整包后写出 `pack-index.json`。
5. **超长建筑**：建筑原来整栋归到中心所在的瓦片，最多可伸出 256 m。六城走廊里有两栋超出，编译会报 `BLDG … is not tile-local` 并退出。现在只把这种建筑沿瓦片边界切开，每块瓦片持有自己那一段，`gml:id` 相同；其余建筑不受影响。

| 城市 | `gml:id` | 几何 | 尺寸 | 位置（按坐标推断） |
|---|---|---|---|---|
| 梅田，分在 5 块 | `bldg_bb1be735-c56b-40cd-b47c-e9df6b4fe5bd` | LOD1，高 9.5 m | 81 × 885 m | 天满至天神桥筋六丁目，应为天神桥筋的拱廊 |
| 京都，分在 3 块 | `bldg_715decd8-65ed-44b0-a98f-a2a3e87c8c7f` | LOD2，高 66.3 m | 478 × 92 m | 京都站，应为车站大楼 |

被切开的建筑在它碰到的每块瓦片里各计一次，所以这两城的建筑总数会略多于实际栋数。墙面贴图的横向坐标以瓦片为原点，切口处的花纹可能错开，没有在渲染器里看过。

6. **水面瓦片**：横滨港里的 `-69_-234` 整块没有高程数据，原编译器会报错退出；包外一圈里另有 3 块同样如此。现在整块如实写成「缺值」，光照探针标为无效，不编造高度。两种情况仍然报错：这种瓦片上有建筑，或整包都没有高程。

### 新旧输出对比

各取走廊中部相邻两块，用 `3db9624` 的旧编译器和新编译器各编一次，逐文件比 SHA-256（清单只去掉耗时一项）。

| 城市 | 瓦片 | 文件 | 结果 |
|---|---|---|---|
| 札幌 | `-289_-404`、`-288_-404` | 9 | 逐字节相同 |
| 难波 | `-177_-578`、`-176_-578` | 9 | 逐字节相同 |
| 梅田 | `-178_-563`、`-177_-563` | 9 | 逐字节相同 |
| 京都 | `-86_-435`、`-85_-435` | 9 | 逐字节相同 |
| 横滨 | `-73_-233`、`-72_-233` | 9 | 逐字节相同 |
| 名古屋 | `-94_-360`、`-93_-360` | 9 | 逐字节相同 |

横滨原定的两块含上述水面瓦片，旧编译器在那里会失败，所以换了两块。各城编译时的代码版本不同（见 §4 的「编译器提交」）。本次收口已移除临时目录 `packages/city-3d-compiler/.baseline/`（不入 Git），未重跑旧版对比，改以全量 6/6 `verify` 与 `@senkiro/contracts` `pack-index.json` SHA-256 核对终验。

### 大文件解析

横滨 `bbox` 全范围：182 块瓦片，44,811 栋建筑、387 棵树、7,026 件设备，最大的 GML 解压后 629 MiB。解析 29 秒，工作集峰值 1.86 GB，退出码 0。旧编译器在同一批文件上会失败（见 [四城配置报告](p4-city-packs.md) §7 第 1 条）。这里只验证了解析，没有编 `bbox` 全部瓦片。

## 4. 城市瓦片

输出在 `E:\Workteree\SENKIRO-packs\<cityId>\`，版本 `2026.12.24-1`。本次收口逐城实跑 `node packages/city-3d-compiler/src/cli.ts verify --pack <dir>`（6/6 退出 0），并用 `@senkiro/contracts` 的 `parseResourcePackIndex` 与 `assertResourcePackFiles` 逐文件复核 `pack-index.json`（`kind: "city-3d"`、`schemaVersion: 1`、字节数与全量 SHA-256、无未登记多余文件，6/6 通过）。

| | 札幌 `sapporo-chuo` | 难波 `osaka-namba` | 梅田 `osaka-umeda-loop` |
|---|---|---|---|
| 瓦片（与计划一致） | 46 | 57 | 88 |
| 建筑 | 2,975 | 10,050 | 13,158（实际 13,154 栋） |
| LOD1 / LOD2 | 1,224（41.1%）/ 1,751（58.9%） | 8,417（83.8%）/ 1,633（16.2%） | 11,885（90.3%）/ 1,273（9.7%） |
| 包大小（瓦片 / 含清单） | 47.83 / 47.92 MiB | 47.10 / 47.20 MiB | 76.72 / 76.87 MiB |
| 最大瓦片 | `-285_-408`，1.77 MiB | `-179_-577`，1.32 MiB | `-176_-560`，1.41 MiB |
| 最大单个文件 | `tile.senk3d`，1.58 MiB | `tile.senk3d`，1.11 MiB | `tile.senk3d`，1.21 MiB |
| 接缝 / 最大高差 | 77 / 0 m | 97 / 0 m | 153 / 0 m |
| 地形缺值 | 0 | 0 | 0 |
| 地形取样 DEM5A / DEM10B | 128,624 / 590 | 155,910 / 4,203 | 240,114 / 7,078 |
| 路灯 / 树 / 设备 | 1,128 / 1,872 / 596 | 17 / 142 / 384 | 163 / 879 / 1,019 |
| 耗时（清单值） | 371.7 秒 | 348.7 秒（最后一次） | 179.4 秒 |
| 内存峰值：提交 / 工作集 | 未记录（首次编译未开监测） | 未记录（首次编译未开监测） | 1.30 / 1.22 GB |
| 索引文件数 | 185 | 229 | 353 |
| 编译器提交 | `117599b` | `117599b` | `2572382` |

| | 京都 `kyoto-station-shijo` | 横滨 `yokohama-minatomirai` | 名古屋 `nagoya-meieki-sakae` |
|---|---|---|---|
| 瓦片（与计划一致） | 79 | 66 | 82 |
| 建筑 | 19,076（实际 19,074 栋） | 3,854 | 10,575 |
| LOD1 / LOD2 | 0 / 19,076（100%） | 2,521（65.4%）/ 1,333（34.6%） | 6,259（59.2%）/ 4,316（40.8%） |
| 包大小（瓦片 / 含清单） | 82.38 / 82.52 MiB | 43.46 / 43.58 MiB | 74.11 / 74.25 MiB |
| 最大瓦片 | `-89_-441`，1.48 MiB | `-78_-233`，1.08 MiB | `-100_-361`，1.36 MiB |
| 最大单个文件 | `tile.senk3d`，1.33 MiB | `tile.senk3d`，0.85 MiB | `tile.senk3d`，1.13 MiB |
| 接缝 / 最大高差 | 136 / 0 m | 112 / 0 m | 142 / 0 m |
| 地形缺值 | 0 | 12,253 个取样（6.61%），在 13 块瓦片 | 0 |
| 地形取样 DEM5A / DEM10B | 218,242 / 3,669 | 160,553 / 12,588 | 228,837 / 1,501 |
| 路灯 / 树 / 设备 | 261 / 933 / 961 | 310 / 2,303 / 528 | 32 / 129 / 996 |
| 耗时（清单值） | 105.6 秒 | 103.6 秒 | 138.0 秒 |
| 内存峰值：提交 / 工作集 | 1.79 / 1.74 GB | 1.66 / 1.55 GB | 1.66 / 1.60 GB |
| 索引文件数 | 317 | 265 | 329 |
| 编译器提交 | `cb4a158` | `319cd0f` | `cb4a158` |

六城合计 418 块瓦片，瓦片正文 371.60 MiB（含 `pack-manifest.json` 的 1,678 个索引文件合计 372.33 MiB），建筑记录 59,688 条。

- 横滨的缺值都在临海瓦片。`-69_-234` 100%、`-69_-235` 99.4%、`-69_-236` 59.7%、`-70_-233` 36.4%，其余 9 块更低。前两块没有建筑。
- 接缝高差是 `verify` 对相邻瓦片共边地形的比较，不含建筑和道路。
- **没有在渲染器里看过画面。**
- 札幌、难波首次编译时未开启内存监测，且仓内与证据目录均无事后重编内存日志，此处如实标注为未记录。
- 梅田、京都、横滨、名古屋几乎全程走本机缓存；札幌、难波含下载，不能直接相比。梅田先前的多次中断（断网、内存不足、超长建筑报错）没有计入，修复后清掉旧进度整城重编。
- 难波因断网分三次编完，三次约 765、180、349 秒；清单里只有最后一次。

### 来源与许可

| 城市 | PLATEAU CityGML | OSM |
|---|---|---|
| 札幌 | `01100_sapporo-shi_city_2020_citygml_7_op.zip`，12 个文件 | `hokkaido-261222` |
| 难波 | `27100_osaka-shi_city_2025_citygml_1_op.zip`，16 个文件 | `kansai-261222` |
| 梅田 | 同上，建筑 16 个、树木与设备各 3 个文件 | `kansai-261222` |
| 京都 | `26100_kyoto-shi_city_2025_citygml_1_op.zip`，建筑 20 个、树木 1 个、设备 5 个文件 | `kansai-261222` |
| 横滨 | `14100_yokohama-shi_city_2024_citygml_2_op.zip`，建筑 20 个、树木 2 个、设备 3 个文件 | `kanto-261220` |
| 名古屋 | `23100_nagoya-shi_city_2022_citygml_4_op.zip`，15 个文件 | `chubu-261222` |

| 来源 | 许可 | 用于 |
|---|---|---|
| PLATEAU | 公共数据利用规约（第 1.0 版），与 CC BY 4.0 兼容 | 六城 |
| OpenStreetMap | ODbL-1.0 | 六城 |
| 国土地理院 DEM5A、DEM10B、无缝航拍 | 国土地理院内容利用规约 | 六城 |
| 国土数值情报 N02 | N02-25：CC BY 4.0（难波、京都、横滨、名古屋）；N02-24：公共数据利用规约，与 CC BY 4.0 兼容（梅田） | 锚点坐标 |
| Wikidata | CC0-1.0 | 札幌锚点坐标 |

## 5. 全环计划（只干跑，没有编译）

| 项目 | 山手线全环 | 大阪环状线全环 |
|---|---|---|
| 配置 | `tokyo-yamanote-loop.json` | `osaka-loop-line.json` |
| 走廊瓦片（全 bbox） | 759（2,065） | 484（1,190） |
| 建筑 CityGML | 246 个，1,342 MB → 17,397 MB | 80 个，160 MB → 3,642 MB |
| 最大单个建筑文件 | 251 MB | 90 MB |
| 树木 CityGML | 24 个，27 MB → 261 MB | 3 MB |
| 设备 CityGML | 47 个，230 MB → 2,123 MB | 3 MB |
| 航拍 / DEM 瓦片 | 3,574 / 148 | 2,246 / 91 |
| OSM 区域包 | 关东 532 MB | 关西 358 MB |
| 预计下载量 | 约 2.2 GB | 约 0.6 GB |
| 预计编译耗时（素材已在本机） | 约 17–27 分钟 | 约 9–15 分钟 |

「→」前后分别是压缩包内大小与解压后大小。航拍和 DEM 按本机缓存的平均体积（每张约 17 KB 和 51 KB）计入下载量。耗时按后四城的实测推算：每块瓦片 0.98–1.75 秒，准备阶段按京都每秒约 73 MB CityGML 计；不含下载。

**山手线全环的内存没有把握。** 编译器会把整个范围的建筑一次读进内存；京都 2.1 GB 的 CityGML 峰值为 1.79 GB，山手线有约 19.8 GB，很可能超过 4 GB 堆上限。编之前应先放宽上限试跑，或分段编。也没有查过两条全环里有无其他会让编译失败的数据；只确认了高程：大阪没有缺值，山手线有 5 块临海瓦片部分缺值，包外一圈有 1 块整块缺值，都能处理。

两份配置共 91 个数据网址都有应答（两个首次超时，复查为 206）。行政区按 N03-2026 与走廊瓦片的重叠选定：东京 13 区，大阪 16 区。

**两份配置没有登记为内置城市，用 `plan --config <文件>` 干跑。** 本次收口重新实跑 `node packages/city-3d-compiler/src/cli.ts plan --config <文件>`（及 `--scope bbox`），四条命令全部退出 0：`tokyo-yamanote-loop` 为 759 块走廊瓦片（2,065 块 bbox 瓦片），`osaka-loop-line` 为 484 块走廊瓦片（1,190 块 bbox 瓦片）。登记后运动包会把站间直线当线路跑：大崎折角 103°，弁天町 91°，平滑后半径只有约 8–14 m，航向步长 0.268 rad（上限 0.05），列车还会互相重叠。要登记，得先有真实线形。核心包的测试确认两份配置有效，且不在内置清单里。

## 6. 已知缺口与偏差

- 实际堆上限用 4 GB，不是派单书说的 12 GB；新解析器下够用。
- 本机内存曾多次见底，监测脚本在提交余量低于 2 GB 时停掉我自己的编译，再续编。没有停过别人的程序。
- **横滨的水面是空的。** 缺值处没有地形网格，也就贴不上航拍；路面同样跳过，共 1,557 个碎片，跨水的桥段因此缺路面。接入时需要另铺水面。
- 编译器仍不使用 PLATEAU 道路和桥梁图层，道路面来自 OSM。
- `citygmlZipUrl` 用的是 `-latest` 地址，日后重编可能得到新数据；清单记录了这次实际解析到的文件。

## 7. Contract Requests

无。

## 8. Verification Results (Real Runs Only)

本次收口（合并 `integration/phase-4 @ 0be377a` 至 `b4bf959`、清理 `packages/city-3d-compiler/.baseline/` 后，设置 `$env:TURBO_CACHE_DIR = 'E:\Workteree\SENKIRO\p4-city-tiles-build-a20817\.turbo\cache'`）：

| 命令 | 退出码 | 结果 |
|---|---|---|
| `node packages/city-3d-compiler/src/cli.ts verify --pack <六城>` | 0 | 6/6 通过，最大接缝高差均为 `0 m` |
| `@senkiro/contracts` `parseResourcePackIndex` + `assertResourcePackFiles`（六城 `pack-index.json`） | 0 | 6/6 通过，1,678 个索引文件字节数与 SHA-256 全部一致，无未登记多余文件 |
| `node packages/city-3d-compiler/src/cli.ts plan --config <两全环>`（走廊及 `--scope bbox`） | 0 | 山手线 759（bbox 2,065），大阪环状线 484（bbox 1,190） |
| `pnpm check` | 0 | Biome 检查 1,574 文件无问题；Turbo typecheck 28/28 通过 |
| `pnpm --filter @senkiro/city-3d-compiler test` | 0 | 16 个文件，193 条通过（22.14s） |
| `pnpm --filter @senkiro/city-3d-core test` | 0 | 5 个文件，141 条通过（797ms） |
| `pnpm --filter @senkiro/city-3d-compiler build` | 0 | `tsc -p tsconfig.build.json` |
| `pnpm --filter @senkiro/city-3d-core build` | 0 | `tsc -p tsconfig.build.json` |

以下为先前里程碑记录（历史参考）：

| 命令 | 退出码 | 结果 |
|---|---|---|
| `city-3d-compiler`：`vitest run`（排除临时的旧源码副本） | 0 | 16 个文件，193 条通过 |
| `city-3d-compiler`：`tsc --noEmit` | 0 | |
| `city-3d-compiler`：`biome check src tests` | 0 | |
| `city-3d-core` / `world-3d-motion` / `world-3d-runtime` 测试（`117599b`） | 0 | 141 / 64 / 105 条通过 |
| 横滨 `bbox` 解析 | 0 | 见 §3 |
| `compile` / `verify` / `index`，六城 | 0 / 0 / 0 | 见 §4 |

首次合入（`b47333c`）后在集成树：`pnpm check` 0，`pnpm build` 0，`pnpm test` **1**。带 `--continue` 重跑仍为 1，55 个任务中 52 个通过；失败的是 `route-engine` 性能基准（179 ms，上限 100 ms）、`data-japan` 的 `postgis.test.ts` 钩子超时、`apps/web` 的 `assets-plugin.test.ts` 工作进程崩溃。三项单独重跑都通过（1/1、5/5、4/4）。

第二次合入（`04094cc`）后：`pnpm check`、`pnpm test`、`pnpm build` 都是 0，55 个任务全部通过。`check` 之后另有分支合入 `b2a0ea0`，所以 `test` 和 `build` 基本是在 `b2a0ea0` 上跑的，它包含本单改动。

没有做：渲染器画面检查、Playwright、全环编译、全仓 `pnpm test`（因当前空闲虚拟内存约 4.3 GB，按防内存耗尽规则仅跑 scoped 单测与 `pnpm check`）。

## 9. Open-Source & Honesty Self-Check

- [x] 没有提交密钥、`.env`、原始下载或瓦片
- [x] 对外请求只用通用客户端标识，没有注册账号
- [x] 走廊折线只用来选瓦片
- [x] 没跑的、没看的都在上面写明；推断的建筑名称已标为推断
