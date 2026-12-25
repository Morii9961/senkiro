# 派单书 · P3.5-3D-V3-W4-S1（E235-000 前尾灯 1:1 实拍返工 + 静态 GLB 方向幕同步校准）

- **单号**：`P3.5-3D-V3-W4-S1`（SENKIRO 3D V3 终审精细返工波 · 车辆资产单）
- **所属波次**：`P3.5-R3 · V3-W4`
- **指定执行模型**：**Gemini 4 Neon（High）**
- **署名行（按实际执行模型唯一署名，正文后空一行）**：
  `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`
- **Base Branch**：`integration/phase-3.5-3d`
- **Target Branch / Worktree**：`feat/p35-3dv3-e235-lights` · `E:\Workteree\SENKIRO\p35-3dv3-e235-lights`
- **交接报告**：`docs/dispatch/reports/p35-3dv3-e235-lights.md`

---

## 1. 背景与必须修复的 2 项实拍缺陷

Morii 实机终审 `V3-W3` 图 2 时敏锐指出：当前 Blender 生成的 `e235-v3-lead.glb` 前照灯/尾灯做成了“上排 5×4 白灯 + 下排 1×5 横条红灯”，与实车不符！现已完成 Wikimedia Commons 多组实拍原图核验（见 [jp-led-signage-reference.md](../../../3d-research/jp-led-signage-reference.md#L33-L48)），需在独立工作树对 Blender 源脚本与 3 个 E235 GLB 做精确返工（与 `W4-S2` 渲染/运行时单 **100% 写区零重叠**）：

1. **E235-000 前照灯 & 尾灯 1:1 实拍重建（`fleet.py` 第 299–309 行）**：
   - 彻底废除当前“上 5×4 白灯 / 下 1×5 横排红灯”的错误排布；
   - 按 Wikimedia Commons 实拍（Set 01/05/07/17 早期编成规范，匹配我方 `01` 编成标贴）在前面方向幕左右两侧的矩形圆角灯腔内，改为 **左右并排结构**：
     - **内侧（紧贴方向幕一侧）**：一条**纵向通高竖条状红色 LED 尾灯柱**（占满灯腔有效高度，可由 4–5 颗竖排密布红色发光元组成清晰垂直红条，严格保留节点名 `light_tail_left` / `light_tail_right` 与材质 `mat_v3_tail`，默认静息无自发光、由运行时驱动尾灯红亮）；
     - **外侧**：**2×2 圆形白色前照灯透镜阵列（4 颗）**（严格保留节点名 `light_head_left` / `light_head_right` 与材质 `mat_v3_head`）；
   - 同步核对灯腔玻璃、外框圆角与车头表面齐平度，确保不与 `cab_front_assembly` / `sign_dest_front` 穿插。
2. **静态 GLB 底模方向幕 `art.ps1` 1:1 同步校准**：
   - 将 `packages/rail-3d-assets/blender-src/v3-fleet-station/art.ps1` 第 62–85 行仍残留的旧假贴图（带假 `[JY]` / `[内回り]` 框）同步更新为 Wikimedia Commons 实拍 1:1 版式：
     - `destination.png`（1536×256）：纯黑底 + 底部山手绿细横条，零 `[JY]`/`[内回り]`，居中同排 **`山手線`** + 右侧同行 Title Case **`Yamanote Line`**；
     - `side_led.png`（1024×256）：上 ~65% 纯黑 + 底部 ~35% 山手绿由下向上点阵渐隐，零 `[JY]`，左超大白字 **`山手線`** + 右两行叠排 **`Yamanote` / `Line`**；
   - 这样不仅在 3D 实景运行时完美，在 Phase 4 车型图鉴直接展示静态 `e235-v3-*.glb` 时也 100% 实拍准确！

---

## 2. `ownedPaths`（与 `W4-S2` 100% 零重叠）

- `packages/rail-3d-assets/blender-src/v3-fleet-station/fleet.py`
- `packages/rail-3d-assets/blender-src/v3-fleet-station/art.ps1`
- `packages/rail-3d-assets/blender-src/v3-fleet-station/review.py`（仅若需补 1 张灯组近景特写镜头）
- `packages/rail-3d-assets/assets/glb/v3-fleet/e235-v3-lead.glb`
- `packages/rail-3d-assets/assets/glb/v3-fleet/e235-v3-mid.glb`
- `packages/rail-3d-assets/assets/glb/v3-fleet/e235-v3-car10.glb`
- `packages/rail-3d-assets/tests/v3-fleet-station.test.ts`（新增对 `light_tail_left/right` 纵向竖条高宽比 `height > width` 及位于内侧的断言）
- `docs/dispatch/reports/p35-3dv3-e235-lights.md`

> 严禁修改 `packages/world-3d-renderer/**`、`packages/world-3d-runtime/**`、`apps/web/**`、`pnpm-lock.yaml`、`E:\SENKIRO`、`integration-phase-3.5`、`integration-phase-4`；不合并、不推送。

---

## 3. 验收标准与实跑命令

1. 使用本机 `E:\Program Files\Blender Foundation\Blender 5.3\blender.exe` 依次执行 `art.ps1` → `fleet.py` → `audit.py` → `review.py`（至少重拍 `02-front`、`17-telephoto`、`18-side`、`19-hero-compare` 与尾灯点亮/近景确认图，输出至仓外 `E:\Workteree\SENKIRO-evidence\2026-12-24\p35-3dv3-e235-lights\` 并逐张目视核看）。
2. Khronos `gltf-validator@2.0.0-dev.3.10` 对 3 个更新后的 E235 GLB 均为 **0 错误、0 警告**；保留 `Draco L8/Q16` 与原有 166 节点契约零破坏。
3. 独立缓存 `$env:TURBO_CACHE_DIR = 'E:\Workteree\SENKIRO\p35-3dv3-e235-lights\.turbo\cache'` 下通过 `pnpm check`、`pnpm --filter @senkiro/rail-3d-assets test`、`pnpm --filter @senkiro/rail-3d-assets build`。
4. 提交交接报告 `docs/dispatch/reports/p35-3dv3-e235-lights.md`，逐笔核验署名后回报 `READY_FOR_MERGE`。
