# Phase 3.5 · SENKIRO 3D 开发总计划与派单总览

| 项目 | 内容 |
|---|---|
| 技术基线 | [SENKIRO — 3D 系统深度技术预研与产品架构规划](technical-research.md)（2026-12-13） |
| 起点提交 | `integration/phase-3.5@a938370`（与功能线第二轮修订并列切出） |
| 专属集成线 | 分支 `integration/phase-3.5-3d` · 工作树 `E:\SENKIRO\worktrees\integration-phase-3.5-3d` |
| 主控角色 | **P3.5-3D-Coord**（Gemini 4 Neon）——**只负责调度、交接、证据核查、验收判定与 Git 管理，不编写任何业务/引擎/测试代码** |
| 编号体系 | `P3.5-3D-W0`（立项前调研）→ `W1`（空间核心/编译器/Blender 精模）→ `W2`（程序化 3D 建模/光照/WebGL2 引擎）→ `W3`（垂直切片 V 接线与 QA 基建）→ `W4`（Exit Gate 3.5-3D 终验与双线汇合） |
| 目标切片 | **新大久保 JY16 → 新宿 JY17，山手线内环，目标 14 番线**（E235-000 代表车型 → 既有新宿 1F 13/14 岛台与 B1F 北通道 → 返回 2D Atlas） |
| 并行关系 | 与 Claude 主控的功能线第二轮（`integration/phase-3.5`，编号 `P3.5-W3..W5`，树 `p35v2-*`）完全并列隔离；3D 线独占 `docs/dispatch/phase-3.5/3d/**`、`docs/3d-research/**` 及新建 `packages/rail-3d-*` / `packages/data-tokyo-3d` / `apps/web/src/features/rail-3d/**`，避免与功能线发生分支或看板冲突 |

[3D 进度看板](BOARD.md) · [启动词合集](启动词合集.md) · [交接与署名总规程](../../HANDOFF_PROTOCOL.md) · [功能线第二轮总览](../round-2/README.md) · [DESIGN.md](../../../../DESIGN.md)

---

## 1. 产品目标、边界与资金/工程投入次序

依据 [技术预研](technical-research.md) 确立的工程铁律：

1. **投入次序**：先验证可行轨迹与站台锚点 → 再打通站外与站内双向可达（含精确返回 Atlas）→ 再做可辨认的东京街区、程序化铁路与四时段光照 → 同步落地精模与固定侧窗简化客舱。
2. **明确不做（本轮禁区）**：不做驾驶操作与驾驶评分、不做自由步行漫游、不做完整可行走 11 节客舱碰撞、不做全城人工复制、不搬运未核准许可的外部代码/角色/媒体（如外部样本 E 的代码与 `Xbot.glb`、外部样本 A 的项目媒体）。（注：2026-12-16 经 Morii 拍板，车型探索界面 `VehicleGallery` 的「全车系 2D 席位布局 SVG + 首批 2 款 E235-000 / 京阪 8000 3D 半剖面车厢内饰 + 棚拍展示台升级」已作为独立增项 `P4-S5` 写入 [主开发路线 `docs/plan-v1.0.md`](../../../plan-v1.0.md)，不混入本轮 3D 走廊范围。）
3. **冻结与隔离红线**：
   - 保留现有 2D Atlas 与 `Station Style v1`（`DESIGN.md` §10 禁区：`@senkiro/station-3d` 既有场景、材质、相机与几何不得修改）。
   - 3D 引擎采用独立懒加载 Three.js `0.187.0` `WebGLRenderer` (WebGL2)，严守 `apps/web/tests/e2e/bundle.spec.ts` 入口 `<200 KiB gzip` 且入口包静态不含 `three.js`。
   - 任何 3D 资产加载失败、解码异常、缺模、无 WebGL2 或丢上下文，绝不得阻塞关西 Route / Fare / Quote，也不得虚构关东票价或自动写入用户乘车记录。

---

## 2. 待 Morii 确认的裁定项（D3D-1 ～ D3D-5，括号内为主控建议默认做法）

| 编号 | 事项 | 默认做法（Wave 0 期间暂按此推进，W0 回交后随实证最终锁定） | 影响单元 |
|---|---|---|---|
| **D3D-1** | 停车位置证据不足时的演示口径（预研 §11.1） | **默认分层放行**：若 W0-S2 无法取得独立核验的实测停车标与门侧证据，首版切片标注「示意进站（非实测停车位）」并禁用同步开门特写；仅当取得独立停车与门表实证后才解锁「真实进站」与同步开门特写 | W0-S2 → W1-S1 / W2-S3 / W3-S1 |
| **D3D-2** | 首发机位组合（预研 §11.2） | **默认双固定机位**：首发提供「固定前望视角」（原型与兼容档基线）+「固定侧窗简化客舱视角」（单窗段，便于认地标与看站台），完整驾驶室与可行走车厢移出当前范围 | W0-S3 → W1-S3 / W2-S3 / W3-S1 |
| **D3D-3** | 模型分工与 Blender 管线 | **精细 3D / Blender 归 Codex GPT-6.3 Astra**（复用本机已验证的 `E:\Program Files\Blender Foundation\Blender 5.3\blender.exe` + `bpy` 脚本 → Draco GLB，平时构建不依赖 Blender）；**程序化轨道/街区/站场 3D 建模、着色器、光照与场景引擎归 Gemini 4 Neon** | W1-S3 / W1-S4 / W2-S1 / W2-S2 / W2-S3 |
| **D3D-4** | 渲染后端与画质档位 | 生产基线锁定现有 Three.js `0.187.0` WebGL2；分兼容档 / 默认档 / 高档三档，缺 BPTC/RGTC 扩展自动回退通用低分图；WebGPU / 全城 Cesium / 体积云 / 体积探针不纳入首发切片 | W0-S1 / W2-S2 / W2-S3 / W3-S2 |
| **D3D-5** | 双线并列与合入策略 | 3D 线全程在 `integration/phase-3.5-3d` 推进，独立新包 + `apps/web/src/features/rail-3d/**` 零路径侵入功能线；不修改 `integration/phase-3.5` 看板文件；待 W4 终验时合并最新 `integration/phase-3.5` | 全波次 |

---

## 3. 五波十三单总表与模型分工

> **模型与署名总规（按 Morii 指示 + `HANDOFF_PROTOCOL.md` §2 第 5 条）**：
> - **配额原则**：Codex 额度有限，仅在**必须使用 Blender 精细 3D 建模（Codex GPT-6.3 Astra）**，或**确定性纯数学/核心引擎/跨模型独立 QA 与终验（Codex GPT-6.2 Sol）**时分配给 Codex；纯资料调研与事实整理交给 **Gemini 4 Hydrogen**，主力程序化 3D 建模、空间产线、光照引擎与前端切片交给 **Gemini 4 Neon**。不指派 Claude。
> - **Codex GPT-6.2 Sol / Codex GPT-6.3 Astra**：`Co-authored-by: Codex <267193182+codex@users.noreply.github.com>`（报告 `Model Used` 注明实际 `GPT-6.2 Sol` 或 `GPT-6.3 Astra` 标识）
> - **Gemini 4 Hydrogen / Gemini 4 Neon**：`Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`（报告 `Model Used` 注明实际 `Gemini 4 Hydrogen` 或 `Gemini 4 Neon` 标识）
> - 每笔提交正文后空一行，**只加实际执行者对应的一行**；若窗口实际模型与派单不同，按实际执行者署名并在报告注明。提交后必须以 `git log -1 --format=%(trailers)` 自检。

| 波次 | 单号 | 内容 | 执行模型 | 工作树 / 分支 | 放行条件 |
|---|---|---|---|---|---|
| **W0** | [P3.5-3D-W0-S1](w0-s1-spatial-research.md) | 数据源授权、PLATEAU/GSI 空间基准与样本片勘测 | **Gemini 4 Hydrogen** | `p35-3d-spatial-research` / `feat/p35-3d-spatial-research` | **已合入 `0be0a52`（Q1–Q5 已裁定）** |
| **W0** | [P3.5-3D-W0-S2](w0-s2-track-research.md) | 新大久保→新宿内环 14 番线方向轨、纵断控制点与站内锚点核查 | **Gemini 4 Hydrogen** | `p35-3d-track-research` / `feat/p35-3d-track-research` | **已合入 `1f9bc19`（D3D-1 已锁定）** |
| **W0** | [P3.5-3D-W0-S3](w0-s3-visual-research.md) | E235-000 尺寸门表、四时段光照与双机位美术尺度调研 | **Gemini 4 Neon** | `p35-3d-visual-research` / `feat/p35-3d-visual-research` | **已合入 `f93af36`（D3D-2a–2d 已裁定）** |
| **W1** | [P3.5-3D-W1-S1](w1-s1-core-engine.md) | 3D 共享契约、双精度空间框架、轨道运动与可定位时钟纯引擎 | **Codex GPT-6.2 Sol** | `p35-3d-core` / `feat/p35-3d-core` | **已合入 `176b280`（4/13）** |
| **W1** | [P3.5-3D-W1-S2](w1-s2-spatial-pipeline.md) | PLATEAU/GSI 离线空间编译器、共面贴地与走廊分块产线 | **Gemini 4 Neon** | `p35-3d-pipeline` / `feat/p35-3d-pipeline` | **已合入 `c137a52`（6/13，28 块 256 m 0 m 接缝）** |
| **W1** | [P3.5-3D-W1-S3](w1-s3-blender-e235.md) | **Blender 精模（车辆与客舱）**：E235-000 头车/中间车、门层级、单窗段简化客舱与 3 档 LOD | **Codex GPT-6.3 Astra** | `p35-3d-blender-e235` / `feat/p35-3d-blender-e235` | **已合入 `953d62c`（5/13，R1 6 件 433 KB）** |
| **W1** | [P3.5-3D-W1-S4](w1-s4-blender-station.md) | **Blender 精模（重点站场与桥构）**：新宿 14 番线雨棚、站牌、屏蔽门模块与大ガード钢桥构件 | **Codex GPT-6.3 Astra** | `p35-3d-blender-station` / `feat/p35-3d-blender-station` | **R1 已合入 `84e74b0`（10/13，18 件 2.243 MiB，Wave 1 最终收官）** |
| **W2** | [P3.5-3D-W2-S1](w2-s1-model-rail.md) | **程序化铁路与站场 3D 建模**：扫掠轨床/钢轨/轨枕/接触网、高架桥、站台面与合批装配 | **Gemini 4 Neon** | `p35-3d-model-rail` / `feat/p35-3d-model-rail` | **已合入 `68a2d27`（8/13，36 Draw Call / 0 m 接缝）** |
| **W2** | [P3.5-3D-W2-S2](w2-s2-model-city.md) | **程序化东京街区 3D 建模与着色器**：分用途立面/窗格视差/夜窗发光、屋顶退级与植被避让 | **Gemini 4 Neon** | `p35-3d-model-city` / `feat/p35-3d-model-city` | **已合入 `76ec67e`（四症状单测全过）** |
| **W2** | [P3.5-3D-W2-S3](w2-s3-scene-engine.md) | **WebGL2 列车场景引擎**：独立解码 Worker、分帧流送、四时段光照与前望/侧窗/站台三机位 | **Gemini 4 Neon** | `p35-3d-scene-engine` / `feat/p35-3d-scene-engine` | **终版已合入 `b847d45`（9/13，Wave 2 全波收官）** |
| **W3** | [P3.5-3D-W3-S1](w3-s1-web-slice.md) | **垂直切片 V 前端集成**：Atlas 新大久保入口、懒加载 3D HUD、新宿 14 番线双向跳转与返回快照 | **Gemini 4 Neon** | `p35-3d-web-slice` / `feat/p35-3d-web-slice` | **已合入 `b53e8f3`（11/13，198.4 kB gzip，24/24 实拍 PASS）** |
| **W3** | [P3.5-3D-W3-S2](w3-s2-qa-harness.md) | **自动化 QA 与性能回归基建**：K0–K5 四时段 24+ 组截图、帧时 P50/P95/P99、故障注入与业务隔离 | **Codex GPT-6.2 Sol** | `p35-3d-qa-harness` / `feat/p35-3d-qa-harness` | **已合入 `c260f08`（12/13，Wave 3 全波收官，21/21 E2E 过）** |
| **W4** | [P3.5-3D-W4](w4-exit-gate.md) | **Exit Gate 3.5-3D 终验与双线汇合准备**：Stage 1 3D 门控清零 + Stage 2 双线无损汇合与终签 | **Gemini 4 Neon**（Stage 1）+ **Codex GPT-6.2 Sol**（Stage 2） | `p35-3d-exit` / `feat/p35-3d-exit` | **Stage 1 已合入 `80bad7c`（3D 线自身 100% 过门控）；Stage 2 等功能线 W5 封板后启动** |

> **工作树路径约定**：所有子工作树统一挂在 `E:\Workteree\SENKIRO\<名称>`，分支为 `feat/<名称>`，从当时最新的 `integration/phase-3.5-3d` 切出。Wave 0 三棵工作树已由主控预先建好；Wave 1–4 工作树待对应前置波次验收合入并写入裁定后由主控统一建树放行。

---

## 4. 独占写区划分（Zero Cross-Zone Edits）

| 单号 | 独占写区（`ownedPaths`） | 明确禁区 |
|---|---|---|
| `W0-S1` | `docs/3d-research/spatial-license-registry.md`、`docs/3d-research/spatial-frame-spec.md`、`docs/3d-research/spatial-sources.json`、`docs/dispatch/reports/p35-3d-spatial-research.md` | 纯调研文档；不改代码与依赖 |
| `W0-S2` | `docs/3d-research/corridor-track-evidence.md`、`docs/3d-research/shinjuku-anchor-control-points.json`、`docs/dispatch/reports/p35-3d-track-research.md` | 纯调研文档；不改代码与依赖 |
| `W0-S3` | `docs/3d-research/e235-spec-and-doors.md`、`docs/3d-research/e235-dimensions.json`、`docs/3d-research/visual-lighting-camera-spec.md`、`docs/dispatch/reports/p35-3d-visual-research.md` | 纯调研文档；只读查看 `labs/` 与 `feat/p35v2-vehicles` |
| `W1-S1` | `packages/rail-3d-core/**`、`packages/contracts/src/scene3d.ts`（及最小 export / `app-search-params.ts` 经裁定字段）、`packages/contracts/tests/scene3d.test.ts`、`docs/dispatch/reports/p35-3d-core.md` | 不引 Three.js / DOM；不破坏现有 contracts v1.2 |
| `W1-S2` | `packages/rail-3d-pipeline/**`、`packages/data-tokyo-3d/**`、`docs/dispatch/reports/p35-3d-pipeline.md` | 原始数据不入库（仅提交编译产物/清单/测试夹具）；不混入 ODbL 到 MIT/AGPL 源码 |
| `W1-S3` | `packages/rail-3d-assets/blender-src/e235/**`、`packages/rail-3d-assets/assets/glb/e235/**`、`packages/rail-3d-assets/src/manifests/e235.ts`、`packages/rail-3d-assets/tests/e235-glb.test.ts`、`docs/dispatch/reports/p35-3d-blender-e235.md` | 不碰 `packages/rolling-stock/**`（留给功能线 W4-S7）；不入库受限照片 |
| `W1-S4` | `packages/rail-3d-assets/blender-src/corridor-hero/**`、`packages/rail-3d-assets/assets/glb/corridor-hero/**`、`packages/rail-3d-assets/src/manifests/corridor-hero.ts`、`packages/rail-3d-assets/tests/corridor-hero-glb.test.ts`、`docs/dispatch/reports/p35-3d-blender-station.md` | 不碰 `@senkiro/station-3d` 既有模型与材质 |
| `W2-S1` | `packages/rail-3d-assets/src/rail/**`、`packages/rail-3d-assets/src/station/**`、`packages/rail-3d-assets/tests/procedural-rail*.test.ts`、`docs/dispatch/reports/p35-3d-model-rail.md` | 不改 `blender-src/**` 与 `assets/glb/**` |
| `W2-S2` | `packages/rail-3d-assets/src/city/**`、`packages/rail-3d-assets/src/shaders/**`、`packages/rail-3d-assets/tests/procedural-city*.test.ts`、`docs/dispatch/reports/p35-3d-model-city.md` | 不改 `rail/**` / `station/**` / `blender-src/**` |
| `W2-S3` | `packages/rail-3d-scene/**`、`docs/dispatch/reports/p35-3d-scene-engine.md` | 不修改 `apps/web/src/workers/route.worker.ts`；独立 Worker 队列 |
| `W3-S1` | `apps/web/src/features/rail-3d/**`、`apps/web/src/slots/adapters/rail-3d.tsx`、Atlas/HubPanel 最小懒加载入口接线、`apps/web/tests/rail-3d/**`、`docs/dispatch/reports/p35-3d-web-slice.md` | 入口不得静态 import `three` 或 `rail-3d-scene`；不改 `StationExplorer` 冻结外观 |
| `W3-S2` | `packages/rail-3d-scene/scripts/profile-3d.mjs`、`packages/rail-3d-scene/scripts/shots-3d.mjs`、`apps/web/tests/e2e/p35-3d-*.spec.ts`、`docs/dispatch/reports/p35-3d-qa-harness.md` | 不改产品源码；不放宽 `bundle.spec.ts` 200 KiB 预算 |
| `W4` | 全仓汇合解决冲突、最终验收报告 `docs/dispatch/reports/p35-3d-exit.md` 与 `docs/dispatch/phase-3.5/3d/**` 结案记录 | 禁止删弱既有单测与 E2E 断言 |

> 注：`packages/rail-3d-assets/package.json`、`tsconfig*.json`、`src/index.ts` 由先合入的 `W1-S3` 建立最小骨架（仅含导出入口），后续 `W1-S4`、`W2-S1`、`W2-S2` 只追加各自导出行，严禁修改他人子目录。任何跨写区或新增根依赖需求，一律先写进报告 `## Contract Requests` 停下报主控。

---

## 5. 推进节拍与放行顺序

1. **第 1 步（当前）**：立即开启 **Wave 0 全部 3 个窗口**（`W0-S1` Gemini 4 Hydrogen、`W0-S2` Gemini 4 Hydrogen、`W0-S3` Gemini 4 Neon，零 Codex 额度消耗），纯文档与只读验证，零代码写入，最快 1 轮回交。
2. **第 2 步（W0 验收与裁定）**：主控逐条核查 3 份调研（URL、授权、控制点残差、E235 尺寸与门表），连同 `D3D-1` / `D3D-2` 提请 Morii 最终拍板；将裁定写入 `W1-S1..S4` 派单，从最新 `integration/phase-3.5-3d` 建出 Wave 1 四棵工作树并放行。
3. **第 3 步（W1 基座与精模并行）**：`W1-S1`（Codex GPT-6.2 Sol 纯核心）与 `W1-S3`（Codex GPT-6.3 Astra E235 精模）率先冲线，`W1-S2`（Gemini 4 Neon 空间编译器）与 `W1-S4`（Codex GPT-6.3 Astra 新宿站场精模）跟进；逐单按 `ownedPaths` + 署名 + 单测/校验验收后 `--no-ff` 合入 `integration/phase-3.5-3d`。
4. **第 4 步（W2 程序化 3D 主力与引擎并行）**：放行 **Gemini 4 Neon** 三路并行——`W2-S1`（程序化铁路/站场建模）、`W2-S2`（程序化东京街区建模与着色器）、`W2-S3`（WebGL2 场景引擎/四时段光照/流式调度/双机位）；完成技术预研 §9「验证原型 P」全部数值与视觉门控。
5. **第 5 步（W3 垂直切片 V 与 QA 基建并行）**：`W3-S1`（Gemini 4 Neon 前端切片与双向站内跳转）与 `W3-S2`（Codex GPT-6.2 Sol 跨模型独立 K0–K5 24+ 组回归/性能/故障隔离套件）同步落地。
6. **第 6 步（W4 Exit Gate 3.5-3D 与双线汇合）**：合并最新 `integration/phase-3.5`（含功能线第二轮成果），通过技术预研 §10 全部地理、运动、状态、业务隔离、视觉与性能门槛，经 Morii 审定后进入发布流程。

---

## 6. 硬验收红线（摘自技术预研 §8 & §10）

- **投影与坐标**：双精度往返误差 `≤ 0.01 m`；跨块共边 `≤ 0.02 m`；外部检查点街区平面 P95 `≤ 2 m`；关键站台近景横向 `≤ 0.20 m`、高程 `≤ 0.10 m`（证据不足时改标示意，不放宽口径）。
- **运动与停车**：30 / 60 / 120 Hz、暂停、seek、后台恢复在同 `t` 的 `s` 差 `≤ 0.01 m`；169°/180° 异常折返夹具必须拒绝；门侧或门表未核实时禁止同步开门特写。
- **状态与业务隔离**：20 次站外 ↔ 站内往返不串 13/14 番线，返回 Atlas 中心偏差 `≤ 1 CSS px`、缩放差 `≤ 0.01`；注入坏瓦片/缺模/无 WebGL2/丢上下文/断网后，关西 Route & Fare 结果零变化、绝不生成虚假乘车记录。
- **视觉与巡游**：`2026-10-15` 新宿 `Asia/Tokyo`，正午 / 日落 `+2°` / 蓝调 `-5°` / 夜景 `-15°` 四时段 × `K0–K5` 六机位（≥24 组锁钟锁帧截图）+ 缓慢移动逐帧差分检查地面零闪烁；线路色隔离于场景色调映射之外。
- **性能与包体**：1920×1080 DPR 1，默认档 P50 `≤ 16.7 ms` / P95 `≤ 22 ms`（兼容档 P50 `≤ 33.3 ms` / P95 `≤ 40 ms`），默认全通道 draw calls `≤ 400`，主视图可见三角形 `≤ 100 万`，10 次进出显存/资源回收回落平稳；`apps/web` 入口静态 gzip 严守 `< 200 KiB`。
- **许可与开源合规**：零 API Key / Token / `.env` / 原始受限数据入库；每件外部与派生资产具备来源、许可、日期、归因文案与撤回路径。
