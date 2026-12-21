# 派单书 · P3.5-3D-V3-W1-S4（Blender 5.3.1 一体化高精 E235-000 整车与多城通用高精站台套件）

- **单号**：`P3.5-3D-V3-W1-S4`（SENKIRO 3D V3 · Wave 1 资产重铸，与 `V3-W0` **100% 写区互斥立即并行**）
- **所属波次**：`P3.5-R3 · V3-W1`
- **指定执行模型**：**Codex GPT-6.3 Astra (High)**
- **署名行（唯一允许，正文后空一行）**：
  `Co-authored-by: Codex <267193182+codex@users.noreply.github.com>`
- **Base Branch**：`integration/phase-3.5-3d`
- **Target Branch / Worktree**：`feat/p35-3dv3-fleet-station` · `E:\Workteree\SENKIRO\p35-3dv3-fleet-station`
- **交接报告**：`docs/dispatch/reports/p35-3dv3-fleet-station.md`

---

## 1. 目标与核心标准（对标 `tokyo-subway-sim-13r` / `AIjpn2027` 车模 + `norio/tokyo-platform` 站台）

彻底告别 V1/V2 里“车外和客室割裂、车窗不透光、没有真实驾驶室、站台像白模”的粗糙质感！本单由 **GPT-6.3 Astra (High)** 发挥 Blender 5.3.1 精细建模强项，重铸两套 **真实比例、内外一体、多城市可复用** 的 V3 旗舰资产（懒加载单件上限放宽至 **`16 MiB`**，严禁为了省体积删掉结构细节与倒角，仍用 Draco L8/Q16 压缩）：

1. **一体化高精 E235-000 山手线整车（外观 + 完整可逛客室 + 真实双 MFD 驾驶室 + 动画门，存入 `packages/rail-3d-assets/assets/glb/v3-fleet/`）**：
   - 产出 3 件高精度一体化 GLB（米制右手 Y-Up，+X 车头前进方向、+Y 向上、+Z 车体右侧，轨顶 `Y = 0`）：
     1. **`e235-v3-lead.glb`**（先头车 11 号车 / 1 号车可旋 π 复用，长 `19.57 m`、宽 `2.95 m`、转向架中心距 `13.8 m`）：
        - **外观**：真实 E235-000 拉丝不锈钢车体 + 车头渐变点阵黑绿前脸 + 前照灯/尾灯/行先 LED + 精细车钩排障器 + 车下机械箱/空调 AU737 + 真实双转向架（轮对、轴箱、一系/二系弹簧、制动盘）；
        - **透光玻璃与内外一体**：**车窗为真实单层透明玻璃材质（`mat_v3_train_glass`，从车外可真实透视进车厢暖白灯与座椅！）**；
        - **真实驾驶室（供 `Cab` 视角自由转头）**：倾斜控制台、真实双 MFD 屏幕槽位（`cab_mfd_left`、`cab_mfd_right`，供运行时渲染速度表/门状态/制动力）、主控手柄（独立枢轴节点 `cab_master_controller`）、前挡风玻璃与雨刷（`cab_wiper_left/right`）、司机座椅、遮阳帘、侧窗与贯通门；
        - **完整可走动/落座客室（供 `Interior` / `Window` 视角自由环顾）**：通长绒面长椅（灰坐垫 + 绿靠背）、立柱扶手与弯扶手、成排真实吊环（`tsurikawa`）、不锈钢行李架、双排嵌入式柔和顶灯带、车顶空调出风口、中吊广告框（原创无商标展览馆风格图案）、**门上双 LCD 槽位（`saloon_lcd_left/right`）**、点纹防滑地板与贯通幌；
        - **独立动画车门层级**：每侧 4 组对开拉门全部为独立命名节点（`door_L1_a/b`..`door_L4_a/b`、`door_R1_a/b`..`door_R4_a/b`），**支持运行时沿 X 轴平滑开合且同步投射真实阴影**（零穿模！）。
     2. **`e235-v3-mid.glb`**（中间动车，带真实单臂受电弓 `pantograph_main` 升弓至 `5.18 m` 接触线 + 完整贯通可逛客室 + 4 对独立动画车门 + 转向架）；
     3. **`e235-v3-car10.glb`**（10 号车サハ E235-4600，精准体现 1 位门 `-0.69 m` 偏移与独立车窗节律 + 完整客室 + 动画车门）。
2. **多城市通用高精度日本站台模块化套件（存入 `packages/rail-3d-assets/assets/glb/v3-station/`）**：
   - 设计为 **100% 城市无关的日本在来线/都市铁路通用高精站台模组**（今天装配新宿 14 番线与涩谷山手线站台，明天直接复用装配大阪/梅田/京都/札幌站台！）：
     1. **`jp-platform-bay-v3.glb`**（标准 `12 m` 岛式/侧式站台标准跨：带 2.9 mm 微倒角铺装地砖接缝、JIS 黄色点/线盲道、防滑边缘嵌条、排水槽、铆接钢柱与屋顶钢桁架雨棚、双管荧光灯具、棚下纵行镀锌电缆桥架、广播喇叭与检修管线；内置清晰空挂点 `socket_atos`、`socket_clock`、`socket_timing`、`socket_station_sign`、`socket_column_sign`、`socket_telespi`、`socket_vending`、`socket_bench`，100% 对齐 `W2-S3` 已合入的 21 件动态微件！）；
     2. **`jp-platform-stair-escalator-v3.glb`**（标准 `12 m` 站台楼梯/扶梯口模组：含不锈钢玻璃护栏、防滑踏步、扶梯梳齿板、上方悬吊 `出口/のりかえ` 导视灯箱壳与地下遮挡井，支持无缝接入 `StationExplorer`）；
     3. **`jp-viaduct-truss-v3.glb`**（标准 `24 m` 都市高架钢梁/混凝土箱梁 + 隔音墙 + 管线槽 + 接触网门架模组，适用于东京山手线、大阪环状线、札幌高架段）。
3. **强类型清单、Vitest 单测与高采样审片图**：
   - 新建 `packages/rail-3d-assets/src/manifests/v3-fleet-station.ts` 与 `packages/rail-3d-assets/tests/v3-fleet-station.test.ts`（校验 6 件 GLB 存在、Draco L8/Q16、体积 `≤ 16 MiB`、必需节点/动画门节点/MFD 槽位/站台挂点全部存在、零非均匀缩放、零外链 URI）；
   - Blender 5.3.1 独立回读 GLB 渲染 ≥ 10 张高采样审片图（Cycles ≥ 32 samples，含 **E235 外观 3/4、正面特写、车窗透视客室、驾驶室主视角、客室落座视角、车门开启验证、转向架特写、站台标准跨、楼梯扶梯跨、高架桥跨**）存入仓外 `E:\Workteree\SENKIRO-evidence\2026-12-21\p35-3dv3-fleet-station\` 并逐张目视核看；
   - 严禁使用任何真实第三方商业品牌商标/Logo（使用原创无商标东京/日本铁路展览风格细节）。

### 严格隔离红线（与 `V3-W0` Opus 5.5 零冲突）
- **严禁修改** `packages/city-3d-core/**`、`packages/world-3d-assets/**`、`packages/rail-3d-assets/package.json`、`packages/rail-3d-assets/src/index.ts`、`packages/rail-3d-assets/src/manifests/v2-*`、`packages/rail-3d-scene/**`、`apps/web/**`、`pnpm-lock.yaml` 或主检出 `E:\SENKIRO`；不合并、不推送。

---

## 2. `ownedPaths`（独占写区）

- `packages/rail-3d-assets/blender-src/v3-fleet-station/**`（新建）
- `packages/rail-3d-assets/assets/glb/v3-fleet/**`（新建：3 件一体化 E235-000 GLB）
- `packages/rail-3d-assets/assets/glb/v3-station/**`（新建：3 件多城通用高精站台与高架 GLB）
- `packages/rail-3d-assets/src/manifests/v3-fleet-station.ts`（新建）
- `packages/rail-3d-assets/tests/v3-fleet-station.test.ts`（新建）
- `docs/dispatch/reports/p35-3dv3-fleet-station.md`（标准交接报告）

---

## 3. 原子里程碑（M1 / M2 / M3）

- **M1 · E235-000 一体化整车 3 件 GLB（外观 + 透光玻璃 + 可逛客室 + 双 MFD 驾驶室 + 独立动画车门）**：Blender 5.3.1 生成并独立回读核查门位与内外无穿插后提交 M1。
- **M2 · 多城通用高精日本站台与高架 3 件 GLB + 强类型清单与单测**：对齐 `W2-S3` 21 件动态微件挂点，补齐 `v3-fleet-station.ts` 与 `v3-fleet-station.test.ts` 后提交 M2。
- **M3 · 高采样 10 图独立回读审片、Khronos 校验与全仓验证**：
  - 渲染 10 张 ≥ 32 samples 审片图至仓外 `E:\Workteree\SENKIRO-evidence\2026-12-21\p35-3dv3-fleet-station\` 并逐张目视核看；
  - 设置 `$env:TURBO_CACHE_DIR = 'E:\Workteree\SENKIRO\p35-3dv3-fleet-station\.turbo\p35-3dv3-fleet-station-cache'`，跑通 Khronos `gltf-validator`、`pnpm check`、`pnpm --filter @senkiro/rail-3d-assets test`、`pnpm build`；
  - 交付 `docs/dispatch/reports/p35-3dv3-fleet-station.md` 并回交 `READY_FOR_MERGE`。
