# 派单书 · P4-W0-S1（Phase 4 契约冻结）

- **模型**：Claude Opus 5.6 · XHigh
- **署名行**：`Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`
- **分支 / 工作树**：`feat/p4-w0-contracts` · `E:\Workteree\SENKIRO\p4-w0-contracts`
- **报告**：`docs/dispatch/reports/p4-w0-contracts.md`
- **先读**：[README](README.md) §3 共同规则与 §4 资源包协议；`docs/01-domain-contract-v1.0.md`；`packages/contracts/src/{journey,fare,guards,errors,ids}.ts`；`packages/local-db/src/{hlc,schema,repository,backup}.ts`；`packages/journey-store/src/writes.ts`

## 1. 目标

P4-S2（同步后端）与 P4-S3（长距离运价、通票）都在等这一单。交付它们可以直接实现的类型、运行时校验和不变量测试，不写引擎和服务端。

已有类型只增不改，现有调用方必须零改动通过类型检查。`DOMAIN_CONTRACT_VERSION` 升到 `1.3`。

## 2. 交付内容

### 2.1 同步契约 `src/sync.ts`

- **`compareHlc(a, b)`**：依次按时间数值、计数器数值、`nodeId` 码点比较。现有 HLC 的计数器没有补零，时间段又允许毫秒或 ISO 两种写法，所以字符串排序会出错；测试里要有字符串排序会判错的反例。
- **推送**：请求含 `deviceId` 与 `SyncOpLogEntry[]`；响应逐条给出 `accepted`、`duplicate` 或 `rejected`，拒绝时带枚举错误码。
- **拉取**：请求含游标与上限；响应含操作列表、下一游标和 `hasMore`。游标是服务端单调序号的不透明字符串，不能用 HLC 充当，否则迟到的旧时钟操作会被其他设备漏掉。类型和注释都要写清这一点。
- **合并规则**：同一 `(entityType, entityId)` 按 HLC 后写者胜，删除保留墓碑，`opId` 幂等。提供纯函数 `resolveSyncOps`，并用测试证明结果与到达顺序无关、重复应用不变。
- **时钟偏差**：定义未来时间的容许上限与对应错误码。
- **账户**：全量导出与彻底销户的请求、响应类型。导出复用现有备份格式。
- 先查清本地代码实际写出哪些 `entityType`、`payload` 各是什么形状，把结论写进报告；契约不得假设代码里不存在的写入。

### 2.2 通票契约 `src/pass.ts`

保留现有 `PassProduct` 与 `PassEligibility`，在其上扩展：

- **价格**：分旅客类别、购买渠道与生效期，查不到为 `null`。
- **有效日**：区分连续使用与任选日期；区分发售期与利用期。
- **资格**：如短期滞在签证要求。
- **逐段覆盖状态**：`covered`、`supplement_required`、`not_covered`、`unverified` 四态，补票额可为 `null`。要能表达 Nozomi/Mizuho 特例券、第三部门线路补票，以及青春18 的通过特例区间。
- **多日行程对比**：输入多日行程，输出单买总价与各通票方案加补票额的比较。任何一段价格未知时，总额必须为 `null` 并列出未知项，不能当 0 相加；用校验函数和测试守住。

### 2.3 长距离运价契约 `src/long-distance.ts`

特定都区市内（含山手线内）判定结果、途中下车与有效天数结果、分割乘车券核验结果。每个结果都带条文引用、官方网址和拒绝原因，沿用现有六态 `FareQuoteStatus` 与 `FareExplanationStep`。

### 2.4 资源包契约 `src/resource-pack.ts`

用 zod 实现 README §4 的 `pack-index.json`：路径禁止绝对路径与 `..`，SHA-256 固定小写 64 位，未知 `kind` 报错。

### 2.5 两条计时脆弱用例

`packages/route-engine/tests/benchmark.test.ts` 与 `packages/data-kansai/tests/municipalities.test.ts` 在全仓并发时贴近 Vitest 默认 5 秒超时。先实测，再只给需要的用例或钩子加显式超时；不改任何断言。后者的几何加载已在 P3.5-R6 移进 `beforeAll` 并给了 30 秒，若实测已足够就保持不动，并在报告里说明。

## 3. ownedPaths

- `packages/contracts/**`
- `docs/01-domain-contract-v1.0.md`（只加 1.3 增补章节）
- `packages/route-engine/tests/benchmark.test.ts`
- `packages/data-kansai/tests/municipalities.test.ts`
- `docs/dispatch/reports/p4-w0-contracts.md`

## 4. 里程碑

- **M1 · 同步契约与合并不变量**
- **M2 · 通票与长距离运价契约**
- **M3 · 资源包校验器、超时复核与文档增补**

## 5. 验收

`pnpm check`、`pnpm test`、`pnpm build` 全部退出 0；报告附一段给 S2、S3 的使用说明，写清入口函数和不能违反的不变量。
