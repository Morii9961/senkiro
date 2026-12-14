# P3.5-3D-W1-S4 · Blender 精模（重点站场与桥构）：新宿 14 番线雨棚、站牌、屏蔽门与大ガード桥构

| 正式单号 | 波次 | 执行模型 | 工作树 / 分支 | 放行前提 |
|---|---|---|---|---|
| `P3.5-3D-W1-S4` | Wave 1（Blender 精模专项） | **Codex GPT-6.3 Astra** | `E:\Workteree\SENKIRO\p35-3d-blender-station` / `feat/p35-3d-blender-station` | **R1 已合入 `84e74b0`（候选 `b9f8cb3`，18 件 2.243 MiB 高精写实重建完成）** |

**来由**　Morii 明确要求：**凡涉及精细 3D 建模与使用 Blender 的任务统一交给 Codex GPT-6.3 Astra**。[技术预研](technical-research.md) §2.3、§6、§9 指出：站外近景的辨识度核心在于「站台雨棚结构、清晰可读的站牌/14 番线导视、屏蔽门/安全边、以及大ガード（O-Guard）钢桥下穿特征」。本单用 Blender 5.3.1 脚本化产出一套高复用、低 Draw Call 的模块化站场与桥构精模 GLB，交由 `W2-S1`（Gemini 4 Neon 程序化站场装配）沿真实轨迹实例化。

**要做的事（M1 / M2 / M3 原子里程碑）**
- **M1 · 新宿 14 番线与新大久保站场模块化精模组件**
  1. 使用 `E:\Program Files\Blender Foundation\Blender 5.3\blender.exe` 编写 `packages/rail-3d-assets/blender-src/corridor-hero/**` 可复现 `bpy` 脚本，严格遵循 `W0-S3` 坐标系、米制单位（1 unit = 1 m）与材质槽命名：
     - **站台雨棚模块化桁架与立柱单元**（含照明灯带壳与吊挂杆，留出清晰视距不遮站牌）；
     - **站名牌 / 番线标组件**（预留干净 UV 面板槽，供运行时渲染清晰三语/日英站名「新宿 JY17 / 新大久保 JY16」与「14 番线」山手绿条，不烘焙死模糊贴图，不照抄受限官方商标图形）；
     - **站台家具与设施组件**（长椅、信息柱、楼梯口护栏与天棚导视架，借鉴外部样本 C 的尺度节奏但 100% 原创建模）；
     - **可动式站台门（ホームドア）单门单元 GLB**：独立左右门叶节点，仅在 `W0-S2` 确认装有屏蔽门且门表对齐时由运行时启用，未确认时不强行摆放。
- **M2 · 走廊关键桥构精模（大ガード钢桥 / 大久保通跨线构）**
  1. 针对新大久保→新宿最具地标辨识度的 **大ガード（O-Guard）钢板梁桥与桥墩单元**、**标准铁路架空线门型架（电柱/拉线横梁）**、**信号机与停车位置标**制作模块化 Draco GLB，控制面数以支持 `InstancedMesh` 批量部署。
  2. 体积预算：单个模块化 GLB `≤ 250 KB`，本单全部 GLB 合计 `≤ 1.5 MiB`；所有构件原定轴心对齐安装基点（如站台面 `Y=0`、轨顶 `Y=0`）。
- **M3 · 资产清单、校验单测与近景实拍自检**
  1. 编写 `packages/rail-3d-assets/src/manifests/corridor-hero.ts`（含各模块包围盒、安装原点、材质槽、LOD 切换距离与许可归属 `original`）并在 `src/index.ts` 追加导出。
  2. 编写 `packages/rail-3d-assets/tests/corridor-hero-glb.test.ts` 校验所有 GLB 文件可读性、Draco 标识、体积/面数上限与必需节点名；输出模块化组件灰模与材质对比渲染图并逐张核看。

**ownedPaths**
- `packages/rail-3d-assets/blender-src/corridor-hero/**`
- `packages/rail-3d-assets/assets/glb/corridor-hero/**`
- `packages/rail-3d-assets/src/manifests/corridor-hero.ts`
- `packages/rail-3d-assets/src/index.ts`（仅追加 `corridor-hero` 导出行）
- `packages/rail-3d-assets/tests/corridor-hero-glb.test.ts`
- 报告：`docs/dispatch/reports/p35-3d-blender-station.md`

严禁改动 `@senkiro/station-3d` 既有模型、严禁改 `W1-S3` 的 `e235/**`。

**验收**
- 根目录 `pnpm check`、`pnpm --filter @senkiro/rail-3d-assets test`、`pnpm build` 退出 0。
- 报告列出每件模块 GLB 的面数、字节数、安装原点、材质槽及 Blender 复现命令。

## W0-S2 / W0-S3 裁定细项（总控 2026-12-13 冻结）

1. **屏蔽门模块仅作通用预留，新宿 14 番线禁止摆放**：`W0-S2` 与 `W0-S3` 交叉证实截至 `2026-12-13` 新宿 14 番线 `platformDoors.status = 'none'`（2028 年度末前整备）；本单按规范产出可复用的单门单元 GLB 供通用模板与未来已核实站台按需启用，但 `manifests/corridor-hero.ts` 必须显式标明新宿 14 番线禁用。
2. **坐标、材质槽与几何基准**：严格遵循 `W0-S3` 资产契约（`1 unit = 1 m`、Y-Up、Draco L8/Q16、材质槽前缀 `mat_stn_*` / `mat_bridge_*`，单件 `≤ 250 KB`、套件 `≤ 1.5 MiB`）；站台组件原点 = 站台面 `Y=0`（适配新宿 14 番线 `172.6° SSE` 航向与东侧站台）；大ガード钢桥主梁原点 = 轨顶 `Y=0`（净空兼容路面 `31.5 m` vs 示意轨顶 `~37.2–38.2 m`、限高 `3.8 m`，桥墩向下预留 `-8 m` 埋深）。

## 独立窗口启动词（总控定稿 · 2026-12-13 正式放行）

```text
你负责 SENKIRO Phase 3.5 3D 并行线 Blender 精模任务 P3.5-3D-W1-S4「Blender 精模（重点站场与桥构）：新宿 14 番线雨棚、站牌、屏蔽门与大ガード桥构」，执行模型 Codex GPT-6.3 Astra。在 E:\Workteree\SENKIRO\p35-3d-blender-station 打开独立窗口，分支 feat/p35-3d-blender-station。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile，并核对 E:\Program Files\Blender Foundation\Blender 5.3\blender.exe --version。若目录不存在，执行 git -C "E:\SENKIRO\worktrees\integration-phase-3.5-3d" worktree add "E:\Workteree\SENKIRO\p35-3d-blender-station" feat/p35-3d-blender-station 自行挂出。严禁在 E:\SENKIRO（main 检出）或 E:\SENKIRO\worktrees\integration-phase-3.5（功能线集成树）中写入，也不得修改 @senkiro/station-3d 或 packages/rail-3d-assets 下 e235/**。本线集成目标为 integration/phase-3.5-3d。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5-3d 下 docs/dispatch/phase-3.5/3d/w1-s4-blender-station.md 全文（含「W0-S2 / W0-S3 裁定细项」）、README.md、technical-research.md（§2.3、§6、§9）、docs/3d-research/corridor-track-evidence.md、shinjuku-anchor-control-points.json、visual-lighting-camera-spec.md、docs/dispatch/HANDOFF_PROTOCOL.md，并只读参照已合入的 packages/rail-3d-assets/src/manifests/e235.ts 与 tests/e235-glb.test.ts 风格。
按 M1/M2/M3 推进，只改 ownedPaths 内文件（仅在 packages/rail-3d-assets/src/index.ts 追加 corridor-hero 导出行，不增根依赖）；全部资产须由可复现 bpy 脚本（Blender 5.3.1）生成并经 Draco L8/Q16 压缩，严格遵守 mat_stn_*/mat_bridge_* 材质槽、原点对齐（站台面 Y=0 / 轨顶 Y=0）、单件 ≤ 250 KB / 套件 ≤ 1.5 MiB 预算；屏蔽门仅作通用预留模块且 manifest 显式标明新宿 14 番线禁用；严禁整图复制运营商受限导视或外部样本 E/C 未核权素材。每完成一里程碑绿灯 commit，完成后对灰模与材质对比渲染图逐张核看并做 Khronos gltf-validator 校验。
署名：每笔提交正文后空一行，只加 Co-authored-by: Codex <267193182+codex@users.noreply.github.com>，不加其他执行者的行；报告 Model Used 写你实际看到的 GPT-6.3 Astra 标识。每次提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时停在干净提交点并写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/p35-3d-blender-station.md，标题及回执标注 P3.5-3D-W1-S4，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、每件模块面数/字节/原点/材质槽自检与实拍核看结论。合并和推送由主控 P3.5-3D-Coord 负责。
```

## 验收与合入记录（总控 2026-12-13）

- **合入提交**：`4e134688f931685ef6aa85ba81ad2d5dc1fd802b`（纯 `--no-ff`，零多余 trailer，合并时按 Biome 字母序干净合并 `packages/rail-3d-assets/src/index.ts`），候选 `HEAD`：`01bbb2376c94e688022b8db479060e06110b770f`，基线 `a445b72511a1dbaaeec1f38354e28e4265fe6a42`。
- **合规核验**：全部 5 笔提交均仅含 `Co-authored-by: Codex <267193182+codex@users.noreply.github.com>`；37 个改动文件 100% 落在 `ownedPaths` 内，`e235/**`、`@senkiro/station-3d`、根依赖与锁文件零改动。
- **体积与资产质量**：14 件 Draco L8/Q16 GLB 合计 19,528 三角面、**144,548 B**（占 1.5 MiB 预算 9.2%），最大单件 23,320 B（≤ 250 KB）；Khronos `gltf-validator` 14/14 零错误零警告；新宿 14 番线与新大久保 2 番线屏蔽门均在 `corridorHeroAssets.platformDoor` 显式禁用。
- **集成线独立复跑**：`pnpm check`（19/19，0）、`pnpm --filter @senkiro/rail-3d-assets test`（3 文件 40/40，0）、`pnpm --filter @senkiro/rail-3d-scene test`（3 文件 14/14，0）、`pnpm build`（19/19，0，`@senkiro/web` 入口 `191.05 KiB gzip` < 200 KiB）。至此 **Wave 1 4/4 全部收官**，下游 `P3.5-3D-W2-S1` 随即建树放行。

---

## R1 高精写实返工裁定（Morii 实拍复核退回 · 2026-12-14）

Morii 实看首轮渲染图（`platform-color.png` 等）后明确指出：**当前站台资产过于简陋、像方块玩具，站名牌与发车案内完全不符合真实 JR 东日本规格，要求贴近现实完全还原**。原版 `4e13468` 仅用了 144.5 KB（不到 1.5 MiB 预算的 10%），几何与结构细节严重保守。现正式立项 **`P3.5-3D-W1-S4 R1`**，暂停下游 `W2-S1`，在原工作树 `E:\Workteree\SENKIRO\p35-3d-blender-station`（`feat/p35-3d-blender-station`）上对照真实 JR 东日本新宿 14 番线、新大久保 2 番线与新宿大ガード实景照片彻底重做精模！

### R1 必改 6 项硬清单（全部对照真实 JR 东日本实景）

1. **真实 JR 东日本 LED 薄型 `駅名標`（替换 `station-sign.glb`）**：
   - 严禁白框里只印一行字；必须还原真实 JR 东日本黑色窄金属外框薄型 LED 灯箱、双面发光面板、吊杆与法兰卡箍。
   - 正反面高清晰还原真实 JR 东日本版式：白色灯箱底、居中粗体汉字 **`新 宿`** + 下方平假名 **`しんじゅく`** + 汉字旁小号多语 **`新宿 / 신주쿠`** + 右上角 **`[山]` `[区]`** 特定都区市内方标；中下部贯通 **JR 东日本绿色双向箭头带**，中央嵌圆角山手绿 **`JY 17`** 站号块与 **`Shinjuku`**，左右箭头两端标相邻站（新宿 14 番线内环：`新大久保 Shin-Okubo` ← → `代々木 Yoyogi`；同时在 `manifests/corridor-hero.ts` 规范并支持新大久保 2 番线变体：`新大久保 / しんおおくぼ / JY 16`，`高田馬場 Takadanobaba` ← → `新宿 Shinjuku`）。
2. **真实 JR 东日本 `ATOS 発車標`（LED 发车案内屏）+ 吊挂式 `駅時計`（替换扁平白牌 `track-sign.glb`）**：
   - 废除白底黑字大 `14` 方牌！新建真实 **JR 东日本吊挂式 ATOS 発車標**（可保留 `track-sign.glb` 文件名或同步新增 `atos-board.glb` + `station-clock.glb`，在 `corridorHeroAssets` 完整登记）：
   - 上半部深灰金属丝印标头：左列方向（`渋谷・品川方面 / for Shibuya & Shinagawa`），中列 **`JY`** 方标 + 竖向山手绿条 + **`山手線（内回り） / Yamanote Line`**，右侧大号白色番线数字 **`14`**；
   - 下半部深黑内凹亚克力罩三色 LED 点阵屏（红/橙/绿真实点阵像素感），**严守诚实红线不虚构时刻表分钟数**，仅显示通用真实引导语（如 `山手線  渋谷・品川方面` / `まもなく電車が参ります` 或 `停車致します。`）；
   - 侧挂或独立配建真实双面 **JR 站台挂钟（`駅時計`）**（金属圆/方框、清晰刻度表盘与指针）。
3. **真实 JR 东日本深底吊挂导视牌（重构 `wayfinding.glb`）**：
   - 替换白底 `北通路 North` 方块，改为真实 JR 东日本深炭灰/黑底吊挂案内板：黄色出口高亮色块（`北通路`、`東口・西口`、`南口`）、白色箭头与英文副标、换乘路线彩色方标色条与薄框金属侧边。
4. **铆钉钢结构站台雨棚与站台立柱附属实景设施（重构 `canopy.glb` + 柱身细节）**：
   - 彻底告别稀疏光面方管！对照真实 JR 东日本东京/新宿站岛式站台钢构雨棚重做：工字钢（H 形钢）立柱 + 柱脚防撞底座与螺栓、**带连接节点板（Gusset Plate）与可见铆钉排（リベット）的弧形/斜撑钢梁桁架**、压型钢板屋面与檩条、纵向 **电缆桥架（ケーブルラック）** 与穿线钢管、带端盖与吊脚的 **双管 LED 荧光灯具外壳**、吸顶/吊杆 **圆形站台广播喇叭（スピーカー）**、球形监控摄像头（CCTV）；
   - 柱身新增真实 JR 东日本 **竖向站名标（`縦型駅名標`：`しんじゅく` / `しんおおくぼ`）**、乘车位置/号车导视牌与红黄配色 **非常停止按钮箱（`非常停止ボタン`）**（可作为立柱子构件或独立模块挂件）。
5. **真实质感站台家具与设施（重构 `bench.glb`、`information.glb`、`stair-guard.glb`）**：
   - `information.glb` 严禁做成一块空白灰板！改为真实 JR 站台 **玻璃框立式时刻表/站内构内图案内架（`構内図・案内スタンド`）** 或带实景排版信息面的立柱（不虚构具体车次分钟，显示站内出口/换乘方向示意与简洁路线图）；
   - `bench.glb` 增强冲孔/分体弧面座背、金属扶手转角与地脚螺栓细节；
   - `stair-guard.glb` 增加踢脚板、管接件、扶手端头与玻璃/金属网栏板层次；
   - 渲染预览场景补足真实站台边缘混凝土盖板接缝、黄色盲道砖颗粒感、柱脚污渍与金属微粗糙度变化，杜绝塑料纯色感。
6. **大ガード与大久保通钢桥铆钉与沿线细节（精修 `oguard.glb`、`okubo.glb`、`pier.glb`、`portal.glb`、`signal.glb`、`stop-marker.glb`）**：
   - 补强钢板梁加劲肋铆钉排、拼接鱼尾板螺栓、支座锚栓、锈蚀/涂装分粗糙度 PBR 层次、接触网悬式绝缘子与张力拉线细节、三灯/四灯信号机遮光筒与电缆盒。

### R1 体积预算、贴图与合规放宽口径

- **体积预算放宽（避免为了省字节牺牲写实度）**：单件重点模块（如 `canopy`、`oguard`、`okubo`、`atos-board`/`track-sign`、`station-sign`）放宽至 **`≤ 400 KB`**（其余小件仍 `≤ 250 KB`），全套走廊站场桥构套件合计放宽至 **`≤ 2.5 MiB`**（仍为 Draco L8/Q16 压缩，WebGL2 零压力）。
- **程序化/脚本生成高清晰文字与材质贴图**：允许 `bpy`/Python（如 PIL/内置像素绘制或本机系统无衬线日文字体仅作脚本栅格化输出、**严禁将外部字体文件或实拍照片像素提交入 Git**）生成清晰锐利的程序化 PNG 贴图（如 `512×128` / `512×256` / `512×512`，无损或高质压缩并直接内嵌进 GLB，同时保留 `mat_stn_*` / `mat_bridge_*` 命名规范及 UV 满幅 `[0,1]²` 映射，既保证 GLB 单独渲染即完全写实，又允许 `W2-S1` 按站动态覆盖）。
- **保持零回归红线**：`1 unit = 1 m`、Y-Up、零非均匀缩放、Khronos `gltf-validator` 零错误零警告；新宿 14 番线与新大久保 2 番线屏蔽门继续在 `corridorHeroAssets.platformDoor` 显式禁用；**保持既有 14 个 `corridorHeroAssets` 键名与原点约定向上兼容**（原地升级精细度，新增模块如挂钟/柱面件仅增量追加，以便并行推进中的 `W2-S1` 零冲突合入）；绝不修改 `e235/**`、`city/**`、`shaders/**`、`rail/**`、`station/**`、`@senkiro/station-3d`、`package.json` 或根 `pnpm-lock.yaml`。

### R1 原窗口返工启动词（总控定稿 · 2026-12-14）

```text
你的 P3.5-3D-W1-S4 首轮渲染图经 Morii 复核未通过视觉精细度验收，现正式启动高精写实返工【P3.5-3D-W1-S4 R1】（执行模型 Codex GPT-6.3 Astra）。Morii 的明确要求是「不要简陋方块玩具，要贴近真实 JR 东日本新宿 14 番线 / 新大久保 2 番线与大ガード完全还原」。
请在原工作树 E:\Workteree\SENKIRO\p35-3d-blender-station（分支 feat/p35-3d-blender-station）开展 R1：
1. 先核对分支干净状态，然后执行 git merge integration/phase-3.5-3d（纯合并提交不加共同作者行）同步最新集成基线与本轮 R1 裁定，再运行 pnpm install --frozen-lockfile --ignore-scripts，并核对 E:\Program Files\Blender Foundation\Blender 5.3\blender.exe --version。严禁在 E:\SENKIRO 或 E:\SENKIRO\worktrees\integration-phase-3.5 写入，不得触碰 e235/**、city/**、shaders/**、@senkiro/station-3d、package.json 或根 pnpm-lock.yaml。
2. 详读集成树 E:\SENKIRO\worktrees\integration-phase-3.5-3d 下 docs/dispatch/phase-3.5/3d/w1-s4-blender-station.md 新增的「R1 高精写实返工裁定」全文（6 项必改硬清单 + 放宽后的单件 ≤ 400 KB / 全套 ≤ 2.5 MiB 预算），并主动查阅公开的 JR 东日本新宿 13/14 番线、新大久保 2 番线、JR 东日本新型 LED 駅名標、ATOS 発車標、铆钉钢结构站台雨棚与新宿大ガード实景照片作为造型依据（照片只作参考，绝不入库）。
3. 按 R1 6 项硬清单彻底重建高精细模块：
   - 真实 JR 东日本黑框薄型 LED 駅名標（新 宿 / しんじゅく / 新宿・신주쿠 / JY 17 / [山][区] / 绿色双向箭头带 新大久保←→代々木，并支持新大久保 JY 16 变体）；
   - 真实吊挂式 ATOS 発車標（深灰标头 渋谷・品川方面 / JY + 绿条 + 山手線（内回り） / 大号白字 14 + 下方内凹黑色三色 LED 点阵屏显示诚实通用引导语如「山手線 渋谷・品川方面 / 停車致します。」，不虚构具体分钟时刻）+ 侧挂双面駅時計；
   - 真实深底炭灰 JR 东日本吊挂导视牌（黄底出口块、白箭头、换乘线色标）；
   - 铆钉工字钢雨棚（弧形/斜撑节点板与可见铆钉排、压型屋面与檩条、纵向电缆桥架与管线、双管 LED 灯具外壳、圆形广播喇叭、CCTV 球机）+ 柱身竖向駅名標与红黄非常停止按钮箱；
   - 真实玻璃框构内图/案内立柱（彻底消灭空白灰矩形）、精修长椅/楼梯护栏，以及带铆钉排/鱼尾板螺栓/PBR 金属质感变化的大ガード与大久保通钢桥、接触网门架与信号机。
4. 全部 GLB 由可复现 Blender 5.3.1 bpy 脚本 + Draco L8/Q16 生成，通过 Khronos gltf-validator 0 错误 0 警告；重新输出全部灰模与写实材质渲染图（含近景特写：駅名標、ATOS 発車標+挂钟、铆钉雨棚+立柱竖标、大ガード梁腹铆钉），逐张打开目视核验直到质感贴近真实照片！
5. 更新 manifests/corridor-hero.ts（新宿 14 与新大久保 2 屏蔽门继续显式禁用）与 tests/corridor-hero-glb.test.ts，跑通 pnpm check、pnpm --filter @senkiro/rail-3d-assets test、pnpm build。
署名：你的新提交正文后空一行只加 Co-authored-by: Codex <267193182+codex@users.noreply.github.com>（纯 merge integration/phase-3.5-3d 提交不加共同作者行）；每次提交后用 git log -1 --format=%(trailers) 核对。完成后更新 docs/dispatch/reports/p35-3d-blender-station.md 为 R1 READY_FOR_MERGE，回交完整 HEAD、命令退出码、各件面数/字节与 R1 实拍对照结论。合并和推送由主控 P3.5-3D-Coord 负责。
```

### R1 验收与合入记录（总控 2026-12-14）

- **合入提交**：`84e74b050d092ca96500ee70e70b86023af15fc2`（纯 `--no-ff`，零冲突零多余 trailer），R1 候选 `HEAD`：`b9f8cb39ba8212866f378718473f8dfa4f429486`。
- **合规核验**：全部 2 笔 R1 提交均仅含 `Co-authored-by: Codex <267193182+codex@users.noreply.github.com>`；64 个改动文件 100% 落在 `ownedPaths` 内，`e235/**`、`city/**`、`shaders/**`、`rail/**`、`station/**`、`@senkiro/station-3d`、根依赖与锁文件零改动。
- **高精写实资产指标**：18 件 Draco L8/Q16 GLB（向上兼容全部 14 个既有键，新增 `column`/`columnJy16`/`stationSignJy16`/`trackSignJy16`），合计 124,972 三角面、**2,352,136 B（2.243 MiB ≤ 2.5 MiB）**，最大单件 251,820 B（≤ 400 KB）；Khronos `gltf-validator` 18/18 零错误零警告；36 张同机位灰模/材质实拍图全部交付；两站屏蔽门继续在清单显式禁用。
- **集成线跨包复跑**：`pnpm check`（19/19，0）、`pnpm --filter @senkiro/rail-3d-assets test`（4 文件 **56/56**，含 `W2-S1` 全部单测，0）、`pnpm --filter @senkiro/rail-3d-scene test`（4 文件 **18/18**，动态清单兼容全部 18 件 R1 GLB，0）、`pnpm build`（19/19，0）。至此 **Wave 0 / Wave 1 / Wave 2 全线 10/13 收官**。
