# 派单书 · 计算与数据六单（Codex 两单，Claude 四单）

- **主控**：P4-CX-Coord（Codex），规则见[三主控并行规则](lanes/README.md)
- **模型**：`gpt-6.3-astra` · `high`；算法卡住再升 `xhigh`
- **署名行**：`Co-authored-by: Codex <267193182+codex@users.noreply.github.com>`
- **用途**：这几单都不开 Blender，与车模四单（[派单书](s5-e-codex-heavy.md)）同时推进。显卡或内存轮不到时，不要停工，做这里的

| 顺序 | 单号 | 内容 | 前置 | 分支 | 报告 |
|---|---|---|---|---|---|
| 1 | **P4-S6-I** | 编译器分块流式化，编出大阪环状线与山手线两条全环 | 无 | `cx/p4-city-loops` | `p4-city-loops.md` |
| 2 | **P4-S9** | 真实时刻表：五家公开数据进路线搜索 | 无 | `cx/p4-timetables` | `p4-timetables.md` |
| — | **P4-S5-F** | 车模细节分级与显存控制：**2026-12-26 18:25 起归 Claude 线** | 无 | `claude/p4-fleet-lod-*` | `p4-fleet-lod.md` |
| — | **P4-S11** | 站内寻路：付费区规则、坡道与动く歩道：**2026-12-27 起归 Claude 线** | 合入前等 P4-FIX1 | `claude/p4-hub-router-*` | `p4-hub-router.md` |
| — | **P4-S6-H** | 神户与函馆城市包（没有 PLATEAU）：**2026-12-27 起归 Claude 线** | S6-I 合入总线 | `claude/p4-city-no-plateau-*` | `p4-city-no-plateau.md` |
| — | **P4-S10** | 全国 JR 营业公里：Claude 线已查完，没有可用来源，不做 M2、M3 | 无 | `claude/p4-operating-km-*` | `p4-operating-km.md` |

报告都放 `docs/dispatch/reports/`。

共同要求：

- 契约只加不改，旧数据照样能解析；改了契约就补 `docs/01-domain-contract-v1.0.md` 的增补记录。两单同时要改契约时，后合入的一单先同步再改。
- 数据必须有出处、许可和归因文字。许可不清楚的不用，查不到写 `null`，不估算、不编造。
- 不注册账号，不申请密钥，不提交需要填写个人信息的下载表单。
- 原始下载、瓦片、大文件放仓外；Git 只收脚本、清单、哈希和小样本。
- 验收底线按 `lanes/README.md` §6；没有特别允许的依赖一律不加。

## P4-S6-I · 全环编译

### 12 月 29 日续单 · 大阪全环站点判定与回归

本次用 6.3 Astra 高档。先完成下方 12 月 28 日诊断步骤并记录基线。若能复现且原因明确，继续以下修复，取代旧单的只写报告和诊断后停工要求。

- 先用实测位置写能复现问题的回归用例。只动与根因直接相关的城市选择、站点判定、里程或大阪全环配置。可用本单原写区、城市核心测试、`packages/world-3d-runtime/{src,tests}/` 相关文件以及该包 `rail-alignments` 和 `scripts/jobs` 下的 `osaka-loop-line.json`。不改其他城市、共享契约、车模、网页或仓外旧包，不重编瓦片。
- 修复后分别验大阪站、天王寺、环线首尾和梅田旧线。登记数量必须另核清单，确认后才可单独调整对应测试。不得硬编码特例、放宽断言或跳过测试。若原因是缺包、需跨契约或改其他线，保留证据交回。
- 报告记录同步基线、修复前后首个分歧点的数值、命令和结果，区分旧分支已有差异与本轮修改。完成后停止，不接东京或横滨。

### 12 月 28 日续单 · 只查大阪站误判

- 在已锁定的 `E:\Workteree\SENKIRO\cx-city-loops` 核对分支 `cx/p4-city-loops` 和起点 `ee94ff35`，树干净才用 `git merge --no-ff integration/phase-4` 同步。横滨水面已另行摘入，遇实质冲突交总控。只在本机提交，不推送、不自行合入。
- 本次只写 `docs/dispatch/reports/p4-city-loops.md` 的新节。允许在仓外证据新目录放临时诊断和日志。不要先改登记数量、断言、线形或业务代码，不重编瓦片。
- 设置 `SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs`。在 `packages/world-3d-runtime` 直接复现 `tests/city-worlds.test.ts`，核实大阪全环资源确实加载。分别列出该包与 `city-3d-core` 的失败用例，区分站点误判、计数和其他原因。旧记录的条数不一致，以本次实测为准。
- 跟踪大阪与天王寺的站点标识、站台坐标、轨道里程、最近站选择和环线首尾。用实际数值定位第一处偏差。用天王寺及梅田已有线路作对照，列出最小修复写区和能防回归的断言。若无法复现，写明版本差异与已排除项。报告写明命令、退出码、跳过项和未核实项。交回后停工。

### 横滨水面与桥梁验收

大阪与 N700S 之后的首个空位。由总控确认后在 `cx/p4-yokohama-water` 的独立工作树施工，报告另写 `docs/dispatch/reports/p4-yokohama-water.md`。不改大阪报告，不接 Y500。先看[全环报告](../reports/p4-city-loops.md)的横滨部分和旧证据 `E:\Workteree\SENKIRO-evidence\2026-12-26\P4-S6-I\`。

1. 查进程、旧日志、清单和版本。既有日志显示横滨港未来 66 块、264 个文件、112 处接缝，原退出码未核实。先在现有候选上重跑只读验证，检查索引与完整性。缺索引先复制到未占用的候选目录再补，不覆盖历史证据或线上目录。仅缺件、损坏或修复确有需要才重新编译。
2. 比较旧包与候选的缺值格、水面覆盖、跨水道路连续性、桥面和岸边接缝。用同机位实景画面对照至少覆盖桥、岸线和内陆负例。区分海面与内陆缺值，不能把高程零点当成实测潮位。记录有问题的位置、输入及版本。保留可复现的回归测试。
3. 允许改 `packages/city-3d-compiler` 中针对水面、桥段和索引的必要代码与测试，以及本单报告。无缺陷不要强改代码。需要改公共契约、其他城市或发布目录则交总控。本机核实并排图、索引、文件数、接缝与测试后再提出换版，不推资源包、不切换共享数据目录。
4. 每项记录命令和退出码。渲染与计时遵守[共享机器规则](lanes/README.md)第 5 节。完成或受阻直接向总控交回。

### 原始范围

现状见[城市瓦片报告](../reports/p4-city-tiles-build.md) §5、§6：两条全环只做过干跑。编译器把整个范围的建筑一次读进内存；京都 2.1 GB 的 CityGML 峰值 1.79 GB，山手线解压后约 19.8 GB，现在的写法过不去。

**写区**：`packages/city-3d-compiler/**`、`packages/city-3d-core/src/**`（六座内置城市的 `city-packs/*.json` 除外，那归 P4-S6-B）、`packages/world-3d-motion/**`。

- **M1 分块流式**：按文件读，先按瓦片分桶落到仓外临时目录，再逐块编译。任何范围的提交峰值不超过 3 GB。用京都与大阪梅田重编，瓦片逐字节与现有包一致；做不到就逐项说明差异。
- **M2 大阪环状线全环**：先补真实线形（站间直线会让大崎折角 103°、弁天町 91°，列车互相重叠），再登记为内置并出包。
- **M3 山手线全环**：同上。完成后列车能沿全环连续跑一圈，航向步长不超过 0.05 rad。
- **M4 横滨水面**：DEM 缺值处另铺水面，补上跨水桥段缺的路面（报告记为 1,557 个碎片），横滨出新版本。
- **M5 只做计划**：总规划写了「东京扩编都心 7 区」，没写是哪七个。给出两种划法的瓦片数、下载量和耗时，写进 `STATUS.md` 由 Claude 主控定，不编译。

## P4-S9 · 真实时刻表

现状：P4-S1 只做了 GTFS 适配器，测试用虚构数据，路线搜索全部按「标准时分加发车间隔」算。

**可以直接用的来源**（[城市资料](research/cities.md) §2.2、[四站资料](research/hubs-tier0.md)）：都营交通 GTFS、神户市营地铁 CSV、名古屋市营地铁 XLSX、福冈市地铁空港线与七隈线。札幌见 §2.3，许可开放但数据旧，先不接。京都市营要提交下载表单，留给 Morii。需要 ODPT 密钥的和禁止再分发的函馆市电都不接。

**写区**：`packages/data-japan/**`、`packages/route-engine/**`、`packages/domain-core/src/service-graph.ts`、`packages/contracts/src/{service,resource-pack}.ts` 及各自测试。网页界面由 Claude 接。

- **M1** 每家重新核对许可页和下载地址，写归因；补 `ServiceGraph` 的运行日历字段（平日、土休日、临时日、25 时制）。
- **M2** 每家一个解析器，输出统一格式，放 `SENKIRO-packs\timetables\<运营社>\<版本>\`，清单和哈希进 Git。
- **M3** 路线搜索按出发时刻查真实班次，末班车之后如实返回没有车；真实班次与估算班次在结果里标得清楚，混用时逐段标明。
- **M4** 每家抽 5 趟车，与官方时刻表逐站核对，写进报告。报告搜索耗时的 P50 与 P95。

## P4-S5-F · 车模细节分级与显存

> 归 Claude 线：Opus 5.6 · High，署名行 `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`。先出 E233-0 与 E235-1000 两款，P4-S6-B 的列车接入要用；225 系 100 番台也列入 M2。分级包放 `E:\Workteree\SENKIRO-packs\p4-fleet-lod\`，不进 Git。

现状：一节车的 GLB 约 20–23 MB，贴图 2048；一列 11 辆全用原模型，远看也一样重。帧率和显存从没测过。

**写区**：`packages/rail-3d-assets/tools/fleet-lod/**`（新建）、`src/manifests/p4-fleet-lod.ts`、`tests/p4-fleet-lod.test.ts`。**本单可以**给 `packages/rail-3d-assets` 加 `@gltf-transform/*`、`meshoptimizer`、`draco3dgltf` 作开发依赖并更新 `pnpm-lock.yaml`，加之前核对许可与 AGPL-3.0 相容。

- **M1** 用 Node 写工具，不用 Blender：读任一款 `p4-fleet` GLB，产出近景（原件不动）、中景（只留外观）、远景（最简外壳，方向幕与车灯仍在）三级。节点名、挂点、转向架枢轴、车门节点保持可用，同样输入得到同样哈希。
- **M2** 对已交付的 E235-1000、E233-0、阪急 9300 出包，逐件列三角面、绘制次数、文件大小和贴图显存的前后对比。
- **M3** 用 Chromium 加 three 截图，比较 30 m、80 m、200 m 处切换前后的差别，给出建议的切换距离。
- **必须保留**（P4-S6-B 2026-12-26 提供）：节点名 `door_*`、`bogie_*`、`wheelset_*`、`sign_*`、`saloon_lcd_*`、`cab_*`，材质名 `mat_v3_*`，以及 `mat_v3_decals` 的贴图坐标。换车号和屏幕画面都靠它们定位；远景要删掉其中哪些，在清单里写明。
- **接入点**：运行时在 `packages/world-3d-runtime/src/train-models.ts` 的 `loadPackTrain` 按 `fleetModelPath(包, 文件名)` 取文件，远近判断在 `src/train-layer.ts` 的 `update`（现在 40 m 外不画车内）。清单格式要能直接配合这两处；这两个文件归 S6-B，本单不改。
- **先减哪里**：阪急 9300 一节中间车最重的是 `saloon_seats`（约 25 万面）和 `tsurikawa`（约 15 万面）。
- **M4** 写用法，让三条线的新车出包后都能一条命令补出分级。接进运行时由 P4-S6-B 或其后续单做，本单只给清单格式和读取函数。

## P4-S11 · 站内寻路

> 归 Claude 线：Opus 5.6 · High，署名行 `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`。P4-FIX1 也在 `packages/station-3d/tests/**` 里改过用例，先写寻路与契约，合入前等它进总线再同步。界面上的提示文字与图例不在本单，需要的字段写进报告。

现状见 [README](README.md) §6 遗留事项 21、22、27、29，以及各枢纽报告的「Contract Requests」。

**写区**：`packages/station-3d/src/{graph,route}/**`、`src/route-core.ts`、`packages/station-3d/tests/**`、`packages/contracts/src/station*.ts`、`packages/data-stations/src/{shibuya,tokyo,ikebukuro,shinagawa}/**`。`station-3d/src/ui/**` 不碰。

- **M1** 寻路器自己限制「不穿过第三家公司的付费区」，不再靠数据保证。品川、池袋已确认的例外写成数据里的明确标记，结果里给出提示字段。
- **M2** 契约加「坡道、动く歩道、半层台阶」三种连接；补涩谷 B2F–B3F 与东京大手町缺的几段，有没有台阶不清楚的标未核实。
- **M3** 十三座枢纽逐对跑「一般」与「只走电梯」，列出改动前后的路线差异，逐条说明是修正还是退化。

## P4-S6-H · 神户与函馆

> 归 Claude 线：Opus 5.6 · High，署名行 `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`。它与 S6-I 改同一批编译器文件，等 S6-I 合入总线后再开工。

资料见[城市资料](research/cities.md) §1.6、§1.7。两城没有 PLATEAU，现行格式要求至少一项。

**写区**：同 P4-S6-I，另加新的 `city-packs/kobe-*.json`、`hakodate-*.json`。

- 格式放宽：允许没有 PLATEAU，但必须写明建筑来源与高度依据，界面能据此标注精度。
- 函馆用 OSM 轮廓加层数，没有层数的建筑给统一低层高度并标「估算」；地形用地理院 DEM。
- 神户的兵库县 DSM，许可写法前后不一致（「独自利用規約」又挂 CC BY 4.0 徽章）。先读原文；读完仍不明确就不用 DSM，按函馆的办法做，并把疑点写进报告。
- 两城各出一个包，走廊按资料里的范围。

## P4-S10 · 全国营业公里

> 归 Claude 线。M1 是资料核对，用 Sonnet 5.6 · High，只写报告、不改代码，署名行 `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`；M1 有可用来源时，M2、M3 另开 Opus 5.6 会话。

现状：全国 JR 长距离票多数返回 `MISSING_DATA`。需要的字段见[通票与运价报告](../reports/p4-pass-longfare.md) §2.6，接口是 `OperatingKmSource`。

**写区**：`packages/data-japan/**`、`packages/fare-engine/**`。与 P4-S9 同时开工时，`data-japan` 里各用各的子目录。

- **M1 先只查来源**：逐家核对 JR 六社和国土交通省的公开资料，列出能不能取、许可、覆盖范围。商业时刻表书籍和第三方网站不转录。没有合法来源的区段保持缺失。
- **M2** 有来源的录成数据，每段带出处；幹線、地方交通線和换算公里分开。用全国目录核对站序，缺站、重复、反向都要报错。
- **M3** 用官方公布票价的区间反算验证，至少 20 段，含都区市内与 100、200 公里分界附近的例子。
- M1 若确认没有可用来源，写清结论即可收工，不要用坐标估算凑数。
