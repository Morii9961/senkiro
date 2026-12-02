# 交接报告 · P2-W2 Exit Gate 2

- **Status** `READY_FOR_MERGE`
- **Branch** `feat/p2-w2-exit-gate`
- **Worktree** `E:\Workteree\SENKIRO\p2-w2-exit-gate`
- **Base Commit** `a87e51ef205fc3ea024d360cc9c58034d28ba286`，含 Wave 1 和 P2-D1 M3.1
- **Head Commit** `a5f56d5` 是最终验证过的代码提交，本报告是其直接子提交。
- **Model Used** Codex（GPT-6）
- **验证日期** 2026-12-02（Asia/Shanghai）

## 1. 独占路径核对

验收期间，`origin/integration/phase-2` 因 OPS-VIZ 更新前进到 `cc99033`。与共同基线 `a87e51e` 比较，集成线新增变更涉及 14 个路径，与本单元变更的 27 个路径无重叠。验证记录对应本工作树代码提交 `a5f56d5`。

`git diff --name-only origin/integration/phase-2...HEAD` 的 27 个路径全部在 `ownedPaths`。具体文件如下。

- `apps/web/package.json`、`apps/web/playwright.config.ts`
- `apps/web/src/features/route/` 中的 `AreaComparison.tsx`、`RouteResults.tsx`、`ride-draft.ts`、`route-messages.ts`、`route-query.ts`、`route.module.css`
- `apps/web/src/` 中的 `i18n/messages.ts`、`shell/AppShell.module.css`、`shell/AppShell.tsx`、`shell/HubPanel.module.css`、`slots/registry.ts`、`workers/route.worker.ts`
- `apps/web/tests/` 中的 `ride-draft.test.ts`、`route-planner.test.tsx`、`shell.test.tsx`
- `apps/web/tests/e2e/` 中的 `bundle.spec.ts`、`exit-gate-1.spec.ts`、`exit-gate-2-cases.ts`、`exit-gate-2.capture.ts`、`exit-gate-2.spec.ts`、`route.spec.ts`
- `packages/local-db/src/sqlite.worker.ts`、`packages/local-db/tests/sqlite-worker-log.test.ts`
- `pnpm-lock.yaml`、`docs/dispatch/reports/p2-w2-exit-gate.md`

## 2. 里程碑

| 步骤 | 提交 | 交付 |
| --- | --- | --- |
| S0 | `dba13b7` | 离线校验基线，为 Web 接入三项工作区依赖，由 pnpm 刷新锁文件。 |
| S1 | `14918c6` | Worker 懒加载公开关西路由和轨道数据，缓存网络与运价上下文。保留演示接缝优先级。商圈上限 12，站点与复合体上限 8。三语页脚说明实际覆盖范围。原六条 Route E2E 中，五条继续走演示入口，第六条改为验证生产 Worker。 |
| S2 | `576520e` | 纯函数将真实方案转为 Phase 3 乘车草稿。空区段的腿附 `missing-segments` 理由跳过，单段有已知总价时复用总价，换乘方案的各段票价留空。ID 与审计时间戳留给确认保存时分配。Journey SAH 池只在安装期间静默报告预期占用，双标签页用例已移除控制台豁免。 |
| S3 | `6b10660` | 12 条真实数据 Exit Gate 2 用例接入硬件和软件渲染 Chromium、Firefox、WebKit 的相应项目。四项目完整回归 126/126。 |
| S4 | `8d762b4` | 商圈查询中四类方案的实际站点同屏可读。宽屏的 Route 与站内导览拆为左右面板，画布、红色路径和步骤同屏。390px 的 Route 抽屉避开导航。采集并逐张检查 24 张截图。 |
| S5 | `a5f56d5` 与本报告提交 | 最终代码强制复测、浏览器矩阵、打包预算与独占路径验证。 |

中途 5 小时窗口达到 95% 时按规程在 `ebeb571` 暂停，配额恢复后从 S3 接续。

## 3. 实际执行的验证

S0 的 `pnpm install --offline --frozen-lockfile` 和依赖变更后的 `pnpm install --offline` 均退出 0。S0 `pnpm check` 和 `pnpm test` 通过。S1 的 Web 包检查、构建和 164 项单测通过，`bundle.spec.ts` 与 `route.spec.ts` 合计 12/12。S2 Web 包 167/167、local-db 30/30，生产 Chromium 双标签页用例 1/1。

以下为最终代码 `a5f56d5` 在 PowerShell 设置 `$env:TURBO_FORCE = 'true'` 后按顺序执行的结果。对失败项在同一提交上进行了定向诊断与重跑。

| 命令 | 实测 |
| --- | --- |
| `pnpm check` | 退出 0。Biome 检查 429 文件，0 错 0 警。严格类型检查 11/11，0 缓存命中。 |
| `pnpm build` | 退出 0，11/11，0 缓存命中。 |
| `pnpm.cmd test --concurrency=1 --env-mode=loose '--' '--testTimeout=20000'` | 本次进程设置 `$env:VITEST_MAX_WORKERS = '1'`。退出 0，21/21 Turbo 任务，0 缓存命中。88 个测试文件，947/947 项通过。其中 Web 167/167、local-db 30/30、route-engine 47/47、fare-engine 221/221。 |
| `pnpm --filter @senkiro/route-engine bench` | 退出 0。13th Gen Intel Core i9-13900HX，864 站合成网络，35 次预热、200 次取样。索引构建 **49.43 ms**，单站 p95 **1.62 ms**，商圈 p95 **56.33 ms**。三项均低于 §3.5 的 500 / 25 / 100 ms 上限。 |
| `pnpm --filter @senkiro/web test:e2e` | 退出 0，13.8 分钟，126/126。 |
| `git status --short` | 无输出，工作树干净。 |

S5 的首轮浏览器回归为 125/126，WebKit 在京都站商圈用例滚回排序按钮时超时。三个带计时的真实 Worker 探针均返回正确结果，其中两个在导航完成后约 26 秒才渲染完成。E2E 改从四类速览识别服务，测试等待实际规划终态，排序按钮仍逐个实点。京都站用例随后在 WebKit 连过三次。生产 Worker 使用既定的握手与请求时限。

首次 S5 的默认 `pnpm test` 已有 947/947 实测记录。回归重跑中，原有 3D 单测在 5 秒时限下出现宿主耗时导致的失败。单包单 worker 验证恢复到 139/139。全仓复测通过命令行采用串行、单 worker 和 20 秒预算，覆盖相同断言。浏览器运行器随后一次以 Windows 状态码 `0xC0000409` 退出，留下了本次启动的 Vite 预览进程。核对工作树、端口、参数和启动时间后关闭该进程，重新启动四项目验收。

### 浏览器矩阵

| Playwright 项目 | 完整套件通过数 | Exit Gate 2 通过数 |
| --- | ---: | ---: |
| `chromium` | 63 | 12 |
| `chromium-software` | 9 | 2 |
| `firefox` | 27 | 10 |
| `webkit` | 27 | 10 |
| **合计** | **126** | **34** |

Chromium 报告 NVIDIA GeForce RTX 4080 Laptop GPU。软件项目报告 SwiftShader。Exit Gate 2 直接使用生产构建与真实数据。浏览器错误监听仅沿用 Firefox 的 `chrome://juggler/` 自动化诊断例外。

### 打包

Vite 的 `dist/assets/index-8rmTEeKW.js` 为 580.78 kB，gzip 186.12 kB。Playwright 实测入口与静态依赖合计 **180.0 KiB gzip**，小于 200 KiB 预算。生产包断言验证路由和运价引擎标记只出现在 Worker，关西路由数据标记只出现在按需加载的路由块。

## 4. 逐项对照 Exit Gate 2

| 规范 §8 | 验收证据 |
| --- | --- |
| 1 · 全仓 | 最终无缓存 `check`、`build` 和 `test` 全绿，11 个项目包含 `@senkiro/route-engine`。 |
| 2 · 路由 | 2026-12-05 12:00，纸票。梅田商圈 → 京都四条商圈及 → 京都站商圈各 12 条，均有 JR 新快速、阪急、京阪、新干线。实际上下车站提示可见，最快、最便宜、换乘最少和换乘无台阶均通过排序断言，无台阶排序不展示已知有台阶的方案。性能见 §3。 |
| 3 · 直通 | 北千里 → 天下茶屋 530 日元、国际会馆 → 新田边 760 日元、三条京阪 → 琵琶湖滨大津 470 日元、东花园 → 阪神尼崎 700 日元。四组各一段乘车、零换乘、双运营商。拆解树显示两社分项，展开可查条文、官方链接与生效日。 |
| 4 · 运价 | 最终黄金对账 132/132，含 110 例已计价、22 例诚实拒绝。[集成记录 §6.13](../phase-2/README.md) 登记主控经 Morii 授权的独立抽查 12/12。真实京阪 Premium Car 490 ↔ 990 日元，新干线纸票自由席 ↔ 指定席 1,450 ↔ 3,080 日元，卡片和拆解同步。Tickets 阪急大阪梅田 → 京都河原町报价 410 日元，树可查条文与官方链接，单张报价响应没有生效日时显示未知。 |
| 5 · 站内跳转 | 梅田 JR 7·8 号站台 → 阪急 1 号站台、京都 JR 4·5 号站台 → 乌丸线 1·2 号站台均由真实方案打开。导览预填已应用，京都用例保持无台阶模式，关闭回原方案，`plan` 保持。 |
| 6 · 诚实性 | 频率方案无列车到发时刻，换乘预留标估算。未核实时段的班距显示未知。新干线 IC 结果为 `UNSUPPORTED`，阪神与近铁快速急行在既有平行区段歧义下为 `MISSING_DATA`，两例均无总额。关东 UI 显示暂不支持。Osaka Metro 的 44 个留空区段按真实站对表计价，缺站对保持 `MISSING_DATA`。 |
| 7 · 浏览器与分包 | 四个项目 126/126，Exit Gate 2 34/34。硬件和软件渲染路径都打开了梅田与京都预填导览。入口预算、引擎与路由数据隔离通过。 |
| 8 · Phase 3 衔接 | 从真实 route-engine、关西路由数据与 fare-engine 产出的方案通过三项草稿测试，覆盖单段已计价、多乘车段和真实空区段。纯函数无落库、随机性和时间戳。 |

## 5. 截图复核

生产构建通过 22 项拍摄用例，生成 24 张 PNG。下表文件均在本工作树 `apps/web/playwright-report/p2-w2/`，已经 Git 忽略。桌面 22 张实测 1440×900，窄屏 2 张实测 390×844。窄屏两主题的 `document.documentElement.scrollWidth` 都是 390px。截图脚本监听应用控制台错误和未捕获异常，全部为空。逐张查看确认关键信息清晰，长明细可在面板内继续纵向滚动，未见演示横幅。

在工作树根目录可用 PowerShell 重拍。

```powershell
pnpm --filter @senkiro/web build
$env:SENKIRO_CAPTURE_P2_W2 = '1'
pnpm --filter @senkiro/web exec playwright test --project chromium
Remove-Item Env:SENKIRO_CAPTURE_P2_W2
```

| 深色文件 | 观察 | 浅色文件 | 观察 |
| --- | --- | --- | --- |
| `01-compare-shijo-dark.png` | 四种服务同屏，新大阪的两个车站身份可辨，阪急到乌丸、京阪到祇园四条。 | `01-compare-shijo-light.png` | 四条实际上下车路径与 1,950、800、410、490 日元同屏，运营商色条可辨。 |
| `02-compare-kyoto-station-dark.png` | 同屏区分东海道新干线、JR 西日本和京都市营地铁的京都站。 | `02-compare-kyoto-station-light.png` | 四类方案分别为约 18、32、64、87 分，实际到达站可读。 |
| `03-fare-tree-expanded-dark.png` | 新干线合计 1,450 日元，展开 580 与 870 日元、条文与链接。 | `03-fare-tree-expanded-light.png` | 可读到普通运价生效日 2025-04-01 和自由席费用生效日 2026-04-01。 |
| `04a-seats-before-dark.png` | 自由席单选已选中，树根 1,450，附加费 870 日元。 | `04a-seats-before-light.png` | 自由席选中，指定席未选，普通运价和自由席分项同屏。 |
| `04b-seats-after-dark.png` | 指定席选中，合计 3,080，指定席 2,500 日元。 | `04b-seats-after-light.png` | 同机位对比，指定席条文和 2026-04-01 生效日可读。 |
| `05a-guide-umeda-dark.png` | 3D 红线连接 JR 7·8 与阪急 1 号站台，右侧 11 步，左侧换乘预留 17 分估算。 | `05a-guide-umeda-light.png` | 标准模式，红线、起终点标签和步行／电梯步骤在浅底可辨。 |
| `05b-guide-kyoto-dark.png` | 红线从 JR 4·5 号站台下至乌丸线 B2F，右侧 15 步。 | `05b-guide-kyoto-light.png` | 「只走电梯」已选，线路和步骤并排，起终点标签清楚。 |
| `06a-through-hankyu-metro-dark.png` | 北千里 → 天下茶屋一段直通，240 + 290 = 530 日元。 | `06a-through-hankyu-metro-light.png` | 两社明细同屏，Osaka Metro 条文和 2025-01-19 生效日可读。 |
| `06b-through-kintetsu-karasuma-dark.png` | 国际会馆 → 新田边直通，330 + 430 = 760 日元。 | `06b-through-kintetsu-karasuma-light.png` | 近铁分项展开到第 64 条、官方链接与 2023-04-01 生效日。 |
| `06c-through-keishin-tozai-dark.png` | 三条京阪 → 琵琶湖滨大津直通，210 + 260 = 470 日元。 | `06c-through-keishin-tozai-light.png` | 京阪分项的别表、链接与 2025-10-01 生效日可读。 |
| `06d-through-hanshin-kintetsu-dark.png` | 东花园 → 阪神尼崎直通，360 + 340 = 700 日元。 | `06d-through-hanshin-kintetsu-light.png` | 阪神分项展开，2026-03-14 生效日与 340 日元同屏。 |
| `07-narrow-390-dark.png` | 导航与抽屉分开，1,450 日元和のぞみ详情可读。 | `07-narrow-390-light.png` | 单列卡片和行程详情同屏，宽站名在卡内换行，页面宽 390px。 |

## Contract Requests

无。

## 6. 开源与诚实性自检

锁文件只新增三个内部工作区包的 link。差异中无截图、压缩包、原始取数文件或密钥。截图采自公开关西数据。逐班时刻、未知班距、区段歧义、未核实换乘和不覆盖票种均按冻结契约表达。工作树保留在本地，由主控复核并合入。
