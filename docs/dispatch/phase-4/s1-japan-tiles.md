# 派单书 · P4-S1（全国车站、市区町村与 PMTiles 管线）

- **模型**：Claude Opus 5.6 · High
- **署名行**：`Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`
- **分支 / 工作树**：`feat/p4-japan-pmtiles` · `E:\Workteree\SENKIRO\p4-japan-pmtiles`
- **报告**：`docs/dispatch/reports/p4-japan-pmtiles.md`
- **先读**：[README](README.md) §3、§4；`packages/data-japan/{SOURCES.md,scripts/build-japan.ts,src/index.ts}`；`packages/data-pipeline/src/{ksj-national-reader,pmtiles-writer}.ts`；`docs/01-domain-contract-v1.0.md` 的 ID 与来源章节

## 1. 现状

Phase 3.5 已交付全国灰色线网与 47 都道府县轮廓，足迹地图正在使用。原始压缩包在 `E:\Workteree\SENKIRO-raw`（N02-25 与 N03-2026，带 SHA-256 校验）。本单在此之上补齐车站、市区町村和线路属性。

`tiles/japan-national.pmtiles`、`src/generated/national.ts` 与现有导出保持原样，现有测试不得改动断言。

## 2. 交付内容

1. **全国车站目录**：
   - 从 N02-25 读取全部车站，保留线路名、运营者、站组代码和几何，按站组归并。
   - ID 稳定，重跑结果逐字节一致。
   - 与现有关西、关东目录建立对照表：已有车站沿用原 `sk:station` ID，对不上的列入公示表，不强行匹配。
2. **全国市区町村**：从 N03-2026 生成全部市区町村（含政令市的区）的代码、名称、所属都道府县与分级简化边界，并为每个车站判定所在市区町村。边界附近判不准的保留 `null`。
3. **线路属性**：线路名、运营者、事业者种别。名称按来源原文，译名没有核实的不翻译。
4. **PMTiles**：沿用仓内纯 TypeScript 写入器，不引入 tippecanoe。产物与 `pack-index.json` 写到 `E:\Workteree\SENKIRO-packs\tiles\japan\<version>\`，放大级别与图层在报告里说明。提供构建、校验和本地 HTTP Range 预览三个脚本，放 `scripts/tiles/`；另附 R2 部署说明，不实际上传。
5. **PostGIS 导入**：建表语句与导入脚本，用 PGlite 的 PostGIS 扩展实跑验证行数与空间查询。
6. **时刻表适配器**：GTFS 静态数据到现有 `ServiceGraph` 类型的转换，带许可字段。用自造的小型夹具测试，夹具明确标注为合成数据。真实数据源等 P4-W0-R3 的许可结论，本单不下载。

生成的目录数据走独立子路径按需加载，不能经过包的根导出，避免进入网页首包。单个生成文件超过 5 MB 时放仓外，Git 只留清单与校验值。

## 3. ownedPaths

- `packages/data-japan/**`（上面声明保留的文件除外）
- `packages/data-pipeline/src/ksj-national-*.ts`、`packages/data-pipeline/src/index.ts`（只加导出）、`packages/data-pipeline/tests/ksj-national*.test.ts`
- `scripts/tiles/**`
- `docs/dispatch/reports/p4-japan-pmtiles.md`

## 4. 里程碑

- **M1 · 全国车站目录与既有 ID 对照**
- **M2 · 市区町村、线路属性与仓外 PMTiles**
- **M3 · PostGIS 导入与时刻表适配器**

## 5. 验收

- 车站数、站组数、运营者数、市区町村数写进报告，并说明与官方统计口径的差异。
- 抽查至少 20 站，覆盖北海道、冲绳、路面电车、第三部门和同名异站，逐条附判定依据。
- `pnpm check`、两个包的测试与 `pnpm build` 退出 0；入口包体不增加。
