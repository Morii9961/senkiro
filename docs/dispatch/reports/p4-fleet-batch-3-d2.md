# Dispatch Report — P4-S5-D2（探路车：阪急 2300 系 + 阪急 9300 系 PRiVACE `2359`）

- **Status**: `READY_FOR_MERGE`
- **Worktree**: `E:\Workteree\SENKIRO\gm-d2-hankyu-2300`
- **Branch**: `gm/p4-d2-hankyu-2300`
- **Source Commit (packed `2026.12.27-3`)**: `bb0e55980b21ce05ff6a862f314dca3a32297680`
- **Scope**: 本报告覆盖 D2 探路车 **阪急 2300 系（`hankyu-2300`，2300F 8 辆编组）** 与 **阪急 9300 系补编 PRiVACE 4 号车 `2359`（`hankyu-9300`）**；其余 D2 车系（京阪 8000、阪神 1000、JR 西日本 281、名铁 2000）待后续子单补写。近铁 80000 席位订正已移交 `P4-S5-G`，本单**未触碰 `packages/rolling-stock/`**。

## 1. Owned Paths Check

- `packages/rail-3d-assets/blender-src/p4-fleet/hankyu-2300/**`（新建并完成审片修补）
- `packages/rail-3d-assets/blender-src/p4-fleet/hankyu-9300/**`（仅增补 PRiVACE 4 号车 `2359`：`privace.py`、`privace` 车体条目、`privaceSideLcd`（材质 `side_led`）、`2359` 顺时针 90° 置入 `decals.png` 空白右条 `[1940, 1060, 104, 444]`、`carpet` 及镜头 `40`–`45`；既有 5 节车体几何/节点/包围盒零回归）
- `packages/rail-3d-assets/src/manifests/p4-fleet-d2.ts`（新建，导出 `p4FleetD2`）
- `packages/rail-3d-assets/src/manifests/p4-fleet.ts`（仅添加 `import { p4FleetD2 } from './p4-fleet-d2.ts';` 与 `...p4FleetD2,` 各一行放在 `// new series go above` 上方，既有 `hankyu-9300` 原段未改；`pnpm check` 含 `biome check --error-on-warnings` 与 28 包 `typecheck` 均为 0 错 0 警）
- `packages/rail-3d-assets/src/manifests/p4-fleet-lod.ts`（经 `tools/fleet-lod/build.ts` 更新 `hankyu-2300` 与 `hankyu-9300` 为 `2026.12.27-3`）
- `docs/dispatch/reports/p4-fleet-batch-3-d2.md`（本报告）
- 未改：`common/` 既有文件、`v3-*`、`tests/p4-fleet-{spec,glb,lod}.test.ts`、`tools/fleet-lod/rules.ts`、`packages/rolling-stock/`、`pnpm-lock.yaml`、根目录配置。

## 2. 实拍量测与尺寸依据（先量照片，再建模）

观测图均仅存仓外 `E:\Workteree\SENKIRO-evidence\2026-12-26\p4-fleet-hankyu-2300\photos\`，不进 Git；无商业商标、阪急社章与 PRiVACE 字标/P 徽标。

### 2.1 RailFile 线扫描正侧标定（`60.00 px/m`）

| 编组图 | 尺寸 (px) | 内侧车体中心距均值 | 比例尺 | 来源页面（仅观察） |
|---|---:|---:|---:|---|
| 2300F 东侧 | 9310 × 362 | 1133.90 px / 18.90 m | **59.995 px/m** | <https://railfile.jp/hankyu/formation/2024/07/2300f.html> |
| 2300F 西侧 | 9310 × 362 | — | — | <https://railfile.jp/hankyu/formation/2024/07/2400f.html> |
| 9304F（含 `2359`）东侧 | 9312 × 363 | 1134.00 px / 18.90 m | **60.000 px/m** | <https://railfile.jp/hankyu/formation/2024/07/9304f.html> |
| 9304F（含 `2359`）西侧 | 9310 × 365 | 1133.90 px / 18.90 m | **59.995 px/m** | <https://railfile.jp/hankyu/formation/2024/07/9404f.html> |

### 2.2 主要尺寸与推算值

| 项目 | 取值 | 依据 |
|---|---|---|
| 轨距 / 连结面距 / 车体宽 / 全高 | `1.435 m` / `18.90 m` / `2.78 m`（实测 `2.7799 m`）/ `4.095 m` | 官方与日文维基 |
| 先头车体长 / 中间车体长 | `18.3745 m`（`hankyu-2300`）/ `18.3766 m`（`hankyu-9300`）/ `18.2970 m`（中间车） | 官方 + RailFile + `audit.py` 实测 |
| 门中心 / 门宽 / 地板高 | 一般车 `±5.69, 0.00 m`、宽 `1.30 m`、高 `1.15 m`；PRiVACE 中央单组双开 `0.00 m` | 照片量测，与阪急标准模块一致 |
| 转向架 | 有摇枕 `bolster`、`gauge: 1.435`、`centers: [-6.35, 6.35]`、`wheelbase: 2.10 m`、`wheel: 0.86 m` | RailFile 量测（FS579M/T） |
| 一般车门间大窗 / 车端窗 | 门间 `x = ±2.845 m`, `w = 2.882 m`；车端 `x = ±7.98 m`, `w = 1.802 m` | RailFile 实测 |
| 2300 先头乘务门后窗 | **无**（`6.34–7.95 m` 为连续栗色实墙，与 9300 不同）；乘务门窗 `x = 8.38 m` | RailFile `2300F` 实测 |
| 2300 一般车侧面 LED | `x = ±2.845 m`、`y = 3.12 m`、单块 `0.88 × 0.19 m`（`4.632:1`）；材质 `side_dest`、`148 × 32` 方点（`4.625:1`，误差 `0.14%`），点亮默认车次并在 `displays.json` 诚实注明因 RailFile 停站熄灭而由 `front-2400` 与京都线规格合成 | RailFile `2300F` + 主控信号白名单指示 |
| 车顶空调（无通长侧罩） | 两台外露灰白拱形 `vault` 盒：`x = ±2.435 m`、`length = 3.56 m`、`crest = 3.845 m`、`base = 3.60 m` | RailFile `2300F` / `9304F` 实测 |
| PRiVACE（`2350` / `2359`）侧窗 | 两侧各 7 扇独立圆角银框小窗（共 14 扇），中心 `±1.85..±8.15 m`（节距 **`1.050 m`**），单窗 `0.65 × 0.94 m` | RailFile 实测 |
| PRiVACE 侧面 LCD 位置 | **点对称**位于车外看中央门左侧第一扇窗上部（L `-Z` 在 `x = +1.85 m`，R `+Z` 在 `x = -1.85 m`）；画面 `0.556 × 0.334 m`（`1.66:1`），材质 `side_led` | RailFile `9304F` 双侧 + `Hankyu_Series2300-2352_LED.jpg` |
| PRiVACE 金带与菱形门窗 | 裾部金带 `y = 1.417 m`（置入 `body_decals`，`z = 1.4704 - INSET` 突出车皮 `0.9 mm`）；中央双开门带菱形分割玻璃与金色细框（无 PRiVACE 字标/P 徽标） | RailFile `2350`/`2359` + `2351` 实拍 |
| 涂装与清漆（整车涂装规则） | 全车 `audit.steel: false`；`hankyu-2300` `maroon` `#53252a`（`roughness: 0.24, clearcoat: 0.96 / 0.05`）、`cream` `#e8e0cc`（`0.89 / 0.07`）、`gold` `#b59c6b`（`0.92 / 0.06`）；GLB 不含 `brushed` / `dull` | 晴天 `2303` 实拍校正，与 `hankyu-9300` 色值一致 |
| 受电弓（`2800` / `2850`） | 单臂双台 `x = ±7.35 m`、肘部朝向车体中央、接触高 `5.10 m` | RailFile `2300F` 实测 |

### 2.3 信号材质白名单对齐（`P4-S5-F` / `p4-fleet-lod.test.ts`）

按主控 `2026-12-27` 答复，不改 `rules.ts` 与 `p4-fleet-lod.test.ts`，直接复用信号白名单 `/^mat_v3_(?:head|tail|decals|destination|side_led|(?:front|side)_(?:dest|type))$/`：

- `hankyu-2300`：`lead`/`lead-rear` 命中 6 个（`decals`, `head`, `tail`, `front_dest`, `front_type`, `side_dest`）；`mid`/`mid-siv`/`mid-pantograph` 命中 2 个（`decals`, `side_dest`）；`privace` 命中 2 个（`decals` 独立节点 `body_decals`, `side_led`）。
- `hankyu-9300`：`lead`/`lead-rear` 命中 7 个；`mid`/`mid-siv`/`mid-pantograph` 命中 3 个；`privace` 将 `2359` 顺时针旋转 90° 置入 `decals.png` 空白右条 `[1940, 1060, 104, 444]` 并经独立节点 `body_decals` 输出（既有贴图区域零变动），外屏改用 `side_led`，命中 2 个（`decals`, `side_led`）。

## 3. 方向幕与车内屏（`displays.json`）

- **真实默认车次（`hankyu-2300`）**：平日京都线 **特急 京都河原町行**，大阪梅田 **10:50 发**（11:33 着，PRiVACE 连结，4 号车）。指定席号 `10500 号` 按 18:00 实拍 `18000 号` 推算，已在 `displays.json` 注明。
- **屏幕规格与误差**：
  - `frontType` / `frontDestination`：`144×64`（`margin: [-2, -1]`，可视 `140×62 = 2.258:1` vs `0.56×0.248 m`），红底 `特急 Limited Exp.`、黑底 `京都河原町 Kyoto-kawaramachi`。
  - `sideDestination`（`hankyu-2300` 一般车，材质 `side_dest`）：`148×32`（`4.625:1` vs `0.88×0.19 m = 4.632:1`，误差 `0.14% < 2%`），左红 `特急 Ltd. Exp.` + 右黑 `京都河原町 Kyoto-kawaramachi`。
  - `privaceSideLcd`（材质 `side_led`）：`1000×600`（`1.67:1`）。`2300` 默认橙底 `特急 京都河原町`，另附实拍红底 **`semi-limited-exp` 準特急** 帧；`9300` 默认橙底 `特急 大阪梅田`。底部统一去商业字标/P 徽标，改中性文字 `座席指定車  Reserved Car`。
  - `doorLcd`：`1680×500`（`3.36:1`），`Limited Express | Bound for Kyoto-kawaramachi | Next Juso HK03`，主区 `おおさか うめだ / 大阪梅田 / Osaka-umeda / HK 01`。

## 4. 编组与 `2026.12.27-3` 仓外包清单

### 4.1 `hankyu-2300`（`E:\Workteree\SENKIRO-packs\p4-fleet\hankyu-2300\2026.12.27-3\`）

| 车体键 | 实车 | 号车 | 大小 (B) | 三角面 | 节点 | SHA-256 前 12 位 | LOD mid / far (B) |
|---|---|---:|---:|---:|---:|---|---|
| `lead` | 2300（Tc） | 1 | 6,023,320 | 657,004 | 59 | `5db1a55c5b05` | 1,301,392 / 385,828 |
| `mid-pantograph` | 2800（M） / 2850 | 2, 6 | 6,177,212 | 736,388 | 42 | `0b3547dbe6dc` | 844,160 / 207,920 |
| `mid-siv` | 2900（M'） / 2950 | 3, 7 | 6,061,492 | 708,860 | 40 | `b378a3e1a467` | 815,704 / 202,536 |
| `privace` | 2350（T · PRiVACE） | 4 | 2,149,016 | 251,004 | 30 | `8f1a5ed75eab` | 558,324 / 174,280 |
| `mid` | 2450（T） | 5 | 6,025,348 | 699,152 | 40 | `abee7378264f` | 803,292 / 195,352 |
| `lead-rear` | 2400（Tc） | 8 | 6,070,640 | 662,172 | 58 | `fe1995e3b74d` | 1,301,960 / 385,120 |

### 4.2 `hankyu-9300`（`E:\Workteree\SENKIRO-packs\p4-fleet\hankyu-9300\2026.12.27-3\`）

保留旧版目录 `2026.12.24-1`、`2026.12.25-1`（及中间试包 `2026.12.26-1`、`2026.12.27-1`、`2026.12.27-2`）未删。

| 车体键 | 实车 | 号车 | 大小 (B) | 三角面 | 节点 | SHA-256 前 12 位 | LOD mid / far (B) |
|---|---|---:|---:|---:|---:|---|---|
| `lead` | 9304（Mc） | 1 | 7,765,360 | 792,256 | 65 | `99222807d489` | 1,528,212 / 465,636 |
| `mid-siv` | 9854（M） / 9864 | 2, 6 | 6,513,836 | 744,388 | 44 | `9ea1b026671b` | 919,536 / 245,544 |
| `mid` | 9874（T） / 9894 | 3, 5 | 6,439,972 | 724,236 | 44 | `4f22deed9adf` | 905,060 / 240,296 |
| **`privace`** | **2359（T · PRiVACE）** | **4** | **2,323,412** | **251,004** | **30** | **`9fcec05198e9`** | **663,048 / 225,264** |
| `mid-pantograph` | 9804（M） | 7 | 6,795,768 | 784,180 | 46 | `a1b534577258` | 970,196 / 270,204 |
| `lead-rear` | 9404（Mc） | 8 | 7,487,316 | 753,312 | 63 | `65e50ff20a5b` | 1,477,072 / 440,188 |

- 分级包（`P4-S5-F`）：`E:\Workteree\SENKIRO-packs\p4-fleet-lod\hankyu-2300\2026.12.27-3\` 与 `p4-fleet-lod\hankyu-9300\2026.12.27-3\`。

## 5. 两轮 40-sample Cycles 审片与对照（实拍 / 模型 / 结论）

审片图存仓外：
- `E:\Workteree\SENKIRO-evidence\2026-12-26\p4-fleet-hankyu-2300\`（20 张 + `framesheet_2300.png`）
- `E:\Workteree\SENKIRO-evidence\2026-12-26\p4-fleet-hankyu-9300-privace\`（6 张）

首轮审片检出 10 处 P0/P1 缺陷（PRiVACE 外屏与车号水平镜像、4 根棕色门厅柱刺穿车顶、金带断续 Z-fighting、前脸 `2300`/`2400` UV 底部裁切、额头象牙白罩扭曲起角且高于车顶、贯通门两侧垂直拼缝、下部灯框与踏板条偏方厚、驾驶台双宽屏被仪表台壁面遮黑、`12-cab-wall` 轮椅扶手穿左侧 2 人座、受电弓顶边略裁），已在提交 `bb0e5598` 全部修复并复渲 20 张 40-sample 核验：**0 P0、0 P1 残留**。

| 视角（代表图） | 实拍 | 模型（40 samples，第二轮复核） | 结论 |
|---|---|---|---|
| `2300/01-front.png`, `04-front-detail.png`, `70-sign-front.png`, `75-lamps-head.png` | `2400`, `2303`, `lamps_zoom` | 连续栗色前额无香槟框/PRiVACE 头牌；法线无缝平滑；`2300` 完整无裁；顶部双 2×4 LED 下排 8 颗白灯点亮；下部白标识灯微斜；踏板条细薄；顶罩平滑贴合车顶 | **PASS**（P2：正视白顶罩偏薄、下部银框偏方、`特急` 略偏珊瑚红） |
| `2300/05-rear-lamps.png`, `76-lamps-tail.png` | `2302`, `lamps_zoom` | 顶部前照灯全熄，下部红尾灯亮；`2400` 完整无裁；前额平滑 | **PASS** |
| `2300/02-quarter.png`, `03-side.png`, `20-panto-side.png`, `30-panto-quarter.png`, `60-consist.png` | RailFile `2300F`, `2303` | 乘务门后无窄窗；外露灰白拱形双空调盒；双单臂受电弓肘部内向且 `20-panto-side` 弓头完整未裁；侧面点亮 `特急 京都河原町` 清晰；栗色清漆高光自然；连挂车顶干净无穿柱 | **PASS**（P2：`03-side` 乘务门顶缘偶见 ~2 px 浅斑；天线杆较粗） |
| `2300/07-cab.png`, `12-cab-wall.png` | `cab_2302`, `cab_partition_2302` | 左屏 `車両状態 Train Status`（1–8 车矩阵）与右屏 `速度計 Speed 0 km/h` 清晰明亮正置；中间隔墙为 1 大窗 + 2 下木板 + 右窄门；左重叠 2 人座已移除，轮椅红扶手无遮挡穿插 | **PASS**（P2：T 型手柄与听筒细节可再精致化；右行李架/吊环延伸至乘务门上方） |
| `2300/72-door-lcd.png`, `framesheet_2300.png` | `lcd_door`, `lcd_measure` | 逐字一致：`Limited Express` / `Bound for Kyoto-kawaramachi` / `Next Juso HK 03` / `大阪梅田 HK 01`；正置无镜像、曝光正常 | **PASS** |
| `2300/40-privace-side.png`, `41-privace-door.png`, `42-privace-lcd.png` | RailFile `2350`, `2351`, `2352 LED` | 7+7=14 扇圆角小窗、中央菱形分割双开门、金带连续无断续、车号 `2350` 上下两处均正置无镜像、外屏橙底 `特急 京都河原町` 正置无镜像且无 PRiVACE/P 徽标、车顶零穿柱 | **PASS**（P2：金带止于门框未跨闭门门扇） |
| `2300/43-privace-inside.png`, `44-privace-seats.png` | `2352 Inside` | 1+2 交错绿绒/胡桃木座席、条纹地毯、间接灯槽、门厅玻璃半墙高度已截短至车顶下方；`43` 视角位于门厅，行李架/轮椅区在隔墙后侧未完整入镜 | **WARN (P2)** |
| `2300/08-saloon.png` | `shanai` | 整体木纹、绿绒座席、挂画吊环、棋盘地砖吻合良好 | **未复渲 / WARN**（首轮提示顶吊环支架穿弧形灯罩、靠背腰带为绿非黑，属 `common/saloon_transverse.py` 细节） |
| `9300-privace/40-privace-side.png`, `41-privace-quarter.png`, `42-privace-door.png`, `43-privace-lcd.png` | RailFile `9304F`, `2351`, `2352 LED` | 与邻车 `9854` 色泽/车顶/贯通幌齐平；4 根穿顶柱全部消失；`2359` 上下两处与外屏 `特急 大阪梅田 / 4 号車 / 指定席 Reserved` 均正置无镜像、无商业商标；金带连续无断续 | **PASS**（P2：金带止于门框未跨门扇） |
| `9300-privace/44-privace-inside.png`, `45-privace-seats.png` | `2352 Inside` | 与 `2300` 客室一致：1+2 席、条纹地毯、间接灯槽、零穿顶 | **WARN (P2)**（同 `43`：座椅壳无木纹贴图，远端贯通门透天光） |

代表图路径（每款 ≤ 4 张）：
- `hankyu-2300`：`E:\Workteree\SENKIRO-evidence\2026-12-26\p4-fleet-hankyu-2300\{01-front,07-cab,20-panto-side,42-privace-lcd}.png`
- `hankyu-9300` PRiVACE：`E:\Workteree\SENKIRO-evidence\2026-12-26\p4-fleet-hankyu-9300-privace\{40-privace-side,41-privace-quarter,42-privace-door,43-privace-lcd}.png`

## 6. 验证命令与真实退出码

| 命令 | 退出码 | 结果 |
|---|---:|---|
| `audit.py`（`hankyu-2300` 全 6 节 + `hankyu-9300` `privace`，修改后实跑） | 0 | 全部 OK（`width 2.7799`，`lead`/`lead-rear` `18.3745`，中间车 `18.2970`，`privace` 30 meshes / 4 door sweeps / 1 walkway / 3 glazing rays） |
| `compare.py --strict`（`hankyu-9300` 旧 5 节 vs `2026.12.25-1`） | 0 | 5/5 `IDENTICAL layout`（包围盒最大差 `0.000 mm`；旧 5 节 `decals.png` 仅右条空白区新增 `2359`，几何/节点/三角面零变化） |
| Khronos `gltf-validator@2.0.0-dev.3.10`（两包 `2026.12.27-3` 全部 12 `.glb`） | 0 | 12/12 `err=0 warn=0 hint=0` |
| `SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs` 下 `packages/rail-3d-assets` `npx vitest run` | 0 | **14/14 文件，294/294 用例通过，0 失败，0 跳过**（含 `p4-fleet-spec.test.ts` 33/33、`p4-fleet-glb.test.ts` 52/52、`p4-fleet-lod.test.ts` 85/85） |
| `pnpm check`（`biome check --error-on-warnings . && turbo run typecheck`） | 0 | 28/28 包 typecheck 通过，0 错 0 警（`p4-fleet.ts` 无警告） |
| `pnpm build`（最终 manifest 生成后复跑） | 0 | 28/28 包构建通过（4.773s） |
| `hankyu-2300/08-saloon.png` 第二轮复渲 | — | 未运行（本单未改动 `common/saloon_transverse.py`） |
| `git status` / `git log` trailer 核验 | 0 | 仅单行 `Co-authored-by: gemini-code-assist[bot]`；无二进制或下载照片入库；无 C 盘写入 |

## 7. 未核实 / 遗留 P2 项

- `2300/08-saloon.png` 未在第二轮复渲（吊环支架穿灯罩与腰带色属既有 `common/saloon_transverse.py`）。
- PRiVACE `2350`/`2359` 裾部金带目前止于门框未跨闭门门扇；座椅外壳为平色胡桃木材质未贴木纹；`43-privace-inside.png` 视角未能直接展示行李架与轮椅区全貌（实际几何已在 `privace.py` 中生成）。
- `2300` 正面象牙白顶罩正视偏薄、`03-side.png` 乘务门顶缘偶见 ~2 px 浅斑、下部银灯框偏方（发光灯带已斜切）、驾驶台 T 型手柄与白听筒造型偏简。
- `2300` 一般车侧面 LED（`side_dest`）实拍熄灭，已按京都线规格合成点亮并在 `displays.json` 注明；`10500 号` 由 `18000 号` 推算。


---

# Dispatch Report — P4-S5-D2（第 2 款：京阪 8000 系 `keihan-8000`，8 辆编组含 4 号车双层 `8801` + 6 号车 Premium Car `8551`）

- **Status**: `READY_FOR_MERGE`
- **Worktree**: `E:\Workteree\SENKIRO\gm-d2-keihan-8000`
- **Branch**: `gm/p4-d2-keihan-8000`
- **Source Commit (packed `2026.12.27-3`)**: `33d71da2a777a5657db7e8e86aa5ac723cb191f3`
- **Scope**: 仅新增 `keihan-8000`（8 辆编组 `8001F` 对应 7 个 GLB 车体键），保留既有 `hankyu-2300` 与 `hankyu-9300` 章节及 manifest 数据未动；未触碰 `common/`、`v3-*`、`tests/p4-fleet-{spec,glb,lod}.test.ts`、`tools/fleet-lod/rules.ts`、`packages/rolling-stock/`、`p4-fleet.ts`、`pnpm-lock.yaml` 与根目录配置。

## 8. `keihan-8000` Owned Paths Check

- `packages/rail-3d-assets/blender-src/p4-fleet/keihan-8000/**`（9 文件：`art.ps1`、`dd8800.py`、`desk.py`、`displays.json`、`panto.py`、`parts.py`、`premium8550.py`、`shots.json`、`spec.json`）
- `packages/rail-3d-assets/src/manifests/p4-fleet-d2.ts`（经 `common/pack.py` 在 `// new series go above` 上方追加/更新 `keihan-8000` 段）
- `packages/rail-3d-assets/src/manifests/p4-fleet-lod.ts`（经 `node tools/fleet-lod/build.ts --series keihan-8000 --version 2026.12.27-3` 更新 `keihan-8000` 段；既有 `jr-east-e235-1000` 等条目未改）
- `docs/dispatch/reports/p4-fleet-batch-3-d2.md`（仅追加本节，保留 §1–§7 原文）

## 9. `keihan-8000` 实拍量测与关键设计

观测图与官方时刻表仅存仓外 `E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-keihan-8000\photos\`，不入 Git；严禁且**未绘制**京阪社章、`KEIHAN` 字标、鸽子特急徽标（鸠标）与 `PREMIUM CAR` 商业标识。

### 9.1 RailFile `8001F` 正侧标定（`60.04 px/m`）

| 编组图 | 尺寸 (px) | 内侧车体中心距 | 比例尺 | 来源页面（仅观察） |
|---|---:|---:|---:|---|
| 8001F 整编 8 辆 | 9244 × 378 | 1122.8 px / 18.70 m | **60.0428 px/m** | <https://railfile.jp/keihan/formation/2024/04/8001f.html> |

### 9.2 主要尺寸与依据

| 项目 | 取值 | 依据 |
|---|---|---|
| 轨距 / 连结面距 / 车体宽 / 全高 | `1.435 m` / `18.90 m`（先头）·`18.70 m`（中间） / `2.78 m`（实测 `2.7801`·`2.7799 m`）/ `4.205 m` | 官方与日文维基 |
| 先头 / 中间车体长 | 先头 `18.3030 m`（`plan` `9.18` + `0.003` 眉带外偏）、中间 `18.2400 m` | RailFile + `audit.py` 实测 |
| 转向架 | 有摇枕 `bolster`、`gauge: 1.435`、`centers: [-6.25, 6.25]`、`wheelbase: 2.10 m`、`wheel: 0.86 m` | Rail Hobidas（KW-88/KW-88B）+ RailFile |
| 车门与空心 `戸袋窓`（pocket windows） | 单开 `1.10 m` 内藏拉门（普通/双层每侧 2 门，Premium Car 每侧 1 门 `x=+5.00`）；`recess: 0.025`，`pocket_glazing` 外片与 `frit` 框 `z >= 1.380`、内框 `z <= 1.290`，门扇扫掠区间 `z ∈ [1.312, 1.3525]` 完全净空，门上红额墙由 `door_frieze_caps`（`y ∈ [2.990, 3.390]`）补齐 | RailFile 实测 + `audit.py` 扫掠校验 |
| 纵向色带高度 | 底黄 `0.95–1.74 m`、金腰带 `1.74–1.82 m`、优雅红 `1.82–3.39 m`、侧窗 `1.98–2.93 m`、车顶肩 `3.39–3.69 m`、顶脊 `3.74 m`、空调罩 `3.70–4.045 m` | RailFile 实测 |
| 4 号车双层（`8801`，`dd8800.py`） | 中央 `[-4.60, +4.60]` 黄色下沉腹舱底 `y = 0.56 m`；橄榄金新月弧 `dd_arch`（`#7c6c3b`）由中心 `0.80 m` 顺滑上扬至 `±4.55 m` `1.80 m`（衬框内退 `3 mm` 杜绝 Z-fighting）；空心拱形灰白顶罩 `[-5.58, +5.58]` 顶 `4.05 m`（`[-4.45, +4.45]` 内腔高于 `3.84 m` 2F 天花板与 `3.816 m` 灯带）；双层 2+2 深色花绒座席 + 珊瑚红头枕 + 橘红圆环扶手；两端紧凑空调盒 `±6.95 m`；侧面 LED 位于出町柳端窗上方 `x = +7.50, y = 3.17 m` | RailFile + `dd_side.jpg` + `dd_1f.jpg` + `dd_2f.jpg` |
| 6 号车 Premium Car（`8551`，`premium8550.py`） | 全身优雅红配三条金细线（`1.07 / 1.77 / 3.13 m`）；单开 45° 金色菱格门（`gold_lattice`）+ 竖椭圆窗 + 两侧格栅门框，无商业字标；2+1 黑底点纹高背席 + 绯红头枕饰条 + 抛光金球抓手；同心米色地毯与灰走道；门厅上方 `lcd_premium`（`right=(0,0,1)` 正置）；侧显 `side_led` 位于 `x=-1.60, y=3.25 m`（`0.64 × 0.16 m`） | RailFile + `premium_8551.jpg` + `premium_inside.jpg` + `premium_seat.jpg` |
| 受电弓（`8001` / `8151`，`panto.py`） | PT4805 式下枠交差形双台 `x = ±6.10 m`、接触高 `5.10 m` + 车顶母线 | RailFile 实测 |
| 整车涂装规则 | 全部 7 节 `audit.steel: false`；`red`/`yellow`/`gold`/`dd_arch`/`mask` 均标 `paint: true`（`clearcoat: 0.89–0.96`, `clearcoatRoughness: 0.05–0.07`）；GLB 中不含 `brushed` 或 `dull` | `INBOX.md` + `p4-fleet-glb.test.ts` |
| LOD 信号白名单命中 | `lead`/`lead-rear` 6 个（`head`, `tail`, `front_type`, `front_dest`, `side_dest`, `decals`）；`mid`/`mid-siv`/`mid-pantograph`/`dd` 2 个（`side_dest`, `decals`）；`premium` 2 个（`side_led`, `decals`） | `tests/p4-fleet-lod.test.ts:299` |

## 10. `keihan-8000` 方向幕与车内屏（`displays.json`）

- **真实默认车次**：平日京阪本线 **特急 `B1205A`（淀屋橋行）**，出町柳 `12:25` → 三条 `12:28` → **祇園四条 `12:30`（KH39 停车中）** → 七条 `12:32` → ... → 北浜 `13:17` → 淀屋橋（KH01）。指定席号 `1205号` 按官方 PDF 中 `B0809A` 对应 `0809号` 推算，已在 `displays.json` 诚实注明。
- **屏幕与方点误差**：
  - `frontType`（`front_type`）：`96×32` 点（`margin [2,2]`，`100×36 = 2.78:1` vs `0.56×0.195 m = 2.87:1`），洋红底白字 `特急 / Limited Exp.`。
  - `frontDestination`（`front_dest`）：`112×32` 点（`margin [2,2]`，`116×36 = 3.22:1` vs `0.64×0.195 m = 3.28:1`，误差 `1.8%`），黑底白字 `淀屋橋 / Yodoyabashi`。
  - `sideDestination`（`side_dest`）：`128×32` 方点（`4.000:1` vs `0.74×0.185 m = 4.000:1`，误差 `0.00%`；对照 `side_led_8109.jpg` 实测发光区 `1082×265 px = 4.083:1`），左洋红 `特急 Ltd. Exp.` + 右黑 `淀屋橋 Yodoyabashi`（合成自实拍色彩与点阵几何，已入 `notPhotographed`）。
  - `premiumSideLed`（`side_led`）：`160×40` 方点（`4.000:1` vs `0.64×0.16 m = 4.000:1`，误差 `0.00%`），`特急 淀屋橋 / 1205号 指定席 12:30`（合成帧，无商业标志，已入 `notPhotographed`）。
  - `doorLcd`（`lcd_info`）：`1024×600`，`特急 | 3号車 | 淀屋橋 よどやばし ゆき | 祇園四条-京橋-淀屋橋 | 12:30`（经 `framesheet_keihan8000.png` 核验）。
  - `premiumDoorLcd`（`lcd_premium`）：`1280×720`，`特急 | 淀屋橋 ゆき | 6号車 12:30 | KH39 停車中 祇園四条 次は 七条` + 楼梯/电梯图标 + `8–1` 编组（高亮 `6`），无运营商标。

## 11. `keihan-8000` 编组与 `2026.12.27-3` 仓外包清单

`2026.12.27-1` 为首轮审片中间包，`2026.12.27-2` 为二轮整车定稿包（commit `c4a3d48e`）；最终发布与 manifest 均指向 **`2026.12.27-3`**（仅返修 `dd8800.py` `hoop_red`，源码提交 `33d71da2a777a5657db7e8e86aa5ac723cb191f3`，其余 6 节 SHA-256 与 `2026.12.27-2` 完全一致）：

- 主包目录：`E:\Workteree\SENKIRO-packs\p4-fleet\keihan-8000\2026.12.27-3\`
- 分级包目录：`E:\Workteree\SENKIRO-packs\p4-fleet-lod\keihan-8000\2026.12.27-3\`

| 车体键 | 实车 | 号车 | 大小 (B) | 三角面 | 节点 | SHA-256 前 12 位 | LOD mid / far (B) |
|---|---|---:|---:|---:|---:|---|---|
| `lead` | 8001（Mc） | 1 | 4,262,924 | 556,368 | 55 | `c3b81b75f91c` | 908,632 / 269,280 |
| `mid-siv` | 8101（M） | 2 | 3,737,544 | 512,394 | 34 | `c9d1eb0da738` | 511,600 / 151,056 |
| `mid` | 8501（T，复用 3/5 号车） | 3 | 3,713,820 | 505,866 | 34 | `d8cb94af5646` | 501,828 / 145,400 |
| `dd` | 8801（T · 双层） | 4 | 2,527,224 | 209,388 | 27 | `8d41ab6803a2` | 525,364 / 147,448 |
| `premium` | 8551（T · Premium Car） | 6 | 2,578,548 | 191,940 | 25 | `5617f98a0aa1` | 680,708 / 145,672 |
| `mid-pantograph` | 8151（M） | 7 | 3,818,888 | 528,842 | 37 | `6a8bc271dce2` | 535,852 / 155,324 |
| `lead-rear` | 8051（Mc） | 8 | 4,181,584 | 539,920 | 52 | `194f2e790b93` | 884,388 / 265,020 |

## 12. `keihan-8000` 两轮 40-sample Cycles 审片（实拍 / 模型 / 结论）

审片图存仓外 `E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-keihan-8000\plates\`（共 22 张 + `framesheet_keihan8000.png` + `sheets/`）。首轮审片检出 6 项问题（`53-prem-lcd` 水平镜像、`40-dd-side` 橄榄金新月弧扁平且与内衬盒共面 Z-fighting、`43-dd-2f` 实心顶罩遮挡 2F 天花板灯带导致全暗、单开拉门上方红额墙缺口露出白色门楣、`1`/`6` 号车标压窗框、排障器略亮与金格栅为正方棋盘），全部在提交 `c4a3d48e` 修复并复渲 14 张 40-sample GPU 核验：**0 P0、0 P1 残留**。

| 视角（代表图） | 实拍 | 模型（40 samples，第二轮复核） | 结论 |
|---|---|---|---|
| `01-front.png`, `02-quarter.png`, `04-front-detail.png`, `70-sign-front.png`, `75-lamps-head.png` | `front_8051`, `quarter_8057` | 弧形亮黑面罩平滑下探；红/金腰带顺接两侧；`特急 / Limited Exp.` 与 `淀屋橋 / Yodoyabashi` 正置锐利；上排白 LED 前照灯点亮、下排银框尾灯熄灭；无鸠标与 `KEIHAN` 字标；深灰蓝排障器 `#686f76` 贴合自然 | **PASS**（P2：排障器转角略方；顶红眉上方灰顶脊微露） |
| `05-rear-lamps.png`, `76-lamps-tail.png` | `front_8051` | 尾端前照灯全熄、下排双红尾灯点亮；`8051` 清晰无裁切 | **PASS** |
| `03-side.png`, `20-panto-side.png`, `30-panto-quarter.png` | RailFile `8001F` | 门上红额墙 `door_frieze_caps` 无白漏；`1`/`7` 车标居中于红柱净空；双下枠交差形受电弓完整入镜无裁切；空心 `戸袋窓` 玻璃通透；红黄清漆高光自然 | **PASS** |
| `40-dd-side.png`, `41-dd-quarter.png`, `42-dd-1f.png`, `43-dd-2f.png` | RailFile `8801`, `dd_side`, `dd_1f`, `dd_2f` | 橄榄金新月弧 `0.80→1.80 m` 饱满顺滑、零 Z-fighting；`4` 车标与 `8801` 正置净空；1F/2F 明亮通透；第 3 轮返修（`33d71da2`）已将 `hoop_red` 移至过道侧椅背外角顶、圆心抬至 `top+0.132 m` 并加短立柱衔接、改为 24×12 无缝闭合圆环，`42-dd-1f`/`43-dd-2f` 全高清复核零穿模零断缝 | **PASS** |
| `50-prem-side.png`, `51-prem-door.png`, `52-prem-inside.png`, `53-prem-lcd.png` | RailFile `8551`, `premium_8551`, `premium_seat`, `lcd_premium_2` | 全红车体配三金细线；45° 金色菱格单开拉门配竖椭圆窗、无商业标志；`6` 车标居中红柱净空；2+1 黑绒高背席配金球扶手、同心米毯；`53-prem-lcd` 已修正正置可读（`KH39 祇園四条`、`8–1` 高亮 `6`） | **PASS**（P2：金菱格尺寸可再细化） |
| `07-cab.png`, `08-saloon.png` | `cab_8059`, `saloon_8505` | 棕色驾驶台配双圆形白底模拟表盘（`SPEED`、`MR / BC`）、T 型手柄与换向柄；普通客室浅灰白壁面、珊瑚红头枕、金色褶帘、灰地砖 | **PASS**（P2：右黑色听筒在棕台上对比偏低） |
| `60-consist.png` | — | 4 节代表编组（`lead`+`dd`+`premium`+`lead-rear`）齐平连挂、色带连续 | **PASS / P2**（`common/review.py` 未自动将 `lead-rear` 绕 Y 旋 180°，尾车驾驶室朝内；单车尾端见 `05`/`76`） |
| `71-sign-side.png`, `framesheet_keihan8000.png` | `side_led_8109`, `lcd_8505` | 侧面 `特急 Ltd. Exp. | 淀屋橋 Yodoyabashi` 正置锐利；`doorLcd` 与 `premiumSideLed` 已在 `framesheet` 核验 | **PASS**（`doorLcd` 未单独设 Cycles 室内镜头） |

代表图路径（4 张）：
- `E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-keihan-8000\plates\{01-front,40-dd-side,43-dd-2f,51-prem-door}.png`

## 13. `keihan-8000` 验证命令与真实退出码

| 命令 | 退出码 | 结果 |
|---|---:|---|
| `art.ps1` + `FrameSheet` | 0 | 全部贴图与 `framesheet_keihan8000.png` 生成成功（目视核验 6 帧） |
| `build.py`（第二轮全部 7 车） | 0 | 7/7 导出成功（51s 含 `audit.py`） |
| `audit.py`（第二轮全部 7 车逐车） | 0 | 7/7 OK（`lead`/`lead-rear` `width 2.7801, length 18.3030, cab_mfd 63/63`；其余 `2.7799, 18.2400`；门扫掠、通道、玻璃射线全过） |
| `build.py --car dd` & `audit.py --car dd`（第 3 轮抓手返修） | 0 | `dd` 导出 4.4s，`AUDIT dd OK: 27 meshes, 4 door sweeps, 2 walkway boxes, 3 glazing rays` |
| `pack.py`（`2026.12.27-3`，commit `33d71da2`） | 0 | 7/7 打包并更新 `p4-fleet-d2.ts`（仅 `dd` 哈希变更） |
| `node tools/fleet-lod/build.ts --series keihan-8000 --version 2026.12.27-3` | 0 | 7/7 分级并更新 `p4-fleet-lod.ts` |
| Khronos `gltf-validator@2.0.0-dev.3.10`（`2026.12.27-3` 全部 7 `.glb`） | 0 | 7/7 `err=0 warn=0 hint=0` |
| `SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs` 下 `packages/rail-3d-assets` `npx vitest run` | 1 | **13/14 文件、368/369 用例通过，0 跳过**；`keihan-8000` 全过（`p4-fleet-spec` 48/48、`p4-fleet-glb` 84/84、`p4-fleet-lod` 中 `keihan-8000` 15/15）；唯一失败为既有分支遗留：`jr-east-e235-1000` LOD `sourceVersion` `'2026.12.26-1'` vs manifest `'2026.12.27-1'`（非本单写区，未改动） |
| `pnpm check` & `pnpm build`（最终提交前复跑） | 0 / 0 | `biome check --error-on-warnings .`（1682 文件 0 错 0 警）+ 28/28 typecheck（8.491s）+ 28/28 build（8.837s） |

## 14. `keihan-8000` 未核实 / 遗留说明

- 普通车日常 `特急` 侧面全彩 LED 与 Premium Car `1205号` 侧面 LED 在 Wikimedia Commons 无正拍实图，已在 `displays.json` `notPhotographed` 中诚实标注为按实测 `4.000:1` 点阵与官方时刻表合成。
- `doorLcd`（`lcd_info`）与 `premiumSideLed` 未单独设 Cycles 近景镜头，仅通过 `framesheet_keihan8000.png`（及 `50-prem-side.png` 远景）目视核验。
- `60-consist.png` 因 `common/review.py` 不旋转 `lead-rear`，8 号车驾驶室朝内；未改 `common/review.py`。
- `mid`（`8501`）同时代表 3/5 号车，`art.ps1` 已预留 `8751` 贴图位。
- `jr-east-e235-1000` 的 `p4-fleet-lod.test.ts` 版本不匹配为既有分支状态，本单未触碰 `jr-east-e235-1000`。

## 15. `hanshin-1000` 概览与双涂装切换（阪神 1000 系 · `1202F`）

- 编组：6 辆基本编组 `1202F`（`1202` Tc - `1002` M1 - `1102` M2 - `1302` T - `1052` M3 - `1252` Tc，3M3T），标准轨 `1.435 m`，转向架 `SS171M / SS171T`（由 `bogie_ss171.py` 替代公共转向架并复用 `wheelsets_wide()`，`frameZ=1.02 m`、轮缘深 `0.027 m`）。
- 源码目录：`packages/rail-3d-assets/blender-src/p4-fleet/hanshin-1000/`（含 `spec.json`、`displays.json`、`art.ps1`、`parts.py`、`cab_desk.py`、`bogie_ss171.py`、`shots.json`）。
- **双涂装可切**（依据 Morii 2026-12-24 决议，`README.md` §6 #30）：
  - **默认导出 Re Vermilion（朱红，2025 新涂装）**：`#c8332c` 清漆（`clearcoat: 0.92`, `clearcoatRoughness: 0.06`）包覆前额眉额、前脸外立柱、驾驶室侧颊、乘务员门（含四边凹缝）、客门与门上额块；`brushed` / `dull` 保持裸不锈钢无清漆（未写 `"steel": false`）。
  - **切换为原版 Vivace Orange（橙色）**：
    ```powershell
    pwsh -NoProfile -File packages/rail-3d-assets/blender-src/p4-fleet/hanshin-1000/art.ps1 -Livery orange -OutputDir <art_orange>
    $env:HANSHIN_LIVERY = 'orange'
    & 'E:\Program Files\Blender Foundation\Blender 5.3\blender.exe' -b --factory-startup --python-exit-code 1 -P packages/rail-3d-assets/blender-src/p4-fleet/common/build.py -- --series packages/rail-3d-assets/blender-src/p4-fleet/hanshin-1000 --art <art_orange> --out <glb_orange>
    Remove-Item Env:\HANSHIN_LIVERY
    ```
    切换后 `parts.py` 的 `_apply_livery_override()` 将 `mat_v3_accent_paint` 改为 `#de6e24` 清漆橙，并将 `mat_v3_cab_collar` 改为裸缎面不锈钢 `#9aa0a6`（`metallic: 0.86`, `roughness: 0.36`, `Coat Weight: 0.0`），同时橙色前下部彩条止于不锈钢外立柱内侧、额顶过渡与下裙侧角不向驾驶室不锈钢侧壁包边，复现原版橙色涂装仅限于前额/前裙中段/客门/门上额块的特征。
  - **双涂装实拍依据**：Re Vermilion 采样自阪神 2025-07-07 官方新闻稿 PDF 与 `File:Hanshin_1000_1202F_Re_Vermilion.jpg`（`#d5453e`）、`File:Hanshin_Series1000R-1205.jpg`（`#be242d`）；Vivace Orange 采样自 `File:Hanshin_Series1000-1608.jpg`（`#d68a3a`）、`File:Hanshin_Series1000-1212.jpg`（`#b4702a`）、`File:Hanshin_Series1000-1256.jpg`（`#b36626`）与 RailFile `1211F`（`#e38546`）。橙色验证图存仓外 `E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-hanshin-1000\orange\` 与 `hanshin-1000-orange-side-by-side.jpg`，不进 Git。
- **商业标志红线**：未绘制阪神社章、`HANSHIN` 字标、神户-奈良心形丝带徽标、阪神虎标贴或 SDGs 涂装。

## 16. `hanshin-1000` 尺寸解算与方向幕校验

- 标定基准：RailFile.jp `1211F`/`1261F` 东/西侧全编组线扫立面（仅观察，不进 Git），实测比例 `59.9841 px/m`，轨面 `yRail = 333.0 px`；与公开尺寸（先头车车体 `18.38 m` / 连结面 `18.98 m`，中间车 `18.18 m` / `18.88 m`，车宽 `2.750 m` → `body.inset = 0.100`，地板 `1.130 m`，车门宽 `1.300 m`，中车顶高 `3.670 m`，空调顶 `4.060 m`，轨距 `1.435 m`，定员 44/50 合计 288 席）吻合。
- 实测关键位置（以 `1202` 驾驶室朝 `+X`、中门居中为 `0.00`）：
  - 车门中心：`[-5.57, 0.00, +5.57] m`（高 `1.13..2.98 m`，门叶 `height: 1.838 m` 留足门槛净空）。
  - 车窗：扉间宽双格中窗中心 `±2.785 m`（宽 `2.70 m`，带竖中梃与 `y=2.66 m` 上横梁）；非驾驶室端宽单幅端窗中心 `±7.835 m`（宽 `1.67 m`，按 `rf_1211f_east.jpg` 保持单幅无竖中梃）；驾驶室后窄窗 `+7.25 m`（宽 `0.44 m`）；乘务员门 `+8.30 m`（宽 `0.56 m`），`cab_collar` 分界缝 `+7.68 m`。
  - 门侧白横带（`whitePiers`）：每侧 6 柱，每柱 7 道 `0.078 m` 白横条 + 6 道 `0.074 m` 净空（`y=1.93..2.92 m`），避开门框与窗胶条。
  - 侧面 LED：`1202`/`1252` 位于后跨 `-2.785 m`，中间车 `1002`/`1102`/`1302`/`1052` 位于前跨 `+2.785 m`（`y=3.16 m`，面板 `0.81 × 0.18 m`，`144 × 32` 方点，比例误差 `0.00%`）。
  - 受电弓（单臂，接触高 `5.10 m`）：仅设 2/3/5 号车——`1002`/`1102` 居后（`-7.50..-5.80 m`）折膝朝 `+X`（`1202` 侧），`1052` 居前（`turn: true`）折膝朝 `-X`（`1252` 侧）。
- 方向幕（`displays.json`，`series: "hanshin-1000"`）：选定官方尼崎站平日时刻表（2025-02-22 修订，`amagasaki_n1.pdf`）`10:19` 发车**快速急行 近铁奈良**（阪神段蓝底种别框，近铁段红底）；`p4-fleet-spec.test.ts` 一致性核验通过（`checked = 14 > 10`）。前灯组与侧 LED 材质均满足 LOD 信号白名单（先头车 6 个、中间车 2 个）。

## 17. `hanshin-1000` 打包与 LOD 分级（`2026.12.27-3`）

- 原车包：`E:\Workteree\SENKIRO-packs\p4-fleet\hanshin-1000\2026.12.27-3\`（构包源码提交 `50afbb5977b0cd19cf7ec45340ea2883407930af`）。
- 分级包：`E:\Workteree\SENKIRO-packs\p4-fleet-lod\hanshin-1000\2026.12.27-3\`（使用合入 `7878826f` 后的新版 `tools/fleet-lod/build.ts` 构建）。

| 车体键 | 实车 | 号车 | 原包大小 (B) | 三角面 | 节点 | SHA-256 前 12 位 | LOD mid (B / tri) | LOD far (B / tri) | gltf-validator (err/warn/info) |
|---|---|---:|---:|---:|---:|---|---|---|---:|
| `lead` | 1202（Tc） | 1 | 19,839,032 | 319,153 | 63 | `ecf3cfc6c250` | 1,551,412 / 37,373 | 269,568 / 15,912 | 0 / 0 / 619 |
| `mid-panto-m1` | 1002（M1） | 2 | 19,338,408 | 326,754 | 44 | `6339c9417dea` | 1,108,008 / 35,485 | 175,416 / 14,032 | 0 / 0 / 537 |
| `mid-panto-m2` | 1102（M2） | 3 | 19,338,412 | 326,754 | 44 | `bf6e76c19007` | 1,108,008 / 35,485 | 175,416 / 14,032 | 0 / 0 / 537 |
| `mid` | 1302（T） | 4 | 19,215,728 | 307,970 | 42 | `593a75906918` | 1,077,920 / 31,042 | 161,272 / 12,324 | 0 / 0 / 520 |
| `mid-panto-m3` | 1052（M3） | 5 | 19,338,452 | 326,754 | 44 | `37f9e64450c7` | 1,107,964 / 35,424 | 175,752 / 14,035 | 0 / 0 / 537 |
| `lead-rear` | 1252（Tc） | 6 | 19,839,036 | 319,153 | 63 | `ccc081feaf65` | 1,551,412 / 37,373 | 269,572 / 15,912 | 0 / 0 / 619 |

## 18. `hanshin-1000` 并排拼图与 40-sample Cycles 审片（第 5 轮 · 实拍 / 模型 / 结论）

响应主控独立拼图打回意见，完成第 5 轮针对性返修（提交 `50afbb59`），重渲全部 21 张 Re Vermilion 40-sample + 4 张 Vivace Orange 40-sample，并重新拼图逐对目视复核（**0 P0、0 P1**）：
1. 额头前照灯盒放大并下移至 `0.68×0.25 m, y=3.38 m`；去掉居中白柱天线，改在 `parts.py` 自建偏右细深灰倒 L 天线（`z=-0.22 m`）。
2. 下裙改为深炭灰 `#686d74`，左右外翼恢复宽挺直竖立造型（消除船底内收）。
3. 裸不锈钢基色下压至 `#8e949a / #7a8086`（无清漆），白横条改为哑光 `#f6f8fa`，消除上部反光吞并 5–7 号白条造成的「下部 4 道暗纹」错觉，7 道白条自下至上锐利分明。
4. 停用 `saloon_moulded` 高大弯翼隔板（`screens: "none"`），在 `parts.py` 重做靠背高度平顶低矮金属矩形隔板 + 向上弯折接行李架立杆 + 横向回墙扶手（`09-seats` 同角度对齐 `saloon_seat.jpg`）。
5. 下部 7 格双色灯加宽拉低收细（`z=0.44..1.12, y=1.38, h=0.088`）、熏黑细框与细分隔条；贯通门框下延至底边分隔左右下唇彩条；`4a`/`4b` 拼图与 `75`/`76` 镜头统一为完整前脸双灯区同构图对比。
6. Vivace Orange 前额改为向内收窄的梯形橙色眉额，两侧外角与驾驶室侧壁保持整洁裸不锈钢，不再向乘务员窗周围过包。

- 主并排拼图：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-hanshin-1000\hanshin-1000-side-by-side.jpg`
- 橙色切换涂装并排拼图：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-hanshin-1000\hanshin-1000-orange-side-by-side.jpg`

| 视角 / 部位 | 实拍 | 模型（第 5 轮 40 samples + 并排拼图） | 结论 |
|---|---|---|---|
| `01-front`（正面 · Re Vermilion） | `re_1202f_orig.jpg`（无纯正面直拍）：圆弧红眉、较大额头黑药丸双头灯、深炭灰宽挺分体下裙、宽银贯通门框下延至底分隔左右红唇、圆拱渡り板 | 额头灯盒 `0.68×0.25 m` 比例协调、宽银贯通框下延分隔左右红唇、圆拱渡り板带铰链、深炭灰下裙外翼挺直利落、无居中白柱天线（心形标按红线略去） | **通过** |
| `02-quarter`（3/4 · 同角度对齐 `re_1205.jpg`） | `re_1205.jpg`：赤红前围与乘务员门接深色缎面不锈钢车身，7 道白横条锐利分明，深灰直立外翼下裙 | 机位与 `re_1205.jpg` 贴近；深缎面不锈钢上 7 道哑光白条从底到顶全部清晰无眩光粘连；深灰直立下裙与连续红唇界线准确；乘务员门四边凹缝清晰 | **通过** |
| `03-side` / `20-mid-side`（侧面） | RailFile `1211F`（橙色旧版，拼图水平翻转对齐车头朝右）：3 门、宽双格中窗、单幅端窗、7 道白横带、偏右深灰倒 L 天线 | 纵向比例精确；6 柱均清晰 7 道白横条、窗下侧墙平整光面无多余横条；仅中窗保留竖中梃与上横梁，端窗单幅；深灰 `cab_radio_antenna` 位于车头顶后侧 | **通过** |
| `75-lamps-head` / `76-lamps-tail`（`4a`/`4b` 全前脸同构图） | `or_1202f_nara.jpg`、`tail_tsuruhashi.jpg`：完整前脸同时可见额头双头灯与修长低矮 7 格双色灯 | 同构图全前脸对比：顶部双头灯（头灯亮/尾灯熄）、内嵌 `快速急行 / 奈良` 锐利无镜像、下部修长熏黑灯带精准 7 条琥珀 / 正红发光，零双排零梳齿 | **通过** |
| `09-seats` / `08-saloon` / `09b-wheelchair`（客室） | `saloon_seat.jpg`：橄榄绿长椅、靠背高度平顶低矮金属矩形隔板 + 弯曲立杆 + 横向回墙扶手 | 同角度对比：`09-seats` 已替换为低矮平顶合金/不锈钢隔板 + 弯曲立杆 + 回墙横杆，与实拍高度一致；`08-saloon` 拱壁海报无立杆遮挡；`09b-wheelchair` 轮椅区/SOS/灰优先席清晰 | **通过** |
| `07-cab` / `30-panto` / `31-panto-m3` / `60-consist` | `cab.jpg`、RailFile `1211F` | TIMS 可读（含 `1202–1252` 与至 `近鉄奈良` 停站）、双圆表清晰、制动 L 柄朝内、2/3/5 号车受电弓折膝方向准确 | **通过** |
| `orange/01-front`, `orange/02-quarter`, `orange/03-side`, `orange/12-crew-door` | `or_1212_front.jpg`、`or_1608_front.jpg`、RailFile `1211F` | 梯形橙色眉额收于不锈钢外角之内，驾驶室侧壁与乘务员门整洁无过包，下部橙条止于外立柱内侧，深灰宽挺下裙轮廓准确 | **通过** |

代表图路径（4 张）：
- `E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-hanshin-1000\plates\{01-front,02-quarter,03-side,09-seats}.png`

## 19. `hanshin-1000` 验收命令与真实退出码

| 命令 | 退出码 | 结果 |
|---|---:|---|
| `art.ps1` + `FrameSheet`（default & `-Livery orange`） | 0 | 贴图与 `framesheet_hanshin1000.png` 生成成功（10 帧复核通过） |
| `build.py`（第 5 轮 Re Vermilion 6 车 + Orange `lead`/`mid`） | 0 | 6/6 Re Vermilion + 2/2 Orange 导出成功 |
| `audit.py`（第 5 轮 6 车全量） | 0 | 6/6 OK（`lead`/`lead-rear` `width 2.7501, length 18.3797, cab_mfd 63/63`；`mid*` `width 2.7500, length 18.1800`；门扫掠、通道、玻璃射线全过） |
| `pack.py`（`2026.12.27-3`，commit `50afbb59`） | 0 | 6/6 打包并写入 `p4-fleet-d2.ts` |
| Khronos `gltf-validator@2.0.0-dev.3.10`（`2026.12.27-3` 全部 6 `.glb`） | 0 | 6/6 `errors=0 warnings=0`（infos: 619/619/537/537/537/520） |
| `node tools/fleet-lod/build.ts --series hanshin-1000 --version 2026.12.27-3` | 0 | 6/6 分级并更新 `p4-fleet-lod.ts`（基于 `7878826f` 新规则） |
| `SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs` 下 `packages/rail-3d-assets` `npx vitest run` | 0 | **14/14 文件、447/447 用例通过，0 失败，0 跳过**（含 `p4-fleet-spec` 58/58、`p4-fleet-glb` 99/99、`p4-fleet-lod` 166/166） |
| `pnpm check` | 0 | `biome check --error-on-warnings .`（1691 文件 0 错 0 警）+ 28/28 typecheck |
| `pnpm build` | 0 | 28/28 build（11.433s） |

## 20. `hanshin-1000` 未核实 / 遗留说明

- 无高空俯视车顶照片、无转向架/车底设备近景照片、无非驾驶室端外墙实拍、无客室门上单行 LED 点亮实拍（保持真实暗态未亮）、无驾驶室后隔墙实拍（采用通勤车通用结构）。
- 前/侧 LED 精确点数未获官方规格确认，按实拍宽高比与方点误差 `0.00%` 建模；侧 LED 蓝底奈良帧由实拍红底神户三宫帧按阪神段蓝底规则适配；`1202F` 新涂装前脸 LED 原图快门截断，默认帧结构参考同编组橙色时代清晰实拍。
- 排障器下缘与车钩简化（未加制动软管）、渡り板偏简化五圆弧折面、橙色前额横带未做细微梯形斜收，均已在并排审片中记录为非阻塞 P2。
- 仅修改 owned paths（`hanshin-1000/**`、`p4-fleet-d2.ts`、`p4-fleet-lod.ts`、`p4-fleet-batch-3-d2.md`），未触碰 `common/`、`v3-*`、`tests/p4-fleet-*.test.ts`、`tools/fleet-lod/rules.ts`、`packages/rolling-stock/**` 或 `pnpm-lock.yaml`。

---

## 21. `keihan-8000` 主控 21:05 返工与实车并排验收（`2026.12.27-5`）

- **状态**: `READY_FOR_MERGE`
- **源码提交**: `72601ff9f56159d97c894ed3d6da0cf200a2da4f`（含 `fd4232dc` 主返工 + `72601ff9` 双层头枕布与 Premium 座椅后仰角精修）
- **最终不可变版本**: **`2026.12.27-5`**（`2026.12.27-4` 仅存于 `p4-fleet-lod` 历史目录，故本轮直接递进至 `-5`）
  - 主包：`E:\Workteree\SENKIRO-packs\p4-fleet\keihan-8000\2026.12.27-5\`
  - LOD 包（新版 `tools/fleet-lod/build.ts`）：`E:\Workteree\SENKIRO-packs\p4-fleet-lod\keihan-8000\2026.12.27-5\`
- **实车-模型并排拼图（`lanes/README.md` §6）**：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-keihan-8000-rework\keihan-8000-side-by-side.jpg`（6 行左实车/右模型：`quarter_8057`/`01-front`、`front_8051`/`02-quarter`、`dd_side`/`40-dd-side`、`front_8051 crop`/`04-front-detail`、`dd_2f`/`43-dd-2f`、`premium_seat`/`54-prem-seats-front`）
- **代表图（4 张）**：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-keihan-8000\plates\{01-front,04-front-detail,43-dd-2f,54-prem-seats-front}.png`

### 21.1 5 项返工逐条对照（实拍 / 模型 / 结论）

| 返工项 | 实拍 | 模型（40 samples GPU，终版复核） | 结论 |
|---|---|---|---|
| 1. 前脸整幅黑面罩 | `quarter_8057`, `front_8051` | 腰线以上整幅亮黑面罩，已彻底删除伸入前脸两侧窗下的红/金腰带，外角齐平接侧身 `y = 1.74 m` 腰线；无社章/鸠标 | **PASS** |
| 2. 整宽一件式下裙 | `front_8051`, `quarter_8057` | 按前脸 `plan` 曲面整体放样（`y = 0.27..0.965 m`），上缘嵌入黄裙底 `1.5 cm`，两侧包至 `x = 8.48 m`，中央圆角车钩口配封闭深槽壁；内底梁收窄至 `2.34 m`，无凸出方块与黑角块 | **PASS** |
| 3. 下部灯组放大 | `front_8051`（nose crop） | 灯芯放大至 `0.34×0.14 m`（银框 `0.40×0.19 m`），居中下移至 `y = 1.32 m, z = ±0.90 m`；尾端红灯点亮见 `76-lamps-tail.png` | **PASS** |
| 4. 双层车 `8800` 客室 | `dd_2f` | 移除 1F/2F 地毯全部黄色走道线；珊瑚红头枕布改为 `0.265 m` 宽薄层圆肩 U 形弧底布（`_dd_headrest_curved`，两侧露出深花绒肩部）；抓手改为装于过道侧椅背肩部的 24 段半圆弧形 `hoop_red` 管 | **PASS** |
| 5. Premium Car `8550` 座椅 | `premium_seat` | 修正后仰角为 `tilt_p = d * 0.16`；补齐前伸包耳与浅象牙白外侧壳饰片、哑光深色头枕垫及清晰外露的红色弧形下饰边（零文字/零徽标/零鸽标） | **PASS** |

### 21.2 `2026.12.27-5` 编组包清单

| 车体键 | 大小 (B) | 三角面 | 节点 | SHA-256 前 12 位 | LOD mid / far (B) |
|---|---:|---:|---:|---|---|
| `lead` | 4,263,100 | 556,605 | 55 | `5e170d0bd0a5` | 906,668 / 269,548 |
| `mid-siv` | 3,737,544 | 512,394 | 34 | `c9d1eb0da738` | 511,636 / 152,852 |
| `mid` | 3,713,820 | 505,866 | 34 | `d8cb94af5646` | 501,868 / 147,196 |
| `dd` | 2,456,696 | 203,460 | 27 | `ad476fa265d9` | 525,368 / 148,472 |
| `premium` | 3,041,900 | 227,918 | 25 | `387728aa6a50` | 689,456 / 146,860 |
| `mid-pantograph` | 3,818,888 | 528,842 | 37 | `6a8bc271dce2` | 535,888 / 157,108 |
| `lead-rear` | 4,181,760 | 540,157 | 52 | `b455db88a7e3` | 882,428 / 265,296 |

### 21.3 实跑验证退出码（`2026.12.27-5`）

| 命令 | 退出码 | 结果 |
|---|---:|---|
| `build.py` & `audit.py`（`lead`, `lead-rear`, `dd`, `premium`） | 0 | 4/4 `AUDIT OK`（`lead`/`lead-rear` `width 2.7801, length 18.3030, cab_mfd 63/63`；`dd`/`premium` `2.7799, 18.2400`；`mid*` 3 节未改动沿用已过审 GLB） |
| `pack.py`（`2026.12.27-5`，commit `72601ff9`）+ `biome` | 0 | 7/7 打包并更新 `p4-fleet-d2.ts` |
| `node tools/fleet-lod/build.ts --series keihan-8000 --version 2026.12.27-5` | 0 | 7/7 按新规则分级并更新 `p4-fleet-lod.ts` |
| Khronos `gltf-validator@2.0.0-dev.3.10`（`2026.12.27-5` 全部 7 `.glb`） | 0 | 7/7 `err=0 warn=0 hint=0` |
| `SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs` 下 `packages/rail-3d-assets` `npx vitest run` | 0 | **14/14 文件、421/421 用例通过，0 失败，0 跳过** |
| `pnpm check` | 0 | 1688 文件 Biome 0 错 0 警 + 28/28 typecheck（34.862s） |
| `pnpm build` | 0 | 28/28 build（13.446s） |

---

# Dispatch Report — P4-S5-D2 返工定稿（阪急 2300 系 + 阪急 9300 系 PRiVACE `2359` · `2026.12.27-7`）

- **Status**: `READY_FOR_MERGE`
- **Worktree**: `E:\Workteree\SENKIRO\gm-d2-hankyu-2300`
- **Branch**: `gm/p4-d2-hankyu-2300`
- **Rework Source Commits**:
  - `61d1b92cd9e4e21c3c79df1f4f38b4a3b5f9e3c6`（`2026.12.27-5`：首轮返工，前窗斜下缘、一体下裙板、高光深栗色 `#3e141f`、PRiVACE 浅木白+深橄榄绿高背包耳椅初版、金字车号 `2350`/`2359` 与门扇金线贯通）
  - `c9d1e8e84659b89f54bda07c0dc22a6bda37bca1`（`2026.12.27-6`：修除前额巨型浅灰灯板改双 2×4 LED 直嵌栗红额头与细银框、加大下灯楔形斜收、踏板下沉齐平裙板、拉高贯通门窗、加深 `特急` 红 `#9e0a12`、`kit.box()` 倾斜符号修正、一体无横缝胡桃木背壳+背面横向银 U 型拉手、横向地毯 UV、尽头门白额板 `0.76→0.72` 消除 Z-fighting、空调横筋与磨砂行李架透明度）
  - `6ae40075653a2c5bd64d3912d4594d1d6df3e788`（`2026.12.27-7`：PRiVACE 过道扶手内收前移消除外侧壳面穿模、深咖啡胡桃木壳 `#49372a`、后壳下延覆盖坐垫底沿、软化头枕巾与加大挂衣钩）

## 22. 五项返修完成清单与旧 9300 五节保护

1. **侧风挡斜下缘**：`lead` 与 `lead-rear` 两侧风挡下沿向中央贯通门斜降（`[0.455, 1.92] → [1.255, 2.05]`，`Δy = 0.13 m`），贯通门窗拉高至 `h = 0.88 m`，雨刷方向正确无镜像。
2. **前照灯、下灯具与不锈钢踏板**：移除前额大块浅灰矩形板，双 2×4 圆形 LED 灯窝直接嵌于栗红前额并配细银边框与栗红中梁（`75` 下排 4 颗白亮，`76`/`05` 全 8 颗灭）；下灯槽呈明显内高外窄楔形（`taper: 0.028`）配细铬框；不锈钢踏板下移至 `y = 0.942–0.986 m` 紧贴裙板接缝；象牙白顶眉加饱满；`特急` 改为 `#9e0a12`（`emission: 1.15`）。
3. **连续一体式浅灰下裙板**：`skirt()` 重写为连体 U 型浅灰排障器（`#c2c6c9`，`chinTop: 0.41, bottom: 0.25, inner: 0.62`），连结器下方连续无断缝，背面密封暗腔无漏天。
4. **高光深栗色整车涂装**：`hankyu-2300` 全车 `audit.steel: false`，`maroon` 为 `#3e141f`（`metallic: 0.05, roughness: 0.14, clearcoat: 1.0, clearcoatRoughness: 0.05`），GLB 不含 `brushed` 或 `dull`。
5. **PRiVACE（`2350` & `9300` `2359`）浅木白 + 深橄榄绿高背包耳椅**：浅灰白顶棚/浅梣木壁板、横向条纹卡其橄榄地毯、带横筋浅银空调格栅、磨砂蓝灰行李架（`alpha: 0.42`）、闭合无漏天且消除了 Z-fighting 的尽头门与中性显示框；深咖啡胡桃木一体全包背壳（`#49372a`）+ 背面横向拉丝银 U 型抓手 + 正面深橄榄绿丝绒高背耳翼（`#3f4f22`）+ 柔化象牙白头枕巾 + 内收过道扶手；门扇金线连续贯通、金色车号 `2350`/`2359` 正立无镜像、无商业商标。
6. **旧 `hankyu-9300` 五节零改动保护**：`lead`、`lead-rear`、`mid`、`mid-siv`、`mid-pantograph` 自 `2026.12.27-3` 原样字节复制，经 `common/compare.py --strict` 验证 5/5 **`+0 B`、`IDENTICAL layout`**；仅重建 `privace`（`2359`）。
7. **外部 LCD `10500 号` 实拍核实**：已直接核对实拍 `photos\lcd_privace_ltd.jpg`（`Hankyu_Series2300-2352_LED.jpg`），实车中左格显示列车号 `10011 号`（非 `4 号車`），故 `2350` 的 `10500 号` 格式与实车一致（`2359` 沿用 `4 号車` 作为既有差异如实记录于遗留项）。

## 23. `2026.12.27-7` 双包路径与清单

- **主包（GLB）**：
  - `E:\Workteree\SENKIRO-packs\p4-fleet\hankyu-2300\2026.12.27-7\`
  - `E:\Workteree\SENKIRO-packs\p4-fleet\hankyu-9300\2026.12.27-7\`
- **分级包（LOD）**：
  - `E:\Workteree\SENKIRO-packs\p4-fleet-lod\hankyu-2300\2026.12.27-7\`
  - `E:\Workteree\SENKIRO-packs\p4-fleet-lod\hankyu-9300\2026.12.27-7\`
- 历史版本目录（`2026.12.24-1`、`2026.12.25-1`、`2026.12.27-3`、`2026.12.27-5`、`2026.12.27-6`）均保留未删。

### 23.1 `hankyu-2300`（`2026.12.27-7`）

| 车体键 | 实车 | 号车 | 大小 (B) | 三角面 | 节点 | SHA-256 前 12 位 | LOD mid / far (B) |
|---|---|---:|---:|---:|---:|---|---|
| `lead` | 2300（Tc） | 1 | 6,030,228 | 657,970 | 59 | `583f848d212a` | 1,298,868 / 386,864 |
| `mid-pantograph` | 2800（M） / 2850 | 2, 6 | 6,177,680 | 736,388 | 42 | `6d80f76891d1` | 844,360 / 208,184 |
| `mid-siv` | 2900（M'） / 2950 | 3, 7 | 6,061,960 | 708,860 | 40 | `833bb9c5761d` | 815,904 / 202,800 |
| `privace` | 2350（T · PRiVACE） | 4 | 1,981,308 | 323,192 | 30 | `097f68810f31` | 552,060 / 176,244 |
| `mid` | 2450（T） | 5 | 6,025,820 | 699,152 | 40 | `0e56163d4fb7` | 803,492 / 195,616 |
| `lead-rear` | 2400（Tc） | 8 | 6,077,548 | 663,138 | 58 | `1fa0b54d822e` | 1,299,440 / 386,132 |

### 23.2 `hankyu-9300`（`2026.12.27-7`）

| 车体键 | 实车 | 号车 | 大小 (B) | 三角面 | 节点 | SHA-256 前 12 位 | LOD mid / far (B) | 对比 `2026.12.27-3` |
|---|---|---:|---:|---:|---:|---|---|---|
| `lead` | 9304（Mc） | 1 | 7,765,360 | 792,256 | 65 | `99222807d489` | 1,528,212 / 465,636 | `+0 B` / `IDENTICAL layout` |
| `mid-siv` | 9854（M） / 9864 | 2, 6 | 6,513,836 | 744,388 | 44 | `9ea1b026671b` | 919,536 / 245,544 | `+0 B` / `IDENTICAL layout` |
| `mid` | 9874（T） / 9894 | 3, 5 | 6,439,972 | 724,236 | 44 | `4f22deed9adf` | 905,060 / 240,296 | `+0 B` / `IDENTICAL layout` |
| **`privace`** | **2359（T · PRiVACE）** | **4** | **2,155,020** | **323,192** | **30** | **`30fa731ab87b`** | **656,160 / 227,112** | **返工重建** |
| `mid-pantograph` | 9804（M） | 7 | 6,795,768 | 784,180 | 46 | `a1b534577258` | 970,196 / 270,204 | `+0 B` / `IDENTICAL layout` |
| `lead-rear` | 9404（Mc） | 8 | 7,487,316 | 753,312 | 63 | `65e50ff20a5b` | 1,477,072 / 440,188 | `+0 B` / `IDENTICAL layout` |

## 24. 返工三轮 40-sample Cycles 审片与 7 组并排对比图（实拍 / 模型 / 结论）

- **并排实拍对比长图（`lanes/README.md` §6 闸门，7 组左实拍 / 右模型）**：
  - `E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-hankyu-2300-rework\hankyu-2300-side-by-side.jpg`
- **代表图（每款 ≤ 4 张）**：
  - `hankyu-2300`：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-hankyu-2300-rework\{01-front,04-front-detail,43-privace-inside,44-privace-seats}.png`
  - `hankyu-9300` PRiVACE `2359`：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-hankyu-9300-privace-rework\{40-privace-side,41-privace-quarter,44-privace-inside,45-privace-seats}.png`

*(注：前脸 `01–05`, `60`, `70`, `75`, `76` 及 `41–42`, `9300/41–43` 的 GLB 与 `2026.12.27-6` 逐字节一致，未改动；`2026.12.27-7` 复渲 `2300` `{40,43,44}` 与 `9300` `{40,44,45}` 并重拼长图。)*

| 视角（代表图） | 实拍 | 模型（40 samples，三轮复核） | 结论 |
|---|---|---|---|
| 前脸轮廓、雨刷与裙板 (`01`, `04`, `05`, `70`, `75`, `76`) | `front_2400`, `quarter_2303` | 侧风挡下缘向贯通门斜降、贯通门窗拉长、雨刷方向准确；一体式浅灰裙板连续无缺口、内腔密封无漏天；双 2×4 LED 直嵌深栗色额头配细银框与栗红中梁（`75` 下排 4 颗白亮，`76`/`05` 全 8 颗灭）；下灯具明显内高外窄楔形；踏板齐平裙板接缝；`特急` 深红清晰 | **PASS**（P2：正视白顶眉略薄于实车，下白灯条偏槽位上半部） |
| 车侧、涂装与编组 (`02`, `03`, `60`, `2300/40–41`, `9300/40–42`) | RailFile `2300F`/`9304F` | 深酒红栗色 `#3e141f` 高光清漆反光自然、转向架接地；金色车号 `2350`/`2359` 正立无镜像、金线连续跨闭门菱形双扇门、零商业徽标、车顶无穿柱 | **PASS**（P2：`9300` 的 `2359` 与冻结旧车 `9854` 侧光存在预期色差） |
| 门侧 LCD (`2300/42`, `9300/43`) | `lcd_privace_ltd.jpg`（`10011 号`） | `2350` 显示 `10500 号`（实车列车号格式一致）、`座席指定車 Reserved Car` 无商业标；`2359` 显示 `4 号車` 正立清晰 | **PASS**（P2：`2359` 沿用 `4 号車` 车号格式） |
| PRiVACE 客室背面 (`2300/43`, `9300/44`) | `privace_inside_wide.jpg` | 深咖啡胡桃木整壳全包（`#49372a`），背面绿垫与头巾穿模彻底消除；横向拉丝银 U 型抓手居顶靠过道角；横向地毯纹、带横筋空调格栅、闭合无重影尽头门与中性显示框到位 | **PASS（附 P2）**（P2：前伸扶手前端与坐垫下角从背面看略探出束腰侧壳边沿，窗间挂衣钩偏小不够显眼，尽头门白屏略亮） |
| PRiVACE 座椅正面 (`2300/44`, `9300/45`) | `saloon_privace_2352.jpg` | 一体无横缝深胡桃木侧壳，平直外侧墙面上已**零扶手穿模**；深橄榄绿丝绒高靠背与圆润包耳、柔和白头枕巾、落地底座均清晰 | **PASS（附 P2）**（P2：木壳无木纹、头枕顶绿缘略高于白巾、磨砂行李架在平视掠射角下通透感偏弱） |
| 7 组并排对比长图 (`hankyu-2300-side-by-side.jpg`) | `front_2400`, `quarter_2303`, `rf_2300f_a`, `privace_inside_wide`, `saloon_privace_2352` | 排版与中英标题清晰无乱码无截断；Pair 4 右图已切至 `75-lamps-head.png` 同含上下灯组与踏板 | **PASS（附 P2）**（P2：Pair 1 右图构图仍较实车略远留白较多；Pair 6/7 客室相同未另加 `2359` 外观小窗） |

## 25. 返工验收命令与真实退出码（`2026.12.27-7`）

| 命令 | 退出码 | 结果 |
|---|---:|---|
| `compare.py --strict`（`hankyu-9300` 旧 5 节 vs `2026.12.27-3`） | 0 | 5/5 **`+0` bytes，`IDENTICAL layout`** |
| `audit.py`（`2300`/`9300` `privace`；其余 10 节与 `2026.12.27-6` / `2026.12.27-3` 逐字节一致已全过） | 0 | 全部 OK（`privace`：30 meshes, 4 door sweeps, 1 walkway box, 3 glazing rays） |
| Khronos `gltf-validator@2.0.0-dev.3.10`（双包 `2026.12.27-7` 全部 12 `.glb`） | 0 | **12/12 `err=0 warn=0 hint=0`** |
| `tools/fleet-lod/build.ts`（`hankyu-2300` & `hankyu-9300` · `2026.12.27-7`） | 0 | 12/12 生成并刷新 `p4-fleet-lod.ts` |
| `SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs` 下 `packages/rail-3d-assets` `npx vitest run` | 0 | **14/14 文件，421/421 用例通过，0 失败，0 跳过**（`p4-fleet-spec` 53/53、`p4-fleet-glb` 91/91、`p4-fleet-lod` 153/153） |
| `pnpm check`（`biome check --error-on-warnings . && turbo run typecheck`） | 0 | Biome 1,688 文件 0 错 0 警 + 28/28 包 typecheck 通过 |
| `pnpm build` | 0 | 28/28 包构建通过 |
| 40-sample GPU Cycles 复渲（`2026.12.27-7`：`2300` 3 张 + `9300` 3 张）与 `make_sbs.ps1` | 0 | `RENDER_V7_EXIT=0`、`LOCK_RELEASED`、已保存 `hankyu-2300-side-by-side.jpg` |

## 26. 返工遗留 P2 说明

- `2359` 外侧 LCD 显示 `4 号車`，与 `2350`（按 `lcd_privace_ltd.jpg` `10011 号` 格式取 `10500 号`）及实车列车号格式略有差异。
- `9300` 旧 5 节按主控指示逐字节冻结于 `2026.12.27-3`，故 `41-privace-quarter.png` 中 `2359` 与邻车 `9854` 侧光存在轻微栗色色差。
- PRiVACE 背面视图中内收后的扶手前端与坐垫下角仍从束腰侧壳边缘微露，窗间深色挂衣钩偏小不够显眼，尽头门上方中性显示条无文字贴图偏亮，木壳为纯色哑光未贴胡桃木纹。
- 并排长图 Pair 1 右图构图较实车 `2400` 留白稍宽；Pair 4 右图裁过白裙板中上部，不锈钢踏板细防滑纹在缩略尺寸下不够锐利。

---

# Dispatch Report — P4-S5-D2 阪神 1000 系第 2 轮外观返修（`2026.12.29-1`，朱红默认 + 橙色双涂装核对）

- **Status**: `READY_FOR_MERGE`
- **Worktree**: `E:\Workteree\SENKIRO\gm-d2-hanshin-1000`
- **Branch**: `gm/p4-d2-hanshin-1000`
- **Rework Source Commit (packed `2026.12.29-1`)**: `a9061c56356ccab6fab35d5742b47fac65d64810`（里程碑 1 已获主控目视放行）
- **Scope**: 仅返修 `hanshin-1000` 外观前脸与排障器并出包 `2026.12.29-1`（原车包 + LOD 分级包）；严禁且未触碰 `common/` 已有文件、分级工具、`apps/web`、其他车型、契约、依赖或锁文件。旧版本目录（`2026.12.27-3`）与旧证据目录保留未动。

## 27. 返修写区与跨区引用登记

- **已修改写区文件**：
  - `packages/rail-3d-assets/blender-src/p4-fleet/hanshin-1000/spec.json`
  - `packages/rail-3d-assets/blender-src/p4-fleet/hanshin-1000/parts.py`
  - `packages/rail-3d-assets/src/manifests/p4-fleet-d2.ts`（仅 `hanshin-1000` 段）
  - `packages/rail-3d-assets/src/manifests/p4-fleet-lod.ts`（仅 `hanshin-1000` 段）
  - `docs/dispatch/reports/p4-fleet-batch-3-d2.md`（仅追加本节 §27–§31）
- **跨区旧版本引用（供总控转交，本单未修改）**：
  - `apps/web/tests/journey-vehicles/vehicle-views.test.tsx:73` 仍硬编码 `'hanshin-1000': '2026.12.27-3'`，待总线合入后由对应写区同步更新至 `'2026.12.29-1'`。

## 28. 实拍标定量测与四项核心返修

对 `or_1212_front.jpg` 与 `re_1205.jpg` 前脸做 0–100 标定网格量测（纵标尺 `25.30 grid/m`、横标尺 `30.55 grid/m`，对应车宽 `2.750 m`、前脸高 `0.99..3.67 m`），逐项重做：

1. **前窗包角与四角圆弧（核心）**：
   - `leadCar` 的 `body.front` 与 `sills`、`sides.L` 末段由 `9.09 m` 退至 `8.94 m`，重做水平 `plan`（`z = 0..1.375 m`, `x = 9.285..8.940 m`，G1 切线连续大圆角包角 `R ≈ 0.27 m`），新增 `_FacePlan` 实现 `y > 3.18 m` 柔和额头后仰与 7 环平滑车顶衔接（Re Vermilion 车顶肩弧涂装无缝延至 `x = 7.68 m`）。
   - 左右亮黑前窗面罩沿圆弧面外包至 `|z| = 1.305 m`（约 45° 侧面肩角），四个外角改明显大圆弧（外上肩角 `R = 0.27 m`、外下角 `R = 0.14 m`、内上倒梯形拐角 `R = 0.08/0.065 m`、内下角 `R = 0.035 m`）；弧形大风挡与黑面罩同心圆弧包绕，底沿微扬（内 `1.155 m` → 外 `1.255 m`），下部 7 格双色灯同步微扬外倾（`z = 0.76..1.21 m`, `y = 1.295..1.350 m`, `h = 0.072 m`, 细缎面银框）。
2. **红/银外框大幅收窄 + 中央倒梯形额头（核心）**：
   - 正面投影左右外框宽由 `195 mm` 收窄至 **`70 mm`**（`1.375 - 1.305`）；左右黑窗正上方顶框厚由 `450 mm` 收窄至 **`65 mm`**。
   - 恢复中央倒梯形额头（顶半宽 `0.67 m` → 接宽银贯通门框 `|z| = 0.415 m, y = 3.09 m`），头灯胶囊盒调整至实测 `0.58 × 0.235 m`，左右方向幕抬升至 `y = 3.22 m, z = ±0.77 m`。
   - Vivace Orange 版同步对齐：中央倒梯形亮橙额头（`#eb8220`）+ 极窄裸不锈钢外框 + 下部微扬楔形橙条（带 `~2 cm` 细银线分隔）+ 裸不锈钢侧颊与乘务员门。
3. **排障器（下裙）改浅银灰前斜 V 倾造型（核心）**：
   - 材质由深炭灰 `#686d74` 改为浅银灰金属 `#9ea4aa`（`metallic: 0.52, roughness: 0.34`）。
   - 几何重写为 9 层圆润冲压钣金曲面：上窄肩（`y = 0.78..0.94 m, |z| = 1.02..1.22 m, x = 9.04 m`）向下大幅向前斜出 `0.13..0.19 m`（底缘 `x = 9.17..9.23 m, y = 0.25 m`）并向内 V 倾至 `|z| = 0.50 m`，中央留足车钩与双层电连结器开口，外侧翼板向后包至 `x = 8.66 m`。
4. **双涂装与无商用标**：默认出包 Re Vermilion（朱红），并同步生成 40 spp Vivace Orange（橙色）对照核验；严禁且未绘制阪神社章、`HANSHIN` 字标、神户-奈良心形丝带标、连霸牌或广告。

## 29. `2026.12.29-1` 原车包与 LOD 分级包清单

- **新原车包**：`E:\Workteree\SENKIRO-packs\p4-fleet\hanshin-1000\2026.12.29-1\`
- **新分级包**：`E:\Workteree\SENKIRO-packs\p4-fleet-lod\hanshin-1000\2026.12.29-1\`

| 车体键 | 实车 | 号车 | 原包大小 (B) | 三角面 | 节点 | SHA-256 前 12 位 | LOD mid (B / tri) | LOD far (B / tri) | gltf-validator (near / mid / far err·warn) |
|---|---|---:|---:|---:|---:|---|---|---|---|
| `lead` | 1202（Tc） | 1 | 19,999,644 | 327,124 | 63 | `4e23ddeaff11` | 1,554,360 / 37,835 | 272,540 / 16,332 | `0·0` / `0·6*` / `0·0` |
| `mid-panto-m1` | 1002（M1） | 2 | 19,338,380 | 326,754 | 44 | `74fbc28871b5` | 1,108,008 / 35,485 | 175,416 / 14,032 | `0·0` / `0·6*` / `0·0` |
| `mid-panto-m2` | 1102（M2） | 3 | 19,338,384 | 326,754 | 44 | `35d4cdc497ed` | 1,108,008 / 35,485 | 175,416 / 14,032 | `0·0` / `0·6*` / `0·0` |
| `mid` | 1302（T） | 4 | 19,215,700 | 307,970 | 42 | `08cf76ec93e5` | 1,077,920 / 31,042 | 161,272 / 12,324 | `0·0` / `0·6*` / `0·0` |
| `mid-panto-m3` | 1052（M3） | 5 | 19,338,424 | 326,754 | 44 | `fa4615c3df09` | 1,107,964 / 35,424 | 175,752 / 14,035 | `0·0` / `0·6*` / `0·0` |
| `lead-rear` | 1252（Tc） | 6 | 19,999,648 | 327,124 | 63 | `171652300169` | 1,554,360 / 37,835 | 272,540 / 16,332 | `0·0` / `0·6*` / `0·0` |

*\*注：6 件原车 GLB 与 6 件 `far` LOD GLB 均为 **0 错误、0 警告**；6 件 `mid` LOD GLB 均为 **0 错误**、各有 6 条 `MESH_PRIMITIVE_GENERATED_TANGENT_SPACE` 警告（已核对与历史版本 `2026.12.27-3/lead.mid.glb` 的 6 条警告逐指针完全一致，属冻结的 `tools/fleet-lod/build.ts` 简化裸不锈钢带法线贴图图元时的既有行为，本单按规未改动分级工具）。*

## 30. R2 40-sample Cycles 终审与双涂装并排图（实拍 / 模型 / 结论）

- **新证据目录**：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-hanshin-1000-rework-r2\`
- **里程碑 1 并排图（24 spp，已获主控放行）**：`hanshin-1000-m1-sbs.jpg`
- **终审 Re Vermilion 7 组并排图（40 spp）**：`hanshin-1000-r2-side-by-side.jpg`
- **终审 Vivace Orange 4 组并排图（40 spp）**：`hanshin-1000-r2-orange-sbs.jpg`
- **代表图（4 张）**：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-hanshin-1000-rework-r2\plates\{01-front,02-quarter,04-front-detail,75-lamps-head}.png`

| 视角 / 涂装 | 实拍 | 模型（`2026.12.29-1` · 40 spp Cycles） | 结论 |
|---|---|---|---|
| `01-front`（Re Vermilion 正面） | `re_1202f_orig.jpg` | 左右红框收窄至 `70 mm`、顶框收窄至 `65 mm`、中央倒梯形红额接宽银贯通框、亮黑前窗四外角大圆弧自然包角、浅银灰前斜 V 倾排障器金属质感鲜明、零商用标 | **PASS** |
| `02-quarter`（Re Vermilion 3/4） | `re_1205.jpg` | 亮黑风挡沿 `R ≈ 0.27 m` 大圆角包绕至侧面肩角、车顶肩弧红漆无缝接至 `x = 7.68 m`、7 道白横条锐利分明、前斜排障器与侧翼比例一致 | **PASS** |
| `03-side`（先头车正侧） | RailFile `1211F`（水平翻转对齐） | 侧面清晰可见浅银灰前斜排障器前探、车头圆角收顶柔和、门窗比例与 7 道白横条零回归 | **PASS** |
| `04-front-detail`（前脸近景与排障器） | `re_1205.jpg`（前脸裁切） | 9 层圆润冲压浅银灰排障器无硬折痕、微扬 7 格灯带配细缎面银框、`1202` 车号位置清晰 | **PASS** |
| `75-lamps-head` / `76-lamps-tail`（全前脸双灯组） | `or_1202f_nara.jpg`、`tail_tsuruhashi.jpg` | 头灯态顶双 LED 亮白 + 微扬 7 格琥珀灯亮；尾灯态顶双灯灭 + 微扬 7 格红尾灯亮；方向幕 `快速急行 / 奈良` 位于弧形大窗上部清晰锐利 | **PASS** |
| `09-seats`（客室座椅） | `saloon_seat.jpg` | 橄榄绿长椅 + 平顶低矮金属隔板 + 弯杆 + 回墙横杆零回归 | **PASS** |
| `orange/{01-front,02-quarter,75-lamps-head,04-front-detail}`（Vivace Orange 双涂装） | `or_1212_front.jpg`、`or_1608_front.jpg`、`or_1202f_nara.jpg` | 中央倒梯形亮橙额头（`#eb8220`）+ 极窄裸不锈钢外框 + 下部微扬楔形橙条（带细银线分隔）+ 裸不锈钢侧颊与乘务员门 + 浅银灰前斜排障器高度吻合 | **PASS** |

## 31. R2 验收命令、退出码与未核实项

| 命令 | 退出码 | 跳过数 | 结果 |
|---|---:|---:|---|
| `art.ps1`（default vermilion & `-Livery orange`） | 0 | 0 | 双涂装全套贴图生成成功 |
| `build.py`（Re Vermilion 6 车 + Vivace Orange `lead`） | 0 | 0 | 6/6 Re Vermilion + Orange `lead` 导出成功 |
| `audit.py`（Re Vermilion 6 车全量 + Orange `lead`） | 0 | 0 | 6/6 + Orange `lead` 全 OK（`lead`/`lead-rear` `width 2.7501, length 18.3800, cab_mfd_* 63/63`；`mid*` `width 2.7500, length 18.1800`） |
| `pack.py`（`2026.12.29-1`，commit `a9061c56`） | 0 | 0 | 6/6 打包至 `p4-fleet\hanshin-1000\2026.12.29-1\` 并刷新 `p4-fleet-d2.ts` |
| `node tools/fleet-lod/build.ts --series hanshin-1000 --version 2026.12.29-1` 与 `--check` | 0 / 0 | 0 | 6/6 生成 12 件 LOD GLB，`--check` 6/6 `SAME`，刷新 `p4-fleet-lod.ts` |
| Khronos `gltf-validator@2.0.0-dev.3.10`（6 near + 12 LOD 共 18 件） | 1* | 0 | 18/18 **0 错误**；6 near + 6 far 均 **0 警告**；6 mid 各有 6 条既有 `MESH_PRIMITIVE_GENERATED_TANGENT_SPACE` 警告（见 §29 说明，与 `2026.12.27-3` 一致） |
| `review.py --samples 40`（加/放 `.blender-render.lock`，朱红 13 镜 + 橙色 5 镜） | 0 | 0 | 18/18 40-spp 终审图生成并释放渲染锁，拼出两张并排对照图并目视复核 |
| `SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs` 下 `packages/rail-3d-assets` `npx vitest run --maxWorkers=1` | 0 | 0 | **14/14 文件、519/519 用例通过，0 失败，0 跳过**（首次默认并发有 2 条无关 CPU 争抢 5s 超时，单 worker 重跑全绿；`p4-fleet-spec` 73/73、`p4-fleet-glb` 132/132、`p4-fleet-lod` 190/190） |
| `TURBO_CACHE_DIR=...\gm-d2-hanshin-1000\.turbo\cache` 下 `pnpm check` | 0 | 0 | Biome 1,795 文件 0 错 0 警 + 28/28 包 typecheck 通过 |
| `TURBO_CACHE_DIR=...\gm-d2-hanshin-1000\.turbo\cache` 下 `pnpm build` | 0 | 0 | 28/28 包构建通过（1m4.1s） |
| `apps/web` e2e / `vehicle-views.test.tsx` | — | — | 未运行（本单严格未修改 `apps/web`，其 L73 旧版本字符串已登记于 §27 供总控转交） |

- **未核实项**：
  - 沿用 §20 未核实范围（无高空俯视车顶照片、无转向架/车底设备近景照、无非驾驶室端外墙照、无客室门上 LED 点亮照、无驾驶室后隔墙照）；
  - 本轮未复渲未改动部位单镜（`08-saloon`、`09b-wheelchair`、`10/11-doors`、`20-mid-side`、`30/31-panto`、`71-sign-side`，相关中间车与客室几何未变更且 `audit.py` 6/6 与 `p4-fleet-glb` 132/132 全过）；
  - `plates/{05-roof,06-underside,07-cab,12-crew-door,60-consist,70-sign-front}.png` 与 `plates_orange/12-crew-door.png` 已渲染落地但未全部拼入并排长图，仅重点并排核验了 11 组核心实拍对照。

---

# Dispatch Report — P4-S5-D2 JR 西日本 281 系关空特急「はるか / Haruka」新车（`2026.12.29-1`，6 辆基本编组，整车涂装，无驾驶室）

- **Status**: `READY_FOR_MERGE`
- **Worktree**: `E:\Workteree\SENKIRO\gm-d2-281`
- **Branch**: `gm/p4-d2-281`
- **Source Commits (packed `2026.12.29-1`)**:
  - `8106eb81`（里程碑 1：`lead` 先导车 + `mid` 普通车外观定形，已凭 `281-m1-sbs.jpg` 获主控目视放行）
  - `028c6159`（里程碑 2：全 6 辆基本编组 5 款 GLB、`1005M` 客室隔墙 LED、头/尾灯亮度与反光修正、40-spp 终审机位）
  - `623c2dd63f89ca27e7bb8bd3f13e38bdd3da758a`（打包源码定稿：导出前清理 `common/saloon_reclining.py` 留下的 3 个零面占位节点，确保全部 `saloon_lcd_*` 节点具实几何与 `TEXCOORD_0`）
- **Scope**: 仅新增 `jr-west-281` 全套建模源码并登记 `2026.12.29-1` 原车包与 LOD 分级包；严禁且未触碰 `common/` 已有文件、`tools/fleet-lod/`、`fleet-estimates.ts`、`apps/web/`、其他车型、契约、依赖或锁文件。

## 32. 写区文件清单

- `packages/rail-3d-assets/blender-src/p4-fleet/jr-west-281/{art.ps1,displays.json,parts.py,shots.json,spec.json}`
- `packages/rail-3d-assets/src/manifests/p4-fleet-d2.ts`（仅追加 `jr-west-281` 段，既有车系逐字保留）
- `packages/rail-3d-assets/src/manifests/p4-fleet-lod.ts`（仅追加 `jr-west-281` 段，既有车系逐字保留）
- `docs/dispatch/reports/p4-fleet-batch-3-d2.md`（仅追加本节 §32–§36，§1–§31 逐字保留）

## 33. 实拍核验、涂装规范与诚实无驾驶室设计

1. **6 辆基本编组（2M4T，248 座，核对 `packages/rolling-stock/src/seat-layout/data/jr-west-281.ts`）**：
   - `lead`（1 号车 `クロ280-1`，绿色车厢，车体长 `20.422 m` / 编组长 `20.74 m`，2+1 30 座白色头枕套与深色地毯，单侧后门 `-7.95 m` + 端室卫生间/洗手台）
   - `mid-pantograph`（2 号车 `モハ281-7`，兼任 5 号车 `モハ281-8`，`20.00 m`，2+2 普通车 48 座明黄头枕套，VVVF 百叶箱与动力转向架，车门 `-8.35 / +6.75 m` 与京都端 `+8.58 m` 宽甲板窗核对自 `side_moha281.jpg`，车顶 `+7.35 m` 搭载 **WPS27D 下框交叉受电弓** `pantograph_main` 接触线高 `5.100 m` 及 `+8.95 m` 避雷器/高压箱 `roof_hv_gear`）
   - `mid`（3 号车 `サハ281-7`，`20.00 m`，普通车 42 座含 10D/11D 轮椅位，双侧门 `±8.35 m` + 无障碍卫生间）
   - `mid-wc`（4 号车 `サハ281-107`，`20.00 m`，普通车满排 12 排 48 座，双侧门 `±8.35 m` + 标准卫生间 + SIV/CP 车底设备）
   - `lead-rear`（6 号车 `クハ281-8`，`20.74 m`，普通车 8 排 32 座，标志性 `+1.95..+7.42 m` **封闭原行李室白墙**及内部实墙隔断 `baggageWallX: 1.85` 核对自 `quarter_kuha281.jpg`）
2. **整车涂装规则**：
   - 5 车 `audit.steel: false`，`white`（闪耀白 `#f1f3f5`）、`strato_blue`（地层蓝 `#1e468c`）、`cosmo_grey`（宇宙灰 `#435478`）均标 `"paint": true`（清漆 `0.90–1.0`，`clearcoatRoughness 0.05–0.06`），全 GLB 无 `brushed`/`dull` 材质。
   - **严禁商业标志与联名涂装**：严格制作标准量产原色涂装，零 Hello Kitty 联名贴画、零 JR 西日本条纹/车顶徽标、零「はるか」红圆五重塔徽标，仅保留几何 3×3 与 1×3 地层蓝方格阵。
3. **诚实无驾驶室**：
   - 依 `HANDOFF.md` §2 与 `fleet-d-gaps.md`，281 系缺少驾驶室实拍，未虚构驾驶室内部细节；前风挡后设严密不透空深色遮罩背板（`cab_dark`），并在 `spec.json` `estimated` 与本报告如实注明「缺驾驶室实拍，未建模」。
4. **灯组与客室显示**：
   - 针对 M1 主控点评强化头灯芯暖金白亮度（`head.png` 高亮灯芯 + `emission: 26.0`）并将尾灯改为 `flatSpecular: true` + `metallic: 0.0` + `roughness: 0.34` 搭配深黑遮光灯窝与外凸灯镜，实测尾灯在 `rear=True` 下呈鲜明正红、无天空高光泛白。
   - 客室端墙门楣上方（`y = 3.33 m`）增设 `saloon_lcd_end_rear` / `saloon_lcd_end_front`（`1005M` 平日 `特急 はるか5号 関西空港 07:14 / 新大阪 次は 大阪`），与车侧竖式 LED 共享一致班次数据。

## 34. `2026.12.29-1` 原车包与 LOD 分级包清单

- **新原车包**：`E:\Workteree\SENKIRO-packs\p4-fleet\jr-west-281\2026.12.29-1\`
- **新分级包**：`E:\Workteree\SENKIRO-packs\p4-fleet-lod\jr-west-281\2026.12.29-1\`

| 车体键 | 实车 | 号车 | 原包大小 (B) | 三角面 | 节点 | 顶高 `topM` (m) | SHA-256 前 12 位 | LOD mid (B / tri) | LOD far (B / tri) | gltf-validator (near / mid / far err·warn·hint) |
|---|---|---:|---:|---:|---:|---:|---|---|---|---|
| `lead` | クロ280-1（Tsc） | 1 | 5,105,292 | 396,344 | 35 | 3.946 | `e36296b19867` | 451,176 / 32,638 | 149,732 / 13,859 | `0·0·0` / `0·0·0` / `0·0·0` |
| `mid-pantograph` | モハ281-7（M） | 2（兼 5） | 6,943,660 | 529,844 | 39 | 5.100 | `54cf01b5942b` | 546,932 / 37,826 | 140,108 / 13,281 | `0·0·0` / `0·0·0` / `0·0·0` |
| `mid` | サハ281-7（T） | 3 | 6,259,484 | 464,388 | 38 | 3.946 | `c9fabe0d9545` | 499,560 / 30,659 | 122,016 / 11,061 | `0·0·0` / `0·0·0` / `0·0·0` |
| `mid-wc` | サハ281-107（T） | 4 | 6,846,860 | 504,278 | 38 | 3.946 | `2c0f813953b3` | 510,740 / 32,520 | 124,852 / 11,367 | `0·0·0` / `0·0·0` / `0·0·0` |
| `lead-rear` | クハ281-8（Tc） | 6 | 5,126,568 | 370,696 | 35 | 3.946 | `424a53c4d9ae` | 503,712 / 31,243 | 147,516 / 13,046 | `0·0·0` / `0·0·0` / `0·0·0` |

## 35. 40-sample Cycles 终审与并排对比图（实拍 / 模型 / 结论）

- **新证据目录**：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-281\`
- **里程碑 1 并排图（16 spp，已获主控放行）**：`281-m1-sbs.jpg`
- **终审 5 组主并排图（40 spp，纯 ASCII 标题无乱码）**：`281-side-by-side.jpg`
- **终审 4 组变体与编组并排图（40 spp）**：`281-variants-sbs.jpg`
- **代表图（4 张）**：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-281\m2-plates\{01-front,02-quarter,03b-panto-moha,06-saloon-ord}.png`

| 视角 / 图号 | 实拍 | 模型（`2026.12.29-1` · 40 spp Cycles） | 结论 |
|---|---|---|---|
| `01-front`（先导车正面） | `front_shinosaka_2012.jpg` | 流线型斜前鼻、地层蓝前额与屋肩包覆、暗色风挡配不透空深色背板（无驾驶室）、双雨刷、嵌入式贯通门罩与暗缝、亮白金头灯、地层蓝排障器、深黑保险杠与双红尾灯、零商业标 | **PASS** |
| `02-quarter`（1 号车クロ 280 3/4） | `quarter_kuro280.jpg` | 闪耀白整车清漆光泽、地层蓝上肩/下裙带、3×3 与 1×3 几何方格阵、连续黑窗带、乘务员门与后客门、WAU703 空调及转向架接地自然 | **PASS** |
| `03-side-mid`（3 号车サハ 281 正侧） | `side_saha281.jpg` | 连续深窗带、地层蓝上下饰带、清晰 `サハ281-7` 车号、车顶双 WAU703 与车底灰/浅棕设备箱比例一致 | **PASS** |
| `04-lamps-head` / `05-lamps-tail`（头灯与尾灯特写） | `front_quarter_umeda.jpg`、`front_kyoto_2016.jpg` | 头灯态双灯窝内双圆灯芯明亮暖白金；尾灯态上部头灯全灭、下部保险杠左右竖条尾灯呈鲜明正红且无天空泛白 | **PASS** |
| `06-saloon-ord` / `07-saloon-green`（普通车与绿车客室） | `inside_ord.jpg`、`inside_green.jpg` | 普通车 2+2 棕灰布椅配标志性明黄头枕套，绿车 2+1 灰褐宽椅配白头枕套，顶灯带、行李架与端墙上方 `1005M` 橙绿 LED 清晰可见 | **PASS** |
| `03b-panto-moha` / `03c-quarter-kuha` / `08-consist`（受电弓、行李室墙与编组） | `side_moha281.jpg`、`quarter_kuha281.jpg`、`side_full_haruka.jpg` | モハ 281 车顶 WPS27D 下框交叉受电弓 + 高压箱 + 宽甲板窗吻合实拍；クハ 281 封闭原行李室大白墙无窗无徽标吻合实拍；4 车连挂编组连贯 | **PASS** |

## 36. 验收命令、退出码与未核实/估算项

| 命令 | 退出码 | 跳过数 | 结果 |
|---|---:|---:|---|
| `pwsh -NoProfile -File ...\jr-west-281\art.ps1` | 0 | 0 | 生成 12 张贴图与 `framesheet_281.png` |
| `build.py`（5 车全量，源码 `623c2dd6`） | 0 | 0 | `lead` / `mid-pantograph` / `mid` / `mid-wc` / `lead-rear` 5/5 导出成功 |
| `audit.py`（5 车全量） | 0 | 0 | 5/5 `AUDIT OK`（`lead`/`lead-rear` `2.9151 × 20.4223 m`；`mid*` `2.9151 × 19.5000 m`） |
| `review.py --samples 40 --scale 1`（原子 `.blender-render.lock`，10 镜全量 + 客室 2 镜复渲） | 0 | 0 | 10/10 40-spp GPU 终审图生成并释放锁，拼出 `281-side-by-side.jpg` 与 `281-variants-sbs.jpg` |
| `pack.py`（`2026.12.29-1`，commit `623c2dd63f89ca27e7bb8bd3f13e38bdd3da758a`） | 0 | 0 | 5/5 写入 `p4-fleet\jr-west-281\2026.12.29-1\` 并刷新 `p4-fleet-d2.ts` |
| `node tools/fleet-lod/build.ts --series jr-west-281 --version 2026.12.29-1` 与 `--check` | 0 / 0 | 0 | 5/5 生成 10 件 LOD GLB，`--check` 5/5 `SAME`，刷新 `p4-fleet-lod.ts` |
| Khronos `gltf-validator@2.0.0-dev.3.10`（5 near + 10 LOD 共 15 件） | 0 | 0 | **15/15 `err=0 warn=0 hint=0`** |
| `SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs` 下 `packages/rail-3d-assets` `npx vitest run --maxWorkers=2` | 0 | 0 | **14/14 文件、542/542 用例通过，0 失败，0 跳过**（`p4-fleet-spec` 78/78、`p4-fleet-glb` 139/139、`p4-fleet-lod` 201/201） |
| `TURBO_CACHE_DIR=...\gm-d2-281\.turbo\cache` 下 `pnpm check` | 0 | 0 | Biome 1,798 文件 0 错 0 警 + 28/28 包 typecheck 通过 |
| `TURBO_CACHE_DIR=...\gm-d2-281\.turbo\cache` 下 `pnpm build` | 0 | 0 | 28/28 包构建通过（31.893s） |
| `apps/web` e2e | — | — | 未运行（本单严格未改动 `apps/web/` 与 `fleet-estimates.ts`） |

- **未核实与估算项**：
  - 驾驶室内部：缺驾驶室实拍（`fleet-d-gaps.md`），未建模，前风挡后仅保留深色遮罩背板；
  - WDT55 / WTR239 转向架中心距（`±6.90 m`）、轴距（`2.10 m`）与车轮直径（`0.86 m`）无直接公开参数，参照 JR 西日本同期 1067 mm 特急无摇枕转向架估算；
  - 车底设备细节与车顶高压线走线依侧面/斜俯实拍近似建模，缺底盘仰拍与正俯拍近照（未核实）；
  - 车侧竖式 LED 贴图 `side_led.png` 全编组复用（显示 `3 指定席`），各号车逐车独立号车数贴图留待后续细化。

## 37. `meitetsu-2000` 写区核对

- `packages/rail-3d-assets/blender-src/p4-fleet/meitetsu-2000/**`（6 文件：`spec.json`、`displays.json`、`art.ps1`、`parts.py`、`saloon_2000.py`、`shots.json`）
- `packages/rail-3d-assets/src/manifests/p4-fleet-d2.ts`（经 `common/pack.py` 写入 `meitetsu-2000` 段并经 Biome 格式化）
- `packages/rail-3d-assets/src/manifests/p4-fleet-lod.ts`（经 `node tools/fleet-lod/build.ts --series meitetsu-2000 --version 2026.12.29-1` 写入 `meitetsu-2000` 段）
- `docs/dispatch/reports/p4-fleet-batch-3-d2.md`（仅追加本节 §32–§36）

## 38. 实拍解算、整车涂装与零商禁

观测实拍均仅存仓外 `E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-meitetsu-2000\refs\`，绝不入 Git；**严禁且未绘制**蓝 μSKY 特别涂装、`centrair` 字标、名铁 `M` 社章、`Series 2000` 金色椭圆标或任何商业标志。

| 项目 | 取值与实现 | 依据 |
|---|---|---|
| 编组与形式（4 辆固定） | 1 号车 `ク2002`（Tc · `lead`）、2 号车 `モ2052`（M 带洗手间/洗面/轮椅席 · `mid-toilet`）、3 号车 `モ2152`（M 单臂弓 · `mid`）、4 号车 `モ2102`（Mc 单臂弓 · `lead-rear`） | `fleet-west.md` §9 + `meitetsu-2000.ts` + RailFile `2002F` 四车侧视 |
| 轨距 / 连结面距 / 车体长 / 车体宽 | `1.067 m` / 先头 `19.415 m`·中间 `19.600 m` / 先头 `18.9000 m`·中间 `19.0000 m` / `2.7000 m`（`audit.py` 4/4 零误差） | 日文维基 + yamatyuu + RailFile `2002F`（`~59.4 px/m`） |
| 屋顶 / 空调顶 / 受电弓接触高 | `3.6385 m` / `4.0385 m` / `5.10 m`（单臂弓位于 3 号车 `+X` 端与 4 号车 `-X` 端，V 形折膝与 `rf_2152`/`rf_2102` 对齐） | 官方参数 + RailFile `2052`/`2152`/`2102` 实拍 |
| 转向架 | SS064（1 号车 Tc，轮径 `0.86 m`、`motors: false`）与 SS164（2/3/4 号车 M/Mc，轮径 `0.81 m`、`motors: true`），中心距 `±6.60 m`（`13.20 m`）、轴距 `2.10 m` | 日文维基 + 鉄道ホビダス SS064 + RailFile |
| 车门与连窗 | 每侧 2 组 `1.000 × 1.900 m` 双开内藏拉门（门叶宽 `0.520 m`，`strokeX = ±0.520 m`），整幅宝蓝门区含车顶肩弧延伸；门叶窗玻璃 `y = 2.275, h = 0.91 m` 与 6 格全景连窗带（`y = 1.82..2.73 m`）齐平；2 号车后门内移至 `x = -6.05 m`，后部 `[-9.50, -6.70]` 为洗手间实墙并配轮椅标识 | RailFile `2002`/`2052`/`2152`/`2102` 实测 |
| 流线前脸与灯组 | 微倾弧形流线前脸（`X_JOIN = 8.85 m` → 鼻尖 `9.4500 m`）、中央两叶缎面银白贯通门罩（无商标）、亮黑聚碳酸酯角围、午夜藏蓝弧形前额、连续瓷白水平保险杠与分体宝蓝下裙（带百叶警笛格栅，止于 `X_JOIN` 不后探至乘务门下）；上排每侧三联水平投射头灯（内冷白 HID / 中暖白卤素 / 外琥珀标识灯），正下方紧贴细长水平红色 LED 尾灯条（M2 加厚至 `50 mm`、`metallic: 0.0`、`76-lamps-tail` `exposure: 0.25` 鲜明醒目） | Commons `013`、`012`、`konan_1633b`、`nagoya2000` 像素解算 |
| 整车高光涂装规则 | 4 车均 `audit.steel: false`；`body_white`（`#eef0f3`, `clearcoat: 0.95/0.05`）、`meitetsu_blue`（`#143ea8`, `0.94/0.06`）、`cover_silver`（`#b8bec6`, `0.90/0.07`）、`mask_black`（`#0b0e14`, `0.96/0.05`）、`forehead_navy`（`#1d2c4a`, `0.92/0.06`）均标 `paint: true`；GLB 不含 `brushed`/`dull` | 整车涂装规则 + `p4-fleet-glb.test.ts` |
| 客室与驾驶室 | 只读复用 `common/saloon_reclining.py`：`1,000 mm` 座距 2+2 青绿波纹回转躺椅配白色头枕套、蓝色饰边行李架、弧顶间接照明、条纹过道地毯、车端行李架与 22 英寸端墙 LCD；2 号车含无障碍洗手间/洗面舱与单人轮椅席；驾驶室按舞木检查场记录配深灰仪表台、中央屏幕、右侧双圆表、右手主控手柄与蓝色司机椅 | `fleet-west.md` §9.2/§9.5 + `ref_cabin.jpg` |
| 方向幕与车内屏（`displays.json`） | 平日名铁常滑·空港线 **ミュースカイ 2 号**（名铁名古屋 `06:00` 发 → 金山 `06:05` → 神宫前 `06:08` → 中部国际空港 `06:30`）；前幕 `96×64`、侧幕 `144×48`（`0.78×0.26 m` 方点误差 `0.00%`）、端墙 LCD `1280×720`；全部画面零商业徽标，并在 `notPhotographed` 诚实注明新装 LED 侧屏与营业中 LCD 指引帧为按旧版式/规格合成 | 名铁 2026-03-14 平日时刻表 p.70 + Commons 方向幕实拍 |

## 39. `2026.12.29-1` 原车包与 LOD 分级包清单

- **原车包**：`E:\Workteree\SENKIRO-packs\p4-fleet\meitetsu-2000\2026.12.29-1\`
- **分级包**：`E:\Workteree\SENKIRO-packs\p4-fleet-lod\meitetsu-2000\2026.12.29-1\`

| 车体键 | 实车 | 号车 | 原包大小 (B) | 三角面 | 节点 | SHA-256 前 12 位 | LOD mid (B / tri) | LOD far (B / tri) | gltf-validator (near / mid / far err·warn) |
|---|---|---:|---:|---:|---:|---|---|---|---|
| `lead` | ク2002（Tc） | 1 | 6,251,064 | 419,958 | 49 | `2799c1fbc58e` | 880,020 / 32,357 | 281,184 / 12,693 | `0·0` / `0·0` / `0·0` |
| `mid-toilet` | モ2052（M · 洗手间） | 2 | 6,126,072 | 433,096 | 39 | `af77025d228f` | 506,936 / 30,629 | 126,184 / 10,372 | `0·0` / `0·0` / `0·0` |
| `mid` | モ2152（M · 受电弓） | 3 | 6,472,408 | 474,842 | 40 | `32c705e2e142` | 525,624 / 33,427 | 129,784 / 10,734 | `0·0` / `0·0` / `0·0` |
| `lead-rear` | モ2102（Mc · 受电弓） | 4 | 6,377,228 | 451,442 | 50 | `19e3fc6a9637` | 911,580 / 37,258 | 292,928 / 13,870 | `0·0` / `0·0` / `0·0` |

## 40. 40-sample Cycles 终审与 5 组实拍并排对照

- **证据目录**：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-meitetsu-2000\`
- **M1 定形并排图（18 spp，已获主控放行）**：`meitetsu-2000-m1-sbs.jpg`
- **M2 终审 5 组并排图（40 spp）**：`meitetsu-2000-side-by-side.jpg`（含全 4 车侧视与客室对比）
- **附加细节核验拼图（40 spp）**：`meitetsu-2000-extra-check.jpg`（`04-front-detail`、`07-cab`、`05-roof`、`60-consist`）
- **代表图（4 张）**：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-meitetsu-2000\plates\{01-front,02-quarter,76-lamps-tail,08-saloon}.png`

| 组别 / 视角 | 实拍 | 模型（`2026.12.29-1` · 40 spp Cycles） | 结论 |
|---|---|---|---|
| 1. 正面（`01-front`, `04-front-detail`） | Commons `013` | 缎面银白两叶贯通门罩、亮黑聚碳酸酯角围、午夜蓝弧形额头、连续白杠、分体宝蓝下裙配百叶格栅；已修复 M1 白杠穿模块与风挡上沿穿顶眉条，前幕 `ミュースカイ / 中部国際空港` 与 `2002` 深蓝胶囊完整清晰，零商用标 | **PASS** |
| 2. 四分之三（`02-quarter`） | Commons `konan_1633b` | 宝蓝/瓷白高光清漆质感自然，整幅蓝门带含车顶肩弧延伸，蓝下裙止于 `X_JOIN` 不后探，1/2 号车连挂顺平 | **PASS** |
| 3. 全 4 车正侧面（`03-side`, `21-car2-side`, `20-mid-side`, `22-car4-side`） | RailFile `2002`/`2052`/`2152`/`2102` | 4 车左至右与实拍方向完全一致；门叶窗与 6 格连窗带齐平；2 号车内移后门、洗手间实墙与轮椅标准确；3/4 号车 V 形单臂受电弓完整入镜无裁切 | **PASS** |
| 4. 头尾灯组（`75-lamps-head`, `76-lamps-tail`） | Commons `013`、`012` | 头灯态三联投射灯（冷白/暖白/琥珀）清晰点亮、尾灯条呈暗红；尾灯态头灯全灭、下置细长红 LED 尾灯条鲜明醒目 | **PASS** |
| 5. 客室与驾驶室（`08-saloon`, `07-cab`, `05-roof`, `60-consist`） | Commons `Cabin 01` | 青绿波纹 2+2 躺椅 + 白头枕套 + 蓝边行李架 + 间接照明 + 条纹地毯高度贴合；驾驶台中央屏、双圆表、右手主控清晰可见；4 辆编组与屋顶空调/受电弓零穿模 | **PASS** |

## 41. `meitetsu-2000` 验收命令、退出码与未核实项

| 命令 | 退出码 | 跳过数 | 结果 |
|---|---:|---:|---|
| `pwsh -NoProfile -File art.ps1`（贴图 + `FrameSheet`） | 0 | 0 | 全部贴图与 `framesheet.png` 生成成功 |
| `build.py`（全 4 车） | 0 | 0 | `lead`/`mid-toilet`/`mid`/`lead-rear` 4/4 导出成功 |
| `audit.py`（全 4 车） | 0 | 0 | 4/4 OK（`width 2.7000`, `lead`/`lead-rear` `18.9000`, `mid-toilet`/`mid` `19.0000`, `contactHeight 5.10`, 门扫掠/通道/玻璃射线全过） |
| `pack.py`（`2026.12.29-1`，commit `90788867`） | 0 | 0 | 4/4 打包至 `p4-fleet\meitetsu-2000\2026.12.29-1\` 并更新 `p4-fleet-d2.ts` |
| `node tools/fleet-lod/build.ts --series meitetsu-2000 --version 2026.12.29-1` 与 `--check` | 0 / 0 | 0 | 4/4 生成 8 件 LOD GLB，`--check` 4/4 `SAME`，更新 `p4-fleet-lod.ts` |
| Khronos `gltf-validator@2.0.0-dev.3.10`（4 原车 + 8 LOD 共 12 件） | 0 | 0 | **12/12 `errors=0, warnings=0, hints=0`** |
| `review.py --samples 40 --scale 1`（原子加/放 `.blender-render.lock`，13 镜全量 + 4 镜机位补渲） | 0 | 0 | 13/13 40-spp 终审图生成并释放渲染锁，拼出 5 组 `meitetsu-2000-side-by-side.jpg` 与 `meitetsu-2000-extra-check.jpg` 并目视复核 |
| `SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs` 下 `packages/rail-3d-assets` `npx vitest run --maxWorkers=2` | 0 | 0 | **14/14 文件、539/539 用例通过，0 失败，0 跳过**（`p4-fleet-spec` 78/78、`p4-fleet-glb` 138/138、`p4-fleet-lod` 199/199） |
| `TURBO_CACHE_DIR=...\gm-d2-meitetsu-2000\.turbo\cache` 下 `pnpm check` | 0 | 0 | Biome 1,801 文件 0 错 0 警 + 28/28 包 typecheck 通过 |
| `pnpm build` | — | — | 未运行（本单仅修改 `rail-3d-assets` 源码/清单与报告，已完成全仓 28 包 typecheck 与 `rail-3d-assets` 全量 539 项 vitest） |

- **未核实项**：
  - 沿用 `fleet-west.md` §9 与 `displays.json` `notPhotographed` 记录：无正俯视车顶照片、无 2025 换装后侧面全彩 LED 清晰实拍（按旧液晶版式与方点比例合成）、无营业中停车站指引 LCD 实拍（按 22 英寸蓝框版式与官方时刻表合成）、无 Commons 驾驶室实拍（按舞木检查场文字描述建模）；
  - 依据官方零商禁红线，未绘制蓝 μSKY 涂装、`centrair` 字标、名铁 `M` 社章与 `Series 2000` 金色椭圆标。
