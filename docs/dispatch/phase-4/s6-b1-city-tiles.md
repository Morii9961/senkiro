# 派单书 · P4-S6-B1 城市编译器加固与六城瓦片编译

- **模型**：Claude Opus 5.6 · High
- **署名行**：`Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`
- **分支 / 工作树**：以会话实际目录为准（桌面版创建）
- **前置**：3D V3 已合流（`d128265`）；P4-S6-C 已合入
- **先读**：[README](README.md) §3、§4、§7.6；[四城配置报告](../reports/p4-city-packs.md) §3–§6；[V3-W3 报告](../reports/p35-3dv3-exit.md) §3、§4；`packages/city-3d-compiler/README.md`；[分级标准](../../architecture/3d-tiering-standard.md) §3
- **报告**：`docs/dispatch/reports/p4-city-tiles-build.md`

## 1. 目标

让编译器能稳定编完一座城，并把六城的走廊瓦片全部编好、校验好，放在仓外。本单不接网页，接入是 P4-S6-B 的事。

| 城市 | 配置 | 走廊瓦片（计划值） |
|---|---|---|
| 京都 | `kyoto-station-shijo` | 79 |
| 横滨 | `yokohama-minatomirai` | 66 |
| 名古屋 | `nagoya-meieki-sakae` | 82 |
| 大阪难波 | `osaka-namba` | 57 |
| 大阪梅田 | `osaka-umeda-loop` | 88 |
| 札幌 | `sapporo-chuo` | 46 |

## 2. 交付内容

1. **下载重试**：`http-fetcher.ts` 里解析跳转的请求没有重试，断一次网整城就失败。沿用同文件已有的重试与退避，404 仍立即报错；解析失败时不得把未解析的地址写进缓存。用本地假服务器写测试。
2. **断点续编**：中断后重跑，跳过已编好且校验通过的瓦片。先看现有代码有没有，有就只补测试。
3. **超过 512 MiB 的 GML**：`plateau-source.ts` 一次解码成一个字符串，横滨用 `--scope bbox` 会失败。改成按建筑分段解析。对现有六城的走廊范围，改动前后抽查瓦片的输出必须逐字节相同。
4. **六城编译**：输出到 `E:\Workteree\SENKIRO-packs\<cityId>\`，每城 `compile` 与 `verify` 都要退出 0。包根目录补 `pack-index.json`（README §4，`kind` 为 `city-3d`），用契约包的校验器读回。
5. **数据检查**：每城列出瓦片数、建筑数与 LOD 占比、包大小、最大单块、相邻瓦片接缝高差、地形缺值、耗时、实际数据来源与许可。
6. **全环计划**：为山手线全环与大阪环状线全环各写一份配置，只做计划干跑，报出瓦片数、预计下载量与耗时。不编译，由主控决定何时编。

7. **慢用例**：`city-3d-compiler` 的 `drape.test.ts` 钩子在机器繁忙时会超过 10 秒，给它显式时限，不改断言。

## 3. 注意

- 单进程编译要约 12 GB 内存，**一次只编一城**。用后台命令跑，按城分段。
- `E:\Workteree\.full-test.lock` 存在时不要开始编译；编译期间也不要跑全量测试。Morii 说需要安静时，主控会通知暂停。
- 磁盘剩余约 86 GB。原始下载放现有缓存目录，不进 Git；低于 30 GB 时停下汇报。
- 请求头只用现有的通用客户端标识，不加项目名或联系方式。不注册账号，不绕过访问限制。
- 走廊折线只用来选瓦片，不能当轨道。
- `packages/city-3d-compiler/packs/tokyo-yamanote-west` 是已入库的包，不重编、不改动。

## 4. ownedPaths

- `packages/city-3d-compiler/{src,tests}/**`、`packages/city-3d-compiler/README.md`
- `packages/city-3d-core/src/city-packs/*.json`（只新增两份全环配置）、`builtin-city-packs.ts`、`packages/city-3d-core/tests/**`
- 主控 2026-12-24 追加：`packages/world-3d-motion/tests/smooth-track.test.ts`（只在内置城市清单加两份全环配置，阈值不动）；`packages/world-3d-runtime/src/street-glow.ts`（只改第 5 行注释里的城市名）
- 仓外 `E:\Workteree\SENKIRO-packs\{六城}\`
- 本单报告

不碰 `packages/world-3d-runtime/**` 与 `apps/web/**`。新增内置配置会让运行时的 `city-agnostic.test.ts` 多查几个地名；它失败时写进报告，不改运行时。

## 5. 里程碑

- **M1 · 重试与断点续编**：测试通过，提交后先合入一次。
- **M2 · 分段解析**：横滨 `bbox` 范围能解析，走廊输出不变。
- **M3 · 六城瓦片**：六城编译与校验通过，数据表写进报告。
- **M4 · 全环配置**：两份配置与干跑结果。

每个里程碑提交一次。全部完成后按 README §3 第 11、12 条合入并汇报。
