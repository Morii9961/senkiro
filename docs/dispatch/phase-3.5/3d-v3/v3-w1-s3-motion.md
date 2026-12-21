# 派单书 · P3.5-3D-V3-W1-S3（丝滑 6 视角自由相机、Float64 高斯铁道动力学与连续扫掠轨道）

- **单号**：`P3.5-3D-V3-W1-S3`（SENKIRO 3D V3 · Wave 1 四线满编并行之 ③，与 `W1-S1 / W1-S2 / W1-S4 R1` **100% 写区互斥并行**）
- **所属波次**：`P3.5-R3 · V3-W1`
- **指定执行模型**：**Claude Opus 5.5 (XHigh)**
- **署名行（唯一允许，正文后空一行）**：
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
- **Base Branch**：`integration/phase-3.5-3d`（已合入 `V3-W0` `@senkiro/city-3d-core` + `@senkiro/world-3d-assets`）
- **Target Branch / Worktree**：`feat/p35-3dv3-motion` · `E:\Workteree\SENKIRO\p35-3dv3-motion`
- **交接报告**：`docs/dispatch/reports/p35-3dv3-motion.md`

---

## 1. 目标与核心交付（新建 `packages/world-3d-motion/`，包名 `@senkiro/world-3d-motion`）

全面对标 `tokyo-subway-sim-13r` 与 `AIjpn2027` 经过验证的丝滑铁道运动学与自由视角体验，彻底根除 V1/V2 视角僵硬、转弯折线抖动、车厢穿模的粗糙感。所有算法必须 **100% 城市无关、线路无关**（消费任意 `CityPackConfig` 轨道控制点 + `terrain.bin` 高程，复用于东京山手线、大阪环状线、札幌高架线等）：

1. **Float64 高斯平滑轨道曲线与拟真铁道动力学（`src/track-dynamics/**`）**：
   - **`2 m Float64` 均匀重采样 + `±34 m` 高斯平滑核（`exp(-a² / 61)`）**：彻底消除 GIS/OSM 原始折线折角与尖刺，自动计算连续切向量、法向量、曲率 κ(s) 与 **抛物线竖曲线**（平滑过渡坡度与高架/地面衔接）；
   - **拟真车辆与编组运动学（`consist-kinematics.ts`）**：
     - 精确双转向架刚体解算（按真实车钩距 20.0 m、转向架中心距 13.8 m 分别采样前后转向架落点，零漂移、零车厢穿插）；
     - **±2.06° 离心超高倾角（Cant / Banking）**随曲率与速度平滑倾斜；
     - **加减速俯仰惯性（Pitch Inertia）**与 **3 谐波轨道接缝/悬架微震（Micro-Shake）**（随车速调制，停车完全静止）；
     - **多编组调度与车门平滑开合驱动器（`door-animation.ts`）**：直接对齐 V3 车模 16 扇独立门叶 `door_{L|R}{1..4}_{a|b}`（应用 `x0 + strokeX * t*t*(3-2*t)`，绝不累积帧误差，且诚实保留 `doorSyncAllowed: false` 除非站台提供实测门位数据）；
     - 驾驶室实时仪表数据流（速度 km/h、诺奇/制动力、门状态、距离下一站、时间），供双 MFD 与客室 LCD 实时绘制！
2. **6 种丝滑自由相机系统（`src/camera/six-view-camera.ts`）**：
   严格实现以下 6 种无缝平滑过渡（临界阻尼弹簧插值，绝无生硬瞬移跳帧）与滚轮无级 FOV（`[25°, 92°]`）：
   1. **`free_fly`（城市自由飞行 / 无级俯冲）**：类 Google Earth / `jeantimex/tokyo` 阻尼惯性轨道旋转 + 右键平移 + WASD/QE 飞行 + 任意枢纽平滑飞跃；
   2. **`chase_360`（360° 防穿模自由跟车）**：围绕运行中列车 360° 自由拖拽环顾、拉近拉远，并内置 **动态碰撞/建筑/站台/高架防穿模推近（Anti-Clipping Ray/Capsule Pull-in，对标 `tokyo-subway-sim-13r` `Ih()`）**；
   3. **`cab_look`（驾驶室前面展望 · 自由转头）**：落座真实驾驶位 `(8.437, 2.631, -0.483)`，鼠标/触控自由左右上下转头观察窗外与双 MFD 仪表，随列车倾角/俯仰/微震自然联动，且支持一键复位前望；
   4. **`interior_roam`（沉浸客室漫游 / 落座 · 1–11 车厢切换）**：支持在 1–11 号车厢间一键切换、车内走廊前后走动或落座长椅 `(-0.218, 2.297, ±1.024)`，360° 自由环顾客室并透过真实玻璃看窗外飞驰的实景城市；
   5. **`door_window`（贴门车窗视角）**：贴近左右车门窗（可切换左右侧），专享铁道风景与进出站台视角；
   6. **`platform_walk`（站台/街头 WASD 漫步）**：地面/站台第一人称碰撞漫步（贴合站台面或 `terrain.bin` 地面高度），并预留到达楼梯口 `socket_station_explorer` 时触发 `onEnterStationExplorer(stationId)` 的无耦合回调，一键衔接既有 `StationExplorer` 站内 3D！
3. **连续扫掠写实铁道走廊与 `rail-v4` 车厢阳光遮蔽着色器（`src/track-geometry/**`）**：
   - 消费任意平滑轨道样条，自动生成零折痕连续扫掠几何：1,067 mm 窄轨双钢轨（真实工字轨截面）、实例化混凝土枕木 + 扣件、带 3D 截面坡面的碎石道砟床（对接 `@senkiro/world-3d-assets` `gravel_ballast` 真 PBR）、高架箱梁护栏、5.18 m 接触线 + 抛物线承力索 + 吊弦 + 门架支柱，**全部使用 `InstancedMesh` / 合批低 Draw Call**；
   - **`rail-v4` 车厢阳光遮蔽模块（`sunlight-occlusion.ts`）**：动态计算列车每节车厢经过高架桥下、站台雨棚、隧道口/下穿桥涵时的平滑阳光遮蔽因子 `uSunOcclusion[carIndex]`，实时驱动客室与车体受光衰减（穿过新宿大ガード与站台雨棚时阳光真实暗下、驶出瞬间重现天光，绝不穿棚透射太阳！）。

### 严格隔离与锁文件红线（与 `W1-S1 / W1-S2 / W1-S4 R1` 零冲突）
- **严禁修改**根 `pnpm-lock.yaml`（本地执行 `pnpm install --no-lockfile --prefer-offline --ignore-scripts` 链接工作区，仅复用锁文件既有依赖如 `three@0.187.0`、`@types/three@0.187.0`、`@senkiro/city-3d-core`，不新增外部 npm 包；合入时由主控统一重锁）；
- **严禁修改** `packages/city-3d-core/**`、`packages/world-3d-assets/**`、`packages/city-3d-compiler/**`、`packages/world-3d-renderer/**`、`packages/rail-3d-*/**`、`apps/web/**`、`E:\SENKIRO` 或 `integration-phase-3.5-3d`；不合并、不推送。

---

## 2. `ownedPaths`（独占写区）

- `packages/world-3d-motion/**`（新建）
- `docs/dispatch/reports/p35-3dv3-motion.md`（标准交接报告）

---

## 3. 原子里程碑（M1 / M2 / M3）

- **M1 · Float64 2 m 高斯平滑轨道 + 抛物线竖曲线 + 离心超高倾角/俯仰/3 谐波微震/11 节刚体与车门驱动**：含多城市样本（东京/大阪）平滑曲率与连续性单测后提交 M1。
- **M2 · 6 视角自由相机（含临界阻尼切换、FOV `[25°,92°]`、防穿模 360° 跟车、客室落座/切厢、站台漫步与 `StationExplorer` 触发）+ 连续扫掠轨道/接触网 + `rail-v4` 阳光遮蔽**：含全套交互与防穿模单测后提交 M2。
- **M3 · 全仓校验、构建与交接**：
  - 设置 `$env:TURBO_CACHE_DIR = 'E:\Workteree\SENKIRO\p35-3dv3-motion\.turbo\p35-3dv3-motion-cache'`；
  - 跑通 `pnpm check`、`pnpm --filter @senkiro/world-3d-motion test`、`pnpm --filter @senkiro/world-3d-motion build`、`pnpm build`；
  - 交付 `docs/dispatch/reports/p35-3dv3-motion.md` 并回交 `READY_FOR_MERGE`。
