# P3.5-3D-W1-S3 · Blender 精模（车辆与客舱）：E235-000 山手线编组与单窗段简化客舱

| 正式单号 | 波次 | 执行模型 | 工作树 / 分支 | 放行前提 |
|---|---|---|---|---|
| `P3.5-3D-W1-S3` | Wave 1（Blender 精模专项） | **Codex GPT-6.3 Astra** | `E:\Workteree\SENKIRO\p35-3d-blender-e235` / `feat/p35-3d-blender-e235` | **已合入 `953d62c`（R1 候选 `387b561`）** |

**来由**　Morii 明确要求：**凡涉及精细 3D 建模与使用 Blender 的任务统一交给 Codex GPT-6.3 Astra**。[技术预研](technical-research.md) §1.2 与 §6 指出：功能线 W4-S7 已完成的 6 款关西精模不含 E235 且没有独立可动画车门层级；旧 Lab A 的 E235 未经近景、门轴与客舱验收。本单用本机已验证的 **Blender 5.3.1**（`E:\Program Files\Blender Foundation\Blender 5.3\blender.exe`，不在 PATH，用完整路径）脚本化打造 E235-000 精模套件，既服务外观近景，也服务 `D3D-2` 的固定侧窗简化客舱机位。

**要做的事（M1 / M2 / M3 原子里程碑）**
- **M1 · `packages/rail-3d-assets` 包骨架与 E235-000 外部头车/中间车脚本**
  1. 建立 `packages/rail-3d-assets` 最小包骨架（`package.json`、`tsconfig*.json`、`src/index.ts`），后续 `W1-S4`、`W2-S1`、`W2-S2` 仅追加各自子模块导出。
  2. 只读借鉴功能线 `feat/p35v2-vehicles` 的 `train_mesh.py` 工艺经验，严格按 `W0-S3` 冻结的 `docs/3d-research/e235-dimensions.json` 编写可复现 Blender `bpy` 脚本（`packages/rail-3d-assets/blender-src/e235/**`）：
     - 分别建模 **先头车（Tc / Tc'）** 与 **中间车（M / T）**，严禁盲用同一阵列替代头尾车；
     - 精准还原 E235-000 特征：车头曲面与像素点阵山手绿渐变前脸（程序化着色/顶点色或轻量化自制贴图，不带受限商标广告）、前灯/尾灯、行先显示位、不锈钢分粗糙度车体与加强筋、车顶空调/受电弓（中间动力车）、转向架与车钩；
     - **独立车门层级**：每侧 4 组双开滑门作为独立命名子节点（`door_L1_a/b` .. `door_R4_a/b`），枢轴与推拉轴向严格对齐，支持运行时按独立门表校验驱动开合。
- **M2 · 单窗段简化客舱（固定侧窗机位专用）与三档 LOD**
  1. 按 `D3D-2` 与技术预研 §6 制作**单节可见窗段简化客舱**独立 GLB（绝不复制 11 份常驻）：含精确窗框、窗玻璃材质槽（与外部玻璃分离，防双层透明排序错误）、门边立柱、局部纵向座椅、扶手与吊环实例、车顶灯带壳、站名显示屏壳（不伪造真实班次、不放广告商标）。
  2. 产出三档 LOD 的 Draco 压缩 GLB（`assets/glb/e235/`）：
     - `LOD0`（站台近景 1.5–20 m）：完整外部特征 + 独立门叶 + 转向架；
     - `LOD1`（街区中档 20–100 m）：实例化重复车厢轻量化外观；
     - `LOD2`（远景 >100 m）：合批低模与简窗；
     - `cabin-bay.glb`：仅在切换至固定侧窗机位时按需加载。
  3. 体积预算：单款 GLB `≤ 400 KB`，E235 套件合计 `≤ 1.5 MiB`（超预算先报总控）；平时 `pnpm build` 不依赖 Blender。
- **M3 · glTF 校验、节点契约单测与四机位灰模/材质实拍**
  1. 编写 `packages/rail-3d-assets/src/manifests/e235.ts`（记录车体长、车钩距、转向架中心距、地板高、逐车门偏移与 GLB 元数据/来源）及 `tests/e235-glb.test.ts`（校验 GLB 二进制头、Draco 扩展、必需门节点名与轴向、三角形与体积预算）。
  2. 按技术预研 §6 要求输出并目视核对 **4 个验收取景**（1.5 m 门窗 / 5 m 车头斜视 / 20 m 站台全景 / 100 m 远景）+ **固定侧窗客舱视角**，灰模与材质各验（轮轨接触、耦合间隙、门扫掠无穿模、车窗无穿帮）。

**ownedPaths**
- `packages/rail-3d-assets/package.json`、`tsconfig*.json`、`vitest.config.ts`、`src/index.ts`（初始化骨架）
- `packages/rail-3d-assets/blender-src/e235/**`
- `packages/rail-3d-assets/assets/glb/e235/**`
- `packages/rail-3d-assets/src/manifests/e235.ts`
- `packages/rail-3d-assets/tests/e235-glb.test.ts`
- 报告：`docs/dispatch/reports/p35-3d-blender-e235.md`

严禁修改 `packages/rolling-stock/**`（归功能线 W4-S7）；照片只作参考，不入库、不描线。

**验收**
- 根目录 `pnpm check`、`pnpm --filter @senkiro/rail-3d-assets test`、`pnpm build` 退出 0。
- 报告逐项列出：Blender 完整版本号与脚本复现命令、各 GLB 三角面数/字节数/门节点表/尺寸来源、四机位 + 客舱实拍自检结论。

## W0-S3 裁定细项（总控 2026-12-13 冻结，本单必须严格遵守）

1. **纠偏旧 Lab A 的 5 项结构错误**：按 `docs/3d-research/e235-dimensions.json` 建模——单车车钩距 `20,000 mm`（先头车体 `19,570 mm` / 中间车体 `19,500 mm`）、转向架中心距 **`13,800 mm`**、车宽 `2,950 mm`、屋顶高 `3,620 mm`、地板高 `1,130 mm`；每车仅 **1 台居中 AU737 空调**；受电弓配置为 **3 号车 1 基 / 6 号车 2 基（1 升 + 1 折备）/ 9 号车 1 基**；侧面**无水平腰带**，仅为车门竖向像素点阵绿带 + 檐口细绿线；10 号车（`サハE235-4600/500`）与先头车驾驶室侧端门向车中缩进 `690 mm`（该处双小窗）。
2. **坐标系与节点/材质硬契约**：glTF 导出 `export_yup=True`、`1 unit = 1 m`、`scale = [1, 1, 1]`，原点在车钩中心距中点的轨顶投影（`+X` 前向、`+Y` 上、`+Z` 右侧）；保留精确子节点名 `door_L1_a/b..door_R4_a/b`、`bogie_front`/`bogie_rear`、`pantograph_main`/`pantograph_reserve`、`hvac_au737_center`；材质槽前缀严格遵循 `mat_e235_*` 与 `mat_cabin_*`（其中外部玻璃单独命名 `mat_e235_glass_ext`，方便切入客舱时隐藏）。
3. **单窗段简化客舱（`e235-cabin-bay.glb`，按 `D3D-2a/2b/2c`）**：仅建标准中间车中央 `X ∈ [-3.60 m, +3.60 m]`（总跨距 `7.20 m`），**左右对称窗墙**（支持左/右窗单键切换），两端 `X = ±3.60 m` 哑光暗化收口防穿帮；内玻璃命名为 `cabin_glass_inner_L` / `cabin_glass_inner_R`（`mat_cabin_glass_inner`）。
4. **Draco 导出与体积硬预算**：复用本机 `E:\Program Files\Blender Foundation\Blender 5.3\blender.exe` + Draco `level=8, position_quantization=16`；单件 GLB `≤ 400 KB`，E235 套件 6 件合计 `≤ 1.5 MiB`（超预算先停下报总控）；平时构建不依赖 Blender。

## 独立窗口启动词（总控定稿 · 2026-12-13 正式放行）

```text
你负责 SENKIRO Phase 3.5 3D 并行线 Blender 精模任务 P3.5-3D-W1-S3「Blender 精模（车辆与客舱）：E235-000 山手线编组与单窗段简化客舱」，执行模型 Codex GPT-6.3 Astra。在 E:\Workteree\SENKIRO\p35-3d-blender-e235 打开独立窗口，分支 feat/p35-3d-blender-e235。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile，并核对 E:\Program Files\Blender Foundation\Blender 5.3\blender.exe --version。若目录不存在，执行 git -C "E:\SENKIRO\worktrees\integration-phase-3.5-3d" worktree add "E:\Workteree\SENKIRO\p35-3d-blender-e235" feat/p35-3d-blender-e235 自行挂出。严禁在 E:\SENKIRO（main 检出）或 E:\SENKIRO\worktrees\integration-phase-3.5（功能线集成树）中写入，也不得改动 packages/rolling-stock/**。本线集成目标为 integration/phase-3.5-3d。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5-3d 下 docs/dispatch/phase-3.5/3d/w1-s3-blender-e235.md 全文（含「W0-S3 裁定细项」）、README.md、docs/3d-research/e235-spec-and-doors.md、e235-dimensions.json、visual-lighting-camera-spec.md 与 docs/dispatch/HANDOFF_PROTOCOL.md；参考功能线 feat/p35v2-vehicles 的 train_mesh.py 时仅使用只读 git show。
按 M1/M2/M3 推进，只改 ownedPaths 内文件；全部 GLB 须由可复现 bpy 脚本（Blender 5.3.1）生成并经 Draco L8/Q16 压缩，严格遵守冻结节点名、mat_e235_*/mat_cabin_* 材质槽、7.2 m 左右对称单窗段客舱分离资产与单件 ≤ 400 KB / 套件 ≤ 1.5 MiB 预算；照片只作参考不入库、零商标广告。每完成一里程碑绿灯 commit，完成后逐张打开核看四机位 + 客舱实拍图。
署名：每笔提交正文后空一行，只加 Co-authored-by: Codex <267193182+codex@users.noreply.github.com>，不加其他执行者的行；报告 Model Used 写你实际看到的 GPT-6.3 Astra 标识。每次提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时停在干净提交点并写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/p35-3d-blender-e235.md，标题及回执标注 P3.5-3D-W1-S3，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、每件 GLB 面数/体积/节点自检与四机位+客舱核看结论。合并和推送由主控 P3.5-3D-Coord 负责。
```

## 验收与合入记录（总控 2026-12-13）

- **合入提交**：`953d62c1b86b74213ea7abb62e7e8413883984ee`（`--no-ff`，零多余 trailer），候选 R1 `HEAD`：`387b561dc9c1858f9ddc43ad345f9f3c2e645788`，基线 `06e76dd569ff3dc92ac4a671f2fb51e650980492`。
- **合规核验**：全部 6 笔提交均仅含 `Co-authored-by: Codex <267193182+codex@users.noreply.github.com>`；21 个新增文件 100% 位于 `ownedPaths` 内，`packages/rolling-stock/**` 零改动，无原始照片或受限素材入库。
- **体积与资产质量**：6 件 Draco L8/Q16 GLB 合计 **433,024 B**（占 1.5 MiB 预算 27.5%），最大单件 `126,008 B`（≤ 400 KB）；Khronos `gltf-validator` 零错误、零警告；R1 对照实车照片与 J-TREC 技报的 5 项视觉纠偏（窄绿框、风挡下黑绿点阵、灯具雨刷、无通长檐口绿带的独立门上绿块、深灰排障器保留 `mat_e235_skirt_silver` 槽名及客舱配色）予以采纳并锁定。
- **集成线独立复跑**：主控刷新根 `pnpm-lock.yaml` 后实测 `pnpm install --frozen-lockfile --ignore-scripts`（0）、`pnpm check`（16/16，0）、`pnpm --filter @senkiro/rail-3d-assets test`（9/9，0）、`pnpm --filter @senkiro/rail-3d-core test`（24/24，0）、`pnpm build`（16/16，0，`@senkiro/web` 入口 `191.05 KiB gzip` < 200 KiB）。下游 `P3.5-3D-W1-S4` 与 `P3.5-3D-W2-S3`（第一段）随即放行。
