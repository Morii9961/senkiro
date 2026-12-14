# P3.5-3D-W2-S1 · 程序化铁路与站场 3D 建模（道床、高架、站台与合批装配）

| 正式单号 | 波次 | 执行模型 | 工作树 / 分支 | 放行前提 |
|---|---|---|---|---|
| `P3.5-3D-W2-S1` | Wave 2（程序化 3D 建模主力） | **Gemini 4 Neon** | `E:\Workteree\SENKIRO\p35-3d-model-rail` / `feat/p35-3d-model-rail` | **已合入 `68a2d27`（候选 `8e3c75e`；后续若 `W1-S4 R1` 新增独立挂件键再补轻适配）** |

**来由**　按 Morii 指示，除 Blender 精模由 Astra 专项制作外，**更大体量的程序化 3D 建模由 Gemini 4 Neon 承担**。[技术预研](technical-research.md) §2.1、§2.3、§7 指出：连续走廊的轨道、轨枕、道床/路堤、高架桥、接触网导线、站台边沿/铺装/盲道必须沿 `@senkiro/rail-3d-core` 同一套弧长采样帧扫掠生成，并按块共用端环，才能做到跨块无缝、米制 UV 不跳变、且将 `W1-S4` 的精模构件按精确锚点实例化装配。

**要做的事（M1 / M2 / M3 原子里程碑）**
- **M1 · 沿轨扫掠几何建模器（道床、钢轨、轨枕、接触网与高架结构）**
  1. 在 `packages/rail-3d-assets/src/rail/**` 实现通用米制 UV 断面扫掠引擎（独立实现，借鉴 A `geometry.ts`/`way.ts` 思路），消费 `@senkiro/rail-3d-core` 的双精度轨迹采样帧：
     - 分别建模 **道床/路堤边坡**、**标准 1,067 mm 窄轨双钢轨断面**、**实例化混凝土轨枕与扣件**、**接触网承力索与接触线**、**高架桥护栏/隔音墙/桥面边梁**；
     - 跨块接缝共用端环顶点与连续米制 `v = s / tileLength`，杜绝接缝裂口与 UV 跳变；
     - 支持山手线外环及并行线（埼京/湘南新宿/中央总武/西武新宿）的轻量化背景股道实例化表达（不伪造未核实道岔）。
- **M2 · 三档站台模板程序化建模与 Astra 精模装配器**
  1. 在 `packages/rail-3d-assets/src/station/**` 实现技术预研 §5.4 的三档站台模板生成器（通过站 / 普通停靠站 / 重点枢纽站外片段）：
     - 程序化生成站台主体、防滑边沿、米制混凝土铺装、黄色触觉盲道带、楼梯开口围护与地下/进棚过渡遮挡壳；
     - 消费 `W1-S4`（Astra）的雨棚桁架、站牌、家具、屏蔽门模块与大ガード钢桥 GLB，按 `W0-S2` 锚点精确计算实例化矩阵；
     - 为站牌提供清晰动态 Canvas/文字贴图接口（隔离色调映射、确保「新大久保 JY16 / 新宿 JY17 / 14 番线」在近中景清晰可读），柱牌位置校验无遮挡。
- **M3 · 几何合批、实例化优化与单测验证**
  1. 实现材质分桶与静态几何合批（借鉴 C `batch.ts` 思路：自动保留 `InstancedMesh` 与多材质、兼容不透明油漆走顶点色），确保单站场与走廊区段总 Draw Call 严控在预算内。
  2. 在 `packages/rail-3d-assets/src/index.ts` 追加导出，编写 `tests/procedural-rail.test.ts` 验证：断面端环闭合性、1,067 mm 轨距与米制 UV 单调性、合批前后包围盒一致、无 NaN/Infinity 顶点、Draw Call 缩减比例。

**ownedPaths**
- `packages/rail-3d-assets/src/rail/**`
- `packages/rail-3d-assets/src/station/**`
- `packages/rail-3d-assets/src/index.ts`（仅追加导出）
- `packages/rail-3d-assets/tests/procedural-rail*.test.ts`
- 报告：`docs/dispatch/reports/p35-3d-model-rail.md`

严禁修改 `blender-src/**`、`assets/glb/**` 或 `@senkiro/station-3d`。

**验收**
- 根目录 `pnpm check`、`pnpm --filter @senkiro/rail-3d-assets test`、`pnpm build` 退出 0。
- 报告附轨床/桥段/新大久保与新宿站外装配的网格与 Draw Call 统计，确认跨块接缝误差与 UV 连续性达标。

## Wave 0 + W1-S1 / W1-S4 / W2-S3 裁定细项（总控 2026-12-13 冻结）

1. **零新增依赖直接消费已合入基座**：
   - `packages/rail-3d-assets/package.json` 已具备 `@senkiro/contracts`、`@senkiro/data-tokyo-3d`、`@senkiro/rail-3d-core`、`three@0.187.0` 与 `@types/three@0.187.0`，本单**无需且不得改动 `package.json` 或 `pnpm-lock.yaml`**。
   - 沿 `@senkiro/rail-3d-core` 弧长采样帧扫掠 1,067 mm 窄轨双钢轨、道床/路堤边坡、实例化混凝土轨枕与扣件、接触网导线（**接触线高度须匹配 E235 R1 受电弓升弓高度 `5.18 m`**）、高架桥护栏/隔音墙/桥面边梁及山手线外环/并行线轻量化背景股道（严禁伪造未核实道岔）；与 `W1-S2` 新大久保 `CP-02` 北延 `240 m` 起步缓冲保持连续无断口。
2. **消费 `W1-S4` 精模清单与严守站台门禁令**：
   - 直接消费 `packages/rail-3d-assets/src/manifests/corridor-hero.ts` 导出的 `corridorHeroAssets`（14 件 GLB：`canopy` 6 m 节距 / 吊点 `Y=3.42 m, Z=±2.3 m`、`station-sign`、`track-sign`、`wayfinding`、`bench`、`information`、`stair-guard`、`oguard` 16 m 跨 / 墩 `X=±7.6 m`、`okubo` 12 m 跨、`pier` 埋深 `-8 m`、`portal`、`signal`、`stop-marker`、`platform-door`）；
   - 按 `W0-S2` 与 `corridorHeroAssets.platformDoor` 硬约束：**新宿 14 番线（`none`）与新大久保 2 番线（缺逐门核测坐标）在首发走廊装配中均严禁摆放屏蔽门模块**，仅保留通用三档站台模板对未来已核实站台的可选挂点；
   - 新宿 14 番线站台居东侧（`+Z` 朝西侧股道，南行航向约 `172.6° SSE`）、新大久保 2 番线站台居西侧（旋转朝轨，禁用负缩放）；站牌 `*_canvas` 材质槽输出独立于色调映射（`toneMapped: false`）的高对比三语/日英文字与山手绿条（`#80C241`），确保立柱/灯具不遮牌。
3. **材质前缀与对接 `W2-S3` 适配器**：
   - 本单程序化铁路与站台底盘材质前缀统一 `mat_rail_*`（Astra 精模实例保留 `mat_stn_*` / `mat_bridge_*`）；
   - 只读参考 `packages/rail-3d-scene/src/adapters/world-adapters.ts` 中的 `ProceduralRailAdapter` 契约，使导出装配函数在 `W2-S3` 第二段总装时可零摩擦直接接入；
   - 在 `packages/rail-3d-assets/src/index.ts` 仅按 Biome 字母序追加 `rail` 与 `station` 导出行，严禁触碰 `city/**`、`shaders/**`、`blender-src/**`、`assets/glb/**`、`src/manifests/**` 或 `@senkiro/station-3d`。

## 独立窗口启动词（总控定稿 · 2026-12-13 正式放行）

```text
你负责 SENKIRO Phase 3.5 3D 并行线程序化 3D 建模任务 P3.5-3D-W2-S1「程序化铁路与站场 3D 建模（道床、高架、站台与合批装配）」，执行模型 Gemini 4 Neon。在 E:\Workteree\SENKIRO\p35-3d-model-rail 打开独立窗口，分支 feat/p35-3d-model-rail。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile。若目录不存在，执行 git -C "E:\SENKIRO\worktrees\integration-phase-3.5-3d" worktree add "E:\Workteree\SENKIRO\p35-3d-model-rail" feat/p35-3d-model-rail 自行挂出。严禁在 E:\SENKIRO（main 检出）或 E:\SENKIRO\worktrees\integration-phase-3.5（功能线集成树）中写入，也不得改动 packages/rail-3d-assets 下 city/**、shaders/**、blender-src/**、assets/glb/**、src/manifests/**、package.json、根 pnpm-lock.yaml 或 @senkiro/station-3d。本线集成目标为 integration/phase-3.5-3d。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5-3d 下 docs/dispatch/phase-3.5/3d/w2-s1-model-rail.md 全文（含「Wave 0 + W1-S1 / W1-S4 / W2-S3 裁定细项」）、README.md、technical-research.md（§2.1、§2.3、§5.4、§7）、docs/3d-research/corridor-track-evidence.md、shinjuku-anchor-control-points.json、visual-lighting-camera-spec.md、packages/rail-3d-assets/src/manifests/corridor-hero.ts、packages/rail-3d-scene/src/adapters/world-adapters.ts 与 docs/dispatch/HANDOFF_PROTOCOL.md。
按 M1/M2/M3 推进，只改 ownedPaths 内文件；所有铁路/高架/接触网（接触线高 5.18 m 匹配 E235 升弓）与三档站台扫掠严格消费 @senkiro/rail-3d-core 双精度采样帧并按 corridorHeroAssets 锚点实例化装配 W1-S4 精模，严守新宿 14 番线与新大久保 2 番线不摆未核实屏蔽门、mat_rail_* 材质槽与站牌去色调映射可读性。每完成一里程碑跑本包单测并在绿灯下 commit。
署名：每笔提交正文后空一行，只加 Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>，不加其他执行者的行；每次提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时停在干净提交点并写 PAUSED_QUOTA。完成后跑根目录 pnpm check、pnpm --filter @senkiro/rail-3d-assets test 与 pnpm build，提交 docs/dispatch/reports/p35-3d-model-rail.md，标题及回执标注 P3.5-3D-W2-S1，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码与轨床/桥段/站外合批及 Draw Call 统计。合并和推送由主控 P3.5-3D-Coord 负责。
```

## 验收与合入记录（总控 2026-12-14）

- **合入提交**：`68a2d279a36c0ac9996474d5760d1bbf7df75d98`（纯 `--no-ff`，零冲突零多余 trailer），候选 `HEAD`：`8e3c75ef607999430f1ac50cca174d72f911db60`，基线 `f0c486f1212c30857fd87af9c5f26aa79e5d87ed`。
- **合规核验**：全部 5 笔提交均仅含 `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`；15 个改动文件 100% 落在 `ownedPaths` 内，`city/**`、`shaders/**`、`blender-src/**`、`assets/glb/**`、`src/manifests/**`、`package.json`、根 `pnpm-lock.yaml` 与 `@senkiro/station-3d` 零改动。
- **核心指标**：1,428.14 m 走廊（6 × 256 m 块）Draw Calls 从 149 降至 **36**（缩减 75.84%），198,578 三角面，CPU 缓冲 5.31 MiB；跨块端环与 UV-V 误差 `0.000000 m`；5.18 m 接触线精准对齐 E235 升弓；新宿 14 番线与新大久保 2 番线均 0 扇屏蔽门，柱牌无遮挡校验全过，并导出零摩擦对接 `W2-S3` 的 `createProceduralRailWorldAdapter()`。
- **集成线独立复跑**：`pnpm check`（19/19，0）、`pnpm --filter @senkiro/rail-3d-assets test`（4 文件 51/51，0）、`pnpm --filter @senkiro/rail-3d-scene test`（3 文件 14/14，0）、`pnpm build`（19/19，0，`@senkiro/web` 入口 `191.05 KiB gzip` < 200 KiB）。下游 `P3.5-3D-W2-S3` 第二段终装随即放行。
- **R1 轻适配补丁（`c2e6307`，候选 `1c43216`，2026-12-14）**：挂载 `W1-S4 R1` 新增 4 件模块（新大久保 `stationSignJy16`×3 / `trackSignJy16`×2 / `columnJy16`×14；新宿 14 `column`×15），全部悬吊标牌居中跨间（+3.0 m）并新增带挂钟 ATOS 3D AABB 邻牌防重叠校验；资产包 57/57 + 场景 20/20 全过。
