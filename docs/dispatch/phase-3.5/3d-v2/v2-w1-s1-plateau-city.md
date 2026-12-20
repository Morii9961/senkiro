# 派单书 · P3.5-3D-V2-W1-S1（东京都心 7 区真实 PLATEAU 2025 流式 + GSI 5 m 地形 + 四时段写实城市着色器）

- **单号**：`P3.5-3D-V2-W1-S1`
- **所属波次**：SENKIRO 3D v2 · Wave 1（真东京 3D 引擎核心三路并行 · 路 ①）
- **指定执行模型**：**Gemini 4 Neon**
- **署名行（唯一允许，正文后空一行）**：
  `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`
- **Base Branch**：`integration/phase-3.5-3d`（已含 Wave 6 封板功能线、`V2-W0-S1` 东京 7 区实测台账与 `V2-W0-S2` JS Worker 修复）
- **Target Branch / Worktree**：`feat/p35-3dv2-plateau-city` · `E:\Workteree\SENKIRO\p35-3dv2-plateau-city`
- **交接报告**：`docs/dispatch/reports/p35-3dv2-plateau-city.md`

---

## 1. 目标与核心铁律

彻底落实 3D v2 视觉铁律 #1（**零假数据伪装**），替代 v1 中 `corridor-spec.ts` 那 13 个手写矩形盒子，打造**可实时流式加载东京都心 7 区真实 PLATEAU 2025 建筑群 + GSI 5 m 地形**的 WebGL2 城市底座：

1. **真实 PLATEAU 2025 3D Tiles 实时流式引擎（消费 `v2-tokyo-core-plateau.json`）**：
   - 在 `packages/rail-3d-scene` 接入 `3d-tiles-renderer`（按需安装，仅限 `packages/rail-3d-scene/package.json`，绝不泄漏进 `apps/web` 首包），严格消费 `docs/3d-research/v2-tokyo-core-plateau.json` 的 60 条 2025 年度实测 URL（**弃用**旧 `spatial-sources.json` 中新宿 3 条已脱离目录的旧 URL）。
   - **严格遵守 `V2-W0-S1` CORS 实测约束**：所有浏览器端请求必须使用 `mode: "cors"`、`credentials: "omit"`、**不附加任何自定义请求头**、**不依赖 `Range` 字节分片**；同时按每个 `tileset.json` 实测 `asset.version` 双轨解析 `1.0`（`.b3dm` + `CESIUM_RTC`）与 `1.1`（`.glb` + `EXT_mesh_features` / `EXT_structural_metadata`，覆盖台东区 10 层与涩谷 `brid_lod2`），并接入 Draco（59/60 样本使用）与 WebP 纹理（17/60 图层使用）解码器。
   - **双尺度视距预算与裁剪**：
     - 宏观东京沙盘（Tokyo Core 7 区）：按相机视锥 + SSE（Screen Space Error）动态流式加载 LOD1/LOD2 建筑群与桥梁，默认新宿窗口真实建筑 `≥ 1,500` 栋、东京都心 7 区按视距流式覆盖 `≥ 20,000` 栋；
     - 近景英雄景箱裁剪盒（Hero Cutout Volume）：暴露确定性裁剪区域接口（默认支持新宿大ガード 300 m 景箱与涩谷十字路口 300 m 景箱坐标框，来自 `docs/3d-research/v2-hero-anchors-and-corridors.json`），当进入英雄景箱模式时平滑隐藏框内重叠的粗略 PLATEAU 建筑并无缝衔接四周真实东京天际线（零穿模、零空白断崖）。
   - **坐标与高程单次扣 N 红线**：统一以 `EPSG:6677`（`TOKYO_CORRIDOR_FRAME`）双精度偏移落位到局部浮窗原点（防止 Float32 抖动）；PLATEAU 椭球高统一执行单次大地水准面扣除 `H = h - N` 对齐 Tokyo Peil（TP）正高，严禁重扣或对 GSI DEM 扣 N。
2. **GSI 5 m DEM（`dem5a_png` + `dem_png` 10B 缺值回退）真实地形底座**：
   - 实现东京都心 7 区范围的按需地形瓦片网格构建器（解码 GSI PNG 编码高程，严格将 `0x800000` NA 空值回退到 `dem_png` 10B 双线性插补，保留独立水体掩膜，严禁将 NA 置 0 m）；
   - 实现高程查询接口 `sampleTerrainElevationTpM(eastM, northM)` 供下游自由相机防穿地与街景贴地消费，同时提供离线合成测试夹具保证单元测试无网可跑、零外网依赖。
3. **统一四时段写实东京城市着色器（供 PLATEAU 建筑与地形共用）**：
   - 继承并升级 v1 四症状修复成果（无白地表、零闪烁、无夏至硬编码）：对保留原始纹理的 LOD2 建筑与无纹理建筑提供统一 PBR / 物理光照兼容着色器覆写钩子：
     - 日间保留真实屋顶/外墙低饱和度层次与柔和天光；
     - 落日/蓝调/夜景按太阳高度角平滑点亮分栋/分层确定性暖白/冷白夜窗（按稳定建筑 ID/空间种子分批亮灯，配合 `V2-W1-S2` 的选择性 HDR Bloom 阈值输出高光）；
     - 保留高度编码街灯照地接口，防止高架与地面跨层串光；
     - 严格挂载 `GpuResourceRegistry` 回收，连续 10× mount/dispose 零残留。

### 严格隔离边界（与 `W1-S2` / `W1-S3` 并行零冲突）
- **严禁修改** `packages/rail-3d-scene/src/engine.ts`、`packages/rail-3d-scene/src/index.ts`（统一由 Wave 1 合入集成线后再导出总装，或仅在各自新建子模块内导出完整类型与工厂函数）、`packages/rail-3d-scene/src/camera/**`、`packages/rail-3d-scene/src/lighting/**`、`packages/rail-3d-assets/**`、`packages/rail-3d-core/**`、`apps/web/**`；
- **严禁**把原始 PLATEAU 瓦片或大体积二进制提交入库；
- **严禁**改动 `E:\SENKIRO` 或 7 棵未合入的 Astra 先行树；不合并、不推送。

---

## 2. `ownedPaths`（独占写区）

- `packages/rail-3d-scene/src/plateau/**`（新建：PLATEAU 7 区配置注册表、直连 CORS `3d-tiles-renderer` 封装、1.0/1.1 双轨解析、英雄景箱裁剪盒、四时段建筑材质覆写与显存 LRU 预算器）
- `packages/rail-3d-scene/src/terrain/**`（新建：GSI DEM5A/10B 瓦片解码与网格构建器、`sampleTerrainElevationTpM` 查询器、离线合成夹具）
- `packages/rail-3d-scene/tests/v2-w1-s1-*.test.ts`（新建：离线全覆盖单测，含 CORS 请求参数断言、1.0/1.1 双轨、英雄裁剪盒、NA 空值回退、四时段夜窗、10× 显存释放）
- `packages/rail-3d-scene/package.json`（仅允许新增 `3d-tiles-renderer` 依赖与 `./plateau` / `./terrain` subpath exports）
- `pnpm-lock.yaml`（由 `pnpm install` 同步锁定；若与 `W1-S2` 合并时冲突由主控统一重锁）
- `docs/dispatch/reports/p35-3dv2-plateau-city.md`（标准交接报告）

---

## 3. 原子里程碑（M1 / M2 / M3）

- **M1 · 依赖接入、7 区台账消费与 CORS 安全封装**：
  - 安装 `3d-tiles-renderer`，编写 `packages/rail-3d-scene/src/plateau/registry.ts`（直接映射 `v2-tokyo-core-plateau.json` 与 `v2-hero-anchors-and-corridors.json`）及 CORS 安全 fetch 适配器（强断言 `mode: "cors"`, `credentials: "omit"`, 禁自定义头与 Range 依赖）与双精度 `EPSG:6677` → 局部浮窗坐标变换 + 单次扣 N 守卫。
- **M2 · PLATEAU 3D Tiles 流式管理器、英雄景箱裁剪与 GSI 5 m 地形**：
  - 实现 `TokyoPlateauCityLayer`（支持 7 区动态视锥/SSE 调度、1.0 `.b3dm` & 1.1 `.glb` + Draco/WebP、英雄景箱裁剪盒、LRU 显存上限与 `GpuResourceRegistry` 回收）；
  - 实现 `GsiTokyoTerrainLayer`（DEM5A/10B 空值插补、水体掩膜、`sampleTerrainElevationTpM`）。
- **M3 · 四时段写实城市着色器、离线单测与实网抽检证据**：
  - 实现统一四时段建筑着色器（支持正午/落日/蓝调/夜景太阳高度角驱动 + HDR Bloom 发光门限 + 兼容档简化模式）；
  - 跑通 `pnpm check`、`pnpm --filter @senkiro/rail-3d-scene test`、`pnpm build`；可选用只读 Node 探测验证 1 个新宿 LOD2 tileset 实包初始化（不入库二进制）；提交报告 `docs/dispatch/reports/p35-3dv2-plateau-city.md` 并回交 `READY_FOR_MERGE`。
