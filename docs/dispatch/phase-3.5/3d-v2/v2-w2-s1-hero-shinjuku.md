# 派单书 · P3.5-3D-V2-W2-S1（R2 收口 · 新宿大ガード + 回忆横丁 + 14 番线英雄景箱）

- **单号**：`P3.5-3D-V2-W2-S1`（R2 正式放行收口，在已有 R1 成果上精修，**保留首轮与 R1 全部提交不改写**）
- **所属波次**：SENKIRO 3D v2 · Wave 2（英雄景箱①，与 `V2-W2-S2` 涩谷 R2、`V2-W3-S2` 运行时接线 100% 写区互斥并行）
- **指定执行模型**：**Codex GPT-6.3 Astra**
- **署名行（唯一允许，正文后空一行）**：
  `Co-authored-by: Codex <267193182+codex@users.noreply.github.com>`
- **Target Branch / Worktree**：`feat/p35-3dv2-hero-shinjuku` · `E:\Workteree\SENKIRO\p35-3dv2-hero-shinjuku`（复用既有树与历史 `ec9df24`，开工先 `git merge --no-edit integration/phase-3.5-3d` 同步 W1 + W2-S3 + W3-S1 基线，纯合并提交不加署名行）
- **交接报告**：`docs/dispatch/reports/p35-3dv2-hero-shinjuku.md`

---

## 1. R1 视觉审计定论与 R2 必改清单

R1 审片定论：**`CONDITIONAL_PASS`** — 铆接大ガード三跨斜桥、10 线道床/接触网、防滑人行下穿通道、14 番线雨棚结构与「思い出横丁」暖灯巷口已经立住；但在实机 WebGL2（PBR + N8AO + 选择性 HDR Bloom + 真 PLATEAU 2025 建筑群）合入前，必须清零以下 **4 项硬缺陷**：

1. **清除塑料色块立面与空白招牌（关闭近景出戏点）**：
   - 替换回忆横丁两侧的粉彩扁平卷帘矩形、原色方块贩卖机与黑横线假字红黄盒，改为带金属/木格栅微起伏、真实风化粗糙度与原创无商标东京居酒屋/横丁招牌（严禁复制任何真实第三方商标/店铺 logo）；
   - 给大ガード护栏蓝牌与屋顶广告框补齐原创非商标交通/街区构图贴图（禁止纯色空白蓝块/灰横条）；
   - 替换纯白自发光方块路灯为真实灯杆灯头形体，并与暖色横丁灯笼（~2700K）和冷白通道/站台荧光灯（~5000K）拉开色温层次，避免 `HDR Bloom` 糊成白块。
2. **修边融入真 PLATEAU 2025 300 m 英雄裁剪盒（告别灰白底板与漏天缝）**：
   - 去掉大面积裸米色外围平底板和粗糙占位远楼方块，封堵大ガード桥台与回忆横丁连棚之间的漏天缝隙，使外围街廓自然衔接 `TokyoPlateauCityLayer` 的 300 m 新宿英雄裁剪盒（中心 `EPSG:6677 (-12075.234, -34085.769)`）；
   - **坐标锚点冻结**：继续以 `SJ-08`（`EPSG:6677 eastM = -12078.538, northM = -33985.805`，GSI 地面高 `groundElevationTpM = 31.4 m`）为 GLB 局部原点 `(0, 0, 0)`，右手 Y-Up（`+X` 东、`+Y` 上、`+Z` 南，1 unit = 1 m）。
3. **100% 对齐 `W2-S3` 动态挂点与材质槽（直接由 `W3-S2` 运行时激活）**：
   - 保留/对齐全部动态材质槽与归零枢轴（严禁静态贴死时间或假发车时刻）：
     - `ATOS_window_off`（14 番线 24-dot ATOS 暗屏发光面，UV `[0,1]` 铺满有效发光区，供 `W1-S2` `AtosDisplayController` 点阵 Shader 接管）；
     - `timing_window_off`（出发时机显示器暗屏面）；
     - `clock_hour`、`clock_minute`、`clock_second`（14 番线方钟三针归零枢轴，12:00 零位，供 `W3-S2` 绑定连续 JST 日照时钟实时走针）；
     - 共享挂件空节点保持清晰可识别：`Service_yoke`、`Timing_bracket`、`rack_end`、`luminaire`、`lamp_socket`。
4. **规范化单品导出、清单、ODbL 许可隔离与自动化单测**：
   - **唯一生产 GLB 路径**：`packages/rail-3d-assets/assets/glb/v2-hero-shinjuku/shinjuku-hero.glb`（Draco L8/Q16，`≤ 2.5 MiB / 2,621,440 B`，零外链 URI，零非均匀缩放）；**删除** `packages/rail-3d-assets/assets/glb/v2-hero-shinjuku/` 下冗余旧版 `shinjuku.glb` 与 `r1/shinjuku.glb`（避免 Vite `import.meta.glob` 把重复 GLB 打进 `dist/assets`！旧历史完整保留在 Git 提交记录里）；
   - **ODbL 1.0 隔离**：将源自 OSM 的 `anchors.json` 明确命名为 `anchors.odbl.json`（保留完整 `© OpenStreetMap contributors, ODbL 1.0` 归因且仅留在 `blender-src/v2-hero-shinjuku/` 离线源码目录，绝不进入运行时主包）；
   - **强类型清单与单测**：新建 `packages/rail-3d-assets/src/manifests/v2-hero-shinjuku.ts`（登记 `shinjuku-hero.glb` 路径、SJ-08 原点、300 m 裁剪盒 ID `'shinjuku'`、体积/面数/材质槽/挂点与诚实边界 `railTopElevationM: null, stop: null, doorAlignment: null, doorSyncAllowed: false`）及 `packages/rail-3d-assets/tests/v2-hero-shinjuku.test.ts`（校验文件存在、体积 `≤ 2.5 MiB`、GLB/Draco 头、必需节点与材质槽、无外部 URI、诚实字段断言）。

### 严格隔离红线（与 `W2-S2` / `W3-S2` 零冲突）
- **严禁修改** `packages/rail-3d-assets/package.json`、`packages/rail-3d-assets/src/index.ts`、`packages/rail-3d-assets/src/manifests/v2-shared-fleet.ts`、`packages/rail-3d-assets/{blender-src,assets/glb}/v2-hero-shibuya/**`、`packages/rail-3d-scene/**`、`apps/web/**`、`pnpm-lock.yaml`；
- **不改写首轮与 R1 历史提交**（只在其上追加新提交）；不合并、不推送。

---

## 2. `ownedPaths`（独占写区）

- `packages/rail-3d-assets/blender-src/v2-hero-shinjuku/**`
- `packages/rail-3d-assets/assets/glb/v2-hero-shinjuku/**`（完工后该目录仅保留单一生产文件 `shinjuku-hero.glb`）
- `packages/rail-3d-assets/src/manifests/v2-hero-shinjuku.ts`（新建）
- `packages/rail-3d-assets/tests/v2-hero-shinjuku.test.ts`（新建）
- `docs/dispatch/reports/p35-3dv2-hero-shinjuku.md`

---

## 3. 原子里程碑（M1 / M2 / M3）

- **M1 · 基线同步 + ODbL 隔离 + R2 精细修模与灯具/招牌升级**：
  - 合并 `integration/phase-3.5-3d`，改名隔离 `anchors.odbl.json`，完成回忆横丁立面/招牌、大ガード标识、真实灯具色温分层、修边去裸底板/补漏天缝，以及 14 番线 ATOS/时钟/共享挂点校验，提交 M1。
- **M2 · 规范导出 `shinjuku-hero.glb` + 清单与 Vitest 单测**：
  - Blender 5.3.1 导出单一生产 GLB `packages/rail-3d-assets/assets/glb/v2-hero-shinjuku/shinjuku-hero.glb`（Draco L8/Q16，`≤ 2.5 MiB`），清理冗余旧 GLB，补写 `v2-hero-shinjuku.ts` 与 `v2-hero-shinjuku.test.ts`，提交 M2。
- **M3 · 独立回读审片、Khronos 校验与全仓验证**：
  - Blender 5.3.1 从 `shinjuku-hero.glb` 独立回读渲染至少 6 张 R2 审片图（`west` / `walk` / `arcade` / `near` / `platform` / `aerial`）存入仓外 `E:\Workteree\SENKIRO-evidence\2026-12-20\p35-3dv2-hero-shinjuku\` 并逐张目视核看确认 4 项缺陷清零；
  - 跑通 Khronos `gltf-validator`（如本机可用）、`pnpm check`、`pnpm --filter @senkiro/rail-3d-assets test`、`pnpm build`（独立 `TURBO_CACHE_DIR`）；
  - 更新 `docs/dispatch/reports/p35-3dv2-hero-shinjuku.md` 并回交 `READY_FOR_MERGE`。
