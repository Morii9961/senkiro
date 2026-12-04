# Dispatch Report — P3-W0

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p3-w0-contracts`
- **Base Commit**: `aaf11a4e5dcdd85ad5dda26ab54501a825d14ca6`
- **Head Commit**: `1412581b199b2e3975becf422b193aece7b14d39`（产品文件提交。报告提交后的实际 HEAD 见交付回复。）
- **Model Used**: Codex（GPT-6）

## 1. Owned Paths Check

`YES`。开工时 `git worktree list`、`git status --short --branch`、`git rev-parse --show-toplevel HEAD` 均为退出码 0，确认工作树 `E:\Workteree\SENKIRO\p3-w0-contracts`、本地分支及基线，工作区干净。下列为 `git diff --name-only aaf11a4...HEAD` 的产品文件清单，另列本报告。

- `docs/01-domain-contract-v1.0.md`
- `packages/contracts/src/index.ts`
- `packages/contracts/src/journey-access.ts`
- `packages/contracts/src/journey.ts`
- `packages/contracts/src/municipality.ts`
- `packages/contracts/tests/journey-access.examples.ts`
- `packages/contracts/tests/journey.test.ts`
- `packages/data-kansai/MUNICIPALITIES.md`
- `packages/data-kansai/package.json`
- `packages/data-kansai/scripts/build-municipalities.py`
- `packages/data-kansai/scripts/test-municipalities.py`
- `packages/data-kansai/src/municipalities/generated/boundaries-24.ts`
- `packages/data-kansai/src/municipalities/generated/boundaries-25.ts`
- `packages/data-kansai/src/municipalities/generated/boundaries-26.ts`
- `packages/data-kansai/src/municipalities/generated/boundaries-27.ts`
- `packages/data-kansai/src/municipalities/generated/boundaries-28-2.ts`
- `packages/data-kansai/src/municipalities/generated/boundaries-28.ts`
- `packages/data-kansai/src/municipalities/generated/boundaries-29.ts`
- `packages/data-kansai/src/municipalities/generated/boundaries-30.ts`
- `packages/data-kansai/src/municipalities/generated/boundaries.ts`
- `packages/data-kansai/src/municipalities/generated/catalog.ts`
- `packages/data-kansai/src/municipalities/generated/stations.ts`
- `packages/data-kansai/src/municipalities/index.ts`
- `packages/data-kansai/src/municipalities/types.ts`
- `packages/data-kansai/tests/municipalities.test.ts`
- `docs/dispatch/reports/p3-w0-contracts.md`

## 2. Milestones Completed

- [x] S0 核对派单、当前分支与基线。关西生成站点 `municipalityCode` 为 878/878 null，原 `LineCoverage.kmRatio` 任一未知即 null。SQLite v1 有 `ride_records`、`ride_segments`、`visited_stations`、`municipality_visits`、`commemorative_tickets`、`sync_oplog` 六表。
- [x] S1 审核 N03、e-Stat、站点坐标与行政区有效期来源，记录许可、原始坐标系、归档下载和处理步骤。
- [x] S2 在 `@senkiro/contracts` 发布 `computeJourneyCoverage`、`JourneyCoverage`、`JourneyAccess` 及读写、备份、票面和行政区类型。保持领域契约版本 1.0，补充 §7.4。契约提交为 `81f7744` 与 `c97f017`。
- [x] S3 发布 `@senkiro/data-kansai/municipalities`，包含目录、按日期和版本查询的站点补充索引和异步边界加载。验证真实线路上下车站，日期变化和歧义见 §3。
- [x] S4 两包验证、仓外重建、受保护路径与来源核对。
- [x] S5 冻结下列跨单元用法，核对三点 diff 和逐提交署名。

### Wave 1 对接表

| 消费方 | 正式导入和调用 | 输入、结果与行为 | 证据 |
| --- | --- | --- | --- |
| S1、S3 确认乘车 | `JourneyAccess`、`ConfirmJourneyRidesInput`、`JourneyRideInput` 来自 `@senkiro/contracts`。调用 `await store.confirmRides({ confirmationKey, travelDate, legs: [firstLeg, ...otherLegs] })`。 | W2 调用原 `itineraryToRideDrafts`，用户确认后分配统一日期、稳定确认键和逐腿 ride ID。每腿包含 `ride`、`segments`、`visits` 与可选 `municipalities`，与旧 `RecordRideInput` 结构相容。成功时 `result.value.rideIds` 同序，原样重试重放。输入非法为 `INVALID_INPUT`，同键异内容为 `CONFLICT`，失败整批回滚。 | Node 消费样例类型检查。 |
| S1、S3 编辑、撤销、删除 | `store.editRide(replacement)`、`store.undoRide(rideId)`、`store.deleteRide(rideId)`。 | 编辑全量替换该 ride 的事实，保留 ID 和创建时间。撤销定位可撤销历史。三者成功都返回单一 ID，未知 ride 或无可撤销历史为 `NOT_FOUND`。S1 同事务维护行政证据与 HLC。 | 公共签名类型检查。 |
| S1、S3 个人足迹 | `JourneyQuery`、`JourneySnapshot`、`JourneyHighlights`、`computeJourneyCoverage` 来自 `@senkiro/contracts`。调用 `await store.readJourney(query)`、`computeJourneyCoverage(scopedSegments, riddenIds)`。 | 区域、轨道版本、行政区版本、有效日期及线路/公司可选过滤。返回一个读事务内的合格时间轴、四维统计、覆盖率和点亮 ID。由 S1 统一筛掉 `synthetic`，合法 `unknown` 可计入。里程分母含各已知区段，未知段计段数。范围为空时得空快照。 | Web 消费样例及 2/5、1/4 km、等公里段、往返、零分母和旧 `kmRatio` 反例。 |
| S1 行政证据、S3 Atlas | `getKansaiStationMunicipalityEvidence`、`getKansaiStationMunicipality`、`kansaiMunicipalities`、`KANSAI_MUNICIPALITY_VERSION` 来自 `@senkiro/data-kansai/municipalities`。调用 `getKansaiStationMunicipalityEvidence(stationId, ride.travelDate, KANSAI_MUNICIPALITY_VERSION)`。需要绘图时 `await loadKansaiMunicipalityBoundaries()`。 | 固定版本 `estat-a002005212020-v1`。有效非空证据可放入该腿的 `municipalities`，只由同次实际上下车或换乘触发。未知、歧义、非法日期、版本不符或日期不适用返回 null。边界以五位代码取 GeoJSON geometry，消费端同时看目录有效期。 | 真实目录及站点数据，洞、飞地、边界双解、缺点、历史和错版本测试。 |
| S1、S2 收藏与海报 | `JourneyTicketCandidate`、`CommemorativeTicket`、`JourneyPosterInput`、`assertValidCommemorativeTicket` 来自 `@senkiro/contracts`。调用 `await store.readTicketCandidate(rideId)`、`await store.saveTicket(ticket)`、`await store.listTickets()`。海报接收 `{ ticket, snapshot }`。 | 候选返回已保存 ride 与站名。未知、删除或合成 ride 为成功 null。票面适用区域名由 S2 根据已核实规则决定。保存使用预先分配的 ticket ID、三种模板之一和固定水印，禁码。删除 ride 后收藏的引用可为 null。ID 同内容重放，异内容冲突。海报要求关联 ride 仍在同一合格快照中，已脱离的纪念票可独立收藏。 | Web 消费样例及既有水印、机器码字段、票样和 ID 负例。 |
| S1、W2 本地数据管理 | `JourneyBackupPayload`、`JourneyBackupInfo`、`RestoreJourneyBackupInput` 来自 `@senkiro/contracts`。调用 `await store.exportBackup(format)`、`await store.inspectBackup(backup)`、`await store.restoreBackup({ backup, confirmReplace: true })`。 | JSON/CSV 用 `{ format, text }`，SQLite 用 `{ format: 'sqlite', bytes: Uint8Array }`。检查和恢复成功均返回格式和 `schemaVersion: 1`。JSON v1、SQLite v1 沿用原始布局，CSV v1 须无损往返六表及日志，由 S1 实现并记录列、引用、转义和空值规则。版本、坏文件、未确认替换分别为 `UNSUPPORTED_VERSION`、`INVALID_BACKUP`、`REPLACE_CONFIRMATION_REQUIRED`。底层存储失败为 `STORAGE_FAILURE`。恢复失败保住旧库。 | Node 消费样例与旧备份源码只读核对。 |

[Node 与 Web 最小可编译样例](../../../packages/contracts/tests/journey-access.examples.ts)。S1 接收 `JourneyAccess` 实现，S2 和 S3 可使用 `Pick<JourneyAccess, ...>` 注入各自回调。S1 的事务、SQLite 真机、CSV 恢复以及 W2 整合由后续单元实施和实测。

### Source / license

| 来源与时点 | 用途 | 许可与署名 |
| --- | --- | --- |
| 总务省统计局 e-Stat `A002005212020`，2020-10-01，2026-12-03 获取 | JGD2011 经纬度 Shapefile，七府县，按 `PREF + CITY` 五位码溶解为最细市区町村。 | e-Stat GIS 第 6 条援引通用规约，与 CC BY 4.0 兼容。商用／再分发需署名和注明加工，非传染许可。署名为「総務省『令和２年国勢調査 町丁・字等境界データ』（e-Stat）を加工して作成」。[下载及质量说明](https://www.e-stat.go.jp/help/data-definition-information/download) · [GIS 规约](https://www.e-stat.go.jp/gis-terms) · [许可正文](https://www.e-stat.go.jp/terms-of-use) |
| SENKIRO 基线关西轨道目录、国交省 N02-24、人工参考表 | WGS 84 经度在前的 878 个站点代表点及既有 `wardOrCity` 校对。N02 官方页面基准为 2024-12-31，沿用 Phase 2 已注册的数据源和输入点。 | N02 使用公共数据利用规约、兼容 CC BY 4.0。既有人工参考表为 CC0 1.0。署名沿原 `SourceRecord`。[国交省 N02-24](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2024.html) · [许可](https://www.digital.go.jp/resources/open_data/public_data_license_v1.0) |
| 统计局 2025 市区町村变更表及京都市统计书 | 以 2022-08-20 作为旧京都市南区／伏见区边界有效终点。 | 仅引用客观变更事实，原件留仓外。[统计局清单](https://www.stat.go.jp/data/kokusei/2025/kekka/sankou.html) · [京都市](https://www2.city.kyoto.lg.jp/sogo/toukei/Publish/YearBook/Data/chap02/02.pdf) |
| JR 西日本站信息 | 抽样核对五站行政区，取地址的府县和市区事实。 | 仅引用客观站址事实，原图和页面留仓外。[大阪](https://eki.jr-odekake.net/top?id=0610130) · [新大阪](https://eki.jr-odekake.net/top?id=0610155) · [京都](https://eki.jr-odekake.net/top?id=0610116) · [三之宫](https://eki.jr-odekake.net/top?id=0610143) · [神户](https://eki.jr-odekake.net/top?id=0610145) |
| 国交省 N03 2026-01-01（候选） | 核对官方行政区版本、许可和获取方法。派生采用 e-Stat。 | 页面标记 CC BY 4.0，列国土地理院第 29 条复制承认号 R 7JHf 351。该类型二次公开利用可能仍需手续，本次隔离此候选源。[N03](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2026.html) · [国土地理院 Q1-24](https://www.gsi.go.jp/LAW/2930-qa.html) |

[包内来源、下载、处理和署名说明](../../../packages/data-kansai/MUNICIPALITIES.md)。边界是普查调查区合并得到的行政区展示面，跨县接缝可能偏移。地图显示用 20 米保形简化，站点归属在原边界上算，并将 25 米以内的边缘候选标为歧义。站码补充索引以基线真实 SkId 为键，站图本身仍保留原值。

## 3. Verification Results (Real Runs Only)

| 命令或验证 | 退出码 | 结果 |
| --- | ---: | --- |
| `pnpm --filter @senkiro/contracts test` | 0 | 最终 15 个测试文件、170 项通过。覆盖旧里程语义、未知区段计数、等值里程、空分母、往返去重及票面守卫。 |
| `pnpm --filter @senkiro/contracts typecheck` | 0 | Node／Web 样例通过正式包名导入，类型检查通过。 |
| `pnpm --filter @senkiro/contracts build` | 0 | TypeScript 输出契约声明和 JS。 |
| `pnpm --filter @senkiro/data-kansai test` | 0 | 最终 9 个测试文件、72 项通过。包含代表站、同区、政令市不双计、历史／错版本、地理数据子路径和 878 个站索引项。 |
| `pnpm --filter @senkiro/data-kansai typecheck` | 0 | 数据包类型检查通过。 |
| `pnpm --filter @senkiro/data-kansai build` | 0 | 常规及行政区子路径构建通过。 |
| `pnpm --filter @senkiro/data-kansai check` | 0 | 最终 55 个文件通过。初次为 1，兵库单个几何模块超过 1 MiB。生成器按字节切块后复验通过。 |
| `python -X utf8 -B packages/data-kansai/scripts/test-municipalities.py` | 0 | 3 项合成反例通过，覆盖洞、离散面、两侧临界点、落边双解和缺坐标。 |
| `python -X utf8 -B packages/data-kansai/scripts/build-municipalities.py $sourceDir` | 0 | 七份有效 ZIP，274 个行政单元和 878 个站。 |
| 同命令加 `--out $rebuildDir`、`git diff --no-index --exit-code -- packages/data-kansai/src/municipalities/generated $rebuildDir` | 0、0 | 同一输入及固定版本工具重建，生成目录逐文件无差异。 |
| `node --input-type=module` 加载探针 | 0 | 实际通过包名导入。根入口没有行政区模块，子路径读目录和索引时没有边界模块，调用 `loadKansaiMunicipalityBoundaries()` 才加载边界。 |
| `node --input-type=module` 运行 Phase 2 路由与索引探针 | 0 | JR 京都线大阪→京都、JR 神户线大阪→三之宫返回 `OK` 以及正确上下车 ID，联合行政区索引为 `27127→26106` 和 `27127→28110`。谷町、四つ橋、堺筋保留 44/44 个 null 区段。此前另测三之宫→神户时既有数据返回 `NO_ROUTE`，当次探针断言退出 1，神户站仍经真实空间连接及站址核对。 |
| `git diff aaf11a4 --exit-code -- packages/local-db packages/contracts/src/guards.ts packages/data-kansai/src/kansai/generated packages/data-kansai/src/kansai/manual pnpm-lock.yaml` | 0 | 库、票面守卫、生成轨道和补录轨道文件及锁文件没有差异。 |
| `git diff --check aaf11a4...HEAD`、三点文件清单和逐提交 trailer 核对 | 0 | 只包含本单文件，署名按派单。 |

初次京都和兵库下载超过 420 秒退出 28，原访问重试的一次 TLS 握手退出 35。成功重试均为 0，归档备份留在系统临时目录。源变更表下载退出 0。独立重建之前的一次开发试跑暴露了投影往返后少量多边形的精度拓扑问题，退出 1，已在量化之前做多边形校验修复。以上结果使用 Node 24.15.0、pnpm 10.33.0、Python 3.12，以及包内说明的固定派生库版本。

范围外实测包括真实 SQLite／OPFS 事务和备份往返、浏览器视觉验收及全仓构建。它们由 S1、后续消费者和总控的集成验收覆盖。

### 覆盖与缺失

| 府县 | 目录内的市区町村 | 2026-12-03 可返回归属的站 |
| --- | ---: | ---: |
| 24 三重 | 29 | 14 |
| 25 滋贺 | 19 | 57 |
| 26 京都 | 36 | 115 |
| 27 大阪 | 72 | 314 |
| 28 兵库 | 49 | 142 |
| 29 奈良 | 39 | 91 |
| 30 和歌山 | 30 | 25 |
| 合计 | 274 | 758 |

274 份边界含 222 份 Polygon 和 52 份 MultiPolygon。按 2020 年普查版本，878 个站中 785 个有归属，93 个保留 null。其中单候选近界 47 个，多候选 46 个。缺坐标、区外及区名冲突均为 0。另有 27 个站所对应的京都旧区界于 2022-08-20 失效，因此 2026-12-03 查询为 758 个可归属、120 个 null。四个含府县前缀的站点标签已通过源府县名称精确匹配，均有有效归属。本次无手工改写站点归属。

| 代表站 | `Station.id` | 目录归属及府县 |
| --- | --- | --- |
| 大阪 | `sk:station:kansai:jr-west-osaka` | `27127` 大阪市北区，`27` 大阪府 |
| 新大阪 | `sk:station:kansai:jr-west-shinosaka` | `27123` 大阪市淀川区，`27` 大阪府 |
| 京都 | `sk:station:kansai:jr-west-kyoto` | `26106` 京都市下京区，`26` 京都府 |
| 三之宫 | `sk:station:kansai:jr-west-sannomiya` | `28110` 神户市中央区，`28` 兵库县 |
| 神户 | `sk:station:kansai:jr-west-kobe` | `28110` 神户市中央区，`28` 兵库县 |

<details>
<summary>2026-12-03 未归属站点逐项清单（120 站）</summary>

| Station SkId | 原因 | 候选代码／过期代码 |
| --- | --- | --- |
| `sk:station:kansai:hankyu-awaji` | 近界或多候选 | `27114` |
| `sk:station:kansai:hankyu-juso` | 近界或多候选 | `27123` |
| `sk:station:kansai:hankyu-ksj-005996` | 近界或多候选 | `26108` |
| `sk:station:kansai:hankyu-ksj-006440` | 近界或多候选 | `27207` |
| `sk:station:kansai:hankyu-ksj-006505` | 近界或多候选 | `28214`、`28217` |
| `sk:station:kansai:hankyu-ksj-006726` | 近界或多候选 | `27205`、`27224` |
| `sk:station:kansai:hankyu-ksj-007241` | 近界或多候选 | `28105` |
| `sk:station:kansai:hankyu-kyoto-kawaramachi` | 近界或多候选 | `26104`、`26106` |
| `sk:station:kansai:hanshin-ksj-006980` | 近界或多候选 | `28202`、`28204` |
| `sk:station:kansai:hanshin-ksj-006981` | 近界或多候选 | `28202` |
| `sk:station:kansai:hanshin-ksj-007047` | 近界或多候选 | `28102` |
| `sk:station:kansai:hanshin-ksj-007241` | 近界或多候选 | `28105` |
| `sk:station:kansai:hanshin-ksj-007279` | 近界或多候选 | `28105` |
| `sk:station:kansai:hanshin-ksj-007315` | 近界或多候选 | `28106` |
| `sk:station:kansai:jr-central-kyoto` | 近界或多候选 | `26106`、`26107` |
| `sk:station:kansai:jr-central-shinosaka` | 近界或多候选 | `27114`、`27123` |
| `sk:station:kansai:jr-west-ksj-005735` | 近界或多候选 | `28223` |
| `sk:station:kansai:jr-west-ksj-005771` | 近界或多候选 | `26213` |
| `sk:station:kansai:jr-west-ksj-006096` | 近界或多候选 | `26107` |
| `sk:station:kansai:jr-west-ksj-006145` | 近界或多候选 | `26109` |
| `sk:station:kansai:jr-west-ksj-006329` | 近界或多候选 | `26303`、`27301` |
| `sk:station:kansai:jr-west-ksj-006432` | 近界或多候选 | `27207` |
| `sk:station:kansai:jr-west-ksj-006684` | 近界或多候选 | `24216` |
| `sk:station:kansai:jr-west-ksj-006698` | 近界或多候选 | `28210`、`28216` |
| `sk:station:kansai:jr-west-ksj-006710` | 近界或多候选 | `26366` |
| `sk:station:kansai:jr-west-ksj-006779` | 近界或多候选 | `27205` |
| `sk:station:kansai:jr-west-ksj-006878` | 近界或多候选 | `27114`、`27123` |
| `sk:station:kansai:jr-west-ksj-006956` | 近界或多候选 | `27102`、`27117` |
| `sk:station:kansai:jr-west-ksj-006969` | 近界或多候选 | `28203`、`28382` |
| `sk:station:kansai:jr-west-ksj-007009` | 近界或多候选 | `27113`、`27123` |
| `sk:station:kansai:jr-west-ksj-007046` | 近界或多候选 | `28102` |
| `sk:station:kansai:jr-west-ksj-007096` | 近界或多候选 | `28203` |
| `sk:station:kansai:jr-west-ksj-007164` | 近界或多候选 | `27118`、`27128` |
| `sk:station:kansai:jr-west-ksj-007202` | 近界或多候选 | `27115`、`27128` |
| `sk:station:kansai:jr-west-ksj-007260` | 近界或多候选 | `27109`、`27115`、`27128` |
| `sk:station:kansai:jr-west-ksj-007330` | 近界或多候选 | `27109`、`27116` |
| `sk:station:kansai:jr-west-ksj-007380` | 近界或多候选 | `27109`、`27116` |
| `sk:station:kansai:jr-west-ksj-007423` | 近界或多候选 | `27111`、`27122` |
| `sk:station:kansai:jr-west-ksj-007434` | 近界或多候选 | `27109`、`27119` |
| `sk:station:kansai:jr-west-ksj-007531` | 近界或多候选 | `27119`、`27121` |
| `sk:station:kansai:jr-west-ksj-007556` | 近界或多候选 | `27119`、`27121` |
| `sk:station:kansai:jr-west-ksj-007606` | 近界或多候选 | `27212` |
| `sk:station:kansai:jr-west-ksj-007641` | 近界或多候选 | `27141`、`27146` |
| `sk:station:kansai:jr-west-ksj-007660` | 近界或多候选 | `27141`、`27146` |
| `sk:station:kansai:jr-west-ksj-007709` | 近界或多候选 | `27141`、`27146` |
| `sk:station:kansai:jr-west-ksj-007820` | 近界或多候选 | `29205`、`29206` |
| `sk:station:kansai:jr-west-ksj-007928` | 近界或多候选 | `27202` |
| `sk:station:kansai:jr-west-ksj-007958` | 近界或多候选 | `27213`、`27362` |
| `sk:station:kansai:jr-west-ksj-007982` | 近界或多候选 | `29208` |
| `sk:station:kansai:jr-west-ksj-008008` | 近界或多候选 | `27213`、`27361` |
| `sk:station:kansai:jr-west-tofukuji` | 近界或多候选 | `26105` |
| `sk:station:kansai:keihan-ksj-006198` | 近界或多候选 | `26109` |
| `sk:station:kansai:keihan-ksj-006597` | 近界或多候选 | `27210` |
| `sk:station:kansai:keihan-ksj-006642` | 近界或多候选 | `27210` |
| `sk:station:kansai:keihan-ksj-006733` | 近界或多候选 | `27230` |
| `sk:station:kansai:keihan-ksj-006845` | 近界或多候选 | `27215`、`27223` |
| `sk:station:kansai:keihan-ksj-006885` | 近界或多候选 | `27223` |
| `sk:station:kansai:keihan-ksj-006892` | 近界或多候选 | `27223` |
| `sk:station:kansai:keihan-ksj-006927` | 近界或多候选 | `27209` |
| `sk:station:kansai:keihan-ksj-006953` | 近界或多候选 | `27117`、`27209` |
| `sk:station:kansai:keihan-sanjo` | 近界或多候选 | `26105` |
| `sk:station:kansai:keihan-tofukuji` | 近界或多候选 | `26105` |
| `sk:station:kansai:kintetsu-ksj-006099` | 近界或多候选 | `26107` |
| `sk:station:kansai:kintetsu-ksj-006378` | 近界或多候选 | `26204` |
| `sk:station:kansai:kintetsu-ksj-006711` | 近界或多候选 | `26366` |
| `sk:station:kansai:kintetsu-ksj-006888` | 近界或多候选 | `26214`、`26366` |
| `sk:station:kansai:kintetsu-ksj-007117` | 近界或多候选 | `29201` |
| `sk:station:kansai:kintetsu-ksj-007176` | 近界或多候选 | `29201` |
| `sk:station:kansai:kintetsu-ksj-007258` | 近界或多候选 | `24201` |
| `sk:station:kansai:kintetsu-ksj-007330` | 近界或多候选 | `27109`、`27116` |
| `sk:station:kansai:kintetsu-ksj-007342` | 近界或多候选 | `27115`、`27116` |
| `sk:station:kansai:kintetsu-ksj-007431` | 近界或多候选 | `29209`、`29342` |
| `sk:station:kansai:kintetsu-ksj-007612` | 近界或多候选 | `29203`、`29361` |
| `sk:station:kansai:kintetsu-ksj-007679` | 近界或多候选 | `27222` |
| `sk:station:kansai:kintetsu-ksj-007723` | 近界或多候选 | `29210` |
| `sk:station:kansai:kintetsu-ksj-007777` | 近界或多候选 | `29212` |
| `sk:station:kansai:kintetsu-ksj-007810` | 近界或多候选 | `29206` |
| `sk:station:kansai:kintetsu-kyoto` | 近界或多候选 | `26106`、`26107` |
| `sk:station:kansai:kyoto-subway-ksj-005829` | 近界或多候选 | `26101`、`26103` |
| `sk:station:kansai:kyoto-subway-ksj-005863` | 近界或多候选 | `26101`、`26102` |
| `sk:station:kansai:kyoto-subway-ksj-005929` | 近界或多候选 | `26102`、`26104` |
| `sk:station:kansai:kyoto-subway-ksj-005962` | 近界或多候选 | `26104` |
| `sk:station:kansai:kyoto-subway-ksj-005969` | 近界或多候选 | `26105` |
| `sk:station:kansai:kyoto-subway-ksj-005978` | 近界或多候选 | `26103`、`26105` |
| `sk:station:kansai:kyoto-subway-sanjo-keihan` | 近界或多候选 | `26103`、`26105` |
| `sk:station:kansai:osaka-metro-ksj-007001` | 近界或多候选 | `27117`、`27118` |
| `sk:station:kansai:osaka-metro-ksj-007002` | 近界或多候选 | `27117`、`27118` |
| `sk:station:kansai:osaka-metro-ksj-007030` | 近界或多候选 | `27102`、`27118` |
| `sk:station:kansai:osaka-metro-ksj-007070` | 近界或多候选 | `27118`、`27124` |
| `sk:station:kansai:osaka-metro-ksj-007113` | 近界或多候选 | `27103` |
| `sk:station:kansai:osaka-metro-ksj-007195` | 近界或多候选 | `27128` |
| `sk:station:kansai:osaka-metro-ksj-007260` | 近界或多候选 | `27109`、`27128` |
| `sk:station:kansai:osaka-metro-ksj-007576` | 近界或多候选 | `27120`、`27121` |
| `sk:station:kansai:jr-west-ksj-006152` | 京都旧区界失效 | `26107` |
| `sk:station:kansai:jr-west-ksj-006178` | 京都旧区界失效 | `26107` |
| `sk:station:kansai:jr-west-ksj-006199` | 京都旧区界失效 | `26109` |
| `sk:station:kansai:jr-west-ksj-006229` | 京都旧区界失效 | `26109` |
| `sk:station:kansai:keihan-ksj-006137` | 京都旧区界失效 | `26109` |
| `sk:station:kansai:keihan-ksj-006154` | 京都旧区界失效 | `26109` |
| `sk:station:kansai:keihan-ksj-006169` | 京都旧区界失效 | `26109` |
| `sk:station:kansai:keihan-ksj-006217` | 京都旧区界失效 | `26109` |
| `sk:station:kansai:keihan-ksj-006230` | 京都旧区界失效 | `26109` |
| `sk:station:kansai:keihan-ksj-006231` | 京都旧区界失效 | `26109` |
| `sk:station:kansai:keihan-ksj-006235` | 京都旧区界失效 | `26109` |
| `sk:station:kansai:keihan-ksj-006241` | 京都旧区界失效 | `26109` |
| `sk:station:kansai:keihan-ksj-006245` | 京都旧区界失效 | `26109` |
| `sk:station:kansai:keihan-ksj-006293` | 京都旧区界失效 | `26109` |
| `sk:station:kansai:kintetsu-ksj-006120` | 京都旧区界失效 | `26107` |
| `sk:station:kansai:kintetsu-ksj-006149` | 京都旧区界失效 | `26109` |
| `sk:station:kansai:kintetsu-ksj-006203` | 京都旧区界失效 | `26109` |
| `sk:station:kansai:kintetsu-ksj-006219` | 京都旧区界失效 | `26109` |
| `sk:station:kansai:kintetsu-ksj-006225` | 京都旧区界失效 | `26109` |
| `sk:station:kansai:kintetsu-ksj-006275` | 京都旧区界失效 | `26109` |
| `sk:station:kansai:kintetsu-takeda` | 京都旧区界失效 | `26109` |
| `sk:station:kansai:kyoto-subway-ksj-006102` | 京都旧区界失效 | `26107` |
| `sk:station:kansai:kyoto-subway-ksj-006126` | 京都旧区界失效 | `26107` |
| `sk:station:kansai:kyoto-subway-ksj-006157` | 京都旧区界失效 | `26109` |
| `sk:station:kansai:kyoto-subway-ksj-006192` | 京都旧区界失效 | `26109` |
| `sk:station:kansai:kyoto-subway-ksj-006212` | 京都旧区界失效 | `26109` |
| `sk:station:kansai:kyoto-subway-takeda` | 京都旧区界失效 | `26109` |

</details>

## 4. Contract Requests

无。

## 5. Open-Source & Honesty Self-Check

- [x] 提交只含归属派生脚本、版本化索引、目录与边界、来源及必要的契约和验证。无凭据、`.env`、官方原始压缩包、统计表、运营商原件或 `data/raw/`。
- [x] 已署名的统计边界和版本限制随包发布。空间歧义及过期归属返回 null，未知营业公里保留 null。
- [x] 无 OSM 衍生数据，既有 ODbL 层维持物理隔离。合成几何仅存在于反例夹具。票面固定水印和禁码守卫保持有效。

## 6. Resume Instructions

无待续步骤。由总控按交接协议核验本地分支及报告提交后的最终 SHA，再决定合入。
