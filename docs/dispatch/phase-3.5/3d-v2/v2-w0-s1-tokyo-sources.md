# P3.5-3D-V2-W0-S1 · 东京都心 7 区 PLATEAU 2025 实测源、新宿/涩谷锚点与 CC0 PBR/HDRI 资产台账

| 正式单号 | 波次 | 执行模型 | 工作树 / 分支 | 放行状态 |
|---|---|---|---|---|
| `P3.5-3D-V2-W0-S1` | V2-W0 | **Claude Haiku 5.5** | `E:\Workteree\SENKIRO\p35-3dv2-sources` / `feat/p35-3dv2-sources` | **已建树放行 · 立即开窗** |

**来由**　3D v1 的核心失真源是 `corridor-spec.ts` 仅硬编码了 13 个手写方块且缺少真实 PBR/HDRI 材质。V2 将采用**真实 PLATEAU 2025 3D Tiles 东京都心流式渲染 + GSI 5 m DEM + CC0 KTX2 真实材质 + 新宿/涩谷双英雄 Blender 景箱**。本单为纯调研与只读网络/仓内核验单，不写业务代码、不增依赖，为后续 `V2-W1` 与 `V2-W2` 提供零猜想的机器可读数据源台账。

---

## 里程碑任务（M1 / M2 / M3）

### M1 · 东京都心 7 区 PLATEAU 2025 3D Tiles 实测注册表
核验并扩充 `docs/3d-research/spatial-sources.json`（保留既有记录不破坏 v1 测试），新增/实测以下 **7 个东京都心区** 的最新 PLATEAU 官方 3D Tiles `tileset.json`（优先 2025，无 2025 则如实标 2024/2023 并记年份与理由）：
1. **13104 新宿区**（新宿站、大ガード、西新宿、歌舞伎町、新大久保）
2. **13113 渋谷区**（涩谷站、涩谷十字路口 Scramble Crossing、原宿、代代木）
3. **13101 千代田区**（东京站丸之内/八重洲、秋叶原、神田、有乐町）
4. **13102 中央区**（银座、日本桥、东京站东侧）
5. **13103 港区**（品川、新桥、滨松町、田町）
6. **13116 豊島区**（池袋、目白、大塚）
7. **13106 台東区**（上野、御徒町、莺谷）

对每个区的 `bldg_lod2`、`bldg_lod2_no_texture`（或 `bldg_lod1`）、`brid_lod2`、`tran_lod3`、`ubld_lod4`（若存在）实测 HTTP 状态、`tileset.json` URL、`asset.version`（1.0 vs 1.1）、根 `boundingVolume.region`（弧度转经纬度范围）、是否含 `KHR_draco_mesh_compression` / `EXT_texture_webp` / CORS 头（**关键：核验浏览器 `fetch` 能否直接跨域读取 `assets.cms.plateau.reearth.io`！** 若实测无 `Access-Control-Allow-Origin` 或有 CORS 限制，必须明确记录并给出开发代理 / 离线编译分块方案）。

产出：`docs/3d-research/v2-tokyo-core-plateau.json`（机器可读 7 区注册表 + CORS 实测结论）

### M2 · 双英雄景箱（新宿 & 涩谷十字路口）+ 8 大枢纽坐标锚点与铁道高架分段表
1. **涩谷英雄景箱（300 m × 300 m 精雕范围）**：以 **涩谷站前十字路口（Scramble Crossing）与 JR 涩谷站山手线高架 / 东京 Metro 银座线穿楼高架** 为核心，通过 GSI 標高 API 或公开精确经纬度整理 8–10 个关键控制点（JR 涩谷站 1/2 番线山手线站台中心、银座线涩谷站高架桥位置、忠犬八公像广场、Scramble Crossing 中心、SHIBUYA 109、QFRONT/TSUTAYA、SHIBUYA SKY/Scramble Square、道玄坂/井之头通入口），换算到统一工程坐标 `EPSG:6677`（与 `TOKYO_CORRIDOR_FRAME` 一致）并注明来源与精度级别（无实测轨高标 `null`，严禁伪造）。
2. **新宿英雄景箱补充锚点**：复用既有 `shinjuku-anchor-control-points.json`，补充大ガード下方青梅街道西口/东口地标（思い出横丁北口/南口、西新宿高楼群主要地标坐标：东京都厅、Mode Gakuen 茧塔、歌舞伎町塔、新宿アルタ/东口广场），便于 Astra 将 300 m 精模与外围 PLATEAU 实景无缝严丝合缝。
3. **8 大核心枢纽飞跃坐标与山手线全环 + 中央快速线（新宿↔东京）高架/地面/地下参考分段表**：核对仓内 `packages/data-kansai/src/kanto-preview/generated/` 已有关东线形，标记山手线全环 30 站与中央快速线（新宿→四ツ谷→御茶ノ水→神田→东京）站序、是否存在像旧代代木那样的 169° 折返缺陷，为 `V2-W1-S3` 提供清理清单。

产出：`docs/3d-research/v2-hero-anchors-and-corridors.json`

### M3 · CC0 PBR 写实材质与四时段 HDRI 清单 + 调研总报告
1. 从 **Poly Haven（CC0，实测 HTTP 200 API / 页面）** 筛选并验证一套紧凑高写实度的 **SENKIRO 3D v2 材质与天空清单**（**仅登记元数据、URL、许可、推荐分辨率与 `toktx` 压制口径，严禁把大图片/HDRI 二进制提交入库**）：
   - 地表与铁路（6–8 套）：磨损沥青路面（asphalt）、混凝土人行道/地砖、碎石道砟（gravel/ballast）、做旧混凝土桥墩/站台面、锈蚀涂漆钢桁架（大ガード/高架钢桥）、触觉盲道/石材；
   - 四时段物理天空 HDRI（4 张，1k/2k EXR/HDR URL）：正午晴空、黄金落日（低太阳角）、东京蓝调黄昏、城市夜景/深蓝夜空。
2. 撰写总报告 `docs/dispatch/reports/p35-3dv2-sources.md`，汇总 M1–M3 全部实测发现、**PLATEAU 浏览器直连 CORS 实测结论（决定 `V2-W1-S1` 走直连流式还是离线编译/代理）**、山手线/中央线折线缺陷清单、以及已核与未核边界。

---

## ownedPaths（严格独占写区）
- `docs/3d-research/v2-tokyo-core-plateau.json`
- `docs/3d-research/v2-hero-anchors-and-corridors.json`
- `docs/3d-research/v2-pbr-hdri-manifest.json`
- `docs/dispatch/reports/p35-3dv2-sources.md`

严禁修改业务源码、现有 `spatial-sources.json` 或依赖；严禁提交任何大体积 `.hdr` / `.exr` / `.png` / `.b3dm` / `.glb` 原料入库。

---

## 验证要求
- Node 校验 3 份新增 JSON 语法及核心字段完整性（7 区全部覆盖、CORS 头实测非空、全部 Poly Haven URL HTTP 200 核验记录）；
- 使用工作树内独立 `$env:TURBO_CACHE_DIR` 运行 `pnpm check` 退出 0；
- 每笔提交正文后空一行，仅加 `Co-Authored-By: Claude Haiku 5.5 <noreply@anthropic.com>`，并用 `git log -1 --format=%(trailers)` 核对。

---

## 独立窗口启动词（Claude Haiku 5.5 · 立即开窗）

```text
你负责 SENKIRO Phase 3.5 3D v2 首单调研 P3.5-3D-V2-W0-S1「东京都心 7 区 PLATEAU 2025 实测源、新宿/涩谷锚点与 CC0 PBR/HDRI 资产台账」，执行模型 Claude Haiku 5.5。在 E:\Workteree\SENKIRO\p35-3dv2-sources 打开独立窗口，分支 feat/p35-3dv2-sources。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile --ignore-scripts。若目录不存在，执行 git -C "E:\SENKIRO\worktrees\integration-phase-3.5-3d" worktree add "E:\Workteree\SENKIRO\p35-3dv2-sources" feat/p35-3dv2-sources 自行挂出。严禁在 E:\SENKIRO（main 检出）或 E:\SENKIRO\worktrees\integration-phase-3.5（功能线集成树）中写入，严禁改动任何源码或依赖。本线集成目标为 integration/phase-3.5-3d。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5-3d 下 docs/dispatch/phase-3.5/3d-v2/v2-w0-s1-tokyo-sources.md 全文、同目录 README.md、既有 docs/3d-research/spatial-sources.json、shinjuku-anchor-control-points.json 与 docs/dispatch/HANDOFF_PROTOCOL.md。
按 M1/M2/M3 推进，只写 ownedPaths 内的 4 个文件（3 份 JSON 台账 + 1 份总报告），绝不提交图片/HDRI/3D Tiles 大二进制：
- M1：实测东京都心 7 区（13104 新宿、13113 渋谷、13101 千代田、13102 中央、13103 港、13116 豊島、13106 台東）官方 PLATEAU 3D Tiles URL、版本（1.0/1.1）、经纬度包围盒，并重点实测 assets.cms.plateau.reearth.io 的 HTTP CORS 响应头（决定前端能否直连流式加载）。
- M2：整理涩谷十字路口/涩谷站（Scramble Crossing、八公口、109、QFRONT、SHIBUYA SKY、山手/银座线高架）与新宿大ガード周边精准控制点（统一换算至 EPSG:6677，未知轨高标 null），并只读审计仓内 kanto-segments-1.ts 中山手线全环与中央快速线（新宿↔东京）折线有无 169°/180° 异常折返。
- M3：实测 Poly Haven CC0 API 整理 6–8 套写实铁路/城市 PBR 材质与 4 张四时段天空 HDRI 清单（只记录 URL、许可与推荐 KTX2 参数，全部 HTTP 200 实测）。
每完成一里程碑绿灯 commit。验证时设置工作树内独立 $env:TURBO_CACHE_DIR，跑 JSON 校验与根目录 pnpm check 退出 0。
署名：每笔提交正文后空一行，只加 Co-Authored-By: Claude Haiku 5.5 <noreply@anthropic.com>（若实际执行模型不同，按实际执行者署名并在报告注明），每次提交后用 git log -1 --format=%(trailers) 核对。完成后提交 docs/dispatch/reports/p35-3dv2-sources.md，回交 READY_FOR_MERGE、完整 HEAD、命令退出码、PLATEAU CORS 实测结论与山手线折线审计摘要。合并和推送由主控 P3.5-3D-Coord 负责。
```
