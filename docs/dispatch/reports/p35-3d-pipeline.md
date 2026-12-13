# Dispatch Report — P3.5-3D-W1-S2（第一段 M1 检查点）

- **Work Order**: `P3.5-3D-W1-S2`（PLATEAU/GSI 离线空间编译器、共面贴地与走廊分块产线）
- **Status**: `CHECKPOINT_M1`（第一段 M1 已绿灯完成并停在检查点，等待 `P3.5-3D-W1-S1` 合入 `integration/phase-3.5-3d` 后接 `@senkiro/rail-3d-core` 续做 M2/M3）
- **Branch**: `feat/p35-3d-pipeline`
- **Worktree**: `E:\Workteree\SENKIRO\p35-3d-pipeline`
- **Integration Target**: `integration/phase-3.5-3d`
- **Base Commit**: `a9ec15f43d00b0bc7ac72353a558a14bb52d9889`
- **M1 Implementation Commit**: `ec861a4c8d2a4f1aa2ee3011e70ae0857f67761b`
- **Model Used**: `Gemini 4 Neon`

---

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths` + `HANDOFF_PROTOCOL.md` §2.1 允许的 `pnpm-lock.yaml` 仅新增本包 importer 登记（零新增外部 npm 依赖、零修改根 `package.json`）：`YES`
- `git diff --name-only a9ec15f43d00b0bc7ac72353a558a14bb52d9889...HEAD`（含本报告）：
  - `docs/dispatch/reports/p35-3d-pipeline.md`
  - `packages/rail-3d-pipeline/package.json`
  - `packages/rail-3d-pipeline/src/build-key.ts`
  - `packages/rail-3d-pipeline/src/cli.ts`
  - `packages/rail-3d-pipeline/src/coords.ts`
  - `packages/rail-3d-pipeline/src/dedup.ts`
  - `packages/rail-3d-pipeline/src/gsi-dem.ts`
  - `packages/rail-3d-pipeline/src/index.ts`
  - `packages/rail-3d-pipeline/src/license-gate.ts`
  - `packages/rail-3d-pipeline/src/png.ts`
  - `packages/rail-3d-pipeline/src/tiles3d/b3dm.ts`
  - `packages/rail-3d-pipeline/src/tiles3d/draco.ts`
  - `packages/rail-3d-pipeline/src/tiles3d/glb.ts`
  - `packages/rail-3d-pipeline/src/tiles3d/math.ts`
  - `packages/rail-3d-pipeline/src/tiles3d/parser.ts`
  - `packages/rail-3d-pipeline/src/tiles3d/tileset.ts`
  - `packages/rail-3d-pipeline/src/tiles3d/types.ts`
  - `packages/rail-3d-pipeline/src/tiles3d/wall-stripper.ts`
  - `packages/rail-3d-pipeline/tests/dem-dedup-buildkey.test.ts`
  - `packages/rail-3d-pipeline/tests/fixtures.ts`
  - `packages/rail-3d-pipeline/tests/license-gate.test.ts`
  - `packages/rail-3d-pipeline/tests/tiles3d.test.ts`
  - `packages/rail-3d-pipeline/tsconfig.build.json`
  - `packages/rail-3d-pipeline/tsconfig.json`
  - `packages/rail-3d-pipeline/vitest.config.ts`
  - `pnpm-lock.yaml`（仅新增 `packages/rail-3d-pipeline` 的 13 行 workspace importer 登记，全部指向锁文件既有包版本 `@senkiro/contracts` / `three@0.187.0` / `@types/node@^24.19.4`，未下载任何新包）

---

## 2. Milestones Completed

- [x] **M1（检查点已达成）**：来源登记门禁与 PLATEAU/GSI 解析基座
  1. **离线包骨架与 CLI**：新建 `packages/rail-3d-pipeline`（`@senkiro/rail-3d-pipeline`，纯离线 Node CLI `senkiro-rail-3d-pipeline`，`apps/web` 无任何引用，绝不进入 Web 静态包）。提供 `gate`、`inspect-tile`、`build-key` 三个离线子命令。
  2. **授权与 ODbL 硬门禁**（`src/license-gate.ts`）：读取并校验 `docs/3d-research/spatial-sources.json`；严格检查合法 `SkId<'source'>`、权利人、许可版本、获取日期、归因文案、撤回路径、哈希策略、`verificationStatus`（无条件拦截 `unverified`，默认拦截 `partial`）与输入校验哈希（缺失或失配硬中止）；拦截全部 `forbiddenSources`（样本 A 媒体、B 派生 TKY1、C 未列明标识、E 无许可仓库/`Xbot.glb`/`.fgb`）；在 `main-package` 目标下拦截 ODbL 1.0 源及 `.osm.pbf`/`.odbl.` 路径偷渡（仅在 `odbl-isolated` 且文件名含 `.odbl.` 时允许独立隔离输出），同时正确放行仓库自有 `AGPL-3.0-only` 程序化资产。
  3. **3D Tiles 1.0 (`.b3dm`) / 1.1 (`.glb`) 双轨解析器与 Q3 墙面剥离**（`src/tiles3d/*`）：
     - 按 Q2 以 `tileset.json` 的 `asset.version`、叶子 URI 扩展名与二进制魔数（`b3dm` vs `glTF`）双轨分发，绝不信任目录 `format_version`；支持 `Float64` 矩阵级联与走廊 WGS84 包围盒裁剪。
     - 兼容 `FeatureTable.RTC_CENTER`（JSON 与二进制）与 `extensions.CESIUM_RTC.center` 双路径 `Float64` 叠加；支持 `EXT_mesh_features` + `EXT_structural_metadata`（`STRING`/`SCALAR`/`BOOLEAN`/`ENUM` 二进制属性表解码）、`EXT_texture_webp`（VP8/VP8L/VP8X 尺寸与体积解析）、`KHR_draco_mesh_compression`（内置复用 `three@0.187.0` 自带 Apache-2.0 glTF Draco WASM 解码器并支持注入 `DracoDecoderAdapter`）。
     - 按 Q3 基于局部垂线法向划分屋顶/墙面/底面三角网，剥离冗余斜拍墙面 WebP 图集并精确核算剥离字节数，保留建筑屋顶几何、2D 外包轮廓与全部语义元数据（`gml:id`、用途、实测高度、层数等）。
  4. **三区去重、GSI DEM5A/10B 空值插补与确定性 BuildKey**（`src/dedup.ts`、`src/png.ts`、`src/gsi-dem.ts`、`src/build-key.ts`）：
     - 按 Q4 对 `13104 + 13113 + 13114` 三区按规范 `gml:id` 确定性去重（LOD 优先 > 三角面完整度 > `13104 > 13113 > 13114` > URI），默认排除缓冲外 `13116`（豊島区）。
     - 纯 TS 零依赖 PNG 编解码器（`node:zlib` + CRC32 校验）+ GSI 標高タイル解码器：严格将 `0x800000`（`RGB 128,0,0`）判为 `NA`（严禁置 `0 m`），自动回退父级 `dem_png` (DEM10B) 双线性插补并输出独立 `waterSurfaceMask`，无法回退时保持 `NaN` + `DEM_SOURCE_UNRESOLVED_NA`；提供 `buildSharedBorderGrid` 跨块 1 圈共享边界预留；强制标记 `heightKind: 'orthometric_tp'` 防重扣大地水准面高 `N`。
     - 实现 RFC 风格规范化 JSON 哈希与确定性增量 `BuildKey`：`SHA256(catalogRecord.url + tilesetJsonCanonicalHash + gsiTileSha256 + transformVersion + schemaVersion + licenseRegistryHash)`（不依赖不稳定弱 `ETag`），并提供 `diffBuildKeyMaps` 增量重编差异计算。
  5. **解耦坐标转换注入接口**（`src/coords.ts`）：定义 `SpatialCoordinateTransformer`、`ElevationColumns`（7 栏分离高程结构）与 `HeightConversionInvariantError`（对 `orthometric_tp` 再次扣 `N` 立即抛错），提供 M1 解耦参考适配器供离线单测与检查，待 `W1-S1` 合入后无缝注入正式 `@senkiro/rail-3d-core`。
- [ ] **M2（待 W1-S1 合入后续做）**：接入 `@senkiro/rail-3d-core`、共三角面贴地切分、铁路净空避让、`conflicts.json` 与 256 m 走廊分块
- [ ] **M3（待 W1-S1 合入后续做）**：新建 `packages/data-tokyo-3d` 合成压力夹具与新大久保→新宿精简首发走廊包及体积/性能实测报告

---

## 3. Verification Results (Real Runs Only)

全部命令均在 `E:\Workteree\SENKIRO\p35-3d-pipeline`（`feat/p35-3d-pipeline`）真实执行：

| 命令 | 退出码 | 实测摘要 |
|---|---:|---|
| `pnpm install --frozen-lockfile`（开工基线核对） | `0` | All 15 workspace projects up to date |
| `pnpm install --prefer-offline`（新增本包后关联 workspace） | `0` | 16 workspace projects linked，`downloaded 0, added 0`，`pnpm-lock.yaml` 仅新增 13 行 importer 声明 |
| `pnpm check`（根目录 `biome check --error-on-warnings . && turbo run typecheck`） | `0` | 686 files checked (0 errors, 0 warnings); 15/15 packages typechecked |
| `pnpm --filter @senkiro/rail-3d-pipeline test` | `0` | 3 test files passed, 15/15 tests passed（授权门禁/禁区/ODbL、3D Tiles 1.0/1.1 + RTC/CESIUM_RTC + Draco + WebP + 墙面剥离、GSI DEM5A/10B + waterSurfaceMask + 防重扣、三区去重、BuildKey 与离线 CLI） |
| `pnpm --filter @senkiro/rail-3d-pipeline build` | `0` | `tsc -p tsconfig.build.json` 零错误产物生成至 `dist/` |
| `node packages/rail-3d-pipeline/dist/cli.js gate --registry docs/3d-research/spatial-sources.json --sources "sk:source:plateau:13104-bldg-lod2-2025,sk:source:plateau:13113-brid-lod2-2025,sk:source:plateau:13114-bldg-tran-2025"` | `0` | 输出 `"passed": true` 及完整归因与 `catalogSnapshotSha256` |

- **未执行项说明**：`pnpm --filter @senkiro/data-tokyo-3d test`、`pnpm build`（全仓含 Web 端）、`pnpm test:e2e` 与走廊分块体积/耗时实测属于 M2/M3 范围（当前处于 M1 检查点，尚未创建 `packages/data-tokyo-3d` 且未改动任何 Web/既有包源码）。

---

## 4. Contract Requests

- **None**。本轮 M1 零新增外部 npm 依赖（仅复用锁文件已有的 `three@0.187.0` 内置 Apache-2.0 glTF Draco WASM 解码器与 `@types/node@^24.19.4`）；坐标转换已通过 `SpatialCoordinateTransformer` 接口解耦，待 `W1-S1` 合入后在 M2 直接桥接 `@senkiro/rail-3d-core`。

---

## 5. Open-Source & Honesty Self-Check

- [x] 零 API Key、Token、`.env`、原始 CityGML/3D Tiles 大文件或外部受限二进制入库（单测全部使用纯内存合成轻量夹具）
- [x] 未在 `E:\SENKIRO`（`main`）或 `E:\SENKIRO\worktrees\integration-phase-3.5` 写入任何文件
- [x] 严格隔离 `forbiddenSources` 与 ODbL 1.0 资产，不虚构任何未实测数据（M2/M3 走廊交付体积与编译耗时明确标为待 M2/M3 实测）
- [x] 每笔提交正文后空一行仅含实际执行者 `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`，经 `git log -1 --format=%(trailers)` 核对无误

---

## 6. Resume Instructions（M2/M3 续做指引）

1. 待总控通知 `P3.5-3D-W1-S1`（`@senkiro/rail-3d-core`）已合入 `integration/phase-3.5-3d` 后，在 `E:\Workteree\SENKIRO\p35-3d-pipeline` 执行 `git merge integration/phase-3.5-3d`。
2. 在 `packages/rail-3d-pipeline/package.json` 接入 `"@senkiro/rail-3d-core": "workspace:*"`，为 `SpatialCoordinateTransformer` 提供 `@senkiro/rail-3d-core` 正式双精度 Zone IX / TP（`H = h - N` 防重扣）适配器，替换测试外的默认参考适配器。
3. 推进 **M2**（共三角面贴地切分器、建筑裙边、铁路净空避让、`conflicts.json`、256 m 走廊分块与 R-tree / 只读 `manifest.json`）与 **M3**（新建 `packages/data-tokyo-3d` 合成压力夹具与精简新大久保→新宿首发走廊包，补齐体积/耗时/RSS/边界接缝实测报告）。
