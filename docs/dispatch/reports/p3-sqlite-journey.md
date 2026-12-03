# Dispatch Report — P3-S1

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p3-sqlite-journey`
- **Base Commit**: `38eb270`
- **Head Commit**: 最终 SHA 见交接回复。S0–S4 的 SHA 见下文。
- **Model Used**: Codex（GPT-6）
- **Contributor**: Codex <267193182+codex@users.noreply.github.com>

## 1. Owned Paths Check

白名单核对通过。本次只添加 `packages/journey-store`，随同调整 `packages/local-db` 的 v1 事务、备份、证据逻辑及对应测试。锁文件由 `pnpm --filter @senkiro/journey-store install --offline --ignore-scripts` 自动更新，退出码 0，仅新增旅程包 importer。

以 `git diff --name-only 38eb270...HEAD` 核对的路径如下。

- `docs/dispatch/reports/p3-sqlite-journey.md`
- `packages/journey-store/package.json`
- `packages/journey-store/src/backups.ts`
- `packages/journey-store/src/catalog.ts`
- `packages/journey-store/src/csv.ts`
- `packages/journey-store/src/index.ts`
- `packages/journey-store/src/read.ts`
- `packages/journey-store/src/result.ts`
- `packages/journey-store/src/tickets.ts`
- `packages/journey-store/src/writes.ts`
- `packages/journey-store/tests/backups.native.test.mjs`
- `packages/journey-store/tests/backups.test.ts`
- `packages/journey-store/tests/catalog-fixture.ts`
- `packages/journey-store/tests/coverage.test.ts`
- `packages/journey-store/tests/fixtures.ts`
- `packages/journey-store/tests/synthetic-isolation.test.ts`
- `packages/journey-store/tests/writes.test.ts`
- `packages/journey-store/tsconfig.build.json`
- `packages/journey-store/tsconfig.json`
- `packages/journey-store/vitest.config.ts`
- `packages/local-db/src/backup-error.ts`
- `packages/local-db/src/backup.ts`
- `packages/local-db/src/driver.ts`
- `packages/local-db/src/hlc.ts`
- `packages/local-db/src/index.ts`
- `packages/local-db/src/repository.ts`
- `packages/local-db/src/ride-facts.ts`
- `packages/local-db/src/sqlite.worker.ts`
- `packages/local-db/src/validation.ts`
- `packages/local-db/src/wasm.ts`
- `packages/local-db/src/web-protocol.ts`
- `packages/local-db/src/web.ts`
- `packages/local-db/tests/journey.test.ts`
- `packages/local-db/tests/web-persistence.test.ts`
- `pnpm-lock.yaml`

## 2. Milestones Completed

- [x] S0 `d494fd8` 核对 W0 的 Wave 1 对接表、`JourneyAccess`、v1 六表与 HLC，建立 30 项既有测试基线。
- [x] S1 `3417e14` 在已有驱动的同一事务提交多腿、证据与 HLC。确认键及编辑前事实存在 v1 日志，原样重试返回原先同序 ride ID。支持编辑、按 ride 撤销和删除。旧收藏脱离 ride 时保留票面。
- [x] S2 `d978a92` 在同一读事务从合格 ride ID 读取时间轴、聚合和点亮 ID。站点采用上车、下车与换乘证据，车型采用非空确认值。收藏候选沿用同一个 provenance 条件。
- [x] S3 `4c0d1e5` 按指定地区、目录版本和日期计算线路及公司范围，用原区段 ID 或乘车日有效且有来源的唯一映射点亮。时间轴保留原 ID、历史日期和公里快照。
- [x] S4 `bdac953` 通过 JSON、CSV 和原始 SQLite 恢复六表、HLC 和票面。文本先验结构及引用再在一笔事务替换，SQLite 先校验只读暂存库，再使用 SQLite 的页备份事务替换目标。
- [x] S5 测试、类型检查、构建及范围复核。Web Worker 协议模拟覆盖备份预检错误码、内存回退标记与二进制导出。

## 3. Verification Results

Windows PowerShell，Node 24.15.0，pnpm 10.33.0。Node WASM 测试执行真实 SQLite；原生交叉测试使用 `node:sqlite` 从磁盘打开、复制 WASM 导出的文件，再由 WASM 恢复并比对。原生接口参考 [Node.js 24.15.0 SQLite 文档](https://nodejs.org/download/release/v24.15.0/docs/api/sqlite.html)。

| 命令 | 退出码 | 实际结果 |
| --- | ---: | --- |
| `pnpm --filter @senkiro/local-db test`（S0） | 0 | 3 文件，30 项通过 |
| `pnpm --filter @senkiro/journey-store --filter @senkiro/local-db test` | 0 | 旅程包 5 文件、19 项，local-db 3 文件、31 项 |
| `pnpm --filter @senkiro/journey-store --filter @senkiro/local-db typecheck` | 0 | 两包 TypeScript 无错误 |
| `pnpm --filter @senkiro/journey-store --filter @senkiro/local-db build` | 0 | 两包构建完成 |
| `pnpm exec biome check --error-on-warnings packages/journey-store packages/local-db` | 0 | 43 文件，无警告 |
| `git diff --check 38eb270` | 0 | 无空白错误 |

| 验收输入 | 实测结果 |
| --- | --- |
| 两个并发同键确认及独立键使用同一 ride ID | 同键两次均返回原顺序的 2 个 ride ID，仅 2 条初始 HLC；同键调换两腿或独立键重用 ID 返回 `CONFLICT`。编辑、删除后再重试仍返回原凭据。 |
| SQLite 第二腿插入触发中止 | SQLite 返回 `SQLITE_CONSTRAINT_TRIGGER`，入口返回 `STORAGE_FAILURE`。六表均空，同键重试成功。 |
| 同区较早合成记录、三次真实实访和已有票 | 首访由最早真实记录触发；编辑移出、撤销移回、删除及再撤销后依次切换为第二、第一、第二、第三次实访。旧票 `rideId` 为 `null`。 |
| 专项合成隔离 | 先写 1 条用户确认样本，再写不同区段、站、区、车型的 `sk:ride:local:probe-` 样本。随后写无前缀样本和同区更早样本。最终 SQLite 有 4 条 ride，时间轴仅 1 条；点亮和计数均为 1 段、2 站、1 市区町村、1 都道府县、1 车型。探针的票候选为 `null`。 |
| 5 段中 1 段正反各乘一次 | 段数 1/5、20%；公里 1/4、25%。两段同公里进入分母，往返不重复。途经站未点亮，合法 `unknown` ride 仍在时间轴，车次字符串不会增加车型。 |
| 跨社直通、线路与公司交集 | 全部范围 2/5 段，1/4 km；另一公司对应 1/2 段、0/0 km、公里比率 `null`。空交集为 0/0 段、段比率 0、公里比率 `null`。 |
| Osaka Metro 谷町、四つ橋、堺筋 | 段数分母 44，未知公里 44，公里分母 0，公里比率 `null`。加入御堂筋后，分母为 63 段和 24.5 km，仍有 44 段公里未知。 |
| 历史区段 | 4 条历史 ride 都保留在时间轴；仅有来源、无歧义且乘车日有效的 1 段点亮当前区段。缺来源、两个目标或日期不适用的映射没有点亮。 |
| 每种备份格式 | 恢复 3 ride、3 区段行、9 站证据、3 行政证据、1 票、5 HLC；合成行随备份保存。长站名、引号、逗号、CRLF/LF、空串、`null` 和 0 往返一致。恢复前后六表、时间轴、足迹、票候选及票面相等，重复恢复相同。恢复后确认键仍可重放，撤销后 HLC 从原计数器继续。 |
| 导入反例 | 损坏输入、缺表、坏引用、非法票面、非法来源和 JSON/CSV 重复 ID 均拒收。错误版本返回 `UNSUPPORTED_VERSION`，未确认替换返回 `REPLACE_CONFIRMATION_REQUIRED`。JSON/CSV 在写最后一表时强制中止，SQLite 预检通过后因目标处于事务中写入失败；三种失败后均逐表核对旧库无差异。 |

**CSV v1** 使用 UTF-8，首行为 `senkiro-journey,1`。每表先写 `table,<表名>,<按序列名>`，后接零到多行 `row,<表名>,<按列值>`。六个表段及精确列序由 `JOURNEY_BACKUP_COLUMNS` 定义。每个值本身是 JSON，`null`、`0`、JSON 空字符串和对象各自保留类型。CSV 的逗号、引号及换行字段以双引号包住，字段内双引号写成两个；导出使用 CRLF，导入接收 LF、CRLF 及文件首 BOM。ride、区段、站、行政区和票的引用沿用 v1，操作日志可以引用已删除实体。

**未测平台** 包括真实浏览器 Worker、OPFS 关闭重开、正式 Web UI 与浏览器矩阵，以及 Expo 和设备。Web Worker 模拟检查了协议和回退标记。全仓检查留给总控合入时执行。

## 4. Contract Requests

- W2 在装配 `JourneyCatalog` 时给轨道目录绑定明确且可重复的版本标识。当前 Kansai 行政区包已有 `KANSAI_MUNICIPALITY_VERSION`，轨道目录尚无共享 `trackVersion` 导出。查询与装配应引用同一个值。
- Phase 5 的 `ExpoSqliteDriverContract` 实现需要接上同语义的 `inspectSQLite`，使用暂存连接预检二进制。当前 Node 和 Web 驱动已提供该接口，外部旧驱动保留原类型兼容性。
- 历史 ride 的 v1 行没有 region 字段。若其区段、线路和端点在全部已选版本的目录中都无可证关联，要在地区视图显示这类记录，需要补有来源的历史目录或另立跨地区读取契约。

## 5. Open-Source & Honesty Self-Check

- [x] 提交无密钥、令牌、`.env` 和 `data/raw/`。
- [x] 5 段与用户样本是测试夹具；44 段及 24.5 km 直接由当前正式关西版本验证。公里未知保留 `null`。
- [x] 合成行由保存的 provenance 排除，允许其随备份恢复。票面模板、水印和禁码按 W0 契约校验。
- [x] 每个里程碑保留 Gemini 和 Codex 共同作者署名。

## 6. Resume Instructions

总控在本工作树核对最终 SHA、白名单和报告后，从集成树按规程合入。W2 从 `@senkiro/journey-store` 导入 `openJourneyStore(driver, { nodeId, catalogs })`。复用现有 `LocalDbDriver`，把同一个 `JourneyAccess` 注入 Journey、Atlas 和 Ticket Museum。目录参数使用同一轨道版本的 segments、lines、stations 与选定的行政区版本，关西站区证据由 `getKansaiStationMunicipalityEvidence(stationId, date, KANSAI_MUNICIPALITY_VERSION)` 提供。

UI 通过驱动的 `persistenceMode` 和 `persistenceFallbackReason` 显示真实存储模式。遇到 `memory-fallback` 时提示离开会丢失本次内存内容，并提供 `exportBackup('json' | 'csv' | 'sqlite')`。先 `inspectBackup`，用户确认替换后再 `restoreBackup({ backup, confirmReplace: true })`，成功后重新读取 Journey 和收藏。W2 复验正式页面中 OPFS 关闭重开、加载依赖失败时的回退及实际下载恢复。
