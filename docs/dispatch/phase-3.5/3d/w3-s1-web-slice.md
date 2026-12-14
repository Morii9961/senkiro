# P3.5-3D-W3-S1 · 垂直切片 V 前端集成、双向站内联动与返回快照

| 正式单号 | 波次 | 执行模型 | 工作树 / 分支 | 放行前提 |
|---|---|---|---|---|
| `P3.5-3D-W3-S1` | Wave 3（垂直切片集成） | **Gemini 4 Neon** | `E:\Workteree\SENKIRO\p35-3d-web-slice` / `feat/p35-3d-web-slice` | **已合入 `b53e8f3`（候选 `0d511a5`，11/13）** |

**来由**　完成 [技术预研](technical-research.md) §1.1、§5.4、§8、§9（垂直切片 V）的端到端用户闭环：从 2D Atlas 选新大久保进入山手线内环 3D 视景 → 沿真实核查走廊驶入新宿 14 番线 → 站台侧观察并淡切到既有 `StationExplorer` 1F 13/14 岛台（保留 `trackNumber=14`）→ 查看通往 B1F 北通道的换乘指引（保留无障碍状态）→ 反向从站内回到同一停车时刻 → 原路或直接无损恢复 2D Atlas 上下文。

**要做的事（M1 / M2 / M3 原子里程碑）**
- **M1 · 懒加载 3D 槽位与 2D Atlas 入口（严守 `<200 KiB` 首包）**
  1. 在 `apps/web/src/slots/adapters/rail-3d.tsx` 与 `apps/web/src/features/rail-3d/**` 建立完全懒加载的 3D 视口组件（`React.lazy` 动态 `import('@senkiro/rail-3d-scene')`），确保入口静态 chunk 零 `three` / `rail-3d-scene` 残留。
  2. 在 2D Atlas 新大久保站点条目中，仅根据只读覆盖表展示「山手线内环 · 新大久保 → 新宿（14 番线）」3D 入口卡片，明确标注：代表车型（E235-000）、数据精度/来源摘要与演示脚本声明（按 `D3D-1` 显示「示意进站」或已核实口径）；未覆盖站点不显示入口，绝不把东京 3D 塞入关西 Journey view，也绝不显示虚构东京票价或自动写入乘车记录。
- **M2 · Exhibition Timetable 零圆角 3D HUD 与控制条**
  1. 严格遵循 `DESIGN.md`（0px 圆角、1px/2px 墨线、明暗双极性、官方山手绿 `#9ACD32` 隔离于场景色调映射之外、诚实性印章 `未詳`/`合成`/`確認`）：提供播放/暂停、进度条 seek、机位切换（固定前望 / 固定侧窗 / 站台侧）、四时段太阳切换（正午 / 落日 / 蓝调 / 夜景）、画质档位、来源与归因抽屉、以及随时可见的退出返回按钮与 `Esc` 快捷键。
- **M3 · 新宿 14 番线双向站内跳转、精确 Atlas 返回与故障隔离 UI**
  1. 到站后提供「进入新宿站 1F · 14 番线站内导览」动作：淡切至既有 `HubPanel` / `StationExplorer`（`hub=shinjuku`、`level=sk:level:shinjuku:jr-east-shinjuku-1f`、`selection=sk:place:shinjuku:jr-east-shinjuku-13-14`，附加保留 `trackNumber=14`），休眠/释放城市场景，支持沿用既有 `findStationRoute` 查看通往 `sk:place:shinjuku:jr-b1f-north-concourse` 的路线且不篡改 `stepFree` 状态。
  2. 反向跳转：在 `StationExplorer` 命中新宿 14 番线匹配锚点时，提供「站台侧回看列车」入口返回同一脚本停车时刻；经核实出口锚点支持返回街面。
  3. 精确返回快照：保存并恢复完整 URL、Atlas 地图中心（`≤ 1 CSS px`）、缩放（`≤ 0.01`）、运营商筛选、父复合站与焦点；后退、`Esc`、关闭、异常全部走同一恢复通道；WebGL2 不可用/丢上下文/缺模/坏瓦片/版本不兼容时展示诚实降级面板并立即可退回 2D Atlas 或站内 2D 平面图。

**ownedPaths**
- `apps/web/src/features/rail-3d/**`
- `apps/web/src/slots/adapters/rail-3d.tsx`
- 最小入口接线（按 W2 合入后最新结构限定于 `AtlasEncyclopedia` / `HubPanel` / `search.ts` / `i18n`，严禁大改功能线布局）
- `apps/web/tests/rail-3d/**`
- 报告：`docs/dispatch/reports/p35-3d-web-slice.md`

严禁改动 `@senkiro/station-3d` 冻结场景与材质、严禁修改关西 Route / Fare / Journey 业务逻辑。

**验收**
- 根目录 `pnpm check`、`pnpm --filter @senkiro/web test`、`pnpm build` 退出 0。
- `apps/web/tests/e2e/bundle.spec.ts` 全部通过（入口静态 gzip 仍 `< 200 KiB` 且零 `three` 污染）。
- PowerShell 实拍深浅两色 × 桌面 `1440×900` & 窄屏 `390×844` 的入口、前望、固定侧窗、到站站台侧、切换新宿站内 1F 与返回 Atlas 截图并逐张目视核看。

## Wave 0–2 裁定细项（总控 2026-12-14 冻结，本单必须严格遵守）

1. **首包 `< 200 KiB gzip` 硬红线（当前 `191.05 KiB`，仅余 ~8.9 KiB 空间）**：
   - 允许在 `apps/web/package.json` 仅补充既有工作区依赖 `"@senkiro/rail-3d-core": "workspace:*"`、`"@senkiro/rail-3d-scene": "workspace:*"`、`"@senkiro/data-tokyo-3d": "workspace:*"`（如解析 GLB 清单 URL 需用到，亦可补充 `"@senkiro/rail-3d-assets": "workspace:*"`），**零新增外部 npm 下载，不改根 `pnpm-lock.yaml`**（本地可用 `pnpm install --no-lockfile --prefer-offline --ignore-scripts` 链接，主控合入时统一刷新锁文件）。
   - **严禁入口静态 chunk 引入 `three`、`@senkiro/rail-3d-scene`、`@senkiro/rail-3d-assets` 或 `@senkiro/data-tokyo-3d`**：2D Atlas 入口仅消费轻量只读覆盖表，全部 3D 运行时与视口组件必须通过 `React.lazy` + 动态 `import()` 拆入独立异步 chunk，并实跑 `apps/web/tests/e2e/bundle.spec.ts` 确认首包仍 `< 200 KiB gzip`。
2. **锁定产品与诚实口径（`D3D-1` / `D3D-2a–2d`）**：
   - 入口卡片与 3D HUD 必须诚实披露 **「示意进站（非实测停车位）」**、`E235-000` 代表车型与数据源归因抽屉（直接消费 `SHIN_OKUBO_SHINJUKU_PROVENANCE` 7 条归因），严禁伪造东京票价、严禁自动写入乘车记录、严禁塞入关西 Journey 视图；
   - 机位控制锁定 **`前望 (forward)`**、**`侧窗 (side_window)`（配「左窗·新宿 14 番线侧 / 右窗·西新宿摩天楼侧」单键切换，默认左窗）** 与 **`站台侧 (platform_side)`**，不做自由飞行或驾驶操作；
   - 暴露纯只读/测试专用挂钩（将 `RailSceneRegressionHook` 挂至 `window.__SENKIRO_RAIL_3D_QA__` 或受控测试接口），以便下游 `W3-S2` 执行 K0–K5 四时段锁钟锁帧截图与帧时统计。
3. **双向站内联动、无损 Atlas 返回与与 `W1-S4 R1` 并行隔离**：
   - 到站淡切 `HubPanel`/`StationExplorer`（`hub=shinjuku`、`level=sk:level:shinjuku:jr-east-shinjuku-1f`、`selection=sk:place:shinjuku:jr-east-shinjuku-13-14`，保留 `trackNumber=14`），支持经 `findStationRoute` 查看通往 `sk:place:shinjuku:jr-b1f-north-concourse` 路线且不篡改 `stepFree` 状态（`jr-elevator-l` 为 `stepFree: true`，楼梯/扶梯 `false`，西口地下街/Subnade 禁区不误连）；反向命中新宿 13/14 锚点可回到同一脚本停车时刻；
   - 后退、`Esc`、关闭、故障降级统一走同一精确快照恢复通道（Atlas 中心 `≤ 1 CSS px`、缩放 `≤ 0.01`）；
   - `W1-S4 R1`（Astra 高精站场/桥构返工）正在 `packages/rail-3d-assets/**` 并行推进，本单严禁触碰 `packages/**`，通过 `@senkiro/rail-3d-scene` 的动态清单加载器接入，后续 R1 合入后高精站台资产将零代码改动自动生效。

## 独立窗口启动词（总控定稿 · 2026-12-14 正式放行）

```text
你负责 SENKIRO Phase 3.5 3D 并行线垂直切片集成任务 P3.5-3D-W3-S1「垂直切片 V 前端集成、双向站内联动与返回快照」，执行模型 Gemini 4 Neon。在 E:\Workteree\SENKIRO\p35-3d-web-slice 打开独立窗口，分支 feat/p35-3d-web-slice。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile --ignore-scripts。若目录不存在，执行 git -C "E:\SENKIRO\worktrees\integration-phase-3.5-3d" worktree add "E:\Workteree\SENKIRO\p35-3d-web-slice" feat/p35-3d-web-slice 自行挂出。严禁在 E:\SENKIRO（main 检出）或 E:\SENKIRO\worktrees\integration-phase-3.5（功能线集成树）中写入，也不得修改 packages/**（含 @senkiro/station-3d）或根 pnpm-lock.yaml。本线集成目标为 integration/phase-3.5-3d。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5-3d 下 docs/dispatch/phase-3.5/3d/w3-s1-web-slice.md 全文（含「Wave 0–2 裁定细项」）、README.md、technical-research.md（§1.1、§5.4、§8、§9、§10.1）、DESIGN.md、docs/3d-research/visual-lighting-camera-spec.md、packages/rail-3d-scene/src/index.ts 与 docs/dispatch/HANDOFF_PROTOCOL.md。
按 M1/M2/M3 推进，只改 ownedPaths 内文件（可按裁定细项第 1 条在 apps/web/package.json 仅补充已有工作区 3D 包依赖并以 pnpm install --no-lockfile --prefer-offline --ignore-scripts 本地链接，不改根 pnpm-lock.yaml）；严守 React.lazy 懒加载与 < 200 KiB 首包预算（实跑 apps/web/tests/e2e/bundle.spec.ts）、零圆角 Exhibition Timetable HUD、D3D-1 示意进站披露与归因抽屉、前望/侧窗(左右切换)/站台侧三机位与四时段切换、新宿 14 番线双向 StationExplorer 联动（保留 trackNumber=14 与 stepFree）、精确 Atlas 返回快照与故障隔离降级 UI，并暴露只读 QA 回归钩子给 W3-S2。涉及界面改动须在 PowerShell 实拍深浅两色 × 1440×900 & 390×844 截图并逐张打开目视核看。每完成一里程碑绿灯 commit。
署名：每笔提交正文后空一行，只加 Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>，不加其他执行者的行；每次提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时停在干净提交点并写 PAUSED_QUOTA。完成后跑根目录 pnpm check、pnpm --filter @senkiro/web test、pnpm build 与 bundle.spec.ts，提交 docs/dispatch/reports/p35-3d-web-slice.md，标题及回执标注 P3.5-3D-W3-S1，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、入口 gzip 实测与深浅双端实拍核看结论。合并和推送由主控 P3.5-3D-Coord 负责。
```

## 验收与合入记录（总控 2026-12-14）

- **合入提交**：`b53e8f37506049df8b1e8f4c03704ead08aebc44`（纯 `--no-ff`，零冲突零多余 trailer），候选 `HEAD`：`0d511a5470a7c75b71fe0173bd0b89c021ba3804`，基线 `a7909f662d0a86e9e6498614ecfd047ca910f862`。
- **合规核验**：全部 5 笔提交均仅含 `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`；`packages/**`（含 `@senkiro/station-3d`）、根 `pnpm-lock.yaml` 与关西 Route/Fare/Journey 零改动；`apps/web/tests/e2e/bundle.spec.ts` 经主控逐行复核确认 `200 KiB` 预算与入口零 `three`/MapLibre 守卫完好未放宽，仅同步正控检查共享懒加载 vendor chunk；CJK 字体子集经 `fonts:subset` 确定性重编（16 woff2 / 2.87 MiB，0 `.woff`）。
- **实拍与交互质量**：24/24 生产截图（6 态 × 深浅 × 1440×900 / 390×844）`UI_PASS`，零横向溢出，4 组返回 Atlas 实测 `deltaPx = 0`、`deltaZoom = 0`；同时真实实拍暴露出两处上游 `packages/rail-3d-scene` 渲染问题（K1 前望视角前方遮挡 + 夜景新宿雨棚下偏暗），已转入并行极速精修（`W2-S3 R1`）与 `W3-S2` 专项核验。
- **集成线独立复跑**：主控刷新根 `pnpm-lock.yaml`（20 workspace projects，0 downloads）并执行无缓存构建 `pnpm --filter @senkiro/web build` 后实测 `pnpm check`（19/19，Biome 845 文件，0）、`pnpm --filter @senkiro/web test`（31 文件 294/294，0）、`pnpm build`（19/19，0）、`playwright test tests/e2e/bundle.spec.ts`（**8/8**，0，入口 + 静态 chunk **`198.4 kB gzip < 200 KiB`**）。
