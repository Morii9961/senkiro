# 派单书 · P3.5-3D-V2-W1-S3（自由 3D 轨道/环顾相机 + 山手/中央多车运行内核 + SQLite 足迹夜景发光带）

- **单号**：`P3.5-3D-V2-W1-S3`
- **所属波次**：SENKIRO 3D v2 · Wave 1（真东京 3D 引擎核心三路并行 · 路 ③）
- **指定执行模型**：**Claude Opus 5.5**
- **署名行（唯一允许，正文后空一行）**：
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
- **Base Branch**：`integration/phase-3.5-3d`（已含 Wave 6 封板功能线、`V2-W0-S1` 折线审计清单与 `V2-W0-S2` 双线合流）
- **Target Branch / Worktree**：`feat/p35-3dv2-camera-sim` · `E:\Workteree\SENKIRO\p35-3dv2-camera-sim`
- **交接报告**：`docs/dispatch/reports/p35-3dv2-camera-sim.md`

---

## 1. 目标与核心铁律

落实 3D v2 视觉铁律 #3（**视角全面解放**）与 §1.5（**站台微件运行状态机真驱动**），同时打通 SENKIRO 最独特的产品灵魂——**你的本地 SQLite 实乘足迹在东京都心 3D 夜景沙盘上实时发光**：

1. **全面解放的自由 3D 轨道与自由环顾相机（`packages/rail-3d-scene/src/camera/free-camera-rig.ts`）**：
   - 彻底打破 v1 锁死视角，支持两套无缝切换的相机控制模式：
     - **宏观东京沙盘自由轨道模式（`sandbox_orbit`）**：完整鼠标左键旋转、右键/双指平移、滚轮阻尼缩放、低空斜俯冲（支持倾角平滑过渡至 12°–85°）、地形高度防穿地回调（`sampleGroundElevationTpM?: (eastM, northM) => number`）、**一键平滑飞跃东京 8 大核心枢纽**（新宿/涩谷/东京/秋叶原/上野/池袋/原宿/品川，坐标直接消费 `v2-hero-anchors-and-corridors.json`），以及**点击/选中任意运行中列车平滑跟车**（跟车时仍允许用户鼠标 360° 环绕列车与推拉缩放，拖离即自动解除锁定）；
     - **近景英雄景箱自由环顾模式（`diorama_free`）**：保留快捷机位（前望 / 车窗 / 站台 / 街口 / 鸟瞰）一键复位，同时**全面解锁鼠标自由环绕、站台人眼高度 360° 自由转头与滚轮推拉**（不再强制锁死相机矩阵）。
   - 严格遵循无障碍与性能约束：`prefers-reduced-motion` 下飞跃切换改为瞬时跳转；支持键盘方向键/`WASD`微移与 `Esc`/复位键；完全基于 Three.js 数学实现（零 DOM 强绑定测试夹具，可纯单元测试，同时提供标准指针/滚轮/键盘事件绑定器及 `dispose()` 零泄漏清理）。
2. **清理折线尖刺后的山手线环路 + 中央快速线多车同步运行内核（`packages/rail-3d-core/src/v2/**` + `packages/rail-3d-scene/src/sim/**`）**：
   - **严格按 `V2-W0-S1` 实测审计结果诚实建模（绝不凭空编造未核实站点）**：
     - 消费 `docs/3d-research/v2-hero-anchors-and-corridors.json` 的 `corridorAudit.cleanupChecklistForV2W1S3`，编写纯函数折线清洗器，彻底剔除 7 个区间共 **10 处 163°–180° 折返尖刺**（含新宿北 198 m 的 169° 尖刺、五反田→目黒、渋谷→原宿、新大久保→高田馬場、四ツ谷→代々木、東京→神田、新橋→品川），改为沿轨垂足投影定位站点；
     - 明确区分并标示几何数据性质：山手线西半环 16 区间（品川→田端）+ 东半周东北/东海道拼接区间组成连续可运行闭环，同时在元数据中诚实标记 `missingStationsCount: 7`（御徒町/鶯谷/西日暮里/高輪ゲートウェイ/田町/浜松町/有楽町）与 3 段 2 顶点直线弦（日暮里→上野、上野→秋叶原、东京→新桥），严禁谎称“30 站全实测”；
     - 中央快速线同步接入新宿↔东京核心运行段；
     - 全部 `railTopElevationM` 未知处维持 `null`（运行演示高程显式标记 `elevationKind: 'schematic_derived'`，绝不冒充实测轨顶）；所有门同步维持 `doorSyncAllowed: false`。
   - **多列车同步调度器 & 站台动态运行状态机（为 §1.5 站台活微件供数）**：
     - 支持山手线内环/外环多编组（E235-000）+ 中央快速线（E233-0）+ 远景新干线示意（N700S）按可定位运行钟（支持倍速/暂停/拖动时刻）同步沿清理后双精度弧长平滑运行；
     - 为新宿 14 番线、涩谷山手线站台等英雄节点实时输出 **`StationLiveBoardSnapshot`**（含下一班/次班列车距站距离、进站接近 `< 250 m` 闪烁状态、`停車中` 倒计时秒数、`出発時機表示器` 状态、出发信号机 `red | green` 灯色与车掌复示器状态、当前连续场景时刻走针角度，显式标注 `scheduleMode: 'frequency_simulation'`），直接驱动 `W1-S2` 的 ATOS LED 点阵屏与 `W2-S1/S2/S3` 站台活微件！
3. **本地 SQLite 足迹 → 3D 东京夜景发光光带内核（`packages/rail-3d-scene/src/footprint/**`）**：
   - 接收标准化已实乘区间集合（直接兼容 `@senkiro/journey-store` / `@senkiro/contracts` 的 `VisitedSegment` / `RideSegment` ID，**绝不把 SQLite WASM 耦合进 `rail-3d-scene`**，保持纯数据结构入参）；
   - 将用户已实乘的东京线路区间沿清洗后的 3D 轨道生成带宽度与柔和边缘衰减的**夜景发光光带几何 + HDR 自发光材质**（支持按乘坐频次分级亮度、`uNightGlowGain` 随太阳高度角自动在蓝调/夜景亮起并在正午收敛），未实乘区间保持暗态，实现“乘过哪条东京线，哪条就在 3D 东京夜景中为你点亮”的核心体验；
   - 完整接入 `GpuResourceRegistry`，动态增删足迹与 10× 销毁零显存泄漏。

### 严格隔离边界（与 `W1-S1` / `W1-S2` 并行零冲突）
- **严禁修改** `packages/rail-3d-core/src/index.ts`（或在新建子入口 `./v2` 导出）、`packages/rail-3d-scene/src/engine.ts`、`packages/rail-3d-scene/src/index.ts`、`packages/rail-3d-scene/src/camera/camera-rig.ts`（保留 v1 兼容）、`packages/rail-3d-scene/src/{plateau,terrain,postfx}/**`、`packages/rail-3d-assets/**`、`apps/web/**`；
- **严禁新增外部 npm 依赖**（纯 TypeScript + 既有 `three@0.187.0` + `@senkiro/contracts` + `@senkiro/rail-3d-core`）；
- **严禁**改动 `E:\SENKIRO` 或 7 棵未合入的 Astra 先行树；不合并、不推送。

---

## 2. `ownedPaths`（独占写区）

- `packages/rail-3d-core/src/v2/**`（新建：折线尖刺清洗器、山手闭环/中央线多车双精度轨迹内核、站台动态运行状态机 `StationLiveBoardSnapshot`）
- `packages/rail-3d-core/tests/v2-w1-s3-*.test.ts`（新建：10 处 163°–180° 折返尖刺清零断言、站点投影精度、缺 7 站诚实元数据、多车运行钟与进站/信号状态机单测）
- `packages/rail-3d-core/package.json`（仅允许新增 `./v2` subpath export）
- `packages/rail-3d-scene/src/camera/free-camera-rig.ts`（新建：自由轨道 + 景箱自由环顾 + 8 枢纽飞跃 + 列车跟车 + 防穿地）
- `packages/rail-3d-scene/src/sim/**`（新建：多编组 3D 列车运行驱动、点击拾取跟车目标、`StationLiveBoardSnapshot` 广播适配器）
- `packages/rail-3d-scene/src/footprint/**`（新建：实乘区间 → 3D 夜景发光光带网格与 HDR 材质控制器）
- `packages/rail-3d-scene/tests/v2-w1-s3-*.test.ts`（新建：自由相机交互/防穿地/reduced-motion/8 枢纽飞跃、多车运行与点击跟车、足迹发光带动态更新与 10× 回收归零单测）
- `packages/rail-3d-scene/package.json`（仅允许新增 `./v2-camera-sim` subpath export；不加外部依赖）
- `docs/dispatch/reports/p35-3dv2-camera-sim.md`（标准交接报告）

---

## 3. 原子里程碑（M1 / M2 / M3）

- **M1 · 折线尖刺清洗、多车运行内核与站台实时运行状态机（`rail-3d-core/src/v2`）**：
  - 针对 `v2-hero-anchors-and-corridors.json` 记录的 7 区间 10 处折返尖刺编写确定性清洗算法并验证清洗后全环最大相邻转角远离 160°+ 异常折返；
  - 实现山手内外环 + 中央线多车运行调度与 `StationLiveBoardSnapshot` 状态输出（含接近 `< 250 m` 闪烁、出发信号红/绿切换与连续走针角度）。
- **M2 · 自由 3D 轨道 / 环顾相机、8 枢纽飞跃与列车跟车（`free-camera-rig.ts` + `sim/`）**：
  - 实现完整阻尼自由轨道、景箱自由环顾、地形防穿地、8 枢纽飞跃动画、`prefers-reduced-motion` 支持与点击列车平滑跟车。
- **M3 · 足迹夜景发光光带、全量单测与交接**：
  - 实现 `FootprintNightGlowLayer`（按已实乘区间与频次分级点亮，自动响应太阳高度角与 HDR Bloom 门限，10× `dispose()` 归零）；
  - 跑通 `pnpm check`、`pnpm --filter @senkiro/rail-3d-core test`、`pnpm --filter @senkiro/rail-3d-scene test`、`pnpm build`；提交报告 `docs/dispatch/reports/p35-3dv2-camera-sim.md` 并回交 `READY_FOR_MERGE`。
