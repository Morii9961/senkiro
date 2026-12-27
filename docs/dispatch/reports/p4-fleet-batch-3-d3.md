# P4-S5-D3 交付与验收报告（先发探路车：`jr-east-e353`）

- Status: `READY_FOR_MERGE`（2026-12-27 返工复验完成：4 项返工均已重建、审计、17 张 40 samples 重渲、5 组左实车右模型并排核对、新版本封包及 LOD 重出、全部测试与构建退出 `0`）
- 分支：`gm/p4-d3-e353`（快进同步自 `f624996b`，返工初提交 `bf8da0b0`，终版收尾源码提交 `307291d0a7fdac0f4cfd8d1ea51df7c136eff6e8`）
- 封包版本：`p4-fleet/jr-east-e353` **`2026.12.27-1`**（源提交 `307291d0a7fdac0f4cfd8d1ea51df7c136eff6e8`）
- LOD 版本：`p4-fleet-lod/jr-east-e353` **`2026.12.27-3`**（来源 `p4-fleet/jr-east-e353/2026.12.27-1`）
- 写区：`packages/rail-3d-assets/blender-src/p4-fleet/e353/**`、`packages/rail-3d-assets/src/manifests/p4-fleet-d3.ts`、`packages/rail-3d-assets/src/manifests/p4-fleet.ts`（仅引入并展开 `p4FleetD3`）、`packages/rail-3d-assets/src/manifests/p4-fleet-lod.ts`（仅刷新 `jr-east-e353` 分级清单）、`docs/dispatch/reports/p4-fleet-batch-3-d3.md`

---

## 0. 2026-12-27 返工摘要与 10 图梓紫采样

针对主控对比拼图（`e353-sheet.jpg`、`e353-keihan8000-fronts.jpg`）指出的 4 项问题已完成闭环返工与复验：

1. **白色下裙与水平黑色分隔线**（`parts.py`）：重塑 `y=0.24–0.79 m` 白色下裙与 `y=0.24–0.36 m` 车钩下方白色底梁（将车钩凹腔暗框缩回 `x <= 10.47, y >= 0.36, |z| <= 0.44`、电钩抬至 `y=0.44` 防止穿模）；在 `y=0.79–0.810 m` 仅于白色鼻颊加细水平黑色分隔线 `band_black`，不再切断紫色弧带。
2. **金属钛灰窄面罩 + 深凹黑色灯槽**（`parts.py` / `spec.json`）：中央面罩收窄至半宽 `0.48–0.56 m`，改用金属钛灰 `mask_paint` `#5e6670`（`metallic: 0.62, roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.06`）；两侧开出 `0.048 m` 深凹哑光黑灯槽 `frit`（修正两侧壁朝内法线），5 段竖排头灯与 3 块红尾灯眉全部内收至槽底内侧。
3. **紫色连续弧线色带与 10 图采样**（`parts.py` / `spec.json`）：`_violet_back_z(y)` 自车顶檐口（`x=8.65, y=3.17–3.46 m`）连续弧线扫过肩部并无间断垂至白色下裙底梁（`y=0.36 m`）。对 6 张 Commons + 4 张 RailFile `S102` 实车照片执行单线程 RGB 中位数采样：

| 照片 | 采样像素数 `n` | 梓紫中位数 RGB | Hex |
| --- | ---: | --- | --- |
| `front_s101.jpg` | 1,031 | `(134, 95, 215)` | `#865fd7` |
| `front_s107.jpg` | 343 | `(82, 91, 196)` | `#525bc4` |
| `front_s116.jpg` | 461 | `(68, 75, 175)` | `#444baf` |
| `tail_azusa33.jpg` | 579 | `(107, 112, 175)` | `#6b70af` |
| `coupling.jpg` | 674 | `(110, 123, 196)` | `#6e7bc4` |
| `car12_kuha352.jpg` | 6,066 | `(97, 89, 212)` | `#6159d4` |
| `rf_car12_tc_e352-2.jpg` | 684 | `(92, 109, 186)` | `#5c6dba` |
| `rf_car8_t_e353-2.jpg` | 476 | `(89, 106, 183)` | `#596ab7` |
| `rf_car9_ts_e353-2.jpg` | 550 | `(90, 107, 183)` | `#5a6bb7` |
| `rf_car5_m_e353-502.jpg` | 749 | `(94, 111, 186)` | `#5e6fba` |

   Commons 6 图原始中位数 `#665dc4`（`102, 93, 196`），10 图原始中位数 `#5d6bba`（`93, 107, 186`）。终版导出 `azusa_violet` 定值为 **`#443cb0`**（`68, 60, 176`，`paint: true, metallic: 0.14, roughness: 0.34, clearcoat: 0.85, clearcoatRoughness: 0.08`），在斜视与前视下呈饱满梓紫而不发黑藏蓝。
4. **普通车客室过道与带孔顶栅**（`saloon_e353.py` / `spec.json`）：过道加宽至 `0.74 m`（`aw=0.37`），铺设整幅黑白交替水磨石横带（`aisle_light` `#d4d6d6` / `aisle_dark` `#383b40`，`0.32 m` 节距）与深色纵边；中央顶板改为 `0.58 m` 宽亮白顶板 + 双排并行穿孔空调格栅（每跨 6 槽、宽 `0.018 m`、节距 `0.044 m`）。

---

## 1. JR 东日本 E353 系（`jr-east-e353`）

中央本线特急「あずさ / かいじ」9 辆基本编组 `S102`（4–12 号车），整车涂装铝合金车体（`audit.steel: false`），窄轨 `1,067 mm`，无商业商标、JR 标、社章或 E353 车头徽标。

### 1.1 车型、文件与分级（LOD）映射（`2026.12.27-1` / LOD `2026.12.27-3`）

| 文件 | 编组代表车号 | 车位 | 车长 (m) | 门位 / 滑动方向 | 原包 `near` | 中景 `mid` | 远景 `far` | 关键特征 |
| --- | --- | --- | ---: | --- | --- | --- | --- | --- |
| `lead.glb` | クハE352-2 | 12 | 21.4300 | `x=7.0` 单开 / `-1`；乘务员门 `x=8.22` | 255,140 tri / 3,148,504 B | 31,556 tri / 529,568 B | 12,381 tri / 154,284 B | 高驾驶室流线前脸（`+X` 方向，车鼻高 `4.045 m`）、窄金属钛灰面罩 + 凹陷黑灯槽、竖排 5 单元 LED 前照灯（减光亮顶 3 段）+ 3 块红尾灯眉、连续紫弧带、白色下裙底梁与黑细分隔线、高地板驾驶台（`y=2.48 m`）正向双 MFD 屏 |
| `mid.glb` | サハE353-2 | 8 | 20.5000 | `x=-7.8` 单开 / `+1` | 246,594 tri / 2,964,200 B | 28,633 tri / 483,368 B | 10,202 tri / 124,952 B | 拖车，含车端洗手间隔断，8 扇黑框连续侧窗，普通车 2+2 横排座席（座距 `0.96 m`）+ 黑白交替宽过道与穿孔顶栅 |
| `mid-pantograph.glb` | モハE353-2 | 10 | 20.5000 | `x=-9.6` 单开 / `+1` | 262,790 tri / 3,035,004 B | 31,606 tri / 505,028 B | 11,120 tri / 134,096 B | 动力车（带电机转向架），单台 PS39 升弓（`x=7.6`，接触网高 `5.10 m`） |
| `mid-pantograph-twin.glb` | モハE353-502 | 5 | 20.5000 | `x=-9.6` 单开 / `+1` | 273,602 tri / 3,082,212 B | 33,036 tri / 516,780 B | 11,369 tri / 136,056 B | 动力车，双 PS39：主升弓 `x=7.6`（`5.10 m`）+ 备用折弓 `x=-8.0`（`turn: true`，折叠高 `3.950 m`） |
| `green.glb` | サロE353-2 | 9 | 20.5000 | `x=-6.4` 单开 / `-1` | 167,202 tri / 2,269,148 B | 24,354 tri / 562,368 B | 9,183 tri / 120,472 B | 绿色车厢，暗红织物 2+2 座席（座距 `1.16 m`）、粉红头枕套、深红通道地毯与门框、宽哑光红顶带、车端厕所区 |

### 1.2 尺寸与实拍解算（未进 Git）

参考资料均存放于仓外 `E:\Workteree\SENKIRO-evidence\2026-12-26\p4-fleet-e353\ref\`：15 张 Wikimedia Commons 实拍 + 8 张 RailFile.jp `S102` 编组正侧图（仅作观测，不入库）。

| 项目 | 公开值 | 照片解算 / 估算 | 依据 |
| --- | --- | --- | --- |
| 车体长（先头 / 中间） | `21.430 / 20.500 m` | 实测审计：`lead 21.4300 m`、`mid/panto/twin/green 20.5000 m`（比例尺：`53.29 px/m` 先头、`55.707 px/m` 中间） | 日文维基 E353 / RailFile `S102` |
| 车体宽 / 地板高 / 车顶高 | `2.920 / 1.130 / 3.540 m` | 实测审计：`lead 2.9200 m`、其余 4 节 `2.9201 m`；车顶实测 `3.536 m`（误差 `4 mm`） | 同上 |
| 空调高 / 驾驶室顶高 / 折弓高 | `4.054 / 4.045 / 3.950 m` | HVAC 实测 `4.057 m`；升弓审计接触高 `5.1000 m` | 同上 |
| 转向架中心距 | `14.150 m` | 中间车 `±7.075 m`，先头车 `[-7.85, +6.30] m`（间距 `14.150 m`） | 日文维基 / RailFile `S102` |
| 轴距 / 轮径 | `null` | `2.10 m / 0.86 m`（±0.03 m，符合 JR 东日本窄轨转向架常规） | RailFile `S102` 缩放估算 |
| 客用单开门宽 / 高 | `null` | `0.96 m / 1.88 m`（`y=1.10–2.98 m`） | RailFile `S102`（实测门缝 `0.95–0.98 m`） |
| 紫带 / 连续黑窗带 / 裙板底 / 黑分隔线 | — | `3.168–3.456 m` / `1.678–2.558 m`（取 `1.69–2.56 m`） / `0.799 m` / `0.79–0.810 m` | RailFile `S102` |
| 侧面 LED 外框 / 点阵 | — | 外框 `0.574 × 0.162 m`（比例 `3.54`，实拍 `3.532–3.591`）；FFT 节距 `12.03 px` X / `11.82 px` Y → `128 × 32`；有效屏面 `0.520 × 0.130 m`（比例 `4.000:1`，方点误差 `0.0%`） | `led_kaiji35.jpg`、`led_matsumoto.jpg`、`rf_car8_t_e353-2.jpg` |
| 先头车客窗数量 | — | `7` 扇连续客窗（经 `rf_car12_tc_e352-2.jpg` 逐扇核实） | `rf_car12_tc_e352-2.jpg` |
| 升弓接触高 | `null` | `5.10 m`（JR 东日本直流标准架线高） | `estimated` |

### 1.3 涂装采样与清漆

无官方公开 Munsell / sRGB 色值。终版 `spec.json` 主要涂装材质（`audit.steel: false`，GLB 与 LOD 中均无 `brushed`、`dull` 裸不锈钢材质）：

- 阿尔卑斯白 `alpin_white`：`#e4e7eb`（`paint: true`, `metallic: 0.08`, `roughness: 0.3`, `clearcoat: 0.95`, `clearcoatRoughness: 0.06`）
- 梓紫 `azusa_violet`：**`#443cb0`**（`paint: true`, `metallic: 0.14`, `roughness: 0.34`, `clearcoat: 0.85`, `clearcoatRoughness: 0.08`；10 图实拍原始中位数 `#5d6bba` / Commons 6 图原始中位数 `#665dc4`，见 §0）
- 前脸金属钛灰窄面罩 `mask_paint`：**`#5e6670`**（`paint: true`, `metallic: 0.62`, `roughness: 0.28`, `clearcoat: 0.9`, `clearcoatRoughness: 0.06`）
- 连续黑窗带 / 分隔线 `band_black`：`#101418`（`paint: true`, `metallic: 0.08`, `roughness: 0.22`, `clearcoat: 0.92`, `clearcoatRoughness: 0.06`）
- 高驾驶室顶罩 `cab_grey`：`#464d56`（`paint: true`, `metallic: 0.45`, `roughness: 0.3`, `clearcoat: 0.88`, `clearcoatRoughness: 0.07`）

### 1.4 客室模块取舍（`saloon_e353.py` vs `common/saloon_reclining.py`）

保留已验证的 `packages/rail-3d-assets/blender-src/p4-fleet/e353/saloon_e353.py`，未改用 `common/saloon_reclining.py`：

1. `common/saloon_reclining.py` 面向带白色内压条圆角窗框（`"moulded"` panes）和天花双 LCD 的车体（E259 风格）；E353 实拍为深色连续外窗带、行李架底面嵌入指定席状态灯（绿/琥珀/红）、车端贯通门上方两行全彩 LED，无天花双 LCD。
2. `saloon_e353.py` 满足 `tools/fleet-lod/rules.ts` 节点契约（`saloon_floor`、`saloon_ceiling`、`saloon_seats`、`luggage_racks`、`saloon_end_*`、`gangway_door_*`、`saloon_lcd_end_*`、`saloon_fittings`），且贯通门按 `common/README.md` 规范保持敞开静置并带 `slideZ`。

### 1.5 方向幕（`displays.json`）

- `displays.json` 中 `series` 为 `"e353"`（与目录名一致，`p4-fleet-spec.test.ts` 通过）；`spec.json` 中 `series` 为 `"jr-east-e353"`（与封包 ID 一致）。
- 唯一真实车次：平日 **特急 かいじ35号 甲府行（`5135M`）**（东京 15:15 → 新宿 15:30 → 甲府 17:06）。
- `sideLed`（`128 × 32`）：默认帧 `kaiji-35-jp` 对齐 `Series_E353-LED_Kaiji-35.jpg`；另含 `azusa-81-jp`、`azusa-5-jp`、`ome-2-en`。默认贴图显示 `12` 号车，运行时按 `bind: ["carNumber"]` 绑定各节车号。
- `saloonLedRear` / `saloonLedFront`（`128 × 32`）：默认帧与 `5135M` 一致（新宿 15:30，次站立川）。
- 已入 `notPhotographed`：各帧轮播顺序与停留秒数、车内 `kaiji-35` 近景特写、`kaiji-35` 英文侧幕、5/9/10 号车 `kaiji-35` 实拍帧、Commons 驾驶台照片。

---

## 2. 返工审片与三栏对照核对（40 samples 全尺寸 17 张 + 5 组并排拼图）

返工版 17 张 40-sample 审片图已于 GPU 渲染完成：主会话亲眼核对了 5 组左实车右模型并排拼图 `e353-side-by-side.jpg`（包含第 4 行 `front_s116.jpg` 关闭水平镜像、保证实车 `E353` 字样正向的修复版），其余 12 张回归图经只读审片子代理 `E353 Rework Regression Checker` 逐张检视给出 **`PASS`**（零破面、零浮件、零穿模、零 Z-fighting、零坏法线）。

| 检查项 | 实拍 | 模型 | 结论 |
| --- | --- | --- | --- |
| 白色下裙、底梁与黑分隔线（`01`/`02`/`03`/`04`） | 下裙与车钩下方底梁同为阿尔卑斯白，白色鼻颊中部有一道细黑水平分隔线 | 白下裙与白底梁连续包裹车钩凹腔下方无穿模，细黑分隔线（`y=0.79–0.810 m`）仅落在白色鼻颊上 | 通过 |
| 窄金属灰面罩、凹陷灯槽与灯组（`01`/`04`/`11`） | 窄金属钛灰中央面罩；两侧深凹黑槽内竖排 5 段头灯（减光亮顶 3 段）与 3 块红尾灯眉 | 半宽 `0.48–0.56 m` 金属钛灰面罩（`#5e6670`）反光自然；`0.048 m` 哑光黑凹槽包裹灯组，减光亮顶 3 段锐利、`11-rear-lamps.png` 红尾灯清晰且未亮头灯深暗 | 通过 |
| 连续紫弧带、涂装与清漆（`01`/`02`/`03`/`04`/`05`/`12`/`13`/`15`/`17`） | 梓紫自车顶檐口连续弧线直垂白色下裙底梁 | `01`/`02`/`04`/`05`/`11`/`14`/`17` 均呈饱满梓紫且不断裂；无黑线截断紫弧 | 通过（**保留提示**：正交平视 `12`/`13`/`15` 檐口 `7.1°` 上斜坡受天光清漆 `clearcoat 0.85` 反射仍显略浅薰衣草紫，非阻断） |
| 侧面 LED 屏面比例与点阵（`09`/`10`） | 约 3.55:1 圆角黑框，`12 特急 かいじ 35号 / 指定席 甲 府` | `10-side-led.png` 正向锐利、有效区 `4.000:1` 方点误差 `0.0%`；`09` 完整不裁切 | 通过 |
| 客门、乘务门与贴花（`02`/`03`/`09`/`15`） | 单开密贴门无黑腰线贯穿；乘务门带竖窗；9 号窄窗无中挺 | 全部客门与 9 号窄窗无穿线；乘务门含框暗窗；`12`/`10`/`9`/`8`/`5` 车号、禁烟与四叶草清晰 | 通过 |
| 单弓 / 双弓与车顶（`05`/`13`/`14`） | 10 号单弓升起，5 号双弓（右升左折），流线空调罩 | `14-twin-panto-roof.png` 双弓（主升 `+7.6`、备折 `-8.0`）完整入画、绝缘子落地清晰；空调格栅锐利 | 通过 |
| 车底设备与转向架（`06`） | 棕灰设备箱与轴梁式转向架 | 轴箱螺栓、抗蛇行减振器、闸盘与箱体扣件清晰且接地阴影扎实 | 通过（各车共用同一排布） |
| 高地板驾驶室（`07`） | 正向双仪表屏、操作台、主控手柄（按文字报道） | `07-cab.png` 双 MFD 面向驾驶员正向锐利，前挡外部零透字 | 通过 |
| 普通 / 绿色车厢客室（`08`/`16`） | 普通：宽幅黑白水磨石横带过道 + 亮白中顶双排穿孔格栅 + 蓝座；绿车：红顶带 + 红门 + 红毯 + 酒红座 | `08-saloon-std.png` `0.74 m` 黑白交替宽过道与双排 6 槽穿孔顶栅匹配实拍；`16-green-saloon.png` 识别度高 | 通过 |
| 4 车编组间距（`17`） | 紧致连接带褶皱幌 | `17-consist-quarter.png` 全 4 节完整入画无裁切，紫弧、白裙、连结间距协调 | 通过 |

---

## 3. 仓外产出与代表审片图路径

- **5 组左实车右模型并排拼图**（`2042×3284`）：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-e353-rework\e353-side-by-side.jpg`（脚本 `make_sbs.ps1`；包含正面、四分之三、侧面、灯组、客室 5 组，注：第 2 行 `car12_kuha352.jpg` 为匹配机位保持水平翻转，第 4 行 `front_s116.jpg` 已设 `FlipL = $false` 保持实车 `E353` 字样正向）
- 返工版原始 GLB 包（5 节 + `pack-index.json`）：`E:\Workteree\SENKIRO-packs\p4-fleet\jr-east-e353\2026.12.27-1\`
- 返工版分级 LOD 包（10 个 `.mid`/`.far.glb` + `pack-index.json`）：`E:\Workteree\SENKIRO-packs\p4-fleet-lod\jr-east-e353\2026.12.27-3\`
- 返工版 40 samples 审片图目录：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-e353-rework\plates\`（全部 17 张 `01-front.png`–`17-consist-quarter.png`）
- 代表审片图（4 张）：
  - `E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-e353-rework\plates\01-front.png`
  - `E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-e353-rework\plates\02-quarter.png`
  - `E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-e353-rework\plates\04-front-detail.png`
  - `E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-e353-rework\plates\08-saloon-std.png`
- （旧版首轮包 `p4-fleet\jr-east-e353\2026.12.26-1\` 与 `p4-fleet-lod\jr-east-e353\2026.12.27-1\` / `2026.12.27-2\` 按不可变规则保留未删。）

---

## 4. 验收命令与真实退出码（2026-12-27 返工版）

| 命令 | 退出码 | 结果摘要 |
| --- | ---: | --- |
| `biome check --error-on-warnings packages/rail-3d-assets/blender-src/p4-fleet/e353/spec.json` | `0` | 1 文件 0 错 0 警 |
| `common/build.py --series e353`（全部 5 节，基于与 `307291d0` 完全一致的终版 3 文件重建） | `0` | `lead 2.9200 / 21.4300`；`mid`/`panto`/`twin`/`green 2.9201 / 20.5000` |
| `common/audit.py --series e353`（全部 5 节） | `0` | 38 / 29 / 29 / 30 / 29 meshes，门扫掠、通道净空、玻璃射线（`lead`–`twin` 4 条、`green` 5 条）、`steel: false` 全过 |
| `common/review.py --series e353 --samples 40 --scale 1`（全部 17 张） | `0` | GPU 渲染 1m52s 完成并已释放 `.blender-render.lock` |
| `common/pack.py --series e353 --version 2026.12.27-1 --commit 307291d0a7fdac0f4cfd8d1ea51df7c136eff6e8` | `0` | 写入 `p4-fleet/jr-east-e353/2026.12.27-1/` 并更新 `p4-fleet-d3.ts`（Biome 格式化退出 `0`） |
| `node tools/fleet-lod/build.ts --series jr-east-e353 --version 2026.12.27-3 --jobs 2` | `0` | 生成 10 个 `.mid`/`.far.glb` 与 `pack-index.json`，仅刷新 `p4-fleet-lod.ts` 中 `jr-east-e353` 段（L2356–2538） |
| Khronos `gltf-validator@2.0.0-dev.3.10`（5 个原包 GLB + 10 个 LOD GLB） | `0` | **`GLTF_TOTAL=15 GLTF_BAD=0`**：全部 15 个 `.glb` 均为 **`0 err / 0 warn / 0 hint`** |
| `npx vitest run`（`packages/rail-3d-assets`，`SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs`） | `0` | **14 文件 / 421 用例全过、0 跳过**（`p4-fleet-spec` 53/53、`p4-fleet-glb` 91/91、`p4-fleet-lod` 153/153；原上游 `jr-east-e235-1000` 版本冲突已不存在） |
| `pnpm check`（`biome check --error-on-warnings . && turbo run typecheck`） | `0` | 1,688 文件 0 错 0 警，28/28 包 typecheck 全过 |
| `pnpm build` | `0` | 28/28 包构建全过（23.38s） |

---

## 5. 已知非阻断瑕疵与未验证项

- **未验证项**：浏览器实机加载、帧率、显存占用未运行验证；`5135M` 车内车端 LED 近景实拍及驾驶台实拍不可得，详见 `displays.json` `notPhotographed` 与 `spec.json` `estimated`。
- **审片保留的视觉细项（非阻断）**：正交平视（`12`/`13`/`15`）车顶檐口 `7.1°` 上斜坡清漆反射导致梓紫偏浅薰衣草紫，斜视与前视（`01`/`02`/`04`/`05`/`11`/`14`/`17`）颜色饱满准确；并排拼图第 2 行实车参考 `car12_kuha352.jpg` 为对齐 `02-quarter.png` 朝向做了水平翻转；空调罩端头略圆钝且缺车顶高压走线；各车车底箱体共用同一排布。
