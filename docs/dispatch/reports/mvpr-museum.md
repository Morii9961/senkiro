# Dispatch Report — P3.5-W1-S4 · 票种与纪念票收藏（mvpr-museum）

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/mvpr-museum`
- **Base Commit**: `a471ffe7352ff64664e348b0a02742cd4fa27baf`（W0 合入后的 Wave 1 放行提交，即改写前的 `626cc85`）
- **Head Commit**: 本报告所在提交，父提交为 `41524739216e2447bf430cd0154f9ba58b387fd5`（M4/M5 视觉修复与复拍绿灯代码提交）
- **Model Used**: Claude Opus 5.5（M0–M2，2026-12-05 至 12-06）；Gemini 4 Neon（M3–M5 与定稿，2026-12-06）
- **集成目标**: `integration/phase-3.5`；合并与推送由总控负责

## 0. 历史改写与 SHA 换算

2026-12-05 总控按 Morii 授权改写了全库署名（见集成树 `docs/dispatch/mvp-revision/commit-attribution.md`、`commit-sha-map.csv`），文件内容不变，SHA 变化。本分支历史与接续提交链：

| 提交 / 旧 SHA | 新 SHA | 说明 |
|---|---|---|
| `626cc85` | `a471ffe7352ff64664e348b0a02742cd4fa27baf` | 开工基线。`git diff 626cc85 a471ffe` 为空 |
| `11d6a50` | `9a3af95347c6396adb324f8caa22f508839dea27` | 首次暂停报告（Claude） |
| `91e3bc0` | `b862a91976e1cb870cbf5a78258079a0c098f825` | M1 包内票种与票面（Claude） |
| — | `ea5ae46cdec207c9db458e135ef4f0e713772a26` | M2 Web 收藏流程与分联（Claude） |
| — | `1cd65744188f23f110af7f9fc84a37e91df90eac` | 交接暂停报告（Claude） |
| — | `b35e82bf9f43002743c9c16d7ef9a9a805e6862b` | M3 预览夹具与 Web 单测（Gemini） |
| — | `41524739216e2447bf430cd0154f9ba58b387fd5` | M4/M5 E2E 审计抓拍扩展、视觉修复与复拍（Gemini） |

署名按集成树 `docs/dispatch/HANDOFF_PROTOCOL.md` 第 2 节第 5 条执行：原 Claude 提交仅署 Claude，本轮 Gemini 实际参与的提交仅署 Gemini，未合回旧历史。

## 1. Owned Paths Check

- 全部改动在 `ownedPaths` 内：`YES`
- `git diff --name-only a471ffe7352ff64664e348b0a02742cd4fa27baf...HEAD`（21 个文件）：
  - `apps/web/src/features/tickets-museum/{FaceFieldTable.tsx,TicketMuseum.tsx,face-messages.ts,index.ts,museum.module.css,ticket-face-store.ts,ticket-museum-api.ts}`
  - `apps/web/tests/tickets-museum/{e2e-and-capture.mjs,fixture-access.ts,ticket-museum.test.tsx}`
  - `apps/web/tests/tickets-museum/preview/{index.html,main.tsx}`
  - `docs/dispatch/reports/mvpr-museum.md`
  - `packages/ticket-museum/src/{city-zone.ts,export.ts,fare-products.ts,index.ts,layout-text.ts,render-face.ts,render-poster.ts}`
  - `packages/ticket-museum/tests/fare-faces.test.ts`
- `git diff --check a471ffe7352ff64664e348b0a02742cd4fa27baf...HEAD` 退出 0（无输出）。未改共享契约、SQLite、路由、正式全页、根配置或 `pnpm-lock.yaml`，仓库内未提交任何 `.png` / `.svg` / 临时文件。

## 2. Milestones

- [x] **M0 开工核对**：路径、分支、HEAD、干净状态（`9a3af95`）。
- [x] **M1 包内券种与票面**（`b862a91`）
  - `fare-products.ts`：四种显式券种 `jr-fare`、`jr-ltd-exp-unreserved`、`jr-ltd-exp-reserved`、`private-fare`，加上旧票用的 `legacy-unrecorded`。字段状态分 `ride-confirmed`、`quote-verified`、`product-rule`、`missing`。`buildMuseumTicketFace` 不估算任何值；`validateMuseumTicketFace` 拒绝未知键、标记注入、格式错误及该券种不记录的字段。
  - `city-zone.ts`：新增 `productKind`，只有 `jr-fare` 可印区域名；每个端点返回 `applied | not-in-zone | same-zone | not-fare-ticket | insufficient-evidence` 并保留实站 ID；新增 `listZoneStationTable()` 交 W2；规则来源注记对齐 JR 西 2026-10-01 约款。
  - `render-face.ts`：四种原创版式，统一 860×500 画布，底部 54 px 水印带，经封印入口 `renderTicketFaceSvg`、`exportTicketFace{Svg,Png}`、`renderPosterWithFaceSvg`、`exportPosterWithFace{Svg,Png}` 导出；旧三款 `templateId` 渲染不变。
  - `layout-text.ts`：`wrapTicketText` 支持字号档位参数，并新增日语行首禁则（`ー` 等）与中文单字末行保护，防止长站名断词生硬或孤字成行。
- [x] **M2 Web 收藏流程**（`ea5ae46`）
  - 收藏时显式选择基础券（`jr-fare`、`private-fare`、`legacy`）与 JR 附加券（无、自由席特急券、指定席特急券）；私铁附加券明确不出票面原因。
  - 每一联单独预览并展示 `FaceFieldTable` 与区域名/实站原因，分别保存为独立 `CommemorativeTicket`。
  - 可选 `TicketFaceStore`（`ticket-face-store.ts`，含 `createMemoryTicketFaceStore` 与 `sanitizeFaceRecords`）；宿主不注入时显示提示，重开按 `templateId` 恢复显示。
  - 详情页支持同程分联切换、实乘站及原 ID、票种依据与说明；导出与海报自动走票种封印入口。
- [x] **M3 预览夹具与 Web 单测**（`b35e82b`）
  - `apps/web/src/features/tickets-museum/index.ts` 补充导出 `FaceFieldTable`、`FACE_MESSAGES`、`createMemoryTicketFaceStore`、`sanitizeFaceRecords` 等。
  - `fixture-access.ts` 保留旧快照（`fixture-showa-2`）与脱离原记录（`fixture-maroon-detached`），新增「证据不足的区域名」（京都 → 天王寺，`farePaidYen: null`，未使用 ¥1,200）、「`jr-fare` 区域名正例」（新大阪 → 东京夹具，556.4 km 证据）、「指定席特急」（天王寺 → 关西空港）及 6 张预置票种票面、内存 `faceStore`、`resolveFixtureFaceContext`、`fixtureStationLabel`。
  - `preview/main.tsx` 支持 `faces=0`、`base=`、`addon=`。
  - `ticket-museum.test.tsx` 扩至 10 项全绿（覆盖两联预览与「留空」、`faceStore` 保存重开分联切换与原站 ID、无 store 回退、京都→天王寺 `insufficient-evidence` 与私铁附加券说明、损坏 face 记录降级）。
- [x] **M4 S4 成品、真实下载与四码校验**（`4152473`）
  - `e2e-and-capture.mjs` 完成 `zxing-wasm` 四码（QRCode / Aztec / Code128 / PDF417）阳性对照校准。
  - Chromium / Firefox / WebKit 三浏览器全流程回归无报错通过。
  - 真实浏览器下载 6 组（4 种票面 + 脱离旧票 + 组合海报）SVG 与 2x PNG（1720×1000 / 2160×2760），校验精确水印、无违禁标签/外链、无 ¥1,200、四码扫描 0 命中，并全部逐件打开核查。
- [x] **M5 S5 双主题实拍复拍与定稿报告**（`4152473` + 本提交）
  - 1440×900（7 景 × 2 主题 = 14 张）与 390×844（4 景 × 2 主题 = 8 张）共 22 张，首轮 `p35-round-1` 逐张打开发现 3 类视觉问题后保留原图，在 `ownedPaths` 内修复并运行 `--round=p35-round-2` 同机位复拍，复检 0 ISSUE。

## 3. Verification Results (Real Runs Only)

2026-12-06 在最终代码状态（`41524739216e2447bf430cd0154f9ba58b387fd5`）复跑全部分包检查（Windows 11，Node v24.15.0，pnpm 10.33.0）：

| 命令（工作目录） | 退出码 | 结果 |
|---|---|---|
| `pnpm exec tsc -p tsconfig.json --noEmit`（`packages/ticket-museum`） | 0 | 无报错 |
| `pnpm exec biome check --error-on-warnings .`（`packages/ticket-museum`） | 0 | 21 文件无问题 |
| `pnpm exec vitest run`（`packages/ticket-museum`） | 0 | 6 文件 43 项全过（`barcode-calibration` 2、`export-guard` 4、`guards-and-templates` 16、`fare-faces` 12、`city-zone` 6、`poster` 3） |
| `pnpm exec tsc -p tsconfig.json --noEmit`（`apps/web`） | 0 | 无报错 |
| `pnpm exec biome check --error-on-warnings src/features/tickets-museum tests/tickets-museum`（`apps/web`） | 0 | 14 文件无问题 |
| `pnpm exec vitest run tests/tickets-museum`（`apps/web`） | 0 | 1 文件 10 项全过 |
| `$env:SENKIRO_TICKET_PREVIEW_PORT=27548; node apps/web/tests/tickets-museum/e2e-and-capture.mjs --round=p35-round-2`（根目录） | 0 | 四码校准通过；Chromium 156 / Firefox 157 / WebKit 27.2 三浏览器全流程通过；6 组导出 SVG+PNG 审计 0 命中；22 张双主题截图 0 横向溢出 / 0 报错 |
| `git diff --check a471ffe7352ff64664e348b0a02742cd4fa27baf...HEAD`（根目录） | 0 | 无输出 |
| `git status --short`（根目录） | 0 | 干净（仅本报告待提交，无未跟踪导出/图像文件） |

**未运行（交由总控 / Exit 在集成分支全仓统一执行）**：根级 `pnpm check`、`pnpm build`、`pnpm test`、`apps/web` 全量 `vite build` 与全站 `tests/e2e/`（本单按 `ownedPaths` 聚焦票册包与票册 Web 特性，未触发其他模块或跨区测试）。

## 4. S0 取样矩阵（图 12–14 对照与版式依据）

**图 12**（TKT-LOCAL-12）是 SENKIRO 旧界面：只有「京都站（JR西日本）→ 大阪」、日期和「席别：未指定」，没有券种，也没有发行方和金额。产品上保留预览与保存分离、档案号和固定水印。

**普通乘车券**（13A 实物局部 + TKT-JRW-BASE 规章图式）：发行方 → 券种标题「乗車券 (FARE TICKET)」→ 发站 → 到站（特定都区市内可印区域名）→ 经由 → 有效期 → 金额 → 发售站与日期。13A 下半部被遮挡，站对、金额、日期、纸幅均为空。本单记录：发行方、标题、区间、乘车日、金额；经由、有效期、发售站没有可靠来源，不印。

**自由席特急券**（13B 实物）：号码 → 英日券种「LTD. EXP. TICKET (NON-RESERVED) 自由席特急券」→ 京都▶天王寺 → 金额 → 「发售当日有效 / 同一列车自由席限一次」。本单记录：发行方、标题、区间、乘车日、金额，条款按 `product-rule` 印出。**¥1,200 只属于那张实物，未在任何夹具或产品中用作报价。**

**指定席特急券**（TKT-JRW-RES 规章图式，14A/B 在八社范围外只参考分组）：第 1 行券种 → 第 2 行区间 → 第 3 行乘车日、发到时刻、列车名号、车厢座位 → 金额 → 发售信息。本单记录：发行方、标题、区间、乘车日、发到时刻、列车名号、车厢、座位、金额。

| 来源样例 | 字段顺序 / 字重 / 纸幅 | 原创模板 | 对应场景 |
|---|---|---|---|
| TKT-JRW-BASE（图式）、13A（实物） | 发行方框 → 日英标题 → 粗体大字站名加罗马字 → 金额右置；规章 5.75×3 cm | `jr-fare`，浅橙纸，原创菱格底纹 | JR 普通乘车，可印区域名 |
| 13B（实物） | 英文小标题 → 日文券种加下划线 → ▶ → 金额 → 两条条款 | `jr-ltd-exp-unreserved`，同纸色 | JR 自由席附加 |
| TKT-JRW-RES（图式）、14A（范围外实物） | 居中标题 → 区间 → 规格行 → 金额，加横向色带；图式 17.78×6.7 cm | `jr-ltd-exp-reserved`，浅青纸 | JR 指定席附加 |
| TKT-HSN-BASE（站对图式）、TKT-KHN-BASE、TKT-OSM-BASE | 顶行运营方 → 站对 → 金额，两侧竖排日期；3.0×5.75 cm | `private-fare`，灰白纸 | 私铁单程 |

纸色和底纹都是原创区分，不代表发行色；不复刻官方底纹、JR 标、公章、真实票号或可机读码。所有样图状态均为「仅参考」，无再分发授权（`tickets.md` 授权表）。

### 八社覆盖矩阵（`OPERATOR_COVERAGE`）

| 运营方 | 基础券证据 | 附加券证据 | 本单票面 |
|---|---|---|---|
| JR 西日本 | 规章图式 + 13A 局部实物 | 自由席实物 13B；指定席规章图式 | `jr-fare`、两种特急券 |
| JR 东海 | 仅产品说明 | EX 座席凭条示意（非乘车券） | 借用 JR 通用版式；一体式 EX 不出票面 |
| 阪急 | 条文 + 购票流程 | PRiVACE 条文 | `private-fare` 通用版式 |
| 京阪 | 官方图式 | Premium Car/Liner 图式（细字不足、未授权） | `private-fare` |
| 近铁 | 条文，图式省略 | 特急券条文 | `private-fare` 通用版式 |
| 阪神 | 官方图式（含站对） | 未查 | `private-fare` |
| Osaka Metro | 官方图式 | 一日券条文 | `private-fare` |
| 京都市交通局 | 乘车说明，图样未知 | 一日券 FAQ | `private-fare` 通用版式 |

**仍欠来源**：阪急、近铁、京都市交通局的实际纸券样张；JR 东海的独立普通券与分开的附加券样；可公开再用的实物照片及逐项授权；私铁附加券的可辨图式。

## 5. 交 W2 的字段布局与区域名对照

**字段布局**：每种券的 `recordedFacts` 顺序即票面印字顺序。`describeFaceFields()` 输出「字段 → 值 → 状态 → 来源」，UI 的字段表与它同源。

**区域名 ↔ 实站 ID**（`listZoneStationTable()`，ID 省略前缀 `sk:station:kansai:`）：

| 区域 | 中心站 | 成员站 ID |
|---|---|---|
| 京都市内 | `jr-west-kyoto` | `jr-central-kyoto`、`jr-west-kyoto`、`jr-west-tofukuji`、`jr-west-yamashina` |
| 大阪市内 | `jr-west-osaka` | `jr-central-shinosaka`、`jr-west-jr-namba`、`jr-west-kitashinchi`、`jr-west-kyobashi`、`jr-west-osaka`、`jr-west-shinosaka`、`jr-west-tennoji` |
| 神戸市内 | `jr-west-kobe` | `jr-west-kobe`、`jr-west-sannomiya` |

区域名只在以下条件全部满足时印出：`productKind === 'jr-fare'`（或旧调用方证据 `isVerifiedJrOrdinaryJourney`）、两端不在同一区域、中心站营业公里严格大于 200、已核实不出区再入、有来源。保存的票只改显示名，真实站 ID 留在乘车记录里，详情页可见。

**大都市近郊区间**：与第 86 条分立，不合并进城市区域标签判定（`jr-rules.md` 第 154、156、157 条）。

**已覆盖的规则反例**（`fare-faces.test.ts` 与 `city-zone.test.ts`）：200.0 回退、200.1 适用；特急券和私铁券在 556.4 km 证据下仍印实站；同区（大阪→天王寺）；非 JR 成员（Osaka Metro 天王寺）；`null`、`NaN`、`Infinity` 的营业公里；出区再入为 true 或 null；来源为空白。同一程里，乘车券印「大阪市内」，特急券印「大阪」。

## 6. Contract Requests

当前契约没有券种字段，以下请求均未实施，等总控冻结字段后由授权窗口实现：

1. `CommemorativeTicket.fareProductKind: 'jr-fare' | 'jr-ltd-exp-unreserved' | 'jr-ltd-exp-reserved' | 'private-fare' | null`。`null` 表示旧票。
2. `CommemorativeTicket.face`：可空对象，结构同 `MuseumTicketFace`（发行方、列车名号、发到时刻、车厢、座位、金额，各带 `value/status/sourceRef`）。
3. `CommemorativeTicket.partSet: { setId: string; part: number; partCount: number } | null`，用于同程分联。
4. （可选）`JourneyTicketCandidate` 带上 Route 的已核实报价与发行运营商。目前用 `resolveFaceContext` 由宿主注入。

**旧票显示与恢复映射**：v1 的三个 `templateId` 原样渲染，`fareProductKind = null`，详情显示「未记录票种」。新票保存时 `templateId` 按券种回退（JR → `jnr-seiji`，私铁 → `kansai-maroon`）；备份恢复后若缺少 `face`，就按该 `templateId` 显示，不丢票。`face` 校验失败时，`sanitizeFaceRecords` 丢弃该记录并按旧版显示。在契约落地前，生产页没有 `face` 持久化。

## 7. S4 真实导出件清单与四码校验证据

目录：`apps/web/playwright-report/p3-ticket-museum/exports/`（已忽略，未入库）。
四码阳性对照校准结果（`zxing-wasm/full`）：`QRCode` (`CALIBRATE-QR-SENKIRO`)、`Aztec` (`CALIBRATE-AZTEC-SENKIRO`)、`Code128` (`CALIBRATE-C128`)、`PDF417` (`CALIBRATE-PDF417-SENKIRO`) 全部写入并成功解码。

| 导出文件对（SVG + PNG） | PNG 尺寸 | 水印 / 安全校验 | 四码扫描 | 逐件打开目检观察 |
|---|---|---|---|---|
| `ticket-jr-fare.{svg,png}` | 1720×1000 | 含精确水印；无外链/违禁标签/¥1,200 | 0 命中 | `JR東海`、`乗車券 (FARE TICKET)`、`大阪市内 ▶ 東京（フィクスチャ）`、`乗車日 2026年12月5日`，无金额，斜向与底带水印清晰 |
| `ticket-jr-ltd-exp-unreserved.{svg,png}` | 1720×1000 | 含精确水印；无外链/违禁标签/¥1,200 | 0 命中 | `JR西日本`、`LTD. EXP. TICKET (NON-RESERVED) 自由席特急券`、`京都 ▶ 天王寺`、两条条款，无 ¥1,200，布局对照 13B 清晰 |
| `ticket-jr-ltd-exp-reserved.{svg,png}` | 1720×1000 | 含精确水印；无外链/违禁标签/¥1,200 | 0 命中 | `JR西日本`、`特急券 LTD. EXP. (RESERVED)`、`天王寺 → 関西空港`、`12月4日 (09:15発) (09:50着)`、`4号車 7番A席`、`はるか 11号 (fixture)`，浅青底与横向色带层次分明 |
| `ticket-private-fare.{svg,png}` | 1720×1000 | 含精确水印；无外链/违禁标签/¥1,200 | 0 命中 | `阪神電車`、左竖排 `2026年12月2日`、`鳴尾・ / 武庫川女子大前 — 尼崎センター / プール前`（复拍修正片假名行首 `ー`）、`190円`，完整无省略号 |
| `ticket-legacy-detached.{svg,png}` | 1720×1000 | 含精确水印；无外链/违禁标签/¥1,200 | 0 命中 | 旧版 `kansai-maroon`、`SNAPSHOT: Detached snapshot (preserved)`、`Tenjimbashisuji 6-chome (Hankyu) → Namba (Osaka Metro)`，印章与双水印刷正常 |
| `journey-poster-hd.{svg,png}` | 2160×2760 | 含精确水印；无外链/违禁标签/¥1,200 | 0 命中 | 内嵌 `jr-fare`（`大阪市内`）、点亮轨迹条、6 格统计卡、44 未披露区间声明、实乘摘要（`支払運賃: 未記録`）及海报底带水印均对齐清晰 |

## 8. S5 UI 双主题实拍与复拍记录

- **首轮 `p35-round-1`**（保留原图于 `apps/web/playwright-report/p3-ticket-museum/p35-round-1/`）：共 22 张（1440×900 7 景×2 + 390×844 4 景×2），全部 `overflowPx: 0`、`errors: 0`、窄屏 8 张全过；桌面端逐张打开发现 3 类视觉问题：
  1. 深色主题下 `.primaryButton` 与 `.button[aria-pressed="true"]` 沿用 `--sk-color-sign`（`#0e1014`）比次级按钮更暗，且 `.input::placeholder` 对比偏低；
  2. `.posterStage` 限宽 `min(100%, 19rem, 37dvh)` 导致桌面海报预览偏小，深色模式下小号灰字辨识较弱；
  3. 私铁长站名 `尼崎センタープール前` 与中文 `尼崎汽艇比赛场前` 在 `splitLongToken` 下出现行首 `ー`（`プール` 断开）与单字末行 `前`。
- **修复与同机位复拍 `p35-round-2`**（`apps/web/playwright-report/p3-ticket-museum/p35-round-2/`，manifest: `manifest-p35-round-2.json`）：修复 `museum.module.css`、`preview/main.tsx`、`render-poster.ts` 与 `layout-text.ts` 后原机位重拍全部 22 张并逐张目检，全部 PASS：

| 机位文件（均含 `-light.png` 与 `-dark.png`） | 视口 / 语言 | 溢出 / 报错 | 复拍视觉核查结论 |
|---|---|---|---|
| `01-jr-fare-zone-desktop-1440x900` | 1440×900 / `ja` | 0 px / 0 | PASS：区域名 `大阪市内` 与 `東京（フィクスチャ）` 清晰，深色主按钮反白区分明确 |
| `02-jr-unreserved-desktop-1440x900` | 1440×900 / `ja` | 0 px / 0 | PASS：自由席双行标题、条款与 1/2·2/2 分联高亮均清晰 |
| `03-jr-reserved-desktop-1440x900` | 1440×900 / `ja` | 0 px / 0 | PASS：指定席 10 行字段表、时刻车席与深色分联反白正常 |
| `04-private-fare-desktop-1440x900` | 1440×900 / `ja` | 0 px / 0 | PASS：已修复为 `尼崎センター / プール前`，无行首 `ー` |
| `05-album-desktop-1440x900` | 1440×900 / `zh-CN` | 0 px / 0 | PASS：9 张收藏卡含 3 类保留例，私铁中文已修复为 `尼崎汽艇比赛 / 场前` |
| `06-poster-preview-desktop-1440x900` | 1440×900 / `ja` | 0 px / 0 | PASS：海报预览增至 ~544 px 宽一屏完整可见，深色辅助文字 `#c6ceda` 清晰 |
| `07-collect-parts-desktop-1440x900` | 1440×900 / `zh-CN` | 0 px / 0 | PASS：JR+指定席双联实时预览、深色 placeholder 与选中态均清晰 |
| `08-long-station-detail-mobile-390x844` | 390×844 / `ja` | 0 px / 0 | PASS：长站名与 `hanshin-ksj-006975` 自然折行，表格芯片不挤压不换行 |
| `09-sibling-parts-mobile-390x844` | 390×844 / `zh-CN` | 0 px / 0 | PASS：窄屏分联切换热区充足，深色选中态反白分明 |
| `10-download-mobile-390x844` | 390×844 / `zh-CN` | 0 px / 0 | PASS：实测点击导出 SVG，显示「已本地导出 SVG（860×500）」状态条 |
| `11-return-album-mobile-390x844` | 390×844 / `zh-CN` | 0 px / 0 | PASS：点击返回收藏册单列卡片完整，每张均带水印与清晰按钮 |

## 9. 交 Exit 清单（引用路径、旧链接与恢复验证）

1. **组件与端口引用路径**：
   - Barrel 入口：`apps/web/src/features/tickets-museum/index.ts`（导出 `TicketMuseum`、`TicketMuseumProps`、`TicketFaceStore`、`TicketFaceRecord`、`createMemoryTicketFaceStore`、`sanitizeFaceRecords`、`FaceFieldTable`、`FACE_MESSAGES` 等）；
   - 生产挂载点：`apps/web/src/features/journey/WebJourneyViews.tsx` 第 29–33 行与第 80–90 行（目前仅传入 `access`、`journeyQuery`、`lang`、`theme`、`stationLabel`；待共享契约升级或 Exit 接入持久化 `faceStore` 与 Route 的 `resolveFaceContext` / `resolveCityZoneEvidence`）；
   - 包级区域对照表：`packages/ticket-museum/src/city-zone.ts` `listZoneStationTable()`。
2. **旧链接兼容性（`ticket-museum` 别名）**：
   - `apps/web/src/app/router.tsx` 第 67–68 行保留 `/ticket-museum` 别名重定向（当前跳转至 `{ module: 'tickets', view: 'museum' }`）。Exit 在按反馈 #8、#11 将纪念票收藏正式迁入「个人记录 / 足迹 → 收藏册」全页壳后，须保留 `ticket-museum` 别名直达与返回逻辑。
3. **旧票与备份恢复验证**：
   - 既有 v1 三个 `templateId`（`jnr-seiji`、`showa-b-ticket`、`kansai-maroon`）渲染链路与全部既有单测保持通过；
   - 已通过 `ticket-museum.test.tsx` 与 `e2e-and-capture.mjs`（`?faces=0`）实测：无 `faceStore` 时明确提示并可正常保存，重开后按 `fallbackTemplateId`（`jnr-seiji` / `kansai-maroon`）展示不丢票；`face` 校验损坏时 `sanitizeFaceRecords` 自动丢弃损坏 `face` 降级回旧版样式不崩溃。

## 10. Open-Source & Honesty Self-Check

- [x] 未提交密钥、`.env`、raw 数据或 `.png`/`.svg` 临时产出；原图只读，未复制进仓库
- [x] 没有编造站、价、时刻：金额只来自带来源的报价或单券 `farePaidYen`；时刻、车厢、座位只来自旅客录入；缺值不印；未使用 `¥1,200`
- [x] 永久水印 `SAMPLE · 記念用 · 乗車不可` 和 `allowsBarcode: false` 不变；所有出口走封印入口并拒绝克隆与隐藏参数
- [x] 真实下载件的四码（QRCode / Aztec / Code128 / PDF417）阳性对照校准通过且扫描全部零命中
- [x] 已知限制沿用诚实披露：一组两联若第二联保存失败，第一联留在收藏册且界面报错不回滚；`seatClassLabel` 仍为自由备注；一体式 Smart EX 商品不出票面；生产页待契约落地前无 `face` 持久化
