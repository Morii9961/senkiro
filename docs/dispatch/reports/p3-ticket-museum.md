# Dispatch Report — P3-S2

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p3-ticket-museum`
- **Base Commit**: `38eb270be6e6c153c33b8c0ff6ce54d8ab076d1e`
- **Head Commit**: `bef8a805b498cfa3ad6d64948bc967d0c418b3f1`（R1 修复后产品代码提交；报告提交后的最终 HEAD 见交付回复）
- **Model Used**: Gemini 4 Neon (High)

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- Output of `git diff --name-only 38eb270...bef8a80`（另附本报告 `docs/dispatch/reports/p3-ticket-museum.md`）：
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
  - `packages/ticket-museum/src/sealed-artifact.ts`
  - `packages/ticket-museum/src/templates/specs.ts`
  - `packages/ticket-museum/tests/barcode-calibration.test.ts`
  - `packages/ticket-museum/tests/city-zone.test.ts`
  - `packages/ticket-museum/tests/export-guard.test.ts`
  - `packages/ticket-museum/tests/guards-and-templates.test.ts`
  - `packages/ticket-museum/tests/poster.test.ts`
  - `packages/ticket-museum/tsconfig.build.json`
  - `packages/ticket-museum/tsconfig.json`
  - `packages/ticket-museum/vitest.config.ts`
  - `pnpm-lock.yaml`（仅包含 `packages/ticket-museum` 及其测试专用依赖 `zxing-wasm@3.1.8` / `@types/emscripten@1.41.6` 自动锁定增量）

## 2. Milestones Completed

- [x] **S0 排版与规则对齐**：在 `packages/ticket-museum/src/templates/specs.ts`、`layout-text.ts` 与 `city-zone.ts` 冻结三套票的画布尺寸、字级阶梯（`28/24/20/17/14.5/13.5px`）、智能分词多行换行（无 `…` 截断）、永久水印底栏与斜纹位置；依据 [JR 旅客営業規則 第86条](https://www.jreast.co.jp/ryokaku/02_hen/03_syo/02_setsu/13.html) 登记京都市内（第 4 号，中心站京都）、大阪市内（第 5 号，中心站大阪）、神戸市内（第 6 号，中心站神户）。
- [x] **S1 三套原创票面与安全渲染/导出链**：实现国铁/JR 风青磁纹（`jnr-seiji` `860×460`）、带右侧剪票钳口轮廓的昭和 B 型硬券（`showa-b-ticket` `860×440`）、关西私铁栗色典藏卡（`kansai-maroon` `860×500`）与高清旅程海报（`1080×1380`）。所有渲染与导出均强制绘制 `SAMPLE · 記念用 · 乗車不可`，禁用一切条码与外部图元。
- [x] **S2 三语收藏册、脱离快照与本地海报 UI**：实现 `apps/web/src/features/tickets-museum/` 三语界面（`zh-CN` / `ja` / `en`）、空状态、候选实乘采集与取消、详情重开与三模板切换、脱离快照（`rideId: null`）保留展示及禁止生成旅程海报说明、一键高清 PNG（2x）与 SVG 本地下载。
- [x] **S3–S4 跨浏览器交互、四码制扫描与视觉复拍**：完成 Chromium / Firefox / WebKit 交互验收、四码制正对照校准 + 下载物扫描（0 检出）以及 `round-1` → `round-2` 的 5 项视觉打磨复拍。
- [x] **R1 总控退回修复（`bef8a80`）**：
  1. **导出层硬水印绑定（`sealed-artifact.ts`、`guard.ts`、`export.ts`、`render-ticket.ts`、`render-poster.ts`）**：新增模块私有 `WeakMap` + `Object.freeze` 能力封印（未从 `src/index.ts` 导出）；强化 `inspectRenderedSvgSafety`，剥离注释及 `<desc>` / `<title>` / `<metadata>` 后校验存在真实可见 `<text>` 节点承载精确水印（`font-size >= 12`、坐标位于 `viewBox` 内、且非 `display="none"` / `visibility="hidden"` / `opacity="0"` / `fill="none"`）；公开导出函数 `createSvgBlob` 与 `rasterizeSvgToPng` 严格验证能力封印并从内部不可变记录读取 SVG，拒绝未验证对象、展开克隆 `{ ...artifact }`、Proxy、字段篡改、隐身水印及禁止选项（如 `hideWatermark`、非法 `scale`）；同时暴露直接绑定票/海报输入校验与固定渲染器的 `exportTicketSvg` / `exportTicketPng` / `exportPosterSvg` / `exportPosterPng`，UI 导出按钮全部直接调用这组入口。
  2. **JR 第 86 条条款与合格路线证据（`city-zone.ts`、`TicketMuseum.tsx`、`museum-messages.ts`）**：修正项号为京都市内第 4 号、大阪市内第 5 号、神戸市内第 6 号，并登记各区中心站 ID；移除 `TicketMuseum` 中的人工范围下拉框与区段公里累加启发式，改为仅接受经过核验的 `JrArticle86EndpointEvidence`（`isVerifiedJrOrdinaryJourney === true`、有限 `centralStationOperatingKm > 200`、`exitsAndReentersZone === false` 除外条件确认、非空 `evidenceSourceRef`），通过可选 `resolveCityZoneEvidence` 注入；证据缺失时一律回退实站名并在界面诚实说明。
  3. **全量复跑与报告更新**：重新跑完两包强清缓存验证、`round-3` 三浏览器流程、四码制校准与导出扫测、并逐张核对 `round-3/` 14 张界面图及 4 件导出 PNG。

### W2 正式接线入口说明

- 组件入口：`TicketMuseum`（导出自 `apps/web/src/features/tickets-museum/index.ts`），通过 `access: TicketMuseumAccess`（`Pick<JourneyAccess, 'readJourney' | 'readTicketCandidate' | 'saveTicket' | 'listTickets'>`）与 `journeyQuery: JourneyQuery` 注入 W0 持久化接口，并支持可选 `resolveCityZoneEvidence` 在后续接入真实 JR 第 86 条路线证据；未传时严格回退实站名。
- 依赖桥接：`apps/web/src/features/tickets-museum/ticket-museum-api.ts` 当前相对桥接 `packages/ticket-museum/src/index.ts`；W2 接线时在 `apps/web/package.json` 添加 `"@senkiro/ticket-museum": "workspace:*"` 并将该文件导入切换为 `'@senkiro/ticket-museum'` 即可。

## 3. Verification Results (Real Runs Only)

### 3.1 工程、构建与单元测试（R1 最终提交 `bef8a80`）

| 命令（PowerShell，`$env:TURBO_FORCE='true'`，`$env:VITEST_MAX_WORKERS='1'`） | 退出码 | 结果摘要 |
| --- | ---: | --- |
| `pnpm --filter @senkiro/ticket-museum check` | 0 | Biome 检查 18 个文件，0 错误 0 警告 |
| `pnpm --filter @senkiro/ticket-museum typecheck` | 0 | `tsc -p tsconfig.json --noEmit` 通过 |
| `pnpm --filter @senkiro/ticket-museum build` | 0 | `tsc -p tsconfig.build.json` 产物输出至 `dist/` |
| `pnpm --filter @senkiro/ticket-museum test` | 0 | 5 个测试文件、31 项测试全部通过（含导出能力封印反例 `export-guard.test.ts` 与第 86 条全边界 `city-zone.test.ts`） |
| `pnpm --filter @senkiro/web check` | 0 | Biome 检查 107 个文件，0 错误 0 警告 |
| `pnpm --filter @senkiro/web typecheck` | 0 | `tsc -p tsconfig.json --noEmit` 通过 |
| `pnpm --filter @senkiro/web build` | 0 | `vite build` 成功（`dist/assets/index-*.js` gzip `186.12 kB` ≤ 200 kB 预算） |
| `pnpm --filter @senkiro/web test` | 0 | 13 个测试文件、172 项测试全部通过（含 `ticket-museum.test.tsx` 5 项组件集成测试） |
| `node apps/web/tests/tickets-museum/e2e-and-capture.mjs --round=round-3` | 0 | 四码制校准通过；Chromium/Firefox/WebKit 交互 E2E 全绿；4 套真实导出物扫测 `0` 条码命中；14 张 UI 截图无控制台报错与横向溢出 |

### 3.2 导出入口防伪、跨浏览器与四码制校准结果

- **导出层双出口负例验证（`packages/ticket-museum/tests/export-guard.test.ts`）**：
  - `createSvgBlob`（SVG 出口）与 `rasterizeSvgToPng`（PNG 出口）均严格拒绝：
    1. 未经渲染器封印的普通对象（即使 `svg` 字段完全拷贝自合法产物）；
    2. `{ ...valid }` 展开拷贝、`Proxy` 包装及篡改字段的对象；
    3. 注释内水印 `<!-- ... -->`、`<desc>` 内水印、`opacity="0"`、`display="none"`、`visibility="hidden"`、`fill="none"`、`font-size="0"`、越界坐标 `y="9999"` 或删改水印的 SVG；
    4. 非法 PNG 导出参数（`{ scale: 2, hideWatermark: true }`、`scale: 3`、`scale: 0`）；
    5. 伪造水印或含禁用条码的原始输入传入 `exportTicketSvg` / `exportTicketPng` / `exportPosterSvg` / `exportPosterPng`。
  - 正对照验证：三套合法模板（`jnr-seiji`、`showa-b-ticket`、`kansai-maroon`）与合法海报均返回 `Object.isFrozen === true` 的封印产物，可正常导出含永久水印的 SVG 与 PNG。
- **已测浏览器与版本**（在 `apps/web/tests/tickets-museum/preview/` 测试预览入口上实测，未冒充 W2 正式 Web MVP 构建）：
  - `chromium` `156.0.8078.4`：完整交互 E2E + 真实文件下载（`page.waitForEvent('download')`）+ 14 张截图，0 errors。
  - `firefox` `157.0`：完整交互 E2E，0 errors。
  - `webkit` `27.2`：完整交互 E2E，0 errors。
- **四码制识别器校准与导出扫测**：
  - 使用测试专用依赖 `zxing-wasm@3.1.8`（离线加载本地 `zxing_full.wasm`，`src/` 零导入），在每次验证先以 `writeBarcode` 生成 `QRCode`、`Aztec`、`Code128`、`PDF417` 真实编码图并经 `readBarcodes` 100% 解码校准。
  - 对实际下载的 `ticket-jnr-seiji.png`、`ticket-showa-b-ticket.png`、`ticket-kansai-maroon.png`、`journey-poster-hd.png` 扫测上述四种码制，全部返回 `0` 检出；对应 SVG 均含精确可见 `SAMPLE · 記念用 · 乗車不可` 且零禁用图元。

### 3.3 JR 第 86 条规则验证与票面站名依据

- **官方条文核验**：依据 [JR 旅客営業規則 第86条](https://www.jreast.co.jp/ryokaku/02_hen/03_syo/02_setsu/13.html)，特定都区市内项号为：第 4 号「京都市内」（中心站：京都）、第 5 号「大阪市内」（中心站：大阪）、第 6 号「神戸市内」（中心站：神戸）。
- **单测实证（`packages/ticket-museum/tests/city-zone.test.ts`）**：
  - **可核验正例**（依据 JR 东海道/山阳本线中心站营业公里）：
    - `京都（中心站）— 東京`（中心站营业公里 `513.6 km > 200 km`）→ 起点显示 `京都市内`（第 4 号）；
    - `新大阪（大阪市内）→ 東京`（大阪中心站 — 东京 `556.4 km > 200 km`，即使实乘距离为 `552.6 km`）→ 起点显示 `大阪市内`（第 5 号），原 `ride.originStationId` 保持 `jr-west-shinosaka`；
    - `三ノ宮（神戸市内）→ 東京`（神戸中心站 — 东京 `589.5 km > 200 km`）→ 起点显示 `神戸市内`（第 6 号）。
  - **关西区内实线反例与边界**：
    - `大阪 — 京都`（`42.8 km ≤ 200 km`）、`大阪 — 姫路`（`87.9 km ≤ 200 km`）→ 严格显示实站名；
    - 精确边界：`200.0 km` 回退实站名、`200.1 km` 才适用；
    - 实乘与中心站里程不同：`actualRiddenKm: 205.0` 但 `centralStationOperatingKm: 198.4` 时回退实站名；`actualRiddenKm: 196.2` 但 `centralStationOperatingKm: 203.5`（含合规证据）时适用；
    - 但书与退化输入：`exitsAndReentersZone: true`（区外折返再入）、`exitsAndReentersZone: null`（未核实）、同区始发终到、非 JR 行程、缺失/空白来源依据、`null`、`NaN`、`Infinity`、`-Infinity`、负公里 → 一律回退实站名。
- **票面展示站名与海报未知公里**：均取自 `@senkiro/data-kansai` 既有核实站点记录；`unknownKmSegments = 44` 引用规范 04 §3 Osaka Metro 谷町・四つ橋・堺筋 44 个 `operatingKm: null` 区段声明。

### 3.4 导出物与 `round-3` 14 张 UI 截图逐图验收表

> 所有截图位于已忽略目录 `apps/web/playwright-report/p3-ticket-museum/`（未入库）。`round-1/` 为早期初版失败记录、`round-2/` 为视觉修正复拍、`round-3/` 为 R1 修复后最新复拍。

| 序号 / 文件路径（相对 `apps/web/playwright-report/p3-ticket-museum/`） | 场景与操作 | 视口 / 主题 / 尺寸 | 语言 | 期望 | 真实视觉观察 | 结论 |
| --- | --- | --- | --- | --- | --- | --- |
| `exports/ticket-jnr-seiji.png`（及 `.svg`） | 详情页点击绑定入口下载青磁纹高清 PNG/SVG 后独立打开 | 独立成图 / `1720×920`（SVG `860×460`） | `zh-CN` | 青磁双线底纹、长站名完整、底部与斜纹水印清晰、0 条码 | 显示「京都站（东海道新干线）→ 新大阪（东海道新干线）」、`2026-12-03`、普通車指定席、右下独立圆章，底栏 `SAMPLE · 記念用 · 乗車不可` 清晰，`zxing-wasm` 0 检出 | 通过 |
| `exports/ticket-showa-b-ticket.png`（及 `.svg`） | 详情页点击绑定入口下载昭和硬券高清 PNG/SVG 后独立打开 | 独立成图 / `1720×880`（SVG `860×440`） | `ja` | 厚卡质感、右侧剪票钳口、页眉线距充足、长假名不截断、0 条码 | 「鳴尾・武庫川女子大前 → 尼崎センタープール前」与 `2026-12-02` 清晰，右缘钳口缺口锐利，底栏水印完整，0 检出 | 通过 |
| `exports/ticket-kansai-maroon.png`（及 `.svg`） | 脱离快照详情页下载栗色典藏卡高清 PNG/SVG 后独立打开 | 独立成图 / `1720×1000`（SVG `860×500`） | `en` | 栗色漆框与金线、英文长名自然折行、脱离快照说明、0 条码 | `Tenjimbashisuji 6-` / `chome (Hankyu)` 与 `Namba (Osaka Metro)` 无截断，`Detached snapshot (preserved)` 与底栏水印清晰，0 检出 | 通过 |
| `exports/journey-poster-hd.png`（及 `.svg`） | 海报预览页下载高清旅程海报后独立打开 | 独立成图 / `2160×2760`（SVG `1080×1380`） | `ja` | 内嵌安全票面、实乘点亮轨迹、四维统计、44 未知段全宽条、底栏水印、0 条码 | 轨迹两端显示完整「京都駅（東海道新幹線）」与「新大阪（東海道新幹線）」，44 区段未知声明位于全宽独立横条，整体均衡，0 检出 | 通过 |
| `round-3/01-detail-jnr-seiji-desktop-1440x900-light.png` | 桌面打开青磁纹长名票详情（light） | `1440×900` / light | `zh-CN` | 和纸浅底、左票右栏、长站名与水印完整、无溢出 | 和纸浅底衬托青磁卡面，右侧元数据与导出按钮齐整，0 溢出 | 通过 |
| `round-3/01-detail-jnr-seiji-desktop-1440x900-dark.png` | 桌面打开青磁纹长名票详情（dark） | `1440×900` / dark | `zh-CN` | 石墨深底、票面维持本色、文字高对比度 | 深石墨衬托青磁票面边缘清晰，浅色控件文字清晰可读，0 溢出 | 通过 |
| `round-3/02-detail-showa-b-desktop-1440x900-light.png` | 桌面打开昭和硬券详情（light） | `1440×900` / light | `ja` | 日语长名完整、右缘剪口与页眉间隙清晰 | 页眉「入鋏切欠きオリジナル様式」与横线间距舒展，右缘剪口在浅衬底上清晰可辨，0 溢出 | 通过 |
| `round-3/02-detail-showa-b-desktop-1440x900-dark.png` | 桌面打开昭和硬券详情（dark） | `1440×900` / dark | `ja` | 深底突显右缘咬合缺口、日期与印章无遮挡 | 深色衬底把右侧剪票钳口勾勒锐利，印章、日期与水印互不干扰，0 溢出 | 通过 |
| `round-3/03-detail-kansai-maroon-desktop-1440x900-light.png` | 桌面打开栗色脱离快照详情（light） | `1440×900` / light | `en` | 英文长站名无截断、诚实说明脱离快照不可生海报 | 票下与右栏均提示脱离快照状态且隐藏海报生成按钮，英文两行折行整洁，0 溢出 | 通过 |
| `round-3/03-detail-kansai-maroon-desktop-1440x900-dark.png` | 桌面打开栗色脱离快照详情（dark） | `1440×900` / dark | `en` | 深底高对比度、琥珀提示条可读、栗色卡面清晰 | 暗色界面琥珀边条与栗色金框对比明确，所有字段清晰，0 溢出 | 通过 |
| `round-3/04-album-desktop-1440x900-light.png` | 桌面打开三款收藏票列表（light） | `1440×900` / light | `zh-CN` | 三款同屏排列、关联与脱离徽章分明、各具硬水印 | 两列卡片排列整齐，三张独立渲染互不干扰，脱离快照附注清楚，0 溢出 | 通过 |
| `round-3/04-album-desktop-1440x900-dark.png` | 桌面打开三款收藏票列表（dark） | `1440×900` / dark | `zh-CN` | 深色主题下卡片、徽章与票面对比清晰 | 三张票面维持原色且边框分明，无控制台报错，0 溢出 | 通过 |
| `round-3/05-poster-preview-desktop-1440x900-light.png` | 桌面打开高清旅程海报预览（light） | `1440×900` / light | `ja` | 海报居中完整展示、统计真实、底部水印清晰 | 轨迹首尾显示完整日语站名，44 未知段独立横条对齐良好，底部余白匀称，0 溢出 | 通过 |
| `round-3/05-poster-preview-desktop-1440x900-dark.png` | 桌面打开高清旅程海报预览（dark） | `1440×900` / dark | `ja` | 暗色海报面板层次清晰、朱红点亮线与水印对比足 | 暗色海报卡片层级分明，朱红点亮轨迹醒目，水印完整，0 溢出 | 通过 |
| `round-3/06-detail-showa-b-mobile-390x844-light.png` | 手机窄屏打开昭和硬券详情（light） | `390×844` / light | `ja` | 单列垂直堆叠、剪口与水印可见、无横向滚动 | 票面居中完整、右缘剪口与水印清晰，下方切换与下载按钮触控高度充分，overflow 0px | 通过 |
| `round-3/06-detail-showa-b-mobile-390x844-dark.png` | 手机窄屏打开昭和硬券详情（dark） | `390×844` / dark | `ja` | 暗色窄屏布局整齐、按钮对比充足 | 暗色窄屏按钮边界清晰、无挤压截断，overflow 0px | 通过 |
| `round-3/07-poster-download-mobile-390x844-light.png` | 手机窄屏打开海报下载入口（light） | `390×844` / light | `en` | 英文下载按钮置顶清晰、海报内文字不越界 | 下载入口置于海报上方一触可达，海报内全宽 `44 segment(s)...` 横条与站名均在边界内，overflow 0px | 通过 |
| `round-3/07-poster-download-mobile-390x844-dark.png` | 手机窄屏打开海报下载入口（dark） | `390×844` / dark | `en` | 暗色窄屏下载按钮与海报预览无错位 | 暗色按钮反白清晰，英文全宽未知里程横条与底部水印清晰，overflow 0px | 通过 |

## 4. Contract Requests

无跨包契约缺口（现有 `@senkiro/contracts` 的 `CommemorativeTicket`、`JourneyTicketCandidate`、`JourneyPosterInput`、`JourneyAccess` 与 `assertValidCommemorativeTicket` 完全满足需求）。

仅作 Wave 2 接线提醒：当 W2 在 `apps/web/src/modules/TicketsModule.tsx` 正式挂载 `TicketMuseum` 时，需在 `apps/web/package.json` 的 `dependencies` 加入 `"@senkiro/ticket-museum": "workspace:*"` 并将 `apps/web/src/features/tickets-museum/ticket-museum-api.ts` 切换为包名导入；如需显示 JR 第 86 条特定都区市内名称，应通过 `resolveCityZoneEvidence` 传入来自路由/运价引擎的中心站营业公里与非折返核验证据。

## 5. Open-Source & Honesty Self-Check

- [x] 无 API 密钥、Token、`.env` 或 `data/raw/` 入库；无任何 `.png` 截图入库。
- [x] 未编造车站、规则或里程事实；JR 第 86 条项号按官方条文第 4/5/6 号核实并在缺少合格证据时一律回退实站名；海报诚实披露 `unknownKmSegments` 并在零分母时显示「无已知营业里程」。
- [x] 唯一渲染与导出链通过能力封印绑定受控渲染器并永久绘制可见 `SAMPLE · 記念用 · 乗車不可`，`allowsBarcode: false`；全部三款模板及海报经正对照校准的 `zxing-wasm` 扫测（QRCode / Aztec / Code128 / PDF417）均为 `0` 检出；未复制任何铁路公司官方标志、印章或真实车票排版资产。

## 6. Resume Instructions

无待续步骤。请总控按 `docs/dispatch/HANDOFF_PROTOCOL.md` 核验本地分支 `feat/p3-ticket-museum`、本报告提交后的最终 SHA 与 `ownedPaths` 范围后合入 `integration/phase-3`。
