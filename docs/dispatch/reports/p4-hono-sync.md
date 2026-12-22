# Dispatch Report — P4-S2 · 同步后端与同步客户端（p4-hono-sync）

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p4-hono-sync`
- **Base Commit**: `8eae0fc`（`integration/phase-4`）
- **Code Commits**:
  - M1 `f03e165` — 每账户同步日志的存储与推拉
  - M2 `39b695c` — 登录、导出、销户
  - M3 `b3eb066` — 本地库：安装标识、旧操作换号、时钟修复、合并
  - M3 `3b8e2a2` — 同步客户端
  - M4 `7b7f462` — 多设备随机历史收敛测试
  - M4 `8c7f0fd` — 自托管文件与恢复步骤
  - `0c1a6c8` — 自查修正：较新版本的操作在更新后重新显示
- **Head Commit**: 本报告提交后的 `HEAD`（完整值见回交消息）
- **Model Used**: `Claude Opus 5.6`。每笔提交只有一行署名，提交后逐笔核对过。

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- `git diff --name-only 8eae0fc...HEAD`：
  - `apps/api/**`（新包 `@senkiro/api`）
  - `packages/sync-client/**`（新包 `@senkiro/sync-client`）
  - `packages/local-db/src/`：改 `backup.ts`、`ddl.ts`、`index.ts`、`schema.ts`、`ticket-connection-coverage.ts`、`wasm.ts`；新增 `sync-fold.ts`、`sync-log.ts`、`sync-merge.ts`、`sync-state.ts`
  - `packages/local-db/tests/`：只新增 `sync-*.ts` 四个文件，已有测试一字未改
  - `docker-compose.yml`
  - `docs/dispatch/reports/p4-hono-sync.md`
- `packages/contracts`、`packages/journey-store`、`apps/web`、根配置与 `pnpm-lock.yaml` 相对基线无改动。没有推送，没有用 `git stash`。
- **本单新增了依赖，锁文件要在合入时重锁。**

## 2. Milestones Completed

- [x] M1: 服务端存储与推拉内核
- [x] M2: 认证、导出与销户
- [x] M3: 同步客户端与本地库配套
- [x] M4: 多设备收敛测试与自托管配置（Docker 部分未验证，见 §3）

### 2.1 关键做法

- **游标**：序号在账户行锁内分配，所以按提交顺序可见。游标带「日志纪元」，换账户、销户重建、恢复旧备份后的旧游标都会被识破，客户端随即从头核对。
- **原文存储**：客户端发来的字段都存成 `text`，取回时逐字符相同。
- **本地库**：只加一张 `sync_state(key, value)` 表，`SCHEMA_VERSION` 仍是 2，旧版应用照常打开。安装标识、账户、游标都不进任何备份；恢复备份后安装标识不变，账户与游标清空。
- **合并**：表的内容只由操作日志决定，与到达顺序、分页、重复无关。拉到的一页和游标同一事务落库。
- **首次同步前**，一个事务里依次完成：绑定账户、补全 v1 票根操作缺的三个空字段、共用 `nodeId` 换号、给没有历史的行补操作。任何一步失败，整体回滚。
- **合成乘车**：发送前就拦下，它们的删除记录也不发。

## 3. Verification Results (Real Runs Only)

环境变量 `TURBO_CACHE_DIR` 指向本工作树。前三条在代码终点 `0c1a6c8` 上跑，之后只加了本报告。

| 命令 | 退出码 | 结果 |
|---|---|---|
| `pnpm check` | `0` | Biome 检查 1228 个文件无问题；27 个任务成功（22 个取自本工作树缓存） |
| `pnpm test` | `0` | 49 个任务成功（44 个取自本工作树缓存） |
| `pnpm build` | `0` | 27 个任务成功（22 个取自本工作树缓存） |
| `TEST_DATABASE_URL=… vitest run postgres`（`apps/api`，PostgreSQL 17） | `0` | 4 条全过 |
| `playwright test exit-gate-0 exit-gate-3-data exit-gate-3.spec p35v2-tickets --project=chromium`（`apps/web`） | `0` | 30 条通过，2 条截图用例按设计跳过；含真实 OPFS 数据库与 JSON、CSV、SQLite 三种备份的恢复 |
| `pwsh -File e2e.ps1`（端到端，见 §3.2） | `0` | 全部步骤符合预期 |

### 3.1 游标漏读：已在真实 PostgreSQL 上验证

用仓外临时目录里的 `embedded-postgres` 17.12 跑，没有写进仓库依赖。

1. 两个事务并发写同一账户，小序号没提交时，读者看不到更大的序号。
2. **反证**：同样的步骤换成普通序列，确实会漏读，说明第 1 条测得出问题。
3. 多个写者竞争时，持续拉取的读者收齐每一条操作。
4. 推送进行中销户，提交后不留任何行。

没有设 `TEST_DATABASE_URL` 时这四条显示为跳过，`pnpm test` 里就是如此。

### 3.2 端到端：PowerShell 起 API，连真实 PostgreSQL

`pnpm --filter @senkiro/api build` 后运行 `node apps/api/dist/main.js`，用 `Invoke-WebRequest` 依次请求。账号与密钥都是脚本现生成的随机值。

| 步骤 | 结果 |
|---|---|
| `POST /api/auth/sign-up/email` | 200 |
| `POST /api/sync/push`，同一请求再发一次 | 200 `accepted`；200 `duplicate` |
| 未登录时 `POST /api/sync/pull` | 401 `UNAUTHENTICATED` |
| 第二台设备登录后拉取 | 200，1 条操作，`payloadJson` 逐字符相同 |
| `POST /api/account/export` | 200，1 条乘车、1 条操作、2 台设备 |
| `POST /api/account/delete`，确认了别的账户 | 400 `INVALID_REQUEST` |
| `POST /api/account/delete` | 200，`deletedOps: 1` |
| 第一台设备再推送；再登录 | 401；401 |

随后三台 `sync-client` 设备并发写入、编辑彼此的乘车并同步：45 条乘车、82 条操作，三台设备与服务端的导出完全相同。服务端日志里搜不到邮箱、密码和乘车编号。

### 3.3 收敛测试覆盖的情形

`packages/sync-client/tests/convergence.test.ts`，固定种子 12 组，每组 70 步，三台设备都用真实的 `journey-store` 写入：

- 新增（单段与多段）、编辑、撤销、删除、收票，互相编辑对方的乘车；
- 第三台设备先用旧的共用 `nodeId` 离线积累，中途才登录；
- 每页 1 到 9 条任意切分；三台同时同步；
- 请求丢失、应答丢失、本地数据库在三处不同位置写入失败；
- 时钟各差最多 4 分钟，中途跳动；常有完全相同的时间戳。

每组结束时核对四件事：所有设备与服务端导出逐字段相同；任何设备写过的操作一条不少、内容不变；各表与契约的 `resolveSyncOps` 结果一致；一台全新设备只靠拉取得到同样内容。

**测试本身也验过**：故意去掉市町村重算、票根关联更新、撤销引用改写，三次都变红。

其余场景在 `tests/sync.test.ts`：

- 未登录历史首次上云，第二台设备逐字段相同；
- 换账户、销户、翻页中途失败都整体回滚；
- 时钟快一年后修复；两台设备共用同一安装标识；
- 会话过期；请求过大时拆分；部分操作被拒；
- 服务端恢复旧备份后补传；同步中途恢复本地备份；
- 两个账户互相隔离。

旧操作换号与时钟修复的回滚在 `packages/local-db/tests/sync-state.test.ts`。

### 3.4 没有验证的

- **`docker compose up`、镜像构建、容器健康检查**：本机没有 Docker。做过的替代检查有两项：`docker-compose.yml` 符合官方 compose-spec 模式；按 `Dockerfile.dockerignore` 留下的文件在仓外手工执行了 Dockerfile 里的安装与构建，得到的程序能启动。
- **`pg_dump` 与恢复步骤**：手头的 PostgreSQL 不带这些工具。其中换纪元的那条 SQL 及之后的补传有测试。
- **GitHub、Google 真实登录**：只测到生成跳转地址。通行密钥用软件模拟的认证器测过，没有用真实浏览器和设备。
- **Expo / Hermes**：代码只用标准 `fetch`、`AbortController`、`crypto.getRandomValues`（可注入），没有在真机上跑。
- **真实网页里的同步**：接线属于 P4-S4。

## 4. 给 P4-S4 的接线入口

完整示例与各结果的处理办法见 [`packages/sync-client/README.md`](../../../packages/sync-client/README.md)。

| 用途 | 调用 |
|---|---|
| 安装标识 | `await ensureInstallationId(driver)`（`@senkiro/local-db`），在 `openJourneyStore` **之前**调用，结果作为 `nodeId` 传入，替换 `web-journey-session.ts` 里写死的 `'web_journey'` |
| 建立客户端 | `createHttpTransport({ baseUrl })`、`createAccountClient({ baseUrl })`、`createSyncClient({ driver, transport })`，`driver` 与行程库共用一个 |
| 登录状态 | `transport.getAccount()` → `{ accountId, email }` 或 `null` |
| 可用登录方式 | `accounts.getAuthMethods()`，只显示返回的方式 |
| 注册、登录、退出 | `accounts.signUp`、`signIn`、`signOut`；第三方登录用 `startOAuth(provider, 回跳地址)` |
| 通行密钥 | `@better-auth/passkey/client`，指向同一个 `baseUrl`，需要网页端新增依赖 |
| 触发同步 | `sync.sync()`：打开应用、每次写入后、`online`、`visibilitychange` 时调用。运行中的重复调用会合并，不必防抖 |
| 导出 | `sync.exportAccount()`，其中 `data.backup` 就是现有的 JSON 备份 |
| 销户 | `sync.deleteAccount(accountId)`，本机数据保留 |

**界面必须处理的**

1. `sync()` 返回 `account-changed` 时先问用户，同意后才调用 `sync({ switchAccount: true })`。这会把本机全部历史传进新账户，之后分不开。
2. `pulled > 0` 时重新读取行程。
3. `held` 里除 `SYNTHETIC_RECORD` 外的条目，表示有记录没有上云，要告诉用户。
4. 网页与 API 必须同站（例如 `app.example.org` 与 `api.example.org`），否则浏览器不带登录 Cookie。
5. 没有邮件服务，忘记密码无法找回。

## 5. 偏离派单之处

1. **换账户多一步确认**。派单要求换账户后清空游标与 `syncedAt`；本单先返回 `account-changed`，得到同意才清空并上传，避免共用电脑时把一个人的历史传进另一个人的账户。
2. **`local-db` 的改动比 §2.3 字面多三处**，都为零丢失所需：
   - `sync-fold.ts`：由日志推出整张备份的纯函数，服务端导出与客户端合并共用同一规则；
   - 联络票校验放宽：同一份备份在两台设备恢复后会有两条相同的收票记录，原规则会让票夹打不开。原有断言全部保留并通过；
   - 没有历史的行（例如手工删过日志的备份）在首次同步时补一条操作，否则永远不会上云。
3. **请求过多**答 429 与 `Retry-After`，错误码用 `INTERNAL`，因为契约没有对应的码。

## 6. Contract Requests

1. `SYNC_ERROR_CODES` 增加 `RATE_LIMITED`。
2. `web-journey-session.ts:62` 与 `local-db-probe.tsx` 的固定 `nodeId` 换成安装标识（P4-S4）。换之前也能同步，旧标识每次同步前会自动换号。
3. `AccountExportResponse` 没有登录方式的字段，因此导出不含通行密钥名称与第三方账号绑定。密码哈希与会话是有意不导出的。
4. `latestUndoable`（`journey-store/src/writes.ts`）用 `localeCompare` 比较 HLC，建议换成 `compareSyncOps`。

## 7. 已知限制

- 冲突按整条乘车或票根取较晚的一次，不按字段合并。落败的修改仍在日志与备份里。
- 同一份旧备份在两台设备上各自恢复并同步，历史会有两份相同的操作；乘车本身不重复。
- 恢复备份后再同步，云端已有的内容会合并回来，不等于「回到备份时的状态」。
- 若一条操作在服务端时钟出错时以未来时间被接收，本机的时钟修复会等到那个时间过去。
- PostGIS 官方镜像只有 amd64。

## 8. Open-Source & Honesty Self-Check

- 没有写入真实账号、密钥、邮箱或外部地址；`.env.example` 的密钥项都是空的。
- 新增依赖：`hono`、`@hono/node-server`、`better-auth`、`@better-auth/passkey`、`@better-auth/drizzle-adapter`、`drizzle-orm`、`pg`，都是 MIT 或 Apache-2.0。
- 没有注册外部账号，没有部署，没有派生子代理。
