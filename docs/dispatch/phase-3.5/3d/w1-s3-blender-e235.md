# P3.5-3D-W1-S3 · Blender 精模（车辆与客舱）：E235-000 山手线编组与单窗段简化客舱

| 正式单号 | 波次 | 执行模型 | 工作树 / 分支 | 放行前提 |
|---|---|---|---|---|
| `P3.5-3D-W1-S3` | Wave 1（Blender 精模专项） | **Codex GPT-6.3 Astra** | `E:\Workteree\SENKIRO\p35-3d-blender-e235` / `feat/p35-3d-blender-e235` | 等 `W0-S3` 合入与主控裁定后建树放行 |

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

## 独立窗口启动词（待 W0-S3 合入后由主控更新基线并放行）

```text
你负责 SENKIRO Phase 3.5 3D 并行线 Blender 精模任务 P3.5-3D-W1-S3「Blender 精模（车辆与客舱）：E235-000 山手线编组与单窗段简化客舱」，执行模型 Codex GPT-6.3 Astra。在 E:\Workteree\SENKIRO\p35-3d-blender-e235 打开独立窗口，分支 feat/p35-3d-blender-e235。请用简体中文。先核对路径、分支、HEAD 与干净状态，再 pnpm install --frozen-lockfile，并核对 E:\Program Files\Blender Foundation\Blender 5.3\blender.exe --version。严禁在 E:\SENKIRO 或 E:\SENKIRO\worktrees\integration-phase-3.5 中写入，也不要改动 packages/rolling-stock/**。本线集成目标为 integration/phase-3.5-3d。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5-3d 下 docs/dispatch/phase-3.5/3d/w1-s3-blender-e235.md、README.md、technical-research.md（§1.2、§6）、docs/3d-research/e235-spec-and-doors.md、e235-dimensions.json、visual-lighting-camera-spec.md 与 docs/dispatch/HANDOFF_PROTOCOL.md。
按 M1/M2/M3 推进，只改 ownedPaths 内文件；全部 GLB 须由可复现 bpy 脚本生成并经 Draco 压缩，保留独立可动画门节点层级与单窗段客舱分离资产；照片只作参考不入库。每完成一里程碑绿灯 commit。
署名：每笔提交正文后空一行，只加 Co-authored-by: Codex <267193182+codex@users.noreply.github.com>，不加其他执行者的行；报告 Model Used 写你实际看到的 GPT-6.3 Astra 标识。每次提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/p35-3d-blender-e235.md，标注 P3.5-3D-W1-S3，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、每件 GLB 面数/体积与四机位核看结论。合并和推送由主控 P3.5-3D-Coord 负责。
```
