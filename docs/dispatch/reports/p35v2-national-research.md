# Dispatch Report — P3.5-W3-S3 全国铁道底图与分层区域数据调研

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35v2-national-research`
- **Base Commit**: `5094a31345b80da6f20d49b4f75fd256abc85523`（与 `integration/phase-3.5` 同）
- **Head Commit**: 研究提交 `c82759ae09b3b1305802fa4a77ec67ff3ca311ef`；本报告所在提交的哈希无法写入报告自身，以回执中的完整 HEAD 为准
- **Model Used**: `Claude Haiku 5.5`（`claude-haiku-5-5`），与派单执行模型一致

## 1. Owned Paths Check
- 修改或新增的文件全部在 `ownedPaths` 之内：`YES`
  - `docs/mvp-revision-data/round-2/national-map.md`
  - `docs/mvp-revision-data/round-2/national-map.json`（派单允许的同名数据表）
  - `docs/dispatch/reports/p35v2-national-research.md`（本报告）
- 未改动任何代码、依赖、契约、测试或 lockfile。
- `git diff --name-only 5094a31...HEAD`（研究提交部分）：
  - `docs/mvp-revision-data/round-2/national-map.json`
  - `docs/mvp-revision-data/round-2/national-map.md`
- 未提交原始数据：下载的 N02-25 zip、解析脚本与日志均放在 scratchpad，未进入仓库。

## 2. Milestones Completed
- [x] M1：核对路径、分支、HEAD、干净状态；派单与背景文档全文阅读
- [x] M2：`pnpm install --frozen-lockfile`
- [x] M3：国土数値情報 N02、N03、利用規約、八地方用語、OSM 授权与体量的一手核实（含 N02-25 实测）
- [x] M4：`national-map.md` 与 `national-map.json` 成稿，逐条附来源、定位、访问日期
- [x] M5：`pnpm check` 首跑、强制首跑、复跑，分开记录（见第 3 节）
- [x] M6：本报告与提交

## 3. Verification Results (Real Runs Only)

### 3.0 开工基线
- `git rev-parse HEAD` → `5094a31345b80da6f20d49b4f75fd256abc85523`，分支 `feat/p35v2-national-research`，`git status --porcelain` 为空。
- 工作树已存在，未重新挂出。

### 3.1 依赖安装
- Command: `pnpm install --frozen-lockfile` → Exit `0`，`Done in 7.7s using pnpm v10.33.0`。

### 3.2 `pnpm check`（派单验收命令）
派单原文：「`pnpm check` 退出 0 即可，不需要跑测试和 E2E」。`pnpm check` 在根 `package.json` 中为 `biome check --error-on-warnings . && turbo run typecheck`。

| 次序 | 命令 | 退出码 | 结果 | 备注 |
|---|---|---|---|---|
| 首跑 | `pnpm check` | `0` | `14 successful, 14 total` | **缓存命中**（`Cached: 14 cached`，`FULL TURBO` 62ms）；日志回放自 `E:\Workteree\SENKIRO\p35v2-ticket-research`，**不是本工作树的真实执行** |
| 强制首跑 | `pnpm exec turbo run check --force` | `0` | `38 successful, 38 total`，`Cached: 0 cached`，`Time: 10.072s` | biome：`Checked 202 files in 99ms. No fixes applied.`；日志路径全部为 `E:\Workteree\SENKIRO\p35v2-national-research\...`，为真实执行 |
| 复跑 | `pnpm check` | `0` | `14 successful, 14 total` | **缓存命中**（复用上一步强制运行的结果） |

结论：真实执行（强制首跑）退出码 0；首跑与复跑均为缓存命中，已如实标注，不作为独立的真实执行计数。

### 3.3 未运行的检查
- 测试（`pnpm test`）与 E2E（`pnpm test:e2e`）：派单明确不要求，未运行。
- 界面实拍：本单只写文档，无界面改动，未实拍。
- PMTiles 构建：未运行 `build-kansai` 或全国版 `pmtiles-writer`，体量仅为估算（见 `national-map.md` 第三节）。

### 3.4 外部数据核对（本单执行的命令）
以下命令均为只读或只写 scratchpad，退出码记录如下：
- `curl` 取国土数値情報站点、N02/N03 数据详情页、仕様書 PDF、利用規約、MLIT 用語页、Geofabrik 日本页：各请求 HTTP `200`（N03 的 `KsjTmplt-N03-v4_1.html` 与 `KsjTmplt-N03-v4_0.html` 为 `404`，已改用 2026 年版页面）。
- `curl` 下载 `N02-25_GML.zip`（14,903,774 B）到 scratchpad：HTTP `200`。
- `python -I` 解析 N02-25 zip（`measure_n02.py`、`calib_n02.py`、`stations_n02.py`）：退出 `0`。
- `pdftotext -layout`（N02 与 N03 仕様書）：退出 `0`。
- 未下载 `N03-20260101_GML.zip`（765.94MB），未下载 OSM 区域包。

## 4. Contract Requests

以下事项需要总控裁定。本单**未**修改任何对应文件。

| 编号 | 请求 | 理由（详见 `national-map.md` 第一节） |
|---|---|---|
| Q1 | 线形源从 N02-24 升到 N02-25 | 2025 年度版为最新（2026 年 4 月更新），CC BY 4.0 |
| Q2 | 全国行政区采用 N03-2026，关西保持 e-Stat | 全国版本一致，关西边界不改 |
| Q3 | 全国 PMTiles 超过现有 10MB 阈值，阈值需按产物分别设定 | 估算 10.9–23.1 MB；`packages/data-kansai/tests/pmtiles-archives.test.ts:36,101,124` |
| Q4 | 八地方口径：常见八地方（北陸并入中部）还是国交省九分法 | 国交省原文北陸单列，八地方并入关系未在一手页面确认 |
| Q5 | 第二段是否允许新增 N03 读取器及 GML 解析依赖 | 仓库无 N03 读取器；若需解析库，需另行请示 |

第二段需要的写区外改动（列于 `national-map.md` 第六节，本单未做）：
1. `packages/data-pipeline/src/ksj-reader.ts:30,149-152`：文件名与年度写死为 N02-24，需参数化。
2. `packages/data-kansai/src/kansai/catalog.ts:43-55`：`SourceRecord` 需更新为 N02-25。
3. 新建 N03 读取器（写区外，需请示）。
4. `packages/data-kansai/tests/pmtiles-archives.test.ts`：阈值（测试契约，需请示）。
5. 依赖：若需 GML 解析库，需请示。

## 5. Open-Source & Honesty Self-Check
- [x] 未提交 API key、token、`.env` 或 `data/raw/`
- [x] 原始数据（N02-25 zip、解析日志）仅在 scratchpad，未入库
- [x] 未编造站点、票价或时刻数据；未找到的内容写明「未找到」或「未测」
- [x] 授权与出典均来自原页面文本或明确标注的检索摘要（摘要已在 `national-map.md` 第七节第 9 条标注）

### 5.1 派单验收逐条对照
1. 每条事实附来源链接、定位、访问日期：已做（第二节、第七节，日期均为 2026-12-12）。
2. 没有找到的内容写「未找到」和找过的地方：已做（第五节）。八地方法定定义、N03 都道府县/市区町村总数、OSMF 原文、全国海岸线来源等均标注。
3. 报告第一节给出裁定问题与推荐、理由与风险：已做（`national-map.md` 第一节 R1–R6、Q1–Q5）。
4. 只写文档，不改代码；`pnpm check` 退出 0：已做（第 3.2 节）。

### 5.2 对派单前提的核对
- 派单写「现有数据只覆盖关西与关东预览」：与仓库一致（`kansai`、`kanto-preview`）。
- 派单写「关西线网来自国土数値情報 N02」：仓库使用 N02-24，已核对；最新版为 N02-25。**这是一处现状与派单描述的差异**：派单写「N02」未指明年度，本单据此推荐升级，需总控裁定（Q1）。
- 派单写「关西有站到市区町村的映射（`packages/data-kansai/src/municipalities/`，N03 与统计局资料）」：**与仓库不一致**。`packages/data-kansai/src/municipalities/index.ts` 的注释与 `MUNICIPALITIES.md` 写明依据是总务省「令和２年国勢調査 町丁・字等境界データ」（e-Stat，版本 `estat-a002005212020-v1`），并明确「国交省 N03 和 OpenStreetMap 均未参与派生」。本单以仓库注释为准，并请总控确认派单此处是否为笔误（Q2 相关）。
- 派单写「关东为预览数据」：与 `kanto-preview` 一致；关东预览 **无市区町村映射**，所以关东不能计入市区町村层级完成度（见 `national-map.md` R6）。

## 6. Resume Instructions
本单已完成，无需续做。第二段（若总控批准）的起点：
1. 总控裁定 Q1–Q5。
2. 从 `integration/phase-3.5` 切出的实现工作树按 `national-map.md` 第六节清单推进。
3. 第二段第一步建议：用 N03-2026 的分县包（如 `N03-20260101_02_GML.zip`，6.89MB）做一次真实构建，测出 N03 的 PMTiles 体量后再决定全国构建方式。
