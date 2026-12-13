# P3.5-3D-W0-S3 · E235-000 尺寸门表、四时段光照与双机位美术尺度调研

| 正式单号 | 波次 | 执行模型 | 工作树 / 分支 | 集成目标 |
|---|---|---|---|---|
| `P3.5-3D-W0-S3` | Wave 0（立项前调研） | **Gemini 4 Neon** | `E:\Workteree\SENKIRO\p35-3d-visual-research` / `feat/p35-3d-visual-research` | `integration/phase-3.5-3d` |

**来由**　[技术预研](technical-research.md) §1.2、§3.5、§4、§6、§10.2、§11.2 指出：当前仓库仅有 `sk:vehicle:jp:jr-east-e235-0` 通用档案与未验收的旧 Lab A GLB，尚无经核对的 E235-000 逐车（头车/中间车）真实尺寸与门表、无单窗段简化客舱视点规格、无针对旧 Lab A 四种画面缺陷的定量材质/光照标尺，也没有冻结 **Blender 精模（Codex GPT-6.3 Astra）** 与 **程序化 3D 建模主力（Gemini 4 Neon）** 之间的精确资产交界面。

**现状（基线 `integration/phase-3.5-3d@a938370`）**
- `packages/rolling-stock/src/catalog.ts:553–615` 定义了 `sk:vehicle:jp:jr-east-e235-0`（11 辆选项，19,570 mm × 2,950 mm，每侧 4 门，通用几何）。
- 可通过只读 `git show` 检查历史对象：`lab/a-tokyo-atlas-fare` 的 `jr-east-e235-0-consist.glb` / `materials/groundShader.ts` / `buildingLightingShader.ts` / `skyEnvironment.ts`，以及功能线 `feat/p35v2-vehicles`（`0a9595c`）已验证的 Blender 5.3.1 `bpy` + Draco 管线（`packages/rolling-stock/models-src/train_mesh.py`、`fleet.py`）。**严禁切换分支或修改上述分支。**
- `DESIGN.md` 冻结了全站 Exhibition Timetable 展签视觉体系、官方线路色隔离规则（山手线 `#9ACD32` / 站图 `#7fb62e` 不进场景色调映射）与 `@senkiro/station-3d` 冻结风格。

**要做的事（按 M1 / M2 / M3 里程碑推进，每完成一档绿灯 commit）**
- **M1 · E235-000 逐车规格、门位表与 Blender 精模交接规格**
  1. 核查并整理 JR 东日本 E235 系 0 番台（山手线 11 辆编组）逐车关键工程参数：先头车（クハ E235/E234）与中间车（モハ/サハ E235）的车体长、车钩中心距（全长）、转向架中心距（取代泛用 `0.348×L`）、车宽、轨面至地板高、车顶高度、每侧 4 门中心纵向偏移与净开度、门叶推拉轴向与行程、车窗开间节律、车头像素点阵渐变绿涂装与不锈钢拉丝/哑光分区。有官方值用官方值，二手来源标 `approximate` 并附出处，绝不把 `19.57×11` 当停车基准。
  2. 只读分析 `feat/p35v2-vehicles` 的 `train_mesh.py` / `fleet.py` 与 `vehicle-detail.ts` 经验，为 `W1-S3`（Codex GPT-6.3 Astra）定出 E235-000 Blender 5.3.1 精模产出契约：节点命名规范（独立车门节点 `door_L1..L4` / `door_R1..R4`、转向架枢轴、单窗段客舱节点）、三档 LOD 面数与 Draco GLB 体积预算、4 个标准验收机位（1.5 m 门窗 / 5 m 车头斜视 / 20 m 站台全景 / 100 m 远景）。
  3. 产出 `docs/3d-research/e235-spec-and-doors.md` 与机器可读 `docs/3d-research/e235-dimensions.json`。
- **M2 · 四时段光照 Lookbook 与旧 Lab A 四症状对症规约**
  1. 依据技术预研 §4 与 §10.2，制定 `2026-10-15` 新宿 `Asia/Tokyo` 四时段光照与材质参数基线：**正午**、**落日（太阳高度 ≈ +2°）**、**蓝调（≈ -5°）**、**夜景（≤ -15°）**。给出线性 PBR 工作流、sRGB/数据贴图通道约定、色调映射与高光肩部、太阳与分档 PMREM 对齐规则、高度编码街灯照地、进雨棚/下穿大ガード时的曝光过渡上下限。
  2. 针对旧 Lab A 四种典型画面缺陷（白地表、单调立面、地面闪烁、蓝调偏弱），把技术预研 §3.5 的分诊方案落成 `W2-S2`/`W2-S3` 可执行的材质、UV 模数、抗闪烁与四时段光比验收表。
- **M3 · 双固定机位体验、三档站台模板与「Astra 精模 vs Gemini 程序化」资产边界**
  1. 落实 `D3D-2`：定出 **固定前望视角**（高度、FOV、Honest 标签「前望视角」）与 **固定侧窗简化客舱视角**（单节可见窗段、窗框/门边立柱/局部座椅与扶手几何范围、玻璃透明排序与舱内外曝光平衡规则、站台侧观察机位）的精确参数，以及 `K0–K5` 六个固定回归检查点定义。
  2. 明确划定 **Codex GPT-6.3 Astra（W1-S3/S4 Blender 精模）** 与 **Gemini 4 Neon（W2-S1/S2 程序化 3D 建模主力）** 的接口边界：哪些构件由 Astra 导出 GLB 供实例化（E235 编组/客舱、新宿 14 番线雨棚桁架、站名牌、屏蔽门模块、大ガード钢桥主梁），哪些由 Gemini 程序化生成并合批（道床/钢轨/轨枕/接触网沿弧长扫掠、新大久保—新宿街区体块/立面/夜窗着色器/屋顶/绿化与站台铺装），以及统一的坐标系、米制 UV 比例、材质槽命名与 `DESIGN.md` 零圆角展签 HUD 叠加规范。
  3. 产出 `docs/3d-research/visual-lighting-camera-spec.md`。

**ownedPaths（严禁越界）**
- `docs/3d-research/e235-spec-and-doors.md`
- `docs/3d-research/e235-dimensions.json`
- `docs/3d-research/visual-lighting-camera-spec.md`
- `docs/dispatch/reports/p35-3d-visual-research.md`

纯调研与规格文档，不改任何代码或依赖；查看 `labs/` 与 `feat/p35v2-vehicles` 一律只读 `git show`。

**验收**
- 逐项尺寸与门位标明来源级别（官方 / 二手近似），`e235-dimensions.json` 可解析且可直接喂给 `W1-S1` 运动几何与 `W1-S3` Blender 脚本。
- 报告第一节明确列出需总控裁定的 `D3D-2` 细项与 Astra/Gemini 资产交接契约表。
- 根目录 `pnpm check` 退出 0；无受限图片、商标或密钥入库。

## 独立窗口启动词（总控定稿）

```text
你负责 SENKIRO Phase 3.5 3D 并行线调研单 P3.5-3D-W0-S3「E235-000 尺寸门表、四时段光照与双机位美术尺度调研」，执行模型 Gemini 4 Neon。在 E:\Workteree\SENKIRO\p35-3d-visual-research 打开独立窗口，分支 feat/p35-3d-visual-research。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile。若目录不存在，执行 git -C "E:\SENKIRO\worktrees\integration-phase-3.5-3d" worktree add "E:\Workteree\SENKIRO\p35-3d-visual-research" feat/p35-3d-visual-research 自行挂出。严禁在 E:\SENKIRO（main 检出）或 E:\SENKIRO\worktrees\integration-phase-3.5（功能线集成树）里写入。本线集成目标为 integration/phase-3.5-3d。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5-3d 下 docs/dispatch/phase-3.5/3d/w0-s3-visual-research.md 全文、同目录 README.md、technical-research.md（重点 §1.2、§3.5、§4、§6、§10.2、§11.2）、DESIGN.md 与 docs/dispatch/HANDOFF_PROTOCOL.md；参考旧 Lab A 与功能线 feat/p35v2-vehicles 的 Blender 脚本时仅使用只读 git show，严禁切分支或修改其他树。
按派单 M1/M2/M3 推进，只改 ownedPaths 内的 4 个文件；纯调研不写应用代码、不增依赖；写区外改动或现状与派单不符时先停下报总控。每完成一个里程碑立即绿灯 commit。
署名：每笔提交正文后空一行，只加 Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>，不加其他执行者的行；若实际执行模型与派单不同，按实际执行者署名并在报告写明。每次提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时停在干净提交点并写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/p35-3d-visual-research.md，标题及回执标注 P3.5-3D-W0-S3，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、D3D-2 细项与资产交接契约建议、已核与未核边界。合并和推送由主控 P3.5-3D-Coord 负责。
```

## 验收与裁定（主控 P3.5-3D-Coord · 2026-12-13）

- **候选与合并**：候选 `5e199fd19eba43fbc3e6a8fbb88b43662f07e07e`（base `4042a8c`），已以纯 `--no-ff` 合入 `integration/phase-3.5-3d`（合并提交 `f93af36`）。4 笔提交（`e55f1c6`、`5a96bd3`、`501c258`、`5e199fd`）均仅含 Gemini 共同作者行，4 个产出文件 100% 落于 `ownedPaths`，`git diff --check` 与 `merge-tree` 均通过，原窗口 `pnpm check` 退出 0。
- **核心裁定（全数采纳并冻结至下游 `W1-S3` / `W1-S4` / `W2` / `W3`）**：
  1. **`D3D-2a`（机位组合）**：锁定双固定行车机位（`forward` 前望视角 + `side_window` 7.2 m 单窗段简化客舱，仅切入时按需挂载 `e235-cabin-bay.glb`）+ 到站 `platform_side` 站台侧观察；不做驾驶操作、自由飞行或 11 节可行走客舱。
  2. **`D3D-2b`（侧窗朝向）**：`e235-cabin-bay.glb` 左右对称建模，默认朝左窗（东侧 / 新宿 14 番线站台侧），HUD 仅提供「左窗 / 右窗（西新宿摩天楼侧）」单键切换。
  3. **`D3D-2c`（透明排序与曝光）**：切入 `side_window` 时隐藏外部玻璃 `mat_e235_glass_ext`，仅绘单层 `cabin_glass_inner_*`（`opacity: 0.14`, `depthWrite: false`, `renderOrder: 10`）；入棚/过桥曝光由确定性弧长遮蔽驱动并硬钳位 `[0.88, 1.38]`。
  4. **`D3D-2d`（新宿 14 番线屏蔽门与门闸控）**：确认 `shinjuku-places.ts:1444–1449` 标记 14 番线 `platformDoors.status = 'none'`，首版不渲染未证实屏蔽门；由于逐车门偏移仍为 `approximate`，门同步继续受 `D3D-1` 与 `W0-S2` 独立核查结果闸控。
  5. **Astra ↔ Gemini 资产契约**：采纳报告 §1.2 冻结的全部节点名、材质槽前缀（`mat_e235_*` / `mat_cabin_*` / `mat_stn_*` / `mat_bridge_*` vs `mat_rail_*` / `mat_city_*`）、`1 unit = 1 m` / Y-Up / Draco L8/Q16 与体积预算。
- **放行动作**：**正式放行 `P3.5-3D-W1-S3`（Codex GPT-6.3 Astra · E235-000 Blender 精模）**，立即建树开工。
