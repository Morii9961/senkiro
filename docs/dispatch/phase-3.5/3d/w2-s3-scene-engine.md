# P3.5-3D-W2-S3 · WebGL2 列车场景引擎、四时段光照与流式调度

| 正式单号 | 波次 | 执行模型 | 工作树 / 分支 | 放行前提 |
|---|---|---|---|---|
| `P3.5-3D-W2-S3` | Wave 2（核心渲染引擎） | **Gemini 4 Neon** | `E:\Workteree\SENKIRO\p35-3d-scene-engine` / `feat/p35-3d-scene-engine` | 等 `W1-S1`、`W1-S3` 合入后可先用灰模开工，`W2-S1`/`W2-S2` 合入后完成总装 |

**来由**　[技术预研](technical-research.md) §3.1、§3.3.7、§4、§6、§10.2–§10.3 规划了一套独立懒加载的 Three.js `0.187.0` WebGL2 列车场景运行时。它必须将流式解码放在独立 Worker（绝不与关西 Route Worker 竞争）、实现四时段真实日轨与蓝调光比、支撑「前望 + 固定侧窗简化客舱 + 站台侧」三机位无缝切换、并在丢上下文/缺扩展/退场时完整释放全部 GPU 资源。

**要做的事（M1 / M2 / M3 原子里程碑）**
- **M1 · 独立流式调度器、解码 Worker 与 GPU 生命周期管理**
  1. 新建 `packages/rail-3d-scene`（仅在懒加载路径引入 `three@0.187.0`，对外暴露薄控制接口）：
     - 实现前向视锥 + 速度×预取秒数 + 制动区预取调度器（含后方滞回卸载与请求世代号过期丢弃）；
     - 独立 Web Worker 解码分块几何与 Draco 车模，使用 Transferable ArrayBuffer 转交主线程分帧上传；
     - 完整回收器：退出或 `dispose()` 时取消全部在途任务，彻底释放纹理、几何、材质、RenderTarget、TimerQuery 与 DOM 事件，支撑 10 次进出显存回落平稳无泄漏；
     - WebGL2 能力检测（缺 BPTC/RGTC 自动走低分通用贴图）、`webglcontextlost` / `webglcontextrestored` 优雅退回事件上报。
- **M2 · 四时段线性光照、天空/IBL、阴影与入棚曝光过渡**
  1. 实现按经纬度、日期与 JST 计算真实太阳方位/高度的天文日轨模块，内置四时段预设验证点（`2026-10-15` 新宿：正午 / 落日 `+2°` / 蓝调 `-5°` / 夜景 `-15°`），分档更新 PMREM 环境反射，严防天空太阳方向与主光阴影相反。
  2. 实现聚焦列车与站台近区的定向光近阴影（太阳变化超阈值才刷新静态部分，先解决车体漂浮）、高度编码街灯照地图（压制高架上下层串光）、进雨棚与下穿大ガード时的平滑曝光补偿（固定上下限，确保站名牌与车窗外地标清晰不过曝），以及三档画质切换（`compat` 兼容档 / `default` 默认档 / `high` 高档）。
- **M3 · E235 编组渲染、三机位状态机与确定性回归注入接口**
  1. 装配 `W1-S3`（E235 精模与单窗段客舱）+ `W2-S1`（程序化铁路/站场）+ `W2-S2`（程序化街区/着色器）：车外机位不加载客舱，仅在切换至「固定侧窗机位」时挂载单窗段简化客舱并正确处理窗玻璃透明排序；车门开合严格受 `@senkiro/rail-3d-core` `doorSyncAllowed` 闸控，绝不无依据同步开门。
  2. 实现平滑机位控制：**固定前望（Forward）**、**固定侧窗简化客舱（Side Window）**、**到站站台侧观察（Platform Side）** 与 **高空总览检查位（K0）**；切换机位绝不重启列车时钟或重抽随机种子；不做自由飞行或驾驶操作。
  3. 暴露纯只读/测试专用确定性注入钩子（锁定脚本时刻 `t`、太阳时段、随机种子、相机预设与分辨率，返回 draw calls / triangles / CPU backing bytes / GPU timer query 分位统计），直接供 `W3-S2` 执行 K0–K5 四时段回归。

**ownedPaths**
- `packages/rail-3d-scene/**`（不含 `scripts/profile-3d.mjs` 与 `scripts/shots-3d.mjs`，留给 `W3-S2`）
- 报告：`docs/dispatch/reports/p35-3d-scene-engine.md`

严禁修改 `apps/web/src/workers/route.worker.ts` 或 `@senkiro/station-3d`。

**验收**
- 根目录 `pnpm check`、`pnpm --filter @senkiro/rail-3d-scene test`、`pnpm build` 退出 0。
- 单测覆盖：请求世代丢弃、10 次 mount/dispose 资源清零计数、四时段太阳高度/方位数值核对、切机位时钟连续性、缺失 WebGL2/资源 404 降级回退。

## 独立窗口启动词（待 W1-S1/S3 合入后由主控更新基线并放行）

```text
你负责 SENKIRO Phase 3.5 3D 并行线核心引擎任务 P3.5-3D-W2-S3「WebGL2 列车场景引擎、四时段光照与流式调度」，执行模型 Gemini 4 Neon。在 E:\Workteree\SENKIRO\p35-3d-scene-engine 打开独立窗口，分支 feat/p35-3d-scene-engine。请用简体中文。先核对路径、分支、HEAD 与干净状态，再 pnpm install --frozen-lockfile。严禁在 E:\SENKIRO 或 E:\SENKIRO\worktrees\integration-phase-3.5 中写入。本线集成目标为 integration/phase-3.5-3d。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5-3d 下 docs/dispatch/phase-3.5/3d/w2-s3-scene-engine.md、README.md、technical-research.md（§3.1、§3.3.7、§4、§6、§10.2–§10.3）、docs/3d-research/visual-lighting-camera-spec.md 与 docs/dispatch/HANDOFF_PROTOCOL.md。
按 M1/M2/M3 推进，只改 ownedPaths 内文件；生产后端锁定 Three 0.187.0 WebGL2，解码 Worker 彻底独立于 Route Worker，绝不做自由飞行或驾驶操作，门联动严守 doorSyncAllowed 闸控。每完成一里程碑绿灯 commit。
署名：每笔提交正文后空一行，只加 Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>，不加其他执行者的行；每次提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/p35-3d-scene-engine.md，标注 P3.5-3D-W2-S3，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码。合并和推送由主控 P3.5-3D-Coord 负责。
```
