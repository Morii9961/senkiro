# Dispatch Report — P3.5-3D-V3-W4-S1

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35-3dv3-e235-lights`
- **Base Commit**: `5fdfa462cb35ddd2e454312961115277b563b96b`
- **Head Commit**: `e2b894582add01a9874242cedfe4b1424584a044`（资产、Blender 脚本与测试提交，本交接报告紧随单独提交）
- **Model Used**: Gemini 4 Neon（High），Blender 5.3.1 Windows Release `6dba84d904e6`
- **Worktree**: `E:\Workteree\SENKIRO\p35-3dv3-e235-lights`（开工核验分支、基线与干净工作区匹配；未合并、未推送）

---

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- Output of `git diff --name-only 5fdfa462cb35ddd2e454312961115277b563b96b...HEAD`（含本报告后共计 8 个路径，与 `W4-S2` 100% 零重叠）：

```text
docs/dispatch/reports/p35-3dv3-e235-lights.md
packages/rail-3d-assets/assets/glb/v3-fleet/e235-v3-car10.glb
packages/rail-3d-assets/assets/glb/v3-fleet/e235-v3-lead.glb
packages/rail-3d-assets/assets/glb/v3-fleet/e235-v3-mid.glb
packages/rail-3d-assets/blender-src/v3-fleet-station/art.ps1
packages/rail-3d-assets/blender-src/v3-fleet-station/fleet.py
packages/rail-3d-assets/blender-src/v3-fleet-station/review.py
packages/rail-3d-assets/tests/v3-fleet-station.test.ts
```

---

## 2. Milestones Completed

- [x] **M1 · E235-000 前尾灯 1:1 实拍几何重建（`fleet.py`）**：
  - 废除原第 299–309 行「上 5×4 白灯 + 下 1×5 横排红灯」错误排布；
  - 按 Wikimedia Commons 实拍（`01`/`05`/`07`/`17` 早期编成规范，匹配车头 `01` 编成标贴）重建为与前面方向幕齐平的圆角矩形灯腔（`y=3.358, |z|=0.945`, 宽 `214 mm ×` 高 `184 mm`，与 `sign_dest_front` 保持 `112 mm` 净距，完全位于 `reveal` 平直段内、零穿插）：
    - **内侧（紧贴方向幕一侧，`|z|=0.876`）**：全高竖条状红色 LED 尾灯柱（背衬条 `138 mm × 26 mm` + 5 颗竖排立体发光元，高宽比 `5.31:1`），严格保留既有节点名 `light_tail_L` / `light_tail_R`（既有 166 节点契约与 `v3-fleet-station.ts` 清单中的实际节点名）与材质 `mat_v3_tail`（静息无自发光 `emissiveFactor = [0, 0, 0]`）；
    - **外侧（`|z|=0.969 ± 0.031`）**：`2×2` 圆形白色前照灯透镜阵列（4 颗 24 边圆形透镜，配 `inox` 金属环与 `mask` 内凹圈，竖向/横向净距清晰、无粘连），严格保留既有节点名 `light_head_L` / `light_head_R` 与材质 `mat_v3_head`；
    - 中间增设垂直隔肋（`mask`, `|z|=0.900`）分隔尾灯柱与前照灯腔，车体最大前伸长度维持 `19.569994 m` 不变。
- [x] **M2 · 静态底模方向幕 1:1 实拍校准（`art.ps1`）**：
  - 彻底去除旧假 `[JY]` 方框与 `[内回り]` 胶囊框；
  - `destination.png`（`1536×256`）：纯黑点阵底 `#030609` + 居中同排大号纯白 `山手線` 与右侧同行 Title Case `Yamanote Line`（靠中下基线对齐）+ 底部紧贴底边的山手绿细横条（`y=226..242`）；
  - `side_led.png`（`1024×256`）：上 ~65% 纯黑 + 底部 ~35%（`y=166..256`）通栏山手绿由下向上 13 阶点阵渐隐，左超大白字 `山手線` + 右两行叠排 Title Case `Yamanote` / `Line`。
- [x] **M3 · Blender 5.3.1 重导出、审片近景补拍与全套校验**：
  - 在 `review.py` 新增两张灯组专项镜头：`20-front-lights`（前额全幅特写：双侧灯腔 + `山手線 Yamanote Line` 方向幕）与 `21-tail-lit`（单侧灯腔微距 + 审片场景临时点亮 `mat_v3_tail` 红色自发光与熄灭前灯，渲染后复原材质，不污染 GLB）；
  - 通过 `pwsh` 运行 `art.ps1`，再使用本机 `E:\Program Files\Blender Foundation\Blender 5.3\blender.exe`（5.3.1）依次执行 `fleet.py`、`audit.py`、`review.py`，输出 3 件 Draco L8/Q16 GLB 与 6 张审片渲染图至仓外目录并逐张目视核看。
- [x] **M4 · 单测断言补齐与静态/构建门禁通过**：
  - 在 `packages/rail-3d-assets/tests/v3-fleet-station.test.ts` 新增对 `light_tail_L` / `light_tail_R` 纵向竖条（`height > width` 且 `height > width * 3`）、严格位于 `light_head_L` / `light_head_R` 内侧（`|tailZ.center| < |headZ.center|`）及 `2×2` 前照灯包络尺寸的断言。

---

## 3. Verification Results (Real Runs Only)

> 注：预挂工作树初始无 `node_modules`，执行 `pnpm install --offline --frozen-lockfile --ignore-scripts`（退出 `0`，离线复用全部依赖，未改动 `pnpm-lock.yaml`）。因 Windows PowerShell 5.1 默认 GBK 代码页解析无 BOM UTF-8 脚本会破坏日文字面量，使用本机 `pwsh`（UTF-8）执行 `art.ps1`。

| 检查项 / 命令 | 退出码 | 实跑结果摘要 |
| --- | :-: | --- |
| `pwsh -NoProfile -File .../art.ps1 -OutputDir E:\Workteree\SENKIRO-evidence\2026-12-24\p35-3dv3-e235-lights` | `0` | 生成全部 15 张贴图；已目视核看 `destination.png`（19,464 B）与 `side_led.png`（18,708 B） |
| `blender.exe -b --factory-startup --python-exit-code 1 -P .../fleet.py -- <out>` | `0` | 导出 3 件 Draco L8/Q16 GLB：`e235-v3-lead.glb`（20,899,200 B / 385,292 tris / 53 nodes）、`e235-v3-mid.glb`（20,241,072 B / 348,156 tris / 38 nodes）、`e235-v3-car10.glb`（20,226,644 B / 345,788 tris / 37 nodes） |
| `blender.exe -b --factory-startup --python-exit-code 1 -P .../audit.py -- <out>` | `0` | 3/3 独立回读通过：车宽 `2.950010 m`、车长 `19.569994 / 19.5 / 19.5 m`、48 扇门叶全行程零碰撞、通道净空、双面玻璃射线、驾驶室左屏 `126/126` 可见、4 张钢材数据贴图通道范围全绿 |
| Khronos `gltf-validator@2.0.0-dev.3.10`（6/6 V3 GLB） | `0` | 全部 **0 错误、0 警告**（`e235-v3-lead` 53 / `mid` 38 / `car10` 37 / `bay` 20 / `stair` 13 / `viaduct` 5，合计 **166 节点**）；与 `HEAD` 逐节点比对 `nodeContractExact=true`（3/3） |
| `blender.exe -b --factory-startup --python-exit-code 1 -P .../review.py -- <out> 02-front 17-telephoto 18-side 19-hero-compare 20-front-lights 21-tail-lit` | `0` | Cycles OptiX GPU 40 samples 输出 6 张 PNG 至 `E:\Workteree\SENKIRO-evidence\2026-12-24\p35-3dv3-e235-lights\`，全部逐张目视核看通过 |
| `pnpm --filter @senkiro/rail-3d-assets test`（独立 `TURBO_CACHE_DIR`） | `0` | **10 passed (10)**，**110 passed (110)**（含新增 `light_tail_L/R` 竖条与内侧断言） |
| `pnpm check`（独立 `TURBO_CACHE_DIR`） | `0` | Biome 检查 `1196` 文件 0 错 0 警；Turbo `typecheck` **26/26** 全部通过 |
| `pnpm --filter @senkiro/rail-3d-assets build`（独立 `TURBO_CACHE_DIR`） | `0` | `tsc -p tsconfig.build.json` 编译通过 |
| `git log -1 --format="%(trailers)"` | `0` | 唯一署名行 `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>` |

### 仓外审片图目视核验（`E:\Workteree\SENKIRO-evidence\2026-12-24\p35-3dv3-e235-lights\`）

| 图像文件 | 目视核验结果 |
| --- | --- |
| `destination.png` / `side_led.png` | 无 `[JY]`/`[内回り]`；前面纯黑底 + 居中同排 `山手線 Yamanote Line` + 底边绿细条；侧面底部 35% 绿渐隐 + `山手線` / 叠排 `Yamanote Line`，点阵清晰。 |
| `20-front-lights.png` | 前额全幅近景：双侧灯腔均呈「内侧全高 5 格竖条暗红尾灯柱 + 垂直隔肋 + 外侧 2×2 圆形白光前照灯透镜」，与 `山手線 Yamanote Line` 方向幕齐平无穿插。 |
| `21-tail-lit.png` | 单侧灯腔微距尾灯点亮验证：4 颗外侧圆透镜熄灭状态下金属环与黑框清晰，内侧竖条 5 格红色 LED 尾灯柱通高点亮，贴邻方向幕外框。 |
| `02-front.png` / `17-telephoto.png` | 正视与 137 mm 长焦：与 `01` 编成标贴、`1021G` 列番、三雨刷及黑绿渐变点阵协调一致，整体观感贴近 Wikimedia Commons 早期编成实拍。 |
| `18-side.png` / `19-hero-compare.png` | 正侧与右前 3/4 全车：侧面方向幕 `山手線 / Yamanote Line` 与底部绿渐隐可读，不锈钢拉丝/喷砂分区与门窗贴花无回归。 |

- **未运行项说明**：本次仅按派单范围执行 `pnpm --filter @senkiro/rail-3d-assets build`，未运行全仓 `pnpm build`、Web 实机浏览器渲染或 `W4-S2` 运行时联调（留待集成汇合后与 `W4-S2` 一并验证）。

---

## 4. Contract Requests (if any)

None。全部 166 节点名（含 `light_head_L` / `light_head_R` / `light_tail_L` / `light_tail_R`）、材质槽（`mat_v3_head` / `mat_v3_tail`）及 Draco L8/Q16 导出契约均保持零变更兼容。

---

## 5. Open-Source & Honesty Self-Check

- [x] No API keys, tokens, `.env` or `data/raw/` committed
- [x] No fabricated station/fare/schedule facts; unknowns use `null`
- [x] Synthetic data / non-valid tickets explicitly guarded（图形与网格均为原创脚本生成，系统字体仅栅格化，未引入第三方受限图片或商标）

---

## 6. Resume Instructions

本单已完成全部交付与核验，状态为 `READY_FOR_MERGE`，可直接交由主控按 `ownedPaths` 与署名规范核验后 `--no-ff` 合入 `integration/phase-3.5-3d`。
