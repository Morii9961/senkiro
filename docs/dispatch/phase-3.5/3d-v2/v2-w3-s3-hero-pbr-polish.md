# 派单书 · P3.5-3D-V2-W3-S3（WebGL2 双英雄景箱写实 PBR 材质升级、16 MiB 懒加载预算放宽与实景合流收口）

- **单号**：`P3.5-3D-V2-W3-S3`
- **所属波次**：SENKIRO 3D v2 · Wave 3（Plan A 实机写实质感升级收口单，完成后即进 `V2-W4` 终验录屏与 Morii 整装实机预览）
- **指定执行模型**：**Gemini 4 Neon**（零 Codex 消耗；若实际执行窗口不同按 `HANDOFF_PROTOCOL §5` 如实署名）
- **署名行（唯一允许，正文后空一行）**：
  `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`
- **Base Branch**：`integration/phase-3.5-3d`（已合齐 `W2-S1` 新宿 R2 `shinjuku-hero.glb` + `W2-S2` 涩谷 R2 `shibuya-hero.glb` + `W2-S3` 21 件共享微件/车队 + `W3-S1` 控制舱 + `W3-S2` 总装接线）
- **Target Branch / Worktree**：`feat/p35-3dv2-hero-pbr-polish` · `E:\Workteree\SENKIRO\p35-3dv2-hero-pbr-polish`
- **交接报告**：`docs/dispatch/reports/p35-3dv2-hero-pbr-polish.md`

---

## 1. 背景与必须打穿的 4 项核心交付

`W2-S1`（新宿 R2）、`W2-S2`（涩谷 R2）与 `W3-S2`（总装接线）已全部合流，Vite 生产包已自动发现并输出 `shinjuku-hero.glb` 与 `shibuya-hero.glb`。对照 Morii 给出的现实涩谷写实标杆（`BV11FUNztEHp`）与两站 R2 审片结论，本单在**零 Codex 额度消耗**的前提下，从 WebGL2 运行时材质/光影/裁切层面彻底消除“干净 CG 塑料感”，并把合流后 2 条预期“尚无英雄 GLB”的旧单测转为真实英雄就位断言：

1. **WebGL2 双英雄景箱写实 PBR 材质升级器（`packages/rail-3d-scene/src/v2-engine/hero-pbr-upgrader.ts`）**：
   - 在 `hero-diorama-loader.ts` 载入 `shinjuku-hero.glb` / `shibuya-hero.glb` 后自动调用 `upgradeHeroDioramaMaterials(root, context)`，**绝不破坏动态槽位（`ATOS_window_off`、`timing_window_off`、`signal_lamp_*`、`repeater_lamp_active`）或原始烘焙文字贴图**，按材质/网格名分类叠加 `W1-S2` 写实微细节与动态日照响应：
     - **风化沥青与磨损斑马线**（匹配 `asphalt`/`road`/`street`/`pave`/`crosswalk`/`zebra`/`lane`）：叠加 `W1-S2` 微颗粒法线与空间变化粗糙度（胎痕微反光 vs 路肩干哑面），并在黄昏/蓝调/夜景微调 `envMapIntensity` 与粗糙度，承接街灯、QFRONT 大屏与车灯地面反光；
     - **风化混凝土、石阶与广场铺装**（匹配 `concrete`/`pier`/`wall`/`plaza`/`stone`/`granite`/`curb`/`roof`/`slab`）：叠加混凝土/石材微法线、粗糙度扰动与轻度污渍/暗角调制，消除平坦大面塑料感，同时给新宿大ガード桥下暗部保留合理 IBL 补光，防止日间暗部死黑；
     - **真实反光建筑玻璃幕墙与室内暖/冷纵深**（匹配 `glass`/`window`/`glazing`/`curtain`/`facade`）：调优低粗糙度高反光（`roughness ∈ [0.08, 0.20]`、`envMapIntensity ∈ [1.3, 1.8]`，实时反射 `PhysicalSkyAndHdriRig` 物理天空/HDRI），并随 `solarAltitudeDeg` 驱动黄昏/夜景错落暖冷室内微发光；
     - **铆接钢梁、工业金属与忠犬八公青铜**（匹配 `steel`/`girder`/`metal`/`iron`/`rail`/`canopy`/`bronze`/`hachiko`/`brass`）：校准真实金属度与磨损粗糙度变化，让大ガード铆钉梁、山手线高架钢构与青铜八公像在正午/落日/蓝调下呈现清晰高光层次；
     - **克制东京夜光与选择性 HDR Bloom 校准**（匹配 `screen`/`led`/`sign`/`neon`/`lantern`/`lamp`/`marquee`/`bulb`/`billboard`）：随连续日照高度角平滑驱动自发光增益——日间保持清晰不刺眼，蓝调/夜景拉出回忆横丁暖灯（~2700K）、下穿冷白（~5000K）与 QFRONT 曲屏（~6500K）层次，配合 `V2PostFxPipeline` 选择性 Bloom 绝不过曝糊白；
     - 全部新增纹理/材质严格纳入 `GpuResourceRegistry` 托管，10× `mount/dispose` 零泄漏归零。
2. **涩谷 109 西延裁切边界对齐（防 PLATEAU 双层叠楼）**：
   - 核查 `W2-S2` 回执指出的“109 圆筒大厦位于当前 300 m 涩谷裁剪盒西界之外”：`SB-08`（109）在 `SB-01` 西侧约 `-157.3 m`，即 `EPSG:6677 eastM ≈ -12184.4 m`，而 `RAW_HERO_CUTOUT_BOXES` 中 `shibuya` 当前 `eastMin = -12090.249`；
   - 仅扩展 `shibuya` 英雄裁剪盒西界（如覆盖至 `eastMin ≈ -12240` 并保留羽化 `featherM = 12 m`）以完整包纳 109 西延精模，防止进入涩谷景箱时 PLATEAU 远景楼与 109 精模叠楼穿插；保持现有 `W1-S1` 单测全部通过（必要时同步更新对应坐标断言）。
3. **懒加载英雄景箱预算放宽至 `16 MiB` + 2 条合流单测转实景断言 + `hud-messages.ts` 整理**：
   - 按 Morii 2026-12-20 裁定（懒加载景箱完全不占 200 KiB 入口包，放宽体积帽避免束缚写实贴图）：将 `packages/rail-3d-assets/src/manifests/v2-hero-shinjuku.ts`、`v2-hero-shibuya.ts` 及对应单测的软上限从 `2.5 MiB` 放宽至 `16 MiB`（`16_777_216 B`），保持现有两份 GLB 的精确实测字节与单测全绿；
   - 修复合流后失败的 2 条预期“英雄 GLB 尚未入库”的旧单测：
     - `packages/rail-3d-scene/tests/v2-w3-s2-fixtures-hero.test.ts`：拆成两项验证——① 传 `isGlbAvailable: () => false` 时保持 `plateau_base_only` 零请求；② 真实磁盘路径上 `shinjuku-hero.glb` 与 `shibuya-hero.glb` 均已就位可加载；
     - `apps/web/tests/rail-3d/v2-hero-wiring.test.tsx`：改为断言真实懒加载 glob 已自动发现 `shinjuku-hero.glb` 与 `shibuya-hero.glb`（`supports('shinjuku') === true` & `supports('shibuya') === true`），同时保留空 `glbUrls: {}` 回退测试；
   - 将 `W3-S2` 暂存于 `TokyoV2SandboxViewport.tsx` 的英雄挂载三语状态提示迁入 `apps/web/src/features/rail-3d/runtime/hud-messages.ts`（确保 `fonts:check` 100% 覆盖）。
4. **真机 WebGL2 生产构建实拍验证（眼见为实）**：
   - 使用 Playwright 针对真实 `pnpm build` 后的 `vite preview` 实拍至少 8 张 WebGL2 真实画面存入仓外 `E:\Workteree\SENKIRO-evidence\2026-12-20\p35-3dv2-hero-pbr-polish\`：
     - 新宿英雄景箱（正午 / 蓝调 / 夜景 × 大ガード + 回忆横丁 + 14 番线动态 ATOS 与走针时钟）；
     - 涩谷英雄景箱（正午 / 蓝调 / 夜景 × 十字路口 + QFRONT + 109 + 八公像 + 改札口）；
     - 东京都心沙盘（真实 E235/E233/N700S 编组 + 足迹夜景光带）；
   - 逐张目视核看确认：无叠楼穿插、无塑料纯色块、无死黑/过曝白块、控制台 0 报错、入口静包继续 `< 200 KiB gzip`。

### 严格隔离红线
- **严禁**修改 `packages/rail-3d-assets/assets/glb/**`（不重新跑 Blender，零 Codex 额度）、`packages/rail-3d-core/**`、`apps/web/tests/e2e/bundle.spec.ts`、`pnpm-lock.yaml`、v1 `packages/rail-3d-scene/src/engine.ts` 或主检出 `E:\SENKIRO`；不合并、不推送。

---

## 2. `ownedPaths`（独占写区）

- `packages/rail-3d-scene/src/v2-engine/hero-pbr-upgrader.ts`（新建）
- `packages/rail-3d-scene/src/v2-engine/hero-diorama-loader.ts`、`packages/rail-3d-scene/src/v2-engine/tokyo-v2-scene-engine.ts`、`packages/rail-3d-scene/src/v2-engine/index.ts`、`packages/rail-3d-scene/src/v2-engine/types.ts`
- `packages/rail-3d-scene/src/plateau/registry-data.ts`（仅调整 `shibuya` 英雄裁剪盒西界包纳 109，不改动 60 条 PLATEAU URL）
- `packages/rail-3d-scene/tests/v2-w3-s2-fixtures-hero.test.ts`、`packages/rail-3d-scene/tests/v2-w3-s3-*.test.ts`（新建）、`packages/rail-3d-scene/tests/v2-w1-s1-*.test.ts`（仅若需同步涩谷裁剪盒西界断言）
- `packages/rail-3d-assets/src/manifests/v2-hero-shinjuku.ts`、`packages/rail-3d-assets/src/manifests/v2-hero-shibuya.ts`、`packages/rail-3d-assets/tests/v2-hero-shinjuku.test.ts`、`packages/rail-3d-assets/tests/v2-hero-shibuya.test.ts`（仅放宽懒加载预算帽至 16 MiB）
- `apps/web/src/features/rail-3d/runtime/hud-messages.ts`、`apps/web/src/features/rail-3d/TokyoV2SandboxViewport.tsx`、`apps/web/tests/rail-3d/v2-hero-wiring.test.tsx`
- `docs/dispatch/reports/p35-3dv2-hero-pbr-polish.md`（标准交接报告）

---

## 3. 原子里程碑（M1 / M2 / M3）

- **M1 · PBR 真实材质升级器 + 涩谷 109 西界裁切对齐 + 16 MiB 预算放宽**：
  - 完成 `hero-pbr-upgrader.ts`、接入 `hero-diorama-loader.ts` 与连续日照同步，调整 `shibuya` 西界裁剪盒，放宽英雄清单帽至 16 MiB，补写 `v2-w3-s3-pbr-upgrader.test.ts` 并修复 `v2-w3-s2-fixtures-hero.test.ts`，跑通 `rail-3d-assets` 与 `rail-3d-scene` 全部单测后提交 M1。
- **M2 · `hud-messages.ts` 迁移 + `v2-hero-wiring.test.tsx` 实景断言修复**：
  - 完成三语提示迁移与 `v2-hero-wiring.test.tsx` 修复，验证 `fonts:check` 100% 与 `web` 全量单测全绿后提交 M2。
- **M3 · 全仓构建、4 套 Chromium E2E、真机 WebGL2 8 图实拍目视复核与交接**：
  - 设置 `$env:TURBO_CACHE_DIR = 'E:\Workteree\SENKIRO\p35-3dv2-hero-pbr-polish\.turbo\p35-3dv2-hero-pbr-polish-cache'` 与 `$env:SENKIRO_E2E_PORT = '27839'`；
  - 跑通 `pnpm check`、`pnpm --filter @senkiro/rail-3d-assets test`、`pnpm --filter @senkiro/rail-3d-scene test`、`pnpm --filter @senkiro/web test`、`pnpm --filter @senkiro/web run fonts:check`、`pnpm build`（`dist/assets/*.ts === 0`）与 4 套 Chromium E2E（`bundle` + `corridor` + `isolation` + `v2-cockpit`，全绿且入口 `< 200 KiB gzip`）；
  - 仓外实拍 8 张 WebGL2 真实图并逐张目视核看，提交 `docs/dispatch/reports/p35-3dv2-hero-pbr-polish.md` 回交 `READY_FOR_MERGE`。
