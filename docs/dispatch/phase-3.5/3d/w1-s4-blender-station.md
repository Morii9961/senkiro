# P3.5-3D-W1-S4 · Blender 精模（重点站场与桥构）：新宿 14 番线雨棚、站牌、屏蔽门与大ガード桥构

| 正式单号 | 波次 | 执行模型 | 工作树 / 分支 | 放行前提 |
|---|---|---|---|---|
| `P3.5-3D-W1-S4` | Wave 1（Blender 精模专项） | **Codex GPT-6.3 Astra** | `E:\Workteree\SENKIRO\p35-3d-blender-station` / `feat/p35-3d-blender-station` | **已合入 `4e13468`（候选 `01bbb23`）** |

**来由**　Morii 明确要求：**凡涉及精细 3D 建模与使用 Blender 的任务统一交给 Codex GPT-6.3 Astra**。[技术预研](technical-research.md) §2.3、§6、§9 指出：站外近景的辨识度核心在于「站台雨棚结构、清晰可读的站牌/14 番线导视、屏蔽门/安全边、以及大ガード（O-Guard）钢桥下穿特征」。本单用 Blender 5.3.1 脚本化产出一套高复用、低 Draw Call 的模块化站场与桥构精模 GLB，交由 `W2-S1`（Gemini 4 Neon 程序化站场装配）沿真实轨迹实例化。

**要做的事（M1 / M2 / M3 原子里程碑）**
- **M1 · 新宿 14 番线与新大久保站场模块化精模组件**
  1. 使用 `E:\Program Files\Blender Foundation\Blender 5.3\blender.exe` 编写 `packages/rail-3d-assets/blender-src/corridor-hero/**` 可复现 `bpy` 脚本，严格遵循 `W0-S3` 坐标系、米制单位（1 unit = 1 m）与材质槽命名：
     - **站台雨棚模块化桁架与立柱单元**（含照明灯带壳与吊挂杆，留出清晰视距不遮站牌）；
     - **站名牌 / 番线标组件**（预留干净 UV 面板槽，供运行时渲染清晰三语/日英站名「新宿 JY17 / 新大久保 JY16」与「14 番线」山手绿条，不烘焙死模糊贴图，不照抄受限官方商标图形）；
     - **站台家具与设施组件**（长椅、信息柱、楼梯口护栏与天棚导视架，借鉴外部样本 C 的尺度节奏但 100% 原创建模）；
     - **可动式站台门（ホームドア）单门单元 GLB**：独立左右门叶节点，仅在 `W0-S2` 确认装有屏蔽门且门表对齐时由运行时启用，未确认时不强行摆放。
- **M2 · 走廊关键桥构精模（大ガード钢桥 / 大久保通跨线构）**
  1. 针对新大久保→新宿最具地标辨识度的 **大ガード（O-Guard）钢板梁桥与桥墩单元**、**标准铁路架空线门型架（电柱/拉线横梁）**、**信号机与停车位置标**制作模块化 Draco GLB，控制面数以支持 `InstancedMesh` 批量部署。
  2. 体积预算：单个模块化 GLB `≤ 250 KB`，本单全部 GLB 合计 `≤ 1.5 MiB`；所有构件原定轴心对齐安装基点（如站台面 `Y=0`、轨顶 `Y=0`）。
- **M3 · 资产清单、校验单测与近景实拍自检**
  1. 编写 `packages/rail-3d-assets/src/manifests/corridor-hero.ts`（含各模块包围盒、安装原点、材质槽、LOD 切换距离与许可归属 `original`）并在 `src/index.ts` 追加导出。
  2. 编写 `packages/rail-3d-assets/tests/corridor-hero-glb.test.ts` 校验所有 GLB 文件可读性、Draco 标识、体积/面数上限与必需节点名；输出模块化组件灰模与材质对比渲染图并逐张核看。

**ownedPaths**
- `packages/rail-3d-assets/blender-src/corridor-hero/**`
- `packages/rail-3d-assets/assets/glb/corridor-hero/**`
- `packages/rail-3d-assets/src/manifests/corridor-hero.ts`
- `packages/rail-3d-assets/src/index.ts`（仅追加 `corridor-hero` 导出行）
- `packages/rail-3d-assets/tests/corridor-hero-glb.test.ts`
- 报告：`docs/dispatch/reports/p35-3d-blender-station.md`

严禁改动 `@senkiro/station-3d` 既有模型、严禁改 `W1-S3` 的 `e235/**`。

**验收**
- 根目录 `pnpm check`、`pnpm --filter @senkiro/rail-3d-assets test`、`pnpm build` 退出 0。
- 报告列出每件模块 GLB 的面数、字节数、安装原点、材质槽及 Blender 复现命令。

## W0-S2 / W0-S3 裁定细项（总控 2026-12-13 冻结）

1. **屏蔽门模块仅作通用预留，新宿 14 番线禁止摆放**：`W0-S2` 与 `W0-S3` 交叉证实截至 `2026-12-13` 新宿 14 番线 `platformDoors.status = 'none'`（2028 年度末前整备）；本单按规范产出可复用的单门单元 GLB 供通用模板与未来已核实站台按需启用，但 `manifests/corridor-hero.ts` 必须显式标明新宿 14 番线禁用。
2. **坐标、材质槽与几何基准**：严格遵循 `W0-S3` 资产契约（`1 unit = 1 m`、Y-Up、Draco L8/Q16、材质槽前缀 `mat_stn_*` / `mat_bridge_*`，单件 `≤ 250 KB`、套件 `≤ 1.5 MiB`）；站台组件原点 = 站台面 `Y=0`（适配新宿 14 番线 `172.6° SSE` 航向与东侧站台）；大ガード钢桥主梁原点 = 轨顶 `Y=0`（净空兼容路面 `31.5 m` vs 示意轨顶 `~37.2–38.2 m`、限高 `3.8 m`，桥墩向下预留 `-8 m` 埋深）。

## 独立窗口启动词（总控定稿 · 2026-12-13 正式放行）

```text
你负责 SENKIRO Phase 3.5 3D 并行线 Blender 精模任务 P3.5-3D-W1-S4「Blender 精模（重点站场与桥构）：新宿 14 番线雨棚、站牌、屏蔽门与大ガード桥构」，执行模型 Codex GPT-6.3 Astra。在 E:\Workteree\SENKIRO\p35-3d-blender-station 打开独立窗口，分支 feat/p35-3d-blender-station。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile，并核对 E:\Program Files\Blender Foundation\Blender 5.3\blender.exe --version。若目录不存在，执行 git -C "E:\SENKIRO\worktrees\integration-phase-3.5-3d" worktree add "E:\Workteree\SENKIRO\p35-3d-blender-station" feat/p35-3d-blender-station 自行挂出。严禁在 E:\SENKIRO（main 检出）或 E:\SENKIRO\worktrees\integration-phase-3.5（功能线集成树）中写入，也不得修改 @senkiro/station-3d 或 packages/rail-3d-assets 下 e235/**。本线集成目标为 integration/phase-3.5-3d。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5-3d 下 docs/dispatch/phase-3.5/3d/w1-s4-blender-station.md 全文（含「W0-S2 / W0-S3 裁定细项」）、README.md、technical-research.md（§2.3、§6、§9）、docs/3d-research/corridor-track-evidence.md、shinjuku-anchor-control-points.json、visual-lighting-camera-spec.md、docs/dispatch/HANDOFF_PROTOCOL.md，并只读参照已合入的 packages/rail-3d-assets/src/manifests/e235.ts 与 tests/e235-glb.test.ts 风格。
按 M1/M2/M3 推进，只改 ownedPaths 内文件（仅在 packages/rail-3d-assets/src/index.ts 追加 corridor-hero 导出行，不增根依赖）；全部资产须由可复现 bpy 脚本（Blender 5.3.1）生成并经 Draco L8/Q16 压缩，严格遵守 mat_stn_*/mat_bridge_* 材质槽、原点对齐（站台面 Y=0 / 轨顶 Y=0）、单件 ≤ 250 KB / 套件 ≤ 1.5 MiB 预算；屏蔽门仅作通用预留模块且 manifest 显式标明新宿 14 番线禁用；严禁整图复制运营商受限导视或外部样本 E/C 未核权素材。每完成一里程碑绿灯 commit，完成后对灰模与材质对比渲染图逐张核看并做 Khronos gltf-validator 校验。
署名：每笔提交正文后空一行，只加 Co-authored-by: Codex <267193182+codex@users.noreply.github.com>，不加其他执行者的行；报告 Model Used 写你实际看到的 GPT-6.3 Astra 标识。每次提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时停在干净提交点并写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/p35-3d-blender-station.md，标题及回执标注 P3.5-3D-W1-S4，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、每件模块面数/字节/原点/材质槽自检与实拍核看结论。合并和推送由主控 P3.5-3D-Coord 负责。
```

## 验收与合入记录（总控 2026-12-13）

- **合入提交**：`4e134688f931685ef6aa85ba81ad2d5dc1fd802b`（纯 `--no-ff`，零多余 trailer，合并时按 Biome 字母序干净合并 `packages/rail-3d-assets/src/index.ts`），候选 `HEAD`：`01bbb2376c94e688022b8db479060e06110b770f`，基线 `a445b72511a1dbaaeec1f38354e28e4265fe6a42`。
- **合规核验**：全部 5 笔提交均仅含 `Co-authored-by: Codex <267193182+codex@users.noreply.github.com>`；37 个改动文件 100% 落在 `ownedPaths` 内，`e235/**`、`@senkiro/station-3d`、根依赖与锁文件零改动。
- **体积与资产质量**：14 件 Draco L8/Q16 GLB 合计 19,528 三角面、**144,548 B**（占 1.5 MiB 预算 9.2%），最大单件 23,320 B（≤ 250 KB）；Khronos `gltf-validator` 14/14 零错误零警告；新宿 14 番线与新大久保 2 番线屏蔽门均在 `corridorHeroAssets.platformDoor` 显式禁用。
- **集成线独立复跑**：`pnpm check`（19/19，0）、`pnpm --filter @senkiro/rail-3d-assets test`（3 文件 40/40，0）、`pnpm --filter @senkiro/rail-3d-scene test`（3 文件 14/14，0）、`pnpm build`（19/19，0，`@senkiro/web` 入口 `191.05 KiB gzip` < 200 KiB）。至此 **Wave 1 4/4 全部收官**，下游 `P3.5-3D-W2-S1` 随即建树放行。
