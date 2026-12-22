# 派单书 · P4-S2（同步后端与同步客户端）

- **模型**：Claude Opus 5.6 · XHigh
- **署名行**：`Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`
- **分支 / 工作树**：`feat/p4-hono-sync` · `E:\Workteree\SENKIRO\p4-hono-sync`
- **报告**：`docs/dispatch/reports/p4-hono-sync.md`
- **先读**：[README](README.md) §3 共同规则；`docs/dispatch/reports/p4-w0-contracts.md` §2.1、§4、未解决问题；`packages/contracts/src/sync.ts` 与 `tests/sync.test.ts`；`packages/local-db/src/{hlc,ddl,schema,repository,backup,driver}.ts`；`packages/journey-store/src/{writes,tickets,backups}.ts`

## 1. 目标

用户不登录也能一直使用；登录后，本地积累的乘车与车票一条不丢地上云，多台设备离线增删后得到同一结果，并能随时完整导出或彻底销户。

同步契约已冻结在 `packages/contracts/src/sync.ts`。本单实现它，不改它；放不下时写 Contract Request。

## 2. 交付内容

### 2.1 服务端 `apps/api`

- Hono + Drizzle（PostgreSQL）+ Better Auth，导出 Hono RPC 的应用类型供客户端使用，不生成代码。
- **推送**：先 `parseSyncPushRequest`，再逐条 `checkSyncOp`。同名 `opId` 用 `isSameSyncOp` 区分 `duplicate` 与 `OP_ID_CONFLICT`，不覆盖已存内容。
- **序号**：每个账户一条单调序号，在账户级行锁内分配，保证按提交顺序可见。不用 PostgreSQL 序列，不用 HLC 当游标。
- **`payloadJson` 按原文存 `text`**，不用 `jsonb`。墓碑永久保留。
- **拉取**：按序号分页，`nextCursor` 必须前进；账户之间完全隔离。
- **导出**：返回该账户在服务端的全部内容。
- **销户**：`confirmAccountId` 与当前账户一致才执行；在一个事务里物理删除操作、墓碑、设备、会话与凭据，提交后才应答。
- **认证**：邮箱加密码、Passkey；OAuth 由环境变量开启，没配置就不出现。会话 Cookie、可信来源、请求体上限和限流都要有。不自建密码散列。
- 日志不得出现 payload、邮箱、令牌。

### 2.2 客户端 `packages/sync-client`

- 传输层与时钟由外部注入，浏览器、Node 与将来的 Expo 都能用；不依赖 React 与 DOM。
- 推送前跑 `checkSyncOp`，示例乘车不离开设备。
- 拉到的操作与 `nextCursor` 在同一个事务落库，并先于下一次本地写入进入 `sync_op_log`。
- 合并用 `resolveSyncOps`，写入前仍过 `local-db` 自己的完整校验；合并后重算 `municipality_visits`；乘车成墓碑的票存为 `rideId: null`。
- 中断、重复、乱序、部分拒绝、401 都能恢复；换账户或销户后把游标与全部 `syncedAt` 清空。

### 2.3 `packages/local-db` 的配套改动

只做同步必需的增量，已有数据库与备份必须照常打开。

- **每次安装一个 `nodeId`**：现在网页端写死为 `web_journey`，两台设备会生成相同的 `opId`。提供生成并持久化安装标识的函数，网页接线由 P4-S4 做。
- **旧操作换号**：以共用 `nodeId` 写下且从未同步的操作，首次同步前在一个事务里换成本机标识，实体内容不变，顺序不变。中途失败须整体回滚。
- **时钟修复**：设备时钟曾大幅超前时，后续操作会一直被 `SYNC_MAX_FUTURE_SKEW_MS` 拒绝。提供重发 HLC 的修复动作，并保证结果不丢。
- 同步游标与账户标识的本地存储。

### 2.4 自托管

- 根目录 `docker-compose.yml`：PostgreSQL（含 PostGIS）与 API；`apps/api/Dockerfile`；`.env.example` 只放占位值。
- `apps/api/README.md`：从零启动、升级、备份、恢复的步骤。

## 3. ownedPaths

- `apps/api/**`、`packages/sync-client/**`、`docker-compose.yml`
- `packages/local-db/**`（仅限 §2.3，已有断言不得放宽）
- `docs/dispatch/reports/p4-hono-sync.md`

不得修改 `packages/contracts/**`、`packages/journey-store/**`、`apps/web/**`。

## 4. 里程碑

- **M1 · 服务端存储与推拉内核**
- **M2 · 认证、导出与销户**
- **M3 · 同步客户端与本地库配套**
- **M4 · 多设备收敛测试与自托管配置**

每个里程碑通过本包测试后提交。

## 5. 必须有的测试

- 用固定种子生成多设备随机历史：离线增、改、删、撤销、断线重发、分页任意切分后，所有设备与服务端结果一致，且没有丢失任何操作。
- 未登录积累的历史首次登录后全部上云；第二台设备拉取后逐字段相同。
- 旧操作换号、时钟修复、换账户、销户各自的失败回滚。
- 两个账户互相读不到、写不进对方的数据。
- 游标漏读：两个事务并发写同一账户时，读者不会跳过后提交的小序号。

测试数据库用 `@electric-sql/pglite`，版本锁 `0.6.3`，与 `packages/data-japan` 相同。PGlite 只有一个连接，**测不出真正的并发**。游标漏读一条要在真实 PostgreSQL 上验证：可以在仓外临时目录用 npm 的 `embedded-postgres` 启动，不写进仓库依赖；做不到就在报告里标「未验证」，不得以 PGlite 结果代替。

## 6. 验证与回交

- `pnpm check`、`pnpm test`、`pnpm build`，记录真实退出码。
- 从 PowerShell 起一次 API，跑通注册、推送、另一设备拉取、导出、销户，附命令与结果。
- 本机没有 Docker：`docker compose up` 一律写「未验证」。
- 报告写明给 P4-S4 的接线入口：安装标识、登录状态、同步触发、导出、销户各调用哪个函数。

## 7. 不做

- 网页界面与接线（P4-S4）；PostGIS 业务查询；付费功能；部署到任何外部服务；注册任何第三方账号或申请密钥。
