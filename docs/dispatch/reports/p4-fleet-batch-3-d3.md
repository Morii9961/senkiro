# P4-S5-D3 交付与验收报告（先发探路车：`jr-east-e353`）

- 状态：`IN_PROGRESS`（正在等待 `E:\Workteree\.full-test.lock` 中的 `P4-S6-B timing run` 释放后执行依赖安装、重建、审计、Cycles 审片、封包、LOD 与全量验证）
- 分支：`gm/p4-d3-e353`（基线 `66b3abf`，已合并 `integration/phase-4-gemini` `06c0505`）
- 写区：`packages/rail-3d-assets/blender-src/p4-fleet/e353/**`、`packages/rail-3d-assets/src/manifests/p4-fleet-d3.ts`、`packages/rail-3d-assets/src/manifests/p4-fleet.ts`、`packages/rail-3d-assets/src/manifests/p4-fleet-lod.ts`（LOD 刷新）、`docs/dispatch/reports/p4-fleet-batch-3-d3.md`

---

## 1. JR 东日本 E353 系（`jr-east-e353`）

中央本线特急「あずさ / かいじ」9 辆基本编组 `S102`（4–12 号车），整车涂装铝合金车体（`audit.steel: false`），窄轨 `1,067 mm`，无商业商标、JR 标、社章或 E353 车头徽标。

### 1.1 车型与文件映射

| 文件 | 编组代表车号 | 车位 | 长度 (m) | 门位 / 滑动方向 | 关键特征 |
| --- | --- | --- | ---: | --- | --- |
| `lead.glb` | クハE352-2 | 12 | 21.430 | `x=7.0` 单开 / `-1`；乘务员门 `x=8.22` | 高驾驶室流线前脸（`+X` 方向，车鼻高 `4.045 m`）、竖排 5 单元 LED 前照灯 + 3 块红色尾灯眉、双玻纤/金属漆面罩、高地板驾驶台（`y=2.48 m`） |
| `mid.glb` | サハE353-2 | 8 | 20.500 | `x=-7.8` 单开 / `+1` | 拖车，含车端洗手间隔断，8 扇黑框连续侧窗，普通车 2+2 横排座席（座距 `0.96 m`） |
| `mid-pantograph.glb` | モハE353-2 | 10 | 20.500 | `x=-9.6` 单开 / `+1` | 动力车（带电机转向架），单台 PS39 升弓（`x=7.6`，接触网高 `5.10 m`） |
| `mid-pantograph-twin.glb` | モハE353-502 | 5 | 20.500 | `x=-9.6` 单开 / `+1` | 动力车，双 PS39：主升弓 `x=7.6`（`5.10 m`）+ 备用折弓 `x=-8.0`（`turn: true`，折叠高 `3.950 m`） |
| `green.glb` | サロE353-2 | 9 | 20.500 | `x=-6.4` 单开 / `-1` | 绿色车厢，暗红织物 2+2 座席（座距 `1.16 m`）、粉红头枕套、深红通道地毯与车端门、车端厕所区 |

### 1.2 尺寸与实拍解算（未进 Git）

参考资料均存放于仓外 `E:\Workteree\SENKIRO-evidence\2026-12-26\p4-fleet-e353\ref\`：15 张 Wikimedia Commons 实拍 + 8 张 RailFile.jp `S102` 编组正侧图（仅作观测，不入库）。

| 项目 | 公开值 | 照片解算 / 估算 | 依据 |
| --- | --- | --- | --- |
| 车体长（先头 / 中间） | `21.430 / 20.500 m` | `21.430 / 20.500 m`（比例尺基准：`53.29 px/m` 先头、`55.707 px/m` 中间） | 日文维基 E353 / RailFile `S102` |
| 车体宽 / 地板高 / 车顶高 | `2.920 / 1.130 / 3.540 m` | 车顶实测 `3.536 m`（误差 `4 mm`） | 同上 |
| 空调高 / 驾驶室顶高 / 折弓高 | `4.054 / 4.045 / 3.950 m` | HVAC 实测 `4.057 m` | 同上 |
| 转向架中心距 | `14.150 m` | 中间车 `±7.075 m`，先头车 `[-7.85, +6.30] m`（间距 `14.150 m`） | 日文维基 / RailFile `S102` |
| 轴距 / 轮径 | `null` | `2.10 m / 0.86 m`（±0.03 m，符合 JR 东日本窄轨转向架常规） | RailFile `S102` 缩放估算 |
| 客用单开门宽 / 高 | `null` | `0.96 m / 1.88 m`（`y=1.10–2.98 m`） | RailFile `S102`（实测门缝 `0.95–0.98 m`） |
| 紫带 / 连续黑窗带 / 裙板底 | — | `3.168–3.456 m` / `1.678–2.558 m`（取 `1.69–2.56 m`） / `0.799 m` | RailFile `S102` |
| 侧面 LED 外框 / 点阵 | — | 外框 `0.574 × 0.162 m`（比例 `3.54`，实拍 `3.532–3.591`）；FFT 节距 `12.03 px` X / `11.82 px` Y → `128 × 32`；有效屏面 `0.520 × 0.130 m`（比例 `4.000:1`，方点误差 `0.0%`） | `led_kaiji35.jpg`、`led_matsumoto.jpg`、`rf_car8_t_e353-2.jpg` |
| 升弓接触高 | `null` | `5.10 m`（JR 东日本直流标准架线高） | `estimated` |

### 1.3 涂装采样与清漆

无官方公开 Munsell / sRGB 色值。以相邻阿尔卑斯白（假定反射率 `0.88`）对 4 张 RailFile `S102` 正侧图做归一化采样并取中位数：

- 阿尔卑斯白 `alpin_white`：`#e4e7eb`（`paint: true`, `clearcoat: 0.95`, `clearcoatRoughness: 0.06`）
- 梓紫 `azusa_violet`：`#5060b8`（归一化读数 `#4c60ac`、`#4c61b0`、`#5b71c7`、`#4d60aa`，中位数 `#5060b8`；`paint: true`, `clearcoat: 0.95`, `clearcoatRoughness: 0.05`）
- 前脸暗枪灰面罩 `mask_paint`：`#222730`（`paint: true`, `clearcoat: 0.96`, `clearcoatRoughness: 0.05`）
- 连续黑窗带 `band_black`：`#101418`（`paint: true`, `clearcoat: 0.92`, `clearcoatRoughness: 0.06`）
- 高驾驶室顶罩 `cab_grey`：`#3e444c`（`paint: true`, `clearcoat: 0.88`, `clearcoatRoughness: 0.07`）
- 每节车 `audit.steel: false`，GLB 不含 `brushed`、`dull` 裸不锈钢材质。

### 1.4 客室模块取舍（`saloon_e353.py` vs `common/saloon_reclining.py`）

保留已实现的 `packages/rail-3d-assets/blender-src/p4-fleet/e353/saloon_e353.py`，不改用后合入的 `common/saloon_reclining.py`，原因如下：

1. `common/saloon_reclining.py` 面向带白色内压条圆角窗框（`"moulded"` panes）和天花双 LCD 的车体（E259 风格）；E353 实拍为深色连续外窗带、行李架底面嵌入指定席状态灯（绿/琥珀/红）、车端贯通门上方两行全彩 LED，无天花双 LCD。
2. `saloon_e353.py` 已满足 `tools/fleet-lod/rules.ts` 节点契约（`saloon_floor`、`saloon_ceiling`、`saloon_seats`、`luggage_racks`、`saloon_end_*`、`gangway_door_*`、`saloon_lcd_end_*`、`saloon_fittings`），且贯通门按 `common/README.md` 规范保持敞开静置并带 `slideZ`。

### 1.5 方向幕（`displays.json`）

- 唯一真实车次：平日 **特急 かいじ35号 甲府行（`5135M`）**（东京 15:15 → 新宿 15:30 → 甲府 17:06）。
- `sideLed`（`128 × 32`）：默认帧 `kaiji-35-jp` 对齐 `Series_E353-LED_Kaiji-35.jpg`；另含 `azusa-81-jp`、`azusa-5-jp`、`ome-2-en`。
- `saloonLedRear` / `saloonLedFront`（`128 × 32`）：默认帧与 `5135M` 一致（新宿 15:30，次站立川）。
- 已入 `notPhotographed`：各帧轮播顺序与停留秒数、车内 `kaiji-35` 近景特写、`kaiji-35` 英文侧幕、5/9/10 号车 `kaiji-35` 实拍帧、Commons 驾驶台照片。

---

## 2. 实拍 / 模型 / 结论核对表

> 待 Cycles 40 samples 审片完成并逐张对照实拍后填写。

| 检查项 | 实拍 | 模型 | 结论 |
| --- | --- | --- | --- |
| 前照灯 / 尾灯（竖排 5 单元 + 3 块红灯眉） | 待填 | 待填 | 待核 |
| 涂装与清漆（白/紫斜切、枪灰面罩、连续黑窗带端尖） | 待填 | 待填 | 待核 |
| 侧面 LED 屏面比例与点阵清晰度 | 待填 | 待填 | 待核 |
| 双弓与折叠备用弓（5 号车） | 待填 | 待填 | 待核 |
| 普通车 / 绿色车厢客室与高驾驶室 | 待填 | 待填 | 待核 |
| 车端贯通门与连结间距（`17-consist-quarter`） | 待填 | 待填 | 待核 |

---

## 3. 仓外产出与审片图路径

- 原始 GLB 包：待封包至 `E:\Workteree\SENKIRO-packs\p4-fleet\jr-east-e353\2026.12.26-1\`
- 分级 LOD 包：待生成至 `E:\Workteree\SENKIRO-packs\p4-fleet-lod\jr-east-e353\2026.12.27-1\`
- 40 samples 审片图：待渲染至 `E:\Workteree\SENKIRO-evidence\2026-12-26\p4-fleet-e353\plates\`

---

## 4. 验收命令与退出码

> 待 `P4-S6-B timing run` 释放后逐条实跑并填入真实输出与退出码。

| 命令 | 退出码 | 结果摘要 |
| --- | --- | --- |
| `audit.py --series e353`（全部 5 节） | 待跑 | — |
| Khronos `gltf-validator@2.0.0-dev.3.10` | 待跑 | — |
| `node tools/fleet-lod/build.ts --series jr-east-e353 --version 2026.12.27-1` | 待跑 | — |
| `npx vitest run`（`SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs`） | 待跑 | — |
| `pnpm check` | 待跑 | — |
| `pnpm build` | 待跑 | — |

---

## 5. 未验证项

- 浏览器实机加载、帧率、显存占用未运行验证。
- `5135M` 车内车端 LED 实拍近景、驾驶台实拍均不可得，详见 `displays.json` `notPhotographed` 与 `spec.json` `estimated`。
