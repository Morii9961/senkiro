# Dispatch Report — P3.5-W1-S4 · 票种与纪念票收藏（mvpr-museum）

- **Status**: `PAUSED_QUOTA`（换手续做：Morii 于 2026-12-06 指定由 Gemini 4 Neon 接手）
- **Branch**: `feat/mvpr-museum`
- **Base Commit**: `a471ffe7352ff64664e348b0a02742cd4fa27baf`（W0 合入后的 Wave 1 放行提交，即改写前的 `626cc85`）
- **Head Commit**: 本报告所在提交，父提交为 `ea5ae46cdec207c9db458e135ef4f0e713772a26`（最近一次绿灯代码提交）
- **Model Used**: Claude Opus 5.5（2026-12-05 至 12-06，两段）
- **集成目标**: `integration/phase-3.5`；合并与推送由总控负责

## 0. 历史改写与 SHA 换算

2026-12-05 总控按 Morii 授权改写了全库署名（见集成树 `docs/dispatch/mvp-revision/commit-attribution.md`、`commit-sha-map.csv`），文件内容不变，SHA 变化。本分支相关对照：

| 旧 SHA | 新 SHA | 说明 |
|---|---|---|
| `626cc85` | `a471ffe` | 开工基线。`git diff 626cc85 a471ffe` 为空 |
| `11d6a50` | `9a3af95` | 首次暂停报告。树相同，改写时去掉了 Gemini 行 |
| `91e3bc0` | `b862a91` | 包内里程碑。本窗口只改提交信息，删除误加的 Gemini 署名，树相同（`git diff` 为空），未推送 |

署名规则已改为**按实际贡献署名**（集成树 `docs/dispatch/HANDOFF_PROTOCOL.md` 第 2 节第 5 条），不再统一加 Gemini。本分支三个提交只署 Claude。接手方只在自己实际参与的提交中署经核实的自身身份。不要合回旧历史。

## 1. Owned Paths Check

- 全部改动在 ownedPaths 内：`YES`
- `git diff --name-only a471ffe...HEAD`（不含本报告提交）：
  - `apps/web/src/features/tickets-museum/{FaceFieldTable.tsx,TicketMuseum.tsx,face-messages.ts,museum.module.css,ticket-face-store.ts,ticket-museum-api.ts}`
  - `docs/dispatch/reports/mvpr-museum.md`
  - `packages/ticket-museum/src/{city-zone.ts,export.ts,fare-products.ts,index.ts,layout-text.ts,render-face.ts,render-poster.ts}`
  - `packages/ticket-museum/tests/fare-faces.test.ts`
- `git diff --check a471ffe...HEAD` 无输出。未改共享契约、SQLite、路由、根配置和 lockfile。

## 2. Milestones

- [x] **M0 开工核对**：路径、分支、HEAD、干净状态（见 §0 和首次暂停报告 `9a3af95`）。
- [x] **M1 包内券种与票面**（`b862a91`）
  - `fare-products.ts`：四种显式券种 `jr-fare`、`jr-ltd-exp-unreserved`、`jr-ltd-exp-reserved`、`private-fare`，加上旧票用的 `legacy-unrecorded`。每种都列了 W0-S2 证据 ID、记录哪些字段、是否允许区域名、保存时回退到哪个 templateId。字段状态分四种：`ride-confirmed`、`quote-verified`、`product-rule`、`missing`。`buildMuseumTicketFace` 不估算任何值。`validateMuseumTicketFace` 拒绝未知键、标记注入、格式错误，以及该券种不记录的字段。
  - `city-zone.ts`：新增 `productKind`，只有 `jr-fare` 能印区域名。每个端点返回原因 `applied | not-in-zone | same-zone | not-fare-ticket | insufficient-evidence`，同时保留真实站 ID。新增 `listZoneStationTable()` 交 W2。规则来源注释改指 JR 西 2026-10-01 约款。
  - `render-face.ts`：四种原创版式，统一 860×500 画布，底部 54 px 水印带。经封印入口导出：`renderTicketFaceSvg`、`exportTicketFace{Svg,Png}`。海报用 `renderPosterWithFaceSvg`、`exportPosterWithFace{Svg,Png}`。旧三款 templateId 渲染不变。
  - `layout-text.ts`：`wrapTicketText` 增加可选字号档位参数，默认值不变。
- [x] **M2 Web 收藏流程**（`ea5ae46`）
  - 收藏时必须显式选择券种：基础券为 JR 乘车券、私铁普通券或旧版样式（默认旧版，保持旧流程和旧测试）。附加券为无、自由席特急券或指定席特急券，只对 JR 开放。私铁附加券给出不出票面的原因。
  - 每一联单独预览，并显示区域名或实站原因、字段与依据表（`FaceFieldTable`），各自保存为独立的 `CommemorativeTicket`。
  - 指定席可录入发车/到达时刻、车厢、座位，留空则不印。
  - 新增可选的 `TicketFaceStore` 端口（`ticket-face-store.ts`，含内存实现与 `sanitizeFaceRecords`）。宿主不注入时显示提示，重开后按旧版 templateId 显示。
  - 详情页：同程分联切换、实乘站及原 ID、票种依据、票种固定说明、旧票提示。导出与海报自动选择票种入口。
  - 新增 props：`faceStore`、`resolveFaceContext`、`initialCollectBase`、`initialCollectAddOn`。
- [ ] **M3 预览夹具与 Web 单测**：见 §8 第 2–3 步
- [ ] **M4 S4 成品、真实下载与四码校验**：见 §8 第 4 步
- [ ] **M5 S5 实拍 18+ 张与最终报告**：见 §8 第 5–6 步

## 3. Verification Results (Real Runs Only)

2026-12-06 在 `ea5ae46` 的工作区复跑（PowerShell/Git Bash，Windows 11，Node 24，pnpm 10.33.0）：

| 命令（工作目录） | 退出码 | 结果 |
|---|---|---|
| `pnpm exec tsc -p tsconfig.json --noEmit`（packages/ticket-museum） | 0 | — |
| `pnpm exec biome check --error-on-warnings .`（packages/ticket-museum） | 0 | 21 文件无问题 |
| `pnpm exec vitest run`（packages/ticket-museum） | 0 | 6 文件 43 项通过（开工基线 5 文件 31 项，新增 `fare-faces.test.ts` 12 项） |
| `pnpm exec tsc -p tsconfig.json --noEmit`（apps/web） | 0 | — |
| `pnpm exec biome check --error-on-warnings src/features/tickets-museum tests/tickets-museum`（apps/web） | 0 | 14 文件无问题 |
| `pnpm exec vitest run tests/tickets-museum`（apps/web） | 0 | 1 文件 5 项通过（旧流程回归） |
| `git diff --check a471ffe...HEAD` | 0 | 无输出 |

**目视检查**：四种票面的日文和英文 SVG 各一张，已在 Chromium 中拼成一张图逐张查看。临时图在会话草稿目录，未入库。检查后做了三处微调（金额贴近区间、私铁票面去掉重复日期、虚水印移离站名），微调后未重新拍图。

**未运行**：根级 `pnpm check/build/test`、`vite build`、`e2e-and-capture.mjs`、Playwright 下载、四码阳性对照及零检出、任何 UI 实拍。新 UI 只经过类型检查，还没有在浏览器里点过。

## 4. S0 取样矩阵（图 12–14 对照与版式依据）

**图 12**（TKT-LOCAL-12）是 SENKIRO 旧界面：只有「京都站（JR西日本）→ 大阪」、日期和「席别：未指定」，没有券种，也没有发行方和金额。产品上保留预览与保存分离、档案号和固定水印。

**普通乘车券记哪些事实**（13A 实物局部 + TKT-JRW-BASE 规章图式）：发行方 → 券种标题「乗車券 (FARE TICKET)」→ 发站 → 到站（特定都区市内可印区域名）→ 经由 → 有效期 → 金额 → 发售站与日期。13A 下半部被遮挡，站对、金额、日期、纸幅均为空。本单记录：发行方、标题、区间、乘车日、金额。经由、有效期、发售站没有可靠来源，不印。

**自由席特急券**（13B 实物）：号码 → 英日券种「LTD. EXP. TICKET (NON-RESERVED) 自由席特急券」→ 京都▶天王寺 → 金额 → 「发售当日有效 / 同一列车自由席限一次」。本单记录：发行方、标题、区间、乘车日、金额，条款按 `product-rule` 印出。**¥1,200 只属于那张实物，不得用作报价。**

**指定席特急券**（TKT-JRW-RES 规章图式按三行排列，14A/B 在八社范围外，只参考分组）：第 1 行券种 → 第 2 行区间 → 第 3 行乘车日、发到时刻、列车名号、车厢座位 → 金额 → 发售信息。本单记录：发行方、标题、区间、乘车日、发到时刻、列车名号、车厢、座位、金额。

| 来源样例 | 字段顺序 / 字重 / 纸幅 | 原创模板 | 对应场景 |
|---|---|---|---|
| TKT-JRW-BASE（图式）、13A（实物） | 发行方框 → 日英标题 → 粗体大字站名加罗马字 → 金额右置；规章 5.75×3 cm | `jr-fare`，浅橙纸，原创菱格底纹 | JR 普通乘车，可印区域名 |
| 13B（实物） | 英文小标题 → 日文券种加下划线 → ▶ → 金额 → 两条条款 | `jr-ltd-exp-unreserved`，同纸色 | JR 自由席附加 |
| TKT-JRW-RES（图式）、14A（范围外实物） | 居中标题 → 区间 → 规格行 → 金额，加横向色带；图式 17.78×6.7 cm | `jr-ltd-exp-reserved`，浅青纸 | JR 指定席附加 |
| TKT-HSN-BASE（站对图式）、TKT-KHN-BASE、TKT-OSM-BASE | 顶行运营方 → 站对 → 金额，两侧竖排日期和号码；3.0×5.75 cm | `private-fare`，灰白纸 | 私铁单程 |

纸色和底纹都是原创区分，不代表发行色。不复刻官方底纹、JR 标、公章、真实票号或可机读码。所有样图状态都是「仅参考」，无再分发授权（tickets.md 授权表）。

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

**区域名 ↔ 实站 ID**（`listZoneStationTable()`，旧表未改动）：

| 区域 | 中心站 | 成员站 ID |
|---|---|---|
| 京都市内 | `jr-west-kyoto` | `jr-central-kyoto`、`jr-west-kyoto`、`jr-west-tofukuji`、`jr-west-yamashina` |
| 大阪市内 | `jr-west-osaka` | `jr-central-shinosaka`、`jr-west-jr-namba`、`jr-west-kitashinchi`、`jr-west-kyobashi`、`jr-west-osaka`、`jr-west-shinosaka`、`jr-west-tennoji` |
| 神戸市内 | `jr-west-kobe` | `jr-west-kobe`、`jr-west-sannomiya` |

（ID 均省略前缀 `sk:station:kansai:`。）区域名只在以下条件全部满足时印出：`productKind === 'jr-fare'`（或旧调用方证据 `isVerifiedJrOrdinaryJourney`）、两端不在同一区域、中心站营业公里严格大于 200、已核实不出区再入、有来源。保存的票只改显示名，真实站 ID 留在乘车记录里，详情页可见。

**已覆盖的规则反例**（`fare-faces.test.ts` 与 `city-zone.test.ts`）：200.0 回退、200.1 适用；特急券和私铁券在 556.4 km 证据下仍印实站；同区（大阪→天王寺）；非 JR 成员（Osaka Metro 天王寺）；`null`、`NaN`、`Infinity` 的营业公里；出区再入为 true 或 null；来源为空白。同一程里，乘车券印「大阪市内」，特急券印「大阪」。

## 6. Contract Requests

当前契约没有券种字段，以下请求均未实施，等总控冻结字段后由授权窗口实现：

1. `CommemorativeTicket.fareProductKind: 'jr-fare' | 'jr-ltd-exp-unreserved' | 'jr-ltd-exp-reserved' | 'private-fare' | null`。`null` 表示旧票。
2. `CommemorativeTicket.face`：可空对象，结构同 `MuseumTicketFace`（发行方、列车名号、发到时刻、车厢、座位、金额，各带 `value/status/sourceRef`）。
3. `CommemorativeTicket.partSet: { setId: string; part: number; partCount: number } | null`，用于同程分联。
4. （可选）`JourneyTicketCandidate` 带上 Route 的已核实报价与发行运营商。目前用 `resolveFaceContext` 由宿主注入。

**旧票显示与恢复映射**：v1 的三个 templateId 原样渲染，`fareProductKind = null`，详情显示「未记录票种」。新票保存时 templateId 按券种回退（JR → `jnr-seiji`，私铁 → `kansai-maroon`）；备份恢复后若缺少 face，就按该 templateId 显示，不丢票。face 校验失败时，`sanitizeFaceRecords` 丢弃该记录并按旧版显示。在契约落地前，生产页没有 face 持久化。

## 7. Open-Source & Honesty Self-Check

- [x] 未提交密钥、`.env` 或 raw 数据；原图只读，未复制进仓库
- [x] 没有编造站、价、时刻：金额只来自带来源的报价，或单券时的 `farePaidYen`；时刻、车厢、座位只来自旅客录入；缺值不印
- [x] 永久水印 `SAMPLE · 記念用 · 乗車不可` 和 `allowsBarcode: false` 不变；新入口同样封印，拒绝克隆和隐藏参数
- [ ] 真实下载件的四码零检出（未跑，见 §8）

**已知限制**
- 一组两联时第二联保存失败，第一联会留在收藏册，界面报错，不回滚。
- `seatClassLabel` 仍是自由备注，不自动拼车席。
- 一体式 Smart EX 商品不出票面。

## 8. Resume Instructions（给接手模型）

1. **核对现场**：在 `E:\Workteree\SENKIRO\mvpr-museum` 执行 `git status`、`git log --oneline -4`。HEAD 应为本报告提交，父提交 `ea5ae46`，工作区干净，基线 `a471ffe`。按 §3 复跑检查，确认全绿再动手。读集成树最新的 `p3.5-w1-s4-museum.md` 与 `HANDOFF_PROTOCOL.md`，现行规则以集成树为准。
2. **预览夹具（M3）**，改 `apps/web/tests/tickets-museum/fixture-access.ts` 和 `preview/main.tsx`：
   - 新增 JR 乘车记录：京都 `jr-west-kyoto` → 天王寺 `jr-west-tennoji`，`trainNumber` 为夹具标注值，`farePaidYen: null`。这是**证据不足的区域名**例：两端分属京都、大阪区域且无营业公里证据，结果应为 `insufficient-evidence`。
   - 新增一条 `jr-fare` 正例：新大阪 `jr-central-shinosaka` → 东京（夹具 ID），通过 `resolveCityZoneEvidence` 给大阪中心站 556.4 km 证据（沿用现有 web 测试数），注明是夹具。
   - 新增天王寺 → 关西空港的指定席示例，用来展示车厢、座位和时刻。
   - 保留 `fixture-showa-2`（旧快照例）和 `fixture-maroon-detached`（脱离原记录例）。
   - 用 `createMemoryTicketFaceStore` 预置新票的 face，并加 `resolveFaceContext`（按夹具 lineId 给「JR西日本 / 阪神電車」）和 `stationLabel`。
   - 预览 URL 增加 `faces=0`（不注入 store，展示回退）、`base=`、`addon=`。**不要使用 ¥1,200**。
3. **Web 单测**：在 `ticket-museum.test.tsx` 增加以下用例：选 JR 加指定席后出现两联与字段表；保存后（有 store）重开显示分联切换；无 store 时出现回退提示，重开按旧版显示；特急券联的起点原因为 `not-fare-ticket`；缺值行显示「留空」。
4. **S4 成品（M4）**，扩展 `apps/web/tests/tickets-museum/e2e-and-capture.mjs`，新增 round 名，不覆盖旧证据：
   - 先跑四码阳性对照。
   - 用真实浏览器下载每种票面（四种）的 SVG 和 2x PNG，加一张组合海报，存到 `apps/web/playwright-report/p3-ticket-museum/exports/`，并从该下载目录逐件打开查看。
   - PNG 尺寸应为 1720×1000。
   - 校验 SVG 精确水印、无 `<image>`/`<script>`/外链。对每个 PNG 跑 QR/Aztec/Code128/PDF417 扫描，应为零命中。
   - 流程覆盖：保存 → 重开 → 切换语言 → 导出，包含长站名、区域名、空车席、实站回退、脱离记录。
   - 运行：`$env:SENKIRO_TICKET_PREVIEW_PORT=<空闲端口>; node apps/web/tests/tickets-museum/e2e-and-capture.mjs --round=p35-round-1`。
5. **S5 实拍（M5）**，深浅两主题各拍：
   - 1440×900：普通券、自由席特急、指定席特急、私铁代表票、收藏册、海报预览。
   - 390×844：长站名详情、分联查看、下载、返回。
   - 共 ≥18 张。逐张打开查看，记录尺寸、字号与断行、水印、手机滚动、浏览器报错。有问题保留首轮图，在原机位复拍。
6. **定稿报告**：把本报告改为 `READY_FOR_MERGE`，写完整 HEAD、全部命令和退出码、已测与未测、导出件清单、截图清单，以及交 Exit 的引用路径、旧链接（`ticket-museum` 别名）与恢复验证。提交前核对实际差异与贡献。

## 9. 接手启动词（Gemini 4 Neon · 总控可按需调整后粘贴）

```text
你接手 SENKIRO Phase 3.5 的 P3.5-W1-S4「纪念票的券种、票面和收藏」，原窗口 Claude Opus 5.5 已暂停。请用简体中文。
工作树 E:\Workteree\SENKIRO\mvpr-museum，分支 feat/mvpr-museum，集成目标 integration/phase-3.5。不要新建工作树，不要切换分支，不要合回旧历史。
先核对路径、分支、HEAD 与干净状态。HEAD 应为交接报告提交，父提交 ea5ae46cdec207c9db458e135ef4f0e713772a26，基线 a471ffe7352ff64664e348b0a02742cd4fa27baf（2026-12-05 署名改写前为 626cc85，旧号按集成树 docs/dispatch/mvp-revision/commit-sha-map.csv 换算）。
先通读交接报告 docs/dispatch/reports/mvpr-museum.md（§0 SHA 换算、§2 已完成内容、§6 Contract Requests、§8 续做步骤）。再读集成树 E:\SENKIRO\worktrees\integration-phase-3.5 下 docs/dispatch/phase-3.5/p3.5-w1-s4-museum.md 全文（ownedPaths、S0–S5、验收机位）、同目录 README.md、docs/dispatch/mvp-revision/{original.md,sources.md}、docs/dispatch/HANDOFF_PROTOCOL.md，以及 docs/mvp-revision-data/references/{tickets.md,jr-rules.md,official-assets.md}。16 张原图在 E:\Workteree\SENKIRO-evidence\2026-12-04\originals，图 12–14 须亲自打开对照。
接手后先按报告 §3 复跑包与 Web 的 tsc、biome、vitest，全部退出 0 再继续，然后按 §8 第 2–6 步续做：预览夹具与三类保留例（旧快照、脱离原记录、证据不足的区域名）、Web 单测、真实下载的 SVG/PNG/海报逐件打开、四种条码先做阳性对照再扫零检出、1440×900 与 390×844 双主题 ≥18 张实拍。
红线：
- 只改 ownedPaths；共享契约、SQLite、路由与正式全页归 Exit，新字段写 Contract Requests。
- 券种只能由用户显式选择，不得从站名或颜色推断；缺真实字段时留空；¥1,200 只属图 13 那张实物，不得当报价。
- 只有相符证据的普通乘车券才印区域名，特急券和证据不足一律回退实站并保留原 ID。
- 固定水印 SAMPLE · 記念用 · 乗車不可，不出任何可机读码，导出只走封印入口。
- 复杂页面依 p1-s3-sol-round3-guide.md 与 p2-w2-exit-gate-brief.md，在 PowerShell 跑 Playwright；端口被占用就改端口，保留他人进程与证据。
署名按集成树 HANDOFF_PROTOCOL.md 的现行规则，只列本次实际参与者，用你自己经核实的身份，不猜账号，提交后检查实际 trailer。不要沿用旧启动词里的固定 Gemini 行。
五小时额度近 95% 时，停在干净提交点并写 PAUSED_QUOTA。完成后把报告改为 READY_FOR_MERGE，标题和回执标注 P3.5-W1-S4，回交完整 HEAD、命令及退出码、已测与未测。合并和推送由总控负责。
```
