# P3.5-W1-S3 · 从上下车站录入乘车

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/mvpr-journey`
- **Base Commit**: `a471ffe7352ff64664e348b0a02742cd4fa27baf`
- **Head Commit**: 本报告与 R2 用例修订同笔提交。已验证的跨日存储提交为 `116efdc8052ee79d6125f83171c22f3a049b8399`，正式入口及验收脚本提交为 `bdecf0e6d227297e91ad7c72978a0c7391fe8acd`。
- **Model Used**: Codex，本窗口实际编写并验证。各提交只加 Codex 共同作者。
- **集成目标** `integration/phase-3.5`，跨日续作时核对为 `fe11bb229ac8dd38c163f558a748577b7a3433b2`。

跨日 SQLite 补丁和正式表单已经接通。正式页一次确认保存了 12 月 4 日去程、5 日回程，刷新后两日足迹各有一条。R2 将 Atlas 联动用例接入端点录入，复验结果见第 8 节。

## 1. 开工基线与写区

开工时 `git rev-parse --show-toplevel` 返回 `E:/Workteree/SENKIRO/mvpr-journey`，`git branch --show-current` 返回 `feat/mvpr-journey`，`git rev-parse HEAD` 返回放行提交 `a471ffe7352ff64664e348b0a02742cd4fa27baf`，`git status --porcelain=v1` 为空。四条命令和对 `2e0f089`、`f0f5632` 的两次 `git merge-base --is-ancestor <合并提交> HEAD` 均退出 0。独立树是总控登记的已安装工作树。

跨日续作重新核对路径、分支与干净状态，四条检查均退出 0，续作起点为 `c9d0dbae9016a0a09a64cbfb1624c453959524bc`。依据集成树派单末节「前置补丁 · 跨日批次」实施。 [P3.5-W1-S3 派单](../phase-3.5/p3.5-w1-s3-journey.md#前置补丁--跨日批次总控冻结-2026-12-06)

`git diff --name-only a471ffe7352ff64664e348b0a02742cd4fa27baf...HEAD` 的范围符合 ownedPaths。分组如下，目录前缀与派单一致。

- `apps/web/src/features/journey/` 中的 `JourneyWorkspace.tsx`、`ManualRideComposer.tsx`、`manual-segment-builder.ts`、`journey-messages.ts`、`journey.module.css`
- 同目录 `ride-entry-{composer.tsx,confirmation.ts,copy.ts,data.ts,leg.tsx,paths.ts,review.ts,search.tsx}`
- `apps/web/tests/journey-vehicles/journey-flow.test.tsx`
- R2 追加的 `apps/web/tests/journey-vehicles/atlas-journey.test.tsx` 中的「keeps Timeline and Atlas highlights consistent across confirm and delete」用例
- `apps/web/tests/mvpr-journey/{capture.mjs,capture-mixed-dates.mjs,fixtures.ts,preview.html,preview.tsx,ride-entry.test.tsx}`
- 总控追加的 `packages/journey-store/{src/writes.ts,tests/writes.test.ts}`
- `docs/dispatch/reports/mvpr-journey.md`

## 2. S0–S4 实证与事实来源

**S0 · 图 11。** 对照归档 `E:\Workteree\SENKIRO-evidence\2026-12-04\originals\11.png`，在放行树从正式 Journey 用隔离 Chromium OPFS 实录 2026-12-04 関西空港至日根野。分七步计数，分别是进入 Journey、打开手动记录、填日期、选机场线、逐段勾选两次、确认保存。正向是默认值，选车型、填金额、滚动和导出不计入这次录入。旧表单同时提供「全选线路」快捷方式，图 11 的逐段操作是本次计数口径。两个营业里程都是 `null`。车型列表有 18 项，含 JR 东日本 E235 系。导出原载荷证明仅写一条实乘，两个区段按机场→临空城→日根野顺序均为 `forward`，临空城为 `passed_through`，实付和车型均为 `null`，来源为 `sk:source:user:self-reported`。

**S1 · 端点与经路。** 路线、服务及上下车站可用中、日、英名称和已有读音、站号检索，W0 核实的机场线别名补足基线缺口。候选展示运营商和所属线，键盘方向键、Enter、Esc 与触屏可用。大阪环状线樱之宫→西九条展示经天满／大阪一侧的 5 段与经京桥／天王寺一侧的 14 段。未消歧时无法确认。测试覆盖同站环线必须明确经由、断路、同名异社、换线路后清理端点，以及未证直通交界不能接成连续路径。选定后可以展开查看段序及引用来源。跨社样例用相同复合体内两个成员 ID 和显式直通关系，推导仍逐段验证，禁止凭同址自动连通。

**S2 · 往返和实付。** 复核卡各自维护日期、实际服务、席别、付款、车型和备注。所选经路生成反向顺序与方向，两腿一起经 `confirmRides` 提交。用 W1 注入样例选 5 段环线分支，去程填指定席及特急券、223 系，回程填绿色车厢、281 系。样例 ¥760 由基本运价 ¥360 与附加券 ¥400 组成，点击「按此金额记录」才写实付。回程仅有 ¥360 已知分项，合计和实付均为 `null`，理由为多腿总价未分摊。正式生产预览去程 HARUKA 使用通票为 `null`，回程关空快速手输 `0` 为数值 0，票价未知场景保存 `null`。Route 旧单腿草稿的金额改作参考，需显式确认，且改日期后旧参考金额不会作为新一日实付。旧多腿草稿继续保持无法分摊金额为空。

**S3 · 车型及三类事实。** 2026-12-04 的 W0 台账样例支持关空快速的 223／225 系与 HARUKA 的 281 系。适用性按服务、日期、端点和区段筛选。HARUKA 1002M 途经临空城，故机场→临空城不出现该服务。本次基线中只采用有证停靠方向，缺少车次或其他日期的证据时可保留服务和车型未知。手选目录的 E235 可记录为旅客自述，目录搜索和建议本身均不写记录。机场里程仍由 W1-S2 的数据交付补齐。 [W0 机场线、服务和车型台账](../../mvp-revision-data/facts/airport.md)

| 事实 | 写入与来源 |
| --- | --- |
| Route 参考报价 | `ride.externalIds['senkiro:ride-entry:quote']` 保存报价查询上下文、乘车日、服务、席别、附加券、分项、完整总价或 `null` 及来源引用。旧 Route 草稿只能证明其提供的金额和查询日，存为 `senkiro:ride-entry:route-draft-quote`。 |
| 乘客确认的实付 | `farePaidYen` 只保存旅客接受对应引用金额或手动输入的值。`senkiro:ride-entry:payment` 记录 `quote`、`manual`、`pass`、`unallocated` 或 `unknown`。金额或查询上下文变化时需要再次接受报价。 |
| 乘客确认的车型 | `vehicleSeriesId` 保存确认的目录 ID。`senkiro:ride-entry:vehicle` 记录 `candidate` 及候选证据，或记录 `catalog` 表示乘客主动手选。整体实乘来源仍为 `sk:source:user:self-reported`。 |

**S4 · 回滚、重试与旧数据。** 在真正的 SQLite WASM 中，首腿暂写后，第二腿以已存在 ID 触发 `CONFLICT`，失败后整个 JSON 备份与写前逐字段相同。再发原始有效载荷成功写入；模拟回执丢失后重发，三次表单载荷的键、两条 ID、时间戳与事实一致，二次成功回执不会重复写入。改备注后的重试会产生新键。环状线同日往返有 2 条记录，去程 5 段反向复用后覆盖仍为 5 段，实访只计端点 2 站。旧样例仅改备注后，其 ID、原付款、车型、来历、区段方向和到访仍在，撤销恢复原内容，审计更新时间按存储惯例变化。前置的 10 项回归保留草稿补段、方向、混合拓扑、来源、合成隔离、校验失败、批次、撤销和删除。新增 7 项同时覆盖通票、0、未知、分摊、车型检索、跨社、跨日阻断和报价更新。

**首轮正式应用留证。** 生产包在 `?module=journey&date=2026-12-04&theme=dark&lang=zh-CN` 里实录机场同日往返。刷新后 `opfs-sahpool` 导出 2 条乘车、2 条操作日志、4 条区段行、6 条到访行，去重后 2 个区段、2 个实访站。临空城的两条证据都是 `passed_through`，正反两腿分别保存 281 与 223 目录 ID、`null` 与 `0`。首轮正式页曾拦截跨日提交，续作结果见第 6 节。全过程 0 条 Chromium `pageerror`。

## 3. 首轮实际执行的验证

| 命令 | 退出码与结果 |
| --- | --- |
| `pnpm --filter @senkiro/web typecheck` | `0` |
| `pnpm --filter @senkiro/web exec vitest run tests/journey-vehicles/journey-flow.test.tsx tests/mvpr-journey/ride-entry.test.tsx --reporter=dot` | `0`，2 个文件、17 项通过 |
| `pnpm --filter @senkiro/web build` | `0`，Vite 8.4.0。构建提示已有超 1800 kB 的产物，成功生成 `dist`。 |
| 从 `apps/web` 运行 `pnpm exec biome check --write --unsafe <本单 19 个自有代码与验收文件>`，最终调整后对其中 5 个文件运行 `pnpm exec biome check --write <变更文件>` | `0`、`0` |
| 从 `apps/web` 运行 `pnpm exec biome check --error-on-warnings <本单 19 个自有代码与验收文件>` | `0`，19 个文件，无需修改 |
| `pnpm --filter @senkiro/web exec vite --host 127.0.0.1 --port 27674 --strictPort`，再从 `apps/web` 设置 `$env:SENKIRO_MVPR_JOURNEY_URL = 'http://127.0.0.1:27674'` 并运行 `node tests/mvpr-journey/capture.mjs` | 本机服务启动成功，采集 `0`，14 张截图，全部场景 `scrollWidth` 等于视口宽度且无 `pageerror` |
| `pnpm --filter @senkiro/web exec vite preview --host 127.0.0.1 --port 27675 --strictPort`，从 `apps/web` 用 PowerShell here-string 管道执行 `node --input-type=module` + Chromium 生产页操作与导出断言 | 本机服务启动成功，正式入口实录 `0`，统计见 S4 |
| 放行树 PowerShell here-string 管道执行 `node --input-type=module` + Chromium 图 11 实录 | `0`，旧表单实录一次，保存 `00-figure11-before.png`、候选清单和原 SQLite 导出 |
| `git diff --check`、`git diff --cached --check`、`git status --porcelain=v1` | `0`，通过空白校验。代码提交后工作树为空。 |

早期类型检查发现模式 ID 与测试夹具类型不匹配。首轮视觉及定向测试发现机场站读音缺失。修复后上述命令通过。续作的根目录检查、测试及构建退出码见第 6 节。实体手机、系统软键盘与系统日文 IME 未实测。触屏输入用 Chromium `hasTouch`、`tap` 和同尺寸视口，验证了输入焦点、无横溢、长路径换行、错误与确认可点。

## 4. S5 逐图观察

证据目录 `E:\Workteree\SENKIRO\mvpr-journey\apps\web\playwright-report\mvpr-journey`。`after/` 是第四次同机位复拍，`attempt-01/`、`attempt-02/`、`attempt-03/` 保留前三轮。初拍缺日文读音，第二轮车型机位的服务字段在视口上沿截断。第三轮正式侧栏发现悬浮确认压住站点输入。最终将确认置于表单末尾，保留了原来的正式页截图 `00-figure11-after-production.png`。最终正式生产路由和双腿两张补拍分别是 `00-figure11-after-production-final.png`、`00-figure11-production-review.png`，导出载荷是 `00-figure11-production-payload-final.json`。两张正式页补拍亲自打开，输入及经路可见，侧栏需要向下滚动才能看完整卡片，正式全屏仍由 Exit 交付。

| 最终截图 | 逐张观察 |
| --- | --- |
| `01-endpoints-light.png` | 输入「日根」后红色焦点及日根野候选突出；机场已选择；提交未启用。 |
| `01-endpoints-dark.png` | 键盘活动候选为深底浅字，线路信息在站名下独立成行。 |
| `02-paths-light.png` | 5、14 段的经由与运营商同时可见，14 段的末站自动换行。 |
| `02-paths-dark.png` | 两个单选圈均未选，长站序末尾和取消按钮可见。 |
| `03-round-trip-light.png` | 12 月 4/5 日分开，指定席/绿色车厢及 223/281 系各在对应复核卡，底部一次确认。 |
| `03-round-trip-dark.png` | 往返态和两个车型选择状态可区分，两卡均保留备注及一次确认。 |
| `04-quote-payment-light.png` | 左卡展开来源，¥760 附近可辨两分项及已确认实付；右卡只报部分，未分摊。 |
| `04-quote-payment-dark.png` | 黑底报价中的金额、未知附加费与右卡多腿付款选项均可辨。 |
| `05-japanese-search-light.png` | 日文「ひね」在焦点内，日根野候选和双线标识在其下。 |
| `05-japanese-search-dark.png` | 候选不遮挡经由站及取消；日文里程提示也完整。 |
| `06-vehicle-search-light.png` | HARUKA、281 系候选和 E235 主动检索结果在同屏，E235 尚未选入。 |
| `06-vehicle-search-dark.png` | 搜索焦点明显，服务和候选完整，底部确认与取消分开。 |
| `07-failure-retains-light.png` | 失败条、备注原文、端点和重试按钮同屏。 |
| `07-failure-retains-dark.png` | 反馈边框和正文分明，备注及日期保留。 |

## 5. Contract Requests 与 Exit 复验

1. **根测试的 Atlas 联动用例，R2 已修复。** 跨日续作时，旧用例在查找 `选择线路` 控件时失败。R2 获得这条用例的写区授权，通过 `initialLineId` 和 `initialEndpoints` 预填 `seg0` 对应的线路和端点，再点击 `确认并保存乘车`。原有区段点亮与删除后取消点亮的断言原样保留。
2. **W1-S2 Route 接口。** 在正式宿主给 `JourneyWorkspace.rideEntryDependencies` 注入有日期和方向的 `services`。每个服务模式提供线路 ID、按方向排列的站及区段、允许上下车的站、有效期、可用时的正式 `routeServiceId`、来源，跨社时还需已验证的直通交界。`products(context)` 返回适用席别与附加券 ID。`quote(context + product)` 复用 Route 正式计价入口，输入两个成员站 ID、区段顺序、日期、实际线路和服务。输出源引用、带稳定 ID 的分项与经核实总额，部分报价总额为 `null`，无报价返回 `null`。不适用的附加券不能出现在产品列表。换日、路线、服务或席别后需要重新匹配。用真实输入复验 A-X02（临空城无 HARUKA 上下车）、A-X04（旧 HARUKA 京阪范围不能拿来报价机场线）、跨公司合计与不能分摊、重复附加费和现有 Route 草稿。
3. **W1-S5 Vehicles 接口。** `vehicleCandidates(context)` 返回正式目录 ID 与来源，输入沿用 Route 端点、段序、日期、线路和已确认服务。无证据返回空数组，未登记车系的目录 ID 保持未知。复验同线关空快速与 HARUKA 分开、跨社直通允许经证实的非本社车型、271 系缺 ID 时省略候选、历史日期和主动目录手选。线路或运营商单独出现不足以推荐车型。
4. **W2 Exit 挂载。** 保留 `JourneyAccess` 四个写回调，以及 `onRefresh`。默认页入口 `?module=journey` 已实测，Route 草稿入口仍走 `initialRouteDrafts`。Atlas 上下文预填使用 `initialComposerOpen`、`initialLineId`、`initialEndpoints` 与 `initialDate`。正式装配 `rideEntryDependencies` 时带上 `supportsMixedDates: true`。对外 URL、返回、全屏与导航恢复由 Exit 负责。三语键见 `ride-entry-copy.ts`，真实记录样例见正式生产页载荷。新建实乘表单在写失败时保留本次输入，跨页面恢复由 Exit 宿主决定。

同波金额和服务 A/B 是标注的注入样例，生产页实际使用 W0 有据机场子集和已有 Route 草稿。真实 Route 适用席别及正式报价、Vehicles 候选和 W2 URL 由 W2 联测。共用契约、SQLite 结构、正式壳和共享测试夹具由原所有者维护。

## 6. 跨日续作验证

存储仍调用逐条日期校验，批次 `travelDate` 必须等于第一腿日期。一批记录使用一次事务，回执按原提交顺序返回。同键同载荷比较包含各腿日期，旧同日批次与备份格式照常使用。包级测试验证两个行政区使用各自的行程日期、首腿日期不符和无效日被拒、第二腿 ID 冲突回滚、同键同载荷重试，以及旧批次已有编辑和删除后仍能重放回执。Web 定向测试用真实 SQLite 保存了 4 日与 5 日的环线两腿，并验证冲突回滚、回执丢失后的准确重发与两日顺序。

正式入口在深浅主题各用全新 Chromium 上下文完成一次机场跨日录入。去程 2026-12-04 関西空港→日根野，从候选确认 HARUKA 281 系，使用通票，实付 `null`。回程 2026-12-05 日根野→関西空港，服务保留未知，主动搜索目录后确认 223 系，实付数值 `0`。刷新后时间轴按 5 日、4 日显示两条。每份 OPFS 导出的原始日志有 2 行和 1 个批次回执，正反段序各两段，唯一段与实访站均为 2，临空城两次均只记通过。两次分别有 0 条 `pageerror`。

| PowerShell 实际命令 | 退出码与结果 |
| --- | --- |
| `pnpm --filter @senkiro/journey-store test` | `0`，5 个测试文件、21 项通过 |
| `pnpm --filter @senkiro/web typecheck` | `0` |
| `pnpm --filter @senkiro/web exec vitest run tests/journey-vehicles/journey-flow.test.tsx tests/mvpr-journey/ride-entry.test.tsx --reporter=dot` | `0`，2 个测试文件、17 项通过 |
| 根目录 `pnpm check` | `0`，14/14 个任务成功，12 个命中缓存 |
| 根目录 `pnpm test` | `1`，26/27 个任务成功，25 个命中缓存。Web 192/193 项通过，唯一失败见第 5.1 条。行政区几何所在文件的 6 项记录为通过，未触发 5 秒冷启动超时或单独复跑。 |
| 根目录 `pnpm build` | `0`，14/14 个任务成功，12 个命中缓存。既有大产物仍触发 Vite 体积提示。 |
| 从工作树根启动 `pnpm --filter @senkiro/web exec vite preview --host 127.0.0.1 --port 27675 --strictPort`，从 `apps/web` 运行 `node tests/mvpr-journey/capture-mixed-dates.mjs` | 生产预览就绪，采集 `0`，2 份真实 OPFS 备份、4 张生产实拍。 |
| 从工作树根启动 `pnpm --filter @senkiro/web exec vite --host 127.0.0.1 --port 27674 --strictPort`，从 `apps/web` 设置 `$env:SENKIRO_MVPR_JOURNEY_URL = 'http://127.0.0.1:27674'` 和 `$env:SENKIRO_MVPR_JOURNEY_SHOTS = 'playwright-report/mvpr-journey/cross-day/fixtures'` 后运行 `node tests/mvpr-journey/capture.mjs` | 验收服务器就绪，采集 `0`，14 张复拍。 |

续作证据位于 `apps/web/playwright-report/mvpr-journey/cross-day/`。`fixtures/` 的 14 张桌面和窄屏图均逐张打开，结论见第 4 节。同波双腿和付款机位已看见 4/5 日分列与未分摊状态，所有机位均无横溢、无 `pageerror`。生产机位逐张记录如下。

| `production/` 中的截图 | 逐张观察 |
| --- | --- |
| `cross-day-review-light.png` | 侧栏并排显示 4 日和 5 日，去程通票、回程 0 与日历可辨。完整复核与一次确认通过滚动到达。 |
| `cross-day-review-dark.png` | 两腿日期、服务和付款对比清晰，回程金额输入焦点可见。 |
| `cross-day-timeline-light.png` | 刷新后同屏显示 5 日回程、4 日去程两组时间轴，0 日元与未知分开。 |
| `cross-day-timeline-dark.png` | 回程 223 系、去程 281 系以及两组条目的编辑、撤销和删除控件可辨。 |

## 7. 开源与恢复核对

- 自有提交包含前端、已获追加授权的两项存储文件、测试和本报告。截图、隔离本地库导出、构建产物均在 Git 忽略目录。未带入密钥、原始数据或未经授权素材。
- 正式数据使用项目已有轨道图及 W0 台账，样例金额与跨社反例只在验收夹具。经过站仍只记通过，合成数据不能进入个人实乘统计。
- 跨日 SQLite、真实入口和照片证据均已留存。W2 按第 5.2–5.4 条接入真实依赖并复验。未运行全量 Playwright E2E，未验证实体手机、系统软键盘、系统日文 IME 与 W2 正式接线。

## 8. R2 · Atlas 联动旧用例

续作路径为 `E:\Workteree\SENKIRO\mvpr-journey`，分支 `feat/mvpr-journey`，起点 `c38cf9ff52acb4794c74df342fab05665d1bebfa`。`git rev-parse --show-toplevel`、`git branch --show-current`、`git rev-parse HEAD`、`git status --porcelain=v1` 均退出 0，工作树干净。派单来自集成树 `9f6358c51470053d4ba857729b9d951e7a75dc4b` 的 R2 末节。

用京都线的 `seg0.fromStationId` 和 `seg0.toStationId` 预填上下车站。确认后仍断言该区段点亮、比例为 `1 /`，删除后仍断言取消点亮、比例为 `0 /`。本文件其他用例与应用代码保留原样。

| PowerShell 命令 | 退出码和结果 |
| --- | --- |
| `pnpm --filter @senkiro/web exec vitest run tests/journey-vehicles/atlas-journey.test.tsx` | `0`，1 个文件、2 项通过 |
| `pnpm --filter @senkiro/web test` | 默认并发首跑 `1`，出现多条 5 秒超时及随后的失败。设置 `$env:VITEST_MAX_WORKERS = '2'` 后以同一命令复跑退出 `0`，17 个文件、193 项通过。 |
| 根目录 `pnpm check` | `0`，14/14 个任务成功，13 个命中缓存 |
| 根目录 `pnpm test` | 默认并发首跑 `1`，26/27 个任务成功，Web 出现多条 5 秒超时及随后的失败。 |
| 设置 `$env:VITEST_MAX_WORKERS = '2'` 后在根目录运行 `pnpm test --env-mode=loose --concurrency=2` | `0`，27/27 个任务成功，0 个命中缓存。Web 193 项、data-kansai 72 项全部通过。 |
| 根目录 `pnpm build` | `0`，14/14 个任务成功，14 个命中缓存 |

两次复跑只调整命令的运行并发，保留测试超时和所有断言。根复跑透传 Vitest 的 worker 设置。行政区几何用例在根复跑中通过，未触发单独复跑。命令日志见工作树的 `apps/web/playwright-report/mvpr-journey/r2/commands/`。

本轮复验覆盖 Atlas 确认点亮、删除后取消点亮与完整 Web 用例。未重新进行浏览器生产页实录、全量 Playwright E2E、实体手机或 W2 真实依赖接线。此前的跨日实录证据见第 6 节。
