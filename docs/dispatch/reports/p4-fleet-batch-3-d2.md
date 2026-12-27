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
