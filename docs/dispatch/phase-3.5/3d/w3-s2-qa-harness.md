# P3.5-3D-W3-S2 · K0–K5 四时段巡游、性能门控与故障隔离 QA 基建

| 正式单号 | 波次 | 执行模型 | 工作树 / 分支 | 放行前提 |
|---|---|---|---|---|
| `P3.5-3D-W3-S2` | Wave 3（自动化验收基建） | **Codex GPT-6.2 Sol** | `E:\Workteree\SENKIRO\p35-3d-qa-harness` / `feat/p35-3d-qa-harness` | **已合入 `c260f08`（候选 `58a3df0`，Wave 3 收官，12/13）** |

**来由**　[技术预研](technical-research.md) §10.1–§10.3 制定了硬核验收协议：绝不能凭主观肉眼或平均帧率宣称达标，必须建立锁定时间/相机/种子的 **K0–K5 × 四时段 ≥24 组回归截图**、**同轨慢速移动逐帧闪烁差分**、**冷暖启动 5+5 轮与 60 s 连续采样 P50/P95/P99 分位统计**、以及 **全套故障注入与关西业务零污染 E2E**。

**要做的事（M1 / M2 / M3 原子里程碑）**
- **M1 · K0–K5 × 四时段固定相机巡游与地面闪烁检测脚本**
  1. 编写 `packages/rail-3d-scene/scripts/shots-3d.mjs`（复用本地 Playwright 框架并接入 `W2-S3` 确定性注入钩子）：
     - 锁定 `2026-10-15` 新宿 `Asia/Tokyo` 四时段（正午 / 落日 `+2°` / 蓝调 `-5°` / 夜景 `-15°`）× `K0`（起点俯视）/`K1`（前望）/`K2`（50% 弧长侧窗）/`K3`（入棚前 120 m）/`K4`（停稳 2 s 车内+站台双图）/`K5`（切新宿 1F→B1F→返 Atlas），生成至少 **24+ 组**锁分辨率（1920×1080 DPR 1）、锁种子、锁时钟的回归图与元数据 JSON（记录太阳高度方位、GPU 标识、资源哈希、日志异常数）；
     - 实现同轨缓慢移动连续帧的像素差分检测，用于自动发现地面共面闪烁（Z-fighting）区域并输出差异热图（视觉差异交人工核看，绝不自动接受新图）。
- **M2 · 冷暖性能采样与显存/资源泄漏分析器**
  1. 编写 `packages/rail-3d-scene/scripts/profile-3d.mjs`（借鉴 C `profile.mjs` 思路，输出原始 JSON 数据）：
     - 记录 OS / CPU / GPU / 驱动 / 浏览器 / GL 后端 / 供电模式；
     - 支持冷启动 5 轮（清缓存）、暖启动 5 轮、预热 10 s 后连续采样 ≥60 s，报告真实分位数（P50 / P95 / P99 / 最长停顿 / 缺帧区间）、全通道 draw calls、可见三角形数、GPU timer query（disjoint 或不可用时显式标 `null`）、CPU 主线程更新耗时、CPU backing buffer 与 GPU 估算显存；
     - 执行 10 次连续进出 3D 场景压力循环，验证空闲资源回落平稳无持续增长。
- **M3 · 端到端状态往返、故障注入与关西业务隔离 E2E 套件**
  1. 新建 `apps/web/tests/e2e/p35-3d-corridor.spec.ts` 与 `apps/web/tests/e2e/p35-3d-isolation.spec.ts`：
     - **状态联动**：20 次站外 ↔ 站内（14 番线）往返，验证番线不串、返回 Atlas 中心偏差 `≤ 1 CSS px`、缩放差 `≤ 0.01`、切语言与明暗主题不丢位置、深链接与返回栈无死循环；
     - **故障注入**：分别注入坏瓦片 / 404 图集 / 缺车模 / 版本不兼容 / 禁用 WebGL2 / 强制 context lost / 离线，断言 3D 优雅降级可立退，且**关西同一路线查询的方案与报价业务字段逐项一致、关东不越权出价、绝不自动生成乘车记录、绝不把未知 `stepFree` 标为确认**；
     - 验证 `bundle.spec.ts` 守卫未被破坏。

**ownedPaths**
- `packages/rail-3d-scene/scripts/shots-3d.mjs`
- `packages/rail-3d-scene/scripts/profile-3d.mjs`
- `apps/web/tests/e2e/p35-3d-*.spec.ts`
- 报告：`docs/dispatch/reports/p35-3d-qa-harness.md`

纯测试与性能脚本，严禁修改产品源码或放宽既有测试超时与断言。

**验收**
- 根目录 `pnpm check`、新建专项脚本与 E2E 退出 0（首跑与复跑分开记录）。
- 报告完整列出原始性能分位数据、设备信息、24+ 组图索引路径与故障注入矩阵结果。

## Wave 0–3 裁定细项（总控 2026-12-14 冻结）

1. **直接复用 `W3-S1` 暴露的确定性回归钩子**：
   - `W3-S1` 已在浏览器 3D 视口挂载只读/测试专用挂钩 `window.__SENKIRO_RAIL_3D_QA__`（实现位于 `apps/web/src/features/rail-3d/Rail3dViewport.tsx` 与 `packages/rail-3d-scene/src/testing/regression-hook.ts`），支持锁定脚本时刻 `t`、检查点（`K0–K5`）、四时段太阳（`noon` / `sunset` / `blue_hour` / `night`）、随机种子、机位与统计输出（draw calls / triangles / CPU backing bytes / GPU timer query 分位，不可用或 disjoint 显式记录 `null`）。
2. **严守纯 QA 写区与上游视觉缺陷重点核验**：
   - 严禁修改任何产品源码（`packages/rail-3d-scene/src/**`、`packages/rail-3d-assets/**`、`apps/web/src/**`），严禁放宽 `apps/web/tests/e2e/bundle.spec.ts` 的 `200 KiB` 预算或既有测试超时；
   - `W3-S1` 实拍标注的两处视觉问题（`K1` 前望遮挡与 `night` 站台雨棚过暗）以及 `W1-S4 R1` 新增柱标/JY16 专用站牌均已在 `W2-S1 R1`（`c2e6307`）与 `W2-S3 R1`（`692cb31`）合入修复；本单请在实机 K0–K5 24+ 组截图中重点复核这两项修复在真实浏览器中的最终效果，如实记录判定。
3. **不新增外部 npm 依赖**：复用仓库既有 `@playwright/test`、`three` 与 Node 24 内置能力，不改动根 `package.json` 或 `pnpm-lock.yaml`。

## 独立窗口启动词（总控定稿 · 2026-12-14 正式放行）

```text
你负责 SENKIRO Phase 3.5 3D 并行线验收基建任务 P3.5-3D-W3-S2「K0–K5 四时段巡游、性能门控与故障隔离 QA 基建」，执行模型 Codex GPT-6.2 Sol。在 E:\Workteree\SENKIRO\p35-3d-qa-harness 打开独立窗口，分支 feat/p35-3d-qa-harness。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile --ignore-scripts。若目录不存在，执行 git -C "E:\SENKIRO\worktrees\integration-phase-3.5-3d" worktree add "E:\Workteree\SENKIRO\p35-3d-qa-harness" feat/p35-3d-qa-harness 自行挂出。严禁在 E:\SENKIRO（main 检出）或 E:\SENKIRO\worktrees\integration-phase-3.5（功能线集成树）中写入，也不得修改任何产品源码或放宽 bundle.spec.ts 200 KiB 预算。本线集成目标为 integration/phase-3.5-3d。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5-3d 下 docs/dispatch/phase-3.5/3d/w3-s2-qa-harness.md 全文（含「Wave 0–3 裁定细项」）、README.md、technical-research.md（§8、§10）、docs/dispatch/reports/p35-3d-web-slice.md（关注 window.__SENKIRO_RAIL_3D_QA__ 与 §4 视觉观察）、packages/rail-3d-scene/src/testing/regression-hook.ts 与 docs/dispatch/HANDOFF_PROTOCOL.md。
按 M1/M2/M3 推进，只改 ownedPaths 内文件（packages/rail-3d-scene/scripts/shots-3d.mjs、profile-3d.mjs、apps/web/tests/e2e/p35-3d-*.spec.ts 与报告）；严禁用 1000/平均帧率替代真实 P50/P95/P99 分位，GPU timer query 不可用/disjoint 时显式标 null；产出 24+ 组 K0–K5 × 四时段锁钟锁帧回归图 + 逐帧闪烁差分热图、冷暖 5+5 与 60 s 性能 JSON + 10× 进出泄漏采样、以及 20 次站外↔站内 14 番线往返与全套故障注入/关西零污染 E2E；临时截图目录写到仓库外或临时目录绝不入库。每完成一里程碑绿灯 commit。
署名：每笔提交正文后空一行，只加 Co-authored-by: Codex <267193182+codex@users.noreply.github.com>，不加其他执行者的行；报告 Model Used 写实际看到的 GPT-6.2 Sol 标识。每次提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时停在干净提交点并写 PAUSED_QUOTA。完成后跑根目录 pnpm check、新建专项脚本、p35-3d-*.spec.ts 与 bundle.spec.ts，提交 docs/dispatch/reports/p35-3d-qa-harness.md，标题及回执标注 P3.5-3D-W3-S2，回交 READY_FOR_MERGE、完整 HEAD、首跑/复跑命令及退出码、原始性能分位表、24+ 组图核看结论与故障隔离矩阵。合并和推送由主控 P3.5-3D-Coord 负责。
```

## 验收与合入记录（总控 2026-12-14）

- **合入提交**：`c260f08b3aa51f509af7c5fad7d88636094f8240`（纯 `--no-ff`，零冲突零多余 trailer），候选 `HEAD`：`58a3df0926619eca262efa0d5039d47de824a155`。
- **合规核验**：全部 6 笔提交均仅含 `Co-authored-by: Codex <267193182+codex@users.noreply.github.com>`；5 个新增文件 100% 落于 `ownedPaths`，产品源码、锁文件与 `bundle.spec.ts` 零改动，外置截图/JSON 零入库。
- **独立 QA 实证与移交 W4 清零项**：
  - 集成线独立复跑：`pnpm check`（19/19，0）、`pnpm --filter @senkiro/web build`（0）、全部 **21 项 Playwright E2E**（`bundle` 8 + `corridor` 6 + `isolation` 7）**21/21 通过**（1.6m，入口 `198.4 kB gzip < 200 KiB`，20 次 14 番线往返 `0 px / 0 zoom` 误差，7 种故障下关西 Route/Fare/Quote 逐项一致）；
  - 24 组 / 48 张图确认 R1 K1 前望遮挡已解除、夜景 K4 棚梁与车门轮廓可辨；
  - 实测抓出两项真门控阻塞与两项视觉细修移交 **Wave 4 Stage 1** 清零：(1) 默认档主视图峰值 `1,906,135` 三角形 > `1,000,000` 门控；(2) Chrome 兼容档 CPU P95 `7.421 ms` > `6 ms` 门控；(3) 夜景 K4 近侧车窗偏暗（亮度 1.64）；(4) 轨床运动差分与 10 轮堆走势核查。至此 **Wave 0–3（12/13）全部收官**，正式放行 `P3.5-3D-W4`。
