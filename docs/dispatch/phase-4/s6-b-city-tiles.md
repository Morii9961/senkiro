# 派单书 · P4-S6-B 重点城市 3D 实景接入（六城瓦片、地下站台、多社案内板与列车）

- **单号**：`P4-S6-B`
- **模型**：M1 由 Gemini 4 Neon 写成（`95061a0`）；2026-12-26 起由 Claude Opus 5.6 · XHigh 接手
- **署名行**：`Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`（已有提交保留原署名）
- **分支 / 工作树**：以会话实际目录为准，从 `feat/p4-city-tiles` 切出；旧工作树 `p4-city-tiles` 不再使用
- **前置（全部已合入）**：
  - `P4-S6-B1`（`0663785`）：六城走廊瓦片已编译落盘于 `E:\Workteree\SENKIRO-packs\`（`kyoto-station-shijo`、`yokohama-minatomirai`、`nagoya-meieki-sakae`、`osaka-namba`、`osaka-umeda-loop`、`sapporo-chuo`）
  - `P4-S6-E`（`d317dd5`）：21 件日本地下站台通用高精套件已出包于 `E:\Workteree\SENKIRO-packs\p4-station-kit\underground\2026.12.25-1\`，含 99 条 `Profile2` 截面与 `pack-index.json`
  - `P4-S7`（`8ca81b7`）：12 社发车案内板、17 社駅名標、16 社悬吊导视牌与动态设施接口已在 `@senkiro/world-3d-runtime/src/boards/`
  - `P4-S6-F`（`a755b0f`）：十三枢纽通用数据驱动 `HubWorldBridge` 已就位
- **必读文档**：
  - `docs/dispatch/phase-4/README.md` §3、§4、§7.2、§7.3、§7.5、§7.6
  - `docs/dispatch/reports/p4-underground-platform.md` **§4.1（极其重要：给 P4-S6-B 的地下扫掠、UV 轴顺序、三套 frame 换算、楼梯不开洞与材质去重接线规范！）**
  - `docs/dispatch/reports/p4-city-tiles-build.md` 与 `docs/dispatch/reports/p4-station-systems.md`
  - `docs/architecture/3d-tiering-standard.md`
  - `packages/city-3d-core/src/builtin-city-packs.ts`
- **报告**：`docs/dispatch/reports/p4-city-tiles.md`

---

## 0. 接手须知（2026-12-26）

1. M1 的代码在 `95061a0`：`underground-station-layer.ts`、`station-sign-wiring.ts` 与新用例。主控在空闲时跑 `world-3d-runtime`，310 条全过；机器忙时「sweeps continuous underground platforms…」会超过 5 秒，请加显式超时，不改断言。
2. M1 **没有在浏览器里看过**，也没有写报告。先把它接进预览页，至少看难波和京都两座地下站，再往下做 M2。发现几何或材质问题，先修 M1。
3. 先合并 `integration/phase-4` 最新提交。`P4-FIX1` 正在改 `station-3d` 的按钮布局和字体子集，本单不要动 `station-3d/src/ui`；字体撞了就重新生成。
4. 一并处理 README §6 遗留事项里归本单的几条：方向幕轮换规则（18）、车号贴图替换与单头车厢掉头时改用 `lead-rear`（34）、代々木走廊边两栋楼（§5 表）。
5. 写区与锁见[三主控并行规则](lanes/README.md)。车模包只读，不改 `packages/rail-3d-assets`。

---

## 1. 目标

在**零破坏现有东京山手线西段（`tokyo-yamanote-west`）3D 实景体验**、且**严守 100% 城市无关（City-Agnostic）架构**的前提下，将已完成编译的其余六座日本重点城市 3D 走廊包接入 `@senkiro/world-3d-runtime` 与 `apps/web`：

1. `osaka-umeda-loop`（大阪梅田 / 大阪环状线）
2. `osaka-namba`（大阪难波 / 地下站台）
3. `kyoto-station-shijo`（京都站 ↔ 四条乌丸 / 含乌丸线地下站台）
4. `yokohama-minatomirai`（横滨 ↔ 港未来 / 含港未来线地下站台）
5. `nagoya-meieki-sakae`（名古屋 ↔ 荣 / 含樱通线・东山线地下站台）
6. `sapporo-chuo`（札幌 ↔ 大通 ↔ 薄野 / 含地下站台）

---

## 2. 交付内容

### M1 · 地下站台连续曲线扫掠与 `p4-station-kit` 运行时装配器（`@senkiro/world-3d-runtime`）

1. **按 `p4-underground-platform.md` §4.1 新增地下站台构建器**（例如 `packages/world-3d-runtime/src/underground-station-layer.ts`），严禁把高架 `PlatformSweepBuilder` 的硬编码参数套给地下站：
   - 直接调用 `@senkiro/world-3d-motion` 的 `sweepProfile` 与 `@senkiro/rail-3d-assets` 导出的 `UNDERGROUND_PLATFORM_MANIFEST` / `undergroundProfile`，正确处理三套坐标系（`track`、`platform`、`back`）、`uv = [acrossM, alongM]` 与 `RepeatWrapping`、`widensBeyondM` 展宽规则。
   - 地下站 `island-stair` 站台面**不开洞**，按 `OPENINGS['island-stair'].ceiling` 跳过天花与灯槽、按 `footprint` 避开立柱/长椅/贴花。
   - 隐藏 GLB 内 `module.sweptNodes` 直线段，保留 `placedNodes` 与 `socket_*`；按 `mat_ug_*` 材质名共享材质与贴图，避免重复上传显存；支持站台门（半高/全高）可动门扇接入 `P4-S7` 的 `PlatformDoorSink` 接口。
   - 启用地下花岗岩地坪的 V3-W4 同款 SSR（`MIRROR_CLASS.satinFloor` + `MIRROR_LAYER`），不误套高架 `reflectCanopyTubes`。
2. **多运营社案内板、駅名標、悬吊导视牌与动态设施接线**：
   - 将 `P4-S7` 的 `BOARD_LAYOUTS`、`NAME_SIGN_LAYOUTS`、`GUIDE_SIGN_LAYOUTS` 与 `syncStationFacilities` 接入高架/地下站台层：根据 `CityPackConfig` / `RailAlignment` 中声明的运营社与车站标识，自动渲染对应公司的发车案内板、駅名標与悬吊导视牌（绝不把所有城市硬套 JR 东日本）。
   - 严守红线：ATOS 绝不出现 `"Now stopping"` 或孤立 `"停車致します。"`；无实拍数据时诚实降级或隐藏，不编造假文本。

### M2 · 多城走廊包、仓外资源包与列车运行时加载（`@senkiro/world-3d-runtime` + `apps/web`）

1. **仓外资源包本地开发/测试中间件升级**（`apps/web/src/modules/rail-3d/vite/world-3d-assets.ts`、`pack-url.ts`、`world-source.ts`）：
   - 支持按 `cityId` 从 `SENKIRO_PACKS_DIR`（默认 `E:\Workteree\SENKIRO-packs`）或外部 URL（`VITE_SENKIRO_PACKS_BASE_URL`）提供全部 7 个内置城市包（`tokyo-yamanote-west` + 六城）、`p4-station-kit/underground/<version>/` 以及已封包的 `p4-fleet/<series>/<version>/` GLB。
   - 保持严格路径穿越防护（`404`）与缺失资产诚实报错面板（绝不静默降级为占位方块）。
2. **六城 `WorldScene` 城市无关驱动与已交付车模接线**：
   - 确保 `WorldScene` 通过纯配置（`CityPackConfig` + 站台类型 `elevated | underground` + 运营社代码 + 车型包 ID）加载 7 城任意一城，零城市名 `if/else` 硬编码（持续通过 `city-agnostic.test.ts` 递归防回归！）。
   - 支持从 `p4-fleet` 资源包加载已就绪车模（如 `jr-east-e235-1000`、`jr-east-e233-0`、`hankyu-9300`）并在缺包时诚实提示；同时保持东京山手线默认使用现有 E235-000 体验零退化。
   - 补齐 `README.md` 留待处理第 26 条：为 `packages/data-tokyo-3d` 的慢用例（若存在超时风险）增加显式超时，不改断言（若文件不在 ownedPaths 可写进 Contract Requests）。

### M3 · 多城 3D 入口、六城 `HubWorldBridge` 互跳与 `WorldCockpit` 城市切换（`apps/web`）

1. **轻量化多城覆盖登记**（`apps/web/src/features/rail-3d/coverage.ts`、`coverage-ids.ts`）：
   - 为六城新增轻量走廊覆盖与 `HUB_WORLD_BRIDGES` 映射（大阪梅田、大阪难波、京都、横滨、名古屋、札幌），使站内 3D（`<StationExplorer />` 全屏页）与对应城市 3D 实景站台之间实现双向无缝互跳。
   - **入口首包红线**：`coverage.ts` 严禁引入 `three` / `@senkiro/world-3d-*` / `@senkiro/rail-3d-*`；`apps/web` 入口静态首包 gzip 必须严格 `< 200 KiB`！
2. **`WorldCockpit` 城市与站台切换 UI**：
   - 保持 Exhibition Timetable 零圆角克制风格，支持在 3D 控制舱内切换 7 座重点城市（按当前地区/全部城市列出，缺本地瓦片包时清晰给出提示而非白屏），所有新增汉字须通过 `pnpm --filter @senkiro/web fonts:check`（若新增字符，同步运行 `fonts:subset`）。
   - 保持 `Esc` 返回 2D 地图零偏移、6 视角切换、日照/夜景切换、10× 进出无 GPU 显存泄漏。

### M4 · 单元测试、真实浏览器多城截图审片与验收

1. **单元测试**：
   - `packages/world-3d-runtime/tests/` 新增地下站台连续扫掠、站台门联动、多社案内板/导视映射与 7 城配置加载测试；确保 `city-agnostic.test.ts` 全绿。
   - `apps/web/tests/rail-3d/` 与 `tests/world-3d/` 覆盖多城 `pack-url`、多城 `HubWorldBridge` 互跳与 `assets-plugin` 安全路径检查。
2. **真实 Chromium 浏览器实拍审片**：
   - 使用 Playwright（Chromium）针对东京 + 至少 3 座新城市（含至少 1 座高架站台如大阪梅田与 2 座地下站台如大阪难波/京都/札幌/横滨/名古屋）捕获真实 WebGL2 截图到 `E:\Workteree\SENKIRO-evidence\<当天日期>\p4-city-tiles\`，并逐张目视检查：零黑屏、零穿模、零 404、站台连续曲线无断缝、对应运营社案内板与站牌文字清晰可读。
3. **验证命令全部退出码 0**：
   - `pnpm --filter @senkiro/web fonts:check`
   - `pnpm check`
   - `pnpm --filter @senkiro/world-3d-runtime test -- --maxWorkers=2`
   - `pnpm --filter @senkiro/web test tests/rail-3d/ tests/world-3d/ -- --maxWorkers=2`
   - `pnpm build`（核实入口首包 gzip `< 200 KiB`）
   - Playwright E2E：Chromium **全部**用例，0 失败

---

## 3. ownedPaths

- `packages/world-3d-runtime/src/**`
- `packages/world-3d-runtime/tests/**`
- `packages/city-3d-core/src/city-packs/*.json`（仅在需要补充站台类型/运营社/车型绑定字段时）
- `apps/web/src/modules/rail-3d/**`
- `apps/web/src/features/rail-3d/**`
- `apps/web/src/assets/fonts/**`（仅在新增汉字时由 `fonts:subset` 自动生成）
- `apps/web/tests/rail-3d/**`、`apps/web/tests/world-3d/**`、`apps/web/tests/e2e/p35-3d-*.spec.ts`、`apps/web/tests/e2e/p4-city-3d.spec.ts`
- `docs/dispatch/reports/p4-city-tiles.md`

严禁修改：`packages/rail-3d-assets/**`（车模与站台包由其他并发会话负责）、`pnpm-lock.yaml`、`docs/dispatch/phase-3.5/**`。

---

## 4. 提交与交接

- 按 M1 / M2 / M3 / M4 原子提交；每笔提交仅含唯一署名行 `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`。
- M1 看图通过后先合入一次，M2–M4 完成后再合入。合入与汇报按 README §3 第 11、12 条，不推送。
- 报告 `docs/dispatch/reports/p4-city-tiles.md` 附截图路径、实跑退出码与首包 gzip 字节数。
