# SENKIRO Phase 4 主控交接与自托管运行总纲（`P4-Coord` · Claude Opus 5.6）

- **交接日期**：2026-12-22
- **交出方**：`P3.5-Coord / P3.5-3D-Coord`（Gemini 4 Neon · 现继续负责 `P3.5-3D-V3` 收口与 Phase 3.5 发布）
- **接任方**：**`P4-Coord`（Claude Opus 5.6 · Claude 完全自托管多代理编排）**
- **Phase 4 集成树 / 分支**：`E:\SENKIRO\worktrees\integration-phase-4` · `integration/phase-4`
- **分叉基线**：从 `integration/phase-3.5-3d` 分出（已包含已封板的全部 Phase 3.5 Round-2 功能线 Wave 6 7/7 + 3D V3 Wave 0 + Wave 1 全部 5 个多城市 3D 底座包）

---

## 1. 双主控并行写区硬隔离边界（在 `P3.5-3D-V3` 收口合入 `integration/phase-4` 之前严格遵守）

当前 `P3.5-3D-Coord`（Gemini 4 Neon）仍在 `integration/phase-3.5-3d` 上收口最后两单：`V3-W2-S1`（新宿↔原宿↔涩谷 1:1 垂直实景切片总装）及 `V3-W3` 终签（`V3-W1-S4 R2` 已于 `a228690` 验收合入并已同步至 `integration/phase-4`）。**在 `integration/phase-3.5-3d` 尚未最终合入 `integration/phase-4` 之前，`P4-Coord` 与所有 P4 子代理严禁修改以下路径**：
- `packages/world-3d-runtime/**`
- `packages/rail-3d-assets/assets/glb/v3-fleet/**`、`packages/rail-3d-assets/assets/glb/v3-station/**`、`packages/rail-3d-assets/blender-src/v3-fleet-station/**`、`packages/rail-3d-assets/src/manifests/v3-fleet-station.ts`、`packages/rail-3d-assets/tests/v3-fleet-station.test.ts`（只读复用其黄金工艺源码与 GLB，P4 新车系请新建独立目录如 `packages/rail-3d-assets/assets/glb/p4-fleet/**` 与 `blender-src/p4-fleet/**`！）
- `apps/web/src/modules/rail-3d/**`
- `apps/web/vite.config.ts`（如需加 P4 静态映射，等 `W2-S1` 合入后再合流，或拆独立插件文件由合入时接线）
- `docs/dispatch/phase-3.5/**`
- 任何已封板目录/树：`E:\SENKIRO`（`main`）、`E:\SENKIRO\worktrees\integration-phase-3.5`、`E:\SENKIRO\worktrees\integration-phase-3.5-3d`、`E:\Workteree\SENKIRO-evidence/**`（历史证据目录只增不改）

**以下 P4 战线 100% 零冲突，可立即全速并行推进**：
1. **`P4-S1` 全国 9,000+ 站知识图谱与 `PMTiles` 管线**（`packages/data-japan/**`、`scripts/tiles/**`）
2. **`P4-S2` `Hono + Drizzle + PostgreSQL/PostGIS + Better Auth` 云同步后端**（`apps/api/**`、`packages/sync-client/**`、`docker-compose.yml`）
3. **`P4-S3` 全国远距离运价特例（特定都区市内/途中下车/分割票）+ 8 大通票回本引擎**（`packages/fare-engine/**` 新增子模块）
4. **`P4-S4` 通票地图/回本工作台与账户同步 UI**（`apps/web/src/features/{passes,profile}/**`）
5. **`P4-S6` 全国重点城市站内 3D 数据包与全国 `CityPackConfig`**（`packages/data-stations/{yokohama,nagoya,kobe,sapporo,hakodate,tokyo,namba}/**`、`packages/city-3d-core/src/city-packs/*.json` 新增城市配置、仓外 3D 瓦片编译脚本）
6. **`P4-S5` 全车系 1:1 精细化 3D 建模舰队（已正式解锁！）**：全车系 2D 席位布局 SVG、棚拍展示台升级、以及基于 R2 黄金工艺模板的关东/关西/全国主力全车系 1:1 3D 精模（存入新目录 `packages/rail-3d-assets/{blender-src,assets/glb}/p4-fleet/**` 或 `packages/rolling-stock/**`，严禁改动 `v3-fleet-station` 原文件）。

> **✅ 全车系 3D Blender 批量建模已正式解锁（2026-12-22 验收通过）**：
> `P3.5-3D-V3-W1-S4 R2`（`a228690`）已通过实车照片与 19 图独立审片（`PASS_GOLD_BENCHMARK`）并同步进 `integration/phase-4`！请直接只读抽取 `packages/rail-3d-assets/blender-src/v3-fleet-station/{steel.py,trim.py,fleet.py,kit.py,art.ps1}` 的黄金工艺（2048² 双质感拉丝/喷砂不锈钢 PBR、深绿 UV 膜清漆玻璃与陶瓷黑边、屋顶天线/车侧表示灯/乘务门扶手/铁路标贴/多面排障器、48 门叶碰撞检测与物理天空/HDRI 40-sample Cycles 审片），按**无人工体积上限 + 每车开工前必搜实车高清照片 1:1 复刻**铁律，全速铺开关东/关西/全国主力车系！
> *(注：仓外保留的 2026-12-19 5 个 `p4-s5-preflight-*` 分支仍停留在旧工艺，仅作参考，不可直接作为新标杆覆盖。)*

---

## 2. Claude 完全自托管编排与分级省额度配额矩阵

Morii 明确授权 **`P4-Coord` 在 Claude 体系内完全自托管**：
- **由 `P4-Coord` 自主规划波次、在 `E:\Workteree\SENKIRO\p4-*` 创建独立 `git worktree`、通过原生 Subagent / Agent Teams 直接拉起并行子代理、回收子代理回执、在 `integration-phase-4` 验收合并与验证**，不再让 Morii 手工来回复制粘贴子窗口提示词与回执！
- 仅在以下情况停下向 Morii 汇报请示：① 阶段性大里程碑验收 / 视觉审美终审；② 重大跨包契约变更或产品需求歧义；③ 触及周额度预警或需要决定是否使用 12 月 25 日前有效的 `Reset for free` 重置卡。

### 模型与 Effort 分级配额铁律（2026-12-22 Morii 拍板：严控品质，不做低配敷衍）
| 工作角色 / 任务类型 | 指定模型 & Effort | 适用场景 |
| :--- | :--- | :--- |
| **`P4-Coord` 主控（全局架构治理、验收合并、指令盘维护）** | **Opus 5.6 · `XHigh`** | 保持最高全局判断力、跨包契约零漏洞与高质量调度审校 |
| **困难任务（硬核算法、架构内核、复杂枢纽 3D、首款标杆 3D 建模）** | **Opus 5.6 · `XHigh`** | HLC 幂等同步内核、特定都区市内+分割票规则引擎、高复杂度多社复合站 3D 拓扑、每类车系首款 Blender 1:1 标杆精模（发挥 BenchCAD 91.4%） |
| **普通任务（常规功能开发、产品 UI、模板化批产、常规站内 3D）** | **Opus 5.6 · `High`** | 通票与账户 UI、多城市 `CityPackConfig` 批产、基于黄金模板复制同族车系、常规站内 3D 数据包、2D 席位布局 SVG |
| **小任务（测试编写、深度高质量调研、数据核验、静态审计、看图审片）** | **Sonnet 5.6 · `High`** | **有品质的深度调研同等重要**（实车高清照片与尺寸规格溯源、PLATEAU/OSM/GTFS 链接与许可核验）、Vitest/Playwright 测试编写、独立视觉审片（只回文字结论，绝不把大量 `.png/.jpg` 读进主控上下文）与文档整理 |

---

## 3. 总控硬职责与交接红线（100% 沿用 SENKIRO 工程铁律）

### 3.1 主控不写业务代码
`P4-Coord` 只修改 `docs/**`（含 `docs/dispatch/phase-4/**`、`docs/status/**`、`docs/status/workflow-atlas/**`）、解机械合并/锁文件重锁（`pnpm install --lockfile-only --prefer-offline --ignore-scripts`）、管理 Git 工作树/合并/推送及跑验收命令。所有业务代码、算法、UI、Blender 与测试必须派发给独立工作树中的子代理完成。

### 3.2 Git 署名铁律（`docs/dispatch/HANDOFF_PROTOCOL.md §5`）
- **纯 `--no-ff` 合并提交**：**绝对不加任何 `Co-authored-by` / `Co-Authored-By` 行**！
- **所有实做提交（代码、测试、文档、看板、锁文件）**：正文空一行后**唯一且必须**按实际执行模型署名一行：
  - Opus 5.6：`Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`
  - Sonnet 5.6：`Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`
  - Haiku 5.5：`Co-Authored-By: Claude Haiku 5.5 <noreply@anthropic.com>`
  - *(若用 `git commit -m ... -m "Co-Authored-By: ..."`，提交后必须立刻执行 `git log -1 --format="%(trailers:unfold)"` 核验仅此一行；合入任何子代理分支前必须跑 `git log <base>..HEAD --format="%H %s%n%(trailers:unfold)"` 逐笔验真！)*

### 3.3 综合指令盘（`docs/status/workflow-atlas.html`）维护规程
本仓库的综合指令盘是纯静态自包含单页 HTML，由 `docs/status/workflow-atlas/` 脚本从 **Git `HEAD` 快照**自动生成并由 Playwright 验证零标签重叠：
1. 在 `docs/dispatch/phase-4/` 建立与 `3d-v3` 同构的 `README.md`、`BOARD.md`、`board.json`（及各工单派单书）；
2. 扩展 `docs/status/workflow-atlas/atlas-sources.mjs`、`build-atlas.mjs`、`app.js`，在 `P3.5-R3` 右侧新增 **`PHASE 4`**（`P4`）阶段区块并配置波次列宽与偏移，记录每次合入的 merge SHA（参照 `roundThreeV3Board` / `roundThreeV3Merges` 实现）；
3. **关键顺序（严禁颠倒！）**：`build-atlas.mjs` 通过 `git show HEAD:<path>` 读取 `board.json` 与派单书，因此**必须先 commit `docs/dispatch/phase-4/**`**，然后再依次执行：
   ```powershell
   node docs/status/workflow-atlas/build-atlas.mjs
   node docs/status/workflow-atlas/build-atlas.mjs --check
   node docs/status/workflow-atlas/verify-ui.mjs
   ```
   确认 `verify-ui.mjs` 报告 **`zero collisions`** 后，再 commit `docs/status/workflow-atlas/{atlas-sources.mjs,build-atlas.mjs,app.js,atlas-data.json}` 与 `docs/status/workflow-atlas.html` 并推送。
   *(提示：Windows 下 `build-atlas.mjs` 遍历全仓 Git 对象单次需 1–2 分钟，建议按波次收口/放行节点批量刷新，不必每合 1 小单都重跑 5 分钟。)*

### 3.4 永久业务与架构铁律
1. **大体积瓦片与 PMTiles 严禁塞进 Git**：多城编译出的 `.senk3d` 瓦片包与全国 `.pmtiles` 统一放仓外 `E:\Workteree\SENKIRO-packs\<cityId>\` 并按 Cloudflare R2 / 静态 HTTP 协议加载；Git 只存轻量配置（`CityPackConfig`）、站内 3D JSON、编译脚本与小夹具。
2. **车辆模型 1:1 实拍复刻与无体积上限铁律**：做任何车型前必须主动搜索实车高清照片（正前/正侧/斜 45°/驾驶室/客室/车底/车顶/前侧方向幕实拍）1:1 复刻；单件体积不设人为上限（按需懒加载，不污染 `< 200 KiB` 首包）；使用真实双质感不锈钢/车漆 PBR 与真实 HDRI 审片；严禁商业商标 Logo。
3. **诚实数据边界（绝不编造）**：有公开合法 GTFS/ODPT 的城市接真实时刻表，其余诚实走「官方标准时分 + 发车间隔」并显式标注来源；无实测站门数据时 `doorSyncAllowed` 保持 `false`；纪念票保持 `SAMPLE · 記念用 · 乗車不可` 防伪守卫；未收录运价/通票诚实返回 `UNSUPPORTED / MISSING_DATA`。
4. **入口包体与字体门禁**：`apps/web` 入口首包严守 `bundle.spec.ts` **`< 200 KiB gzip`**；任何 `apps/web` 新增中文 UI 文案必须跑 `pnpm --filter @senkiro/web fonts:check`（缺字则先跑 `fonts:subset` 再复检 0 缺字）。
5. **本机环境实操备忘**：
   - Windows PowerShell 5.1：不用 `&&`/`||`，用 `;` 并加 `$ErrorActionPreference = 'Stop'` 与 `if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }`；
   - 每个工作树必设独立 `$env:TURBO_CACHE_DIR = '<worktree>\.turbo\<name>-cache'`，防止互相污染；
   - 并行子代理新增 workspace 包时**严禁改动根 `pnpm-lock.yaml`**（本地用 `pnpm install --no-lockfile --prefer-offline --ignore-scripts` 链接），由 `P4-Coord` 合入后在 `integration-phase-4` 统一 `pnpm install --lockfile-only --prefer-offline --ignore-scripts` 干净重锁；
   - 推送 GitHub 统一用 `$env:GIT_TERMINAL_PROMPT='0'` + `git -c http.postBuffer=524288000 -c http.version=HTTP/1.1 push`；
   - 本机 Blender 路径：`E:\Program Files\Blender Foundation\Blender 5.3\blender.exe`（5.3.1 Release）；
   - 既有计时脆弱性备忘：`packages/route-engine/tests/benchmark.test.ts` 与 `packages/data-kansai/tests/municipalities.test.ts` 在 40+ 包全仓并发时贴近 Vitest 5 s 默认超时，建议 `P4-W0` 顺手给这两条显式放宽用例超时（严禁修改任何断言）；
   - 重型 WebGL/3D 预览与审片优先走本机 Chrome（Chrome DevTools），避免在内置浏览器并发打开多个重型 3D 页签。

---

## 4. 推荐 Phase 4 首波自托管开工顺序（`P4-W0` + `P4-W1`）

1. **`P4-W0`（筑基契约冻结，Opus 5.6 `XHigh` 主控 + 1 轻量单）**：
   - 建立 `docs/dispatch/phase-4/{README.md,BOARD.md,board.json}`，把 `PHASE 4` 接入 `workflow-atlas.html` 并验证 0 碰撞；
   - 冻结 `Hono RPC` / PostGIS / HLC 同步契约、全国重点城市清单与仓外 `SENKIRO-packs` 静态资源协议，顺手加固上述 2 条既有 Vitest 5 s 超时。
2. **`P4-W1`（首批 4–5 线零冲突全速并行 Swarm）**：
   - `P4-S1`（Opus 5.6 `High` + Sonnet 5.6 `High` 调研/测试）：全日本 KSJ N02 9,000+ 站 + 1,700 市区町村 PostGIS/`PMTiles` 管线 + 合规公开 GTFS/ODPT 适配器；
   - `P4-S2`（Opus 5.6 `XHigh`）：`Hono + Drizzle + Better Auth` 后端与 SQLite `sync_oplog` ↔ Postgres HLC 幂等同步；
   - `P4-S3`（Opus 5.6 `XHigh` + Sonnet 5.6 `High` 测试）：特定都区市内/途中下车/分割票合法核验 + 首批 8 款通票回本引擎；
   - `P4-S6a`（Opus 5.6 `High` + Sonnet 5.6 `High` 深度调研）：京都/横滨/神户/名古屋/札幌/函馆 `CityPackConfig` 实查配置与第一批重点枢纽（横滨/名古屋/三宫/札幌/函馆/东京大手町/大阪难波）站内 3D 数据包；
   - `P4-S5`（Opus 5.6 `XHigh` 首款标杆 / `High` 批产复刻 + Sonnet 5.6 `High` 实车深度调研）：直接基于已合入的 R2 黄金工艺模板（`v3-fleet-station/{steel.py,trim.py,fleet.py,kit.py}`），同步推进关东/关西/全国主力全车系 2D 席位布局 SVG、棚拍展示台升级与 1:1 精细化 3D 建模舰队（写入独立目录 `p4-fleet/**` 零冲突）！
3. **双线汇流点**：当 `P3.5-3D-Coord` 通知 `P3.5-3D-V3`（`W2-S1` 垂直实景切片 + `W3` 终签）封板发布后，`P4-Coord` 执行一次 `git merge --no-ff integration/phase-3.5-3d`，无缝继承完整 3D V3 实景运行时与控制舱，立即全速联调 `P4-S6b`（全国重点城市仓外 3D 瓦片包编译实景接入）！

---

## 5. 视觉质感进阶标准补充（2026-12-22 对标 `@taro_wagi` 站台/车体/案内板特写 · 供 `P4-S5` 与 `P4-S6` 吸收）

经 Morii 2026-12-22 确认，以下 5 项写实质感标准同步纳入 `V3-W3` 与 **Phase 4 全国重点城市站台（`P4-S6`）及全车系精模舰队（`P4-S5`）**的统一品质标尺：

1. **涂装/金属漆车系必须配备汽车级清漆层（`clearcoat`）分支（`P4-S5`）**：
   - 不锈钢车系（E235 / E233 / JR 225 / 315 等）继续沿用 `W1-S4 R2` 的 2048² 双质感拉丝/喷砂不锈钢 PBR；
   - **全涂装/金属漆车系（京阪 8000、阪急经典栗色 9300/2300、近铁 80000 Hinotori、E261 蓝宝石、名铁、N700S/E5/H5 等）** 必须在黄金工艺模板中启用 **金属底漆 + `clearcoat: 0.85–1.0` / `clearcoatRoughness: 0.05–0.10`**，让站台线形顶灯与天空在车肩曲面拉出锐利流光；
   - 所有车系统一强化**车厢内部暖白/暖色顶灯发光 vs 深绿/熏黑 UV 反射玻璃**的内外光比，以及包厢/特急车厢近景微道具密度（折叠桌、木纹/金属扶手、暗槽暖灯带等，零商业商标）。
2. **新增「日本地下站台通用高精套件」（`P4-S6` 重点枢纽标配）**：
   - 面向东京/涩谷/梅田/京都乌丸/三宫/名古屋/札幌等地下站场，在既有高架站台套件之外增配地下站台高精模组：**深色斑点半光花岗岩/水磨石地坪（`roughness ∈ [0.22, 0.42]` 随斑点微起伏，让 SSR 清晰拉出顶灯垂直倒影）+ 哑光黄盲道与彩色地面乘车位置贴花（无商标）+ 嵌入式连续线形 LED 天花灯槽 + 全玻璃斜桁架扶梯围护 + 彩色楼梯/电梯壁龛（用于提供暖色间接反弹光）+ 隧道壁横向电缆管架**。
3. **发车案内板升级为「三段式复合吊挂导视总成」（`P4-S6` + `V3-W3` 共享）**：
   - 告别孤立悬吊黑屏，统一由 **顶栏番线/方面大灯箱 + 中段窄框高密度 LED 発車標（含红/绿方向箭头、琥珀时刻、彩色反白种别徽章、行先与编成数）+ 下挂安全警示横条** 组成三段式一体结构，按各运营社风格换肤复用（JR 东/西/海/北、京王/阪急/京阪/地铁等，零真实商业商标）。
4. **站台级室内彩色二次反弹光（Color Bleeding）与高档位轻量速度运动模糊**：
   - `V3-W3` 负责在 `@senkiro/world-3d-renderer` 落地站台彩色反弹光混合与高画质档轻量运动模糊，待双线汇流后由 Phase 4 全国城市 3D 自动继承。

---

## 6. 全国 3D 车站与线路四级分级标准 & LED 1:1 实拍铁律（2026-12-23 Morii 亲审拍板）

1. **统一分级宪法**：详见 [docs/architecture/3d-tiering-standard.md](../../architecture/3d-tiering-standard.md) —— 明确规定全国车站 **`S-Tier 0`（~12–15 座超级枢纽：站内 3D + 英雄 3D 站台 + 双向直跳） / `S-Tier 1`（都市核心大站：通用高精站台 + 专属 1:1 站牌/LED） / `S-Tier 2`（3D 走廊中途站：纯参数化自动装配） / `S-Tier 3`（其余 8,500+ 站：专注 2D）**，以及线路 **`C-Tier 1`（旗舰全程 3D 环线/黄金走廊，仓外/R2 流式） / `C-Tier 2`（超级枢纽周边 1–2 km 辐射段） / `C-Tier 3`（其余 2D 拓扑 + 特急进图鉴棚拍）**。Phase 4 所有城市扩张（`P4-S6`）与全车系计划（`P4-S5`）严格按此标准排优先级，避免资源失焦！
2. **所有 LED 1:1 实拍复刻永久铁律**：任何站台发车案内板、列车前面/侧面方向幕与车内双 LCD，开工前**必须主动搜索对应运营社、对应线路与车型的真实高清实拍照片**，并优先严格遵循已整理的全国运营社实拍规范手册 [docs/3d-research/jp-led-signage-reference.md](../../3d-research/jp-led-signage-reference.md)（覆盖 JR 东/西/海/北、关西四大私铁、名铁名古屋 4 色行灯、港未来线、函馆市电、东海道新干线 N700S 及 8 条高发翻车禁区），1:1 复刻顶栏、点阵色系、字号版式与真实行文习惯，并在运行时按当前区段/下一站动态驱动。
3. **站内 3D (`<StationExplorer />`) ↔ 实景 3D 站台原生双向联动**：所有 `S-Tier 0` 枢纽进入 `<StationExplorer />` 默认以 `全部楼层` 展示完整立体结构（严禁默认锁单层或残留测试横幅按钮），并支持点击站台/番线直接跳转到对应实景 3D 站台。

---

## 7. `P3.5-3D-V3` 7/7 封板合入就绪通报（2026-12-24）

- **`P3.5-3D-V3-W3` 已于 `1f3f7ecfcc6cf110584f74cf0aa29d4d40d1d740` 验收合入 `integration/phase-3.5-3d`**（`7/7` 全绿，独立视觉审计 56/56 `PASS` 零 P0/P1，入口 `185.8 KiB gzip < 200 KiB`，全仓 26 包 2,142 单测 + 37/37 E2E + 大阪/札幌实编验证全过）。
- **供 `P4-Coord` 整体合流后的 4 项非阻塞架构延续备忘**（承接 [p35-3dv3-exit.md](../reports/p35-3dv3-exit.md) §4）：
  1. `packages/station-3d` 全屏模式可顺手透出「进入该站台 3D 实景」原生按钮（当前常规模式与移动端均已就绪）；
  2. `packages/city-3d-compiler` 的 `http-fetcher.ts` 跳转解析请求建议增加重试，避免大规模城市编译偶发断网；
  3. 外部瓦片包托管（Cloudflare R2）上线前须配置 `Access-Control-Allow-Origin`（运行时已通过 `VITE_SENKIRO_PACK_BASE_URL` 跨端口 53/53 瓦片实测）；
  4. 新建站台/车系均已具备 `world-3d-renderer` 的晴空/蓝调调色板、半光花岗岩 SSR、彩色乘车贴花、`clearcoat` 金属漆与高档位可选运动模糊，以及 `world-3d-runtime` 的 1:1 真实 LED/発車標框架。

---

## 8. 2026-12-24 终审事实核查增补 & 全日本 `駅名標` / 站内导视系统 1:1 宪法（需 `P4-Coord` 同步并自查返工）

Morii 实机亲审 `V3-W3` 后，已由 `P3.5-3D-Coord` 完成 Wikimedia Commons 一手实拍核验并更新/新增两份全局规范文档，Phase 4 全部进行中与后续城市/车系任务**必须对照自查，凡不符合者须立刻返工**：

1. **新增《全日本主要铁道运营社 `駅名標` 与站内导视系统 1:1 实拍复刻规范手册》**：[docs/3d-research/jp-station-signage-reference.md](../../3d-research/jp-station-signage-reference.md)
   - 覆盖 JR 东日本（4 国语 LED 背光 `駅名標` + GK-Graphics 亮黄具体出口块 & 白底彩色线标换乘牌）、JR 西日本（白/黑底 + `[O][A][S][R]`）、JR 东海（すみ丸ゴシック + 橙带）、JR 北海道（大号平假名 + 萌黄）、京阪（优雅红紫+金）、阪急（栗色+丸哥特）、南海（蓝+橙）、近铁、名铁（猩红+4–5 色排队行灯）、东京地铁/港未来线。
2. **更新《全日本主要铁道运营社 発車標与列车方向幕 1:1 实拍复刻规范手册》**：[docs/3d-research/jp-led-signage-reference.md](../../3d-research/jp-led-signage-reference.md)
   - **ATOS 英文实拍红线**：严禁臆造 `"Now stopping"` 或孤立 `"停車致します。"`！接近用 `電車がまいります` / `Train Approaching`，停车中保持正常班次或现代 LCD `停車中 / Now Boarding`；
   - **E235 系灯组与前面 `方面` 实拍红线**：前照灯与尾灯为**左右并排（2×2 圆形白灯 + 纵向通高竖条红尾灯）**，绝非上下横排（注意 E235-1000 等同类家族车亦须核对实车灯组！）；E235-000 前面 `Bound for / 方面` 为**浅黄绿/山手绿色**；
3. **几何/渲染/交互架构红线（将随 `V3-W4` 合入后继承给 Phase 4）**：
   - 曲线站台必须连续扫掠地坪/外墙/边沿/黄盲道，严禁折线拼接刚性直块导致错位、断黄线与边缘闪烁；
   - `ssr-pass.ts` 已立项修复前景遮挡与 `streak` 深度防鬼影；
   - 3D 实景切入 `<StationExplorer />` 统一**默认全屏** + 平滑过渡动画 + 全屏态保留原生「进入该站台 3D 实景」返场按钮，站台楼梯采用两级微提示防误触发。
