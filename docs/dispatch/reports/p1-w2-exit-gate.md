# Dispatch Report — P1-W2（Wave 2 跨包真实联调与 Exit Gate 1 验收）

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p1-w2-exit-gate`
- **Worktree**: `E:\Workteree\SENKIRO\p1-w2-exit-gate`
- **Base Commit**: `d48eb36`（`integration/phase-1`，已含 `P1-S1` `0f1e70e`、`P1-S2` `82ea02a`、`P1-S3` `8d94f82`）
- **Last verified code commit**: `5cac923`。本报告所在提交是它的直接子提交，请用 `git rev-parse feat/p1-w2-exit-gate` 取 Head。
- **Model Used**: Claude Opus 5.5（`claude-opus-5-5`，Claude Code 桌面版）

| 里程碑 | Commit | 主题 |
| --- | --- | --- |
| M0 | `1796a5a` | 防误并说明三语化（契约 §7.2） |
| M1 | `d960958` | 正式数据源、静态瓦片、关东复合体清理、京都 3D 枢纽 |
| M2 | `803e14d` | Exit Gate 1 E2E、软件渲染项目、地图字形修复 |
| M2 | `5cac923` | 放行 Playwright Firefox 自动化层自身的控制台消息 |
| M3 | （本提交） | 本报告 |

> 前置条件说明：派单书要求在 `git log` 中看到三条 `Merge branch 'feat/p1-...'`。实际只有 `feat/p1-data-kansai`、`feat/p1-atlas-ui` 两条；`P1-S3` 经主控按 README §5.5 从 `claude/p1-s3-r3-review-fixes-9abc8a`（`8d94f82`）合入，该分支已包含 `feat/p1-station-kyoto@bb118dd`。我用 `git merge-base --is-ancestor` 确认三条 `feat/p1-*` 分支都是 `integration/phase-1` 的祖先后才开工。

## 1. Owned Paths Check

- 改动全部落在 `ownedPaths` 内：`YES`。未改 `packages/contracts` 的其他文件、`data-pipeline`、`data-stations`、`station-3d`、`local-db`、`fare-engine`、`ui-kit`、根 `package.json`、`tsconfig.base.json`、`biome.json`、`turbo.json`、`vitest.config.ts`。`pnpm-lock.yaml` 只由 `pnpm install --offline` 因 `apps/web` 新增 `@senkiro/data-kansai` 而更新（+3 行）。
- 仓库中没有 `.png`、`.zip`、`raw/`、`.env`；`apps/web/public/` 没有 `.pmtiles`。截图都在 git 忽略的 `apps/web/test-results/`。
- `git diff --name-only d48eb36...HEAD`（42 个文件 + 本报告）：

```text
apps/web/package.json
apps/web/playwright.config.ts
apps/web/src/data/hubs.ts
apps/web/src/features/atlas/AtlasEncyclopedia.tsx
apps/web/src/features/atlas/AtlasMapView.tsx
apps/web/src/features/atlas/atlas-index.ts
apps/web/src/features/atlas/atlas-style.ts
apps/web/src/i18n/messages.ts
apps/web/src/shell/HubPanel.tsx
apps/web/src/slots/adapters/atlas-data-source.ts
apps/web/src/slots/adapters/atlas-kansai.ts
apps/web/src/slots/adapters/atlas-kanto.ts
apps/web/src/slots/adapters/station-explorer.tsx
apps/web/src/slots/registry.ts
apps/web/tests/atlas-encyclopedia.test.tsx
apps/web/tests/atlas-real-data.test.ts
apps/web/tests/atlas.test.tsx
apps/web/tests/e2e/atlas.spec.ts
apps/web/tests/e2e/bundle.spec.ts
apps/web/tests/e2e/exit-gate-0.spec.ts
apps/web/tests/e2e/exit-gate-1.spec.ts
apps/web/tests/fixtures/atlas-bundle.ts
apps/web/tests/shell.test.tsx
apps/web/tests/slots-integration.test.tsx
apps/web/tests/tiles-plugin.test.ts
apps/web/tsconfig.json
apps/web/vite.config.ts
apps/web/vite/senkiro-tiles.ts
docs/dispatch/reports/p1-w2-exit-gate.md
packages/contracts/src/track.ts
packages/contracts/tests/station-complex-exclusion.test.ts
packages/data-kansai/package.json
packages/data-kansai/scripts/build-kanto-preview.ts
packages/data-kansai/src/hub-lines.ts
packages/data-kansai/src/kansai/catalog.ts
packages/data-kansai/src/kansai/generated/kansai-meta.ts
packages/data-kansai/src/kanto-preview/generated/kanto-meta.ts
packages/data-kansai/src/kanto-preview/generated/kanto-segments-1.ts
packages/data-kansai/src/kanto-preview/generated/kanto-stations.ts
packages/data-kansai/tests/exclusion-reasons.test.ts
packages/data-kansai/tests/kanto-complexes.test.ts
packages/data-kansai/tiles/kanto-rail.pmtiles
pnpm-lock.yaml
```

## 2. Milestones Completed

- [x] **M0 防误并说明三语化（契约 §7.2）**
  - `StationComplexExclusion.reasonNames?: LocalizedNames`，JSDoc 写明 `reason` 仍必填、`ja_kana` 恒为 `null`；`DOMAIN_CONTRACT_VERSION` 不变。新测试 `station-complex-exclusion.test.ts`（5 项）：旧数据（无该键）仍可赋给 `StationComplex`；带 `reasonNames` 通过类型检查；三语无回退解析；缺语种时按 §2 回退；全 `null` 返回 unknown。
  - `data-kansai`：关西 14 条排除项全部补齐 `reasonNames`。`zh` 与原 `reason` 逐字相同；`ja` / `en` 重述同样的距离与方位，站名只用 `catalog.ts` 中已核实的译名（Kyoto-kawaramachi、Gion-shijo、Kyoto Station (JR West)、Shin-Osaka、Yodoyabashi、Takeda (Bantan Line) 等）。英文里没有核实英文名的专名保留日文：「南海電気鉄道」。中津站一条在英文中不出现站名，站名由 `name` 字段单独显示。
  - 关东预览区：3 条排除项（来自 `data-stations` 新宿数据集，原文为英文），没有可靠的中日文本，**保持缺省**，界面回退显示英文 `reason`。Lab A 其余复合体在 `P1-S1` 迁移时已经是空排除列表。
  - `data:build` 重跑后只有 `kansai-meta.ts` 变化，`.pmtiles` 不变；暂存后再跑一次，工作区零 diff。
  - Web：`exclusionDisplay()`（`atlas-index.ts`）实现 §7.2 展示规则；条目中的说明带 `data-reason-locale`（`zh-CN` / `ja` / `en` / `original`）与 `lang` 属性；被排除站优先显示其在数据包中的站名。夹具保留一条无 `reasonNames`、一条全 `null` 的排除项作对照。Vitest：三语各一例、§2 回退一例、缺省 / 全 `null` 回退一例。
- [x] **M1 数据源接线与京都 3D 枢纽**
  - `publishedAtlasDataSource`（`regions: ['kansai', 'kanto']`）分别懒加载 `atlas-kansai` / `atlas-kanto` 两个 chunk；注入 `__SENKIRO_ATLAS_PREVIEW__` 时预览优先并继续标注“预览夹具”，未注入时用正式数据且无任何预览标记（E2E 断言）。
  - `vite/senkiro-tiles.ts`：dev / preview 中间件只服务三个归档名，单段 `Range` → `206`，越界 → `416`，`HEAD` 支持；build 时原样输出到 `dist/tiles/`（E2E 逐字节比对包内文件，并断言 `public/` 无副本）。
  - 关东预览区复合体 401 → 59（删 342 个单站复合体，成员站 `stationComplexId = null`）；新宿仍 10 站；无站或换乘指向已删复合体；`assertOdbLIsolation` 通过；`kanto-rail.pmtiles` 随之重建（1,145,420 → 1,045,195 字节）。
  - 跨包 ID 对齐测试发现新宿数据集有 11 条线路 ID 在关东预览区找不到，处理如下：
    - 东京 Metro：Lab A 写作 `metro-*`，新宿数据集与运营商 ID 用 `tokyo-metro-*`。关东迁移统一改为 `sk:line:kanto:tokyo-metro-*`（同一条线，只改 ID 前缀）。
    - 其余 9 条是站台导视上的运行系统名，地图上是登记线路。新增 `@senkiro/data-kansai/hub-lines`（无数据依赖的小模块）：埼京线、湘南新宿ライン、成田エクスプレス、东武直通特急 → 山手线（新宿所在的登记线路）；中央线快速、中央本线特急、中央・总武线各停 → 中央本线；小田急线 → 小田急小田原线；京王新线 → 京王线（新宿〜笹塚复复线区间的通称）。每条附依据说明。`HubPanel` 在站内 → Atlas 跳转时用它解析。关西两枢纽的线路 ID 与地图完全一致，无需别名（测试断言）。
  - 搜索：`atlas-real-data.test.ts` 在真实 `kansaiAtlasBundle` 上验证五个词。`data-kansai` 的 `searchAtlasEntities` 未接入 Web，Web 以 `features/atlas/atlas-index.ts` 为准。
  - 京都：`hubs.ts` 切到 `station-3d`，`HUB_DATASET_LOADERS.kyoto` 懒加载 `@senkiro/data-stations/kyoto`；占位文案不再点名京都（三语）。`exit-gate-0.spec.ts` 中“京都诚实占位、零请求”改为“京都只加载自己的数据 chunk”，并保留梅田 / 新宿正向对照。
  - `atlas.spec.ts` 删除“无数据源时不加载 MapLibre chunk”，改为“未注入预览时使用正式数据、无预览标记、关东 chunk 未加载”。
- [x] **M2 Exit Gate 1 E2E**：新文件 `tests/e2e/exit-gate-1.spec.ts`，全程不注入夹具。逐条见 §3 与 §6。
  - 地图字形（第 9 步）：三语各截一张京都站附近的地图并逐张查看。**修复前**简中 / 日文的全角左括号 `（` 只画出一道细竖线（如「京都站 ˈJR西日本）」），右括号正常；英文正常。原因是没有 glyph 服务器时 MapLibre 用 TinySDF 本地绘字，`（` 的笔画在其字身框右半部分，被裁得只剩边缘。修法：`labelExpression` 用 `index-of` + `slice` 把标签里的全角括号换成半角（`京都站 (JR西日本)`），只改显示，不改数据。同机位重拍后三语括号完整。修复前的截图已被重拍覆盖，未留存。
  - 跨浏览器：经 Morii 同意执行 `pnpm --filter @senkiro/web exec playwright install firefox webkit`（Firefox 157.0 / WebKit 27.2）。**副作用**：Playwright 安装时清理了它认为无人引用的旧版 Chromium（`chromium-1248`、`chromium-1254`），因此本轮 `chromium` 与 `chromium-software` 项目由配置自动回退到系统 Chrome（`C:\Program Files\Google\Chrome`）运行。其他工作树若依赖 Playwright 自带 Chromium（例如 `station-3d` 截图工装），需执行 `pnpm exec playwright install chromium` 恢复。
- [x] **M3 全仓回归与本报告**（数字见 §3）。

## 3. Verification Results (Real Runs Only)

全部在本工作树、HEAD `5cac923` 上运行（Windows 11，Node 24.15.0，pnpm 10.33.0）。M3 用 `--force` 跳过 Turbo 缓存。

| 命令 | 结果 | 耗时 |
| --- | --- | --- |
| `pnpm install --offline --frozen-lockfile`（开工前） | Exit 0 | — |
| `pnpm check --force` | Exit 0。Biome 335 文件 0 错 0 警；typecheck 10/10 | 6 s |
| `pnpm build --force` | Exit 0。10/10 | 5 s |
| `pnpm test --force` | Exit 0。18/18 任务，**527/527** 项 | 14 s |
| `pnpm --filter @senkiro/web test:e2e` | Exit 0。`vite build` + Playwright **85/85** | 259 s（Playwright 4.3 min） |
| `pnpm --filter @senkiro/data-kansai data:build`（M3 复跑） | Exit 0；`git status` 无变化 | 2 s |

单测分包：`contracts` 88（+5）、`domain-core` 47、`fare-engine` 45、`data-pipeline` 8、`local-db` 29、`data-kansai` 21（+9：三语说明 5、关东复合体 4）、`ui-kit` 31、`station-3d` 121、`data-stations` 16、`web` 121（+27：真实数据搜索与跨包对齐 17、瓦片插件 6、§7.2 条目 5，另有若干用例按京都激活改写）。

E2E 各浏览器覆盖：

| Playwright 项目 | 浏览器 / 渲染器 | 运行范围 | 结果 |
| --- | --- | --- | --- |
| `chromium` | 系统 Chrome（见 §2 M2 副作用说明）；ANGLE D3D11，NVIDIA RTX 4080 Laptop（硬件） | 全部 spec：`atlas` 4、`bundle` 5、`exit-gate-0` 13、`exit-gate-1` 22 | 44/44 |
| `chromium-software` | 同一 Chrome，`--disable-gpu --use-angle=swiftshader`；SwiftShader（软件） | `exit-gate-1` 中 `@render`（瓦片、三枢纽 3D/2D、三语字形） | 7/7 |
| `firefox` | Playwright Firefox 157.0；WebGL2 报告为 “ANGLE … GTX 980 … or similar”（Firefox 对渲染器串做了泛化） | `exit-gate-1` 中 `@cross` | 17/17 |
| `webkit` | Playwright WebKit 27.2；WebGL2 报告为 “Apple GPU”（WebKit 泛化串） | `exit-gate-1` 中 `@cross` | 17/17 |

另有 1 项无 WebGL 用例在 `chromium` 项目内自行以 `--disable-gpu --disable-webgl --disable-3d-apis` 启动浏览器：地图状态 `no-webgl`，京都枢纽回退 2D 平面，Atlas 搜索仍可用，无控制台错误。

产物体积（生产构建）：

| 产物 | 原始 | gzip |
| --- | --- | --- |
| 入口 + `modulepreload` 静态依赖 | — | **173.5 kB**（预算 200 kB；P1-S2 时 172.7 kB） |
| `atlas-kansai-*.js` | 1,500 kB | 183.7 kB |
| `atlas-kanto-*.js` | 1,012 kB | 122.7 kB |
| `AtlasMapView-*.js` | 1,033 kB | 275.5 kB |
| `kyoto-*.js`（京都枢纽数据） | 33.7 kB | 12.2 kB |
| `dist/tiles/` | 2,012,576 + 1,045,195 + 417,495 字节 | 不压缩，`Range` 读取 |

`bundle.spec.ts` 断言入口与静态依赖不含 three.js、MapLibre、pmtiles，也不含任何 `sk:segment:` 数据；两个区域数据互不混入。

## 4. Contract Requests

- None。契约只改了主控特批的 `reasonNames` 一个可选字段。
- 非阻断后续事项（不属本分支路径，未改动）：
  - `packages/local-db`：第二个标签页回退到内存时，SQLite WASM 的 SAH-pool 安装器会在控制台打印 `senkiro-journey-sahpool: NoModificationAllowedError …`。回退原因已正确报为 `pool-busy`，E2E 只放行这一条精确消息。建议 `local-db` 在预期的占用冲突上静默该日志。
  - `packages/data-stations`（`P1-S4`）：新宿数据集按运行系统列线路。若将来想让 Atlas 按 ID 直接对上，可在数据集中同时登记所属登记线路；目前由 `hub-lines` 别名表承担。
  - 关东地图归属文字中出现 Lab A 的 `SENKIRO Lab Synthetic Tariff (Demo Only — NOT official fares)` 来源（来自 `P1-S1` 迁入的 `sources`）。它如实标明是合成数据，但与地图图层无关，建议后续从关东 `trackGraph.sources` 中拆出。
  - 英文地图上「Kyoto Station (JR West)」与枢纽标签「Kyoto」在 z15.5 附近略有贴近，不是字形问题，未处理。

## 5. Open-Source & Honesty Self-Check

- [x] 无 API 密钥、令牌、`.env`、`raw/`、`.zip`；`.pmtiles` 只有 `data-kansai/tiles/` 中的随包产物（`kanto-rail.pmtiles` 因复合体清理重建），`public/` 无副本。
- [x] 未编造站名、距离、营业キロ、步行时间或运行状态。三语说明的距离 / 方位与原 `reason` 一致（测试逐条比对 `km` 数字）；站名只用已核实译名；关东 3 条无可靠中日文本的说明保持缺省。`hub-lines` 只记录“该运行系统在新宿走哪条登记线路”这一事实并附依据，不新增几何或线路。
- [x] 合成数据仍醒目标注：预览夹具只在测试中注入并标为预览；生产页无预览标记（E2E 断言）。
- [x] 测试接缝：`AtlasMapView` 只在页面加载前设置了 `__SENKIRO_ATLAS_DEBUG__` 时才把地图实例放到 `window.__SENKIRO_ATLAS_MAP__`，生产页默认不暴露。

## 6. Exit Gate 1 与 README §5.3 逐条对照

### README §4 Exit Gate 1

| # | 条款 | 结论 | 证据 |
| --- | --- | --- | --- |
| 1 | `pnpm check && pnpm build && pnpm test` 全绿 | 满足 | §3：Biome 0 错 0 警，TS 7.0.2 typecheck 10/10，527/527 |
| 2 | 8 社数据 `TrackGraphIndex.issues` 为 0、`assertOdbLIsolation`；三个 `.pmtiles` 可由 pmtiles v4 读取 | 满足 | `data-kansai` 的 `kansai-invariants`、`kanto-preview`、`kanto-complexes`、`pmtiles-archives` 测试；浏览器内 `pmtiles://` 读取 `kansai-rail` / `kanto-rail` 得 206 |
| 3 | 五个搜索词区分复合体与独立站，京都复合体仅 4 站 | 满足 | `atlas-real-data.test.ts`（真实数据）；E2E「大阪 / 梅田 / 京都 / 河原町 / 祇園四条」四浏览器均通过，京都条目成员恰为 4 站且列出河原町 / 祇園四条为“不含” |
| 4 | 梅田 7、京都 4、新宿 10 站 3D/2D 与无台阶寻路，并与地图双向深链 | 满足 | E2E「in-station hubs」三例（含 SwiftShader）；徽章点击、百科按钮 → 枢纽；站台线路 → Atlas 线路条目（三枢纽） |
| 5 | Playwright 含 Chromium + Firefox + WebKit + 软件渲染全绿；主控 `--no-ff` 合并进 `main` 并推送 | 前半满足，后半待主控 | 85/85，四项目明细见 §3；合并与推送由主控执行 |

### README §5.3 移交事项

| # | 事项 | 结论 | 说明 / 证据 |
| --- | --- | --- | --- |
| 1 | 正式数据源接线 + `/tiles/` + 改写 `atlas.spec.ts` | 完成 | `atlas-data-source.ts`、`registry.ts`、`vite/senkiro-tiles.ts`；`atlas.spec.ts` 首例改为正式数据用例 |
| 2 | 预览注入口保留为测试入口 | 完成 | 注入优先且标注预览；未注入时无预览标记（E2E）；EG1 全程不注入 |
| 3 | 真实瓦片 E2E 与画布点击拾取 | 完成 | EG1「real PMTiles」「map click picking」：206、`querySourceFeatures` 计数、`map.project` 取像素并先确认该点顶层元素是地图画布 |
| 4 | OPFS 回退原因收紧 + 双标签页 | 完成 | `exit-gate-0` 只接受 `unsupported`；EG1 第二个标签页为 `pool-busy` 且文案为“held by another tab”。控制台诊断见 §4 |
| 5 | 地图字形抽查 | 完成（发现并修复） | 全角左括号被裁，改为半角显示后同机位重拍；截图在 `apps/web/test-results/exit-gate-1-map-labels-*/` |
| 6 | 防误并说明三语化 | 完成 | M0；EG1 三语条目说明语言与界面一致，日 / 英界面不含简体说明 |
| 7 | 关东单站复合体 | 完成 | 401 → 59，新宿 10 站，`kanto-complexes.test.ts` |
| 8 | 两套搜索实现 | 完成 | Web 以 `atlas-index.ts` 为准，五词在真实数据上通过；`searchAtlasEntities` 未接入 Web |
| 9 | 数据块体积 | 完成 | 入口 173.5 kB gzip；两区域数据各自懒加载 chunk，`bundle.spec.ts` 守卫 |

## 7. Resume Instructions

- 不适用（`READY_FOR_MERGE`）。
