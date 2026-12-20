# 派单书 · P3.5-3D-V2-W2-S2（R2 写实精修 · 涩谷站 + 涩谷十字路口 Scramble Crossing 英雄景箱）

- **单号**：`P3.5-3D-V2-W2-S2`（R2 正式放行精修，**Morii 重点指定必看地标**，保留首轮与 R1 历史提交不改写）
- **所属波次**：SENKIRO 3D v2 · Wave 2（英雄景箱②，与 `V2-W2-S1` 新宿 R2、`V2-W3-S2` 运行时接线 100% 写区互斥并行）
- **指定执行模型**：**Codex GPT-6.3 Astra**
- **署名行（唯一允许，正文后空一行）**：
  `Co-authored-by: Codex <267193182+codex@users.noreply.github.com>`
- **Target Branch / Worktree**：`feat/p35-3dv2-hero-shibuya` · `E:\Workteree\SENKIRO\p35-3dv2-hero-shibuya`（复用既有树与历史 `338bdbc`，开工先 `git merge --no-edit integration/phase-3.5-3d` 同步 W1 + W2-S3 + W3-S1 基线，纯合并提交不加署名行）
- **交接报告**：`docs/dispatch/reports/p35-3dv2-hero-shibuya.md`

---

## 1. R1 视觉审计定论与 R2 必改清单

R1 审片定论：**`NEEDS_REWORK`** — 五岔斑马线、QFRONT 折面、Magnet 拐角、道玄坂 109 圆筒、高楼与塔吊大关系已准，但当前观感仍是“彩色体块白模”。要达到让 Morii 眼前一亮的真涩谷水准，R2 必须逐项打穿以下 **4 项硬清单**：

1. **补齐涩谷视觉灵魂：建筑立面招牌、媒体巨屏与夜光层次（严禁零招牌空白块）**：
   - **QFRONT 折面巨屏**：将空白灰格栅改为高对比度自发光曲面/折面大屏材质（原创无商标涩谷街景图形/天气/时刻视觉，预留独立自发光材质槽以便黄昏/夜景触发选择性 `HDR Bloom`），底层补入暖光透视橱窗与玻璃幕墙反光层；
   - **109 圆筒大厦**：告别红块+白墙——制作带垂直金属肋、深色玻璃窗带与顶部原创几何发光塔冠徽标/东京街区字样（不抄袭注册商标，但一眼可辨涩谷道玄坂圆筒地标）；
   - **JR 涩谷站八公口门头**：告别巨大青/黄空白板——制作真实比例 JR 风格绿白/深灰门头桁架与清晰可辨的日英导视牌「渋谷駅 ハチ公口 / Shibuya Sta. Hachiko Exit」（原创清晰矢量/像素贴图，零空白板）；
   - **Magnet 与路口商业立面**：补齐多层玻璃橱窗、楼顶霓虹/灯箱边框与夜晚窗格亮灯层次，拉开冷白大屏（~6500K）与暖色店面（~2800K）对比。
2. **补齐涩谷核心地标与轨道交通实感（告别空壳与平滑板）**：
   - **忠犬八公像与八公广场**：在花岗岩台座上精雕可辨认的青铜忠犬坐姿像（`Hachiko_statue`）+ 广场花坛/长椅/引导立柱/地铁入口雨棚；
   - **八公口改札厅内景**：在 `gate` 视图内补齐成排真实比例自动检票机阵列、顶部悬吊导视灯箱、`ATOS_window_off` 发光槽位与票价/购票机墙面，彻底消除空洞穿堂感；
   - **山手线 & 银座线高架实感**：将无特征光滑板改为铆接钢梁/箱梁、双轨/道床/轨枕、接触网立柱与吊弦（几何基准与 `W2-S3` `viaduct-yamanote.glb` / `viaduct-ginza.glb` 对齐，保留 `Yamanote` / `Ginza` 挂点，继续诚实标明 8 m / 15 m 为构图示意高度）；
   - **路口交通与行人信号灯**：给前景横臂信号灯补齐遮阳罩、真实红/绿/黄透光灯镜与倒计时灯箱，保留 `street_mast_*`、`lamp_socket`、`gate_lamp`、`rack_end` 挂点。
3. **告别低模几何树与无纹理地面，自然融入 PLATEAU 2025 300 m 英雄裁剪盒**：
   - 将粗糙二十面体球团树替换为多枝干+分层细叶簇写实街树；
   - 为十字路口沥青补入细颗粒/胎痕粗糙度变化、停止线、车道箭头、井盖、排水箅子与楼顶空调外机/水箱细节；
   - 柔和收边，消除突兀地平线断崖，确保自然嵌入 `TokyoPlateauCityLayer` 的 300 m 涩谷英雄裁剪盒（中心 `EPSG:6677 (-11940.249, -37827.921)`）；
   - **坐标锚点冻结**：继续以 `SB-01`（`EPSG:6677 eastM = -12027.085, northM = -37766.120`，GSI 地面高 `groundElevationTpM = 15.2 m`）为 GLB 局部原点 `(0, 0, 0)`，右手 Y-Up（`+X` 东、`+Y` 上、`+Z` 南，1 unit = 1 m）。
4. **规范化单品导出、清单、ODbL 许可隔离与自动化单测**：
   - **唯一生产 GLB 路径**：`packages/rail-3d-assets/assets/glb/v2-hero-shibuya/shibuya-hero.glb`（Draco L8/Q16，`≤ 2.5 MiB / 2,621,440 B`，零外链 URI，零非均匀缩放）；**删除** `packages/rail-3d-assets/assets/glb/v2-hero-shibuya/` 下冗余旧版 `shibuya.glb` 与 `r1/shibuya.glb`（避免 Vite 打包重复死文件）；
   - **ODbL 1.0 隔离**：将源自 OSM 的 `anchors.json` 与 `ways.json` 明确改名为 `anchors.odbl.json` 与 `ways.odbl.json`（保留 `© OpenStreetMap contributors, ODbL 1.0` 归因且仅留在 `blender-src/v2-hero-shibuya/` 离线目录，绝不混入运行时主包）；
   - **强类型清单与单测**：新建 `packages/rail-3d-assets/src/manifests/v2-hero-shibuya.ts`（登记 `shibuya-hero.glb` 路径、SB-01 原点、300 m 裁剪盒 ID `'shibuya'`、体积/面数/材质槽/挂点、8/15 m 构图示意说明及 `railTopElevationM: null, stop: null, doorAlignment: null, doorSyncAllowed: false`）与 `packages/rail-3d-assets/tests/v2-hero-shibuya.test.ts`。

### 严格隔离红线（与 `W2-S1` / `W3-S2` 零冲突）
- **严禁修改** `packages/rail-3d-assets/package.json`、`packages/rail-3d-assets/src/index.ts`、`packages/rail-3d-assets/src/manifests/v2-shared-fleet.ts`、`packages/rail-3d-assets/{blender-src,assets/glb}/v2-hero-shinjuku/**`、`packages/rail-3d-scene/**`、`apps/web/**`、`pnpm-lock.yaml`；
- **不改写首轮与 R1 历史提交**；不合并、不推送。

---

## 2. `ownedPaths`（独占写区）

- `packages/rail-3d-assets/blender-src/v2-hero-shibuya/**`
- `packages/rail-3d-assets/assets/glb/v2-hero-shibuya/**`（完工后该目录仅保留单一生产文件 `shibuya-hero.glb`）
- `packages/rail-3d-assets/src/manifests/v2-hero-shibuya.ts`（新建）
- `packages/rail-3d-assets/tests/v2-hero-shibuya.test.ts`（新建）
- `docs/dispatch/reports/p35-3dv2-hero-shibuya.md`

---

## 3. 原子里程碑（M1 / M2 / M3）

- **M1 · 基线同步 + ODbL 隔离 + 涩谷招牌/巨屏/八公像/改札/高架精修**：
  - 合并 `integration/phase-3.5-3d`，隔离 `anchors.odbl.json` / `ways.odbl.json`，完成 QFRONT 巨屏、109 立面、JR 八公口门头与改札、忠犬八公像、山手/银座高架细化、真实信号灯与街树/写实沥青纹理，提交 M1。
- **M2 · 规范导出 `shibuya-hero.glb` + 清单与 Vitest 单测**：
  - Blender 5.3.1 导出单一生产 GLB `packages/rail-3d-assets/assets/glb/v2-hero-shibuya/shibuya-hero.glb`（Draco L8/Q16，`≤ 2.5 MiB`），清理冗余旧 GLB，补写 `v2-hero-shibuya.ts` 与 `v2-hero-shibuya.test.ts`，提交 M2。
- **M3 · 独立回读审片、Khronos 校验与全仓验证**：
  - Blender 5.3.1 从 `shibuya-hero.glb` 独立回读渲染至少 6 张 R2 审片图（`near` / `reverse` / `gate` / `perimeter` / `aerial` + `dusk_night` 夜景自发光检查）存入仓外 `E:\Workteree\SENKIRO-evidence\2026-12-20\p35-3dv2-hero-shibuya\` 并逐张目视核看确认 4 项缺陷全部清零；
  - 跑通 Khronos `gltf-validator`（如本机可用）、`pnpm check`、`pnpm --filter @senkiro/rail-3d-assets test`、`pnpm build`（独立 `TURBO_CACHE_DIR`）；
  - 更新 `docs/dispatch/reports/p35-3dv2-hero-shibuya.md` 并回交 `READY_FOR_MERGE`。
