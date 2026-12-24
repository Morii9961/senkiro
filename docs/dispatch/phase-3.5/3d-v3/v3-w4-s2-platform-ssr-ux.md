# 派单书 · P3.5-3D-V3-W4-S2（站台曲线平滑一体重建 + SSR 鬼影根治 + 1:1 JR 东日本站牌/导视 + ATOS/LED 校准 + 站内 3D 全屏与丝滑过渡）

- **单号**：`P3.5-3D-V3-W4-S2`（SENKIRO 3D V3 终审精细返工波 · 渲染/站台/交互总单）
- **所属波次**：`P3.5-R3 · V3-W4`
- **指定执行模型**：**Gemini 4 Neon（High）**（或按用户安排）
- **署名行（按实际执行模型唯一署名，正文后空一行）**：
  `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`
- **Base Branch**：`integration/phase-3.5-3d`
- **Target Branch / Worktree**：`feat/p35-3dv3-platform-ssr-ux` · `E:\Workteree\SENKIRO\p35-3dv3-platform-ssr-ux`
- **交接报告**：`docs/dispatch/reports/p35-3dv3-platform-ssr-ux.md`

---

## 1. 背景：逐一连根拔除 Morii 2026-12-24 亲审 6 张截图的 5 大类问题

开工前必须先通读两份刚核验落盘的 1:1 实拍规范：
- [docs/3d-research/jp-led-signage-reference.md](../../../3d-research/jp-led-signage-reference.md)（含 ATOS 英文核实 & E235 前面浅黄绿 `Bound for / 方面`）
- [docs/3d-research/jp-station-signage-reference.md](../../../3d-research/jp-station-signage-reference.md)（含 JR 东日本新宿 `SJK / JY 17` 4 国语 `駅名標` 与黄黑出口/彩色换乘悬吊导视 1:1 实拍规范）

### 任务 1 · 图 1 & 图 2：ATOS 発車標去假词 + E235 前面 `方面` 实拍校色
1. **彻底移除 `departure-board.ts` 中臆造的 `"Now stopping"` 与停车时孤立的 `"停車致します。"`**：
   - 接近阶段（`approaching`）：日文红字闪烁 **`電車がまいります`** / 英文 **`Train Approaching`**；
   - 停车阶段（`dwelling`）：按真实 JR 东日本 ATOS 习惯直接维持正常 **2 行发车班次**（或现代款 `停車中 / Now Boarding`，绝不显示 `Now stopping`！）；
2. **校色 E235 前面/后面方向幕 `Bound for / 方面`**：按 Wikimedia Commons Set 38/46 实拍原图，将中间上下叠排的 `Bound for` 与 `方面` 从偏橙琥珀色校准为**浅黄绿 / 山手绿色**（`#b8e85c`–`#c8f06a`），日英站名保持纯白。

### 任务 2 · 图 3 + 图 5 边缘闪烁 + 图 6 站台错位断黄线（根治站台几何与材质！）
这三张图的现象同源——当前 `station-layer.ts` 既把刚性直段 20 m `jp-platform-bay-v3` 强行折线拼接在曲线上，又在 `FLOOR_DETAIL_M = 30` m 处硬切掉细地砖网格：
1. **连续曲线扫掠站台主体（彻底消除图 6 锯齿错位 & 断黄线 & 图 5 边缘闪烁）**：
   - 对每一段 `PlatformRun`，将**站台花岗岩铺装面、站台外缘混凝土裙墙（apron）、站台边沿石/排水篦子（coping）以及黄色点字盲道线（`点字ブロック`）**改为沿 `SmoothTrack` 曲率连续平滑扫掠生成（在 `stairBay` 区域精确留出楼梯井开口），不再用折线刚性直块拼接地坪与边缘！
   - 站台立柱、雨棚桁架、吊灯、発車標、站牌、长椅与楼梯扶梯模块继续精确贴合曲线切线排布；
   - 消除相邻 bay 边缘重叠导致的 Z-fighting，并对站台边沿石/排水槽做抗锯齿与各向异性过滤，彻底消灭图 5 红线标注的远景站台边缘高频闪烁！
2. **统一全站台远近地砖材质与色调（彻底消除图 3 红框 30 m 远近色差）**：
   - 取消导致 30 m 处地砖突然变色的 `FLOOR_DETAIL_M = 30` 材质切换断层，让整条站台从 0 m 到 220 m 使用**完全一致的半光花岗岩色彩、粗糙度与连续无缝贴图/顶灯倒影连续衰减**，保证任何视角下站台地坪远近色泽浑然一体！

### 任务 3 · 图 5 SSR 鬼影倒影根治（`ssr-pass.ts`）
- **现象**：近处悬吊的新宿站站牌竟然倒影在后方远处站台的地面上，且比例拉伸怪异。
- **根因**：① `ssr-pass.ts` 步进命中检测未排除位于反射面**前方**（更靠近相机、`sceneViewPos.z > viewPos.z + 0.05`）的前景遮挡物，且未校验射线是否从正面穿越（`prevDelta > 0.0` 时射线原本就处于前景物体之后）；② `roughness > 0.14` 时的 9 点 `streak` 模糊循环直接盲采 `uColorBuffer`，毫无深度权重校验，导致拉丝模糊横扫过前景站牌时把站牌像素涂抹到远方站台上！
- **修复**：
  - 在射线命中判定增加**前景遮挡剔除**（命中点必须位于反射面后方/合理深度范围，且拒绝从前景背面穿出的假命中）；
  - 在 `streak` 模糊循环中对每个采样点 `uvAt` 读取 `uDepthBuffer` 并校验其视图深度与 `hitViewPos.z` 的一致性（偏离阈值或位于反射面之前则权重归零），彻底杜绝前景站牌/立柱鬼影串台，同时保留干净真实的顶灯与列车近景倒影！补齐针对性单测。

### 任务 4 · 图 5 JR 东日本 1:1 `駅名標` & 站内悬吊导视系统升级
严格按 [jp-station-signage-reference.md](../../../3d-research/jp-station-signage-reference.md) §1 实拍规范重制 `station-layer.ts` / `signage.ts` 中的两类站台标牌（高分辨率 Canvas + 高 `anisotropy`）：
1. **JR 东日本 4 国语 LED 背光 `駅名標`**（覆盖新宿 `SJK / JY 17`、代々木 `JY 18`、原宿 `JY 19`、渋谷 `SBY / JY 20`）：
   - 深炭黑外框 + 洁白背光底；左上黑底白字三字母码（新宿 `SJK` / 涩谷 `SBY`）+ 粗山手绿框 `[JY 17]`；居中黑体 `新　宿` + `しんじゅく` + 右侧叠排 `新宿`（中）/ `신주쿠`（韩）；右上 `山`（黑底白字）+ `区`（白底黑框）；通栏山手绿带（中央深绿段 + 前进方向尖头箭头 + **带内黑字邻站名**）；底条英文 + 箭头侧小绿框邻站编号。
2. **JR 东日本 GK-Graphics 悬吊出口 & 换乘导视牌**（替换旧简陋纯黄 `↓ 出口 / のりかえ` 牌）：
   - **出口块**：亮黄底（`#FFD400`）+ 纯黑具体出口名（如新宿 `南口 South Exit` / `中央東口 Central East Exit` / `東口 East Exit` / `西口 West Exit`；代々木 `北口 / 西口`；原宿 `表参道改札 / 竹下口`；渋谷 `ハチ公改札 / 南改札`）+ 标准黑色楼梯/扶梯/出站象形图与粗黑箭头；
   - **换乘块**：白底/深炭黑框配真实彩色线标方块（如新宿 `[JC] 中央線`、`[JB] 中央・総武線`、`[JA] 埼京線`、`[JS] 湘南新宿ライン` + 私铁/地铁换乘提示）。

### 任务 5 · 图 4 站台楼梯交互、加载/切换过渡动画 & 3D 车站默认全屏
1. **杜绝“靠近楼梯口就被瞬间踢出”的粗暴体验**：
   - 将触发区拆为两级：**外圈接近提示区**（距离楼梯口 ~2.5–6.5 m 时，在画面下方优雅浮现与 Exhibition Timetable 零圆角极简风融为一体的克制微提示——深灰微透明细线卡，**严禁大红大黄突兀色**，提示如 `靠近新宿站内通道 · 步入楼梯口或按 E 进入站内 3D`）+ **内圈真正走入楼梯口触发区**（用户真正踏入楼梯井内部后，或按 `E` 确认后才触发进入！）。
2. **补齐两处丝滑过渡动画**（尊重 `prefers-reduced-motion`）：
   - **3D 实景首次加载完成**：加载幕布平滑淡出 + 相机柔和微推入场（告别生硬闪现）；
   - **3D 实景 ↔ 3D 站内双向切换**：短暂平滑淡入淡出 / 镜位过渡动画，告别割裂硬切！
3. **从 3D 实景进入 3D 车站一律默认全屏 + 全屏态保留原生返场按钮**：
   - 无论点击右上角 `进入新宿站内 3D` 还是走入楼梯口，切换至 `<StationExplorer />` 时一律默认进入 **`全屏模式`**（同时保留 `全部楼层` 默认展开）；
   - 顺手闭环 `V3-W3` 报告 §4 #1：在 `packages/station-3d` 全屏模式头部/站台详情卡原生透出 **`进入该站台 3D 实景`** 按钮，实现全屏站内 3D ↔ 3D 实景站台无缝往返！

---

## 2. `ownedPaths`（与 `W4-S1` 100% 零重叠）

- `packages/world-3d-renderer/**`
- `packages/world-3d-runtime/**`
- `packages/station-3d/**`（仅新增全屏模式默认入口与站台 3D 实景跳转插槽/按钮，严禁破坏既有站内导航单测）
- `apps/web/src/modules/rail-3d/**`
- `apps/web/src/features/rail-3d/**`
- `apps/web/src/features/station-3d/**`
- `apps/web/src/modules/station-3d/**`
- `apps/web/src/app/**`
- `apps/web/src/assets/fonts/**`（仅若新文案触发 `fonts:subset`；`fonts:check` 必须 0 缺字）
- `apps/web/tests/**`
- `docs/dispatch/reports/p35-3dv3-platform-ssr-ux.md`

> 严禁修改 `packages/rail-3d-assets/**`、`pnpm-lock.yaml`（零新增外部 npm 依赖）、`E:\SENKIRO`、`integration-phase-3.5`、`integration-phase-4`；不合并、不推送。

---

## 3. 原子里程碑与验收要求

- **M1 · 几何与渲染根治**：连续曲线扫掠站台面/外墙/边沿/连续黄盲道 + 消除 30 m 远近地砖色差与边缘闪烁 + `ssr-pass.ts` 前景遮挡/深度模糊防鬼影修复 + 单测。
- **M2 · 1:1 实拍标牌与 LED 校准**：ATOS 彻底移除 `Now stopping`、E235 前面 `Bound for / 方面` 浅黄绿校色、JR 东日本 4 国语 `駅名標` 与 GK-Graphics 出口/换乘悬吊导视重制。
- **M3 · 站台楼梯两级交互 + 加载/切换过渡动画 + `<StationExplorer />` 默认全屏与全屏返场按钮 + 审片与全套校验**：
  - 独立缓存 `$env:TURBO_CACHE_DIR = 'E:\Workteree\SENKIRO\p35-3dv3-platform-ssr-ux\.turbo\cache'` 跑通 `fonts:check`、`pnpm check`、`pnpm build`（入口严格 `< 200 KiB gzip`）、`world-3d-renderer` / `world-3d-runtime` / `station-3d` / `web` 相关单测与 Playwright 3D E2E；
  - 在 `vite preview` 真 WebGL2 环境下针对 Morii 6 张图逐一复拍对比图至仓外 `E:\Workteree\SENKIRO-evidence\2026-12-24\p35-3dv3-platform-ssr-ux\`（涵盖：ATOS 接近与停车帧、E235 前面浅黄绿 `方面`、站台远近同色全长视角、站台曲线无缝连续黄盲道、新宿 `駅名標`+出口/换乘导视特写+无鬼影倒影确认、靠近楼梯微提示截图、全屏新宿站内 3D + 全屏态「进入该站台 3D 实景」按钮截图）并逐张目视核看；
  - 提交交接报告 `docs/dispatch/reports/p35-3dv3-platform-ssr-ux.md` 回报 `READY_FOR_MERGE`。
