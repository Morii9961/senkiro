# Dispatch Report — P3.5-3D-V2-W1-S3（自由 3D 相机 + 山手/中央多车运行 + 足迹夜景光带）

- **Status**: `READY_FOR_MERGE`（不合并、不推送，交主控核验）
- **Branch**: `feat/p35-3dv2-camera-sim`（Base：`integration/phase-3.5-3d`）
- **Worktree**: `E:\Workteree\SENKIRO\p35-3dv2-camera-sim`
- **Base Commit**: `03e98a42e52265239a3b6ddab5cfa3e7aa3ec579`（开工时干净）
- **Head Commit**: 代码最后一笔 `861ebdfe6d59fafed21ea8e2159d91d80568f7b4`；随后仅提交本报告，最终 HEAD 以回交消息为准
- **Model Used**: Claude Opus 5.5（`claude-opus-5-5`，会话系统信息确认）

| 提交 | 内容 | 共同作者行 |
| --- | --- | --- |
| `9373ef2a066157febac579c766c871f44193f099` | M1：折线尖刺清洗、走廊构建、运行钟、多车调度、站台状态机（`rail-3d-core/v2`） | 仅 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` |
| `a548251f6988344f3e15234fddb67ccb2cbdf9fb` | M2：自由相机、多编组场景驱动、点击跟车、站台广播（`rail-3d-scene/v2-camera-sim`） | 同上 |
| `eea340506bac50a38b4585eb75d80d1710e05373` | M3：`FootprintNightGlowLayer` 足迹夜景光带 | 同上 |
| `861ebdfe6d59fafed21ea8e2159d91d80568f7b4` | 仅注释：说明 `apex_removed` 的两种来源 | 同上 |

每笔提交后均用 `git log -1 --format='%(trailers)'` 核对，只有上表一行。

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- `git diff --name-only 03e98a42e52265239a3b6ddab5cfa3e7aa3ec579...HEAD`（含本报告共 21 个）：
  - `docs/dispatch/reports/p35-3dv2-camera-sim.md`
  - `packages/rail-3d-core/package.json`（仅新增 `./v2` 子路径导出）
  - `packages/rail-3d-core/src/v2/corridor-builder.ts`
  - `packages/rail-3d-core/src/v2/index.ts`
  - `packages/rail-3d-core/src/v2/multi-train-scheduler.ts`
  - `packages/rail-3d-core/src/v2/polyline-cleanup.ts`
  - `packages/rail-3d-core/src/v2/sim-clock.ts`
  - `packages/rail-3d-core/src/v2/station-live-board.ts`
  - `packages/rail-3d-core/src/v2/tokyo-corridor-plans.ts`
  - `packages/rail-3d-core/tests/v2-w1-s3-corridor-cleanup.test.ts`
  - `packages/rail-3d-core/tests/v2-w1-s3-multi-train-board.test.ts`
  - `packages/rail-3d-scene/package.json`（仅新增 `./v2-camera-sim` 子路径导出，无新依赖）
  - `packages/rail-3d-scene/src/camera/free-camera-rig.ts`
  - `packages/rail-3d-scene/src/footprint/footprint-night-glow-layer.ts`
  - `packages/rail-3d-scene/src/sim/multi-train-scene-driver.ts`
  - `packages/rail-3d-scene/src/sim/station-board-broadcaster.ts`
  - `packages/rail-3d-scene/src/sim/train-picker.ts`
  - `packages/rail-3d-scene/src/sim/v2-camera-sim.ts`（`./v2-camera-sim` 入口）
  - `packages/rail-3d-scene/tests/v2-w1-s3-footprint-glow.test.ts`
  - `packages/rail-3d-scene/tests/v2-w1-s3-free-camera.test.ts`
  - `packages/rail-3d-scene/tests/v2-w1-s3-multi-train-follow.test.ts`
- 未改：`rail-3d-core/src/index.ts`、`rail-3d-scene/src/{engine,index}.ts`、`camera/camera-rig.ts`、`plateau/`、`terrain/`、`postfx/`、`rail-3d-assets/`、`apps/web/`、`pnpm-lock.yaml`、根配置。零新增外部依赖。
- 未触碰 `E:\SENKIRO`、`integration-phase-3.5` 或任何 Astra 先行树。`TURBO_CACHE_DIR` 全程设为 `E:\Workteree\SENKIRO\p35-3dv2-camera-sim\.turbo\p35-3dv2-camera-sim-cache`（`.turbo` 已被忽略，未入库）。

## 2. Milestones Completed

- [x] **开工核对**：`$ErrorActionPreference='Stop'`，路径、分支、干净状态、HEAD = 基线均核对一致；通读派单书、`3d-v2/README.md`（§1.5）、`HANDOFF_PROTOCOL.md` 与 `v2-hero-anchors-and-corridors.json`；`pnpm install --frozen-lockfile` 退出 0，锁文件无变化。
- [x] **M1 · `@senkiro/rail-3d-core/v2`**
  - `removeFoldSpikes`：纯函数、只删不增顶点；反复删除转角最大且 ≥150° 的顶点（同值取最小下标，结果确定），相邻重合点（<5 cm）合并；开放折线端点不删。
  - `buildCleanedCorridor`：按计划逐段读取仓内 `TrackSegment`，由起讫站 id 自行推导遍历方向并与审计 `traversal` 比对（不一致即抛错）；在 `TOKYO_CORRIDOR_FRAME` 局部米制坐标下拼接、清洗；站点一律用**沿轨垂足投影**定位，并返回标记点到投影点的偏差 `markerGapM`；`Float64Array` 弧长，环线取模采样。
  - 审计的 10 处尖刺（7 个区间）全部识别并处置，清洗后最大相邻转角：山手环 180°→**52.0°**（日暮里接合处真实弯道），中央快速 180°→**43.7°**。

    | 区间（行进方向） | 顶点（遍历/存储下标） | 原转角 | 处置 |
    | --- | --- | --- | --- |
    | 五反田→目黒 | t1/s1 | 180° | 顶点已移除 |
    | 五反田→目黒 | t17/s17 | 180° | 顶点已移除 |
    | 渋谷→原宿 | t1/s1 | 180° | 顶点已移除 |
    | 渋谷→原宿 | t16/s16 | 180° | 顶点已移除 |
    | 代々木→新宿（中央线共用） | t8/s8 | 169° | 顶点已移除（新宿北约 198 m） |
    | 新大久保→高田馬場 | t10/s10 | 180° | 顶点已移除 |
    | 代々木→四ツ谷（中央线） | t34/s1 | 180° | 顶点已移除 |
    | 神田→東京（东北/中央共用） | t6/s1 | 179.9° | 顶点已移除 |
    | 新橋→品川（东海道） | t1/s1 | 163.2° | 顶点在真实轨上，回折邻点删除后剩 29.2° |
    | 新橋→品川（东海道） | t54/s54 | 168.9° | 顶点已移除 |

    山手环共删 14 个顶点（区间内尖刺 5、站标记接合点 5、尖刺删除后暴露的次生回折 4），另有重合点合并；中央快速删 4 个。站标记被删后的垂足偏差：品川 90.7 m、新橋 23.6 m、新宿 9.1 m，其余为 0。
  - `YAMANOTE_LOOP_PLAN`：西半环 16 个注册区间 + 借东北/东海道线的东半周 7 个区间，闭环 34,095.0 m、23 站。诚实元数据：`missingStationsCount: 7`（御徒町/鶯谷/西日暮里/高輪ゲートウェイ/田町/浜松町/有楽町）、`straightChordLegCount: 3`（日暮里→上野、上野→秋葉原、東京→新橋，测试逐一核实仓内这三段确为 2 顶点）、6 处站码口径不一致、`railTopElevationM: null`、`elevationKind: 'schematic_derived'`、`doorSyncAllowed: false`。未补任何缺失站，列车在其位置不停车。
  - `CHUO_RAPID_CORE_PLAN`：新宿→代々木→四ツ谷→御茶ノ水→神田→東京，10,332.0 m；代々木仅为几何过渡点（`serviceStops: false`）。`TOKAIDO_SHINKANSEN_VISTA_PLAN`：仓内东海道新干线 東京↔品川 段作 N700S 远景示意，标注"未经折线审计"，其自身 1 处 180° 尖刺同样被清除。
  - `TOKYO_HUB_FLY_TO_ANCHORS`：8 大枢纽逐字取自审计 JSON，测试逐项比对并用 `wgs84ToZone9` 复算。
  - 运行钟 `SimClock`：倍速（0–600）、暂停、拖动时刻，场景秒数同时驱动列车与站钟走针（`clockHandAngles` 连续角度）。
  - `createFrequencyService` / `createMultiTrainSchedule`：梯形（短区间三角形）加减速闭式解，等间隔发车；默认车队 = 山手外回り/内回り各 12 列 E235-0（11 辆、220 m，来源 `e235-dimensions.json`）+ 中央快速 4 列 E233-0（`vehicleSeriesId: null`，仓内无该车型实体，长度示意）+ 1 列 N700S 远景（`sk:vehicle:jp:shinkansen-n700s`，长度示意）。全部 `scheduleMode: 'frequency_simulation'`，运动参数标为仿真假设。
  - `computeStationLiveBoard` → `StationLiveBoardSnapshot`：下一/次班 ETA 与距离、进站 `<250 m` 闪烁（1 s 周期）、`停車中` 剩余秒数、出発時機表示器（`off/counting/lit`）、出发信号机 `red/green`（发车前 10 s 转绿，尾部出清 +20 m 后回红）、车掌复示器（`off/stop/proceed`）、日英 5 s 轮播、站钟走针、`doorSyncAllowed: false`。英雄站台：新宿 14 番线 = 山手线内回り（证据 `shinjuku-anchor-control-points.json#stationPlatformChecks.shinjukuTrack14`）；渋谷山手线内/外回り站台番线仓内无证据，`trackNumber: null`。
- [x] **M2 · `@senkiro/rail-3d-scene/v2-camera-sim`**
  - `FreeCameraRig`：
    - `sandbox_orbit`：左键阻尼旋转、右键/Shift+左键/双指地平面平移、滚轮/捏合对数阻尼缩放（8–40,000 m）、倾角限定 12°–85° 且 `setTilt` 平滑过渡、`swoop()` 低空斜俯冲；地形防穿地回调签名 `(eastM, northM) => number`（EPSG:6677），相机最低离地 1.5 m；`flyToHub` 平滑飞跃 8 大枢纽（easeInOutCubic，1.6 s），用户输入可打断；`followTrain` 平滑锁定移动列车，跟车中旋转/推拉保持锁定，平移即解除，列车消失自动解除。
    - `diorama_free`：前望/车窗/站台/街口/鸟瞰 5 个快捷机位（`createDioramaShots` 提供示意默认值，景箱可传入精确机位）；`look` 控制下人眼高度 360° 转头（眼点不动）、滚轮沿视线推拉；`orbit` 机位自由环绕；`reset()` 回当前机位。
    - `prefers-reduced-motion`：飞跃与机位切换改为瞬时跳转，阻尼直接收敛；`prefersReducedMotion(matchMedia)` 读取系统偏好。
    - `bindFreeCameraControls`：7 个监听（pointerdown/move/up/cancel、wheel、contextmenu、keydown）；WASD/方向键微移、Q/E 旋转、R/F 俯仰、+/- 推拉、Esc 取消、Home/H 复位、1–8 飞枢纽；点击（≤5 px）回调 NDC；可选经 `GpuResourceRegistry.trackDomListener` 登记；`dispose()` 幂等且零残留。
  - `MultiTrainSceneDriver`：每个服务一对 `InstancedMesh`（车体 + 线路色带），按前后转向架弦线定姿，开放线端外推防挤压；示意体量，非 Blender 车队；独立 `GpuResourceRegistry`，`dispose()` 归零。
  - `pickTrainAt` / `pickAndFollowTrain`：射线拾取实例化车体并锁定跟车。
  - `StationBoardBroadcaster`：按站台或 `'*'` 订阅，仅在状态变化时推送（`sameBoardState`），`latest()` 供逐帧读取走针。
- [x] **M3 · `FootprintNightGlowLayer`**
  - 入参为与 `@senkiro/contracts` `RideSegment` 同形的纯数据行（或 `{segmentId, rideCount}` 汇总），不引入 SQLite/WASM；按不同 `rideId` 计次，4 档亮度（1 / 2–4 / 5–9 / ≥10 次）。
  - 沿清洗后轨道生成带状网格（默认宽 14 m、离轨 1.2 m、10 m 采样），`aEdge` 软边衰减；`ShaderMaterial` 加性混合、`toneMapped: false`、`depthWrite: false`，`uNightGlowGain` 随太阳高度角平滑变化（≥10° 为 0.12，≤−6° 为 3.2）：夜间峰值亮度高于 Bloom 门限 1.0，正午低于门限；`setFromSolar` 直接吃 `SolarEphemerisResult`。
  - 同一区间出现在两条走廊（如代々木–新宿）只画一次；未被清洗走廊覆盖的区间进 `unmapped` 并保持暗态。
  - 动态差量更新：改档就地写 `aIntensity`，删段即 `untrackAndDisposeGeometry`；10 轮创建→更新→销毁后计数全零，几何与材质 `dispose` 事件逐一触发。

## 3. Verification Results (Real Runs Only)

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `pnpm install --frozen-lockfile` | 0 | 复用 207 个包，锁文件无变化 |
| `pnpm --filter @senkiro/rail-3d-core exec vitest run tests/v2-w1-s3-*.test.ts`（开发中） | 0 | 2 文件 27/27 |
| `pnpm --filter @senkiro/rail-3d-scene exec vitest run tests/v2-w1-s3-*.test.ts`（开发中） | 0 | 3 文件 25/25（首跑 1 例因测试预期写错失败，已改为独立构造"相机低于地形"用例后通过） |
| `pnpm check`（于 `eea3405`） | 0 | Biome 911 个文件无告警；typecheck 20/20 |
| `pnpm --filter @senkiro/rail-3d-core test`（于 `eea3405`） | 0 | 7 文件 51/51 |
| `pnpm --filter @senkiro/rail-3d-scene test`（于 `eea3405`） | 0 | 8 文件 53/53 |
| `pnpm build`（于 `eea3405`） | 0 | 20/20 |
| 注释提交后 `biome check packages/rail-3d-core`、core `typecheck`、core `test` | 各 0 | 51/51 |
| 报告提交前在最终代码上复跑（见 §3.1） | 各 0 | 见下 |

### 3.1 最终复跑（HEAD `861ebdfe6d59fafed21ea8e2159d91d80568f7b4`，独立 `TURBO_CACHE_DIR`）

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `pnpm check` | 0 | Biome 911 个文件无告警；typecheck 20/20（14 项命中本树独立缓存） |
| `pnpm --filter @senkiro/rail-3d-core test` | 0 | 7 文件 51/51（其中本单 2 文件 27 例） |
| `pnpm --filter @senkiro/rail-3d-scene test` | 0 | 8 文件 53/53（其中本单 3 文件 25 例） |
| `pnpm build` | 0 | 20/20（14 项命中本树独立缓存） |

## 4. Contract Requests (if any)

不阻塞本单，均未擅改，仅供主控统一决策：

1. `GpuResourceRegistry` 只有 `trackMaterial`，没有对应的 `untrackAndDisposeMaterial`。为保证 `dispose()` 归零，三个新模块各自持有独立的 `GpuResourceRegistry` 并通过 `getGpuCounts()` 暴露计数。若希望共用引擎注册表，需在 `gpu/lifecycle.ts`（非本单写区）补该方法。
2. `@senkiro/contracts` 中没有 `VisitedSegment` 类型（只有 `RideSegment` 与 `VisitedStation`）。光带层接受 `RideSegment` 同形行，另在本包定义 `VisitedSegmentTally`；若要统一，可在契约层补正式类型。
3. 仓内 `rolling-stock` 无 E233-0 车型实体 id，故中央快速服务 `vehicleSeriesId: null`、仅保留标签 `E233-0`。

## 5. Open-Source & Honesty Self-Check

- [x] 无 API key、token、`.env` 或 `data/raw/` 入库。
- [x] 无编造的站点、番线、时刻或票价：缺失 7 站保持缺失；3 段直线弦如实标注；涩谷番线 `null`；所有 `railTopElevationM` 为 `null`，高程标 `schematic_derived`；`doorSyncAllowed` 恒为 `false`。
- [x] 合成数据显式防护：运行全部 `frequency_simulation`，单圈时长由仿真参数推得（山手 45.0 min、间隔 3.75 min；中央快速往返 24.5 min），**未按实际运行时间标定**（实际山手一周约 1 小时），也未声称官方时刻。
- [x] 车长：E235-0 来自仓内证据；E233-0（10×20 m）与 N700S（16×25 m）注明为示意。

## 6. 未测边界

- 全部为 Node 环境离线单测：未在真实浏览器 / WebGL2 中渲染，光带 GLSL 未经实际编译，未做 60 fps 录屏或截图核看（V2 铁律 #4 需后续实机核看）。
- 未接入 `engine.ts` 或 `apps/web`（本单禁改），因此无 E2E，`bundle.spec.ts` 入口体积守卫未跑；新代码只经新子路径导出，web 入口未引用。
- 事件绑定以模拟 EventTarget 测试：真实指针捕获、触屏双指、wheel 被动监听默认值、焦点管理未在浏览器中验证。
- 枢纽坐标为站标记点而非站台中心；地形回调未接 GSI DEM（属 W1-S1），测试用常数地形。
- 东半周借用东北/东海道线几何，3 段直线弦仍为直线；品川站标记点距清洗后中心线 90.7 m。
- 测试通过相对路径只读引用 `packages/data-kansai` 生成数据与 `docs/3d-research` JSON（沿用既有测试读 docs JSON 的做法），未把 `data-kansai` 加为包依赖；运行时由调用方传入 `TrackSegment`/`Station`。
- 未跑全仓 `pnpm test`，只跑派单书指定的两包测试；`pnpm check` 的 typecheck 覆盖全仓。

## 7. Resume Instructions

不适用（`READY_FOR_MERGE`）。下游接线提示：W1-S2 ATOS / W2 站台微件订阅 `StationBoardBroadcaster`；W3-S1 控制舱用 `bindFreeCameraControls` + `FreeCameraRig` 并注入 W1-S1 的地形采样器，足迹数据由 `@senkiro/journey-store` 读出 `RideSegment` 后传入 `FootprintNightGlowLayer.setRides`。
