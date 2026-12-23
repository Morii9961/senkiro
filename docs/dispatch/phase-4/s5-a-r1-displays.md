# 派单书 · P4-S5-A-R1（E235-1000 方向幕与车内屏按实车重做）

- **模型**：Claude Opus 5.6 · High，由 P4-S5-A 原会话返修
- **署名行**：`Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`
- **分支 / 工作树**：沿用 `feat/p4-fleet-e235-1000` · `E:\Workteree\SENKIRO\p4-fleet-e235-1000`。先 `git merge --ff-only integration/phase-4`
- **报告**：在 `docs/dispatch/reports/p4-fleet-e235-1000.md` 末尾加「R1 返修」一节
- **先读**：[README](README.md) §3、§7.5；`docs/architecture/3d-tiering-standard.md` §4 第 1 条；[电子屏手册](../../3d-research/jp-led-signage-reference.md) §0、§1.2（开工后补列，与实拍不一致时按实拍，见 README §7.5）

## 1. 起因

Morii 2026-12-23 看过审片图：E235-1000 整体没有问题，外观通过；**方向幕和真实列车不一样，要重新核对真实照片**。山手线 E235-000 也有同样的问题，由 3D 线 V3-W3 修，本单不碰。

现在的画面是凭印象排的。已经看得出的问题：

- 前面屏写「普通 Local + JO 圆标 + 横須賀線」，侧面屏写「横須賀線 / for Kurihama」，车内屏又写「久里浜 ゆき」，三处不是同一套排版。
- `lcd_map` 的「所要時間」数字没有来源。
- 列车番号 `1611S` 没有核对过是不是这趟车。

## 2. 交付内容

1. **照片依据**。前面屏、侧面屏、车内门上屏各找至少三张能看清文字的实拍，覆盖普通与快速、横须贺线与总武快速线。动图、视频截图也可以看。记下网址、作者、许可、拍摄日期和看到的每一屏内容。查不到的画面不画。
2. **选定一趟真实列车作默认画面**。种别、线路、行先、列车番号互相对得上，能在公开时刻表里查到。前面、侧面、车内屏和运转台显示同一趟车。
3. **按实车重画**：
   - 前面屏：有没有种别色块、线路记号、渐变条，各占多宽，日英文怎样排，用什么颜色，以照片为准。
   - 侧面屏：分区、行数、颜色与轮换内容以照片为准。
   - 车内门上双屏：左右各显示什么、版式和用语以照片为准。广告屏继续用原创画面，不仿真实广告。
   - 字形尽量贴近实车的点阵或黑体，点阵密度按照片数。
4. **画面数据 `blender-src/p4-fleet/e235-1000/displays.json`**。每块屏列出：点阵尺寸、分区、每一帧的文字、颜色、停留秒数和照片来源；秒数查不到写 `null`。`art.ps1` 从这份数据画默认帧。GLB 只内嵌默认帧，合流后由运行时按区段和下一站轮换，所以这份数据要能单独读懂。
5. **节点约定**。`sign_dest_front`、`sign_dest_side_L/R` 与 `saloon_lcd_*` 的节点名不变；每块屏有自己的材质，屏面 UV 铺满 0–1，运行时换贴图时不必改模型。
6. **写给后续车型**：把找照片、写 `displays.json`、画默认帧、验收的做法写进 `common/README.md`，P4-S5-C 会照做。
7. **新资源包** `2026.12.23-2`，更新清单。旧包保留。

不画 JR 标。线路记号是实车屏幕内容时可以自绘。

## 3. ownedPaths

- `packages/rail-3d-assets/blender-src/p4-fleet/e235-1000/**`
- `packages/rail-3d-assets/blender-src/p4-fleet/common/artkit.ps1`、`common/README.md`
- `packages/rail-3d-assets/src/manifests/p4-fleet.ts`（只改 E235-1000 一段）
- `packages/rail-3d-assets/tests/p4-fleet-spec.test.ts`
- `docs/dispatch/reports/p4-fleet-e235-1000.md`

P4-S5-C 会同时开工并改 `common/` 的其他文件。需要改 Python 公共代码时先写进报告，由主控安排。

## 4. 验收

- 除屏面 UV 外几何不变：用 `compare.py` 对比 `2026.12.23-1`，三角形数、节点名和包围盒相同。E235-000 重建后逐字节不变。
- 测试检查 `displays.json`：每帧有来源，默认帧在前面、侧面、车内屏之间一致。
- 审片：前面屏、侧面屏、车内双屏各一张近景，机位尽量与照片一致；另出一张全部帧的平面图。亲自放大核看，逐张写明对照照片和仍有的差异。图放 `E:\Workteree\SENKIRO-evidence\2026-12-23\p4-fleet-e235-1000-displays\`。
- `pnpm check`、`pnpm --filter @senkiro/rail-3d-assets test`（设 `SENKIRO_PACKS_DIR` 实跑 GLB 测试）、`pnpm build` 退出 0。
- 按 README §3 第 11、12 条合入并汇报。汇报里列出审片图的完整路径，主控转给 Morii 看。

渲染前先取 README §3 第 13 条的渲染锁。
