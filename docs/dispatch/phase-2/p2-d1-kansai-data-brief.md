# P2-D1 派单书 · 关西营业キロ、发车间隔、商圈与站名（`[REP-02]`）

| 项 | 值 |
| --- | --- |
| 波次 | Wave 0→1：M0–M1 立即开工；M2 起先 `git merge integration/phase-2`（需 `P2-W0` 已合入） |
| 指定模型 | GPT / Codex（开启网页搜索，需要浏览运营商官网） |
| 分支 / 基准 | `feat/p2-d1-kansai-data` ← `integration/phase-2` |
| 工作树 | `E:\Workteree\SENKIRO\p2-d1-kansai-data` |
| `ownedPaths` | `packages/data-kansai/**`；`packages/data-pipeline/**`；`pnpm-lock.yaml`（仅自身依赖变化）；`docs/dispatch/reports/p2-d1-kansai-data.md` |
| 报告 | `docs/dispatch/reports/p2-d1-kansai-data.md`（M1 完成时先报 `READY_FOR_MERGE (M1)`，主控先合这一段） |

## 📋 一键复制启动提示词

````markdown
你是 SENKIRO 项目 Phase 2 的 `P2-D1` 数据单元：给关西铁路数据补上路由和运价需要的营业キロ、发车间隔、商圈与站名。用简体中文交流和写报告（提交说明用英文）。

## 0. 工作区与边界
- 工作树 `E:\Workteree\SENKIRO\p2-d1-kansai-data`，分支 `feat/p2-d1-kansai-data`，基于 `integration/phase-2`。先 `pnpm install --offline --frozen-lockfile`。
- 只允许改动：`packages/data-kansai/**`、`packages/data-pipeline/**`、`pnpm-lock.yaml`（仅你自己的包增删依赖时自动更新）、报告 `docs/dispatch/reports/p2-d1-kansai-data.md`。
- 不得改变任何既有 `SkId`、既有公开导出名与 `RegionalAtlasBundle` 形状；`data:build` 重跑后既有生成物必须逐字节不变（新增数据放在手工维护的 overlay 文件里）。
- 只读路径：`E:\SENKIRO\.local-raw-backup\`（KSJ 原始包，绝不入库）。`labs/`、`lab/*` 分支只能 `git show`。

## 1. 必读
1. `docs/03-phase2-route-fare-spec.md` 全文，重点 §0.2 D2-02 / D2-05、§2.3、§2.4 `RouteArea`、**§4（来源、取数规则、覆盖集 §4.3、商圈 §4.4）**、§6。
2. `docs/01-domain-contract-v1.0.md` §1、§4、§5.1、§5.3、§7.3。
3. `docs/02-phase1-atlas-spec.md` §2（冻结 ID）、§4（许可矩阵）。
4. `docs/dispatch/phase-2/README.md` §3（你名下的 Phase 1 遗留）与 `docs/dispatch/HANDOFF_PROTOCOL.md`。
5. 现有实现：`packages/data-kansai/src/`（`kansai/catalog.ts`、`kansai/index.ts`、`hub-lines.ts`、生成物）、`packages/data-pipeline/src/ksj-reader.ts`。

## 2. 取数铁律（违反任何一条即不合格）
- 营业キロ、所要时分、发车间隔、站名译名都只能来自可溯源的资料：运营商官网 / 官方 PDF / 官方公开统计为一手；Wikipedia、爱好者网站、书籍只能交叉核对，不能当唯一来源。只有二手来源的数字写 `null`，列入报告「未核实表」。
- 每条来源登记 `SourceRecord`（发布方、URL、取得日期、`redistribution`；官网资料一律 `redistribution: 'no'`，只入库数字事实）。不截图、不描图、不复制表格原文、不入库任何时刻表副本。
- 不得编造或「推算」任何数字。发车间隔写官方原话的区间（「10〜15分間隔」→ min 10、max 15）；官方没写的时段不建 `HeadwayBand`。
- 遵守网站访问限制，不绕过 robots 或拒绝访问。拿不到的写 `null` 并报告。

## 3. 里程碑
- **M0 · 来源盘点（不写代码，写进报告）**：按规范 §4.3 覆盖集，列出每条线路营业キロ、所要时分、发车间隔、站名译名打算用的一手来源 URL（逐条写明「已打开并读到数字」或「打不开 / 没找到」）；核查京都市营地铁 ODPT GTFS（公共交通オープンデータセンター）的许可文本与再分发条件，结论写进报告（不确定就写不确定，不入库）。**硬门槛：M0 写完后提交报告（`Status: BLOCKED`，原因写「等待主控确认 M0 来源清单」）并停下；主控回复确认后才开始 M1。**
- **M1 · 营业キロ（不依赖新契约，完成后先报合入）**：新建手工 overlay（如 `src/kansai/manual/operating-km.ts`，按线路记录官方公布的站间或累计营业キロ），在数据包加载时把覆盖集全部 `TrackSegment.operatingKm` 填上、`distanceNature: 'manual-verified'`、`provenance.sourceIds` 追加来源；新增来源进入 `trackGraph.sources`。覆盖集外区段保持 `null`。单测：覆盖集区段除主控批准的「残留 `null` 清单」外全部非 `null`，且残留清单与实际完全一致（规范 §4.3 主控裁定）；沿线累加与官方公布的端点营业キロ一致（误差 ≤ 0.05 km）；`assertOdbLIsolation` 与 `TrackGraphIndex.issues.length === 0` 仍然通过；`data:build` 生成物不变。提交后在报告写 `Status: READY_FOR_MERGE (M1)` 通知主控。
- **M2 · 服务模式、发车间隔、商圈（先 `git merge integration/phase-2` 取得 P2-W0 契约）**：为覆盖集建 `ServicePattern`（每方向一条，`serviceCategory` 用运营商原文）、`ServiceFrequency`（平日与土休日；`stopOffsets` 未核实的站写 `null`）与 `fareProducts`（`required` / `optional` / `unsupportedRequired`，未核实就不填并在报告列出）；四组直通各至少一条跨边界服务模式（`throughServiceId` 指向既有直通 ID）。按 §4.4 实现 `kansaiRouteAreas`（先核对成员站 ID 都存在，不存在就报告，不得新造；`nearby` 成员写三语 `accessNote`，不写步行时间）。新增子路径出口 `@senkiro/data-kansai/route`，导出 `kansaiRouteNetwork = { serviceGraph, areas }`，不并入 Atlas 已用的模块，避免 Atlas 懒加载块变大。单测：全部 `ServiceFrequency` 过 `assertServiceFrequency`；每个服务模式的停站相邻对都有 `TrackGraph` 区段路径；商圈 `core` 成员与对应复合体完全一致。
- **M3 · 站名三语与 Phase 1 遗留**：覆盖集车站补齐有一手来源的简中 / 英文 / 假名（运营商官网多语言页面或站名标识资料；没有就保持 `null`）；从关东地图数据源中拆出 Lab A 合成运价来源（Phase 1 §5.8-2，不再出现在地图归属文字）；`data-pipeline` 不再写死本机原始数据路径，改为必须提供 `SENKIRO_RAW_DIR` 或使用仓库相对、已 `.gitignore` 的默认目录（缺失时给清楚的报错）。若 M0 结论是 ODPT 许可允许再分发，可选实现京都市营地铁 GTFS 的导入脚本（key 只读环境变量，不进 CI、不进仓库），否则跳过。

## 4. 验证（报告只写真实跑过的命令）
```powershell
pnpm --filter @senkiro/data-kansai test
pnpm --filter @senkiro/data-pipeline test
pnpm --filter @senkiro/data-kansai data:build
git status --short
pnpm check
pnpm build
pnpm test
```
`data:build` 之后 `git status` 不得出现既有生成物的变化。

## 5. 报告要求
- 覆盖统计：覆盖集区段营业キロ填充数 / 总数、服务模式数、`ServiceFrequency` 数、补了三语的站数。
- 「未核实表」：每个写成 `null` 的数字或缺失的服务模式、原因、已查过的来源。
- 来源清单：每个新 `SourceRecord` 的 ID、URL、取得日期。

## 6. 提交与交接
- 每个里程碑一个提交，末尾附 `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`（你所用工具的署名行可并列）。
- 5 小时窗口约 95%：停在绿灯提交点，报告标 `PAUSED_QUOTA`，写清 SHA、进度与下一步。
- 不要 push、不要合并除 `integration/phase-2` 以外的分支。
````
