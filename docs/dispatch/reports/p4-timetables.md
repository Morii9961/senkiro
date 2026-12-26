# Dispatch Report — P4-S9

- **Status** PAUSED_QUOTA，新窗口接近 90%，M3 代码 1bf89f1。
- **Branch** cx/p4-timetables
- **Base Commit** 8b2f3a65015bf5e6653e68268f92e92c254a1176
- **Head Commit** 本报告所在提交，M1 为 d5df4c3861a4dcb27d9e776f871e6b80c743e5d8
- **Model Used** Codex

## 1. Owned Paths Check

YES。仅 contracts 的 service、resource-pack 及测试，domain-core 的 service-graph 及测试，data-japan 的 gtfs 及测试、timetables/，route-engine 的源码、测试和测速脚本，契约增补 §10.5 与本报告。没有合并、推送、修改锁文件或 STATUS。

## 2. Milestones Completed

- M1 已提交。2026-12-26 逐项核对四家，许可、署名、17 份下载地址及 SHA-256 在 [sources.json](../../../packages/data-japan/timetables/sources.json)。都营按 ODPT FAQ 改编署名，神户交通局直连 403，检索到交通局原文 CC BY 2.1 JP 并从[市目录](https://catalog.city.kobe.lg.jp/dataset/3541-5-2-2-2-f6a28b58cd4c8777-6741f3e3e026f2c8)下载。名古屋取各线目录最新文件。福冈资料页直接链接 CC BY 2.1 JP，旧规约地址 TLS 失败。两条福冈下载属同一家。京都需表单，札幌旧版、函馆和密钥来源未接。
- M2 出包。仓外证据目录 `E:\Workteree\SENKIRO-evidence\2026-12-26\P4-S9` 含原始文件及四个 *.timetable.json 中间件。都营 5600 趟 122258 站次，神户 1150 趟 15424 站次，福冈 2640 趟 37622 站次。stops 为站名、到、发，神户第四格为未区分到发的原表时刻。名古屋 388 张方向日别表 63584 次发车，仅能按站、方向、日别查发车，不能确认同车、到达或区间行程。原始金山站四张表重复，逐字段相同后保留 alsoFrom，实包为 384 张、62660 次。四包位于 SENKIRO-packs/timetables/{toei,kobe,nagoya,fukuoka}/2026.12.26-1，每包索引同名副本在 data-japan/timetables。按运营者、线名和站名唯一映射，新宿区分大江户线和新宿线。
- M3 已接 readTimetable、timetableSearch、timetableGraph 与 planRoute 的内置日历。直达查询支持无轨道图地区，神户仅提供单点时刻，福冈缺到达时保持 null。只有有明确到发的班次转为 ServiceGraph。Worker 仍默认关西，未做 Web 接线。
- 2026-12-26 核实[神户](https://www.city.kobe.lg.jp/z/shichoshitsu/newyearholidays2026.html)、[福冈](https://subway.city.fukuoka.lg.jp/topics/detail.php?id=2392) 12/30–1/3 假日，福冈跨年增发日除外。[名古屋](https://www.kotsu.city.nagoya.jp/rp/bussubtic/TRP0002665.htm) 12/29–1/3 排除。福冈[空港](https://subway.city.fukuoka.lg.jp/topics/detail.php?id=2280)及[七隈](https://subway.city.fukuoka.lg.jp/topics/detail.php?id=2365)改点 3/14、11/21，七隈每向 181/151/150 趟。无截止日不保证长期有效，名古屋三条旧线起日 null。
- M4 实包直达/站表查询预热 20 次后 200 次，P50/P95 毫秒依次为都营 0.324/0.468、神户 0.421/0.637、福冈 0.633/1.215、名古屋 0.111/0.180。未计加载与换乘。

## 3. Verification Results (Real Runs Only)

- Node 取 service.ts 的纯函数做日历和 25 时制独立断言 8 项，exit 0。M1 git diff --cached --check 0，署名一行。
- 下节 Python 转换 exit 0，校验输入 SHA、ID 唯一、时序及最少两站。未验证独立抽样。
- 初次内存检查提交量为负，前置脚本 exit 88。余量恢复后 pnpm install --frozen-lockfile --prefer-offline --ignore-scripts exit 0，city compiler 未构建有 bin 警告。contracts/domain-core/data-japan/route-engine 的 pnpm exec vitest run --maxWorkers=2 各 exit 0（267/48/94/50），route-engine tsc、出包及测速 exit 0。pnpm check、pnpm build、rail-3d-assets 带包 npx vitest run 未运行。Chromium e2e 未运行，当前未触及适用目录。

## 4. Contract Requests

AppRegion 当前只有 kansai/kanto。福冈与名古屋不可伪挂区域，接网页前需主控协调。

## 5. Open-Source & Honesty Self-Check

无账号、密钥、个人信息提交、原始数据或新依赖。未推算到发或拼接名古屋车次。现行性及福冈数值时间与显示精度仍需复核。

## 6. Resume Instructions

在锁树根目录按 lanes §5 查余量，设置 SENKIRO_PACKS_DIR。复现转换用

```powershell
python -B -X utf8 packages/data-japan/timetables/convert.py E:\Workteree\SENKIRO-evidence\2026-12-26\P4-S9
```

运行 node packages/data-japan/timetables/build.mjs <证据目录> 和 node packages/route-engine/scripts/bench-timetables.mjs。继续逐家 5 趟逐站独立核验（名古屋仅发车）、实图混合检查及 lanes §6。
