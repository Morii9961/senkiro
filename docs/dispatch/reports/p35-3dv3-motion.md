# Dispatch Report — P3.5-3D-V3-W1-S3 · 6 视角自由相机、Float64 高斯铁道动力学与连续扫掠轨道（p35-3dv3-motion）

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35-3dv3-motion`
- **Base Commit**: `b314c32346523016ef2d033a82277207f911db13`
- **Code Commits**:
  - M1 `f391645d60b327eb97acd85380ce63846038a0f5` — 轨道平滑、竖曲线、11 节刚体编组、车门、运行控制与仪表流
  - M2 `af5520ef041659f8d6a597ba21b9818b065dd487` — 六视角自由相机、碰撞/地面采样、输入适配
  - M3 `b70bcc461dc875bbccd484540a356b7980ea3d21` — 扫掠轨道/道砟/高架/接触网 + `rail-v4` 阳光遮蔽
  - 报告 `efc6cbae44b92002f2178b9425b9f9d0411ee4fb`（额度暂停时的 `PAUSED_QUOTA` 版）
- **Head Commit**: 本报告提交（完整 SHA 见回执）
- **Integration Target**: `integration/phase-3.5-3d`
- **Model Used**: `Claude Opus 5.5`。每笔提交正文后只署 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`，每笔提交后都用 `git log -1 --format='%(trailers)'` 核对过，只有这一行。

## 1. Owned Paths Check

- 改动全部落在 `ownedPaths` 内：`YES`
- `git diff --name-only b314c32...HEAD`：29 个文件
  - `packages/world-3d-motion/**`：28 个（`package.json`、`tsconfig.json`、`tsconfig.build.json`、`vitest.config.ts`；`src/` 17 个；`tests/` 8 个，含 `helpers.ts`）
  - `docs/dispatch/reports/p35-3dv3-motion.md`（本报告）
- **未改 `pnpm-lock.yaml`**。本地用 `pnpm install --no-lockfile --prefer-offline --ignore-scripts` 只做工作区链接，没有新增外部包。新包依赖 `three@0.187.0`、`@types/three@0.187.0`、`@types/node@^24.19.4`、`@senkiro/city-3d-core@workspace:*`，都是锁文件里已有的版本。锁文件里还没有新 importer `packages/world-3d-motion`，所以合入后 `pnpm install --frozen-lockfile` 会失败，需要主控先在集成线上执行 `pnpm install --lockfile-only` 重锁（见 §4）。
- 没有改其他包、`apps/web/**`、根配置、`E:\SENKIRO` 或集成树。没有合并，没有推送。`dist/` 和 `.turbo/` 被 gitignore 覆盖，构建后工作区仍然干净。

## 2. Milestones Completed

提交顺序按启动词分三笔：M1 动力学、M2 相机、M3 轨道几何与阳光遮蔽。派单书 §3 把轨道几何和阳光遮蔽写在 M2 里，内容完全一样，只是拆到了第三笔。

- [x] **M1 · `src/track-dynamics/**`**（`f391645`）
- [x] **M2 · `src/camera/**`**（`af5520e`）
- [x] **M3 · `src/track-geometry/**`**（`b70bcc4`）+ 全仓校验与交接（本报告）

### 2.1 M1 · Float64 高斯轨道与铁道动力学

- **`smooth-track.ts`**
  - 原始折线按水平里程 Float64 均匀重采样。步长取 `h = L / round(L/2)`，每段相等，约 2 m。
  - 平面坐标用 ±17 抽头（2 m 间距即 ±34 m）的高斯核 `w(a) = exp(−a²/61)` 卷积，`a` 是样点偏移。开放端用奇反射，端点不动，直线严格保持直线；闭合环线按周期回绕。
  - 平滑后用 C¹ 三次 Hermite 重新取约 2 m 均匀节点。节点上算连续切向、带符号曲率 κ(s)（左转为正）和坡度；`sample(s)` 在节点之间同样是 C¹。
  - 开放线路两端以外沿末端切线外推，编组越出终点时也读得到合法数据。
  - 支持任意 `CityFrame` 的经纬度输入（`controlPointsFromLonLat`）。
- **`vertical-profile.ts`**：PVI 之间是直线坡段，变坡点处接对称抛物线竖曲线，`L = R_v·|Δg|`，默认 `R_v = 3000 m`。相邻曲线会重叠时自动缩短，并报告实际半径。控制点高程先做 Douglas–Peucker（容差 0.05 m），去掉噪声级的伪变坡点。
- **`consist-kinematics.ts`**
  - 11 节刚体编组。每节车两个转向架落点的 3D 距离用 Newton 法解到正好 13.8 m。相邻车之间按刚性牵引杆约束解算（Illinois 法），直线上车心间距正好 20.0 m；曲线上按真实弦几何，内侧端角间隙自然收窄。
  - 每帧都从车头里程做绝对解算，不做积分，所以没有漂移，也没有历史误差。
  - 输出每节车的刚体位姿、最终位姿（`Matrix4`，车体局部轴 +X 前 / +Y 上 / +Z 右，与 V3 车模一致）、转向架相对车体的偏航角和车轮转角。
  - 倾角目标为 `atan(v²κ/g)`，用 `tanh` 软上限压到 ±2.06°，再经临界阻尼弹簧平滑；左转向左倾。
  - 加减速俯仰惯性用欠阻尼弹簧，制动时低头、牵引时抬头。
  - 3 谐波微震：车体浮沉（按时间）、钢轨接缝（25 m 空间周期）、转向架横摆（14 m 空间周期），幅值随车速线性增长。v = 0 时三项按位严格为 0，倾角和俯仰也会精确吸附到 0，最终位姿与刚体位姿完全一致。
- **`door-animation.ts`**
  - 16 扇门叶 `door_{L|R}{1..4}_{a|b}`，每扇的位置按 `x0 + strokeX·t·t·(3−2t)` 闭式计算，不做逐帧累加；中途反向时从当前进度精确接续。
  - `doorLeafRestsFromNodes` 直接读车模节点的闭合 X，可以吃下 10 号车的 −0.69 m 偏移。
  - `doorSyncAllowed` 只有在传入带 `sourceId` 的实测站门数据时才为 `true`；否则 `autoOpenAtStop` 拒绝开门。
- **`run-controller.ts`**
  - 站到站运行：起动 3.0 km/h/s，计划制动 2.8 km/h/s，常用制动上限 4.2 km/h/s，限速 90 km/h，牵引变化有 jerk 限制，以上都可配置。每个子步都按 `a = v²/2d` 重新规划制动，最后精确停在停车标上、速度精确为 0。
  - 固定 1/240 s 子步，结果与渲染帧率无关。
  - 驾驶室仪表流 `CabTelemetry`：速度 km/h、牵引/制动级位、制动力比与减速度、左右门状态、`doorSyncAllowed`、当前站、下一站和距离、剩余停站时间。制动力 kN 只在调用方提供编组质量时输出，不编造质量。

### 2.2 M2 · 六视角自由相机（`six-view-camera.ts`）

- 每次切换（模式、车厢、门位、左右侧）都从屏幕上的实际位姿出发，用临界阻尼弹簧混合（初速度为 0，无跳帧）。
- 滚轮无级调 FOV，限制在 [25°, 92°]。第一人称模式下滚轮直接调 FOV；两种环绕模式下滚轮调距离，按住 Ctrl/Alt 时调 FOV。
- ① `free_fly`：阻尼环绕、右键平移、WASD/QE 飞行、指数缩放；`flyTo` 沿抛物弧飞到任意枢纽，途中有用户输入就从当前状态接管；带离地下限。
- ② `chase_360`：围绕任一节车保持水平的 360° 环绕。用胶囊扫掠（中心加 4 条偏移射线）防穿模：遇障碍立即推近，离开后平滑推远；带离地下限。
- ③ `cab_look`：眼位为先头车局部 `(8.437, 2.631, −0.483)`。自由转头范围偏航 ±150°、俯仰 −55°～45°，跟随车体的倾角、俯仰和微震；`resetLook()` 一键回正。
- ④ `interior_roam`：`selectCar(1..11)` 切换车厢，在走廊里前后左右走动（夹在 ±8.6 m × ±0.45 m 内）；`sit('L'|'R')` 落座 `(−0.218, 2.297, ∓/±1.024)`，面朝对侧车窗；可以 360° 环顾；按走动键自动起身。
- ⑤ `door_window`：可选左右侧和 1–4 号门位，面朝车外。门中心可以用 `doorCentersFromLeaves` 从车模门叶节点导出。
- ⑥ `platform_walk`：
  - 第一人称 WASD 行走，只能走在 `GroundSampler` 有数据的地面上：站台面 `WalkableSurfaceSampler`，或者 `terrain.bin`（`createTerrainGroundSampler`，场景坐标经包原点映射到平面直角坐标）。没有数据的地方走不过去，不会退回平地板。
  - 台阶上限 0.45 m，下落上限 0.6 m，所以走不下站台边缘；墙体碰撞时会沿单轴滑动。
  - 进入 `socket_station_explorer` 半径时触发一次 `onEnterStationExplorer(stationId)`，离开到 1.5 倍半径之外后才重新触发。
- 碰撞器：解析 `BoxCollider`（OBB 平板法）、`Object3DCollider`（three.js Raycaster）和 `CompositeCollider`。起点在实体内部的射线会忽略该实体。
- 输入：`createCameraInputHandlers` 不依赖 DOM 库，直接接 `PointerEvent`/`WheelEvent`/`KeyboardEvent` 的结构子集。

### 2.3 M3 · 连续扫掠轨道与 `rail-v4` 阳光遮蔽

- **`track-corridor.ts`**
  - 截面沿任意平滑轨道连续扫掠：相邻站点共用顶点，纵向没有折痕；法线逐边解析；UV 以米计（v 为里程），用于世界尺度的 PBR 平铺。
  - 钢轨：1,067 mm 轨距的工字截面，近似 JIS 50N 比例。
  - 道砟床：带 1:1.8 边坡的 3D 截面。
  - 枕木和扣件：`InstancedMesh`，枕木 0.625 m 间距，每根 4 个扣件。
  - 高架：箱梁和双侧护栏，外加 24 m 间距的桥墩，桥墩落到地形高度上。高架段必须带 `sourceId`。
  - 接触网：接触线高 5.18 m，±0.2 m 之字拉出；承力索抛物线垂度；吊弦 5 m 间距；门架支柱和横梁。跨距 20–50 m，并按曲率自适应，保证弦线偏离线路不超过 0.25 m。
  - 每一层固定 1 个 Draw Call，不随长度增加：纯轨道 4 个，加接触网 8 个，再加高架 11 个。
  - 几何相对走廊原点构建，减小 Float32 误差。
  - 材质按槽位由调用方传入，缺槽直接抛 `MISSING_MATERIAL`，并提示对应的真拍 PBR 套（如 `gravel_ballast`）；有高架段但没有地形采样器时抛 `MISSING_GROUND`。不会用占位材质或平地兜底。
- **`sunlight-occlusion.ts`**
  - 每节车从两侧窗带和车顶共 15 个采样点向太阳方向投射射线，与雨棚、高架、下穿结构等 OBB 求交，得到遮挡比例。
  - 遮挡比例经临界阻尼平滑后写入 `uSunOcclusion[carIndex]`（`Float32Array(16)`）：0 为全日照，1 为无直射阳光。太阳低于地平线时为 1。
  - 判定按真实几何：同一个窄雨棚，正午阳光下全遮，19° 侧射阳光则会漏到棚下。
  - `trackSpanOccluders` 按里程区间沿曲线生成分段 OBB，相邻段略有重叠，避免接缝漏光。
  - `applyRailV4SunOcclusion` 给材质打 `onBeforeCompile` 补丁，把 three r187 `lights_fragment_begin` 中的每个 directional/sun 光乘以 `1 − uSunOcclusion[uRailV4CarIndex]`。所有车厢共用一个程序。chunk 结构变化或材质不受光照时抛显式错误。
- 源码扫描测试：`src/**` 中没有任何城市名、线路名、十进制经纬度或 EPSG 带号字面量；扫描器自带正反样例，防止空转。

## 3. Verification Results (Real Runs Only)

统一设置 `$env:TURBO_CACHE_DIR = 'E:\Workteree\SENKIRO\p35-3dv3-motion\.turbo\p35-3dv3-motion-cache'`。机器：Windows 11，Node 24.15.0，pnpm 10.33.0，Vitest 5.1.2。在代码 HEAD `efc6cba`（报告前一笔，包代码与 `b70bcc4` 相同）上按顺序实跑：

| 命令 | 退出码 | 摘要 |
|---|---|---|
| `pnpm check` | `0` | Biome 检查 1032 个文件，无修正；`turbo run typecheck` 23/23 成功（0 cached，7.96 s） |
| `pnpm --filter @senkiro/world-3d-motion test` | `0` | 7 个文件，64/64 通过（3.90 s） |
| `pnpm --filter @senkiro/world-3d-motion build` | `0` | `tsc -p tsconfig.build.json`，`dist/` 产出 `.js`、`.d.ts` 和 sourcemap |
| `pnpm build` | `0` | 23/23 成功（0 cached，38.0 s） |

- 64 项测试覆盖：
  - 高斯核权重；直线严格保持；2 m 均匀间距；90° 折角平滑后切向和曲率连续；R400 圆弧半径误差 < 1%；OSM 式抖动的曲率尖刺被抑制到 1/4 以下；环线回绕；抛物线竖曲线（中距 0.15 m、`y'' = ±1/3000`、坡度连续）。
  - 东京（IX 带 6677）、大阪（VI 带 6674）、札幌（XII 带 6680）三个内置城市走廊走同一条代码路径。
  - R160 S 曲线全程：转向架距离、牵引杆长度和车厢不重叠（SAT）；3000 帧后与全新解算按位一致；倾角上限与方向、俯仰方向、停车绝对静止。
  - 车门闭式公式与中途反向、`doorSyncAllowed` 门控；精确停车与仪表字段。
  - 六视角全部交互、切换无跳帧、防穿模推近与平滑推远、站台阻挡与回调。
  - 轨距 1.067 m（Float32 误差 < 0.1 mm）、Draw Call 数不随长度变化、接触网高度与拉出、高架桥墩、缺材质报错、三城走廊。
  - 阳光遮蔽的分车判定、平滑度、侧射阳光、着色器补丁。
- **未运行**：
  - 全仓 `pnpm test`：派单未列。本包测试已单独跑通；既有包的计时脆弱性见 foundation 报告 §3.3。
  - 本机 Chrome DevTools 硬件加速实机验收：本包是库，还没接进 `apps/web`（属于 W2-S1 总装），这一轮无法在浏览器里观察。

## 4. Contract Requests

- 契约包与根依赖：**无**。
- **请主控合入后重锁**：在 `integration/phase-3.5-3d` 上执行 `pnpm install --lockfile-only`，给新 importer `packages/world-3d-motion` 写入锁条目（只引用已有版本，不会新增外部包）。
- **给 W2-S1 总装的接口提示**：
  - 用 `ConsistKinematics.update(run.motion, dt)` 得到 `cars[i].matrix`，直接驱动 S4 的车模根节点。转向架节点用 `frontBogieYawRad`/`rearBogieYawRad`，车轮用 `wheelSpinRad`。
  - 门叶用 `TrainDoorDriver.sampleCar(i, t)` 的结果写回节点的 X。
  - `CabTelemetry` 供 `cab_mfd_left/right` 和 `saloon_lcd_left/right` 绘制。
  - 跟车相机的碰撞器只放静态世界（建筑、站台、高架），不要放被跟的列车本身。
  - 车门中心和站立眼高的默认值是 nominal，请用 S4 车模节点覆盖（`doorCentersFromLeaves`、`doorLeafRestsFromNodes`）。
  - 车厢材质（含玻璃和客室）调用 `applyRailV4SunOcclusion(material, createSunOcclusionUniforms(tracker), carIndex)`，每帧调用 `tracker.update(cars, sunDir, dt)`。
  - 高架段、站台雨棚和实测站门数据请从编译器或站台数据带出处传入，本包不臆造。
- **提醒 W1-S2 渲染**：轨道层的材质槽建议绑定 `ballast → gravel_ballast`、`viaduct_concrete → wall_concrete`、`catenary_steel → metal_plate_brushed`（见 `TRACK_MATERIAL_ASSET_HINTS`）。本包不加载贴图。

## 5. Open-Source & Honesty Self-Check

- [x] 没有提交 API key、token、`.env` 或 `data/raw/`。
- [x] 没有编造站点、时刻或站门事实：
  - 无实测站门数据时 `doorSyncAllowed` 恒为 `false`，`autoOpenAtStop` 拒绝开门。
  - 高架段必须带 `sourceId`。
  - 只有调用方传入有出处的 `cantRadAt` 时才铺设轨道超高；车体 ±2.06° 倾角属于动态视觉效果，与轨道超高分开处理。
  - 不编造编组质量，没有质量就不输出制动力 kN。
- [x] 没有程序噪点、占位材质或平地兜底：缺材质、缺地形或车模节点不全时一律抛带 `code` 的显式错误；`platform_walk` 不能走到没有地面数据的地方。
- [x] 以下默认值都在源码注释里标为 nominal，可以覆盖，不作为实测事实：门中心 `[−7.2, −2.4, 2.4, 7.2]`、单扇门行程 0.65 m（1,300 mm 对开门）、站立眼高 2.75 m、枕木 0.625 m 间距、钢轨近似 50N 比例、接触网系统高度 0.96 m、门架偏距 3.2 m、起动和制动率。
- [x] 测试中用到的城市数据只来自 `@senkiro/city-3d-core` 内置包里有出处的站点锚点；门位、站台等其他夹具都是合成数据，并已注明。

## 6. Resume Instructions

不适用（`READY_FOR_MERGE`）。只想复核时，在工作树里设置上面的 `TURBO_CACHE_DIR`，再依次跑 §3 的 4 条命令。
