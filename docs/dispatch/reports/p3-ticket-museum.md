# Dispatch Report — P3-S2

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p3-ticket-museum`
- **Base Commit**: `38eb270be6e6c153c33b8c0ff6ce54d8ab076d1e`
- **Head Commit**: `248d3f3e469a1eb833f8fde392882ea6ddf5ea76`（产品代码提交；报告提交后的最终 HEAD 见交付回复）
- **Model Used**: Gemini 4 Neon (High)

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- Output of `git diff --name-only 38eb270...248d3f3`（另附本报告 `docs/dispatch/reports/p3-ticket-museum.md`）：
  - `apps/web/src/features/tickets-museum/TicketMuseum.tsx`
  - `apps/web/src/features/tickets-museum/TicketSpecimen.tsx`
  - `apps/web/src/features/tickets-museum/index.ts`
  - `apps/web/src/features/tickets-museum/museum-messages.ts`
  - `apps/web/src/features/tickets-museum/museum.module.css`
  - `apps/web/src/features/tickets-museum/ticket-museum-api.ts`
  - `apps/web/tests/tickets-museum/e2e-and-capture.mjs`
  - `apps/web/tests/tickets-museum/fixture-access.ts`
  - `apps/web/tests/tickets-museum/preview/index.html`
  - `apps/web/tests/tickets-museum/preview/main.tsx`
  - `apps/web/tests/tickets-museum/ticket-museum.test.tsx`
  - `packages/ticket-museum/package.json`
  - `packages/ticket-museum/src/city-zone.ts`
  - `packages/ticket-museum/src/export.ts`
  - `packages/ticket-museum/src/guard.ts`
  - `packages/ticket-museum/src/index.ts`
  - `packages/ticket-museum/src/layout-text.ts`
  - `packages/ticket-museum/src/render-poster.ts`
  - `packages/ticket-museum/src/render-ticket.ts`
  - `packages/ticket-museum/src/templates/specs.ts`
  - `packages/ticket-museum/tests/barcode-calibration.test.ts`
  - `packages/ticket-museum/tests/city-zone.test.ts`
  - `packages/ticket-museum/tests/guards-and-templates.test.ts`
  - `packages/ticket-museum/tests/poster.test.ts`
  - `packages/ticket-museum/tsconfig.build.json`
  - `packages/ticket-museum/tsconfig.json`
  - `packages/ticket-museum/vitest.config.ts`
  - `pnpm-lock.yaml`（仅包含 `packages/ticket-museum` 及其测试专用依赖 `zxing-wasm@3.1.8` / `@types/emscripten@1.41.6` 自动锁定增量）

## 2. Milestones Completed

- [x] **S0 排版与规则对齐**：在 `packages/ticket-museum/src/templates/specs.ts`、`layout-text.ts` 与 `city-zone.ts` 冻结三套票的画布尺寸、字级阶梯（`28/24/20/17/14.5/13.5px`）、智能分词多行换行（无 `…` 截断）、永久水印底栏与斜纹位置；依据 JR 旅客営業規則 第86条定义已核实都区市内站集合（大阪市内 7 站、京都市内 4 站、神戸市内 2 站），仅当 `operatorScope === 'jr'` 且 `oneWayOperatingKm > 200` 且非同区时显示区域名，否则诚实显示实站名且永不改写原上下车站 ID。
- [x] **S1 三套原创票面与唯一安全渲染/导出链**：实现国铁/JR 风青磁纹（`jnr-seiji` `860×460`）、带右侧剪票钳口轮廓的昭和 B 型硬券（`showa-b-ticket` `860×440`）、关西私铁栗色典藏卡（`kansai-maroon` `860×500`）与高清旅程海报（`1080×1380`）。所有渲染/导出统一经过 `guard.ts` 严格校验，SVG 内部永久绘制 `SAMPLE · 記念用 · 乗車不可`，禁用所有条码、外部图元（`<image>` / `<foreignObject>` / `<script>`）和任何水印覆盖/透明/裁剪参数。产品代码提交 `af75410`。
- [x] **S2 三语收藏册、脱离快照与本地海报 UI**：实现 `apps/web/src/features/tickets-museum/` 完整三语界面（`zh-CN` / `ja` / `en`）、空状态、从 `readTicketCandidate` 新建与取消流程、详情重开与三模板切换、已脱离原乘车记录（`rideId: null`）的票面快照保留展示及禁止误生海报提示、一键高清 PNG（2x）与 SVG 本地导出。产品代码提交 `c5d88e6`。
- [x] **S3 跨浏览器交互、反例矩阵与四码制扫描验证**：使用 `zxing-wasm/full` 对 `QRCode`、`Aztec`、`Code128`、`PDF417` 生成真实正对照图像并校准解码通过后，在测试预览入口跑通空状态→新建→切模板→切三语→取消→保存→重开→脱离快照→海报流程（Chromium `156.0.8078.4`、Firefox `157.0`、WebKit `27.2` 均 0 报错），并下载三套票面与高清海报的 PNG/SVG 进行结构审查与四码制负例扫测（全部 `0` 检出）。
- [x] **S4 14 张 UI 截图 + 4 件独立导出图逐张核对与同机位复拍**：首轮（`round-1`）自查发现 5 处细节待打磨（昭和页眉副标题间隙、多余虚线、同模板 SVG `<clipPath>` ID 去重、海报未知公里说明过宽、海报轨迹节点可读站名与底部留白），保留 `round-1/` 作为失败证据后完成修复并在 `round-2/` 同机位全量复拍、逐张读图核验通过。产品代码提交 `248d3f3`。
- [x] **S5 最终清缓存验收与报告**：在 `$env:TURBO_FORCE = 'true'` 与 `$env:VITEST_MAX_WORKERS = '1'` 下完成两包检查、类型检查、构建、单测及 Git 合规核对。

### W2 正式接线入口说明

- 组件入口：`TicketMuseum`（导出自 `apps/web/src/features/tickets-museum/index.ts`），通过 `access: TicketMuseumAccess`（`Pick<JourneyAccess, 'readJourney' | 'readTicketCandidate' | 'saveTicket' | 'listTickets'>`）和 `journeyQuery: JourneyQuery` 注入 W0 持久化接口，不直接依赖 `local-db` 或全局路由状态。
- 依赖桥接：`apps/web/src/features/tickets-museum/ticket-museum-api.ts` 当前相对桥接 `packages/ticket-museum/src/index.ts`；W2 接线时只需在 `apps/web/package.json` 添加 `"@senkiro/ticket-museum": "workspace:*"` 并将该文件导入切换为 `'@senkiro/ticket-museum'` 即可。

## 3. Verification Results (Real Runs Only)

### 3.1 工程、构建与单元测试（最终提交 `248d3f3`）

| 命令（PowerShell，`$env:TURBO_FORCE='true'`，`$env:VITEST_MAX_WORKERS='1'`） | 退出码 | 结果摘要 |
| --- | ---: | --- |
| `pnpm --filter @senkiro/ticket-museum check` | 0 | Biome 检查 16 个文件，0 错误 0 警告 |
| `pnpm --filter @senkiro/ticket-museum typecheck` | 0 | `tsc -p tsconfig.json --noEmit` 通过 |
| `pnpm --filter @senkiro/ticket-museum build` | 0 | `tsc -p tsconfig.build.json` 产物输出至 `dist/` |
| `pnpm --filter @senkiro/ticket-museum test` | 0 | 4 个测试文件、24 项测试全部通过（含 3 模板全量守卫反例、第86条规则、海报及 `zxing-wasm` 四码制正对照校准） |
| `pnpm --filter @senkiro/web check` | 0 | Biome 检查 107 个文件，0 错误 0 警告 |
| `pnpm --filter @senkiro/web typecheck` | 0 | `tsc -p tsconfig.json --noEmit` 通过 |
| `pnpm --filter @senkiro/web build` | 0 | `vite build` 成功（`dist/assets/index-*.js` gzip `186.12 kB` ≤ 200 kB 预算） |
| `pnpm --filter @senkiro/web test` | 0 | 13 个测试文件、171 项测试全部通过（含 `ticket-museum.test.tsx` 4 项组件集成测试） |
| `node apps/web/tests/tickets-museum/e2e-and-capture.mjs --round=round-2` | 0 | 四码制校准通过；Chromium/Firefox/WebKit 交互 E2E 全绿；4 套真实导出物扫测 `0` 条码命中；14 张 UI 截图无控制台报错与横向溢出 |

### 3.2 跨浏览器与测试识别器校准详情

- **已测浏览器与版本**（在 `apps/web/tests/tickets-museum/preview/` 明确标注测试夹具数据的本地预览入口上实测，未冒充 W2 正式 Web MVP 构建）：
  - `chromium` `156.0.8078.4`：完整交互 E2E + 真实文件下载（`page.waitForEvent('download')`）+ 14 张截图，0 console/page errors。
  - `firefox` `157.0`：完整交互 E2E，0 console/page errors。
  - `webkit` `27.2`：完整交互 E2E，0 console/page errors。
- **识别器校准手段与覆盖码制**：
  - 使用测试专用依赖 `zxing-wasm@3.1.8`（离线加载本地 `zxing-wasm/full/zxing_full.wasm`，严禁 `packages/ticket-museum/src/` 导入）。
  - 校准正对照：`writeBarcode` 生成真实 `QRCode`（`CALIBRATE-QR-SENKIRO`）、`Aztec`（`CALIBRATE-AZTEC-SENKIRO`）、`Code128`（`CALIBRATE-C128`）、`PDF417`（`CALIBRATE-PDF417-SENKIRO`），经 `readBarcodes(..., { formats: ['QRCode', 'Aztec', 'Code128', 'PDF417'], tryHarder: true })` 在 Node 单测与 E2E 启动前逐项解码验证 100% 命中。
  - 导出负例实测：上述校准后的扫描器对真实下载的 `ticket-jnr-seiji.png`、`ticket-showa-b-ticket.png`、`ticket-kansai-maroon.png`、`journey-poster-hd.png` 逐件扫测，全部返回 `0` 检出；对应 SVG 均经 `inspectRenderedSvgSafety` 断言含精确 `SAMPLE · 記念用 · 乗車不可` 且零 `<image>` / `<foreignObject>` / `<script>` / `data:image/` / 外部 URL。
- **逐模板反例矩阵**（均在 `packages/ticket-museum/tests/guards-and-templates.test.ts` 对 `jnr-seiji`、`showa-b-ticket`、`kansai-maroon` 及海报逐款覆盖）：
  - 伪造水印：`''`、`'SAMPLE'`、`'SAMPLE · 記念用'`、`'sample · 記念用 · 乗車不可'`、`'SAMPLE · 記念用 · 乗車可能'` → 全拒绝（`ContractViolationError`）。
  - 绕过 `allowsBarcode`：`true`、`'false'`、`1`、`null` → 全拒绝。
  - 绕过渲染参数：`hideWatermark`、`watermarkOpacity: 0`、`cropWatermark`、`barcode: 'qr'`、`imagePayload` → 全拒绝。
  - 禁用码制字段：`qr`、`qrCode`、`aztec`、`aztecCode`、`code128`、`code_128`、`pdf417`、`pdf_417`、`barcode`、`barcodeData`、`magneticStripe`、`mag_stripe`、`nfcPayload`、`symbology` → 全拒绝。
  - 标记/协议注入：`<script>`、`<image xlink:href=...>`、`<foreignObject>`、`data:image/svg+xml`、`https://...` → 全拒绝。

### 3.3 票面站名规则与真实测试数据依据

- 所有展示站名取自 `@senkiro/data-kansai` 既有核实站点记录（如 `京都駅（東海道新幹線）`/`Kyoto Station (Tokaido Shinkansen)`、`新大阪（東海道新幹線）`/`Shin-Osaka (Tokaido Shinkansen)`、`鳴尾・武庫川女子大前`/`Naruo-Mukogawajoshidai-Mae`、`尼崎センタープール前`/`Amagasaki-Centerpool-Mae`/`尼崎汽艇比赛场前`、`天神橋筋六丁目（阪急）`/`Tenjimbashisuji 6-chome (Hankyu)`、`なんば（Osaka Metro）`/`Namba (Osaka Metro)`）。
- 特定都区市内规则依据 `JR旅客営業規則 第2編第3章 第86条`：单测验证京阪神区内（≤200 km）、私铁（即使 >200 km）及里程 `null` 时均严格使用实站名；仅 JR 且单程营业公里 `> 200` 且车站属于已核实集合（如 `新大阪 → 姫路` 245 km 时起点显示 `大阪市内`、终点 `姫路` 保持实站名）才应用，且原 `ride.originStationId` 证据保持不变。
- `unknownKmSegments = 44` 引用规范 04 §3 Osaka Metro 谷町・四つ橋・堺筋 44 个 `operatingKm: null` 区段声明。

### 3.4 导出物与 14 张 UI 截图逐图验收表

> 截图均存放于 `.gitignore` 已忽略的 `apps/web/playwright-report/p3-ticket-museum/` 下（未入库）。`round-1/` 为首轮拍摄并保留失败/瑕疵记录；修复后于同机位复拍 `round-2/` 并逐张通过。

| 序号 / 文件路径（相对 `apps/web/playwright-report/p3-ticket-museum/`） | 场景与操作 | 视口 / 主题 / 尺寸 | 语言 | 期望 | 真实视觉观察 | 问题与复拍结论 |
| --- | --- | --- | --- | --- | --- | --- |
| `exports/ticket-jnr-seiji.png`（及 `.svg`） | 详情页真实点击下载青磁纹高清 PNG/SVG 后独立打开 | 独立成图 / `1720×920`（SVG `860×460`） | `zh-CN` | 清晰双框青磁地纹、长站名完整显示、永久底栏与斜纹水印、0 条码 | 实际显示「京都站（东海道新干线）→ 新大阪（东海道新干线）」、日期 `2026-12-03`、普通車指定席、右下独立圆形纪念章无遮挡，底栏白字 `SAMPLE · 記念用 · 乗車不可` 极清晰，`zxing-wasm` 0 检出 | 一次通过 |
| `exports/ticket-showa-b-ticket.png`（及 `.svg`） | 详情页真实点击下载昭和硬券高清 PNG/SVG 后独立打开 | 独立成图 / `1720×880`（SVG `860×440`） | `ja` | 厚卡底色、右侧检票钳口、长假名站名不截断、水印清晰、0 条码 | `round-1` 页眉副标题略贴横线且中间多一条虚线；`round-2` 修复后页眉间隙舒展、仅保留单条虚线、右缘剪口锐利、「鳴尾・武庫川女子大前 → 尼崎センタープール前」与 `2026-12-02` 清晰无遮挡，0 检出 | `round-2` 复检通过 |
| `exports/ticket-kansai-maroon.png`（及 `.svg`） | 脱离快照详情页点击下载栗色典藏卡高清 PNG/SVG 后独立打开 | 独立成图 / `1720×1000`（SVG `860×500`） | `en` | 深栗色漆框配金线、30+ 字符英文长名自然换行、脱离快照标明、0 条码 | `Tenjimbashisuji 6-` / `chome (Hankyu)` 两行自然折行无省略号，目标站 `Namba (Osaka Metro)` 居中清晰，`Detached snapshot (preserved)` 与底栏水印鲜明，0 检出 | 一次通过 |
| `exports/journey-poster-hd.png`（及 `.svg`） | 海报预览页点击下载高清旅程海报后独立打开 | 独立成图 / `2160×2760`（SVG `1080×1380`） | `ja` | 内嵌安全车票、实乘点亮轨迹、四维统计、44 未知段声明、永久水印、0 条码 | `round-1` 高度 `3040` 下方略空、轨迹站名为截断 slug、英文未知里程说明挤出统计卡；`round-2` 调整为 `2160×2760`、显示真实全名、未知里程独立横条横跨全宽、上下节奏均衡，0 检出 | `round-2` 复检通过 |
| `round-2/01-detail-jnr-seiji-desktop-1440x900-light.png` | 桌面打开青磁纹长名票详情（shallow） | `1440×900` / light | `zh-CN` | 和纸浅底、左票面右控件、三语与水印完整、无溢出 | 浅和纸背景与青磁票面对比自然，右侧元数据逐项清晰，按钮可点击区域充足，横宽溢出 0px | 通过 |
| `round-2/01-detail-jnr-seiji-desktop-1440x900-dark.png` | 桌面打开青磁纹长名票详情（dark） | `1440×900` / dark | `zh-CN` | 石墨深底、票面维持青磁本色、文字对比度高 | 深石墨底衬托浅青磁卡片，卡片与右侧面板边线分明，浅字可读性佳，溢出 0px | 通过 |
| `round-2/02-detail-showa-b-desktop-1440x900-light.png` | 桌面打开昭和硬券详情（light） | `1440×900` / light | `ja` | 日语长名与右缘剪口明显、页眉线距改善 | 相比 `round-1`，页眉「入鋏切欠きオリジナル様式」与下方横线已留出充足间距，右缘剪口在浅灰垫底衬托下清晰可辨 | `round-1` 修复后 `round-2` 同机位通过 |
| `round-2/02-detail-showa-b-desktop-1440x900-dark.png` | 桌面打开昭和硬券详情（dark） | `1440×900` / dark | `ja` | 深底衬托右缘咬合缺口、日期与印章无遮挡 | 深色衬底把右侧剪票钳口勾勒得更加锐利，「鳴尾・武庫川女子大前 → 尼崎センタープール前」与水印清晰 | `round-1` 修复后 `round-2` 同机位通过 |
| `round-2/03-detail-kansai-maroon-desktop-1440x900-light.png` | 桌面打开栗色脱离快照详情（light） | `1440×900` / light | `en` | 英文长站名无截断、明确提示脱离快照不可生海报 | 票面下方与右侧均用琥珀边条诚实说明脱离快照状态，无海报按钮误导，英文折行整洁 | 通过 |
| `round-2/03-detail-kansai-maroon-desktop-1440x900-dark.png` | 桌面打开栗色脱离快照详情（dark） | `1440×900` / dark | `en` | 深石墨背景与栗色金框卡片高对比 | 暗色下琥珀提示条文字对比度充足，栗色金框精致，所有信息可读 | 通过 |
| `round-2/04-album-desktop-1440x900-light.png` | 桌面打开三款已收藏票收藏册（light） | `1440×900` / light | `zh-CN` | 三款同屏排列、关联与脱离徽章区分清晰、每张都有硬水印 | 两列网格展示三张票，已关联/脱离快照徽章一目了然，三张票各自独立渲染互不干扰 | 通过 |
| `round-2/04-album-desktop-1440x900-dark.png` | 桌面打开三款已收藏票收藏册（dark） | `1440×900` / dark | `zh-CN` | 深色主题下卡片边框、状态徽章与缩略图清晰 | 暗色界面整体统一，三张纪念票保持原本色彩且轮廓清晰，无控制台报错 | 通过 |
| `round-2/05-poster-preview-desktop-1440x900-light.png` | 桌面打开高清旅程海报预览（light） | `1440×900` / light | `ja` | 海报居中展示、统计口径真实、底部水印清晰 | `round-2` 修复后轨迹端显示完整日文站名，44 未知区间提示位于六格卡下方全宽条内，整体紧致平衡 | `round-1` 修复后 `round-2` 同机位通过 |
| `round-2/05-poster-preview-desktop-1440x900-dark.png` | 桌面打开高清旅程海报预览（dark） | `1440×900` / dark | `ja` | 暗色版海报与深色页面容器协调、无过暗糊片 | 暗色海报面板层次清晰，朱红点亮线条与按钮醒目，底部水印栏对比明确 | `round-1` 修复后 `round-2` 同机位通过 |
| `round-2/06-detail-showa-b-mobile-390x844-light.png` | 手机窄屏打开昭和硬券详情（light） | `390×844` / light | `ja` | 单列垂直堆叠、剪口与水印可见、无横向滚动 | 票面完整缩放居中，右侧剪口依然明显，下方版式切换与导出按钮触控高度充分，overflow 0px | `round-1` 修复后 `round-2` 同机位通过 |
| `round-2/06-detail-showa-b-mobile-390x844-dark.png` | 手机窄屏打开昭和硬券详情（dark） | `390×844` / dark | `ja` | 暗色窄屏可读、焦点与按钮边界清楚 | 按钮边界与文字清晰，暗色下硬券材质感良好，无横向溢出 | `round-1` 修复后 `round-2` 同机位通过 |
| `round-2/07-poster-download-mobile-390x844-light.png` | 手机窄屏打开海报下载入口（light） | `390×844` / light | `en` | 英文高清海报下载按钮置顶清晰、海报内文字不溢出 | `round-1` 海报内英文 `44 segment(s)...` 超出中格边界；`round-2` 改用全宽独立横条后完全在框内对齐，下载按钮一触可达，overflow 0px | `round-1` 修复后 `round-2` 同机位通过 |
| `round-2/07-poster-download-mobile-390x844-dark.png` | 手机窄屏打开海报下载入口（dark） | `390×844` / dark | `en` | 暗色窄屏海报下载入口与预览清晰无错位 | 暗色下下载按钮反白醒目，全宽未知里程横条与站名标注清晰无叠字，overflow 0px | `round-1` 修复后 `round-2` 同机位通过 |

## 4. Contract Requests

无跨包契约缺口（现有 `@senkiro/contracts` 的 `CommemorativeTicket`、`JourneyTicketCandidate`、`JourneyPosterInput`、`JourneyAccess` 与 `assertValidCommemorativeTicket` 完全满足需求）。

仅作 Wave 2 接线提醒：当 W2 在 `apps/web/src/modules/TicketsModule.tsx` 正式挂载 `TicketMuseum` 时，需在 `apps/web/package.json` 的 `dependencies` 加入 `"@senkiro/ticket-museum": "workspace:*"` 并更新 `apps/web/src/features/tickets-museum/ticket-museum-api.ts` 为包名导入。

## 5. Open-Source & Honesty Self-Check

- [x] 无 API 密钥、Token、`.env` 或 `data/raw/` 入库；无任何 `.png` 截图入库。
- [x] 未编造车站、规则或里程事实；未满足 JR 旅客営業規則 第86条条件的行程严格使用实站名；海报诚实披露 `unknownKmSegments` 并在零分母时显示「无已知营业里程」。
- [x] 唯一渲染与导出链永久绘制 `SAMPLE · 記念用 · 乗車不可`，`allowsBarcode: false`；全部三款模板及海报经正对照校准的 `zxing-wasm` 扫测（QRCode / Aztec / Code128 / PDF417）均为 `0` 检出；未复制任何铁路公司官方标志、印章或真实车票排版资产。

## 6. Resume Instructions

无待续步骤。请总控按 `docs/dispatch/HANDOFF_PROTOCOL.md` 核验本地分支 `feat/p3-ticket-museum`、本报告提交后的最终 SHA 与 `ownedPaths` 范围后合入 `integration/phase-3`。
