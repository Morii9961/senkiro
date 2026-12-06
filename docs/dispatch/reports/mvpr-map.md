# Dispatch Report — P3.5-W1-S1 · Atlas 地理底图、线路与选站（mvpr-map）

- **Status**: `PAUSED_QUOTA`（Claude 窗口交接给 Gemini 4 Neon 续做）
- **Branch**: `feat/mvpr-map`
- **Base Commit**: `a471ffe7352ff64664e348b0a02742cd4fa27baf`（总控署名勘误后的放行点，与原 `626cc85` 同树 `a404530f`）
- **Head Commit**: 本报告所在提交，以 `git rev-parse feat/mvpr-map` 为准。上一个绿灯里程碑 `72290bc2dc96ab51d3a82e52d75df44f688e53ee`
- **Model Used**: Claude Opus 5.5（2026-12-05 至 12-06）；接手：Gemini 4 Neon

## 0. 开工基线

| 项 | 结果 |
| --- | --- |
| 路径 / 分支 | `E:\Workteree\SENKIRO\mvpr-map` / `feat/mvpr-map`，已在 `git worktree list` 注册 |
| 开工 HEAD | `626cc85`，工作区干净。总控 2026-12-05 署名改写后，分支重指到同树的 `a471ffe`，本单提交均在其上 |
| 放行条件 | W0-S1 `feat/mvpr-facts`、W0-S2 `feat/mvpr-references` 均为集成线祖先（`merge-base --is-ancestor` 退出 0） |

## 1. Owned Paths Check

`git diff --name-only a471ffe...HEAD`（本提交后），全部在 ownedPaths 内：`YES`

- `apps/web/src/features/atlas/atlas-pick.ts`
- `apps/web/tests/atlas-pick.test.ts`
- `apps/web/tests/mvpr-map/capture.mjs`
- `docs/dispatch/reports/mvpr-map.md`
- `packages/data-kansai/src/kansai/generated/kansai-segments-{1,2,3,4}.ts`
- `packages/data-kansai/tests/mvpr-atlas-continuity.test.ts`
- `packages/data-kansai/tiles/kansai-rail.pmtiles`
- `packages/data-pipeline/src/ksj-reader.ts`
- `packages/data-pipeline/tests/platform-join.test.ts`

## 2. Milestones

- [x] **S0 定位（已完成）**
  - 图 1 断线主因不在瓦片：`extractLineTopologyFromKsj` 只取 KSJ `RailroadSection`，车站站台折线（`Station` 要素）不属于任何区段，所以每条线在站台两端各断一截。实测 844 处同线接合全部断开，181 处 20–50 m、490 处 50–100 m、171 处 100–200 m、2 处 200–400 m。站点圆点只能遮住低缩放下的短缺口，名称隐藏的 rank 3 站处完全露出（如西大橋、動物園前）。
  - 分类：源几何没有缺口，属于我方抽取丢段；瓦片 `geojson-vt` 参数为 `buffer 64 / tolerance 3 / extent 4096`，跨边界正常；未发现有意表示的终点被误接。
  - 端点追踪：`packages/data-kansai/tests/mvpr-atlas-continuity.test.ts` 取一条真实御堂筋线区段，读 z13 `x=7178/7179` 两块瓦片，断言西侧要素画到 `x ≥ 4096`、东侧画到 `x ≤ 0`，两侧缓冲重叠。
  - 立交无换乘反例：阪神本线 × JR 大阪环状线 `[135.4816, 34.69414]`，400 m 内无站，两线不共站、不共段，相关换乘都在 1 km 外。
  - 点选：`AtlasMapView` 只取 `ATLAS_CLICK_LAYERS` 顺序中的第一个要素。改前实拍在东京 Metro 九段下坐标点击，URL 得到 `station=sk:station:kanto:toei-003657`，复现图 7；点击上述交叉点得到 `line=…jr-west-loop`，没有选择项。
- [x] **S1-a 连续轨道（已完成）**：区段几何沿站台走到中间顶点（与站点坐标所取顶点相同），两侧区段共点。重建后关西 841/844 处为 0 m，剩 3 处来自 300 m 回退吸附（阪急今津线 `hankyu-ksj-006852` 82 m、京阪本线 `keihan-ksj-006245` 35 m、JR 阪和线 `jr-west-ksj-007773` 33 m），已写入测试白名单，未补虚构连接。关东预览原本就连续（458/460 为 0 m，余下 2/4 m）。车站、换乘、元数据未变，只有区段几何与 `kansai-rail.pmtiles`（2,012,576 → 2,033,187 字节）变化。
- [x] **S3-a 拾取判定（纯函数完成，未接线）**：`resolveHits()` 收集指针下全部站、复合体、线。`MEMBER_ZOOM = 15` 以下同一复合体成员折成一个复合体；15 及以上逐站选，同坐标多社返回选择列表（复合体在前）；不同复合体从不合并；只有线时返回 `crossing` 线路选择。`apps/web/tests/atlas-pick.test.ts` 覆盖九段下同点两社、神保町/九段下不合并、交叉无站。
- [x] 拍摄工装 `apps/web/tests/mvpr-map/capture.mjs` 和改前图：12 个机位 × 深浅 = 24 张 + `observations-before.json`，位于 git 忽略的 `apps/web/playwright-report/mvpr-map/before/`。三个接缝机位按瓦片角取中心：z11 `[135.52734, 34.74161]`、z13 `[135.4834, 34.66936]`、z14.6 `[135.50537, 34.66936]`，瓦片号写在 JSON 中。
- [ ] S1-b 沿线名称
- [ ] S2 自托管 OSM 低对比底图
- [ ] S3-b 地图接线、候选列表、复合体总览、成员下钻、事实落地、Route/Exit 交接样例
- [ ] S4 改后逐机位实拍
- [ ] S5 两次同源重建比对、全量检查、交接样例

## 3. Verification Results（均为实际运行）

| 命令（PowerShell，工作树根目录） | 退出码 | 摘要 |
| --- | --- | --- |
| `$env:SENKIRO_RAW_DIR='E:\SENKIRO\labs\a-tokyo-atlas-fare\data\raw'; pnpm --filter @senkiro/data-kansai run data:build`（改前） | 0 | 约 4 s；`git status` 无差异，基线可同源重建 |
| 同上（改后） | 0 | kansai 878 站 / 908 段；仅 4 个区段文件与 kansai-rail.pmtiles 变化 |
| `pnpm --filter @senkiro/data-kansai --filter @senkiro/data-pipeline test` | 0 | data-kansai 10 文件 76 项；data-pipeline 4 文件 12 项 |
| `pnpm --filter @senkiro/data-pipeline --filter @senkiro/data-kansai typecheck` / `check` | 0 / 0 | |
| `pnpm -r --workspace-concurrency=4 test` | 1 | 除 Web 外全部通过。Web 185/186：`route-results.test.tsx` 一项在并发下超时。单独重跑该文件 13/13 通过，与本单无关，但未在全量并发下复跑 |
| `pnpm --filter @senkiro/web exec vitest run tests/atlas-pick.test.ts tests/atlas.test.tsx` | 0 | 2 文件 38 项 |
| `pnpm --filter @senkiro/web typecheck` / `check` | 0 / 0 | biome 对 capture.mjs 需格式化两遍才稳定 |
| `node apps/web/tests/mvpr-map/capture.mjs`（`SENKIRO_MAP_ROUND=before`，预览端口 27461） | 0 | 95 s，RTX 4080 Laptop（ANGLE），24 张，pageError 0 |

**未测**：改后两次重建的哈希比对；Web 生产构建与 E2E；改后实拍；窄屏/键盘交互；Firefox/WebKit。

## 4. Contract Requests

暂无。可能出现两项，遇到时写在这里并停下等总控：

1. **底图服务**：`apps/web/vite/senkiro-tiles.ts`（不在写区）只服务三个固定文件名。先试在 `AtlasMapView.tsx` 用 `import url from '@senkiro/data-kansai/tiles/<name>.pmtiles?url'` 让 Vite 作为同源静态资源发出（包已导出 `./tiles/*.pmtiles`），并实测 `vite preview` 与 dev 对 `Range` 返回 206。若不支持，申请总控把底图文件名加入 `TILE_ARCHIVES`。
2. 多站号仍按 W1 共用边界在 Map 内维护「站 ID + 线 ID + 运营商」展示映射，不申请共享 `stationCodes[]`。

## 5. Open-Source & Honesty Self-Check

- [x] 未提交密钥、`.env`、`data/raw/` 或 OSM PBF
- [x] 未编造站点、票价或时刻；残留缺口按实际距离登记，未补连接
- [x] 无合成数据；改前截图与 PBF 均在仓库外或 git 忽略目录

## 6. 署名勘误

规程 2026-12-05 起按实际贡献署名。`72290bc` 由 Claude 独立完成，原提交 `c16e125` 误加了 Gemini 共同作者行；未推送，已在本地改为只署 Claude（树不变）。本提交同样只署 Claude。

## 7. Resume Instructions（给 Gemini 4 Neon）

### 7.1 环境

- 原始数据：KSJ 用 `SENKIRO_RAW_DIR=E:\SENKIRO\labs\a-tokyo-atlas-fare\data\raw`，只读，不改 labs。
- OSM extract 已下载到仓库外 `E:\Workteree\SENKIRO-raw\osm\`：`kansai-latest.osm.pbf` 356,943,109 B（Last-Modified 2026-12-05 00:31:52 GMT）、`kanto-latest.osm.pbf` 528,969,714 B（2026-12-04 23:58:18 GMT），同目录有 Geofabrik `.md5`。先核 MD5 并写进报告。
- 本机没有 osmium、pyosmium、tippecanoe。按项目「纯 TypeScript MVT/PMTiles」惯例，在 `packages/data-pipeline/src/` 写 PBF 读取（BlobHeader/Blob zlib、PrimitiveBlock、DenseNodes、Way），不加依赖。建议两遍扫描：第一遍收集目标 way 的节点 ID，排序去重存 `Float64Array`；第二遍二分查找取坐标。
- 预览：`apps\web` 下 `pnpm exec vite build` 后 `pnpm exec vite preview --host 127.0.0.1 --port 27461 --strictPort`（后台）。上个预览进程已退出（exit 4），需重启；端口被占就换端口，用 `SENKIRO_MAP_BASE` 告诉拍摄脚本。
- Playwright 只在 PowerShell 跑。Windows 上用 Python 文本模式改文件会把 LF 变 CRLF，biome 会报错；改完检查行尾。

### 7.2 按顺序续做

1. **S3-b 接线**（最影响验收）：
   - `AtlasMapView.tsx` 的 click：把 `queryRenderedFeatures` 结果全部交给 `resolveHits`（`complexOf` 取 `index.stations.get(id)?.stationComplexId`）。`pick` 直接更新 URL；`choose` 交给 `AtlasMapLayer` 显示候选列表，元素带 `data-atlas-candidates`，每项 `data-candidate-id` / `data-candidate-kind`（拍摄脚本已按这两个属性读取）。Esc 或「取消」只关列表，不改 URL，这就是取消选取样例。
   - 键盘：画布获得焦点时 Enter 拾取视图中心（显示中心准星），候选列表可 Tab 遍历。窄屏下候选列表放底部，触控目标至少 44 px。
   - 复合体总览：新增复合体名称图层，名称下方列去重运营商的短名文字，前置运营商 `brandColor` 色块 `■`。官方标志全部是「仅参考」或「需申请」（`docs/mvp-revision-data/references/official-assets.md`），只能用文字，东京 Metro 首版也用文字回退。z < 15 隐藏多成员复合体成员的站名（推广现有 `HUB_MEMBER_LABEL_MINZOOM` 规则），z ≥ 15 显示。
   - 下钻与返回：从复合体详情进入成员时在 `atlas-store` 记父复合体，「返回」回到该复合体而不是清空。选中目标已在视口内时不移动镜头，保证往返后站与镜位一致。
   - 事实落地，以 `docs/mvp-revision-data/facts/{complexes,tennoji}.md` 为准，每条带命题 ID：
     - 线路级站号展示映射新建于 `apps/web/src/features/atlas/`：九段下 Metro T07（东西线）/ Z06（半藏门线），都营 S-05；神保町 Metro Z07，都营 I-10 / S-06；饭田桥 Metro T06 / Y13 / N10，都营 E-06；难波 Metro M20 / Y15 / S16，近铁 A01，阪神 HS 41（仓库写 HS-41），JR难波 JR-Q17；JR 天王寺 JR-O01 / JR-Q20 / JR-R20。线路 ID 已核实存在，例如 `sk:line:kanto:tokyo-metro-tozai`、`sk:line:kanto:toei-mita`、`sk:line:kansai:jr-west-loop`。
     - 关东三条换乘现为 `gateType: 'unknown'`，备注写明「空間近接（≤350m）と同一駅名から自動検出」，即凭距离生成。在 `scripts/build-kanto-preview.ts` 加核实覆盖：`tokyo-metro-003650--toei-003657` → `in_gate`（K-C02，共用闸机 2020-03-14 启用），`tokyo-metro-003652--toei-003660` → `out_of_gate`（J-C），`tokyo-metro-iidabashi--toei-iidabashi` → `out_of_gate`（I-C）。步时、无台阶仍为 `null`。JR 东日本饭田桥与南海难波没有库内 ID，只展示外部证据，不新建实体。
     - 站卡分开显示所属线路、停靠服务、运营公司、预览覆盖。天王寺服务只列 tennoji.md 中有日期证据的 T-S 行并标明日期；没有证据的写「未收录」，不得从线路推断。
   - Route 候选：新建纯模块，输入 pick，输出 `{type:'station', stationId, operatorId, lineIds, codes}` 或 `{type:'complex', complexId, members[], needsMember}`；线路不能作为端点。在 `apps/web/tests/mvpr-map/` 放三个 JSON 样例给 W1-S2 / W2：单站（建议 `sk:station:kansai:jr-west-tennoji`）、复合体（`sk:complex:kansai:osaka-namba`，含 A01 与 HS 41 两个成员）、取消。附 URL 往返回归测试。不改 Route 规划器和共享外壳；正式回调接线归 Exit。
   - 改前图里署名控件默认展开，盖住约三分之一地图（`AttributionControl({compact:true})`）。改为默认收起，并保留可展开的 OSM 署名。
2. **S1-b 沿线名称**：在瓦片构建中按线把相邻区段拼成连续折线，作为新图层 `rail_line_labels`，用 `symbol-placement: line` 标注线名，加 `line_code` 前缀作窄处回退，依靠碰撞避让；点线查询入口保留。
3. **S2 底图**：只取岸线、`waterway=river/canal`、闭合 `natural=water`、`highway=motorway/trunk/primary`（secondary 只在 z ≥ 12）和 `place=city/town/suburb` 名称，范围用关西 `KANSAI_BBOX` 与关东预览框 `[138.8, 35.0, 140.2, 36.1]`。输出独立的 `packages/data-kansai/tiles/*-basemap.odbl.pmtiles`，与 AGPL 铁道数据分开，署名「© OpenStreetMap contributors」，按 ODbL 发布。构建脚本放 `packages/data-kansai/scripts/*basemap*`，源码放 `src/basemap/**`。登记来源、日期、裁切、过滤、输入校验值、重建命令和许可。样式放在铁道图层之下，低对比，沿用和纸/石墨色阶。底图源的错误不得把地图状态切成 `error`。测三种情况：在线；断开公网但本机同源可达；底图文件缺失。报告前后首屏的瓦片请求数和传输量（拍摄 JSON 已记录 `.pmtiles` 请求）。
4. **S4**：`$env:SENKIRO_MAP_ROUND='after'; node apps/web/tests/mvpr-map/capture.mjs`。逐张打开对照 before，查缺口、文字遮挡、触控误选、低对比、OSM 署名；有问题保留原图、同机位复拍。
5. **S5**：`data:build` 连跑两次，比较三个（或加底图后五个）pmtiles 的 SHA-256；跑受影响包 check/typecheck/test/build、`pnpm --filter @senkiro/web test:e2e`（端口冲突时设 `SENKIRO_E2E_PORT`）。报告改为 `READY_FOR_MERGE`，列出完整 HEAD、命令和退出码、已测与未测。

### 7.3 已知风险

- 区段几何变长会影响依赖几何长度的地方。目前全量单测未见回归，E2E 未跑。
- `AtlasMapView` 的 `ATLAS_CLICK_LAYERS` 被现有测试引用；改拾取时保留导出或同步更新 `apps/web/tests/atlas.test.tsx`。

## 8. Gemini 4 Neon 启动词

```text
你接手 SENKIRO Phase 3.5 的 P3.5-W1-S1「Atlas 地理底图、线路与选站」。原 Claude 窗口额度暂停，已交接。请用简体中文。
工作树 E:\Workteree\SENKIRO\mvpr-map，分支 feat/mvpr-map，集成目标 integration/phase-3.5，放行起点 a471ffe7352ff64664e348b0a02742cd4fa27baf。
第一步：git status --short 必须干净；git log --oneline -3 应看到交接提交与 72290bc；不干净或不符就停下写 BLOCKED。
第二步，读完再动手：
1. 本工作树 docs/dispatch/reports/mvpr-map.md，尤其第 7 节恢复指令。这是你的直接任务书。
2. 集成树 E:\SENKIRO\worktrees\integration-phase-3.5 下的最新版 docs/dispatch/phase-3.5/p3.5-w1-s1-map.md（ownedPaths、S0–S5、验收机位）、同目录 README.md、docs/dispatch/HANDOFF_PROTOCOL.md（第 5 条署名规则已改）、docs/dispatch/mvp-revision/{original.md,sources.md}。
3. 本工作树 docs/mvp-revision-data/facts/{README,complexes,tennoji}.md 与 references/official-assets.md。
16 张原图在 E:\Workteree\SENKIRO-evidence\2026-12-04\originals，只读对照。
已完成：S0 定位；站台丢段导致的断线已修（841/844 接合 0 m）；拾取判定纯函数 resolveHits 及测试；拍摄工装和 24 张改前图。
未完成：按报告 7.2 顺序做 S3-b 接线与复合体交互、S1-b 沿线名称、S2 自托管 OSM 底图（PBF 已在 E:\Workteree\SENKIRO-raw\osm）、S4 改后实拍、S5 重建比对与全量验证。
边界：只改 ownedPaths；跨区需求写报告 Contract Requests 并停下。不改规划器、共享外壳、apps/web/vite/**、i18n 目录。距离不能成为换乘依据；未核实写 null；官方标志未获授权一律用文字。
提交：每个里程碑绿灯后本地提交，提交前核对实际差异。按 HANDOFF_PROTOCOL 第 5 条只署实际参与者：你实质参与的提交用你经核实的身份；无法确认就在报告说明，不猜填，也不要复制 Claude 或其他工具的署名行。
复杂页面按派单在 PowerShell 逐机位实拍桌面/窄屏和深浅主题，打开每张记录观察；有问题保留原图、同机位复拍。
五小时额度接近 95% 时停在干净提交点，报告写 PAUSED_QUOTA 和恢复指令。完成后更新 docs/dispatch/reports/mvpr-map.md，标题与回执标注 P3.5-W1-S1，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、已测与未测。合并和推送由总控负责。
```
