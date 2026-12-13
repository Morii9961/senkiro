# P3.5-3D-W1-S1 · 3D 共享契约、双精度空间框架与轨道运动／时钟纯引擎

| 字段 | 值 |
| --- | --- |
| Status | `READY_FOR_MERGE` |
| Branch | `feat/p35-3d-core` |
| 工作树 | `E:\Workteree\SENKIRO\p35-3d-core` |
| 集成目标 | `integration/phase-3.5-3d` |
| Base Commit | `a9ec15f43d00b0bc7ac72353a558a14bb52d9889` |
| Head Commit（实现） | `03359aac5a8e0954d817eaa1ac2d133df5588273` |
| Model Used | Codex GPT-6.2 Sol（桌面会话标识 `gpt-6.2-sol`） |

开工时由 `git rev-parse --show-toplevel`、`git branch --show-current`、`git rev-parse HEAD` 和 `git status --porcelain=v1 -uall` 核实路径、分支、完整 HEAD 与干净状态。工作树开工 HEAD 与 3D 集成分支一致。报告提交位于实现 HEAD 之后，最终分支 HEAD 见回执。M1、M2、M3 和报告提交的共同作者均按派单核对。

## 1. Owned Paths Check

`git diff --name-only a9ec15f43d00b0bc7ac72353a558a14bb52d9889...HEAD` 的路径均在派单写区内。

```text
docs/dispatch/reports/p35-3d-core.md
packages/contracts/src/app-search-params.ts
packages/contracts/src/index.ts
packages/contracts/src/scene3d.ts
packages/contracts/tests/scene3d.test.ts
packages/rail-3d-core/package.json
packages/rail-3d-core/src/consist.ts
packages/rail-3d-core/src/corridor.ts
packages/rail-3d-core/src/door-alignment.ts
packages/rail-3d-core/src/index.ts
packages/rail-3d-core/src/run-clock.ts
packages/rail-3d-core/src/shinjuku-anchors.ts
packages/rail-3d-core/src/spatial-frame.ts
packages/rail-3d-core/src/track.ts
packages/rail-3d-core/src/vector.ts
packages/rail-3d-core/tests/consist.test.ts
packages/rail-3d-core/tests/run-clock.test.ts
packages/rail-3d-core/tests/shinjuku-anchors.test.ts
packages/rail-3d-core/tests/spatial-frame.test.ts
packages/rail-3d-core/tests/track.test.ts
packages/rail-3d-core/tsconfig.build.json
packages/rail-3d-core/tsconfig.json
packages/rail-3d-core/vitest.config.ts
```

## 2. Milestones Completed

- [x] **M1** · `528cc101e518a5b87181a07f985cf3a17d14748d`。追加场景共享契约和关东 Atlas 的 `corridor`、`sceneVersion`、`camera` 可选参数。实现 GRS80 五阶 Krüger 正反算、ECEF 输入、TP 高程单次扣减、两种 geoid 枚举、8 km 原点换挡和 256 m 瓦片的 Float32 量化及反解。默认 geoid 为 `GSIGEO2011`，格网采样由调用端提供。绝对投影通过独立经差级数及子午线数值积分交叉验证。[国土地理院平面直角坐标换算](https://vldb.gsi.go.jp/sokuchi/surveycalc/surveycalc/bl2xyf.html) · [EPSG:6677 的轴序及投影参数](https://epsg.io/6677)
- [x] **M2** · `6106406351e7e4844d084286e279088df3a9c833`。`compilePhysicalTrack` 编译有序方向轨、保留硬点并独立重算弧长。覆盖折返、越站退回、跨段断边和长跳，营业里程偏差超 25% 会告警。Shinjuku 样板直接读取 W0 的九个控制点，轨顶字段全部保留 `null`。E235 求解器从 W0 尺寸表读取 13.8 m 刚体转向架弦距、20 m 单车车钩距、11→1 编组及门位，输出车体姿态、外扫／内切余量、联结间隙、车尾余量和逐车门中心。独立站台边缘、停车参考和门表校核分别执行 0.30 m 停车纵向及 0.15 m 门中心门槛。
- [x] **M3** · `03359aac5a8e0954d817eaa1ac2d133df5588273`。运行时钟直接求值单调分段曲线，支持零速停站、门相位窗、暂停、后台冻结、减弱动效和检查点跳转。减弱动效冻结自动运行，手动跳转可用。场景日照时间由调用端独立管理。新宿锚点从 W0 JSON 与现有站图按 ID 校核，13／14 番线保持独立，新宿站内链接支持可选 `trackNumber`。东口与东南口经独立锚点核对，仿射结果用于残差诊断。B1F 北通道仅电梯 L 具备已核实的无障碍资格，地下街禁区禁止自动连通。

## 3. Verification Results

| 实际命令 | 退出码 | 结果 |
| --- | ---: | --- |
| `pnpm install --frozen-lockfile`（开工基线） | 0 | pnpm 10.33.0，以基线锁文件安装 |
| `pnpm --filter '@senkiro/rail-3d-core...' install --offline --lockfile=false --ignore-scripts` | 1 | 离线缺少 zod 元数据。之后在被忽略的自有包 `node_modules` 内建立链接，复用基线安装的 contracts 与 zod |
| `pnpm --filter @senkiro/contracts test` | 0 | M1 与 M3 均为 16 个文件、174 项通过 |
| `pnpm --filter @senkiro/rail-3d-core test` | 0 | M1 4 项、M2 16 项、M3 24 项通过 |
| `pnpm --filter @senkiro/rail-3d-core typecheck` | 0 | M1、M2、M3 通过 |
| `pnpm check`（根目录） | 0 | Biome 检查 682 个文件，Turbo 的 15 个类型检查任务通过 |
| `pnpm build`（根目录） | 0 | 15 个构建任务通过，包括 Web、contracts 和核心包 |
| `pnpm --filter @senkiro/rail-3d-core build` | 0 | 单包 TypeScript 构建通过 |
| `pnpm install --frozen-lockfile --offline --lockfile-only --ignore-scripts`（M3 后复核） | 1 | `ERR_PNPM_OUTDATED_LOCKFILE`，根锁文件缺新包记录。`pnpm check` 与 `pnpm build` 同样提示缺少新包 importer |
| `git diff --check a9ec15f43d00b0bc7ac72353a558a14bb52d9889...HEAD` | 0 | 分支改动通过空白检查 |

核心单测覆盖东京控制点绝对投影及往返 ≤0.01 m、瓦片共边 ≤0.02 m、169°／173°／177°／180° 反例、30／60／120 Hz 及抖动与 seek 的同一时刻差 ≤0.01 m、错门侧与缺门表禁开门、13／14 分离及楼扶梯无障碍守卫。真实站台测绘、WebGL2 画面和 UI 联调留待垂直切片验证。

## 4. Contract Requests

按用户裁定，根 `pnpm-lock.yaml` 由主控处理。主控把任务分支纳入 3D 集成候选后运行 `pnpm install --lockfile-only`，确认新增 `packages/rail-3d-core` importer，再以 `pnpm install --frozen-lockfile` 验证干净环境。核心包的运行时依赖为 `@senkiro/contracts` 与 `zod`。根依赖清单、旧 v1.2 业务字段及站内模型均未改动。

## 5. Open-Source & Honesty Self-Check

- [x] 提交限于 TypeScript、包配置、测试和交接报告。Wave 0 JSON 由调用端加载；测试直接消费已入库文件。
- [x] 新大久保 2 番线右开、已装站台门且缺独立门表。新宿 14 番线左开、站台门状态为 `none`。两处默认示意停车并关闭同步开门。可通过门闸的测试表是合成夹具。
- [x] 轨顶与实际停标仍缺现场证据。九控制点样板纵断取 W0 示意区间中点，提供几何验证和下游接线基线。下游若要在 CP-02 附近用完整 220 m 编组起步，需提供足够的北端轨道几何；W0 的 CP-01 至 CP-02 约 50 m。
- [x] 运行时状态仅用于展示，未生成真实车次、票价、乘车记录或站内连通事实。

## 6. 合入交接

主控 `P3.5-3D-Coord` 负责生成锁文件并合入 `integration/phase-3.5-3d`，随后推送。本任务树保留独立分支和里程碑提交。
