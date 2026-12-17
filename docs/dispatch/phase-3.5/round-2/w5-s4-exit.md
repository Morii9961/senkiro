# P3.5-W5-S4 · 原话复核与发布前验收

| 正式单号 | 对应反馈 | 执行模型 | 工作树 / 分支 |
|---|---|---|---|
| P3.5-W5-S4 | 第二轮 9 条原话逐条复核 | Claude Opus 5.5 | `E:\Workteree\SENKIRO\p35v2-exit` / `feat/p35v2-exit` |

**开工条件**　W4-S1 R1、W5-S1、W5-S2、W5-S3 都合入集成线之后，由总控从当时的集成线头建分支并发启动词。

**要做的事**
1. 按 `docs/dispatch/mvp-revision/original-round-2.md` 的 9 条原话逐条对照：每条写出“原话 → 现在的界面 → 截图 → 是否满足”，不满足的列为问题，不在本单私自修大改动。
2. 实拍两套机位：1440×900 与 390×844，深浅两套，zh-CN 全部、ja 与 en 抽查每个模块一张。
3. 字体：各单新增文案之后统一跑一次 `fonts:subset` 并核对 `fonts:check`、缺字为零（字体目录 `apps/web/src/assets/fonts/**` 归本单）。
4. 发布前门禁：四配置全量 E2E 连续三轮全绿（同一提交），每轮记录用例数与用时；任一轮失败先定位，不靠重跑凑数。
5. 小问题可在本单修（文案、间距、字体），涉及其他单写区的先报总控。

**ownedPaths**
- `apps/web/src/assets/fonts/**`；小问题修复先报总控再定写区
- 报告：`docs/dispatch/reports/p35v2-exit.md`（含 9 条对照表与截图索引；截图放 `E:\Workteree\SENKIRO-evidence\<日期>\p35v2-exit\`，不入库）

**验收**　三轮全绿 + 9 条对照表 + 实拍全部看过，交总控发布 `main`。

署名每笔只加 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`。启动词在开工时由总控按上面格式发出。

## 各单转入本单的小问题（总控 2026-12-14）

- W5-S1：车型详情两条线路被 `vehicles.module.css` 的 `space-between` 推到两端；多段候选里记号之间的“→”没有被单测或实拍覆盖。（录入组件的线路记号已由 W5-S1 补交 `b3439fb` 完成。）
- W5-S3：从纪念票等页签切到足迹时，足迹整页铺满右页而其他页签仍是 64rem，“半屏”按钮右移约 70px，看是否要统一。
- W4-S6：连络券在真实录入界面上的 E2E。
- 以上的写区在本单开工时由总控按当时的文件归属批给本单。

## 开工批复与独立窗口启动词（2026-12-16）

W5-S2 已合入 `f869acb`。以总控从集成线建立的 `feat/p35v2-exit` 为准。以下内容可直接交给 Claude Opus 5.5 独立窗口。

```text
你负责 SENKIRO Phase 3.5 第二轮 P3.5-W5-S4「原话复核与发布前验收」，用简体中文。先核实执行模型为 Claude Opus 5.5。若不符，开工前报总控。工作树 E:\Workteree\SENKIRO\p35v2-exit，分支 feat/p35v2-exit。若未挂载，可执行 git -C "E:\SENKIRO\worktrees\integration-phase-3.5" worktree add "E:\Workteree\SENKIRO\p35v2-exit" feat/p35v2-exit。不要在 E:\SENKIRO 的 main 检出中写入。核对路径、分支、干净状态和完整 HEAD，确认包含 f869acb。冻结锁文件安装依赖，Turbo 缓存显式限定在任务树内。
先读 docs/dispatch/phase-3.5/round-2/w5-s4-exit.md 全文、同目录 README.md、docs/dispatch/mvp-revision/original-round-2.md、docs/dispatch/HANDOFF_PROTOCOL.md 及 docs/dispatch/reports/p35v2-e2e-unify.md 第 13 节。
按派单逐条复核 9 条原话与原图，实拍 1440×900 和 390×844 两种视口、深浅主题，zh-CN 全部，ja 和 en 各模块抽查。逐张打开核看，记录截图索引和证据，发现问题后同机位复拍。不要将合成数据、截图或自动化通过写成真机或人工签收。
除原 ownedPaths 外，以下范围已获批。车辆详情线路间距只动 apps/web/src/features/vehicles/vehicles.module.css 的配属线路样式。足迹页签切换先实测半屏按钮位移，确需调整时限 apps/web/src/shell/AppShell.module.css 和同目录的 ModulePage.module.css 中与该页标题定位相关的规则，保留足迹整页地图宽度。多段候选线路记号间的箭头和真实录入连络券 E2E 分别只在 apps/web/tests/e2e/p35v2-entry.spec.ts、p35v2-tickets.spec.ts 补覆盖。没有可走通的真实路径就报告阻塞位置，不伪造数据或跳过断言。其他写区、依赖或契约变化先报总控。
统一执行 pnpm --filter @senkiro/web fonts:subset 和 pnpm --filter @senkiro/web fonts:check，核实缺字为零。全部变更提交后，在同一代码提交、同一生产构建上用 PowerShell 设置空闲 SENKIRO_E2E_PORT，四项目全量连续三轮。执行前确认所有项目均在清单内。保留每轮命令、退出码、耗时、通过和跳过原因，失败先定位，不增重试、不放宽超时或断言。逐轮结果、9 条对照、遗留边界写入 docs/dispatch/reports/p35v2-exit.md，截图按派单存放，不入库。
每笔提交正文后空一行，仅加 Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>，核对实际 trailer。完成后向总控回交分支、完整 HEAD、代码基线、报告与截图路径、实测结果及未测项。不要合并、推送或发布。
```

## 总控复核与裁定（2026-12-16）

[执行报告](../../reports/p35v2-exit.md) · [原话与原图](../../mvp-revision/original-round-2.md) · [本机截图索引](E:/Workteree/SENKIRO-evidence/2026-12-16/p35v2-exit/shots/INDEX.md)

### 验收与合入

- 核对含本次代码与报告提交的 Claude 会话元数据，模型为 `claude-opus-5-5`。4 笔提交各只有 Opus 5.5 一行共同作者。17 个文件均在批准范围内。回交 `b03b9d515eed9ed24b323cb98945a4d17f96f238` 在代码基线 `d14bf7adc84b2245c8daaaeb6ee0874a0c8d674a` 上只新增报告。
- 三轮原始 `pw.json`、`list.json` 和 `summary.json` 一致。相同代码与入口构建指纹，每轮 304 项，按项目分别收集 129 / 29 / 73 / 73。实跑顺序与清单相同，各项只执行一次。每轮 302 通过、2 跳过，零失败、零 flaky。两项为 Chromium 下票面明暗主题按需截图。三轮命令用时 3415.171、3278.119、2811.345 秒。三次参数拆分错误未执行用例，保留在原报告，不计入验收。
- 总控核对 90 份截图索引与文件，抽看桌面和手机视口。执行者已逐张核看。证据来自 Windows 上的生产预览，未做真机、线上、其他 GPU、非 Windows 平台或 Morii 人工签收。
- 集成树从 `3641205` 纯合并到 `28602495174bcdd2262225d57fae0da573fd0168`，合并树与预检一致，未加共同作者。冻结安装、字体复核、Biome、Turbo 类型检查、默认并行单测、构建及 Web Vite 生产构建均退出 0。9 份字体子集覆盖 1,809 个 CJK 码位，缺字为零。15 包 1,263 项单测通过。根命令按等价子命令拆开，显式指定 `.turbo/coord-w5-s4-d14bf7a` 本地缓存，未使用 main 共享缓存。
- 集成树用 PowerShell、端口 27452、`pnpm exec playwright test --reporter=line` 独立验收。共 304 项，302 项通过、2 项按需截图跳过，退出 0，用时 19.0 分钟。日志在集成树 `docs/status/playwright-report/coord-w5s4-d14bf7a/`。

### 原反馈与发布范围

原话 1、3、4、5、6、8 的主流程通过。第 9 条沿用不接入的既有裁定。第 2 条仍有关东缩放标签遮挡。第 7 条单运营方自动匹配和手选连络券通过，跨段自动匹配没有真实入口。保留这两条的缺口，不能用自动化绿灯替代界面复核。

| 问题 | 总控裁定和复核判据 |
|---|---|
| E1 连络券 | 保留逐段乘车记录。跨段组合应由用户明确选择同一张纪念票所覆盖的连续乘车段，再按已核实运营方和券种自动选版。不能仅凭同日、相邻、换乘或同批录入推定联票。现有 `CommemorativeTicket.rideId` 是单一引用，先提交契约方案，说明快照、撤销、删除、旧备份及恢复，未审定前不改存储。单段票、特急券、独立购票、未知运营方和已保存票面均需反例。 |
| E2 基准超时 | S4 并行两次超时，串行诊断有缓存回放。本次集成树新缓存默认并行首跑通过，基准测试 1,026 ms。保留间歇性风险，未证实由 S4 引入，不改 5 秒限制或性能预算。 |
| E3 Route 出处 | 五个 ID 均有登记。四条阪急记录见 `packages/data-kansai/src/kansai/route-sources.ts`，节假日记录见 `packages/route-engine/src/calendar.ts`。`ItineraryCard` 未传 `sources`，`ProvenanceTag` 默认用空表。修复时接入真实记录并验证引用，保留推导性质和真正未知来源的说明。 |
| E4 关东地图 | 原话 2 的未解决部分。低缩放用可识别的地名短标，处理上野与京成上野、押上标签避让。完整名称留在详情，不改变复合体、成员站或换乘关系。 |
| E5 站号 | 逐站按线路核对。淀屋桥地铁站的 `M17` 已在关西生成数据中，不能据此推定心斋桥也有站号。核对同一站在 Atlas、Route、录入的呈现，不编补号码。 |
| E6 纪念票 | 默认显示站名，原始 ID 保留在可展开的核对信息中。保留票面快照与导出语义，不改已存数据。 |
| E7 车型 | 京阪车型详情可选择无关的 JR 乘车，应先区分有依据的候选、明确不符和数据不足。避免默认选中无关记录，保留历史人工确认。许可说明可本地化，署名、许可名称、原文和链接保留。 |
| E8 本地化 | 先修英文足迹控件与经由站占位的裁切。区分界面文案与缺译的地名数据，保留有依据的原名回退。 |
| E9 半屏地图 | 另排地图联动，先定义 Route 方案、录入经路与右图选择状态的同步及清除规则。保留当前半屏与整页切换，足迹双图需验证是否影响操作。 |
| E10 手机抽屉 | 选中点落在抽屉边缘已从实拍确认。与 E4 一起验证可见区域，覆盖抽屉高度变化及返回时的镜位恢复。 |
| E11 筛选文案 | 按现有数据明确标为仅关西机场线有可筛选的服务，不暗示已选择某次乘车。 |
| E12 滚动遮挡 | 仅有脚本定位后的现象，先用真实滚轮、键盘焦点与触控滚动复现，未复现前不改布局、不删除可达性检查。 |

### 复核时的建议

总控建议先处理 E3、E4 和 E10，并就 E1 形成契约方案。E7 的无关乘车默认选中与许可说明分开处理，前者优先复核。其余项目按上表留存。此次回交只合入第二轮集成线，未发布到 `main`，未合入 3D 并行线。若候选代码再改，原三轮结果只证明本次基线。

### 优先修复原始启动词（已派发）

两单均从包含 `2860249` 的集成线干净提交建立独立任务树。以下各段配合本单的[执行报告](../../reports/p35v2-exit.md)及[交接协议](../../HANDOFF_PROTOCOL.md)使用。均先确认模型、路径、分支、完整 HEAD 和干净状态。PowerShell 下独立端口，生产构建实拍，证据置于仓库外，逐张核看。保留首跑与复跑，不放宽断言。写区外、契约与依赖改动先报总控。只提交任务分支，不合并、不推送。

#### Route 出处（E3，已合入）

```text
Codex Sol 负责 E3，工作树 E:\Workteree\SENKIRO\p35v2-route-sources，分支 feat/p35v2-route-sources。先复现梅田至河原町的方案出处弹层，将线路、服务和节假日来源与现有 SourceRecord 逐项对应。仅改 apps/web/src/features/route/ItineraryCard.tsx、同目录一个必要的来源解析文件、apps/web/tests/route-results.test.tsx、apps/web/tests/e2e/p35v2-route.spec.ts 和 docs/dispatch/reports/p35v2-route-sources.md。复用可追溯的真实来源，不能硬编码五条显示文案或把整套时刻数据引进入口包。现有公共入口不足时先报最小写区。
同一方案核对 5 条来源的名称、链接与数据性质，另测真实缺失来源和无来源的回退。验证来源切换后不串用、票价与推导标识不变。跑相关单测、跨浏览器用例及入口包体检查，同机位复拍。每笔提交正文后空一行，仅加 Co-authored-by: Codex <267193182+codex@users.noreply.github.com>。
```

#### Atlas 标签和手机抽屉（E4、E10，原 Opus 派单已暂停，续作见下）

```text
Claude Opus 5.5 负责 E4、E10，工作树 E:\Workteree\SENKIRO\p35v2-atlas-legibility，分支 feat/p35v2-atlas-legibility。先复现关东缩小图和手机心斋桥站选中态。仅改 apps/web/src/features/atlas/ 下的 atlas-geojson.ts、atlas-style.ts、AtlasMapView.tsx、AtlasMapLayer.tsx，以及 apps/web/tests/p35v2-atlas.test.tsx、apps/web/tests/mvpr-map/atlas-camera.test.tsx、apps/web/tests/e2e/p35v2-atlas.spec.ts 与 docs/dispatch/reports/p35v2-atlas-legibility.md。先核对既有短名与遮挡区域的来源，缺少可用的抽屉尺寸或需改外壳时先报总控。
在 1440×900 和 390×844、明暗主题下复拍关东与关西，验证远中近三档。上野、押上等缩小图标签不能盖住站点或显示内部分类语，放大或打开详情仍可辨识各站。选中点与站名须在抽屉外可见。抽屉升降、半屏与整页切换、返回、重新选择同一站不得破坏用户自定镜位。跑相关单测与跨浏览器回归。每笔提交正文后空一行，仅加 Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>。
```

### E4、E10 续作（2026-12-16）

Morii 指定 Codex Sol 接替本单。已核对原窗口模型为 Claude Opus 5.5，达到周额度暂停线后只提交 `39622ded56958e11e622d6eefecc3547a9d76e53`，包含复现与方案，未实施。Sol 已核对该提交及原任务树，继续使用 `feat/p35v2-atlas-legibility`。两位执行者分别署名，不改历史。

```text
Codex Sol 在 E:\Workteree\SENKIRO\p35v2-atlas-legibility 从 39622de 续作。读 docs/dispatch/reports/p35v2-atlas-legibility.md，核对基线、工作树和既有资料。沿用上方 E4、E10 写区和验收范围，按实测选最小方案。兼顾生产 PMTiles 和 GeoJSON 回退。保留用户拖动、缩放、前进后退和重选同站的镜位语义，避免持久偏移。实拍和跨浏览器回归用独立端口，逐张核看，先报写区外需求。报告中分列 Opus 的复现与 Sol 的实施、实测和未测。每笔 Sol 新提交正文后空一行，仅加 Co-authored-by: Codex <267193182+codex@users.noreply.github.com>，不合并、不推送。
```

### E3 验收（2026-12-16）

Codex Sol 回交 [Route 出处修复](../../reports/p35v2-route-sources.md) `58d65ba8278f7b2f2b67b01cc8d38e9f60871b7e`，5 个文件均在写区内，唯一 Codex 署名。无冲突合入 `242b8ec905092070a718a4983c732692b6c397ea`，未加共同作者。总控核对同机位前后截图。方案卡片按当前方案的来源 ID 解析 4 条阪急记录与 1 条节假日记录，反向查询切换为京都河原町时刻表。原用例票价仍为 410 日元，保留“推导”与频率提示。未登记 ID 和空来源分别回退。外部链接只核对登记地址，未测站点可达性。

执行窗口定点 20 项单测、12 项跨浏览器用例、4 项包体检查通过。集成树冻结安装、Biome、Turbo 类型检查、并行单测、构建、Web Vite 构建均退出 0，15 包共 1,264 项单测通过。集成入口 gzip 201,458 字节，较修前增加 21 字节，未超过 200 KiB。入口静态依赖未包含来源、服务及频次数据。PowerShell 端口 27452，四配置全量 305 过、2 按需跳过，耗时 29.9 分钟。日志在集成树 `docs/status/playwright-report/coord-e3-58d65ba/`。

### E4、E10 验收：合入（2026-12-17）

见 [Atlas 实施、实拍与手势对照](../../reports/p35v2-atlas-legibility.md)。Opus 的 `39622de` 仅记录复现与方案。Codex Sol 从原工作树续作，实施提交 `f3037e1`，回交 `a7b6abe2e7ebd7bf1a496c966dc5553f3a783549`，合入 `da81cdbe02bd8c70558c31e465bea7bce318eb43`。首次修改 3 个 Atlas 源文件、3 个测试文件和报告，均在批复范围内。Sol 定点单测 71 项、四配置 E2E 27 项通过。

- **E4** 关东地图从已有名称提取短标，详情保留全名。总控对照同机位实拍，桌面远景“押上”“上野・京成上野”均可见，文字避开站点圆点。执行窗口另核看了浏览器中置空瓦片地址触发的 GeoJSON 回退。
- **E10** 390 × 844 视口下首次选中心斋桥，圆心由抽屉上沿 y=422 移至约 y=296，保留约 126 像素间距。用户手动拖动后，抽屉开合和历史返回保留用户镜位。地图未留下持久 padding。

**集成首跑**　`da81cdb` 的根门禁和生产构建通过。四配置耗时 40.6 分钟，312 过、2 按需跳过、1 失败，退出 1。WebKit 第 276 项重选前圆心滑至 y=989.529，超出视口。原用例随本次修复新增，在同一生产构建上对照两种真实手势。原手势 9/10，指针移动 217 像素，地图实际移动 217–488.616 像素，失败样本点到了京都快捷入口。

**补修与复验**　Sol 在 `f3e8d08` 仅改 E10 测试。按原 25 步拖动，确认投影到达终点后按住 250 毫秒再松手，新增落点断言。保留应用惯性、超时、重试设置和原断言。WebKit 10/10、四配置定点 4/4，位移均为 217 像素，松手及返回时 y 均为 513。报告回交 `82b4f0fdac475fb2a4d04db90e3b01ec9e5280df`，合入 `b2a2a5194fb646c5f3324a7787666568cfddf5ff`。两次预检无冲突，逐笔核对实际执行者唯一署名，两次纯合并均无共同作者。

集成树冻结安装、Biome、Turbo 类型检查、并行单测、构建、Web Vite 构建均退出 0，15 包共 1,266 项单测通过。PowerShell 端口 27452，Chromium、软件渲染 Chromium、Firefox、WebKit 分别收集 132、31、76、76 项。全量 313 通过、2 项票面明暗截图按需跳过，退出 0，耗时 18.8 分钟。首跑及复验日志分别在集成树 `docs/status/playwright-report/coord-atlas-a7b6abe/` 与 `docs/status/playwright-report/coord-atlas-fix-82b4f0f/`。本次为 Windows 桌面浏览器验收，未测真机、其他 GPU、非 Windows 和线上环境，未经 Morii 人工签收。原发布前三轮只覆盖 W5-S4 基线。
