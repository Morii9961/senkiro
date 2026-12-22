# 派单书 · P4-S5-B（2D 席位布局）

- **模型**：Claude Opus 5.6 · High
- **署名行**：`Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`
- **分支 / 工作树**：`feat/p4-seat-layout` · `E:\Workteree\SENKIRO\p4-seat-layout`
- **报告**：`docs/dispatch/reports/p4-seat-layout.md`
- **先读**：[README](README.md) §3；根目录 `DESIGN.md`；`packages/rolling-stock/src/{types,catalog,catalog-entry,index}.ts` 与 `src/ui/`；`apps/web/src/features/vehicles/`（只读，了解将来放在哪里）

## 1. 目标

车辆页将来有「外观 3D、客室漫游、驾驶室、2D 席位布局」四个标签。本单交付第四个标签所需的数据格式、组件与首批车型，不接入网页。

## 2. 交付内容

1. **数据格式 `src/seat-layout/`**：
   - 以毫米为单位描述一节车：车体轮廓、车门、窗、座席、优先席、轮椅空间、厕所、乘务室、通道与楼层（双层车）。
   - 座席记录形式、朝向、是否可转、席号。没有官方席号的通勤车写 `null`，不自行编号。
   - 每节车带来源，并区分「官方图核实」与「按照片和资料推定」。
2. **编组**：一列车由多节组成，能显示车号、女性专用车与指定席车等官方信息；随时间或车次变化的内容要写明条件。
3. **SVG 组件**：
   - 横向车厢图，窄屏可横向滚动，支持选择车厢与座席。
   - 遵循 `DESIGN.md`：直角、细线、白纸黑墨与深色两套，朱印色只用于选中等规定位置。
   - 键盘可操作，屏幕阅读器能读出车号、座席类型与状态；座席类型不能只靠颜色区分。
   - 组件文案支持中、日、英，由外部传入，不在组件里写死。
4. **首批车型**：E235-0、223 系、225 系、281 系、京阪 8000、近铁 80000、N700S。每款至少覆盖全部不同类型的车厢。资料不足的车厢标为缺失，不拿别的车厢代替。

目录里的车型 ID 沿用 `catalog.ts`。席位数据走独立子路径 `./seat-layout`，不进入包的根导出。

## 3. ownedPaths

- `packages/rolling-stock/src/seat-layout/**`
- `packages/rolling-stock/tests/seat-layout*.test.ts*`
- `packages/rolling-stock/package.json`（只加 `./seat-layout` 导出）
- `packages/rolling-stock/scripts/copy-styles.mjs`（仅在新样式文件需要时）
- `docs/dispatch/reports/p4-seat-layout.md`

## 4. 里程碑

- **M1 · 数据格式、校验规则与 E235-0、N700S**
- **M2 · SVG 组件、键盘与无障碍**
- **M3 · 其余五款车型与截图核看**

## 5. 验收

- 校验规则覆盖：座席不重叠、不出车体、不挡车门，座席数与官方定员表一致；对不上时写明差异。
- 浅色、深色、窄屏各截图一组，亲自看过再交，放 `E:\Workteree\SENKIRO-evidence\2026-12-22\p4-seat-layout\`。
- `pnpm check`、`pnpm --filter @senkiro/rolling-stock test`、`pnpm build` 退出 0。
