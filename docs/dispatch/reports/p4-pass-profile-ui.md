# Dispatch Report — P4-S4 · 通票工作台与账户界面（p4-pass-profile-ui）

- **Status**: `READY_FOR_MERGE`
- **Branch**: `claude/p4-pass-profile-ui-2a5664`
- **Base Commit**: `2ad3cac`（`integration/phase-4`）
- **Code Commits**:
  - M1 `f1d3ca2` — 账户与同步接进 Profile
  - M2 `b2fa06e` 路线引擎的两种偏好；`b269709` 通票列表与回本对比
  - M3 `edb28ab` — 覆盖地图、行李优先、通票优先
  - M4 `c214e81` — 真实联调与 Playwright 用例，以及它们查出的界面修正
  - `ff60be0` — 通票计算并入路线 Worker 文件，票价引擎只打包一份
  - 时限 `148be0e`、`ad362fd`、`0873a2d`；字体子集单独一笔
- **Head Commit**: 本报告提交后的 `HEAD`（完整值见回交消息）
- **Model Used**: `Claude Opus 5.6`。每笔提交只有一行署名。

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`，外加主控另行放开的测试时限文件。
- `git diff --name-only 2ad3cac...HEAD` 归类如下：
  - `apps/web/src/features/{passes,profile}/**`（新增）
  - `apps/web/src/features/{route,atlas}/**`、`apps/web/src/workers/route.worker.ts`
  - `apps/web/src/features/journey/web-journey-session.ts`、`apps/web/src/slots/adapters/local-db-probe.tsx`
  - `apps/web/src/modules/{ProfileModule,JourneyModule,RoutePage}.tsx`、`apps/web/src/i18n/journey-web.ts`、`apps/web/src/app/search.ts`
  - `packages/route-engine/{src,tests}/**`、`apps/web/package.json`（两行依赖）
  - `apps/web/src/assets/fonts/**`（只由 `fonts:subset` 生成）
  - `apps/web/tests/pass-profile/**`、`apps/web/tests/e2e/p4-*.spec.ts`（新增）
  - 主控放开的六个时限文件：`apps/web/tests/setup.ts`、`apps/web/tests/shell.test.tsx`、`apps/web/tests/route-planner.test.tsx`、`packages/data-kansai/tests/municipalities.test.ts`、`packages/fare-engine/tests/pass-comparison.test.ts`、`packages/local-db/tests/sync-merge.test.ts`
- `packages/contracts`、`apps/web/vite.config.ts`、3D 线写区、`shell/HubPanel.tsx`、`app/` 下其他文件、`pnpm-lock.yaml` 没有改动。没有推送，没有用 `git stash`。
- **`apps/web` 新增两个依赖，锁文件要在合入时重锁。**

## 2. Milestones Completed

- [x] M1: 账户与同步
- [x] M2: 通票列表与回本对比
- [x] M3: 覆盖地图与两种路线偏好
- [x] M4: 真实联调、Playwright、截图

### 2.1 入口与网址

| 页面 | 网址 |
|---|---|
| 通票一览、条款 | `?module=journey&view=passes`，再加 `&pass=<id>` |
| 回本对比 | `?module=journey&view=payback` |
| 覆盖地图 | `?view=pass-map&pass=<id>` |
| 行李优先、通票优先 | `?module=route&prefer=luggage`、`&prefer=pass&pass=<id>` |
| 账户与同步 | `?module=profile` |

后退、前进、刷新都回到同一处。`module=tickets` 的旧链接规则没有动。

### 2.2 不确定的数据怎样显示

- 有一项金额未知，总价和差额就都显示「未知」，并写明是哪一项、为什么。总价未知的通票排在后面，不判断是否回本。
- 资格没确认时，差额后面注明「以符合购买资格为前提」。
- 覆盖地图按区段分类。同一区段上有的列车要补票、有的不用，就归「需补特例券」，不算包含。五类各有颜色、线型和文字，图例带区段数。
- 「行李优先」依次比换乘次数、已知有台阶的换乘、换层次数。换乘的步行时间没有资料，不参与排序，卡片上写「未知」。
- 「通票优先」按持票时还要另付的金额排序，并写明哪一段不在范围内。

### 2.3 联调和看图时修掉的问题

- 登录另一个账户后，「是否并入」的确认框在视线之外，键盘焦点也丢了。现在焦点会移过去并滚到可见处。
- 新干线不能用 IC 卡，而回本对比原先只按 IC 卡计价，于是总是「未知」。现在每程可以选票种，并写明原因。
- 同一通票的多个版本把结果列表拉得很长，现在折叠在最划算的那个版本下面。
- 手机上通票列表的价格另起一行，现在和名称在同一行。
- 最初另开了一个通票 Worker，`bundle.spec.ts` 因此失败：票价引擎被打包了两份。现在并入 `route.worker.ts`，通票部分从 641 kB 降到 195 kB（未压缩），断言没有改。

## 3. Verification Results (Real Runs Only)

应用代码的终点是 `ff60be0`，其后的 `0873a2d` 只改三个测试文件的时限。`check`、`test` 与第二组浏览器用例在 `0873a2d` 上跑，其余在 `ff60be0` 上跑。`TURBO_CACHE_DIR` 指向本工作树。

| 命令 | 退出码 | 结果 |
|---|---|---|
| `pnpm check` | `0` | Biome 检查 1359 个文件无问题；27 个任务成功 |
| `pnpm test` | `0` | 50 个任务成功（43 个取自本工作树缓存） |
| `pnpm build` | `0` | 27 个任务成功；入口 `index-*.js` 191.57 kB gzip |
| `pnpm --filter @senkiro/web fonts:check` | `0` | 9 个子集，2455 个汉字全部覆盖 |
| `playwright test bundle p4-passes route.spec p35v2-route --project=chromium` | `0` | 24 条通过 |
| `playwright test p35v2-tickets p35v2-layout p35v2-entry atlas.spec exit-gate-0 --project=chromium` | `0` | 46 条通过，2 条截图用例按设计跳过 |
| `playwright test p4-account-sync`（真实服务器，见 §3.1） | `0` | 2 条通过 |

**补齐时限前，`pnpm test` 直接跑四次都退出 1**，每次原因不同。之后先用 `--concurrency=3` 跑通一遍，再跑上表那次，所以上表的 43 个缓存来自那一遍，不等于 50 个任务同时重跑过。

| 次 | 失败处 | 原因 |
|---|---|---|
| 1、2 | `world-3d-motion` 各 2 条 | 5 秒超时；单独跑 64 条全过 |
| 3 | `city-3d-compiler` 的 `drape.test.ts` | 钩子 10 秒超时；当时我同时在跑联调和构建 |
| 4 | `route-engine` 的 `benchmark.test.ts` | 车站查询 p95 为 197 毫秒，上限 100 |

第 4 次涉及本单改过的包，所以和基线 `2ad3cac` 交替对比了各 6 轮：车站查询 p95 平均约 5.6 毫秒对 5.2 毫秒，区域查询约 48 对 46（预算 25 和 100）。引擎没有明显变慢，超限来自机器负载。前三次的两个包不在时限清单里，没有动。

`p35v2-entry` 的「placeholders fit」有一次在 15 秒内没等到记录表单，当时页面停在读取本地行程、地图也还在加载。随后单独连跑 6 次、整组再跑 1 次都通过，没有复现，具体原因没有查明。

### 3.1 真实 PostgreSQL 联调

仓外用 `embedded-postgres` 17.12 起数据库，`node apps/api/dist/main.js` 起 API，网页是带 `VITE_SENKIRO_API_URL` 的生产构建。数据库密码、`AUTH_SECRET` 和测试账号都是每次运行现生成的随机值，没有写进仓库。用例是 `tests/e2e/p4-account-sync.spec.ts`，没有设 `SENKIRO_LIVE_WEB` 时跳过。

| 步骤（Chromium，两个独立的浏览器上下文） | 结果 |
|---|---|
| 断网时保存一次乘车，再注册 | 自动上云，显示「已同步」 |
| 第二个上下文登录 | 看到同一次乘车；它新增的一次也回到第一个上下文 |
| 第二个上下文换另一个账户，取消并入 | 新账户的服务端导出里有 0 次乘车 |
| 断网后手动同步，再恢复网络 | 显示「离线」和重试时间；恢复后自动同步 |
| 导出服务端数据 | 2 次乘车 |
| 注销账户 | 本机 2 次乘车还在；原账号不能再登录 |
| 添加通行密钥、退出、用通行密钥登录 | 成功（浏览器自带的虚拟认证器） |

### 3.2 没有验证的

- **GitHub、Google 真实登录**：没有凭据。单元测试只覆盖到跳转和返回后的提示。
- **真实设备的通行密钥**（指纹、手机、安全密钥）：只用虚拟认证器测过。
- **真实服务器返回 429**：等待与提示只有单元测试覆盖。
- **Firefox、WebKit**：新用例只在 Chromium 上跑。
- **网页与 API 分处两个子域的部署**：联调时两者都在 `localhost`，端口不同。

### 3.3 截图

目录 `E:\Workteree\SENKIRO-evidence\2026-12-23\p4-pass-profile-ui\`，共 12 组，每组有桌面与手机、浅色与深色四张，逐张看过：`account`、`account-switch`、`sync-offline`、`account-delete`、`passes`、`pass-terms`、`payback-trip`、`payback-result`、`payback-unknown`、`pass-map`、`route-luggage`、`route-pass`。

## 4. 偏离派单之处

1. **`app/search.ts` 多了两个参数**：`pass` 和 `prefer`。派单书只写了「加新视图的取值」，但不放进网址，刷新和后退就回不到同一处。
2. **「通票」不在 Journey 原来的导航里**，而是同一行里的第二个导航。已有用例规定原导航只有 4 个链接。
3. **回本对比只算关西**：关东没有路线票价。关东的通票仍能看条款和覆盖地图。
4. **从实乘记录带入时，列车种别可能要用户自己选**：记录里没有这一项，而它决定要不要补票。
5. **偏好规划不经过原来的路线消息**：`RouteQuery` 是严格对象，加字段就要改契约。通票计算是 `route.worker.ts` 下的按需分块，页面为它另开一个实例，长计算不会挡住路线搜索。

## 5. Contract Requests

1. `RouteTransferLeg` 增加换乘步行时间（可为 `null`），「行李优先」才能把步行算进去。
2. `RouteQuery` 增加偏好字段，偏好规划就能走原来的路线消息。
3. 行程记录增加列车种别，从记录带入回本对比时就不用再问。
4. 限流错误码（S2 已提）。现在按 429 与 `Retry-After` 处理，界面不受影响。

## 6. 已知限制与后续

- **停在地图页时，打开应用不会自动同步**，要进 Journey 或 Profile 才触发。需要在 `main.tsx` 调用一次 `requestSync('open')`，该文件不在写区。
- **`world-3d-motion` 与 `city-3d-compiler` 的慢用例时限偏紧**，`route-engine` 的基准上限也受负载影响，多会话并行时全量测试容易失败。
- **回本引擎选开始日时会避开价格未公布的补票**，因此某张通票可能整程都算「用不上」。界面已说明这一点；是否改成也列出来，由引擎那边定。
- 浏览器不支持持久存储时，每个标签页在服务端都算一台新设备。
- 通行密钥只有添加和登录，不能在界面里查看或删除。
- 未登录时，带服务器的构建每次检查登录状态，浏览器控制台都会记一条 401。

## 7. 返修：「添加路线」的候选列表有时不出现

**现象**：主控在 `6a6b65d` 上跑 `p4-passes.spec.ts` 的「compares a trip…」，第三程填「大阪」后等不到候选，4 次里失败 3 次。

**原因**：`PlacePicker` 失去焦点 120 毫秒后才关列表，但焦点回来时没有取消这个定时器。上一次离开留下的定时器会把新打开的列表关掉。失败的 trace 里，「出发」在填「大阪」前约 114 毫秒失去焦点，列表打开后几毫秒就被关掉。只有第三程出错，是因为第一条路线要先加载线网，来回一趟不会这么快。机器越空闲，越容易失败。

**真实用户也会遇到**：离开输入框后 120 毫秒内回来接着输入，就会打了字却没有候选。Route 页用的是同一个控件，也受影响。

**修复**：焦点回来时取消定时器（`apps/web/src/features/route/PlacePicker.tsx`）。120 毫秒的缓冲保留。没有加长任何超时，也没有加重试，原用例一字未改。

| 用例 | 修复前 | 修复后 |
|---|---|---|
| 原用例「compares a trip…」 | 16 次失败 2 次（另一轮 16 次全过） | 20 次全过 |
| 新增浏览器用例「keeps the station list open…」 | 21 次全部失败（其中 16 次是忘了重新构建、误在旧构建上跑的） | 10 次全过 |
| 新增组件测试 `tests/pass-profile/place-picker.test.tsx` | 失败 | 通过 |

返修后在本工作树跑过：

- `pnpm check` 退出 0。
- `turbo run test --filter=@senkiro/web` 退出 0，416 条通过。
- `playwright test bundle p4-passes route.spec p35v2-route p35v2-entry` **退出 1**：28 条通过，1 条失败。失败的是 `bundle.spec.ts` 的字形覆盖：300 字重缺「委」（U+59D4）。这个字来自 `5439be3` 加入的池袋来源标题（`packages/data-stations/src/ikebukuro/sources.ts:175`），返修没有增加文案。`fonts:check` 也因此退出 1。字体不在返修写区，没有重新生成。

## 8. Open-Source & Honesty Self-Check

- 没有写入真实账号、密钥或邮箱；测试邮箱用保留域名 `example.test`。
- 新增依赖是 `@better-auth/passkey` 和 `@senkiro/sync-client`（工作区包）。
- 没有注册外部账号，没有部署，没有派生子代理。
