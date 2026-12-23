# Dispatch Report — P3.5-3D-V3-W3 (p35-3dv3-exit)

- **Status**: `PAUSED_QUOTA`
- **Branch**: `feat/p35-3dv3-exit`
- **Base Commit**: `2f82be2ef120ef1d6da63d6cb2decf65cfd99d2c`
- **Head Commit**: 代码 `b72abe79e697ee15bd4c7fe6a4d99725402b41e2`，其后只有本报告这一笔提交
- **Model Used**: `Claude Opus 5.6`（XHigh）

停机原因：2026-12-23 本小步结束时，5 小时窗口已用 92%，周额度已用 97%。**Exit Gate 未达成，不可合入。**

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- `git diff --name-only <base>...HEAD`：
  - `packages/world-3d-runtime/src/building-clearance.ts`（新增）
  - `packages/world-3d-runtime/src/city-layer.ts`
  - `packages/world-3d-runtime/src/corridor-envelope.ts`
  - `packages/world-3d-runtime/tests/building-clearance.test.ts`（新增）
  - `docs/dispatch/reports/p35-3dv3-exit.md`

## 2. Milestones Completed

- [ ] M1（只完成第 1 项的建筑部分）
  - [x] 代々木站：按整栋建筑足迹判定，不再出现半截空壳；已加单测
  - [ ] 右侧路堤白色漂浮条带：**未定位、未修复**
  - [ ] 発車標、E235 行先表示器、新宿站内 3D 双向联通：只完成实拍核对，代码未动
- [ ] M2：未开始
- [ ] M3：未开始

### 建筑判定规则与结果

全包 5,040 栋逐栋测量（1 m 网格）：

| 判定 | 栋数 | 画法 |
|---|---|---|
| 不碍事 | 5,018 | 原样 |
| 只碰到边缘（≤ 0.8 m） | 2 | 整栋画，不切 |
| 真正跨线（两侧各有 ≥ 24 m² 落脚，高出净空 ≥ 3 m） | 6 | 只在行车空间开口 |
| 挡路 | 14 | 整栋不画 |

- 代々木 400 m 内没有任何建筑再被切。原来的半截空壳是 `6677/-47_-137` 的 `#64`、`#7`，约 38 m 高，伸进走廊 2.5 m。
- **取舍**：这两栋是真实存在的楼，现在整栋不画，原位露出地面。走廊宽度来自站台外沿的推算，若能收窄约 2 m，两栋都可以整栋保留。请主控决定是否值得做。
- 其余被剔除的多为站台雨棚：数据包把它们做成实心体块，而 V3 车站套件已有自己的雨棚。
- `stats().buildings` 仍报告数据包的 5,040 栋，实际画出 5,026 栋。

## 3. Verification Results (Real Runs Only)

- `pnpm install --frozen-lockfile --ignore-scripts` → Exit `0`，锁文件无改动
- `packages/world-3d-runtime`：`vitest run` → Exit `0`，6 个文件 78 项通过
- `packages/world-3d-runtime`：`tsc -p tsconfig.json --noEmit` → Exit `0`
- `biome check --error-on-warnings`（该包 `src` 与 `tests`）→ 无问题
- `apps/web`：`pnpm build` → Exit `0`，最大的 `index-*.js` 为 190.28 kB gzip（只看了构建输出，未跑 `bundle.spec.ts`）
- 真实 WebGL2（RTX 4080 Laptop，D3D11，headless Chromium）拍 4 张，53 瓦片全部载入，控制台 0 错误，已逐张看过

证据目录 `E:\Workteree\SENKIRO-evidence\2026-12-23\p35-3dv3-exit\`：

| 文件 | 看到的情况 |
|---|---|
| `m1a-yoyogi-free_fly-12.jpg` | 沿线无半截空壳；天空灰、远处无地面，属 M2 |
| `m1a-yoyogi-platform_walk-12.jpg` | 左侧建筑完整；路堤中段仍有一块发白坡面，可能与白条有关，未确认；発車標仍是旧的假内容 |
| `m1a-shinjuku-free_fly-12.jpg` | 茧形大厦顶部浅色三角仍在 |
| `m1a-shinjuku-platform_walk-12.jpg` | 剔除实心雨棚后站台与自有雨棚正常；発車標仍是旧的假内容 |

- Unrun checks：`fonts:check`、`pnpm check`、全仓 `pnpm build`、其他包单测、全部 Playwright（含 `bundle.spec.ts`、竖切、双向联通）、`p35v2-symbols-wire.spec.ts:92` 的 200/304 修改、大阪与札幌编译、外部 `packBaseUrl` 挂载、6 视角 × 4 时段拍摄。

## 4. Contract Requests (if any)

- 待定：`AtosDisplayController`（`rail-3d-assets/src/materials-v2`）与 `StationExplorer`（`packages/station-3d`）都不在 `ownedPaths`。発車標可在 runtime 自建，不需要改动前者。站内 3D 的默认全部楼层与「进入该站台 3D 实景」按钮，要先查 `apps/web/src/slots/adapters/station-explorer.tsx` 和 `apps/web/src/shell/HubPanel.tsx`，这两个文件也不在 `ownedPaths`，动手前需主控确认。

## 5. Open-Source & Honesty Self-Check

- [x] No API keys, tokens, `.env` or `data/raw/` committed
- [x] No fabricated station/fare/schedule facts（本次未新增此类内容；旧発車標的假「各駅停車」尚未移除）
- [x] Synthetic data / non-valid tickets explicitly guarded（本次未涉及）

## 6. Resume Instructions (Required if PAUSED_QUOTA or BLOCKED)

环境：`$env:TURBO_CACHE_DIR = 'E:\Workteree\SENKIRO\p35-3dv3-exit\.turbo\p35-3dv3-exit-cache'`。预览用 `apps/web` 下的 `pnpm exec vite preview --host 127.0.0.1 --port 27431 --strictPort`，地址 `/?region=kanto&lang=zh-CN&corridor=tokyo-core-sandbox`，用 `window.__SENKIRO_3D_V3_QA__` 切换车站、视角与时刻。

下一步按顺序：

1. **白色条带**：在代々木 `platform_walk` 逐个隐藏网格定位。嫌疑：`city-layer.ts` 的 `#cutToRail` 坡面、`track-layer.ts` 的 `#addSubstructure`、`updateHalls`、`#addPortal`。
2. **発車標**：替换 `station-layer.ts` 的 `#addBoards` / `#boardState`。模型 `v2-shared/atos-24-full`，屏面节点 `atos_window_front/back`，2.68 × 0.68 m。
3. **行先表示器**：`train-layer.ts` 的 `bakeCar` 目前把 `sign_dest_front`、`sign_dest_side_L/R` 烘进外壳，要像 `SCREEN_NODES` 那样排除。材质名：正面 `mat_v3_destination`（1.408 × 0.234 m）、车次小窗 `mat_v3_service_id`、编组号 `mat_v3_labels`、侧面 `mat_v3_side_led`（0.63 × 0.158 m）。
4. **新宿站内 3D**：删除 `ShinjukuTrackBridge.tsx` 的横幅与三个按钮（由 `HubPanel.tsx:143` 挂载），同步改 `m3-bidirectional-snapshot-faults.test.tsx`；`WorldCockpit.tsx:171` 的 `enterStation` 目前锁定 1F。
5. 之后是 M2、M3，按原派单执行。

城市专有文字一律放进 `rail-alignments/tokyo-yamanote-west.json`：`tests/city-agnostic.test.ts` 会检查 runtime 源码。

### 实拍核对结果（复工直接用，不必重查）

**E235-0 侧面**（ameblo.jp/nakarapi/entry-12145859464.html；Commons `Yamanote-line-e235-led.gif`）：黑底白字略带紫，底边绿色点阵渐变。三画面轮换：
- 大字「山手線」，右侧两行 `Yamanote / Line`
- 大字「渋谷・品川」+ 较小的黄色横排「方面」；下行橙黄「次は」+ 白色站名
- 黄色 `Bound for` + 白色 `Shibuya & Shinagawa`；下行黄色 `Next` + 白色站名，用长音符号

**分区方向**
- 内回り：新宿〜原宿 渋谷・品川；渋谷〜大崎 品川・東京；品川〜有楽町 東京・上野；東京〜御徒町 上野・池袋；上野〜大塚 池袋・新宿；池袋〜新大久保 新宿・渋谷
- 外回り：新宿〜目白 池袋・上野；池袋〜鶯谷 上野・東京；上野〜神田 東京・品川；東京〜田町 品川・渋谷；品川〜恵比寿 渋谷・新宿；渋谷〜代々木 新宿・池袋

**正面**（Commons，E235-0 第 17、22、23、27、37 编组，2023 与 2026 年）：线名画面为一行，大字「山手線」+ 较小 `Yamanote Line`，底部约 25–30% 绿色渐变；方向画面为大字方向 + 小号橙黄「方面」+ 右侧两行白色英文，底部细绿线。车次号在前窗左上，编组号在左下。

**车尾花**（trafficnews.jp/post/72755/）：关门并达到一定速度后显示，两帧每 3 秒交替，停车时显示线名与方向。1 月起：ツバキ、ウメ、タンポポ、サクラ、アヤメ、アジサイ、アサガオ、ヒマワリ、キク、ススキ、イチョウ・カエデ、シクラメン。图案须原创。

**発車標**（led.e501.net/p/blog-page.html，2020-09-05 状态；kansai-jruser.com/archives/51886435.html，2012）：深灰斜面表头，左侧白色大号番线；「山手線（内回り）」与英文靠绿色竖条右对齐，条顶有 `JY` 方框，条右为方向。下方两行 LED：橙色线名、绿色时刻或「約3分後」、橙色方向 + 竖叠小字「方面」，末栏在车厢数与车门数之间交替。表头方向：
- 内回り：新宿 14、代々木 2「原宿・渋谷・品川方面」；原宿 1「渋谷・品川・浜松町・東京方面」；渋谷 2「目黒・品川・東京方面」
- 外回り：新宿 15「池袋・田端・上野方面」；代々木 1、原宿 2、渋谷 1「新宿・池袋・上野方面」

**与派单写法不同、应以实拍为准的地方**
- 代々木内回り是 **2** 番线。
- 侧面「方面」是黄色横排；英文为 `Bound for …` / `Next …`，与方向同屏。
- 正面线名是单行。
- LED 発車標上「山手線」为橙色、时刻为绿色。
- 截至 2020-09，新宿、代々木、原宿实际是 LCD 発車標，只有渋谷是 LED。派单要求 LED 型，按派单做并在画面说明中注明。
