# 派单书 · P3.5-3D-V2-W4（最终视觉 P0 清零 + 60fps 实机录屏 + 全仓 Exit Gate 终验）

- **单号**：`P3.5-3D-V2-W4`（SENKIRO Phase 3.5 · 3D v2 最终收官 Exit Gate）
- **所属波次**：SENKIRO 3D v2 · Wave 4（收官单，完成后合入集成线即交 Morii 整装实机预览并进入 `main` 发布签发）
- **指定执行模型**：**Claude Opus 5.5**（零 Codex 消耗；若实际执行窗口不同按 `HANDOFF_PROTOCOL §5` 如实署名）
- **署名行（唯一允许，正文后空一行）**：
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
- **Base Branch**：`integration/phase-3.5-3d`（已合齐 11/12 单：Wave 0 2/2 + Wave 1 3/3 + Wave 2 3/3 + Wave 3 3/3）
- **Target Branch / Worktree**：`feat/p35-3dv2-exit` · `E:\Workteree\SENKIRO\p35-3dv2-exit`
- **交接报告**：`docs/dispatch/reports/p35-3dv2-exit.md`

---

## 1. 背景与 M1 必清零视觉清单（来自 W3-S3 10 张真机 RTX 4080 独立审片）

`W3-S3` 的 10 张真机硬件 WebGL2 截图验证了天空穹顶、克制 Bloom、回忆横丁蓝调与大ガード落日氛围已显著脱离灰模，但独立视觉审片精准抓出了 **4 项 P0 硬缺陷 + 3 项 P1 打磨项**。本单作为最终 Exit Gate，必须在签发前将其一次性清零：

### P0 视觉硬缺陷（4 项必须 100% 清零）
1. **P0-1 · 根治新宿 14 番线 ATOS LED 点阵重影乱码（Shot 03）**：
   - 核查 `packages/rail-3d-assets/src/materials-v2/atos-led-shader.ts` 与 `packages/rail-3d-scene/src/v2-engine/hero-diorama-loader.ts`（排查离屏画布残影、前后双面片 Z-fighting、UV 重复/拉伸或日英帧叠加），确保 14 番线特写下 3 行发车字（种别/时刻/行先/两数）**像素级清晰可读、零重影乱码**。
2. **P0-2 · 恢复东京都心沙盘（Shots 09–10）真 PLATEAU 2025 7 区城市建筑群 + 轨道抗闪烁与平顺化**：
   - 诊断为何景箱模式（Shot 04）能正常显示西新宿 PLATEAU 摩天楼，而宏观沙盘（Shots 09–10）却几乎零建筑（排查 `TokyoPlateauCityLayer` 的高空 SSE/`errorTarget`、7 区瓦片激活范围、沙盘相机 `far` 裁切、浮窗原点同步或加载等待条件），确保沙盘模式下 **7 区真实 PLATEAU 建筑群随列车与足迹光带饱满呈现**；
   - 给沙盘未点亮轨带施加合理 `+Y` 偏移与 `polygonOffset` 根除远景虚线 Z-fighting（Shot 10），并对沙盘山手线折线做温和视觉曲线平滑（继续诚实保留 3 段直线弦披露）。
3. **P0-3 · 清除涩谷 109 右翼无贴图灰块与正中粉色点光源白斑（Shot 07）**：
   - 定位 109 右翼突出的无贴图灰块（核查 `shibuya` 裁剪盒边界对 PLATEAU 建筑的裁剪误差，或 `shibuya-hero.glb` 后侧裸墙/翼板并在加载器精准裁切/上材），彻底消除穿插感；
   - 调整 `hero-pbr-upgrader.ts` 夜间局域补光位置与衰减半径，消除 109 曲面正中刺眼的粉色/白色点光源反射光斑。
4. **P0-4 · 修复涩谷左侧高楼纯黑死牌（Shot 06）**：
   - 在 `hero-pbr-upgrader.ts` 识别并升级涩谷左侧高楼两块纯黑无贴图广告牌为低调真实东京商业自发光/玻璃幕墙质感，杜绝大片死黑矩形。

### P1 高性价比打磨（3 项同步清零）
5. **收紧空灰护城河 + 补齐 14 番线后方站场纵深（Shots 01/02/03/05/07）**：
   - 将新宿与涩谷的 PLATEAU 裁剪盒精准收紧至两座精模真实建筑覆盖轮廓（搭配 6–8 m 平滑羽化），让真实 PLATEAU 2025 建筑群紧贴大ガード、回忆横丁与涩谷十字路口四周；在新宿 14 番线视野后方补入轻量邻线/站台/城市远景承接，告别空灰海。
6. **增强路面磨损质感与八公像接触阴影（Shots 01/02/05/06/08）**：
   - 拉开沥青/斑马线法线与胎痕粗糙度反差，避免平滑哑光灰面；在八公像基座、花坛、长椅与树干底部补齐柔和接触阴影/强化 `N8AO`，彻底消除悬浮感。
7. **用户面 HUD 文案与卡片清理**：
   - 清除内部工程措辞（如 `Wave 2 英雄景箱已接入 (SJ-08 原点...)` / `SB-01 原点` 改为优雅的展览馆风格说明）；
   - 涩谷景箱中 `站台环顾` 按钮更名为贴合场景的 `广场环顾`（ja: `ハチ公前` / en: `Plaza Orbit`）；
   - 宏观东京沙盘模式下隐藏或按实际焦点站切换左下角实时发车标（避免看原宿足迹时左下角固定挂着新宿 14 番线卡片）；
   - 若新增或改动任何 CJK 字符，务必执行 `pnpm --filter @senkiro/web run fonts:subset` 并确保 `fonts:check` 100% 覆盖！

---

## 2. `ownedPaths`（Exit Gate 允许修改范围）

- `packages/rail-3d-assets/src/materials-v2/atos-led-shader.ts`（仅限修复 P0-1 ATOS 点阵重影与对应单测 `packages/rail-3d-assets/tests/v2-w1-s2-atos-led.test.ts`）
- `packages/rail-3d-scene/src/plateau/**`、`packages/rail-3d-scene/src/v2-engine/**`、`packages/rail-3d-scene/src/postfx/**`、`packages/rail-3d-scene/tests/**`
- `apps/web/src/features/rail-3d/**`、`apps/web/src/assets/fonts/**`（仅当 `fonts:check` 需要重建子集时）、`apps/web/tests/rail-3d/**`、`apps/web/tests/e2e/p35-3d-v2-cockpit.spec.ts`
- `docs/dispatch/reports/p35-3dv2-exit.md`（正式终验交接报告）

### 严格红线
- **严禁修改** `packages/rail-3d-assets/assets/glb/**`、`apps/web/tests/e2e/bundle.spec.ts` 预算阈值（严守 `< 200 KiB gzip`）、`pnpm-lock.yaml`、v1 `packages/rail-3d-scene/src/engine.ts` 或主检出 `E:\SENKIRO`；
- 不合并、不推送；任何临时抓拍/录屏脚本不得留在工作树内（全部审片图与视频落于仓外 `E:\Workteree\SENKIRO-evidence\2026-12-21\p35-3dv2-exit\`）。

---

## 3. 原子里程碑（M1 / M2 / M3）

- **M1 · 全部 4 项 P0 + 3 项 P1 视觉/HUD 缺陷清零与单测覆盖**：
  - 根治 ATOS 重影、恢复沙盘 7 区 PLATEAU 建筑与轨道抗闪烁、消除涩谷 109 右翼灰块/粉色光斑/左侧黑牌、收紧护城河与补齐 14 番线纵深/八公像接触阴影/路面磨损、清理 HUD 文案与发车标作用域；补齐对应回归单测后提交 M1。
- **M2 · 真机硬件 WebGL2 10 图复拍自检 + 2 段 60fps `FFmpeg` 审片录屏**：
  - 基于真实生产构建 `pnpm build` + `vite preview`，在 `E:\Workteree\SENKIRO-evidence\2026-12-21\p35-3dv2-exit\` 输出全部 10 张复拍关键帧（逐张目视确认 4 项 P0 + 3 项 P1 全部清零，0 控制台报错），并调用本机 `C:\tools\ffmpeg\bin\ffmpeg.exe` 合成 2 段 60fps 实机审片录屏（`01-tokyo-sandbox-60fps.mp4` 与 `02-shinjuku-shibuya-hero-60fps.mp4`）；如有任何微调立刻修完复拍并提交 M2。
- **M3 · 全仓 20 包 Exit Gate 终验与正式交接**：
  - 设定 `$env:TURBO_CACHE_DIR = 'E:\Workteree\SENKIRO\p35-3dv2-exit\.turbo\p35-3dv2-exit-cache'` 与 `$env:SENKIRO_E2E_PORT = '27840'`；
  - 跑通以下全部终验命令并逐项记录真实退出码与数值：
    1. `pnpm check`（Biome + 20/20 typecheck）
    2. `pnpm --filter @senkiro/web run fonts:check`（CJK 100% 覆盖）
    3. `pnpm exec turbo run test --force`（全仓 20 包全部 Vitest 单测）
    4. `pnpm exec turbo run build --force`（确认 `apps/web/dist/assets/*.ts === 0`）
    5. Playwright Chromium E2E：`bundle.spec.ts`（8/8，入口静包 `< 200 KiB gzip`）、`p35-3d-corridor.spec.ts`、`p35-3d-isolation.spec.ts`、`p35-3d-v2-cockpit.spec.ts`、`p35v2-atlas.spec.ts`、`p35v2-route.spec.ts`、`p35v2-layout.spec.ts`；
  - 提交 `docs/dispatch/reports/p35-3dv2-exit.md` 并回交 `READY_FOR_MERGE`。
