# P3.5-3D-W2-S1 · 程序化铁路与站场 3D 建模（道床、高架、站台与合批装配）

| 正式单号 | 波次 | 执行模型 | 工作树 / 分支 | 放行前提 |
|---|---|---|---|---|
| `P3.5-3D-W2-S1` | Wave 2（程序化 3D 建模主力） | **Gemini 4 Neon** | `E:\Workteree\SENKIRO\p35-3d-model-rail` / `feat/p35-3d-model-rail` | 等 `W1-S1`、`W1-S4` 合入后建树放行 |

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

## 独立窗口启动词（待 W1-S1/S4 合入后由主控更新基线并放行）

```text
你负责 SENKIRO Phase 3.5 3D 并行线程序化 3D 建模任务 P3.5-3D-W2-S1「程序化铁路与站场 3D 建模（道床、高架、站台与合批装配）」，执行模型 Gemini 4 Neon。在 E:\Workteree\SENKIRO\p35-3d-model-rail 打开独立窗口，分支 feat/p35-3d-model-rail。请用简体中文。先核对路径、分支、HEAD 与干净状态，再 pnpm install --frozen-lockfile。严禁在 E:\SENKIRO 或 E:\SENKIRO\worktrees\integration-phase-3.5 中写入。本线集成目标为 integration/phase-3.5-3d。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5-3d 下 docs/dispatch/phase-3.5/3d/w2-s1-model-rail.md、README.md、technical-research.md（§2.1、§2.3、§5.4、§7）、docs/3d-research/corridor-track-evidence.md、visual-lighting-camera-spec.md 与 docs/dispatch/HANDOFF_PROTOCOL.md。
按 M1/M2/M3 推进，只改 ownedPaths 内文件；所有铁路/站台扫掠严格消费 @senkiro/rail-3d-core 采样帧并装配 W1-S4 精模，不改 blender-src/** 与 @senkiro/station-3d。每完成一里程碑绿灯 commit。
署名：每笔提交正文后空一行，只加 Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>，不加其他执行者的行；每次提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/p35-3d-model-rail.md，标注 P3.5-3D-W2-S1，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码与合批/Draw Call 统计。合并和推送由主控 P3.5-3D-Coord 负责。
```
