# P3.5-3D-W0-S2 · 新大久保→新宿内环 14 番线方向轨、纵断控制点与站内锚点核查

| 正式单号 | 波次 | 执行模型 | 工作树 / 分支 | 集成目标 |
|---|---|---|---|---|
| `P3.5-3D-W0-S2` | Wave 0（立项前调研） | **Gemini 4 Hydrogen** | `E:\Workteree\SENKIRO\p35-3d-track-research` / `feat/p35-3d-track-research` | `integration/phase-3.5-3d` |

**来由**　[技术预研](technical-research.md) §5、§9、§10.1、§11.1 明确指出：新大久保 JY16 → 新宿 JY17 山手线内环（14 番线）虽然中心线较代代木段平顺得多（12° vs 169° 折返），但当前仅具备初查资格，仍缺实测轨高、单向物理股道控制点、真实停车标/门侧/屏蔽门证据，以及世界坐标到既有 `shinjuku.ts` 站内模型的非共线锚点对照。本单查清全部轨道与站内配准事实，直接支撑 `D3D-1` 拍板与 `W1-S1`/`W1-S4` 开工。

**现状（基线 `integration/phase-3.5-3d@a938370`）**
- 既有实体 ID：`sk:station:kanto:jr-east-shin-okubo` → `sk:station:kanto:jr-east-shinjuku`，线路 `sk:line:kanto:jr-east-yamanote`，登记区间 `sk:segment:kanto:jr-east-yamanote--jr-east-shinjuku--jr-east-shin-okubo`（`kanto-segments-1.ts:379`，方向相反，13 点，约 1165 m，最大转角 12°，营业 1.3 km，`verticalClass: unknown`、`elevationM: null`）。
- 既有新宿站内模型：`packages/data-stations/src/shinjuku.ts`（北向 `x-`，1F=0 示意值，高度显示比例 `0.55`，展开步距 `6`）、`shinjuku-places.ts:1361–1452`（`sk:place:shinjuku:jr-east-shinjuku-13-14`，番线 `14`，本地模型边 `z+`）、`shinjuku-links.ts:4897–4902`（通往 `sk:place:shinjuku:jr-b1f-north-concourse` 北侧楼梯）。

**要做的事（按 M1 / M2 / M3 里程碑推进，每完成一档绿灯 commit）**
- **M1 · 方向物理股道核查与异常拓扑对照**
  1. 结合 JR 东日本公开站图/时刻表、许可平面资料与本仓库 `kanto-segments-1.ts` / `kanto-stations.ts`，梳理新大久保→新宿山手线内环（南行）单向物理股道走线，明确其与相邻山手外环、湘南新宿/埼京线、中央总武线及西武新宿线的相对左右方位（仅背景轨表达，不做无依据道岔）。
  2. 剖析反例：代代木→新宿外环 15 番线（`kanto-segments-1.ts:337`，169° 回折越站约 212 m）及新宿—中野（`:3944`，177°）的异常成因，为 `W1-S1` 轨道编译器写出可测试的拓扑拒绝判据（重复点、大转角折返、跨区断边、营业里程与几何弧长解耦）。
- **M2 · ≥5 个平纵控制点与 14 番线停车/门侧/屏蔽门证据（直接回答 D3D-1）**
  1. 在约 1.3 km 走廊上建立至少 **5 个独立平纵控制点**（至少覆盖：新大久保站台端、大久保通跨线桥/路堤段、西武新宿并行段、大ガード/思出横丁下穿口、新宿 13/14 番线岛台进站端与停车点），逐点记录经纬度、结构类别（路堤/高架/钢桥/地面站场）、高程观测类型（`rail_top`/`bridge_deck`/`road_surface`/`ground_dem`）、基准、不确定度与来源；无实测轨高处严禁填假值，标 `null` 并给带约束的示意纵断区间。
  2. 核查新大久保（内环）与新宿 14 番线的：**列车前进方向开门侧（左/右）**、与 `shinjuku-places.ts` `z+` 边的世界航向对应关系、11 辆编组停靠有效范围、是否已安装可动式站台门（ホームドア）及证据日期。明确判定当前证据是否达到「真实进站」门槛，或应按 `D3D-1` 默认先走「示意进站 + 禁用同步开门特写」。
- **M3 · 新宿站外世界 ↔ 既有站内示意图锚点对照与出口/无障碍边界**
  1. 读取 `packages/data-stations/src/shinjuku.ts`、`shinjuku-places.ts`、`shinjuku-links.ts`（只读），建立至少 **3 个分布良好的非共线平面控制点 + 1 个独立检查点**，将真实世界坐标映射到 `shinjuku.ts` 局部坐标系，计算刚性/分段拟合残差，说明层高（1F=0、B1F 等）与 `heightScale: 0.55` 的换算或语义切换策略。
  2. 核查 `sk:place:shinjuku:jr-east-shinjuku-13-14` → `sk:place:shinjuku:jr-b1f-north-concourse` 的既有链接属性（明确区分楼梯与无障碍电梯路径，严禁把楼梯标为 `stepFree`），登记 1–2 个经核实的出站街面锚点候选及地下街连通禁区。
  3. 产出 `docs/3d-research/corridor-track-evidence.md` 与结构化 `docs/3d-research/shinjuku-anchor-control-points.json`。

**ownedPaths（严禁越界）**
- `docs/3d-research/corridor-track-evidence.md`
- `docs/3d-research/shinjuku-anchor-control-points.json`
- `docs/dispatch/reports/p35-3d-track-research.md`

纯调研文档，不改 `packages/data-stations`、`packages/data-kansai` 或任何代码/依赖。

**验收**
- 逐点标明证据分级（官方站图 / 许可测绘 / 公开资料 / 推定 `null`），严禁把站台中心 anchor 当停车里程，严禁把 DEM 当实测轨顶。
- 报告第一节明确给出 `D3D-1` 判定建议及 `W1-S1`/`W1-S4`/`W2-S1` 可直接消费的坐标/航向/门侧裁定表。
- 根目录 `pnpm check` 退出 0；JSON 可解析；无受限数据或密钥入库。

## 独立窗口启动词（总控定稿）

```text
你负责 SENKIRO Phase 3.5 3D 并行线调研单 P3.5-3D-W0-S2「新大久保→新宿内环 14 番线方向轨、纵断控制点与站内锚点核查」，执行模型 Gemini 4 Hydrogen。在 E:\Workteree\SENKIRO\p35-3d-track-research 打开独立窗口，分支 feat/p35-3d-track-research。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile。若目录不存在，执行 git -C "E:\SENKIRO\worktrees\integration-phase-3.5-3d" worktree add "E:\Workteree\SENKIRO\p35-3d-track-research" feat/p35-3d-track-research 自行挂出。严禁在 E:\SENKIRO（main 检出）或 E:\SENKIRO\worktrees\integration-phase-3.5（功能线集成树）里写入。本线集成目标为 integration/phase-3.5-3d。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5-3d 下 docs/dispatch/phase-3.5/3d/w0-s2-track-research.md 全文、同目录 README.md、technical-research.md（重点 §1.1、§5、§9、§10.1、§11.1）与 docs/dispatch/HANDOFF_PROTOCOL.md，并只读核对 packages/data-kansai/src/kanto-preview/generated/kanto-segments-1.ts、kanto-stations.ts 与 packages/data-stations/src/shinjuku*.ts。
按派单 M1/M2/M3 推进，只改 ownedPaths 内的 3 个文件；纯调研不写应用代码、不增依赖；写区外改动或现状与派单不符时先停下报总控。每完成一个里程碑立即绿灯 commit。
署名：每笔提交正文后空一行，只加 Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>，不加其他执行者的行；报告 Model Used 写 Gemini 4 Hydrogen（若实际执行模型与派单不同，按实际执行者署名并在报告写明）。每次提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时停在干净提交点并写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/p35-3d-track-research.md，标题及回执标注 P3.5-3D-W0-S2，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、D3D-1 判定建议、已核与未核边界。合并和推送由主控 P3.5-3D-Coord 负责。
```

## 验收与裁定（主控 P3.5-3D-Coord · 2026-12-13）

- **候选与合并**：候选 `35ba05fbe1cc5de8bf6e70805cebc66a67faa1f9`（base `4042a8c`），已以纯 `--no-ff` 合入 `integration/phase-3.5-3d`（合并提交 `1f9bc19`）。4 笔提交（`1a02735`、`8775500`、`041855b`、`35ba05f`）均仅含单一 Gemini 共同作者行，与 `Model Used: Gemini 4 Hydrogen` 一致；3 个产出文件 100% 落于 `ownedPaths`，`git diff --check`、`merge-tree`、JSON 解析与原窗口无缓存 `pnpm check`（662 文件 / 14 包）全部通过。
- **核心裁定（正式锁定 `D3D-1` 及下游轨道/站内锚点规范）**：
  1. **`D3D-1` 正式锁定（分层放行）**：首版切片明确标注「示意进站（非实测停车位）」并严格禁用同步开门特写（`doorSyncAllowed: false`）。理由：走廊 9 点 `CP-01..CP-09` 仅有 GSI 1m 激光 DEM（`railTopElevationM: null`），缺官方停车标与逐门坐标，且新宿 14 番线截至 `2026-12-13` 无站台门（`none`，预计 2028 年度末前整备；新大久保 2 番线有站台门但缺门柱坐标）。
  2. **拓扑硬拒绝判据（交 `W1-S1`）**：相邻 `< 0.10 m` 去重；非折返段转角 `> 45°/60°` 硬拒 `TOPOLOGY_HAIRPIN_REVERSAL`（拦截 169°/173°/177°/180° 越站回折）；越站退回 `> 5.0 m` 拦截；弧长/营业里程差 `> 25%` 告警；严禁把 `rev[11]→rev[12]` 东偏至站中心锚点的 `166.3°` 当 14 番线切向。
  3. **编组/门侧/航向与并行断面（交 `W1-S1` / `W1-S4` / `W2-S1`）**：与 `W0-S3` 交叉印证一致——内环南行 11 号车在南端先头、1 号车北端尾车；新大久保 2 番线右门开、新宿 14 番线左门开；新宿 14 番线世界航向约 `172.6° SSE`（`z+` 股道在岛台西侧，`z-` 岛台在列车左侧）；走廊纵断经淀桥跨线桥最高点（DEM `41.1 m`，上跨中央线 3 线）下至大ガード（路面 `31.5 m`）与新宿站场（地坪 `37.5 m`）。
  4. **站内语义切换与无障碍守卫（交 `W1-S1` / `W3-S1`）**：因 `shinjuku.ts` 在 JR 主体区呈 `1.72:1` 东西压缩（相似残差 31–70 m、西武段 `> 300 m`），站外→站内严禁全局刚性拟合，统一走**语义切换**；13/14→B1F 北通道仅 `jr-elevator-l`（4 号车 2 门）为 `stepFree: true`，楼梯与扶梯均 `stepFree: false`；`west-exit-underground-plaza` 与 `subnade-underground-mall` 列入地下街连通禁区。
- **下游状态**：`W1-S4` 前置调研已全部就绪（待 `W1-S3` 合入 `packages/rail-3d-assets` 骨架后顺次放行以防写区冲突并节约 Codex 额度）；`W1-S1` 与 `W1-S2` 仅待最后一单 `W0-S1`（Hydrogen）回交即可同步放行。
