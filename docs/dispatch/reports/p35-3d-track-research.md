# Dispatch Report — P3.5-3D-W0-S2 · 新大久保→新宿内环 14 番线方向轨、纵断控制点与站内锚点核查

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35-3d-track-research`
- **Base Commit**: `4042a8c847213aedf91d4279aaa614df9a8e5959`（注：派单摘要标注基线起点 `a938370`，本工作树实际从 `integration/phase-3.5-3d` 当前基线 `4042a8c847213aedf91d4279aaa614df9a8e5959` 切出）
- **Head Commit**: 调研产出提交 `041855b37fb6d52eff96634dac7ce2bf72ed19f7`（本报告所在最终提交哈希无法自含，以回执中的完整 `HEAD` 为准）
- **Model Used**: `Gemini 4 Hydrogen`

---

## 1. D3D-1 判定建议、下游直接消费裁定表与 Owned Paths Check

### 1.1 `D3D-1` 判定建议

- **建议裁定**：**保持 `D3D-1` 默认分层放行——首版公开切片标注「示意进站（非实测停车位）」并严格禁用同步开门特写（`doorSyncAllowed: false`）。**
- **依据摘要**（详见 [`corridor-track-evidence.md`](../../3d-research/corridor-track-evidence.md) §2）：
  1. **实测轨顶高程缺失**：全走廊 9 个平纵控制点均取得 GSI 1m 激光 DEM（`ground_dem` / `road_surface`，Tokyo Peil 基准），但全部 **`railTopElevationM: null`**，未达技术预研 §10.1 站台近景高程 `≤ 0.10 m`、横向 `≤ 0.20 m` 实测门槛。
  2. **停车标与门表未独立实测**：已核实 E235 编组方向（`11` 号车南向先头、`1` 号车北向尾车）、两站开门侧及乘车号车/楼梯对应关系，但缺少官方停车标纵向里程（`≤ 0.30 m`）与逐门中心实测坐标表（`≤ 0.15 m`）。
  3. **站台门状态不对称**：新宿 14 番线截至 `2026-12-13` **未安装站台门**（`platformDoors.status: 'none'`，2028 年度末前整备；2026-11-25 仅 `13・16` 番线启用）；新大久保 2 番线虽已装可动式站台门，但缺门柱实测坐标表，禁止同步开关动画。

### 1.2 供 `W1-S1` / `W1-S4` / `W2-S1` 直接消费的坐标 / 航向 / 门侧裁定表

| 消费者 | 裁定项 | 锁定值 / 规则 | 依据与来源 |
|---|---|---|---|
| **`W1-S1`**<br>(轨道与运动引擎) | 目标物理区间与方向 | `sk:segment:kanto:jr-east-yamanote--jr-east-shinjuku--jr-east-shin-okubo` **反转**（新大久保→新宿南行）；弧长 `~1,165.4 m`（实距 `~1.17 km`），与 `operatingKm: 1.3` 解耦；禁止把末段 `rev[11]→rev[12]` (`166.3°`) 当 14 番线切向（`rev[12]` 偏东至站中心） | `kanto-segments-1.ts:379–421`、M1 §1.1 |
| **`W1-S1`** | 拓扑拒绝判据 | 相邻重采样去重 `< 0.10 m`；非折返段转角 `> 45°`（或 `60°`）硬拒 `TOPOLOGY_HAIRPIN_REVERSAL`（拦截 `yoyogi--shinjuku` `169.01°`、`shinjuku--nakano` `177.44°`/`173.25°`、`shin-okubo--takadanobaba` `180.00°`、`seibu` `180.00°`）；越站退回 `> 5.0 m` 拦截；弧长/营业里程差 `> 25%` 告警 | `kanto-segments-1.ts` / `-2.ts`、M1 §1.3 |
| **`W1-S1`** | 纵断与高程口径 | 9 点 `CP-01..CP-09`（`s = 0..1,238.4 m`）全部 `railTopElevationM: null`，仅以 `ground_dem` / `road_surface` 约束 `schematicRailTopRangeM`（新大久保 `~35.5 m` → 淀桥跨线桥最高点 `~41.1 m` → 大ガード/新宿 `~37.5–38.2 m`） | GSI 1m 激光 DEM（`2026-12-13`）、[`shinjuku-anchor-control-points.json`](../../3d-research/shinjuku-anchor-control-points.json) |
| **`W1-S1` / `W1-S4`** | 编组朝向与门侧 / 站台门 | E235-000 11 辆内环南行：**11 号车（クハ E235-0）在南端为先头车**，**1 号车（クハ E234-0）在北端为尾车**。新大久保 2 番线：**右门开**，有站台门（`installed`，禁同步动画）；新宿 14 番线：**左门开**，**无站台门**（`none`，`W1-S4` 屏蔽门模块仅作通用预留，**不得在 14 番线实例化摆放**） | `shinjuku-places.ts:1431–1449`、JR 东日本 / ecomo / 鉄道コム、M2 §2.2 |
| **`W1-S1` / `W2-S1`** | 新宿 14 番线世界航向与 `z+` | `shinjuku.ts` `planNorth: 'x-'`，相似拟合偏转 `-7.41°`：站内 `+x`（列车前进南向）≈ 世界航向 **`172.6°` SSE**，`z+`（股道在 `13–14` 岛台西侧 `side: 'z+'`）≈ **`262.6°` WSW**，`z-`（`13–14` 岛台在列车左侧）≈ **`082.6°` ENE** | `shinjuku.ts:2589`、`shinjuku-places.ts:1432`、M3 §3.1 |
| **`W2-S1`** | 走廊自东向西并行背景轨 | 新大久保段（东→西）：西武新宿线 → 山手货物线（无站台） → **山手内环 2** → *〔岛台〕* → 山手外环 1；淀桥跨线桥（`35.69531`）：山手双线**上跨**中央快速 2 线 + 中央总武东行 1 线；新宿站场（东→西）：`1–4` 货物 → `7–12` 中央快速/特急 → `13` 总武东行 / **`14` 山手内环** → `15` 山手外环 / `16` 总武西行（无依据不做道岔） | `shinjuku-places.ts:840–1544`、M1 §1.2 |
| **`W1-S1` / `W3-S1`** | 站内切换与无障碍守卫 | 禁止全局刚性拟合（JR 核心区相似残差达 `31–70 m`，且东/西压缩比 `1.72:1`、西武段非线性压缩 `>300 m`）；层高 `2F=+4 / 1F=0 / B1F=-4` × `elevationScale: 0.55` 与真实 `37.5 m TP` 走**语义切换**；13/14→B1F 北通道仅 **`jr-elevator-l`（4 号车 2 门，`(-13, 10)`）** 为 `stepFree: true`，`stairs`/`escalator` 严格 `stepFree: false`；`west-exit-underground-plaza` 与 `subnade-underground-mall` 列入地下街连通禁区 | `shinjuku-links.ts:4897–5023, 9270–9420`、`presentation.ts:64–70`、M3 §3.1–3.2 |

### 1.3 Owned Paths Check
- Modified/created files stay strictly inside `ownedPaths`: **`YES`**
- Output of `git diff --name-only 4042a8c847213aedf91d4279aaa614df9a8e5959...HEAD`（截至调研产出提交 `041855b`，加上本报告共 3 个文件）：
  - `docs/3d-research/corridor-track-evidence.md`
  - `docs/3d-research/shinjuku-anchor-control-points.json`
  - `docs/dispatch/reports/p35-3d-track-research.md`
- 未修改任何业务代码、测试、依赖或 `pnpm-lock.yaml`，未写入 `E:\SENKIRO` 或 `E:\SENKIRO\worktrees\integration-phase-3.5`。

---

## 2. Milestones Completed
- [x] **M1（commit `1a02735`）**：方向物理股道核查、自东向西并行断面及淀桥跨线桥立体交差梳理、反例（`169.01°` / `173.25°` / `177.44°` / `180.00°`）根因剖析与 `W1-S1` 拓扑拒绝判据。
- [x] **M2（commit `8775500`）**：9 个走廊平纵控制点（GSI 1m 激光 DEM 东西断面 + 限高表交叉核验、`railTopElevationM: null` 与示意区间）、E235 编组朝向、两站开门侧、`z+` 世界航向、站台门现状与 `D3D-1` 明确裁定。
- [x] **M3（commit `041855b` + 本报告提交）**：新宿站外 ↔ `shinjuku.ts` 4 控制点 + 2 检查点 + 1 跨域压力点拟合与残差定量验证、层高/`0.55` 语义切换、13/14 番线垂直连接无障碍核查、2 个街面出口锚点与地下街连通禁区、结构化 JSON 与验收报告。

---

## 3. Verification Results (Real Runs Only)

### 3.0 开工基线
- 工作树路径：`E:\Workteree\SENKIRO\p35-3d-track-research`（已预挂出，无需重挂）
- 分支：`feat/p35-3d-track-research`，初始 `HEAD`：`4042a8c847213aedf91d4279aaa614df9a8e5959`，初始 `git status --porcelain` 为空（干净）。

### 3.1 命令执行实录

| 阶段 | 命令 | 退出码 | 实测结果摘要 |
|---|---|---:|---|
| 依赖安装 | `pnpm install --frozen-lockfile` | `0` | 15 workspace projects，`+207` packages，`Done in 4.3s using pnpm v10.33.0`（注：末尾 pnpm 自检新版本提示 `ERR_PNPM_META_FETCH_FAIL` 不影响安装与退出码 `0`） |
| M1 绿灯 | `pnpm check` | `0` | `biome check` 662 files passed in 452ms；`turbo run typecheck` 14/14（缓存命中） |
| M2 绿灯 | `pnpm check` | `0` | `biome check` 662 files passed in 492ms；`turbo run typecheck` 14/14（缓存命中） |
| M3 JSON | `node -e "JSON.parse(require('fs').readFileSync('docs/3d-research/shinjuku-anchor-control-points.json','utf8')); console.log('JSON_OK')"` | `0` | `JSON_OK` |
| M3 强制无缓存 | `pnpm exec biome check --error-on-warnings .` & `pnpm exec turbo run typecheck --force` | `0` | `biome`: `Checked 662 files in 1362ms. No fixes applied.`；`turbo typecheck --force`: 14/14 包全部 `cache bypass, force executing` 于本工作树通过 |
| M3 复跑 | `pnpm check` | `0` | `14 successful, 14 total`（`223ms`，复用上一步结果） |
| 外部只读 | `cyberjapandata2.gsi.go.jp/.../getelevation.php` | `0` | 查询 12 条东西断面 + 18 个地标点均返回 `1m（レーザ）` JSON；OSM Overpass 公共节点受限超时/502 未入库，仅作探测记录 |

- **未运行项**：`pnpm test`、`pnpm build`、`pnpm test:e2e`（派单为纯调研文档，未改代码，未要求运行）。

---

## 4. Contract Requests (if any)
- `None`（本单未改动任何代码/契约/依赖；面向 `W1-S1` 的拓扑判据、`elevationObservationType` / `railTopElevationM: null` 字段建议已写入 §1.2 与 `corridor-track-evidence.md`，供总控合并后在 `W1-S1` 契约层按需落盘）。

---

## 5. 已核与未核边界 & Open-Source & Honesty Self-Check

### 5.1 已核与未核边界
- **已核**：仓库 `kanto-segments-1.ts`/`-2.ts`、`kanto-stations.ts`、`kanto-vertical-odbl.ts`、`shinjuku.ts`、`shinjuku-places.ts`、`shinjuku-links.ts`、`presentation.ts`、`catalog.ts` 全数只读核对；走廊 9 个控制点 GSI 1m 激光 DEM 表面高程；JR 东日本两站番线与站台门现状（`2026-12-13`）；E235-000 内环编组方向（11 号车南向先头）与左右开门侧；`shinjuku.ts` 4+2+1 锚点拟合残差及 `jr-elevator-l`/`m` 无障碍边界。
- **未核（待后续或实地/许可测绘补齐）**：实测轨顶高程（`rail_top`）与站台建筑限界边缘坐标；JR 东日本官方停车标（停止位置目標）纵向 `s` 公里标（±0.30 m）；新大久保 2 番线逐扇可动式站台门精确安装坐标；新宿西口再开发工地最新每日动态临时导行平面图。

### 5.2 Open-Source & Honesty Self-Check
- [x] No API keys, tokens, `.env` or `data/raw/` committed
- [x] No fabricated station/fare/schedule facts; unknowns use `null`（`railTopElevationM` 全为 `null`）
- [x] Synthetic data / schematic models explicitly guarded（`shinjuku.ts` 示意坐标与示意纵断区间均明确隔离标识）

---

## 6. Resume Instructions
- 本单已完成，无需续做。主控 `P3.5-3D-Coord` 可核验 `ownedPaths` 与署名后 `--no-ff` 合入 `integration/phase-3.5-3d`。
