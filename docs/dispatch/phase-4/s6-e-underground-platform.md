# 派单书 · P4-S6-E 日本地下站台通用高精套件

- **模型**：Claude Opus 5.6 · High
- **署名行**：`Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`
- **分支 / 工作树**：以会话实际目录为准（桌面版创建）
- **前置**：3D V3 已合流（`d128265`）；P4-S5-A 已合入
- **先读**：[README](README.md) §3、§4、§7.2、§7.5；[COORD-HANDOFF](COORD-HANDOFF.md) §5；[分级标准](../../architecture/3d-tiering-standard.md) §2；[电子屏手册](../../3d-research/jp-led-signage-reference.md)（不能当出处）；`packages/rail-3d-assets/blender-src/v3-fleet-station/station.py` 与 `src/manifests/v3-fleet-station.ts`；`packages/world-3d-runtime/src/{station-layer,platform-plan,station-materials}.ts`
- **报告**：`docs/dispatch/reports/p4-underground-platform.md`

## 1. 目标

做一套能拼出日本地下站台的模组，与现有高架站台套件用同一种装配方式。运行时接入由 P4-S6-B 完成，本单要保证它不用改模型就能接。

## 2. 交付内容

1. **契约**：`packages/contracts/src/resource-pack.ts` 的 `RESOURCE_PACK_KINDS` 增加 `station-kit`，补测试与 README §4 所述形状的样例。只加不改。
2. **资料**：开工前找实拍，至少覆盖岛式与侧式、有柱与无柱、有站台门与无站台门。首批以 Osaka Metro、名古屋市营、札幌市营、横滨高速铁道、京都市营为准。每条记录来源、日期与许可，写进报告；照片不入库。
3. **模组**（12 m 一节，原点与插槽命名沿用 `v3BaySockets`）：
   - 站台标准节：岛式、侧式各一；宽度可变的做法与现有套件一致
   - 端头节；楼梯与扶梯节（玻璃斜桁架围护）；电梯节；彩色壁龛
   - 隧道段：单线圆形断面与双线箱形断面，含横向电缆管架、道床与壁灯
   - 立柱三种饰面；连续线形天花灯槽；半高与全高站台门各一种，门扇是可动节点
   - 分两类交付（Morii 终审 V3-W3 后追加，2026-12-24）：
     - **连续构件**：站台面、边沿石与排水槽、盲道、站台侧墙、隧道壁、道床、电缆管架。写出横断面轮廓、材质与每米贴图比例，运行时沿轨道曲线连续扫掠；GLB 保留直线段，各为独立节点，可单独隐藏。不得只有直块，弯道上会错位、断盲道、边缘闪烁。
     - **逐件摆放的构件**：立柱、灯槽、站台门、楼梯扶梯、电梯、长椅插槽。原点在站台中心线，按切线摆放；楼梯节写明开口的精确范围。
   - 插槽另加悬吊导视牌（出口牌、换乘牌），尺寸与吊装高度按实拍。
4. **材质**：同一座站的地坪从近到远用同一套材质；按 README §7.2 的地坪粗糙度范围；盲道哑光；乘车位置贴花为原创。灯槽做成独立发光材质，由运行时调亮度。
5. **出包**：GLB 放 `E:\Workteree\SENKIRO-packs\p4-station-kit\underground\<version>\`，带 `pack-index.json`；Git 只收源码、清单与 SHA-256。做法照 `p4-fleet/common/pack.py`。
6. **清单**：`src/manifests/p4-underground-platform.ts`，写明节距、插槽、必需节点、净空。
7. **审片**：Blender 里拼出一座岛式站（6 节加楼梯节、两侧隧道），出人眼高度、站台端、扶梯口、站台门近景与隧道口各一张。独立自查后再交。

## 3. 要求

- **净空**：站台边到线路中心 1.6 m，站台面高于轨面 1.1 m，与 `platform-plan.ts` 相同；用同文件的 `TRAIN_HALF_WIDTH_M`（1.534 m）检查不相交。门扇开合全程不碰站台上的部件。
- 高架套件的构件不直接复制成地下版。两者共用的长椅、自动售货机、时钟从现有模块引用。
- 精度不低于 `jp-platform-bay-v3.glb`；没有人为体积上限，但要写出每个模组的三角形数与贴图占用。
- 不出现真实商标、广告与站名；站名牌与案内板只留插槽，内容由 P4-S7 与运行时提供。
- 查不到实拍的部件不做，写进报告。

## 4. ownedPaths

- `packages/rail-3d-assets/blender-src/p4-underground-platform/**`
- `packages/rail-3d-assets/src/manifests/p4-underground-platform.ts`、`packages/rail-3d-assets/src/index.ts`（只加导出）
- `packages/rail-3d-assets/tests/p4-underground-platform*.test.ts`
- `packages/contracts/src/resource-pack.ts`、`packages/contracts/tests/resource-pack.test.ts`
- 本单报告

`v3-fleet-station` 与 `p4-fleet` 的文件只读，不改。`src/index.ts` 若与 P4-S5-C 冲突，各留各的导出行。

## 5. 里程碑

- **M1 · 资料与契约**：实拍清单、模组尺寸表、契约类别；提交后先合入一次。
- **M2 · 岛式站**：标准节、端头、灯槽、立柱、隧道段，出第一批审片图。
- **M3 · 竖向与站台门**：楼梯扶梯、电梯、壁龛、两种站台门、侧式节。
- **M4 · 出包**（V3-W4 合流后，先按它的扫掠接口核对轮廓格式）：清单、测试、审计与整站审片图。

渲染按 README §3 第 13 条取渲染锁；阪急 9300 正在用同一块显卡，轮流使用。完成后按第 11、12 条合入并汇报，附 5 张代表图的路径。
