# Dispatch Report — P3.5-W5-S4 原话复核与发布前验收

- **Status**: `READY_FOR_MERGE`（三轮全绿；§5 的 E1–E12 待总控裁定）
- **Branch**: `feat/p35v2-exit`
- **Base Commit**: `3641205da6a2ea36b1916be7f3905092877b8cf0`（含 W5-S2 合入点 `f869acb`）
- **代码提交（三轮 E2E 所用）**: `d14bf7adc84b2245c8daaaeb6ee0874a0c8d674a`
- **Head Commit**: 见回交消息（本报告所在提交，仅文档）
- **Model Used**: Claude Opus 5.5（会话 `get_session` 核实为 `claude-opus-5-5`）

## 1. 写区核对

`git diff --name-only 3641205..d14bf7a`：

| 文件 | 依据 |
| --- | --- |
| `apps/web/src/assets/fonts/**`（9 个 woff2、`fonts-cjk.css`、`manifest.json`） | 原 ownedPaths |
| `apps/web/src/features/vehicles/vehicles.module.css` | 批准：仅配属线路样式 |
| `apps/web/src/shell/AppShell.module.css`、`apps/web/src/shell/ModulePage.module.css` | 批准：足迹页标题定位相关规则 |
| `apps/web/tests/e2e/p35v2-entry.spec.ts`、`apps/web/tests/e2e/p35v2-tickets.spec.ts` | 批准：箭头与真实录入连络券覆盖 |
| `docs/dispatch/reports/p35v2-exit.md` | 原 ownedPaths |

依赖、锁文件、契约、数据包均未改动。截图与运行证据在 `E:\Workteree\SENKIRO-evidence\2026-12-16\p35v2-exit\`，不入库。抓图脚本放在任务树已忽略的 `apps/web/artifacts/p35v2-exit/`，不入库。

## 2. 提交

| 提交 | 内容 |
| --- | --- |
| `7d390a0` | `fonts:subset` 重新生成 9 个子集：扫描 381 个文件，CJK 1809 字（原 1812），总 2,697,492 B |
| `72c429e` | 足迹整页时页首保持其他页签的版心宽度，半屏按钮不再右移；车型详情配属线路从左起排，不再分散到两端 |
| `d14bf7a` | E2E：多段候选的线路记号间箭头；真实录入行程上的连络券版式 |

每笔正文后空一行，只有 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`，已用 `git log -1 --format=%(trailers)` 逐笔核对。

## 3. 转入本单的三件小问题

### 3.1 车型详情两条线路被推到两端（W5-S1 转入）

原因：`.badgeGroup` 设为 `space-between`，顶部徽标行和配属线路共用此类。只在 `.linesBlock .badgeGroup` 上改为 `flex-start`，顶部徽标行不变。实拍 `19-vehicle-lines-*` 四张：京阪本线、京阪鸭东线相邻排列。

### 3.2 足迹页签切换时“半屏”按钮右移（W5-S3 转入）

实测（1440×900，整页）：纪念票、实乘记录、车辆图鉴三页按钮左缘 x=1248.6，足迹页 x=1319.0，右移 70.4px，页首横线同时变长。390×844 下四页一致（x=297.0），无位移。

处理：`ModulePage.module.css` 把版心宽度和左右留白提为 `--sk-page-measure`、`--sk-page-gutter`（窄屏留白同步），`AppShell.module.css` 只让足迹整页的 `header` 保持该版心宽度。修后四个页签的按钮都在 x=1248.6，标题与横线逐像素一致；足迹地图仍铺满整页宽度。证据：`probe/pane-*-1440.png`、`probe/pane-*-390.png` 与 `12-footprint-*`。

### 3.3 多段候选记号间的“→”与真实录入连络券 E2E（W5-S1、W4-S6 转入）

- `p35v2-entry.spec.ts` 新增 `a multi-leg candidate shows an arrow between the line symbols of each leg @cross`：淀屋桥 → 关西空港的候选（御堂筋线 → 阪和线 → 关西机场线），断言箭头数等于段数减一、首尾为记号、每个箭头前后都是记号且位于两者之间（换行时只核对前者）、记号顺序与候选的 `data-entry-line-ids` 一致。三浏览器各通过。
- `p35v2-tickets.spec.ts` 新增 `a ride entered through the station-first form can carry the connection-ticket face @cross`：同一行程经真实录入表单保存，断言保存为三条单段乘车，地铁段自动匹配 `osaka-metro`、JR 段自动匹配 `jr-west`（均为 `single-operator`），在 JR 段手选连络券版式后票面为 `renraku-jr-private`，含“連 絡 乗 車 券”与水印，保存后在收藏册中保持，刷新后仍在（WebKit 内存回退时按既有规则跳过刷新步骤并注明）。三浏览器各重复 3 次 9/9 通过。WebKit 首次失败是读取下拉选项早于渲染，已改为先断言选项数为 3 再读取，没有放宽断言或超时。
- **阻塞位置：连络券的自动匹配没有真实可走的路径。** `matchFaceStyle` 只在同一条乘车同时含 JR 一家与私铁一家时返回 `jr-private-connection`。车站优先录入把每段存为一条乘车（`ride-entry-composer.tsx` 的 `inputs` 按段生成），Route 草稿也逐段生成（`draftsToReviewLegs`），而关西 908 个区段中没有任何一条线同时含 JR 与私铁运营的区段，`resolveRideOperators` 因此只会得到一家运营方。要让自动匹配可达，需要“跨段合成一张票”或“跨运营方的单条乘车”，属于契约与产品决定，本单未改。没有伪造数据，也没有跳过断言。

## 4. 九条原话逐条对照

截图命名 `<编号>-<画面>-<语言>-<宽>-<主题>.png`，均为 `vite preview` 生产构建上的 Playwright 自动实拍（系统 Chrome、Windows），由我逐张打开核看。不是真机，也不是人工签收。行程全部经真实录入表单输入，没有使用足迹调试注入。

| # | 原话 | 现在的界面 | 截图 | 是否满足 |
| --- | --- | --- | --- | --- |
| 1 | 没有的东西就不用写上来了 | 心斋桥条目只剩运营商、预览覆盖、所属线路；“停靠服务：未收录”“所属复合体：独立车站”已不显示 | `04-atlas-shinsaibashi-*` ×4 | 满足 |
| 2 | 地图缩小信息太密；线路直接用官方图标，车站进去用站号图标 | 关西缩小后只留枢纽名；关东大幅减少，但上野、押上的复合体名很长，和站点圆点重叠。线名旁、条目“所属线路”、Route 卡片和录入候选都用官方线路记号。有核实站号的车站显示官方站号徽标（近铁难波 A01、阪急 HK01/HK86），没有核实站号的不显示（心斋桥） | `01-*`、`02-*`、`04-*`、`x2-atlas-kintetsu-namba`、`05/06-*` | 基本满足；关东复合体标签与站号覆盖面见 §5 |
| 3 | R、J 也要侧边半屏版，按钮切全屏；A 也要半屏和全屏 | Atlas、Route、Journey 默认半屏，右上“全屏”切整页；Atlas 全屏为地图铺满、侧栏收起；足迹默认整页、可切半屏；手机上半屏为底部抽屉 | `03-atlas-full-*`、`05/07-route-*`、`08/10-record-*`、`12/14-footprint-*` | 满足 |
| 4 | 路线规划和票价应一体 | 同一表单一次查询同时出方案和票价（梅田 → 河原町 410 日元），方案详情内有“费用拆解”；不再有另起的票价计算器。表单仍有“普通运价”查询页签 | `05-route-half-*`、`06-route-detail-*`、`07-route-full-*` | 满足 |
| 5 | 先录起终点，再按实际区间筛出可能的线路，换乘分段选择 | 先填上下车站，候选按区间列出（御堂筋线 → 阪和线 → 关西机场线），选定后逐段出现日期、服务、报价、实付、车型 | `08-record-candidates-*`、`09-record-legs-*`、`10-record-full-*`、`11-record-saved-*` | 满足 |
| 6 | 足迹全屏日本全境大地图，只按线路点亮，跳关东/关西，分层完成度 | 足迹默认整页，全国底图；只有“按线路点亮”；“跳转地区”含全国至九州·冲绳 9 个；分层完成度为全国 → 地方 → 都府县，未收录地区灰显。一条真实录入的 JR 京都线乘车点亮 1/1411 区段、2.8 km | `12-footprint-*`、`13-footprint-kansai-*`、`14-footprint-half-*` | 满足 |
| 7 | 纪念票模仿真实乘车券，并按线路自动匹配公司样式 | JR 京都线乘车自动匹配 JR 西日本样式（乗車券版式、地纹、永久 SAMPLE 水印），票面字段逐项标出依据 | `15-museum-collect-*`、`16-museum-detail-*` | 满足；连络券自动匹配不可达见 §3.3 |
| 8 | 列车建模太粗，考虑 Blender；特征表没意义 | 主力六系为 GLB 精模（京阪 8000 系 HIGH 25,124 面），车型详情不再有外观判别特征表 | `17-vehicles-*`、`18-vehicle-detail-*`、`19-vehicle-lines-*` | 满足 |
| 9 | everycitymap.com 能否利用 | 总控已调研并定为不接入（付费海报站，无瓦片、API 或源码，条款不授权底层数据），界面无对应改动 | 无 | 按裁定结案 |

ja、en 抽查（1440×900 浅色，每模块一张）：`s1-atlas-station`、`s2-route-detail`、`s3-record`、`s4-footprint`、`s5-museum-detail`、`s6-vehicle` 各两种语言，界面文案均已本地化，问题见 §5。另拍 `x1-route-provenance` 记录 Route 出处弹层。

全部 90 张截图（zh-CN 76、ja/en 12、补拍 2）的 `documentElement.scrollWidth` 均不超过视口宽度，控制台错误为零，记录在同目录 `index-*.json`。

## 5. 核看时发现、未在本单修改的问题（交总控分派）

| 编号 | 位置 | 现象 | 证据 |
| --- | --- | --- | --- |
| E1 | 纪念票匹配 | 连络券自动匹配没有真实路径（§3.3） | `p35v2-tickets.spec.ts` 新用例、`probe/renraku-*` |
| E2 | `packages/route-engine/tests/benchmark.test.ts` | 单独运行 3/3 通过但测试体约 4.2 s，接近 vitest 默认 5 s；根 `turbo run test` 并行时 2/2 超时（8.4 s、9.2 s）。`f869acb` 之后 `packages/` 无任何改动 | `root/test.log`、`root/test-2.log`、`root/test-serial.log` |
| E3 | Route 出处弹层 | 梅田 → 河原町方案的 5 个来源（`sk:source:kansai:route-hankyu-kyoto-stops`、`…-privace`、`…-umeda-weekday`、`…-umeda-holiday`、`sk:source:jp:cao-syukujitsu`）显示“未在来源注册表中找到”，同时露出原始 ID | `x1-route-provenance-zh-CN-1440-light` |
| E4 | Atlas 关东缩小图 | “押上駅複合体（都営・京成・メトロ・東武）”“上野・京成上野複合体（異名同一複合体）”过长、与圆点重叠，含内部用语；标签“駅/站”混用 | `02-atlas-kanto-zh-CN-1440-*` |
| E5 | 站号覆盖 | 大阪地铁等多数车站没有核实站号，条目不显示徽标（按“无据不显示”规则正确，但与“点进车站用站号图标”的期望有差距）；录入提示却显示 Yodoyabashi 的 `M17` | `04-*`、`08-*` |
| E6 | 纪念票详情 | “实乘站（保留原 ID）”直接列出 `sk:station:…` | `16-museum-detail-*` |
| E7 | 车型详情 | “官方事实来源与许可”在中文和日文界面保持英文；“确认实乘车型”会列出与该车型无关的乘车（京阪 8000 可选 JR 西大路 → 桂川） | `19-vehicle-lines-*`、`s6-vehicle-ja` |
| E8 | en / ja | en 下多站无英文名，回退为日文（日根野、関西空港、心斎橋）；Route 服务名“特急”未译；经由站占位文字在 ja/en 被截断；en 足迹“By line”下拉超出面板、看不到箭头；en 整页侧栏“Display settings”折行 | `s1/s2/s3/s4-*-en`、`s3-record-ja` |
| E9 | 半屏地图 | Route、录入在半屏时右侧地图不画所选方案或经路；足迹半屏时栏内足迹图与右侧 Atlas 图同时出现 | `05-*`、`08-*`、`14-footprint-half-*` |
| E10 | 手机 Atlas | 选中车站的圆点落在底部抽屉上沿 | `04-atlas-shinsaibashi-zh-CN-390-*` |
| E11 | 车辆图鉴 | 筛选标签固定为“按关西机场线服务筛选候选”（只有该线有服务数据），读起来像依赖某次乘车 | `17-vehicles-*` |
| E12 | 半屏录入（未证实） | 抓图脚本调用 `scrollIntoView` 后，栏首“全屏”按钮被顶部遮住一半；未确认真实滚动会否出现 | `08/09-record-*-1440-*` |

## 6. 实际验证

| 命令 | 退出码 | 结果 |
| --- | --- | --- |
| `pnpm install --frozen-lockfile` | 0 | 4.5 s，锁文件未变 |
| `pnpm --filter @senkiro/web fonts:subset` | 0 | 9 个子集、1809 CJK + 94 个其他非 ASCII 字符 |
| `pnpm --filter @senkiro/web fonts:check`（提交前、全部提交后各一次） | 0 / 0 | 9 个子集，1809 个 CJK 码位 100% 覆盖，缺字为零（CJK 与 ASCII） |
| `pnpm exec biome check --error-on-warnings .` | 0 | 695 个文件 |
| `pnpm --filter @senkiro/web typecheck` | 0 | |
| `pnpm exec turbo run typecheck --cache-dir=<任务树>\.turbo\p35v2-exit-cache --cache=local:rw` | 0 | 15/15 |
| `pnpm exec turbo run test …同上` | 1 / 1 | 两次均 28/29，仅 route-engine 基准超时（E2） |
| `pnpm exec vitest run tests/benchmark.test.ts`（route-engine 单独 3 次） | 0 ×3 | 各 1/1 |
| `pnpm exec turbo run test --cache=local:r --concurrency=1`（诊断） | 0 | 29/29，route-engine 实跑通过，其余 24 项为同输入缓存回放；Web 324 项 |
| `pnpm exec turbo run build …` | 0 | 15/15 |
| 删除 `apps/web/dist` 后 `pnpm --filter @senkiro/web build` | 0 | `dist/index.html` SHA-256 `A579D88C36DB8C43343B71C6524133F2AB5974811C650B444A36A8AF71194733` |
| 新增两条 E2E 定点：`playwright test p35v2-entry.spec.ts --grep multi-leg` | 0 | chromium、firefox、webkit 3/3 |
| `playwright test p35v2-tickets.spec.ts --grep "connection-ticket face" --repeat-each=3` | 0 | 9/9 |

Turbo 缓存显式使用任务树内 `E:\Workteree\SENKIRO\p35v2-exit\.turbo\p35v2-exit-cache`，并设置同值的 `TURBO_CACHE_DIR`。第一次 `turbo run build` 误加 `--force` 与 `--cache` 冲突退出 1，未执行任何任务，随后去掉 `--force` 重跑。

## 7. 发布前门禁：四配置全量 E2E 三轮

全部提交后，在代码提交 `d14bf7a` 与同一生产构建上执行（每轮前后 `dist/index.html` SHA-256 均为 `A579D88C36DB8C43343B71C6524133F2AB5974811C650B444A36A8AF71194733`，每轮 HEAD 均为 `d14bf7a`）。PowerShell 中设置空闲端口 `SENKIRO_E2E_PORT=27730`（开跑前核实无监听），在 `apps/web` 下运行：

```
pnpm exec playwright test "--trace=retain-on-failure" "--reporter=list,json" "--output=<轮次目录>\pw"
```

开跑前 `pnpm exec playwright test --list --reporter=json` 退出 `0`，四项目全部在清单内：chromium 129、chromium-software 29、firefox 73、webkit 73，共 304 项（原 298 项加本单两条 `@cross` 用例各 3 个项目）。单 worker、零重试，超时与断言未改。脚本设为任一轮失败即停，不进入下一轮。

| 轮次 | 起止（北京时间） | 退出码 | 用时 | 通过 / 跳过 / 失败 / flaky | chromium | chromium-software | firefox | webkit |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 14:21:49–15:18:44 | 0 | 3415.171 s | 302 / 2 / 0 / 0 | 127 过 2 跳 | 29/29 | 73/73 | 73/73 |
| 2 | 15:18:44–16:13:23 | 0 | 3278.119 s | 302 / 2 / 0 / 0 | 127 过 2 跳 | 29/29 | 73/73 | 73/73 |
| 3 | 16:13:23–17:00:14 | 0 | 2811.345 s | 302 / 2 / 0 / 0 | 127 过 2 跳 | 29/29 | 73/73 | 73/73 |

- 跳过原因（三轮相同）：`p35v2-tickets.spec.ts` 的 `captures every face style · light / dark`，注解为 `set SENKIRO_TICKET_SHOTS=<dir> to capture`，即按需截图用例未设环境变量。
- 各项目用例累计耗时（第 1/2/3 轮）：chromium 718/779/643 s，chromium-software 243/170/192 s，firefox 670/624/421 s，webkit 1518/1462/1350 s。
- 用时约为 W5-S2 正式轮（约 1105 s）的 2.5–3 倍，各项目同比变慢，没有超时或失败。同期本机另有非本单启动的 Chrome 进程，未作处理，也未据此调整任何设置。
- 正式三轮之前有一次调用错误：PowerShell 把未加引号的 `--reporter=list,json` 拆成数组，Playwright 报 `MODULE_NOT_FOUND`，三次调用各约 4 s 退出 `1`，没有执行任何用例。日志保留在 `e2e-invocation-error\`，加引号后从第 1 轮重新开始，不计入轮次。
- 证据：`E:\Workteree\SENKIRO-evidence\2026-12-16\p35v2-exit\e2e\`，含 `summary.json`（命令、退出码、起止、用时、构建哈希）、`list.json`、各轮 `run.log` 与 `pw.json`。

## 8. 未测与边界

- 截图与 E2E 均为本机 Windows 上的生产预览与自动化，未在真实手机、平板或线上网络上测试，也不是人工签收。
- 未测非 Windows 平台的 Playwright 文件分组；未测其他 GPU。
- 九条原话中的“满足”指当前界面行为与原话相符，最终是否满意由 Morii 确认。
- §5 的 E1–E12 未在本单处理，写区均在本单批准范围之外。

## 9. Contract Requests

- 无契约改动。E1 若要让连络券自动匹配可达，需要总控决定跨段合票或跨运营方乘车的建模方式。

## 10. Open-Source & Honesty Self-Check

- [x] 未提交密钥、`.env` 或 `data/raw/`
- [x] 未编造站点、票价或时刻；新用例只用真实录入路径
- [x] 截图未入库；合成与自动化结果未写成真机或人工签收
