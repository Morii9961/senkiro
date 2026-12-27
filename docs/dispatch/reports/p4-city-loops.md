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
