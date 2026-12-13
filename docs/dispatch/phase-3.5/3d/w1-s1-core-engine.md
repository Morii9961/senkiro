# P3.5-3D-W1-S1 · 3D 共享契约、双精度空间框架与轨道运动/时钟纯引擎

| 正式单号 | 波次 | 执行模型 | 工作树 / 分支 | 放行前提 |
|---|---|---|---|---|
| `P3.5-3D-W1-S1` | Wave 1（核心基座） | **Codex GPT-6.2 Sol** | `E:\Workteree\SENKIRO\p35-3d-core` / `feat/p35-3d-core` | **已放行（2026-12-13，Wave 0 全部 3 单已合入）** |

**来由**　[技术预研](technical-research.md) §3.2、§5.3–§5.4、§9（原型 P）、§10.1 要求把空间参考框架、方向物理轨编译与校验、刚体转向架弦长姿态、门位/站台匹配及可定位模拟时钟沉淀为纯 TypeScript 无 DOM 引擎，确保 30/60/120 Hz 一致性、拒绝 169°/180° 异常拓扑，并严防渲染状态反写领域事实。

**要做的事（M1 / M2 / M3 原子里程碑）**
- **M1 · 最小 3D 共享契约与双精度坐标框架**
  1. 在 `packages/contracts/src/scene3d.ts` 新增零破坏扩展（不改动现有 v1.2 业务字段），定义：空间参考框架 `SpatialFrameSpec`、物理方向轨 `PhysicalTrack`、停车锚点 `StoppingAnchor`（含 `stationId`/`complexId`/`levelId`/`placeId`/`trackNumber`/`stopRefType`/`openingSide`/`doorAlignmentStatus`）、3D 运行对象 `RailRunSnapshot`（`runId`、显式诚实标签 `demo_synthetic` / `timetable_estimated` / `live_interpolated`）、只读场景覆盖清单 `CorridorCoverageEntry`、返回快照 `AtlasReturnSnapshot`，并在 `app-search-params.ts` 中以兼容方式增补经 W0 裁定的可选场景查询参数。
  2. 新建 `packages/rail-3d-core`（零 Three.js、零 DOM 依赖，仅依赖 `@senkiro/contracts` / `zod`）：实现双精度投影与高程换算（`WGS84 ↔ JGD IX ↔ Local Metric X-East Y-Up Z-South`，含 `H = h - N` 防重扣校验、8 km 换原点支持、tile-local Float32 量化与反解），单测验证往返数值误差 `≤ 0.01 m`、跨块共边 `≤ 0.02 m`。
- **M2 · 方向轨迹编译、拓扑守卫与逐车刚体姿态**
  1. 实现方向轨迹规范化器：去重、识别并拒绝折返（如代代木 169°、新宿—中野 177° 及 180° 人工反例夹具）、跨区断边检查、硬控制点锁定（站台/桥头/隧道口不被平滑移位）、重新积算单调弧长 `s` 并与营业里程分离存储。
  2. 实现逐车刚体姿态解算：按 `W0-S3` 的真实车型转向架中心距（禁止硬编码泛用 `0.348×L`）求弦计算偏航/俯仰，结合可核验超高（缺省为 0、不虚构倾角）输出每节车体位姿、端部外扫与中段内切净空、联结器间隙及车尾余量。
  3. 实现停车与门位独立校核器：将逐车门中心投影到真实站台边缘，并与独立站台门表逐一比对；门侧未知、门表缺失或对齐超差（纵向 `> 0.30 m` 或门中心差 `> 0.15 m`）时输出 `doorSyncAllowed: false`（按 `D3D-1` 自动禁用同步开门特写）。
- **M3 · 可定位运行时钟与站内锚点映射校验**
  1. 实现可定位分段单调 `s(t)` 运行时钟（含停车零速平台段、门相位时间窗、检查点 seek、暂停、后台冻结、减弱动效支持；若需积分则用固定整数 tick + 余量插值），单测验证 30 / 60 / 120 Hz、抖动、暂停、跳时在同一 `t` 的 `s` 差 `≤ 0.01 m`；日照时钟完全解耦。
  2. 实现世界坐标 ↔ `shinjuku.ts` 站内示意图的锚点映射与残差校验器（读入 `W0-S2` 的 `shinjuku-anchor-control-points.json`），支持 `14` 番线与 `13` 番线分离、出口锚点校验及「仅已核实 `stepFree` 才标记无障碍」守卫。

**ownedPaths**
- `packages/rail-3d-core/**`
- `packages/contracts/src/scene3d.ts`、`packages/contracts/src/index.ts`（仅追加导出）、`packages/contracts/src/app-search-params.ts`（仅追加经裁定可选字段）、`packages/contracts/tests/scene3d.test.ts`
- 报告：`docs/dispatch/reports/p35-3d-core.md`

**验收**
- 根目录 `pnpm check`、`pnpm --filter @senkiro/contracts test`、`pnpm --filter @senkiro/rail-3d-core test`、`pnpm build` 退出 0。
- 单测必须覆盖：投影往返 `≤ 0.01 m`、169°/180° 异常轨迹拒绝、30/60/120 Hz + seek `Δs ≤ 0.01 m`、缺门表/错门侧禁开门、13/14 番线不串、楼梯不误标无障碍。

## Wave 0 裁定细项（总控 2026-12-13 冻结，本单必须严格落实）

1. **`Q1`（空间框架与防重扣）**：水平工程基准为日本平面直角坐标 IX 系（`EPSG:6677`，双精度 Krüger 5 阶正反算，验证误差 `≤ 0.01 m`）；唯一渲染高度为 Tokyo Peil（TP）正高 `H`；`SpatialFrameSpec` 必须含 `heightKind: 'ellipsoidal_h' | 'orthometric_tp' | 'unknown'` 与 `geoidModelApplied`（支持 `GSIGEO2011` 默认与 `JPGEO2024` 切换枚举），对 `orthometric_tp` 二次扣减 `N` 必须抛错断言。
2. **`D3D-1` 与拓扑硬拒绝判据（据 `W0-S2`）**：
   - 相邻点 `< 0.10 m` 去重（不跳硬控制点）；非折返段转角 `> 45°/60°` 硬拒 `TOPOLOGY_HAIRPIN_REVERSAL`（覆盖 169.01°/173.25°/177.44°/180° 夹具）；越站退回 `> 5.0 m` 报 `STATION_OVERSHOOT_BACKTRACK`；弧长/营业里程差 `> 25%` 报 `ARC_OPERATING_KM_DIVERGENCE`；禁止将 `kanto-segments-1.ts:379` 末段 `rev[11]→rev[12]`（166.3° 东偏站中心）当 14 番线切向。
   - 走廊 9 点 `CP-01..CP-09` 全部 `railTopElevationM: null`，仅允许基于 `ground_dem`/`road_surface` 输出带标签的示意纵断；首版 `StoppingAnchor` 默认 `arrivalFidelity: 'schematic'`、`doorSyncAllowed: false`（新宿 14 番线 `platformDoors: 'none'`、左门开；新大久保 2 番线 `installed` 缺门柱坐标、右门开）。
3. **E235 刚体尺寸（据 `W0-S3` `e235-dimensions.json`）**：直接消费单车车钩距 `20,000 mm`（11 辆总长 `220,000 mm`）、转向架中心距 **`13,800 mm`**（严禁 `0.348×L`）、内环 `11→1` 号车序（11 号车 `クハE235-0` 南端先头、1 号车北端尾车）及先头/10 号车 690 mm 端门偏移。
4. **站内锚点语义切换与无障碍守卫**：`shinjuku.ts` 仅走语义切换（禁止全局刚性拟合）；13/14→B1F 北通道仅 `jr-elevator-l`（4 号车 2 门）为 `stepFree: true`，`stairs`/`escalator` 为 `false`，`west-exit-underground-plaza` 与 `subnade-underground-mall` 标为地下街禁区。

## 独立窗口启动词（总控定稿 · 2026-12-13 正式放行）

```text
你负责 SENKIRO Phase 3.5 3D 并行线任务 P3.5-3D-W1-S1「3D 共享契约、双精度空间框架与轨道运动/时钟纯引擎」，执行模型 Codex GPT-6.2 Sol。在 E:\Workteree\SENKIRO\p35-3d-core 打开独立窗口，分支 feat/p35-3d-core。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile。若目录不存在，执行 git -C "E:\SENKIRO\worktrees\integration-phase-3.5-3d" worktree add "E:\Workteree\SENKIRO\p35-3d-core" feat/p35-3d-core 自行挂出。严禁在 E:\SENKIRO（main 检出）或 E:\SENKIRO\worktrees\integration-phase-3.5（功能线集成树）中写入。本线集成目标为 integration/phase-3.5-3d。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5-3d 下 docs/dispatch/phase-3.5/3d/w1-s1-core-engine.md 全文（含「Wave 0 裁定细项」）、README.md、docs/3d-research/ 全部 6 份 Wave 0 产出（spatial-frame-spec.md、corridor-track-evidence.md、shinjuku-anchor-control-points.json、e235-spec-and-doors.md、e235-dimensions.json）与 docs/dispatch/HANDOFF_PROTOCOL.md。
按 M1/M2/M3 全量推进，只改 ownedPaths 内文件；packages/rail-3d-core 严禁引入 three 或 DOM 依赖，packages/contracts 严禁破坏既有 v1.2 语义与单测；写区外改动或新增根依赖先停下请示。每完成一里程碑跑本包单测并在绿灯下 commit。
署名：每笔提交正文后空一行，只加 Co-authored-by: Codex <267193182+codex@users.noreply.github.com>，不加其他执行者的行；报告 Model Used 写实际看到的 GPT-6.2 Sol 标识。每次提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时停在干净提交点并写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/p35-3d-core.md，标题及回执标注 P3.5-3D-W1-S1，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码（含根目录 pnpm check / contracts 与 rail-3d-core test / build）。合并和推送由主控 P3.5-3D-Coord 负责。
```

## 验收记录（主控 P3.5-3D-Coord · 2026-12-13）

- **候选与合并**：候选 `bafa86346a55776159b0f1dce18b2b40e7b69819`（base `a9ec15f`），已以纯 `--no-ff` 合入 `integration/phase-3.5-3d`（合并提交 `176b280`，无共同作者行）。4 笔提交（`528cc10`、`6106406`、`03359aa`、`bafa863`）均仅含单一 Codex 共同作者行，与 `Model Used: Codex GPT-6.2 Sol` 一致；23 个文件 100% 落于 `ownedPaths`；`packages/rail-3d-core/package.json` 零 Three.js/DOM 依赖（仅 `@senkiro/contracts` 与 `zod`）。
- **主控独立复跑（集成线补齐根 `pnpm-lock.yaml` 后无缓存实测）**：
  - `pnpm install --lockfile-only --ignore-scripts` → 退出 `0`（16 workspace projects）
  - `pnpm install --frozen-lockfile --ignore-scripts` → 退出 `0`
  - `pnpm check` → 退出 `0`（Biome 682 文件 0 错 0 警，15/15 包 typecheck 全通过）
  - `pnpm --filter @senkiro/contracts test` → 退出 `0`（174 项）
  - `pnpm --filter @senkiro/rail-3d-core test` → 退出 `0`（24 项）
  - `pnpm build` → 退出 `0`（15/15 构建通过，`@senkiro/web` 入口 `197.53 kB gzip`）
- **下游提示**：报告 §5 提示若要在新大久保 CP-02 附近以完整 220 m 11 辆编组起步，北端需延展足够轨道几何（W0 的 CP-01 至 CP-02 仅约 50 m）；已转交 `W1-S2`（M2/M3）与 `W2-S1` 落实。
- **放行动作**：**正式放行 `P3.5-3D-W1-S2` 第二段（M2/M3，Gemini 4 Neon）** 原窗口合入集成线后接 `@senkiro/rail-3d-core` 续做。
