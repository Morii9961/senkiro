# P3.5-3D-W1-S2 · PLATEAU/GSI 离线空间编译器、共面贴地与走廊分块产线

| 正式单号 | 波次 | 执行模型 | 工作树 / 分支 | 放行前提 |
|---|---|---|---|---|
| `P3.5-3D-W1-S2` | Wave 1（空间产线） | **Gemini 4 Neon** | `E:\Workteree\SENKIRO\p35-3d-pipeline` / `feat/p35-3d-pipeline` | 等 `W0-S1`、`W0-S2` 与 `W1-S1` 合入后建树放行 |

**来由**　[技术预研](technical-research.md) §2.2、§2.5、§3.3–§3.4、§8 指出：新大久保→新宿走廊不能直接挪用 B 项目的私有 TKY1 派生库（ODbL 边界与北界覆盖不足），也不能把未切分的路面硬叠在地形上导致闪烁。本单建立 SENKIRO 自有的离线空间编译管线与新大久保→新宿增量分块数据包，供 `W2-S2`/`W2-S3` 消费。

**要做的事（M1 / M2 / M3 原子里程碑）**
- **M1 · 来源登记门禁与 PLATEAU/GSI 解析基座**
  1. 新建 `packages/rail-3d-pipeline`（纯离线 Node CLI，绝不进入 Web 静态包）：读取 `W0-S1` 的 `spatial-sources.json`，建立**授权门禁**——任一输入缺失权利人、许可版本、获取日期、归因文案或校验哈希时立即中止编译并报错；物理隔离 ODbL 派生数据与核心代码。
  2. 实现 PLATEAU 3D Tiles 1.0 / 1.1 清单与建筑/桥/道路要素提取器、GSI DEM5A/10B（缺失自动降级 10B）共享高程网格构建器（跨块保留 1 圈共享采样，严禁将缺值盲置 0），所有坐标统一经 `@senkiro/rail-3d-core` 双精度转换。
- **M2 · 共面贴地、铁路净空避让与 256 m 走廊分块**
  1. 实现同三角面贴地切分器（借鉴 B `drape.js` 原理、独立实现）：道路、人行道、路缘与地类掩膜共享地表三角网，消除双层近共面 Z-fighting；建筑基底贴地并生成裙边，不削平坡面；隧道口/大ガード高架下切口留出遮挡壳边界。
  2. 实现铁路净空避让与冲突审查清单生成器：程序化建筑与树木自动避让已确认的铁路包络；若两项可信原始地物发生几何交叠，输出 `conflicts.json` 转人工核查，严禁为消除穿模篡改真实地理坐标。
  3. 按 256 m（支持 128/256/512 m 基准开关）输出走廊分块（覆盖新大久保→新宿 + 视距缓冲）、R-tree 空间索引、内容寻址哈希与只读 `manifest.json`（含归因清单、工具链与转换版本、回滚指针）。
- **M3 · 增量构建、合成压力夹具与新大久保→新宿首发编译包**
  1. 新建 `packages/data-tokyo-3d`：包含两部分明确分标签的资产——(a) 供「验证原型 P」与单测离线零网络运行的**合成压力夹具**（坡面、桥下、路缘、180° 异常拓扑、跨块接缝）；(b) 新大久保→新宿走廊经核权编译后的精简清单与分块包（体积严控在预算内，禁止提交 GB 级原始原料）。
  2. 单测验证：两次同源编译哈希逐字节一致、跨块边界高程差 `≤ 0.02 m`、坡面/桥下/路缘贴地残差近零、缺失授权字段被硬门禁拦截。

**ownedPaths**
- `packages/rail-3d-pipeline/**`
- `packages/data-tokyo-3d/**`
- 报告：`docs/dispatch/reports/p35-3d-pipeline.md`

严禁将原始下载数据（CityGML ZIP / 大图包）或未核权外部 FGB/TKY1 提交入 Git。

**验收**
- 根目录 `pnpm check`、`pnpm --filter @senkiro/rail-3d-pipeline test`、`pnpm --filter @senkiro/data-tokyo-3d test`、`pnpm build` 退出 0。
- 报告实测并列出：单块平均/最大字节数、走廊总交付体积、CPU 编译耗时与峰值 RSS、冲突清单摘要、归因清单核对结果。

## 独立窗口启动词（待 W1-S1 合入后由主控更新基线并放行）

```text
你负责 SENKIRO Phase 3.5 3D 并行线任务 P3.5-3D-W1-S2「PLATEAU/GSI 离线空间编译器、共面贴地与走廊分块产线」，执行模型 Gemini 4 Neon。在 E:\Workteree\SENKIRO\p35-3d-pipeline 打开独立窗口，分支 feat/p35-3d-pipeline。请用简体中文。先核对路径、分支、HEAD 与干净状态，再 pnpm install --frozen-lockfile。严禁在 E:\SENKIRO 或 E:\SENKIRO\worktrees\integration-phase-3.5 中写入。本线集成目标为 integration/phase-3.5-3d。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5-3d 下 docs/dispatch/phase-3.5/3d/w1-s2-spatial-pipeline.md、README.md、technical-research.md（§2.2、§2.5、§3.3–§3.4、§8）、docs/3d-research/spatial-*.md 与 docs/dispatch/HANDOFF_PROTOCOL.md。
按 M1/M2/M3 推进，只改 ownedPaths 内文件；绝不提交原始大数据或未核权外部派生库；每完成一里程碑绿灯 commit。
署名：每笔提交正文后空一行，只加 Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>，不加其他执行者的行；每次提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/p35-3d-pipeline.md，标注 P3.5-3D-W1-S2，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码与实测体积/耗时数据。合并和推送由主控 P3.5-3D-Coord 负责。
```
