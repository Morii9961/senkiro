# Dispatch Report — P4-S6-B 六城 3D 瓦片、地下站台、1:1 列车与案内板接入网页实景

- **Status**: `IN_PROGRESS`（M1 已合入；M2、M3 代码完成，M4 验证进行中）
- **Branch**: `claude/p4-city-tiles-wiring-1f5652`（从 `feat/p4-city-tiles @ 95061a0` 切出）
- **Worktree**: `E:\Workteree\SENKIRO\p4-city-tiles-wiring-1f5652`
- **Model Used**: M1 初稿 Gemini（`95061a0`）；其余 Claude Opus 5.6

## 1. 做了什么

| 里程碑 | 提交 | 内容 |
|---|---|---|
| M1 | `95061a0`、`9f50509`、`85ec949`、`55f1e1e` | 七条新线路的线形；地下站重建为一条封闭走廊；预览页可拍任意线路。合入提交 `6655438` |
| M2 | `cb538d0`、`241efcd`、`31f8c0b`、`35fbb18`、`8352035`、`292d580` | Phase 4 车模上线运行：编组、掉头、方向幕、客室屏、速度表、车号；模型包可另设地址；大阪站大屋顶下白天亮灯 |
| M3 | `a73238c`、`d08e7c0`、`a2bc0f2` | 八条线路的登记表、城市切换、八座车站的站内站台与实景互跳、缺包提示 |
| M4 | `5850fa0`、`897a0de`、`3bd9a27` | 单元测试与 Chromium 用例；`data-tokyo-3d` 重编译用例补 60 秒时限（README 第 26 条） |

### 1.1 线路

| `corridor` | 城市包 | 车站 | 站台 | 列车 |
|---|---|---|---|---|
| `tokyo-core-sandbox` | `tokyo-yamanote-west` | 新宿、代代木、原宿、涩谷 | 高架 | E235-000，沿用原模型 |
| `yokohama-minatomirai` | 同名 | 横滨、新高岛、港未来 | 地下 | 未制作（Y500 系） |
| `osaka-umeda-loop` | 同名 | 天满、大阪、福岛 | 高架 | 未制作（323 系） |
| `osaka-namba` | 同名 | 樱川、难波、日本桥 | 地下 | 未制作（25 系） |
| `kyoto-station-shijo` | 同名 | 京都、五条、四条 | 地下 | 未制作（10 系、20 系） |
| `kyoto-hankyu-karasuma` | `kyoto-station-shijo` | 京都河原町、乌丸 | 地下 | 阪急 9300，`2026.12.25-1` |
| `nagoya-meieki-sakae` | 同名 | 名古屋、伏见、荣 | 地下 | 未制作（N1000 形、5050 形） |
| `sapporo-chuo` | 同名 | 札幌、大通 | 地下 | 未制作（5000 形） |

没有车模的线路不放替代列车。面板写明车型未制作，只提供俯瞰和站台两个视角。

E233-0 与 E235-1000 已能在预览页运行，也写好了 `src/fleet/*.json`，但目前七城没有一条线路跑这两款车，网页里看不到它们。

### 1.2 换车模的入口

`packages/world-3d-runtime/src/train-models.ts` 的 `loadPackTrain` 是唯一读取车模包的地方，返回每节车的 `CarModel`；`TrainLayer.update` 每帧拿到视点与各车位置。P4-S5-F 的分级模型接进来时，改这两处即可。

## 2. 依据照片与资料的判断

- 阪急特急往大阪梅田跑：车身方向幕烘焙的就是「大阪梅田」，线路第一条轨道因此定为 `hankyu-osaka-umeda`。
- 屏上只显示照片里出现过的画面。下一站没有对应画面时屏幕留黑，不填别的站名。
- `displays.json` 里各帧停留时间都是 `null`，没有查到。轮换沿用东京列车的每帧 3 秒，这是**假定值**。
- 共用一个文件的车，号码由运行时补画，字形取自同一张贴图。
- 没有使用「Now stopping」或孤立的「停車致します。」，有测试守着。

## 3. 契约限制与绕行

`packages/contracts/src/app-search-params.ts` 只在 `region=kanto` 时保留 `corridor`、`sceneVersion`、`camera`，`AppShell.tsx` 有同样的条件。两处都不在写区，所以所有实景链接的 `region` 都写 `kanto`（`WORLD_LINK_REGION`），城市真正所在的地区另记在登记表里，退出时回到进入前的地图；从链接直接打开的，回到该城市所在地区的地图。

## 4. 截图审片

截图都在 `E:\Workteree\SENKIRO-evidence\2026-12-26\p4-city-tiles\`，不进 Git。

| 目录 | 看了什么 | 结论 |
|---|---|---|
| `shots\r3`–`r5` | 难波、四条、五条、乌丸、京都河原町、伏见、大通、横滨、大阪，以及新宿对照 | 走廊封闭，没有断缝；案内板、站名标可读 |
| `m2-r6` | E233-0、E235-1000 的车号、侧面号码、车门屏、绿色车厢 | 通过 |
| `shots\m4-r1` | M1 时没看过的八座：名古屋、荣、札幌、新高岛、港未来、京都（地铁）、樱川、日本桥 | 通过。封闭、无穿模，站名、邻站、编号对得上 |
| `shots\m4-tokyo` | 东京新宿：六种视角里的四种、前后与侧面方向幕、发车牌 | 通过，E235-000 与接线前相同 |
| `m3-r2`、`m3-r3`、`m3-r4` | 八座车站的进出、三城切换、缺包、未知线路、390 像素宽 | 通过；大阪站台正午过暗已修（曝光 1.5 提到 2.4，屋顶下的灯白天也亮） |

## 5. 验证

2026-12-26 实跑，除注明外都在本分支：

| 命令 | 结果 |
|---|---|
| `pnpm check` | 退出码 0，28/28 |
| `pnpm build` | 退出码 0，28/28；入口首包 gzip **193.26 kB**，上限 200 KiB |
| `world-3d-runtime`：`npx vitest run --maxWorkers=4` | 13 个文件，380 条全过 |
| `apps/web`：`npx vitest run tests/rail-3d tests/world-3d --maxWorkers=2` | 退出码 0，69 条全过；其后补的 2 条竞态用例所在文件单独跑，8/8 |
| `rail-3d-assets`：设好 `SENKIRO_PACKS_DIR` 后直接 `npx vitest run` | 退出码 0，183 条全过 |
| Chromium 只跑 `p4-city-3d.spec.ts` | 9 过 1 挂。横滨那条指出「最近车站」认成了 JR 横滨，已修（`d08e7c0`），**修后还没重跑** |
| `pnpm --filter @senkiro/web fonts:check` | 退出码 1，只缺「ぱ」，由 P4-FIX1 修 |
| Chromium 全部用例 | **未运行**，等 P4-FIX1 合入后同步再跑 |

`p4-city-3d.spec.ts` 共 10 条：从东京经三座城市回到原地图；六座车站的站内站台与实景互跳；反复进出难波十次不漏 GPU 对象；缺包提示；手机宽度三种语言。没有装数据包的机器上，要用到包的用例会跳过，不算通过。

23:08 到 23:23 跑这份用例和补拍时，我只查了 cs2，没查到雀魂开着。发现后已停下，之后的浏览器用例等游戏退出再跑。

## 6. 没做或没核实的

- 绿色车厢与相邻车的连接间距应为 20.5 m，运行时只有一个车距，E235-1000、E233-0 的那几节会有约 0.5 m 误差。
- 大阪站台沿用东京的深色磨石地面，没有按 JR 西日本的实拍换。
- 浅色主题下的驾驶舱没有逐张看过。
- 无头浏览器里的帧率只有 13–60，受同机其他任务影响，不能当作性能结论。
- 除派单书的写区外，还改了 `packages/world-3d-runtime` 的 `scripts/`、`rail-alignments/`、`preview/`，以及 README 第 26 条点名的 `packages/data-tokyo-3d/tests/`。
- 外部托管地址（`VITE_SENKIRO_PACKS_BASE_URL`）必须放齐七座城市的包，包括东京；没有在真实的对象存储上试过。

## Contract Requests

1. **放开 `corridor` 的地区限制**：`packages/contracts/src/app-search-params.ts`、`packages/contracts/tests/scene3d.test.ts:34`、`apps/web/src/shell/AppShell.tsx` 三处一起改。改完把 `WORLD_LINK_REGION` 删掉即可。
2. **关西地图上的实景入口**：目前只能从站内 3D 或城市切换进入。入口要加在 `AppShell`，不在写区；生产站还没有托管六城的包，加了也打不开，所以没做。
