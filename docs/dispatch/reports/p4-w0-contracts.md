# Dispatch Report — P4-W0-S1 · Phase 4 契约冻结（p4-w0-contracts）

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p4-w0-contracts`
- **Base Commit**: `c21d4c878b6b34c938567058045a8af6f62d7b9e`（`integration/phase-4`）
- **Code Commits**:
  - M1 `3efda3794f1768bf76edc35ea1359bac1f8cfac3` — 同步契约与合并不变量
  - M2 `dec114f2dfc4aa3e10e780bf008b9762be52a9e4` — 通票与长距离运价契约
  - M3 `2bf687d7de49bc81d2504e202602b49081b81730` — 资源包校验器、基准用例超时、契约文档 v1.3
- **Head Commit**: 本报告提交后的 `HEAD`（完整值见回交消息）
- **Model Used**: `Claude Opus 5.6`。每笔提交只有一行署名，提交后逐笔核对过。

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- `git diff --name-only c21d4c8...HEAD`：
  - `docs/01-domain-contract-v1.0.md`（只在末尾加 §10）
  - `docs/dispatch/reports/p4-w0-contracts.md`
  - `packages/contracts/README.md`
  - `packages/contracts/src/`：`checks.ts`、`errors.ts`、`fare.ts`、`guards.ts`、`index.ts`、`long-distance.ts`、`pass.ts`、`resource-pack.ts`、`sync.ts`
  - `packages/contracts/tests/`：`long-distance.test.ts`、`pass.test.ts`、`resource-pack.test.ts`、`scene3d.test.ts`、`sync.test.ts`、`version.test.ts`
  - `packages/route-engine/tests/benchmark.test.ts`
- `pnpm-lock.yaml` 与基线相同（`git diff --quiet` 退出 0）。没有合并，没有推送，没有用 `git stash`。

**前任草稿的处理**：`errors.ts`、`fare.ts`、`guards.ts` 的改动与新文件 `checks.ts` 都保留。前三个只加错误码、把私有小函数移到 `checks.ts`，行为不变；`checks.ts` 由我续写，不从 `index.ts` 导出。

## 2. Milestones Completed

- [x] M1: `src/sync.ts` 与测试
- [x] M2: `src/pass.ts`、`src/long-distance.ts` 与测试
- [x] M3: `src/resource-pack.ts` 与测试；计时用例复核；`DOMAIN_CONTRACT_VERSION = '1.3'`；契约文档 §10

已有导出类型的形状没有改动，`apps/*` 与其他包零改动通过类型检查。

### 2.1 本地代码实际写出的同步操作

读代码得出，并用一次性探针核对：探针经 `journey-store` 和 `JourneyRepository` 真实写库，得到 11 条操作，跑完即删，没有提交。

| `entityType` | `op` | `payload` | 写入处 |
|---|---|---|---|
| `ride` | `upsert` | `{ ride, segments, visits, municipalityVisits }` | `JourneyRepository.recordRide` |
| `ride` | `upsert` | 同上，加 `action: 'confirm'`；首段另带 `confirmation { key, submitted, rideIds }` | `confirmRides` |
| `ride` | `upsert` | 同上，加 `action: 'edit'` 与 `before` | `editRide` |
| `ride` | `upsert` | 同上，加 `action: 'undo'` 与 `reverses` | `undoRide`（撤销编辑） |
| `ride` | `delete` | `{ action: 'undo', reverses }` | `undoRide`（撤销确认） |
| `ride` | `delete` | `null` | `deleteRide` |
| `ticket` | `upsert` | 裸 `CommemorativeTicket` | `saveCommemorativeTicket` |
| `ticket` | `upsert` | `{ action: 'collect', ticket, connectionCoverage? }` | `journey-store` 的两处存票 |

- `ride_segment`、`visited_station`、`municipality_visit` 在类型和 SQLite CHECK 里合法，但没有任何代码写出。契约以 `UNSUPPORTED_ENTITY_TYPE` 拒绝它们。
- 没有删除票的操作。
- 除合成乘车按预期得到 `SYNTHETIC_RECORD` 外，其余操作都通过 `checkSyncOp`，`resolveSyncOps` 给出的存活与墓碑状态符合预期。带 `connectionCoverage` 的联络票只读过代码，没有在探针里跑。

### 2.2 两条计时用例

| 用例 | 单跑 | 全仓并发，热缓存 | 全仓并发，冷缓存 | 历史并发读数 | 处理 |
|---|---|---|---|---|---|
| `route-engine` `benchmark.test.ts` | 0.47–0.57 s（3 次） | 1.34 s、1.12 s | 0.84–3.42 s（11 次） | 5.9 s、8.4 s、9.2 s（`p35v2-footprint.md`、`p35v2-exit.md`） | 加 30 s 用例超时 |
| `data-kansai` `municipalities.test.ts` 几何用例 | 0.36 s（2 次） | 0.84 s、0.73 s | 0.69–2.51 s（11 次） | 约 2.56 s（`mvpr-municipal-timeout.md`） | 不动 |

- 并发指 `turbo run test --force`，46 个任务都不取 Turborepo 缓存。冷缓存指开跑前另删本工作树的 `node_modules/.vitest-cache` 与各包 `node_modules/.vite`，做法同 P3.5-R6；11 次里有 5 次是基线对照（见 §3）。
- **基准**：今天的读数都没到 5 秒，但断言允许的预算加起来可到约 19 s（构建 2 s、34 次站点查询各 100 ms、34 次区域查询各 400 ms），默认超时会先于断言截断，历史上也确实截断过。断言未改；Biome 重排了缩进。
- **市町村**：几何加载已在 30 s 的 `beforeAll` 里，整个文件连同加载最慢 9.2 s，足够。

## 3. Verification Results (Real Runs Only)

下列命令都在代码终点 `2bf687d` 上跑，之后只加了本报告。环境变量 `TURBO_CACHE_DIR` 指向本工作树。

| 命令 | 退出码 | 结果 |
|---|---|---|
| `pnpm check` | `0` | Biome 检查 1134 个文件无问题；25 个任务成功（20 个取自本工作树缓存） |
| `pnpm test` | `0` | 46 个任务成功（44 个取自本工作树缓存） |
| `pnpm build` | `0` | 25 个任务成功，全部实跑 |
| `pnpm exec turbo run test --force --continue`（热缓存） | `0` | 46 个任务成功，全部实跑 |

**冷缓存对照：有偶发失败，基线上同样出现。** 每次开跑前清掉 Vitest 与 Vite 缓存，再跑 `turbo run test --force --continue`。基线是把本工作树临时切到 `c21d4c8` 跑的，跑完已切回。

| 提交 | 全部通过 | 失败用例 |
|---|---|---|
| `c21d4c8`（基线） | 5 次中 3 次 | `apps/web/tests/shell.test.tsx` “opens the Route panel from the dock search entry…” 2 次 |
| `2bf687d`（本分支） | 6 次中 3 次 | 同一条 3 次；其中 1 次另有 `packages/station-3d/tests/kyoto-render.test.tsx` 超过 5 秒 |

- `shell.test.tsx` 那条用 `findByRole` 等懒加载的路线面板，默认只等 1 秒，冷缓存时不够。基线也失败，不是本单引入的。
- `kyoto-render` 只失败过 1 次，同一次里基准读数也最高（3.42 s），机器应当最忙；基线 5 次没有出现，样本不足以断定与本单无关。
- 两个文件单跑都通过。都在写区外，没有改。
- 对照的前四次因脚本写法没有记下可靠退出码，通过与否以日志里的任务统计为准；后六次与首次记录了真实退出码。

- 每个里程碑提交前另跑过本包的 `biome check --error-on-warnings`、`tsc --noEmit` 与 `vitest run`；M3 时三条都退出 `0`，20 个文件、265 条测试。

**没有跑的**：`pnpm test:e2e`；Hermes 真机（本包只用了标准 ECMAScript 与 zod）；真实服务端或 PostgreSQL；真实资源包文件（只用构造的索引测试）。

## 4. 给 S2（同步后端与客户端）的入口

**服务端**
1. 推送：`parseSyncPushRequest` 只校验外层，再对每条操作跑 `checkSyncOp(op, Date.now())`。已有同名 `opId` 时用 `isSameSyncOp`：相同答 `duplicate`，不同答 `OP_ID_CONFLICT`，不覆盖。
2. 拉取：`parseSyncPullRequest`；游标用 `asSyncCursor` 从服务端序号生成。
3. 销户：`parseAccountDeletionRequest`，`confirmAccountId` 必须等于当前登录账户。

**客户端**
1. 推送前先跑 `checkSyncOp`，通不过的不发。用 `parseSyncPushResponse(value, request)` 核对应答，`accepted` 与 `duplicate` 都写 `syncedAt = serverTime`。
2. 用 `parseSyncPullResponse(value, request)` 核对拉取页。
3. 合并用 `resolveSyncOps`，读实体用 `readSyncEntityState`，写 SQLite 前仍须过 `local-db` 自己的完整校验。

**不能违反的不变量**
- 游标来自服务端序号，不来自 HLC。序号必须按提交顺序可见：普通 PostgreSQL 序列做不到，要在账户级锁内分配。
- `payloadJson` 按原文存成文本。改用 `jsonb` 会改写内容，`isSameSyncOp` 就会把重复误判成冲突。
- 墓碑不清理。
- 拉到的操作和 `nextCursor` 在同一事务里落库，并且先于下一次本地写入进入 `sync_op_log`，本地时钟才会越过它们。
- 合并后重算 `municipality_visits`；乘车已成墓碑的票存为 `rideId: null`；落败的操作留在日志里。
- 销户后或换账户时，本地游标与全部 `syncedAt` 归 `null`。
- HLC 排序一律用 `compareHlc` 或 `compareSyncOps`，不用字符串比较。

## 5. 给 S3（长距离运价与通票）的入口

1. **通票数据**：写成 `PassProductDetail`，入库前过 `assertPassProductDetail`。价格、期间、资格查不到写 `null`，不留空数组冒充“没有限制”。
2. **行程对比**：输入先过 `assertPassTripRequest`；每个 `PassCost` 用 `totalPassCost(items)` 生成，不手写总额；差额用 `passSavingYen`；输出前过 `assertPassComparison(comparison, request)`。
3. **都区市内**：输出过 `assertCityZoneResult`。距离按中心站算；“不适用”是 `OK` 加对应 `outcome`，不是 `NOT_APPLICABLE`。
4. **途中下车**：输出过 `assertStopoverResult(result, requestedStationIds)`，逐站按请求顺序作答。
5. **分割乘车券**：定价前先用 `findSplitRouteRefusals`，输出过 `assertSplitTicketResult`。只比基本运价，特急料金另算。

**不能违反的不变量**
- 任何一项金额未知，总额与差额就是 `null`，该项进 `unknownItemIds`，不得按 0 相加。
- `unverified` 不当作已覆盖。一个乘车段的各区间依次拼接，必须正好等于该段的 `segmentIds`。
- 行程段用 `journeyId` 加 `legId` 指认，因为 `r0` 这类 `legId` 在各行程间会重复。
- 非 `OK` 的长距离结果不带判定字段；除 `ERROR` 外都要有条文与官方网址。

**资源包（S1、S5、S6）**：`parseResourcePackIndex` 校验索引，`assertResourcePackFiles` 比较实读的字节数与 SHA-256，单个文件先用 `findResourcePackFile` 取条目。哈希由调用方计算。

## 6. Contract Requests

以下都在写区外，本单没有改。第 1 到第 3 项应在同步开放前处理。

1. **每次安装要有自己的 `nodeId`**：`apps/web/src/features/journey/web-journey-session.ts:62` 写死 `'web_journey'`，两台设备会铸出相同的 `opId`。`JourneyRepository.open` 只接受 `[A-Za-z0-9_]+`，UUID 要去掉连字符。
2. **时钟曾经超前的设备**：`appendSyncOperation` 以全日志最大 HLC 为水位，一旦某次写入时钟远超当前时间，校正后新操作仍会带着未来时间，一直被答 `CLOCK_TOO_FAR_AHEAD`。需要一个修复动作：给未同步的操作重发 HLC 与 `opId`，并同步改写 `reverses`。
3. **合成乘车不上传**：界面已承诺自检数据不上传，S2 的客户端须在推送前跑 `checkSyncOp`。
4. **统一排序**：`journey-store` 的 `latestUndoable`（`writes.ts:86`）与 `local-db` 的 `readSyncOpLog` 各有一套比较，建议换成 `compareSyncOps`。
5. **两条冷缓存脆弱用例**：给 `shell.test.tsx` 那条的 `findByRole` 加长等待时间，给 `kyoto-render.test.tsx` 加显式用例超时，断言不变。否则主控在新工作树里首跑 `pnpm test` 可能遇到偶发失败。
6. **儿童单程票**：`FareQuoteRequest` 与 `ItineraryFareRequest` 没有旅客类别，现有引擎算不出儿童单程运价。S3 做儿童对比时只能给 `null`，或另提契约增补。

## 7. 偏离派单与待确认

- **P4-W0-R2 的调研没有可用成果**：该分支仍停在 `c21d4c8`。通票形状依据派单文字与公开规则的一般知识设计，没有逐条对照官方条款；仓库里也没有写入任何真实价格或条文。S3 录入真实产品时若有放不下的条款，应提 Contract Request，不要塞进说明文字。
- **自定数值**：时钟超前上限 5 分钟、每次推送 200 条、每次拉取 500 条、单条 `payloadJson` 1,000,000 个 UTF-16 单元，都是我定的，派单没有给数。改动只需改常量。
- **资源包比 README §4 更严**：路径段限 `[A-Za-z0-9._-]`，忽略大小写后不得重复；`bytes` 必须大于 0；署名与文件至少一条；`commit` 须为 40 位。`feat/p4-japan-pmtiles` 现有的写法符合这些限制（读代码比对，没有拿它的产物跑）。
- **合并粒度是整个实体**：两台设备同时改一条乘车的不同字段，只保留较晚的一份，较早的仍在日志里。这是派单规定的规则，产品上需要知道。

## 8. Open-Source & Honesty Self-Check

- 没有写入任何铁路事实；测试里的车站、价格、条文都是构造数据。
- 未知金额、未核实覆盖、未判定结果都有显式表达，并由守卫和测试守住。
- 没有新增依赖，没有提交大文件。

## 9. Resume Instructions

本单已完成，可直接合并。合并后 `DOMAIN_CONTRACT_VERSION` 为 `1.3`，S2 与 S3 从 §4、§5 开始。
