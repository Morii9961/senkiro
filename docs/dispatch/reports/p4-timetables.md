# Dispatch Report — P4-S9

- **Status** BLOCKED（验收中的跨单 LOD 清单版本不符），同步基线 5e09b9df。
- **Branch** cx/p4-timetables
- **Base Commit** 8b2f3a65015bf5e6653e68268f92e92c254a1176
- **Head Commit** 本报告所在提交，M1 为 d5df4c3861a4dcb27d9e776f871e6b80c743e5d8
- **Model Used** Codex

## 1. Owned Paths Check

YES。仅 contracts 的 service、resource-pack 及测试，domain-core 的 service-graph 及测试，data-japan 的 gtfs 及测试、timetables/，route-engine 的源码、测试和测速脚本，契约增补 §10.5 与本报告。没有合并、推送、修改锁文件或 STATUS。

## 2. Milestones Completed

- M1 已提交。2026-12-26 逐项核对四家，许可、署名、17 份下载地址及 SHA-256 在 [sources.json](../../../packages/data-japan/timetables/sources.json)。都营按 ODPT FAQ 改编署名，神户交通局直连 403，检索到交通局原文 CC BY 2.1 JP 并从[市目录](https://catalog.city.kobe.lg.jp/dataset/3541-5-2-2-2-f6a28b58cd4c8777-6741f3e3e026f2c8)下载。名古屋取各线目录最新文件。福冈资料页直接链接 CC BY 2.1 JP，旧规约地址 TLS 失败。两条福冈下载属同一家。京都需表单，札幌旧版、函馆和密钥来源未接。
- M2 出包。仓外证据目录 `E:\Workteree\SENKIRO-evidence\2026-12-26\P4-S9` 含原始文件及四个 *.timetable.json 中间件。都营 5600 趟 122258 站次，神户 1150 趟 15424 站次，福冈 2640 趟 37622 站次。stops 为站名、到、发，神户第四格为未区分到发的原表时刻。名古屋 388 张方向日别表 63584 次发车，仅能按站、方向、日别查发车，不能确认同车、到达或区间行程。原始金山站四张表重复，逐字段相同后保留 alsoFrom，实包为 384 张、62660 次。四包位于 SENKIRO-packs/timetables/{toei,kobe,nagoya,fukuoka}/2026.12.26-1，每包索引同名副本在 data-japan/timetables。按运营者、线名和站名唯一映射，新宿区分大江户线和新宿线。
- M3 已接 readTimetable、timetableSearch、timetableGraph 与 planRoute 的内置日历。直达查询支持无轨道图地区，神户仅提供单点时刻，福冈缺到达时保持 null。区域图范围见晚间补验。Worker 仍默认关西，未做 Web 接线。
- 2026-12-26 核实[神户](https://www.city.kobe.lg.jp/z/shichoshitsu/newyearholidays2026.html)、[福冈](https://subway.city.fukuoka.lg.jp/topics/detail.php?id=2392) 12/30–1/3 假日，福冈跨年增发日除外。[名古屋](https://www.kotsu.city.nagoya.jp/rp/bussubtic/TRP0002665.htm) 12/29–1/3 排除。福冈[空港](https://subway.city.fukuoka.lg.jp/topics/detail.php?id=2280)及[七隈](https://subway.city.fukuoka.lg.jp/topics/detail.php?id=2365)改点 3/14、11/21，七隈每向 181/151/150 趟。无截止日不保证长期有效，名古屋三条旧线起日 null。
- M4 实包直达/站表查询预热 20 次后 200 次，P50/P95 毫秒依次为都营 0.324/0.468、神户 0.421/0.637、福冈 0.633/1.215、名古屋 0.111/0.180。未计加载与换乘。

## 3. Verification Results (Real Runs Only)

- Node 取 service.ts 的纯函数做日历和 25 时制独立断言 8 项，exit 0。M1 git diff --cached --check 0，署名一行。
- 下节 Python 转换 exit 0，校验输入 SHA、ID 唯一、时序及最少两站。见下表。
- 初次内存检查提交量为负，前置脚本 exit 88。余量恢复后 pnpm install --frozen-lockfile --prefer-offline --ignore-scripts exit 0，city compiler 未构建有 bin 警告。contracts/domain-core/data-japan/route-engine 的 pnpm exec vitest run --maxWorkers=2 各 exit 0（267/48/94/50），route-engine tsc、出包及测速 exit 0。pnpm check 0，pnpm build 首次 2（缺 DOM 类型），补声明后 0，均 28 项。rail-3d-assets 带包 npx vitest run 0，183/183 无跳过。Chromium e2e 未运行，当前未触及适用目录。

## 4. Contract Requests

AppRegion 当前只有 kansai/kanto。福冈与名古屋不可伪挂区域，接网页前需主控协调。

## 5. Open-Source & Honesty Self-Check

无账号、密钥、个人信息提交、原始数据或新依赖。未推算到发或拼接名古屋车次。现行性及福冈数值时间与显示精度仍需复核。

## 6. Resume Instructions

在锁树根目录按 lanes §5 查余量，设置 SENKIRO_PACKS_DIR。复现转换用

```powershell
python -B -X utf8 packages/data-japan/timetables/convert.py E:\Workteree\SENKIRO-evidence\2026-12-26\P4-S9
```

运行 node packages/data-japan/timetables/build.mjs <证据目录> 和 node packages/route-engine/scripts/bench-timetables.mjs。
### 12 月 27 日 M4 验收

python -B packages/data-japan/timetables/audit.py <证据目录> 退出 0。逐站比对原表与实包，含空值、顺序和秒数。Excel 共用底层单元格读取，独立选列核对。audit.json 保存各站明细。

|来源|样本|结果|
|---|---|---|
|都营|112418T0、202371T0、300460K0、400501B0、512486B0、60005900|111 站次一致|
|神户|kobe0-3、1-188、3-161、4-2、7-111|70 站次一致|
|福冈|空港箱崎 1-1-4、2-27-3、5-1-5，七隈 1-1-3、6-24-4|77 站次一致|
|名古屋|高畑、金山、日比野、上小田井、太閤通、上飯田|逐站平日首发与标记 6/6，不能串车|

node packages/route-engine/scripts/audit-timetables.mjs 退出 0。关东实图浅草线泉岳寺 12:13 至三田 12:14 为真实班次，仅测试中将三田至芝公园按五班车折为 6 分间隔，逐段标记正确。100 次混搜 P50/P95 41.764/53.164 ms（mixed.json）。押上至浅草橋 24:22 末班，24:23 无车。神户新神戸 24:32 至西神中央 25:07，24:33 无车。实图末班未叠加同线估算，下午追加的单测覆盖了同线同停站序列不同 pattern ID。

### 12 月 27 日下午补验

- 同步后 `pnpm --filter @senkiro/web test` exit 0（45 文件 429 项，web.log，jsdom 的 scrollTo 有提示）。含 route-planner 切到关东清空端点测试，未实机核对提示文字。未改 Web 或 Worker 的关西限制，不扩大 AppRegion。
- `pnpm --filter @senkiro/route-engine test --maxWorkers=2` exit 0（50 项，route3.log）。12:03 可乘、12:04 无车，同线同序列不同 ID 的估算不能顶替。不同停站序列见晚间补验。
- 四个改动文件 Biome exit 0。实包 bench-timetables.mjs exit 0，已断言名古屋仅发车、特殊日缺数据。此前根 check/build/GLB 结果属于上午版本。晚间已续验。

### Claude 接线说明

从 route-engine 导入，index 用 data-japan/timetables 下已提交的对应索引，base 指向包服务根目录。

```ts
const response = await fetch(`${base}/${index.packId}/${index.version}/service.json`);
if (!response.ok) throw new Error('时刻表包下载失败');
const data = await readTimetable(index, new Uint8Array(await response.arrayBuffer()));
const search = timetableSearch(data);
const result = search(originStationId, '2026-12-28', '24:22', destinationStationId);
```

按版本复用 search。站号用 data.stations 的键，按日本运行日查，省略目的地查本站。加载或校验异常单独报错。以下四态适用于有效输入。

|status|界面|
|---|---|
|OK|显示 services 直达班次。stops 各项依次是站号、到、发、可选的未区分到发时刻，缺失不补。|
|DEPARTURES_ONLY|仅展示 boards 的方向、发车时刻、图例。即使指定目的地也不承诺列车到达。|
|NO_ROUTE|该运行日所查方向或站表在指定时刻后无剩余记录。|
|MISSING_DATA|提示所选日期、站点或区间缺可核实资料，不判断停运。|

### 12 月 27 日晚间最终补验

- 续自 cc585737。主控树 INBOX 止于 10:12，从 integration/phase-4 读取 16:05 答复。未改 AppRegion。传入 `timetableGraph(data, region)`，只准都营 kanto、神户 kansai，错区、福冈与名古屋返回空图。神户 1150 趟共 15424 站次保留 publishedTime，未推测到发或物理轨道，现有 RAPTOR 不能用它推算换乘，直达走 timetableSearch。
- 同线不同停站序列按当天有班次的有向站对屏蔽中间估算区段。覆盖区间不再回退，反向与末端延伸仍可估算。保守限制是区间内快车跳过的小站也不会再出该段估算。route-engine 51/51 exit 0，final-route.log。
- 20:49 重测替代下午耗时。audit-timetables.mjs 和 bench-timetables.mjs 均 exit 0，final-mixed.json 和 final-bench.log。混搜 P50/P95 为 85.482/187.838 ms。直达或站表依次为都营 0.384/2.644、神户 0.520/2.975、福冈 0.671/6.234、名古屋 0.117/0.419 ms。与其他任务并行，未隔离机器负载。
- 在 rail-3d-assets 设 SENKIRO_PACKS_DIR 后 npx vitest run 首次 exit 1（缺 @gltf-transform/core），冻结安装 exit 0，重跑 exit 1，264/265 无跳过。唯一失败 p4-fleet-lod.test.ts:244，E235-1000 分级清单来源 2026.12.26-1，车模 2026.12.27-1。见 final-glb2.log。分级清单在本单写区外，需主控同步对应清单后重测。
