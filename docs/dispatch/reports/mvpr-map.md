# Dispatch Report — P3.5-W1-S1 · Atlas 地理底图、线路与选站（mvpr-map）

- **Status**: `READY_FOR_MERGE`
- **Dispatch ID**: `P3.5-W1-S1`
- **Branch**: `feat/mvpr-map`
- **Base Commit**: `a471ffe7352ff64664e348b0a02742cd4fa27baf`（总控署名勘误后的放行点）
- **Head Commit**: 本报告所在提交，以 `git rev-parse feat/mvpr-map` 为准（代码最新绿灯提交 `3dfad09e1ec8dbd230e1bd344c153e349c5bd774`）
- **Model Used**: Claude Opus 5.5（`72290bc`、`b269b8b`，S0 / S1-a / S3-a / 改前实拍）；Gemini 4 Neon（`67e123a` 至本报告，续做 S3-b / S1-b / S2 / S4 / S5）

## 0. 开工与接续基线

| 项 | 结果 |
| --- | --- |
| 路径 / 分支 | `E:\Workteree\SENKIRO\mvpr-map` / `feat/mvpr-map`，目标集成线 `integration/phase-3.5` |
| 放行起点 | `a471ffe7352ff64664e348b0a02742cd4fa27baf`（W0-S1、W0-S2 均已合入） |
| 接续基线 | Claude 窗口交接提交 `b269b8b790930a7f1e6bf19af4f639f4eeae5139`（前序 `72290bc2dc96ab51d3a82e52d75df44f688e53ee`），接手时 `git status --short` 干净 |
| 提交署名规范 | 严格遵守集成树 `HANDOFF_PROTOCOL.md` 第 5 条：保留 Claude 前两笔提交原状，不修改、不复制 Claude 署名；Gemini 4 Neon 实质参与的提交仅署 `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>` |

## 1. Owned Paths Check

`git diff --name-only a471ffe7352ff64664e348b0a02742cd4fa27baf...HEAD` 全部位于 `ownedPaths` 内：`YES`（`git diff --check` 退出码 `0`）

- `apps/web/src/features/atlas/AtlasCandidateList.tsx`
- `apps/web/src/features/atlas/AtlasEncyclopedia.tsx`
- `apps/web/src/features/atlas/AtlasMapLayer.tsx`
- `apps/web/src/features/atlas/AtlasMapView.tsx`
- `apps/web/src/features/atlas/atlas-facts.ts`
- `apps/web/src/features/atlas/atlas-geojson.ts`
- `apps/web/src/features/atlas/atlas-index.ts`
- `apps/web/src/features/atlas/atlas-messages.ts`
- `apps/web/src/features/atlas/atlas-pick.ts`
- `apps/web/src/features/atlas/atlas-route-candidate.ts`
- `apps/web/src/features/atlas/atlas-store.ts`
- `apps/web/src/features/atlas/atlas-style.ts`
- `apps/web/src/features/atlas/atlas.module.css`
- `apps/web/tests/atlas-encyclopedia.test.tsx`
- `apps/web/tests/atlas-pick.test.ts`
- `apps/web/tests/atlas-real-data.test.ts`
- `apps/web/tests/atlas.test.tsx`
- `apps/web/tests/mvpr-map/capture.mjs`
- `apps/web/tests/mvpr-map/handoff-cancel.json`
- `apps/web/tests/mvpr-map/handoff-complex-namba.json`
- `apps/web/tests/mvpr-map/handoff-single-station.json`
- `apps/web/tests/mvpr-map/verify-basemap-resilience.mjs`
- `docs/dispatch/reports/mvpr-map.md`
- `packages/data-kansai/scripts/build-basemap.ts`
- `packages/data-kansai/scripts/build-kanto-preview.ts`
- `packages/data-kansai/src/basemap/index.ts`
- `packages/data-kansai/src/basemap/metadata.ts`
- `packages/data-kansai/src/kansai/generated/kansai-segments-{1,2,3,4}.ts`
- `packages/data-kansai/src/kanto-preview/generated/kanto-meta.ts`
- `packages/data-kansai/tests/mvpr-atlas-basemap.test.ts`
- `packages/data-kansai/tests/mvpr-atlas-continuity.test.ts`
- `packages/data-kansai/tiles/kansai-basemap.odbl.pmtiles`
- `packages/data-kansai/tiles/kansai-rail.pmtiles`
- `packages/data-kansai/tiles/kanto-basemap.odbl.pmtiles`
- `packages/data-kansai/tiles/kanto-rail.pmtiles`
- `packages/data-pipeline/src/index.ts`
- `packages/data-pipeline/src/ksj-reader.ts`
- `packages/data-pipeline/src/line-stitcher.ts`
- `packages/data-pipeline/src/mvt-encoder.ts`
- `packages/data-pipeline/src/osm-pbf-reader.ts`
- `packages/data-pipeline/src/pmtiles-writer.ts`
- `packages/data-pipeline/tests/line-stitcher.test.ts`
- `packages/data-pipeline/tests/osm-pbf.test.ts`
- `packages/data-pipeline/tests/platform-join.test.ts`

未触碰 `apps/web/vite/**`、`apps/web/src/i18n/**`、`apps/web/src/shell/**`、`apps/web/src/app/**`、`apps/web/src/features/route/**`、`packages/contracts/**` 或 `labs/**`。

## 2. Milestones Completed

- [x] **S0 定位（`72290bc`）**：确认断线主因是我方 KSJ 抽取未纳入 `Station` 站台折线导致 844 处接合断开（非瓦片裁剪问题，`geojson-vt` 保持 `buffer 64 / tolerance 3 / extent 4096`）；建立立交无换乘反例（阪神本线 × JR 大阪环状线 `[135.4816, 34.69414]`，400 m 内无站）及点选首要素问题复现。
- [x] **S1-a 连续轨道（`72290bc`）**：沿站台折线接合至中间顶点，关西 841/844 处为 `0 m`，残留 3 处真实回退（82 m / 35 m / 33 m）记入 `KNOWN_KANSAI_RESIDUALS` 白名单且未造假连接；关东 458/460 为 `0 m`（余 2/4 m）。
- [x] **S1-b 沿线名称（`7e51fca`）**：
  - 新增 `packages/data-pipeline/src/line-stitcher.ts`（`stitchLineSegments`）按线将相邻区段合并为连续折线，导出新图层 `rail_line_labels`（`minZoom: 10`）。
  - `atlas-style.ts` 新增 `sk-rail-line-label`（`symbol-placement: 'line'`，`z < 11.5` 优先显示 `line_code` 短前缀、`z >= 11.5` 显示完整线名并前缀 `line_code`），启用碰撞避让；保留 `sk-rail`、`sk-shinkansen` 无文字点线查询入口。
- [x] **S2 自托管 OSM 低对比矢量底图（`efb1daf`）**：
  - 在 `packages/data-pipeline/src/osm-pbf-reader.ts` 实现零依赖纯 TypeScript 两遍流式 PBF 读取器（`BlobHeader`/`Blob` zlib 解压、`PrimitiveBlock`、`DenseNodes`、`Way`、64 位节点 ID 二分查找、简化与闭合水域面积过滤），并在 `mvt-encoder.ts` / `pmtiles-writer.ts` 补齐 `Polygon` MVT 编码与去重保护。
  - 新增 `packages/data-kansai/scripts/build-basemap.ts` 与 `src/basemap/metadata.ts`，产出物理隔离的 ODbL 1.0 档案 `kansai-basemap.odbl.pmtiles`（12,155,300 B）与 `kanto-basemap.odbl.pmtiles`（8,354,421 B）。
  - `AtlasMapView.tsx` 通过 `?url` 懒加载接入（经 `vite preview` 与 `vite dev` 实测 `Range: bytes=0-126` 均直接返回 HTTP `206`），`sk-basemap` 样式置于铁道图层下方，沿用和纸/石墨低对比色阶，署名 `© OpenStreetMap contributors`。`map.on('error')` 对 `sk-basemap` 错误隔离降级（自动移除失效底图图层/源），不切换 `error` 状态、不中断铁道图。
- [x] **S3-a / S3-b 拾取接线、复合体总览、下钻、W0 事实落地与交接样例（`b269b8b`、`67e123a`、`af64923`、`3dfad09`）**：
  - `AtlasMapView.tsx` 接入 `resolveHits`（覆盖鼠标点击与画布聚焦后的键盘 `Enter` 中心拾取准星）；`zoom < 15` 时复杂区成员名称（`sk-station-label-r1/2/3`）隐藏、仅在总览显示复合体名称及带运营商 `brandColor` `■` 色块的去重短名文字（严格按 `official-assets.md` 全文使用文字回退，未擅用官方图徽）；`zoom >= 15` 逐站展示成员名称与站号；孤立偏远成员点在无复合体/无重叠命中时仍可直接点选，保证既有阶段 3 验收兼容性。
  - `AtlasCandidateList.tsx`（通过 portal 渲染并支持桌面右下方位与 `<=767px` 窄屏底部停靠、`>=44px` 触控按钮、`Tab`/方向键/`Enter` 选取、`Esc` 或「取消选择」不改 URL 退出）。
  - `atlas-store.ts` 与 `AtlasEncyclopedia.tsx` 实现复合体 → 成员下钻记录 `parentComplexId` 并在「返回 {复合体}」恢复复合体详情，视口内且 `zoom >= 13` 时不重移镜头以保持镜位一致。
  - `AttributionControl({ compact: true })` 移至 `top-right`（窄屏避开顶部栏），默认收起，避免遮挡地图与左侧详情栏/底部状态栏。
  - 事实台账落地：
    - `packages/data-kansai/scripts/build-kanto-preview.ts` 核实覆盖 3 条关东换乘 `gateType`（九段下 `in_gate`、神保町 `out_of_gate`、饭田桥 `out_of_gate`），`walkingMinutes` 与 `stepFree` 保持 `null`。
    - `apps/web/src/features/atlas/atlas-facts.ts` 落地线路级站号（九段下 `T07`/`Z06`/`S-05`、神保町 `Z07`/`I-10`/`S-06`、饭田桥 `T06`/`Y13`/`N10`/`E-06`、难波 `M20`/`Y15`/`S16`/`A01`/`HS 41`/`JR-Q17`、天王寺 `JR-O01`/`JR-Q20`/`JR-R20`/`M23`/`T27`/`F01`）与检索索引、`S16` 跨社区分（`N-X02`）、天王寺 `2026-12-04` 排定停靠服务 `T-S01`–`T-S10` 与 `T-U01`  disclosure（其余站点诚实显示「未收录」），以及外部换乘参照 `I-C03`（JR 饭田桥）、`N-C05`（南海难波）、`T-C03`（阪堺天王寺駅前，`stationId: null`）。
  - Route / Exit 交接契约：新增 `atlas-route-candidate.ts`（`toRouteCandidate`、`cancelRouteSelection`、`pickToSearchPatch`、`searchToPick`），并在 `apps/web/tests/mvpr-map/` 交付 3 份样例 `handoff-single-station.json`、`handoff-complex-namba.json`、`handoff-cancel.json`。
- [x] **S4 改后逐机位实拍与目检（`af64923`）**：
  - 对 12 个基线机位 + `06b-tennoji-services` 共 26 张（`after/`）及针对 4 处遮挡修复后的 18 张复拍（`after-r2/`）由独立只读视觉审查子代理逐张比对 `before/` 与 `originals/`。确认 `after-r2/` `NO_DEFECTS`。
- [x] **S5 同源两次重建比对与全量检查（`3dfad09` 后实测）**：5 个 `.pmtiles` 两次重建 SHA-256 100% 一致；受影响三包 `check` / `typecheck` / `test` / `build` 全过；`test:e2e` 141/143 首跑通过 + WebKit `in-station hubs` 3/3 复跑通过。

## 3. OSM 底图来源与加工台账（S2）

| 项 | 值 |
| --- | --- |
| 下载源 | Geofabrik Japan Regional Extracts (`https://download.geofabrik.de/asia/japan/index.html`) |
| 本地输入路径 | `E:\Workteree\SENKIRO-raw\osm\`（受 `SENKIRO_OSM_DIR` 环境变量控制，未入库） |
| 关西输入文件 | `kansai-latest.osm.pbf` · 356,943,109 B · Last-Modified `2026-12-05T00:31:52Z` · MD5 `1ca9635a22523488f4a0ab919cf0486e`（实测一致） |
| 关东输入文件 | `kanto-latest.osm.pbf` · 528,969,714 B · Last-Modified `2026-12-04T23:58:18Z` · MD5 `0e7959de7ef855a3390fc9fa6fe642ca`（实测一致） |
| 裁切范围 | 关西 `KANSAI_BBOX = [134.7, 34.1, 136.3, 35.4]`；关东 `[138.8, 35.0, 140.2, 36.1]`（外扩 0.05° 保留跨界线完整性） |
| 标签过滤条件 | `coastline` (`natural=coastline`, z6–14)；`waterways` (`waterway=river` z9–14, `canal` z11–14, `area!=yes`)；`water_polygons` (闭合 `natural=water`/`waterway=riverbank`, 面积 `>= 2000 m²`, z8–14)；`roads` (`motorway`/`trunk` z7–14, `primary` z9–14, `secondary` 仅 `z >= 12`)；`places` (`city` z6–14, `town` z9–14, `suburb` z11–14) |
| 重建命令 | `$env:SENKIRO_OSM_DIR='E:\Workteree\SENKIRO-raw\osm'; node packages/data-kansai/scripts/build-basemap.ts` |
| 输出数据包与许可 | `packages/data-kansai/tiles/{kansai,kanto}-basemap.odbl.pmtiles`（z6–14, MVT gzip），许可 `ODbL 1.0`，署名 `© OpenStreetMap contributors`，与 AGPL 铁道瓦片物理隔离 |

## 4. 改前 vs 改后实测对照（瓦片请求、网络降级、交互与视觉）

### 4.1 `.pmtiles` 首屏/机位请求数与传输体积

| 机位（`1440×900` / `390×844`） | 改前 Rail（请求数 / Bytes） | 改后 Rail（请求数 / Bytes） | 改后 OSM 底图（请求数 / Bytes） |
| --- | --- | --- | --- |
| `01-osaka-z11-seam` | 15 / 88,590 B | 15 / 99,422 B | 16 / 961,912 B |
| `02-osaka-z13-seam` | 15 / 76,005 B | 15 / 82,200 B | 17 / 754,548 B |
| `03-namba-z14.6-seam` | 11 / 62,183 B | 11 / 64,837 B | 13 / 716,784 B |
| `04-namba-overview-z14` | 18 / 72,962 B | 18 / 78,001 B | 21 / 733,977 B |
| `07-kudanshita-click` | 12 / 59,784 B | 12 / 71,504 B | 13 / 462,407 B |
| `11-phone-osaka-labels` | 10 / 61,915 B | 10 / 67,112 B | 13 / 191,127 B |
| `12-phone-kudanshita-tap` | 6 / 45,145 B | 6 / 46,626 B | 11 / 544,011 B |

> 注：同一视口按 `pmtiles` 范围请求（`206 Partial Content`），`rail` 仅增 `rail_line_labels` 与复合体运营商属性约 3–12 KB；底图仅在对应区域激活时按需读取 191–962 KB。

### 4.2 底图三种网络情况与交互验证（`verify-basemap-resilience.mjs`）

| 测试场景 | 结果（`3dfad09` 后复测） |
| --- | --- |
| 在线（`online`） | `status="ready"`，`hasBasemapSource=true`，`railRendered=165`，`basemapWaterRendered=102`，`basemapRoadRendered=932`，`pageErrors=[]` |
| 断开公网、本机同源可达（`same-origin-only`） | 拦截所有非同源请求后 `status="ready"`，`hasBasemapSource=true`，`railRendered=165`，`basemapWaterRendered=102`，`basemapRoadRendered=932`，`pageErrors=[]` |
| 底图资源缺失 404（`missing-basemap`） | 拦截 `basemap.odbl*.pmtiles` 返回 404 后自动移除失效底图源，地图保持 `status="ready"`，`railRendered=165`，`pageErrors=[]` |
| `vite preview` & `vite dev` Range 206 | 实测 `Range: bytes=0-126` 在 `vite preview` 与 `vite dev` 均返回 `206`（`Content-Range: bytes 0-126/12155300`、`Accept-Ranges: bytes`），无需修改 `apps/web/vite/senkiro-tiles.ts` |
| 键盘九段下拾取 + Esc 取消 | `canvas` 聚焦按 `Enter` 弹出 3 个候选（复合体 + 都营 `S-05` + Metro `T07/Z06`）；按 `Esc` 关闭列表且 URL 保持 `?module=atlas&region=kanto&lang=zh-CN&theme=light` 不变；再选都营跳转 `?region=kanto&station=sk%3Astation%3Akanto%3Atoei-003657&theme=light` |
| 难波复合体下钻往返 | z14 打开 `osaka-namba` 时镜位 `[135.5005, 34.6655] @ z14`，点击近铁大阪难波成员后点击「返回 大阪难波·难波」，镜位严格保持 `[135.5005, 34.6655] @ z14` 不跳变 |

### 4.3 逐机位视觉目检记录（`after/` 26 张 + `after-r2/` 18 张复拍）

- **初拍（`after/`，26 张）**：确认全部 12 机位及 `06b-tennoji-services` 跨瓦片边界（z11 / z13 / z14.6）轨道连续无断线、沿线线名可读、OSM 水系/路网/地名和纸与石墨低对比层次清晰、z15 下隐藏成员标签且显示复合体名称与 `■` 运营商文字、z15 上展开成员与站号、立交反例（`10`）仅提示线路选择不生换乘。同时目检暴露 4 处 UI 遮挡：1）左侧 Atlas 详情栏打开时盖住左下 `ⓘ` 署名按钮；2）桌面候选/立交卡片压住右下角 PMTiles 状态胶囊；3）手机端 `390×844` 状态胶囊与左下 `ⓘ` 重叠；4）手机端底部 HUB 快捷卡盖住候选列表后半。
- **修复与复拍（`after-r2/`，18 张，保留原 `after/` 归档）**：将 `AttributionControl` 迁至 `top-right`（手机端避开顶部栏）、将 `AtlasCandidateList` 通过 `createPortal` 置于独立浮层并抬高桌面端 `bottom: 5.75rem`（避开状态胶囊）、手机端全宽底部抽屉置顶。复拍全部 9 个受影响场景（深浅 18 张），只读审查子代理逐张确认 **4 处重叠全部消除（`NO_DEFECTS`）**。

## 5. 待查字段变化台账（旧值 → 新值 → 出处 → 未解原因）

| 字段 / 命题 | 旧值 | 新值 | 原文出处 | 未解原因 |
| --- | --- | --- | --- | --- |
| `sk:interchange:kanto:tokyo-metro-003650--toei-003657` `gateType` | `unknown` | `in_gate` | [complexes.md](../mvp-revision-data/facts/complexes.md) `K-C02`（2020-03-14 启用共用闸机） | — |
| `sk:interchange:kanto:tokyo-metro-003652--toei-003660` `gateType` | `unknown` | `out_of_gate` | [complexes.md](../mvp-revision-data/facts/complexes.md) `J-C01/02` | — |
| `sk:interchange:kanto:tokyo-metro-iidabashi--toei-iidabashi` `gateType` | `unknown` | `out_of_gate` | [complexes.md](../mvp-revision-data/facts/complexes.md) `I-C01/02` | — |
| 站号多值（九段下/神保町/饭田桥/难波/天王寺） | `Station.stationCode` 单值或 `null` | `atlas-facts.ts` 按 `stationId+lineId` 映射展示（保留原共享字段语义不变） | [complexes.md](../mvp-revision-data/facts/complexes.md)、[tennoji.md](../mvp-revision-data/facts/tennoji.md) | 共享 `stationCodes[]` 属公共契约，未跨区改动 |
| 换乘 `walkingMinutes` / `stepFree` | `null` | 保持 `null` | [README.md](../mvp-revision-data/facts/README.md) `U03`、`U04` | 缺无方向站对上逐线路对的完整官方步时与全程无台阶实证 |
| 外部接续点 `I-C03` / `N-C05` / `T-C03` | 库内无记录 | 作为外部证据展示（`stationId: null`） | `complexes.md`、`tennoji.md`、`README.md` `U11` | 需总控核定新增站实体 ID 后纳入正式图谱 |
| 天王寺停靠服务 `T-S01`–`T-S10` & 新快速 `T-U01` | 无服务列表 | 展示 2026-12-04 排定样例 10 行，新快速显式标 `T-U01` 未核实（`null`）；他站显示「未收录」 | [tennoji.md](../mvp-revision-data/facts/tennoji.md) | 当日实绩、编组与他站时刻表待 W1-S2 / W1-S3 补充 |

## 6. 两次同源重建 SHA-256 比对（S5）

| 产物文件 | 大小 (Bytes) | Run 1 SHA-256 | Run 2 SHA-256 | 一致 |
| --- | ---: | --- | --- | --- |
| `kansai-rail.pmtiles` | 2,418,343 | `C486533F9DF6BDAD8D39967C9985C2E1E3E4B95A7908341E296CF67529C72589` | `C486533F9DF6BDAD8D39967C9985C2E1E3E4B95A7908341E296CF67529C72589` | YES |
| `kanto-rail.pmtiles` | 1,290,464 | `3B2988E6E83C57736AF3AF59E8F088B9E22C21FEFA6E959E6794BF106DB99F07` | `3B2988E6E83C57736AF3AF59E8F088B9E22C21FEFA6E959E6794BF106DB99F07` | YES |
| `kanto-rail-vertical.odbl.pmtiles` | 417,495 | `B98B0E16D917A130B71FB550132126BD2CA6BBCE37A0D2B38FF1210CC8D7E4CF` | `B98B0E16D917A130B71FB550132126BD2CA6BBCE37A0D2B38FF1210CC8D7E4CF` | YES |
| `kansai-basemap.odbl.pmtiles` | 12,155,300 | `F53D0C0E4AE116585549CC8EBFBF2C26823AC3FE872EFC13D9CB7AC848F7208A` | `F53D0C0E4AE116585549CC8EBFBF2C26823AC3FE872EFC13D9CB7AC848F7208A` | YES |
| `kanto-basemap.odbl.pmtiles` | 8,354,421 | `B7CDD328DC1379FF5BF19BBA21774C0AEC7833E3C120863E14049E292FE9A537` | `B7CDD328DC1379FF5BF19BBA21774C0AEC7833E3C120863E14049E292FE9A537` | YES |

## 7. Verification Results（均为 `3dfad09` 最终代码后实跑）

| 命令（PowerShell，`E:\Workteree\SENKIRO\mvpr-map`） | 退出码 | 摘要 |
| --- | ---: | --- |
| `$env:SENKIRO_RAW_DIR='E:\SENKIRO\labs\a-tokyo-atlas-fare\data\raw'; pnpm --filter @senkiro/data-kansai run data:build`（连续两次） | 0 | `kansai-rail.pmtiles` 2,418,343 B、`kanto-rail.pmtiles` 1,290,464 B、`kanto-rail-vertical.odbl.pmtiles` 417,495 B，两次哈希全同 |
| `$env:SENKIRO_OSM_DIR='E:\Workteree\SENKIRO-raw\osm'; node packages/data-kansai/scripts/build-basemap.ts`（连续两次） | 0 | `kansai-basemap.odbl.pmtiles` 12,155,300 B、`kanto-basemap.odbl.pmtiles` 8,354,421 B，MD5 核验通过，两次哈希全同 |
| `pnpm --filter @senkiro/data-pipeline --filter @senkiro/data-kansai --filter @senkiro/web check` | 0 | Biome check 零警告零错误 |
| `pnpm --filter @senkiro/data-pipeline --filter @senkiro/data-kansai --filter @senkiro/web typecheck` | 0 | 3 包 `tsc --noEmit` 通过 |
| `pnpm --filter @senkiro/data-pipeline --filter @senkiro/data-kansai --filter @senkiro/web test` | 0 | `data-pipeline` 6 文件 16 项、`data-kansai` 11 文件 80 项、`web` 17 文件 198 项全部通过 |
| `pnpm --filter @senkiro/data-pipeline --filter @senkiro/data-kansai --filter @senkiro/web build` | 0 | 3 包生产构建成功，Web shell entry gzip `195.41 kB`（`< 200 kB`） |
| `node apps/web/tests/mvpr-map/verify-basemap-resilience.mjs`（`vite preview` 端口 27461） | 0 | 3 种底图网络模式、键盘九段下 + Esc、难波下钻往返全部通过 |
| `$env:SENKIRO_E2E_PORT='27481'; pnpm --filter @senkiro/web test:e2e` | 1 | 141/143 通过；`atlas.spec.ts`、`bundle.spec.ts`、`exit-gate-0/2/3` 及 Chromium/Firefox 全部 `exit-gate-1` 通过；2 项 `[webkit] exit-gate-1.spec.ts:470 in-station hubs` 出现偶发 `due to access control checks` pageerror |
| `$env:SENKIRO_E2E_PORT='27481'; pnpm --filter @senkiro/web exec playwright test tests/e2e/exit-gate-1.spec.ts --project=webkit -g "in-station hubs"` | 0 | 单独复跑该 3 项 WebKit 用例 `3 passed (42.8s)`，零控制台/页面错误 |

**已测与未测**：
- **已测**：S0–S5 全链路实现与测试；Chromium/Firefox/WebKit 跨浏览器 E2E 回归（141/143 全量 + WebKit 复跑 3/3）；`vite preview` & `vite dev` HTTP 206 Range 实测；3 种底图网络故障场景；桌面 `1440×900` 与窄屏 `390×844` 深浅主题实拍与人工/子代理逐图目检；两次同源重建 SHA-256 确定性校验。
- **未测**：实体手机触屏真机操作；Route 与 Exit 正式跨模块回调实连（按派单归属 W1-S2 / W2，本单已提供纯模块与 3 份 JSON 交接样例）；全工作区无关包非受影响单测未在最后一次提交后复跑（受影响 3 包全跑通过）。

## 8. Contract Requests

None（`?url` 静态导入底图 PMTiles 在 `vite preview` 与 `vite dev` 均已直接返回 HTTP 206，无需扩写 `apps/web/vite/senkiro-tiles.ts`）。

## 9. Open-Source & Honesty Self-Check

- [x] 未提交密钥、`.env`、`data/raw/` 或 OSM PBF 原文件（均在 `E:\Workteree\SENKIRO-raw\osm` 与 `labs/` 外读）
- [x] 未编造站点、票价、时刻或换乘；`walkingMinutes`/`stepFree`/他站服务维持 `null` 或「未收录」
- [x] 未在未经授权时嵌入或描摹运营商官方图标/徽标，均以文字与品牌色色块回退
- [x] ODbL 1.0 底图与垂直层物理隔离为 `*-basemap.odbl.pmtiles`，署名 `© OpenStreetMap contributors`
