# 派单书 · P4-S7 各社风格的站台案内板与动态设施

- **模型**：Claude Opus 5.6 · High
- **署名行**：`Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`
- **分支 / 工作树**：以会话实际目录为准（桌面版创建）
- **前置**：3D V3 已合流（`d128265`）
- **先读**：[README](README.md) §3、§7.3、§7.5；[电子屏手册](../../3d-research/jp-led-signage-reference.md) 全文（用来了解版式，不能当出处）；[V3-W3 报告](../reports/p35-3dv3-exit.md) §2、§5；[分级标准](../../architecture/3d-tiering-standard.md) §4；`packages/world-3d-runtime/src/{departure-board,led-surface,signage,rail-alignment,station-layer}.ts`
- **报告**：`docs/dispatch/reports/p4-station-systems.md`

## 1. 目标

现在 3D 站台只有 JR 东日本一种发车案内板。本单把它改成「数据决定版式」，再做出六城站台要用的各社版式，让 P4-S6-B 接城市时只选版式、填内容。

## 2. 交付内容

1. **版式引擎**：从 `DepartureBoard` 抽出通用部分：灯箱、LED 或 LCD 区、警示横条三段，行列、字段、颜色、轮换都由版式数据描述。JR 东日本现有画面改前改后逐像素相同。
2. **首批版式**，按这个顺序做：
   1. JR 西日本：大阪环状线、京都站
   2. Osaka Metro
   3. 横滨高速铁道港未来线
   4. 名古屋市营地铁、名铁名古屋（含分色乘车位置灯）
   5. 札幌市营地铁
   6. 阪急、近铁、京都市营地铁
3. **站名牌**：上述各社的版式，用数据填写站名、读音、编号、前后站与线路色。
4. **动态设施**：站台时钟、接近与到达状态、乘车位置灯，随同一个列车状态变化。站台门只定状态接口（关、开、开合进度），模型由 P4-S6-E 提供。
5. **预览页**：放在 `packages/world-3d-runtime/preview/`，不进产品包；逐个显示每种版式的日英画面、待机、接近、到达。

## 3. 要求

- **每种版式都要有实拍依据**：该公司、该线路、近几年的照片，记录来源、日期与许可。查不到就不做，写明缺哪几张。手册与实拍不符时按实拍做，并记进报告。
- 壳体比例、点阵行数、颜色、字号、用语与轮换照实物。实物是 LCD 的就做 LCD。轮换时间查不到时用统一默认值，并注明是默认值。
- 同一时刻，案内板、车身方向幕与车内屏说的必须是同一趟车。没有真实时刻表时沿用「演示运行」的标注，不编造车次。
- 运行时源码不得出现城市名、站名与坐标（`city-agnostic.test.ts` 会查）。版式按公司命名，内容放数据里。
- 不出现真实商标，用原创或中性的图形代替。
- 每块板的贴图更新要按需触发，画面不变时不重绘。一座站 16 块板同时更新时量出帧时间，写进报告。

## 4. ownedPaths

- `packages/world-3d-runtime/src/{departure-board,led-surface,signage,rail-alignment}.ts`、新目录 `src/boards/**`
- `packages/world-3d-runtime/src/station-layer.ts`（只改案内板、站名牌与时钟的接线）
- `packages/world-3d-runtime/tests/**`（新用例；改旧断言要写进报告）、`packages/world-3d-runtime/preview/**`
- `packages/world-3d-motion/tests/**`（只给 README 第 26 条所列的慢用例加显式时限，不改断言）
- 本单报告

不碰 `apps/web/**`、`packages/rail-3d-assets/**`、`rail-alignments/*.json` 里的线形数据。`city-agnostic.test.ts` 只读 `src/` 第一层，新增子目录后要改成递归检查。

## 5. 里程碑

- **M1 · 版式引擎**：JR 东日本画面不变，测试通过；提交后先合入一次。
- **M2 · JR 西日本与 Osaka Metro**：案内板与站名牌。
- **M3 · 横滨、名古屋、札幌**。
- **M4 · 阪急、近铁、京都市营与动态设施**：性能数据与预览截图。

完成后按 README §3 第 11、12 条合入并汇报，附每社一张代表图的路径，并列出实拍出处。
