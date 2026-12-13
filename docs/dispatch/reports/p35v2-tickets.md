# Dispatch Report — P3.5-W4-S6 仿真乘车券与按运营方自动匹配

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35v2-tickets`
- **Base Commit**: 开工基线 `5094a31345b80da6f20d49b4f75fd256abc85523`（2026-12-12 13:45 +08:00 核对：路径、分支、HEAD 正确，工作区干净；`pnpm install --frozen-lockfile` 退出 0）。18:07 按总控开工通知把集成线 `d491881` 合入本分支，得到 `d036b70`（纯合并，未加共同作者行）。
- **Head Commit**: 本报告所在的提交（代码最后一笔是 `cb9acf0`）。报告提交本身的完整 SHA 不能写进报告，见 SendMessage 回执
- **Model Used**: `Claude Opus 5.5`（与派单一致）

## 0. 过程

| 时间（+08:00） | 事件 |
|---|---|
| 13:45 | 核对开工基线。W3-S2 尚未回交，按派单“开工条件”停在开工前，向总控报告 |
| 14:09 | 总控通知开工条件已满足，但 Claude 额度已到 95%，按要求等待重置 |
| 18:07 | 收到“开工”，合入集成线 `d491881` → `d036b70` |
| 18:1x | S0 请示（CR-1 券面版式持久化、CR-2 宿主返回运营方、京阪/阪神/Osaka Metro 只取版式）→ 总控三项全批 |
| 18:1x–18:30 | M1 契约 v1.2 → M2 版式、匹配与界面 → M3 E2E 与实拍 |
| 约 18:30–23:16 | 总控按 Morii 指示临时暂停本窗口（与本单无关）。恢复后核对：HEAD `02db3bf`，只有新 E2E 文件未提交，没有丢失 |

## 1. Owned Paths Check

- 所有改动都在派单 ownedPaths 或 S0 批复追加的写区内：`YES`
- `git diff --name-only d036b70...HEAD`：
  - 派单写区：`packages/ticket-museum/**`、`apps/web/src/features/tickets-museum/**`、`apps/web/tests/tickets-museum/**`（单测写区补充）、新建 `apps/web/tests/e2e/p35v2-tickets.spec.ts`、本报告
  - CR-1 批复：`packages/contracts/src/{journey.ts,guards.ts,index.ts}`、`packages/contracts/tests/{ticket.test.ts,version.test.ts}`、`docs/01-domain-contract-v1.0.md`（只追加 §9 v1.2）、`packages/local-db/src/backup.ts`（只改 `isValidBackupFace`：接受 `styleId`，并校验它的枚举）、`packages/journey-store/tests/backups.test.ts`（对应测试）
  - CR-2 批复：`apps/web/src/features/journey/web-journey-session.ts`（只改 `resolveJourneyFaceContext`，新增私有函数 `resolveRideOperators`）
- `packages/journey-store/src/csv.ts` 已核实：只有列名白名单 `V2_ONLY_TICKET_COLUMNS`，没有 face 内部键白名单，所以不改。
- `exit-gate-3-data.spec.ts`、`museum-face.spec.ts` 未改，原断言全部保留且照常通过。
- 写区外的遗留：`packages/contracts/README.md` 第 4 行仍写“Domain Contract v1.1”。这个文件不在批复写区里，我没有改，请总控在合入时顺手改成 v1.2。

## 2. Milestones Completed

- [x] M1 `c9ddb81` 契约 v1.2：`MuseumTicketFace.styleId?: TicketFaceStyleId`，枚举 `TICKET_FACE_STYLE_IDS`（14 个），`isTicketFaceStyleId`。guards 接受已知值，拒收未知值（报 `unknown face.styleId`）。`DOMAIN_CONTRACT_VERSION = '1.2'`，契约文档追加 §9。SQLite 表结构、`SCHEMA_VERSION`（2）和备份格式（2）都不变，不写迁移。备份导入遇到未知 `styleId` 时只丢弃该券面、保留票；没有 `styleId` 的旧 v2 券面照常导入（JSON、CSV、SQLite 三种格式都有测试）。
- [x] M2 `02db3bf` 版式、匹配与界面。
- [x] M3 `4d297f7` E2E、实拍、文案更新，并去掉无事实依据的“禁煙”。
- [x] M4 `cb9acf0` 字形子集修复：全量 E2E 首跑时 `bundle.spec.ts` 查出新文案里有 13 个汉字不在 CJK 字体子集内。版式出处说明只给开发者看，改成英文；界面文案换用子集里已有的字（二维码 → QR 码，汎用 → 共通，决定/颜色/哪些 换了说法）。没有重新生成字体文件。
- [x] 报告（本文件）

## 3. 按派单“要做的事”逐条对照

**1. 按调研给主要运营方各做一套仿真版式。** `packages/ticket-museum/src/face-styles.ts` 定义了 14 套：

| styleId | 参考票面（调研编号） | 纸色/地纹 | 版式要点 |
|---|---|---|---|
| `jr-east` | C02、C01 | 白地加淡蓝绿色带（普通券）；白灰（マルス） | 乗車券标题、▶、罗马字大写、当日限り有効・下車前途無効 |
| `jr-central` | C03、C04、C05 | 淡橙加织纹地纹；指定席为淡黄绿 | 同 JR 系 |
| `jr-west` | TKT-JRW-BASE/RES、13A/13B | 橙色加菱纹 | 同 JR 系；自由席条款取自 13B |
| `hankyu` | C07、C06 | 白纸加红色细小满版地纹（自绘圆角短条，不描电车图案） | 顶行发行方，日英并记 |
| `hanshin` | TKT-HSN-BASE | **颜色无证据，用中性纸色** | 左日期列、右号码列 |
| `keihan` | TKT-KHN-BASE | **颜色无证据，用中性纸色** | 左日期列、右号码列 |
| `osaka-metro` | TKT-OSM-BASE | **颜色无证据，用中性纸色** | 左右日期、号码列 |
| `kintetsu` | C08 | 白地黑字，横线分隔 | ⇒ 箭头 |
| `nankai` | C09（C10 仅参考） | 白地加淡红细纹 | ⇒ 箭头，日英并记 |
| `kyoto-subway` | C14（官方页，仅参考色调和字段） | 淡紫加横纹 | 日英标题；**线路图、二维码、角色一律不画** |
| `tokyo-metro` | C11 | 白色硬纸，无地纹 | 括号发行方行“(…)”，日英标题 |
| `toei` | C12 | 黄色满版点状地纹（银杏符号不画） | 括号发行方行 |
| `renraku-jr-private` | C13 | 米色纸加淡粉红地纹 | 上下两栏：发行方区间在上，另一方在下；日期用和历（令和8年…） |
| `generic-original` | 无 | SENKIRO 原创网格 | 券面注明“SENKIRO ORIGINAL LAYOUT / オリジナル様式” |

- 尺寸按总控裁定 1 用日本通用规格近似：普通券、自由席券用 A 型 3.0 × 5.75 cm（画布 860 × 449，加 54 的水印带为 860 × 503）；指定席特急券用マルス券 5.75 × 8.5 cm（860 × 582，加水印带为 860 × 636）。界面和券面都注明“寸法近似”。
- 券面文字一律按参考票的日文书写，与界面语言无关；站名印日文，下面加罗马字。
- 版式只决定纸色、地纹、字体气质和字段顺序。券种标题、区间、日期、金额、时刻、车厢座位仍然只印已确认的事实。比如单程乘车不会印成“24 時間券”，金额缺失就不印。
- 京阪、阪神、Osaka Metro 按总控裁定 3 只取版式，`colourEvidence: 'none'`；界面上写明“调研没有找到这家公司票面的颜色，纸色为中性选择”。
- 关东按调研取舍：东京 Metro、都营、JR 东日本有参考票面，单独成套；京王、东急、小田急、京成、京急、西武、东武没有参考票面，用通用原创样式。

**2. 按乘车分段自动选版式；用户可手动切换。** `matchFaceStyle({ operatorIds, kind })` 的规则如下，与调研 §7 和总控裁定 3 一致：
- 只有一家运营方：用该公司版式。没有参考票面时用通用版式（`no-reference-face`）。
- 只有 JR、但跨多家 JR 公司：用第一家（发售方）的版式。
- 一家 JR 加一家私铁、券种为普通乘车券：用连络乘车券版式（C13）。JR 特急券是 JR 自家的票，所以用第一家 JR 公司的版式。
- 多家私铁，或 JR 加两家以上私铁：用通用版式（`multi-private-no-reference`）。
- 券种和运营方对不上时（例如私铁乘车却选了 JR 券），不做推断，用通用版式（`kind-operator-mismatch`）。
- 宿主（CR-2）按分段顺序返回 `operators`，连续重复的合并。混合运营方的乘车照旧不给 `issuerLabel`。只有当版式是连络券时，票册才把第一家运营方作为发售方印上，`sourceRef` 记为该运营方的 ID。
- 制作纪念票时可以选“自动匹配”，也可以手动选 14 套中的任意一套，选中的版式随新票一起保存（`face.styleId`）。每联都显示所用版式、匹配理由、参考票面编号、尺寸依据和颜色是否有证据。

**3. 按 D2 保留防伪措施。** 每套版式都有斜置的淡水印和底部实心水印带，文字都是“SAMPLE · 記念用 · 乗車不可”。不画条码、二维码、磁条，不用 JR 标记、东京 Metro 的 M 标、都营徽记、京都市吉祥物或南海标志；公司名只用文字。地纹都是自己绘制的几何图样，不描摹原图。渲染选项仍然只接受 `locale` 和 `theme`，传入 `styleId`、`watermarkOpacity`、`qrPayload`、`logoUrl` 都会被拒。

**4. 旧纪念票保持原样显示。** 没有 `styleId` 的券面（F1 写入的）和只有 `templateId` 的 v1 旧票，渲染、尺寸和海报位置都与改动前完全一致。详情页可以切换成其他版式，但**只用于预览和导出**，不写回已保存的票。这样做的原因是 `JourneyAccess.saveTicket` 只能插入：同 ID 但内容不同会报 CONFLICT，而改写已保存票的接口不在本单范围。界面上写明“这里切换只用于预览和导出；已保存的纪念票保持原样”。

**5. 扩展模板 ID 或改契约前先请示。** 已按 S0 流程请示，并按批复执行（见 §0）。

## 4. Verification Results（真实运行）

**首跑**
- `pnpm check` → Exit `1`。`apps/web/tests/tickets-museum/ticket-styles.test.tsx` 里的 `candidate.value` 可能为 null（TS18047），是我新写的测试；已修。
- `pnpm test` → Exit `0`。14 个包共 1179 项单测通过；其中 ticket-museum 62、contracts 172、journey-store 24、local-db 33、web 258。
- `pnpm build` → Exit `0`。
- 全量 E2E 四配置（`pnpm --filter @senkiro/web test:e2e`，端口 `SENKIRO_E2E_PORT=27436`，因为 27410 被别的窗口占用）→ Exit `1`，用时 12.2 分钟：156 通过、1 失败、2 跳过。失败项是 `bundle.spec.ts:460`“every CJK glyph in UI copy and published runtime data is covered by subset woff2 faces”，新文案里有 13 个字不在子集内，由本单引起，已在 `cb9acf0` 修复（见 §2 M4）。

**复跑**
- `pnpm check` → Exit `0`（修复上面的类型错误后）；`cb9acf0` 之后再跑一次 → Exit `0`。
- `pnpm test`（`cb9acf0` 之后）→ Exit `0`，1179 项通过。
- `pnpm build`（`cb9acf0` 之后）→ Exit `0`。
- `bundle.spec.ts` 单独跑（chromium）→ 8/8 通过。
- **全量 E2E 四配置第二次跑**（HEAD `cb9acf0`，端口 27436）→ Exit `0`，用时 8.8 分钟：157 通过、0 失败、2 跳过（跳过的是本单的两条实拍用例，只在设了 `SENKIRO_TICKET_SHOTS` 时运行）。各配置：chromium 87、chromium-software 12、firefox 29、webkit 29。没有放宽任何超时或断言。
- 新 E2E 单独跑：`playwright test tests/e2e/p35v2-tickets.spec.ts --project=chromium`。第一次跑时实拍用例（light）失败一次：录入两段乘车后，收藏页默认选中哪段乘车不固定。改为按站名明确选中 JR 那段后，`--repeat-each=2` 共 12/12 通过。

**新增单测**
- `packages/ticket-museum/tests/operator-styles.test.ts`：每套版式、每个适用券种的渲染、尺寸、水印与禁止要素守卫（`<image>`、`<use>`、`href`、`data:`、qr、barcode、magnetic、logo、emblem）；只印已确认的事实；连络券两种方向；和历日期；`styleId` 守卫；字段表；全部匹配规则。
- `packages/ticket-museum/tests/poster.test.ts`：マルス券放进海报后高度不超过 580，旧版式的海报位置不变。
- `packages/contracts/tests/ticket.test.ts`：v1.2 `styleId` 的接受、拒收与机读键守卫。
- `packages/journey-store/tests/backups.test.ts`：带版式的券面在三种格式间往返；没有 `styleId` 的 v2 券面原样导入；未知 `styleId` 只丢弃券面、保留票。
- `apps/web/tests/tickets-museum/ticket-styles.test.tsx`：自动匹配、连络券、无颜色证据说明、手动选择并保存、旧券面详情只预览不写回、导出尺寸。
- `apps/web/tests/tickets-museum/face-context-operators.test.ts`：宿主返回 `operators` 的顺序、合并和空值。

**新增 E2E**（`p35v2-tickets.spec.ts`）
- JR 西日本线乘车自动匹配 `jr-west`，刷新后仍在；导出 PNG 为 1720 × 1006（2 倍），SVG 里没有 image、QR 等要素。
- Osaka Metro 线乘车自动匹配 `osaka-metro`；同一段乘车选 JR 券种时给出 `kind-operator-mismatch`。
- 深色主题下手动选 `jr-central`，两联都保存了该版式，刷新后仍在，指定席券面印出“6号車 3番B席”。
- 把导出的 JSON 备份去掉 `styleId`，相当于 v1.2 之前的备份；恢复到新的浏览器配置后，卡片仍是原版式（`data-face-style="none"`）。详情切到 `jr-east` 只是预览，刷新后仍为原样。
- `SENKIRO_TICKET_SHOTS=<dir>` 时额外实拍：浅色、深色各一组。

**实拍**（`apps/web/playwright-report/p35v2-tickets/shots/{light,dark}/`，已被 gitignore，不入库）
- 14 套版式各一张。私铁版式在 Osaka Metro 乘车上拍，JR 版式和连络券在 JR 西日本乘车上拍，另有マルス指定席一张。含一张跨公司连络券 `renraku-jr-private.png`。
- 页面：收藏制作 1440、详情 1440、详情 390、收藏册 1440，浅色和深色各一套；导出 PNG `export-jr-west-reserved.png`（1720 × 1272）抽查一张。
- 核看方式：14 套版式按主题拼成联系表（每张约 480 px 宽）逐张看过；页面截图和导出 PNG 逐张单独打开看过。看出的两处问题都已修复：模块副标题仍写“三套原创…模板”，固定版式说明写“不提供改色或换版”，两者都与新功能矛盾；マルス券面印了“禁煙”，而乘车记录里没有这项事实。修复后在 `cb9acf0` 上重拍了一轮（6/6 通过，共 40 张），并打开浅色详情 1440、深色详情 390 和深色マルス券核看：新文案已生效，“禁煙”已去掉，390 宽下没有溢出。

## 5. 未测与已知限制

- **连络券没有在真实录入界面里走通。** 现有录入（W4-S4 改版前）每段乘车只能选一条线，造不出 JR 加私铁的单段乘车。连络券的匹配和渲染由单测覆盖（宿主 `operators` → 票册 → 券面）。W4-S4 合入后可以补一条 E2E。
- **Firefox 和 WebKit 只跑 exit-gate 系列**，这是现有 `playwright.config.ts` 的设定。新 spec 只在 chromium 和 chromium-software 上运行。
- **详情页切换版式不写回已保存的票**（原因见 §3 第 4 条）。如果要支持“把旧票改成新版式并保存”，需要新的更新接口或“另存一张”的交互，建议另开一单。
- 京阪、阪神、Osaka Metro 的纸色没有证据，只取版式。南海的普通纸质乘车券仍未找到，用的是 C09（乘车券与特急券合一）的版式。京都市营只有官方页图片，只取色调和字段。
- 数据里还没有南海的路段，所以 `nankai` 版式只能手动选，或等南海数据补上后自动匹配。

## 6. Contract Requests

- CR-1、CR-2 已按 2026-12-12 批复实施（见 §2、§3）。没有新的请示。
- 请总控合入时把 `packages/contracts/README.md` 的版本号改为 v1.2（见 §1）。

## 7. Open-Source & Honesty Self-Check

- [x] 没有提交 API 密钥、令牌、`.env` 或 `data/raw/`。
- [x] 没有编造站名、运价或时刻：金额只用乘车确认值或已核实报价，未知就留空；去掉了无依据的“禁煙”；版式参考都附调研编号。
- [x] 非有效票守卫：永久水印两处；不画条码、二维码、磁条、公司标志；渲染选项白名单不变；不下载、不引用参考票面的像素。

## 8. Resume Instructions

不适用（READY_FOR_MERGE）。

## 9. 回执

P3.5-W4-S6 · `READY_FOR_MERGE` · 分支 `feat/p35v2-tickets` · 集成目标 `integration/phase-3.5`。共 5 笔提交（`c9ddb81`、`02db3bf`、`4d297f7`、`cb9acf0` 和本报告），每笔只署 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`，已用 `git log -1 --format=%(trailers)` 逐笔核对。合并和推送由总控负责。
