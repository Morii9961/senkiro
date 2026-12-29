# Dispatch Report — P4-S6-I

- **Status** PAUSED_QUOTA，2026-12-27 20:49 最终收线，详见 §10。
- **Branch** cx/p4-city-loops
- **Base Commit** 8b2f3a65015bf5e6653e68268f92e92c254a1176
- **Head Commit** 本报告所在提交
- **Model Used** Codex

## 1. Owned Paths Check

YES。本报告以及 packages/city-3d-compiler 下 README.md、src/cli.ts、src/compiler/{building-buckets,gi-probe-baker,pack-compiler,plateau/plateau-source}.ts、tests/plateau.test.ts。未改六城清单、依赖、锁文件、契约或 STATUS。

## 2. Milestones Completed

- [ ] M1 已实现按 CityGML 文件读入、按 ID 首次出现去重、逐文件投影与逐瓦片分桶。CLI 以 --cache-dir 为仓外临时目录，按来源顺序读取含 128 m 光照邻区的投影几何，成功或异常退出时清理。保留原 loadBuildings 接口。点要素、OSM 和地形仍按范围持有。尚未实测 3 GB 上限或京都、梅田逐字节等价。
- [ ] M2/M3 只做 N02-25 RailroadSection 线形预查。仓外 cycles.py 读取 E:/Workteree/SENKIRO-raw/n02/N02-25_GML.zip，按共享顶点建图，以站序筛选简单环。大阪 407 个点、1 条候选，东京山手線、東海道線、東北線有 432 条候选。距离排序仅用于排查，不能据此认定实际股道。尚无登记、全环运行或编包。
- [ ] M4 横滨水面与桥段、M5 两种七区方案均未实施。

## 3. Verification Results (Real Runs Only)

- pnpm install --frozen-lockfile --prefer-offline --ignore-scripts 退出 0。此前内存守卫退出 3 时没有启动安装。
- node --check 六个变更 TS 文件、git diff --check 退出 0。
- pnpm --filter @senkiro/city-3d-compiler typecheck 退出 0。
- pnpm --filter @senkiro/city-3d-compiler test --maxWorkers=2 两次退出 0，均 16 文件 195 项通过，第二次在格式修正后运行。
- Biome 首次参数合并路径错误 1，明确路径后格式修正仍有七项风格问题 1。修正后 pnpm exec biome check packages/city-3d-compiler/src packages/city-3d-compiler/tests 退出 0，63 文件。
- 未运行实包 compile、verify、index、逐文件对照、峰值监测、pnpm check、pnpm build、rail-3d-assets 直接 npx vitest run、全量 Chromium e2e。

## 4. Contract Requests

两全环登记将与 city-3d-core/tests/city-pack-config.test.ts 中明确禁止登记的断言冲突，INBOX 18:20 已批准四个线形 JSON 及实证后改登记测试，尚未动。没有契约变更。

## 5. Open-Source & Honesty Self-Check

2026-12-26 查阅 [N02-25](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html)、[N02-24](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2024.html)、[N03-2026](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2026.html) 标示 CC BY 4.0，来源为国土交通省国土数値情報。[OSM](https://www.openstreetmap.org/copyright) © OpenStreetMap contributors，ODbL 1.0。[PLATEAU](https://www.mlit.go.jp/plateau/site-policy/) 标示 CC BY 兼容，京都 API Range 返回 206 对应旧包文件名。大阪 CKAN 页面本轮未能打开。尚须逐市核对数据页及[地理院瓦片](https://maps.gsi.go.jp/development/ichiran.html)离线使用条件。未注册、未申请密钥、未提交原始数据。

## 6. Resume Instructions

证据目录 E:/Workteree/SENKIRO-evidence/2026-12-26/P4-S6-I。查 prime.log 与进程，停点时旧包指定 OSM 分块下载仍在运行，未验收。如中断，在本树用 python -X utf8 <证据目录>/prime.py kyoto-station-shijo yokohama-minatomirai 续取，校验 206、Content-Range 和长度。先查 E 盘和最新双余量，再用 node packages/city-3d-compiler/src/cli.ts compile --city <id> --generated-at 2026-12-24 --cache-dir <证据目录>/cache --out <证据目录>/<id> 分别重编 kyoto-station-shijo、osaka-umeda-loop，记录峰值提交、工作集并逐瓦片与原包对照。后续按派单书继续，M5 发主控代写。

## 7. 第二次停点（优先于 §6）

主控已同步 2e60a6d，git merge-base --is-ancestor 6655438 HEAD 退出 0。此轮只改报告。证据目录仍为 E:/Workteree/SENKIRO-evidence/2026-12-26/P4-S6-I（下称 $ev）。仓外脚本和日志全部在那里。所有大程序启动前使用新版 §5 含 $grow 的公式。无 Blender、无锁。下列命令均从本树根目录执行，保持 TEMP 和 TMP 在 $ev，SENKIRO_PACKS_DIR 为原包根目录，$packs 同值。

- 关西旧快照已缓存。python -X utf8 "$ev/prime.py" yokohama-minatomirai 退出 0，prime-resume.log 达到 64/64。勿再取。
- python -X utf8 "$ev/license.py" 退出 0，license.log 和 16 个 HTML。京都、大阪、横滨、东京 13 区均 HTTP 200，许可均指向 [PLATEAU Site Policy §3](https://www.mlit.go.jp/plateau/site-policy/)，各页网址在日志。地理院数据仅本地内部验证，未核准公开投放。
- 大阪 OSM 关西快照 2026-12-22T21:21:12Z。10073682 外环 96 条 way、592 点，10073683 内环 94 条、600 点。首尾节点分别为 6820861576、6821295871，均闭合，均 19 个不同停车位且全部在线。无缺失 way。尚未提取最终高程和线形。
- node "$ev/check-raw.mjs" osaka-loop-line 退出 1（TypeScript 参数属性），加 --experimental-transform-types 重跑退出 1。osaka-loop-line.raw.log 显示平面每 2 m 的编组检查在 frontS 16422.9 m 触发 ConsistSolveError 后转向架不收敛。下次先排查 world-3d-motion/src/track-dynamics/consist-kinematics.ts 第 283 行的长里程精度，补回归。未确认原因，未通过连续性。此检查仅取 OSM 平面，不能代替最终三维复验。
- 提取工具先调 getBuiltinCityPack，登记须后于验收。闭环首尾锚点相同也会影响 travel 翻转。若工具不足按 INBOX 上报，不改工具。M2–M5 和最终验收仍未完成。

### 在跑任务与续接

先用 Get-CimInstance Win32_Process 查命令行，核对日志末行与时间，进程存在时不要重复启动。以下任务停点时未取得最终退出码。

1. & "$ev/build.ps1" -cities kyoto-station-shijo,osaka-umeda-loop（会话 69547）。脚本逐城检查内存、监测 Node PeakPagedMemorySize64 和 PeakWorkingSet64，超过 3,000,000,000 字节中止。查 <id>.log、<id>.err，停点时京都已到 3/79，梅田排队。peaks.log 逐城记录 compile 退出码与峰值，verify 成功后才打印 verified 和对旧 pack-index 的差异数，明细 <id>.diff。另查 <id>.verify。若中断仅续未完成城市，保留检查点。两城完成后再核对旧包实际文件与新包。
2. node "$ev/pre.mjs" kyoto-station-shijo osaka-umeda-loop osaka-loop-line tokyo-yamanote-loop yokohama-minatomirai（50976）。pre.log 每城 done 才完成，前三城已完成，东京 317 个条目刚开始。<id>.entries.json 记录实际 ZIP 条目。
3. node "$ev/ortho.mjs" 同上五城（88761），ortho.log 查 done，京都已完成，梅田在跑。两种预取均复用 cache。
4. 逐城 node --max-old-space-size=1450 "$ev/osm.mjs" <id>（26744），依次大阪和东京。查 <id>.rail.log 及 <id>.osm.json。大阪已输出，东京未确认。已完成城市不要重跑。用 node --experimental-transform-types "$ev/check-raw.mjs" <id> 读对应快照检查。

## 8. 第三次停点（覆盖 §6、§7 的状态）

- [x] M1 两城 compile 和 verify 各退出 0。peaks.log 的提交 / 工作集峰值（字节）京都 1067540480 / 1041391616，梅田 824344576 / 788312064。京都 79 块 316 文件、梅田 88 块 352 文件与原索引 0 差异。另用仓外 check-pbf.py 的前半段逐文件直接比较旧包与重编包的 tiles 文件集合和内容，均 identical。后半段关东 PBF 诊断报错，不能算脚本整体通过。全环 3 GB 待验证。
- M2 修复了运动求解。trace.mjs / trace.log（原版退出 1）显示外环 16422.9 m 附近原始相邻段长 51.1901、35.7915 m，航向 0.857929、0.858861 rad，无重复点和急折。迭代 1 的 g 为 -1.1724e-12 m，下一步舍入至端点引发二分，迭代 39 的 g 为 4.5883e-11 m。保留所有原停止条件，只有原本会抛错时才取残差最小且严格小于 1e-9 m 的解并重采样。合成直线 (0,0) 到 (20000,1) 在头车 16424 m 可复现，已加测试。
- Biome 两个变更文件 0，pnpm --filter @senkiro/world-3d-motion test --maxWorkers=2 退出 0（66/66）。仓外 node --experimental-transform-types bits.mjs 退出 0，以 0fb7912 对照 1503 组，1299 组旧成功姿态数字逐位一致，204 组旧异常恢复。相同 Node 选项 check-raw.mjs osaka-loop-line 退出 0，redis.log 两方向每 2 m 平面 11 车检查均零相邻重叠。外环 / 内环最大航向步长 0.00970915 / 0.00922516 rad，闭合车体位置差均小于 1.1e-11 m。最终三维未验。
- 旧 pre.log 和 ortho.log 已到横滨 done。关东旧缓存第 63 块偏移 530362393 解压失败，东京关系未完成。inspect.py 与标准库重名导致首次 repair.py 退出 1，已改名 check-pbf.py。下列任务保留，先查进程与日志，不重复开。
- 大阪会话 81546，& "$ev/build27.ps1" -cities osaka-loop-line -dest $packs，484 块，停点时取 DEM，查 osaka-loop-line.log、.err、peaks.log 和 .verify。东京会话 24062 按序 python -X utf8 "$ev/repair.py" 只重取末块（repair2.log），node --max-old-space-size=1450 "$ev/osm.mjs" tokyo-yamanote-loop（tokyo-retry.log），node --experimental-transform-types "$ev/check-raw.mjs" tokyo-yamanote-loop（tokyo-plane.log），均成功才同上 build27.ps1 编东京。均未确认最终退出码。
- 续工按主控树 INBOX 23:15，可在本分支先登记，双向各自 relation 均 forward，closedLoop 为真，不填 tailM，不改提取工具。build27.ps1 已加 FIX1 锁检查及 grow 规则。仍需 M2/M3 最终出包与连续性、M4、M5 和总验收。不合并。

## 9. 12 月 27 日 15:50 第四次停点 PAUSED_QUOTA（90%）

以本节为准。基线 e1bf871b。大阪 compile 0，peaks.log 提交 / 工作集 1450864640 / 1429696512 字节。osaka-loop-line.verify 记 ok，484 块、1936 文件、98098 建筑、868 接缝最大 0 m，verify 退出码需重取。按 23:15 先登记大阪，使用原 extract-rail-alignment.mjs --job packages/world-3d-runtime/scripts/jobs/osaka-loop-line.json --osm-json "$ev/osaka-loop-line.osm.json" 退出 0，两条 relation 均 forward、单一链。原地形坡度包络在首尾有 2.89 / 7 m 差异，新增 node packages/world-3d-motion/scripts/close-rail-loop.mjs osaka-loop-line 续接同一坡度包络并去重停车位。高度为地形驱动，非实测。精确重复首尾点默认闭合，显式 closed 优先。运动包 test --maxWorkers=2 66/66 通过，Biome 首轮 1（块语句等，见 close-biome.log）。下一步修格式、核实双向三维、补登记测试及 index。core 旧测试仍会拒绝登记，未到汇合条件。

东京旧 1 MiB 重取超时。retry-small.py 按 128 KiB 修复末块，保留 old63.bin，osm.mjs 与 check-raw.mjs 顺序退出 0。tokyo-plane.log 双向 30 站、零重叠、最大步长 0.010754 rad 以下。未启动东京编译，先单独读锁，再按 §5 执行 & "$ev/build27.ps1" -cities tokyo-yamanote-loop -dest $packs（先更新脚本锁判断到任意 timing run）。无后台任务。M4/M5 和正式验收未运行。所有证据仍在原 $ev。


## 10. 12 月 27 日 20:49 收线

主控树 INBOX 停在 10:12，已从 origin/integration/phase-4 读到 16:05 正文。按优先级保留 M2，先做可独立摘取的 M4，未申请全环合入。

- M4 在编译器增加显式 --coastal-water tp-zero。只在确认缺值是海水的范围启用。缺值格按地形同一规则裁到瓦片内，单独输出 WATR。街景使用独立的地表采样，缺值角点取 T.P. 零基准，实测 DEM、建筑保护、实例定位及 GI 仍走原数据。识别 OSM 明标 bridge 的道路，沿中心线以不超过 2.5 m 的间隔判定是否跨缺值格，整段保留道路带。没有测量桥面净空或潮位，路面采用显示基准，未证明实际桥高。旧包 1557 是各类贴地碎片合计，并非桥梁数量。
- Biome 修复检查 7 文件退出 0，pnpm --filter @senkiro/city-3d-compiler typecheck 0，pnpm --filter @senkiro/city-3d-compiler test --maxWorkers=2 退出 0，16 文件 198 项通过。新增测试核对水面存在、无丢弃、地形和 GI 字节保持、全缺值仍拒绝。git diff --check 0。日志 m4-biome.log、m4-type.log、m4-test.log。
- 横滨新包任务 70762 仍在运行，最后看到读取关东 OSM。& "$ev/coast.ps1" -cities yokohama-minatomirai -dest "$packs/versions/2026.12.27-1"。旧包未动。$ev 为 E:/Workteree/SENKIRO-evidence/2026-12-26/P4-S6-I。查 yokohama-minatomirai.log、.err、.verify 和 peaks.log。须确认 compile、verify 退出码、峰值、coastal road bridge runs、缺值格覆盖以及 drapeNoDataPieces 新旧差异，完成 index 和检查后再交付。不重复启动现有进程。未做画面验证。
- M5 按主控最后指令由主控采用 entries.json 计算，本地 plan.mjs 试算用了航拍 z17，实际为 z18，不使用其下载量。未编译七区。
- M2/M3 仍见 §9。运动包 Biome 风格已修，独立提交。全环登记测试及其余总验收未完成，pnpm check、pnpm build、GLB 直接测试、Chromium 全量均未运行。无代表图、无持锁。无合并推送。

## 11. 2026-12-29 续单 · 大阪全环站点判定

本次续单已在本机完成，待总控复核。§10 的停点保留为历史记录。仅处理大阪，未重编瓦片，未启动 Blender，未推送或合入集成分支。

### 基线与首个偏差

起点 `ee94ff35` 干净，无冲突合入指定 `c56fe8c7` 后为 `7da5225c`。对照第二父提交，原分支已有大阪登记、线形、任务及运动改动共 9 个文件。横滨 M4 在施工线为 `66bde4bd`，集成线已有 `451cfb8e`，同步后编译器相对集成线无差异。本次未改横滨，也未复验横滨水面。

`buildWorld` 经 `diskFetch` 读到 2026-12-27 的 `osaka-loop-line` 清单，EPSG 6674，484 块，19 个枢纽。城市、站套件与车包目录均存在。大阪站 `osaka`（JR-O11，135.49498, 34.70250）为场景原点，天王寺 `tennoji`（JR-O01，135.51562, 34.64675）为 (1861.074, 6193.360)。以下坐标为场景 X/Z，距离和里程单位均为米。

1. 内环大阪停车节点 3203302167 在 10607.2，采样 (79.539, 72.395)。天王寺 6821295871 在 0，采样 (1856.063, 6159.461)。外环天满 6820861576 在 0。城市选择、停车节点和轨道首尾均正确。
2. 首个偏差在提取站台面。提取器对贴线采样的里程直接取最小、最大值。天王寺 11/12 号站台跨越内环零点，形成 1.7–21722.2 的假长区间。中点 10861.95 离大阪停车点最近。`planPlatforms` 按长度优先，`platformSpot` 选到该站台而非实际大阪 728097835（10479–10749.3）。`planStops` 也把内环各站车头都放在 10941.95，外环都放在 10961.2。
3. 修前大阪落点 (1895.034, 6179.430)，距天王寺 36.706，距大阪 6463.475。最近站计算给出的天王寺符合错误落点。修后大阪落点 (127.581, 38.003)，距大阪 133.121。天王寺落点从 (1863.684, 6182.846) 到 (1778.157, 6140.030)，仍最近天王寺。天满落点 (1648.065, −208.146)，最近天满。

### 跨零站台与回归 · `4ed639cd`

原提取器和任务不变。闭环后处理识别跨度超过半圈的站台面，把切点移到上一站与原切点之间的既有轨道点，同步轮转轨道和地面样本，平移站点、桥段及普通站台里程，切点处拆分桥段。对跨零面沿原轮廓按最多 4 米间隔重新投影，沿用任务的 2.9 米贴线阈值和 120 米最短长度。原始提取结果须继续经过 `close-rail-loop.mjs`。

| OSM 站台 | 原面及误配 | 新面和归属 |
|---|---|---|
| 842117653 天王寺 11/12 | 内 1.7–21722.2 → 大阪 | 501.7–686.5，中点 594.1 → 天王寺 626.4 |
| 139439220 天王寺 9 | 内 0.5–21720.8 → 大阪 | 579.2–638.7 仅 59.5，按原门槛排除 |
| 728098166 天满 2 | 外 3.7–21758.7 → 今宫 | 747.3–933.8，中点 840.55 → 天满 848.9 |
| 842117652 天王寺 13/14 | 外 8858.9–9042.6 | 9707.8–9891.5 → 天王寺 9879.5 |
| 728097835 大阪 1/2 | 内外均在大阪 | 内 11105.4–11375.7，外 20761.1–21030.9，停车点 11233.6 / 20901.5 |

内、外环原始总长 21724.23 / 21758.90 不变。新切点分别在旧点列下标 2648 / 2595，首尾 XYZ 各自相同，平滑轨道首尾位置与方向一致。与基线逐点核对，轨道和地面样本只做轮转，两个方向的停车节点顺序均不变。回归固定大阪、天王寺两侧、天满原实测位置，核对 0.5 米内的停车点、站台边界、分段最近站及每站独立停车里程。

- 两方向 38 个停车点及停车时列车中心均最近本站，34 个站台共 513 个分段全部最近本站。运行控制每 0.1 秒更新，各经过 19 站后回到起点，内环新今宫 → 天王寺，外环大阪 → 天满，头车单步最大位移均小于 2.5 米。
- 八车三维轨道按 2 米间隔采样，内外环 10861 / 10878 组。平滑长度 21720.968 / 21755.538，最大航向步长 0.009230 / 0.009665 rad 以下，首尾车体位置差均小于 8e−12 米。沿用原检查的 19.57 × 2.95 米水平矩形，相邻车重叠 0。高度来自地形及坡度约束。
- 梅田旧包 2026-12-24，88 块，两条开放轨道、3 站、4 个站台。两次跟踪逐项一致，大阪落点 (134.961, 35.001)，距大阪 139.426。
- 限制：原始提取只有大正外环 140637830，内环大正无对应站台面。移除伪长面后内环按停车点 18308.5 停车，最近大正，门侧为 `null`，未推断门侧。大阪全环 `fleetPack: null`，此处为运动与站点验证。未核实真实车辆净空、实测高度、视觉表现和所有瓦片逐块加载。

### 另两项独立问题

- `00177552` 合成线路以前按站点 ID 存里程，终点大阪覆盖起点。改按出现顺序存取，双向分别检查顺序和严格递增里程。保留 20 次到站对应 20 组站台的原断言。实测 OSM 环线每向仍是 19 个独立停车点。
- `2a07e887` 核过线形文件、登记表和瓦片索引范围。9 条线形包括 6 条地下线。东京以外 8 条、7 个包，京都两条共用一个包。内置共 8 包，仅山手全环仍未登记。大阪矩形 x 为 −197 至 −163，y 为 −590 至 −557，共 35 × 34 = 1190 格，走廊清单 484 块。原统一上限无法描述完整矩形，改为每包精确宽高、乘积、键唯一性和锚点覆盖检查。

### 命令、退出码和证据

仓外证据相对目录 `2026-12-29/P4-S6-I/`。包测试均设 `SENKIRO_PACKS_DIR` 指向本机包根，在各包直接执行。以下全包运行均无跳过。

- 基线 `pnpm exec vitest run tests/city-worlds.test.ts --reporter=verbose --maxWorkers=1` 退出 1，8 过 2 败（计数、大阪落点）。两包 `pnpm exec vitest run --maxWorkers=1 --reporter=verbose` 退出均为 1。runtime 397 过 4 败，另有 underground-plan 总数和 underground-station 合成里程。core 138 过 3 败，均在 city-pack-config（登记顺序、计划包排除、矩形上限）。见 before-*.log。
- `node --experimental-transform-types trace.mjs` 前后均 0，见 before.jsonl、after.jsonl。先加回归，按 `-t "mapped Osaka loop|synthesizes"` 筛选退出 1，5 败 8 过，筛去 17 项。合成单文件 13 过退出 0。修复后未改登记时 railway 与 city-worlds 26 过，仅计数失败，退出 1。
- `node --experimental-transform-types packages/world-3d-runtime/scripts/extract-rail-alignment.mjs --job packages/world-3d-runtime/scripts/jobs/osaka-loop-line.json --osm-json <原快照>`、`node packages/world-3d-motion/scripts/close-rail-loop.mjs osaka-loop-line` 均 0，重提再闭环与候选 `git diff --no-index` 退出 0。见 extract.log、extracted.json、close.log、candidate.json。记录回投值后移除了诊断打印。`node --experimental-transform-types lap.mjs` 退出 0，见 lap.log。
- 初次 Biome 因诊断打印退出 1，移除后 7 个变更源码及测试文件检查 0。首次两包复验各 1，新测试把札幌 8 × 10 录反，且把列车长度当作停车点到全部站台分段的距离上限。天王寺外环停车点偏向站台末端，最远分段距停车点 163.636 米。改为核对原实测停车位置、实际站台边界和分段归属。两轮 `pnpm typecheck` 均 0。最终同上包级 Vitest 命令退出均为 0，runtime 14 文件 408/408，core 5 文件 141/141，见 recheck-*.log、exit.txt。`git diff --check` 退出 0。
- 本续单未运行整仓测试、根 `pnpm check`、`pnpm build`、车模包测试、Chromium e2e、瓦片重编或整包 verify。不表示阶段总验收完成。
