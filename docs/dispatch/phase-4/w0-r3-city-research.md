# 派单书 · P4-W0-R3（重点城市数据源与许可）

- **模型**：Claude Sonnet 5.6 · High
- **署名行**：`Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`
- **分支 / 工作树**：`feat/p4-w0-city-research` · `E:\Workteree\SENKIRO\p4-w0-city-research`
- **ownedPaths**：`docs/dispatch/phase-4/research/cities.md`、`docs/dispatch/reports/p4-w0-city-research.md`
- **先读**：[README](README.md) §3 共同规则；`packages/city-3d-core/src/city-pack-config.ts` 与 `src/city-packs/` 的三份现有配置

## 1. 城市 3D 数据（供 P4-S6-C 直接填配置）

城市：京都、横滨、神户、名古屋、函馆；并复核札幌、大阪（难波）、东京（大手町）现有或需扩充的范围。

每城记录 `CityPackConfig` 需要的全部字段：平面直角坐标系分带、PLATEAU 目录 ID、行政区代码、LOD、年度、可访问的数据网址、CityGML 压缩包网址、Geofabrik 分区、GSI DEM 与航拍覆盖、枢纽坐标与来源、归因文本。网址逐个实际请求，记录状态码与日期。

某城没有 PLATEAU 数据时（函馆尤其要查清），直接写明，并列出可合法使用的替代来源。

## 2. 公开时刻表数据（供 P4-S1）

逐个核对重点城市的铁道、地铁与路面电车运营商：

- 有没有公开的 GTFS、GTFS-JP 或 ODPT 数据
- 许可名称、能否再分发、能否商用、要不要注册或密钥、更新频率
- 实际内容是铁道还是只有公交

结论分三类：可直接使用、需要密钥、没有公开数据。不注册账号，不申请密钥。

## 3. 站内图来源（供 P4-S6-D）

名古屋、三宫、札幌与大通、函馆、东京与大手町、难波。每站列出各运营商的官方构内图页面、无障碍设施页面与使用条款，简述楼层与换乘关系，并标出各来源互相矛盾或没有资料的地方。横滨由 P4-S6-A 自行调查，不必重复。

## 4. 里程碑

- **M1 · 五城 3D 数据字段**
- **M2 · 时刻表数据许可表**
- **M3 · 六处枢纽的站内图来源**
