# 派单书 · P4-S6-C（京都、横滨、名古屋与大阪难波的城市包配置）

- **模型**：Claude Opus 5.6 · High
- **署名行**：`Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`
- **分支 / 工作树**：由桌面版建立，以会话实际目录为准；基线是 `integration/phase-4`
- **报告**：`docs/dispatch/reports/p4-city-packs.md`
- **先读**：[README](README.md) §3 共同规则；`docs/dispatch/phase-4/research/cities.md` §1 全文；`packages/city-3d-core/src/{city-pack-config,builtin-city-packs,jprcs}.ts` 与现有三份 JSON；`packages/city-3d-compiler/README.md`、`src/cli.ts`

## 1. 目标

新增四份可编译的城市包配置，让 P4-S6-B 拿到就能编瓦片。每个网址、坐标和行政区代码都有来源，不靠猜。

## 2. 交付内容

1. **三份新配置**：`kyoto-station-shijo`、`yokohama-minatomirai`、`nagoya-meieki-sakae`。以调研 §1.3–§1.5 的草案为底稿，逐项复核后再写入，不直接照抄。
2. **大阪难波** `osaka-namba`：按调研 §1.8 的 bbox 与行政区新建一份，不扩大 `osaka-umeda-loop`。
3. **登记**：四份都加进 `builtin-city-packs.ts`，排在现有三份之后。
4. **复核项**，每份配置都要做：
   - 分带、原点、bbox 与行政区代码互相吻合；各行政区覆盖 bbox 的比例写进报告，没有列入的区要说明。
   - `stationHeroAnchors` 的 `stationRef` 在现有目录或 `@senkiro/data-japan` 里真实存在，并与坐标对得上；对不上写 `null`。
   - 线路走向与车站顺序对照地图核对。
   - 每个数据网址当天请求一次，记录状态码。
   - 归因齐全，每个数据集和锚点都能找到对应条目。
5. **编译可行性**：先看编译器现有命令支持什么。能只编一小块就每城试编一块，输出到 `E:\Workteree\SENKIRO-packs\city-trial\<cityId>\`，不进 Git；做不到就写明卡在哪一步。单个源文件超过 1 GB 的不下载，先写进报告。

## 3. ownedPaths

- `packages/city-3d-core/src/city-packs/` 下的四个新文件
- `packages/city-3d-core/src/builtin-city-packs.ts`
- `packages/city-3d-core/tests/city-pack-config.test.ts`
- `packages/{city-3d-compiler,world-3d-motion}/tests/**`：仅当现有用例因内置城市变多而失败时，改成同样严格的断言，并在报告里逐条说明
- `docs/dispatch/reports/p4-city-packs.md`

现有三份 JSON、`city-pack-config.ts` 的 schema 和编译器源码都不改。

## 4. 里程碑

- **M1 · 京都、横滨、名古屋三份配置与登记**
- **M2 · 大阪难波配置**
- **M3 · 编译可行性与报告**

每个里程碑通过本包测试后提交。

## 5. 必须有的测试

- 四份新配置都通过 `parseCityPackConfig`，分带与罗马数字编号正确。
- 原点与全部枢纽、锚点落在 bbox 内；锚点两两距离与已知营业公里大致相符（写明容差和依据）。
- 每个非空 `stationRef` 在目录中存在，坐标差在写明的容差内。
- 内置城市 ID 不重复，原有三份的顺序和内容不变。

## 6. 验证与回交

- 按 README §3 第 11 条自己检查并合入 `integration/phase-4`，在集成树跑 `pnpm check`、`pnpm test`、`pnpm build`，记录真实退出码。不碰 `main`，不推送。
- 确认网页入口包体没有变大。
- 报告列出：四城各自的数据年度与 LOD、已知缺口（如名古屋没有 LOD3）、给 P4-S6-B 的编译命令与预计下载量。

## 7. 不做

- **神户、函馆**：两地没有 PLATEAU 数据，现行格式要求至少一项。本单不放宽格式，也不用别的建筑来源顶替；等 3D V3 合流后另开一单处理。
- 札幌补东区建筑：要改现有 JSON，同样等合流后做。
- 东京大手町：由 3D 线的都心七区瓦片包覆盖。
- 完整瓦片编译、网页接入（P4-S6-B）。
