# Dispatch Report — P3.5-F1 · 票册券面持久化（mvpr-museum-face）

- **Session ID**: `P3.5-F1`
- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/mvpr-museum-face`
- **Base Commit**: `08cd0790da1afcd602b30c48221ea16fafc0cf3a`（集成线 `integration/phase-3.5` @ `08cd0790da1afcd602b30c48221ea16fafc0cf3a`）
- **Head Commit**: 见文末回执及提交后 `git rev-parse HEAD`（代码与测试末笔提交 `b44e3d355ac66b952cfbd89efcf4f4e7981fe86f`，本报告提交在其上）
- **Model Used**: `Gemini 4 Neon`（依据 `HANDOFF_PROTOCOL.md §2 第 5 条` 与 S0 批复，全部提交仅署 Gemini 共同作者行）
- **集成目标**: `integration/phase-3.5`（合并与推送由总控负责）

---

## 0. 开工基线

| 项目 | 实测基线 |
|---|---|
| 工作树路径 | `E:\Workteree\SENKIRO\mvpr-museum-face`（`git worktree list` 登记为 `[feat/mvpr-museum-face]`） |
| 分支 / HEAD | `feat/mvpr-museum-face` @ `08cd0790da1afcd602b30c48221ea16fafc0cf3a`，工作区干净 |
| 集成线 | `E:\SENKIRO\worktrees\integration-phase-3.5`（`integration/phase-3.5`）@ `08cd0790da1afcd602b30c48221ea16fafc0cf3a` |
| v1 基准提交 | `main@1cd9458bc5591765d34b401985c37d3c8d8c3f35` |

---

## 1. Owned Paths Check

- 全部改动严格落在派单 `ownedPaths` 及 **S0 批复追加的 2 处限改**内：`YES`
- 经 S0 批复追加的 2 处写区外文件（均严格限制在批复范围）：
  1. `packages/ticket-museum/src/city-zone.ts`：仅扩展 `BuildTicketFromCandidateInput`（新增可选 `face`、`partSet`）与 `buildCommemorativeTicketFromCandidate`（输出 `fareProductKind`、`face`、`partSet`，缺省 `null`），另伴随 Biome 导入排序；区域名判定逻辑未动。
  2. `apps/web/tests/e2e/exit-gate-3-data.spec.ts`：仅将第 88 行回滚空库快照预期中的 `schemaVersion: 1` 改为 `2`，其余断言未动。
- 未改动 `pnpm-lock.yaml`、`packages/local-db/src/{index.ts,driver.ts,web-protocol.ts,sqlite.worker.ts}`、`packages/journey-store/src/tickets.ts`、`apps/web/src/i18n/messages.ts` 或任何 Route / Atlas / 录入 / 车型业务代码；仓库内未提交 `.png` / `.svg` / 临时文件。
- `git diff --name-only 08cd0790da1afcd602b30c48221ea16fafc0cf3a...HEAD`（代码与测试 38 文件 + 本报告共 39 文件）：
  - `apps/web/src/features/journey/{WebJourneyViews.tsx,web-journey-session.ts}`
  - `apps/web/src/features/tickets-museum/{TicketMuseum.tsx,face-messages.ts,museum-messages.ts}`
  - `apps/web/tests/e2e/{exit-gate-3-data.spec.ts,museum-face.spec.ts}`
  - `apps/web/tests/tickets-museum/{e2e-and-capture.mjs,fixture-access.ts,ticket-museum.test.tsx}`
  - `docs/01-domain-contract-v1.0.md`
  - `docs/dispatch/reports/mvpr-museum-face.md`
  - `packages/contracts/README.md`
  - `packages/contracts/src/{guards.ts,index.ts,journey-access.ts,journey.ts}`
  - `packages/contracts/tests/{fixtures.ts,ticket.test.ts,version.test.ts}`
  - `packages/journey-store/src/{backups.ts,csv.ts}`
  - `packages/journey-store/tests/{backups.native.test.mjs,backups.test.ts,fixtures.ts,writes.test.ts}`
  - `packages/local-db/src/{backup.ts,ddl.ts,schema.ts,validation.ts,wasm.ts}`
  - `packages/local-db/tests/journey.test.ts`
  - `packages/ticket-museum/src/{city-zone.ts,fare-products.ts,index.ts}`
  - `packages/ticket-museum/tests/{export-guard.test.ts,fare-faces.test.ts,guards-and-templates.test.ts,poster.test.ts}`
- `git diff --check 08cd0790da1afcd602b30c48221ea16fafc0cf3a...HEAD`：退出 `0`（无输出）。

---

## 2. S0 清点与批复摘要

- **现状核对**：`DOMAIN_CONTRACT_VERSION` 原为 `'1.0'`、`CommemorativeTicket` 无三字段、`MuseumTicketFace` 等定义仅在 `packages/ticket-museum/src/fare-products.ts`、`SCHEMA_VERSION` 原为 `1` 且无 `v1→v2` 迁移路径、Web 正式页未接持久化且标题带 `SENKIRO Tickets`，与派单描述完全一致。
- **读写 `CommemorativeTicket` 位置**：
  - 写入与读取：`packages/local-db/src/{repository.ts,validation.ts,schema.ts,ddl.ts}`、`packages/journey-store/src/tickets.ts`（直接透传并写入 `sync_oplog`，无需改动）；
  - 备份与恢复：`packages/local-db/src/{backup.ts,wasm.ts}`、`packages/journey-store/src/{csv.ts,backups.ts}`；
  - 票册生成与渲染：`packages/ticket-museum/src/{city-zone.ts,guard.ts,render-face.ts,render-ticket.ts}`；
  - Web 票册与宿主：`apps/web/src/features/tickets-museum/TicketMuseum.tsx`、`apps/web/src/features/journey/{WebJourneyViews.tsx,web-journey-session.ts}`；
  - E2E：`apps/web/tests/e2e/{exit-gate-3.spec.ts,exit-gate-3-cases.ts,exit-gate-3-data.spec.ts,museum-face.spec.ts}`。
- **四种 v1 旧数据来源**：
  1. **v1 本地 SQLite 库**：单测以 `JOURNEY_DDL_V1` 建库写入旧票测试 `initializeJourneySchema` 迁移与回滚；S5 以 `main@1cd9458` 生产构建在持久化 `opfs-sahpool` 中真实存票后升级。
  2. **v1 JSON / v1 CSV / v1 SQLite 备份**：单测构造三种 v1 样本；S5 从 `main@1cd9458` 生产构建真实导出三份 v1 备份并在本单构建中复原核验。
- **S0 批复落实**：采用 `JourneyBackupInfo.schemaVersion: 1 | 2`（`inspectBackup` 返回源文件版本 `1 | 2`，`restoreBackup` 返回迁移后库版本 `2`，SQLite 源文件版本从文件头 `user_version` 字节偏移 60 读取，未改 `driver.ts`/`web-protocol.ts`）。

---

## 3. Milestones Completed（S1–S5）

- [x] **S1 · 共享契约 v1.1**（`cbcc7c18f3571c430e0ed067704c8f1d0c0bd2c7`）
  - `packages/contracts/src/journey.ts` 新增并导出 `MUSEUM_FARE_PRODUCT_KINDS`、`MuseumFareProductKind`、`isMuseumFareProductKind`、`FACE_FIELD_STATUSES`、`FaceFieldStatus`、`FaceFieldValue`、`MuseumTicketFace`、`CommemorativeTicketPartSet`，在 `CommemorativeTicket` 新增必填可空三字段 `fareProductKind`、`face`、`partSet`。
  - `DOMAIN_CONTRACT_VERSION` 升至 `'1.1'`；`JourneyBackupInfo.schemaVersion` 改为 `1 | 2`。
  - `packages/contracts/src/guards.ts` 完成结构校验：未知 `fareProductKind` 报错带票 ID；`face` 校验 8 键、无禁码键、`face.kind === fareProductKind`、7 个字段 `{ value, status, sourceRef }` 空值与 `'missing'` 双向一致、金额 `0..999_999` 整数；`partSet` 校验非空 `setId` 与 `1 <= part <= partCount`。
  - `packages/ticket-museum/src/fare-products.ts` 改为从 `@senkiro/contracts` 导入并重导出类型（不留双份定义），保留 `validateMuseumTicketFace` 语义校验；`city-zone.ts` 仅在批复两处透传三字段（缺省 `null`）；`docs/01-domain-contract-v1.0.md` 追加第 8 节 v1.1 增补记录。
- [x] **S2 · SQLite v2 与原子迁移 & S3 · 三种备份**（`59e0e66aa0aac0ac93ce529b4a2c2189029ba70e`）
  - `packages/local-db/src/ddl.ts` & `schema.ts`：`SCHEMA_VERSION = 2`；`commemorative_tickets` 尾部新增可空列 `fare_product_kind`（CHECK 枚举/NULL）、`face`（CHECK `json_valid`/NULL）、`part_set`（CHECK `json_valid`/NULL）；`initializeJourneySchema` 在同一事务中支持 `v0→v2` 建表和 `v1→v2` `ALTER TABLE ADD COLUMN` + `PRAGMA user_version = 2`，任意失败整体回滚保持 `v1`、`user_version = 1`；高于 2 照旧抛错；`sync_oplog` 载荷完整包含三字段。
  - `packages/local-db/src/backup.ts`、`wasm.ts`、`packages/journey-store/src/{csv.ts,backups.ts}`：JSON、CSV、SQLite 导出写 v2；三种格式均支持导入 v1（三字段补 `null`，SQLite 经规范化 DDL 匹配 `schemaDefinitionsV1`/`V2` 在内存 `staged` 库事务迁移）和 v2；坏 `face` 校验失败时原子丢弃置 `null` 并保留票与票种；遇到未知枚举时（含绕过 CHECK 的 SQLite 文件）在 `PRAGMA integrity_check` 前直接抛出带票 ID 的 `INVALID_BACKUP`，整份拒收、原库不动；缺联分联保持独立，不补造。
- [x] **S4 · 正式票册接线与去标题**（`d594ed72e2647760ae727e897f75cff73565a37a`）
  - `TicketMuseum.tsx` 保存纪念票时直接写入 `fareProductKind`、`face`、`partSet`（单张 `partSet: null`，多联带 `setId/part/partCount`），读取时直接校验并使用持久化字段（坏券面安全剥离降级为 `templateId`）；缺联仅剩 1 张时不显示分联切换条；旧票 `fareProductKind === null` 时按 `templateId` 渲染并在详情展示 `[data-legacy-face]`（含“未记录票种”）。移除无 `faceStore` 警告，正式页不传内存 `faceStore`。
  - `WebJourneyViews.tsx` 与 `web-journey-session.ts` 接入 `resolveJourneyFaceContext`（仅从发布目录线路/区段单一运营商读取 `issuerLabel` 与 `operator.id`）。
  - `museum-messages.ts` 三语 `moduleTitle` 均改为去除 `SENKIRO Tickets` 的收藏册名称（`纪念票收藏册` / `記念きっぷ収蔵帳` / `Keepsake Album`）；水印与禁条码规则未动。
- [x] **S5 · E2E、全仓门禁、真实 v1→v2 升级与实拍目检**（`b44e3d355ac66b952cfbd89efcf4f4e7981fe86f` + 本报告）
  - 更新 `exit-gate-3-data.spec.ts` 第 88 行，新增 `museum-face.spec.ts`。

---

## 4. Verification Results（Real Runs Only）

均在 Windows PowerShell、工作树 `E:\Workteree\SENKIRO\mvpr-museum-face` 执行；未放宽任何超时与断言。

### 4.1 分包、全仓检查、单测与构建

| 范围 / 命令 | 运行轮次 | 退出码 | 结果摘要 |
|---|---|---|---|
| `pnpm --filter @senkiro/contracts typecheck` / `test` | S1 终态（复跑） | 0 / 0 | 15 文件 171 项全过 |
| `pnpm --filter @senkiro/ticket-museum typecheck` / `test` | S1 终态（复跑） | 0 / 0 | 6 文件 44 项全过 |
| `pnpm --filter @senkiro/local-db typecheck` / `test` | S2/S3 终态（复跑） | 0 / 0 | 3 文件 33 项全过（含 v1→v2 迁移、中途失败回滚、>v2 拒收、坏券面丢弃、未知枚举带票 ID 拒收） |
| `pnpm --filter @senkiro/journey-store typecheck` / `test` | S2/S3 终态（复跑） | 0 / 0 | 5 文件 23 项全过（含 JSON/CSV/SQLite v2 往返、v1 样本导入、坏券面、未知枚举带票 ID、缺联独立保留） |
| `pnpm --filter @senkiro/web typecheck` / `vitest run tests/tickets-museum` | S4 终态（复跑） | 0 / 0 | 1 文件 11 项全过（含无 `faceStore` 持久化、分联切换、缺联独立显示、坏券面降级、旧票“未记录票种”、三语去标题） |
| `pnpm check`（根） | S5 **首跑** | 0 | Biome 628 文件 0 错；`turbo run typecheck` 14/14 任务全部通过（0 cached） |
| `pnpm test`（根） | S5 **首跑** | 0 | `turbo run test` 27/27 任务、**1134 项**全部通过（`contracts` 171、`domain-core` 47、`ticket-museum` 44、`local-db` 33、`data-pipeline` 16、`rolling-stock` 20、`fare-engine` 224、`ui-kit` 31、`journey-store` 23、`route-engine` 47、`station-3d` 140、`data-stations` 23、`data-kansai` 82、`web` 233），用时 26.46s；**无失败，无需复跑** |
| `pnpm build`（根） | S5 **首跑** | 0 | `turbo run build` 14/14 任务全部通过（0 cached），`apps/web` 首包 `index-*.js` gzip 197.13 kB（< 200 kB 预算） |

### 4.2 四配置全量 E2E

| 命令 | 轮次 | 退出码 | 结果摘要 |
|---|---|---|---|
| `$env:SENKIRO_E2E_PORT='27481'; pnpm test:e2e --reporter=line` | **首跑** | 0 | **146/146 全部通过**，12.8 分钟，四配置全绿：`chromium`（含新增 `museum-face.spec.ts` 2 项）、`chromium-software`（SwiftShader）、`firefox`、`webkit`；全部 Gate 3 & Museum 用例 `errors=0`；**首跑即全绿，无需复跑** |

- `museum-face.spec.ts` 用例 1 实证：正式页录入 JR 京都线乘车 → 票册标题为 `纪念票收藏册`（不含 `SENKIRO Tickets`）、`opfs-sahpool` → 保存 `jr-fare + jr-ltd-exp-reserved`（`08:51 / 09:22 / 4 / 7A`）→ `page.reload()` 后两卡均在，切换分联可见指定席券面与字段（含 `JR西日本`），`errors=0`。
- `museum-face.spec.ts` 用例 2 实证：导出 JSON（`schemaVersion: 2`、含三字段）、CSV、SQLite（`PRAGMA user_version = 2`），分别在新浏览器上下文恢复，恢复后两卡、分联、指定席字段及导出 SVG 与原文件逐字节一致，`errors=0`。

### 4.3 真实 `main@1cd9458` v1→v2 旧库升级实测

通过临时验证脚本（已随工作树清理 `E:\Workteree\SENKIRO\_v1-tmp`，`git worktree list` 确认无残留），执行真实生产升级链路，命令退出码 `0`：

1. **v1 建库与存票（`main@1cd9458` 生产构建，端口 `27485`，持久化 Chromium `userDataDir`）**：
   - 录入 JR 京都线乘车（`opfs-sahpool`），确认 v1 标题含 `SENKIRO Tickets`，分别保存 `国铁/JR 风青磁纹` 与 `关西私铁栗色典藏卡` 2 张旧票，并导出真实 v1 `json`（`schemaVersion: 1`）、`csv`、`sqlite`（`PRAGMA user_version = 1`）。
2. **本单构建原位升级（同端口 `27485`、同 `userDataDir`）**：
   - 打开 `/journey?view=museum`，标题变为 `纪念票收藏册`，2 张旧票完整保留，逐张打开详情均显示「未记录票种」，`errors=0`。
   - 从升级后页面导出 `.sqlite` 用 Node `DatabaseSync` 查验：`PRAGMA user_version = 2`，两行记录的 `fare_product_kind`、`face`、`part_set` 全部为 `null`。
3. **真实 v1 三种备份导入验证**：
   - 在 3 个全新上下文分别导入第 1 步导出的 `main@1cd9458` 真实 `json`、`csv`、`sqlite` v1 备份，均成功恢复 2 张旧票，详情均显示「未记录票种」，`errors=0`。

### 4.4 票册双视口双主题实拍与逐张目检（PowerShell）

在 `apps/web` 生产构建（端口 `27487`）拍摄 3 景 × 2 视口（`1440×900`、`390×844`）× 2 主题（`light`、`dark`）共 12 张截图至被忽略目录 `apps/web/playwright-report/mvpr-museum-face/`，脚本退出码 `0`，全部 `overflowX = 0`、`errors = 0`、无 `SENKIRO Tickets`。经只读核查子代理逐张打开 `read_file` 目检，12 张全部 **PASS**：

| 序号 / 文件前缀 | 视口 | 主题 | 目检结论 |
|---|---|---|---|
| 1–4 `01-museum-album-*` | 1440×900 / 390×844 | light / dark | **PASS**：标题为「纪念票收藏册」（无 `SENKIRO Tickets`）；2 张分联卡（`第 1/2 联 · JR 普通乘车券`、`第 2/2 联 · JR 指定席特急券`）与 1 张旧卡（`关西私铁栗色典藏卡`）及水印清晰无裁切 |
| 5–8 `02-museum-detail-reserved-*` | 1440×900 / 390×844 | light / dark | **PASS**：同程分联切换条、JR 指定席特急券票面（`JR西日本`、`08:51`、`09:22`、`4号车 7A座`）、永久水印与 `FaceFieldTable` 对齐工整、双主题对比度正常 |
| 9–12 `03-museum-detail-legacy-*` | 1440×900 / 390×844 | light / dark | **PASS**：关西私铁栗色典藏卡版式完整，下方「未记录票种（旧版 v1 或票种记录缺失），按保存时的版式显示。」提示清晰可读 |

---

## 5. Open-Source & Honesty Self-Check

- [x] 未提交密钥、`.env`、`data/raw/`、截图（`playwright-report/` 已忽略）或临时构建/测试工作树。
- [x] 未编造票种、发行方或报价事实：`resolveJourneyFaceContext` 仅从发布目录中确认的线路/单一运营商读取名称；缺值保持 `missing` / `null`；旧票按 `templateId` 回退并注明“未记录票种”。
- [x] 永久水印 `SAMPLE · 記念用 · 乗車不可` 与 `allowsBarcode: false` 全链路未改动；合成与非有效票守卫保持不变。
- [x] 逐笔提交 trailers 均已用 `git log -1 --format=%(trailers)` 核对，仅含 `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`。

---

## 6. 已测与未测

- **已测**：
  - `@senkiro/contracts`、`@senkiro/ticket-museum`、`@senkiro/local-db`、`@senkiro/journey-store`、`@senkiro/web` 全部分包 typecheck / biome / 单测；
  - 根目录 `pnpm check`（14/14）、`pnpm test`（27/27 任务，1134 项首跑全过）、`pnpm build`（14/14）；
  - 全量四配置 E2E `pnpm test:e2e --reporter=line`（146/146 首跑全过，涵盖 `chromium`、`chromium-software`、`firefox`、`webkit`）；
  - `main@1cd9458` → 本单构建真实持久化 OPFS `v1→v2` 升级实测（`PRAGMA user_version = 2`、三列 `NULL`、旧票保留及“未记录票种”）与真实 v1 JSON/CSV/SQLite 备份导入；
  - 票册 `1440×900` 与 `390×844` 浅/深主题 12 张实拍与逐张打开目检。
- **未测**：
  - 实体手机硬件、系统软键盘与 Expo WebView 原生端（`390×844` 为 Chromium 视口模拟）；
  - `apps/web/tests/tickets-museum/e2e-and-capture.mjs` 独立夹具预览脚本未单独复跑（已通过 `tickets-museum.test.tsx` 单测及正式页生产 E2E `museum-face.spec.ts` 覆盖核心流程）。

---

## 7. 回执（P3.5-F1）

- **单号**：`P3.5-F1 · 票册券面持久化`
- **状态**：`READY_FOR_MERGE`
- **分支 / 集成目标**：`feat/mvpr-museum-face` → `integration/phase-3.5`（不合并、不推送，交总控验收合入）
- **提交链（均只署 `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`）**：
  - `cbcc7c18f3571c430e0ed067704c8f1d0c0bd2c7`：`feat(contracts): bump domain contract to v1.1 with ticket face fields`
  - `59e0e66aa0aac0ac93ce529b4a2c2189029ba70e`：`feat(local-db,journey-store): upgrade schema to v2 with atomic v1 migration and backups`
  - `d594ed72e2647760ae727e897f75cff73565a37a`：`feat(web): persist ticket faces directly in formal museum and remove legacy title`
  - `b44e3d355ac66b952cfbd89efcf4f4e7981fe86f`：`test(e2e): verify Ticket Museum persistence and v2 backups`
  - 本报告提交：`docs/dispatch/reports/mvpr-museum-face.md`
