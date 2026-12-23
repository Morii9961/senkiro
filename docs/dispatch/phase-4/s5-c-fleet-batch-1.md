# 派单书 · P4-S5-C（E233-0 与阪急 9300）

- **模型**：Claude Opus 5.6 · XHigh
- **署名行**：`Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`
- **分支 / 工作树**：以会话实际目录为准（桌面版创建）
- **报告**：`docs/dispatch/reports/p4-fleet-batch-1.md`
- **先读**：[README](README.md) §3、§4、§7；`packages/rail-3d-assets/blender-src/p4-fleet/common/README.md`；[S5-A 报告](../reports/p4-fleet-e235-1000.md) §5、§6；[调研单](research/fleet-batch-1.md) §4 与 §6；`docs/architecture/3d-tiering-standard.md`；[电子屏手册](../../3d-research/jp-led-signage-reference.md) §0、§1.2、§3、§7（开工后补列，与实拍不一致时按实拍，见 README §7.5）

## 1. 目标

用 S5-A 的模板交付两款车。它们各代表一类，做完后同类车可以批量开工：

| 车型 | 为什么先做 | 代表什么 |
|---|---|---|
| **E233-0**（中央线快速） | 中央快速是 C-Tier 1 旗舰走廊 | 不锈钢通勤车，换前脸和内装 |
| **阪急 9300 系**（京都线特急） | C-Tier 2，梅田与河原町都会用到 | 第一台涂装车，也是第一台标准轨、三门、转换座椅的车 |

N700S 留给 P4-S5-C2，225 系与 E259 留给 P4-S5-C3。

外观标准以 E235-1000 为准，Morii 已于 2026-12-23 通过。精度不得低于它。

## 2. 交付内容

1. **模板扩展 `common/`**：车体长度与断面、轨距、门数与门位、连续侧窗、车顶罩、横座椅、涂装车体都由 `spec.json` 描述。公共代码里不出现车型名。每次改完重建 `e235-000` 与 `e235-1000`，两款必须逐字节不变。
2. **E233-0 `e233-0/`**：以加装绿色车后的 12 辆贯通编成为准。
   - 先头车（含驾驶室）、无受电弓中间车、有受电弓中间车、带厕所的 6 号车、4 号与 5 号双层绿色车。
   - 0 番台绿色车两端是 1,300 mm 双开门，和 E235-1000 的单开门不同，不能直接套用。
3. **阪急 9300 `hankyu-9300/`**：以原始三门半横向座编成为准，不做 PRiVACE 与长座化改造车。
   - 两种先头车（9300 有受电弓，9400 没有）、无受电弓中间车、有受电弓中间车。
   - 栗色车体用「涂装 + 清漆」分支：`clearcoat` 0.85–1.0，`clearcoatRoughness` 0.05–0.10，在范围内按照片取值。色值没有官方数字，从多张不同光线的照片比对得出，写明方法。
   - 木纹内装、墨绿绒面转换座椅、带摇枕的标准轨转向架、后倾 240 mm 的前脸按实车做。
4. **方向幕与车内屏**：按 README §7.5 与 S5-A-R1 写进 `common/README.md` 的做法，每款车一份 `displays.json`。每款选定一趟真实列车，所有屏幕显示同一趟车；行先用现行站名（阪急为「大阪梅田」「京都河原町」），并与所选照片的年代一致。
5. **清单与资源包**：`src/manifests/p4-fleet.ts` 各加一段；GLB 写到 `E:\Workteree\SENKIRO-packs\p4-fleet\<series>\<version>\`，不进 Git。

不画任何公司标志、社章和列车徽标。

## 3. 实车依据

- 调研单已列出照片和尺寸，开工前再搜一轮高清实拍，重点补缺口：两款车的车顶、前面与侧面方向幕特写；阪急的转向架与贯通门；E233 的车体长、转向架中心距和门宽。
- 查不到的尺寸标「照片推算」并写出算法，不拿相近车型顶替。
- 照片只用来观察，不入库。

## 4. 与同时开工的单怎样错开

- **P4-S5-A-R1** 同时在改 `common/artkit.ps1`、`common/README.md`、`tests/p4-fleet-spec.test.ts` 和清单里 E235-1000 那一段。R1 合入前不要改这几处；需要的新画图函数先写在自己车型的 `art.ps1` 里。
- 先做模板、车体、内装，屏幕放到最后。R1 合入后把 `integration/phase-4` 合进自己的分支，再照新做法画屏幕。合并提交不带署名。
- 渲染前先取 README §3 第 13 条的渲染锁。

## 5. ownedPaths

- `packages/rail-3d-assets/blender-src/p4-fleet/common/**`（R1 合入前不含上节列出的文件）
- `packages/rail-3d-assets/blender-src/p4-fleet/e233-0/**`、`packages/rail-3d-assets/blender-src/p4-fleet/hankyu-9300/**`
- `packages/rail-3d-assets/src/manifests/p4-fleet.ts`
- `packages/rail-3d-assets/tests/p4-fleet*.test.ts`
- `docs/dispatch/reports/p4-fleet-batch-1.md`

## 6. 里程碑

- **M1 · 模板扩展与 E233-0 普通车**，旧两款逐字节不变
- **M2 · E233-0 绿色车、屏幕、整套审片**
- **M3 · 阪急 9300 车体、涂装、前脸**
- **M4 · 阪急 9300 内装、屏幕、整套审片，两款打包**

M2 完成后先合入一次并汇报，不等阪急做完。

## 7. 验收

- 审片每款至少覆盖正前、正侧、斜 45°、车顶、车底、驾驶室、客室、座椅、开关门、前面与侧面方向幕近景、车内屏近景；E233-0 另加绿色车上下层。40 采样，每张写明对照照片和仍有的差异。图放 `E:\Workteree\SENKIRO-evidence\2026-12-23\p4-fleet-batch-1\<series>\`。
- 阪急的 GLB 读回后，涂装材质带 `KHR_materials_clearcoat`，不锈钢与内装不误带。
- 模型审计、`gltf-validator` 全部通过；GLB 测试设 `SENKIRO_PACKS_DIR` 实跑。
- `pnpm check`、`pnpm --filter @senkiro/rail-3d-assets test`、`pnpm build` 退出 0。
- 报告写明：同类车怎样照做，哪些只改参数，哪些还要写代码。
- 汇报里列出每款 4 张代表图的完整路径，主控转给 Morii 终审外观。
