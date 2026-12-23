# 派单书 · P4-S4（通票地图、回本工作台、账户同步界面，行李与通票优先路线）

- **模型**：Claude Opus 5.6 · High
- **署名行**：`Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`
- **分支 / 工作树**：以会话实际目录为准（桌面版创建）
- **报告**：`docs/dispatch/reports/p4-pass-profile-ui.md`
- **先读**：[README](README.md) §3；根目录 `DESIGN.md`；[S2 报告](../reports/p4-hono-sync.md) §4、§6、§7 与 `packages/sync-client/README.md`；[S3 报告](../reports/p4-pass-longfare.md) §2.1、§2.2、§2.7、§2.8、§4；`apps/web/src/app/search.ts`（Phase 3.5 信息架构）

## 1. 目标

后端、同步客户端和通票引擎都已合入，但网页上还用不到。本单把它们接到界面，对应总规划的 `R-06`、`R-11`、`R-12`、`R-21`。

原计划等 3D V3 合流后再开。3D 线不改通票、账户和路线页面，所以提前开工，只要避开 §4 的文件。

## 2. 交付内容

### 2.1 账户与同步（`features/profile/`）

1. 接在现有「我的」页面。没有配置服务地址时（`VITE_SENKIRO_API_URL` 为空）说明数据只在本机，不出现登录表单，也不发任何请求。
2. 只显示 `getAuthMethods()` 返回的登录方式。邮箱注册与登录、第三方跳转、通行密钥、退出。没有邮件服务，忘记密码找不回来，要在注册前写明。
3. 同步状态：未登录、同步中、已同步、离线、失败与重试时间。触发时机按 `sync-client` README。
4. S2 报告 §4「界面必须处理的」五条全部实现。**换账户必须先问用户**，说清本机全部历史会进入新账户，之后分不开；用户取消时什么都不发生。
5. 安装标识：`ensureInstallationId` 在 `openJourneyStore` 之前调用，换掉 `web-journey-session.ts` 与 `local-db-probe.tsx` 里写死的 `nodeId`。旧用户升级后行程不丢，要有测试。
6. 数据主权：一键全量导出；销户要二次确认，并说明本机数据保留。

### 2.2 通票与回本工作台（`features/passes/`）

1. 17 个产品的列表与条款页：价格、适用期、资格、购买渠道、来源链接。
2. 回本对比：输入多日行程（可从已有路线方案或行程记录带入），选购买渠道、购买日与资格，列出「单买总价」与各通票方案加附加票额。计算放在 Worker，动态引入。
3. **不确定的结果照实显示**：价格、差额为 `null` 时写出原因，不显示 0，也不给出「更划算」的结论。「未核实」与「不可用」分开表达。Tokyo Subway Ticket 目前只展示覆盖，不给差额。
4. 引擎的 `reason`、`summary` 是英文，界面按 `ruleId` 与 `status` 映射成各语言文案。目录里没有的发行者名称要兜底。

### 2.3 通票覆盖地图

在现有 Atlas 地图上按所选通票着色，至少区分四类：包含、需补特例券、需另购票、未核实。部分覆盖的线路以 `PassTerms.parts` 为准，不能整条涂成包含。不只靠颜色区分，图例有文字。

### 2.4 路线偏好

路线页增加「行李优先」与「通票优先」。行李优先看换乘次数、步行与是否有电梯，数据没有的项目写明未知。通票优先要先选通票。需要改契约时先写进报告的 Contract Requests，不要自己改 `packages/contracts`。

## 3. 界面要求

- 沿用 `DESIGN.md` 与 `@senkiro/ui-kit`，不另起一套视觉。三种语言、全部主题、桌面与手机都要能用；键盘可操作，读屏名称完整。
- 新页面用 URL 表达，链接、后退和刷新回到同一处。`module=tickets` 的旧链接规则保持不变。
- 全部按需加载，入口首包仍小于 200 KiB gzip。

## 4. ownedPaths

- `apps/web/src/features/{passes,profile}/**`
- `apps/web/src/features/journey/web-journey-session.ts`、`apps/web/src/slots/adapters/local-db-probe.tsx`（只改安装标识与同步触发）
- `apps/web/src/features/route/**`、`apps/web/src/workers/**`
- `apps/web/src/features/atlas/**`（只加通票覆盖层）
- `apps/web/src/modules/{ProfileModule,JourneyModule,RouteModule,RoutePage}.tsx`、`apps/web/src/i18n/**`
- `apps/web/src/app/search.ts`（只加新视图的取值）
- `packages/route-engine/**`（只加两种偏好）
- `apps/web/package.json`（只加 `@senkiro/sync-client` 与通行密钥客户端两行）
- `apps/web/tests/**`（**只新增文件**，不改已有用例）
- `apps/web/src/assets/fonts/**`（只由 `fonts:subset` 生成）
- 本单报告

**不能碰**（3D 线 V3-W3 正在改）：`apps/web/src/modules/rail-3d/**`、`features/rail-3d/**`、`features/station-3d/**`、`slots/adapters/station-explorer.tsx`、`shell/HubPanel.tsx`、`app/` 下除 `search.ts` 外的文件、`apps/web/vite.config.ts`。非改不可的写进报告。

字体子集是生成的二进制文件，3D 线也会更新。合流时由主控重新生成，本单照常运行 `fonts:subset` 即可。

## 5. 里程碑

- **M1 · 账户与同步**
- **M2 · 通票列表与回本工作台**
- **M3 · 覆盖地图与两种路线偏好**
- **M4 · 端到端与截图**

每个里程碑提交一次。全部完成后只合入一次。

## 6. 验收

- 真实联调：按 S2 报告 §3.1、§3.2 的办法，在仓外用 `embedded-postgres` 起真实 PostgreSQL 与 `apps/api`，在 Chromium 里实际走一遍：离线记行程 → 注册 → 上云 → 第二个浏览器上下文登录后看到同样的行程 → 换账户时取消 → 导出 → 销户。测试账号用脚本现生成的随机值，不写进仓库。
- 单元测试覆盖：`null` 价格、未核实、换账户取消、`held` 提示、旧 `nodeId` 升级、没有服务地址。
- 新增 Playwright 用例，并跑现有的 `bundle.spec.ts`、`route.spec.ts`、`p35v2-tickets.spec.ts`、`p35v2-layout.spec.ts`、`shell` 与 `search` 相关用例。
- `pnpm check`、`pnpm test`、`pnpm build`、`pnpm --filter @senkiro/web fonts:check` 退出 0。
- 截图：账户页、同步异常、通票列表、回本对比（含 `null` 结果）、覆盖地图、两种路线偏好；各出桌面与手机、浅色与深色。放 `E:\Workteree\SENKIRO-evidence\2026-12-23\p4-pass-profile-ui\`，亲自逐张看过。汇报时列出最能代表整体的 6 张路径，主控转给 Morii 终审。
- 没有实际验证的（真实 OAuth、真实设备上的通行密钥）单独列出。
- 按 README §3 第 11、12 条合入并汇报。
