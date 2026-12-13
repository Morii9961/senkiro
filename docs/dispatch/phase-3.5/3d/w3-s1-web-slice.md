# P3.5-3D-W3-S1 · 垂直切片 V 前端集成、双向站内联动与返回快照

| 正式单号 | 波次 | 执行模型 | 工作树 / 分支 | 放行前提 |
|---|---|---|---|---|
| `P3.5-3D-W3-S1` | Wave 3（垂直切片集成） | **Gemini 4 Neon** | `E:\Workteree\SENKIRO\p35-3d-web-slice` / `feat/p35-3d-web-slice` | 等 `W2-S1`、`W2-S2`、`W2-S3` 全部合入后建树放行 |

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

## 独立窗口启动词（待 W2 全部合入后由主控更新基线并放行）

```text
你负责 SENKIRO Phase 3.5 3D 并行线垂直切片集成任务 P3.5-3D-W3-S1「垂直切片 V 前端集成、双向站内联动与返回快照」，执行模型 Gemini 4 Neon。在 E:\Workteree\SENKIRO\p35-3d-web-slice 打开独立窗口，分支 feat/p35-3d-web-slice。请用简体中文。先核对路径、分支、HEAD 与干净状态，再 pnpm install --frozen-lockfile。严禁在 E:\SENKIRO 或 E:\SENKIRO\worktrees\integration-phase-3.5 中写入。本线集成目标为 integration/phase-3.5-3d。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5-3d 下 docs/dispatch/phase-3.5/3d/w3-s1-web-slice.md、README.md、technical-research.md（§1.1、§5.4、§8、§9、§10.1）、DESIGN.md 与 docs/dispatch/HANDOFF_PROTOCOL.md。
按 M1/M2/M3 推进，只改 ownedPaths 内文件；严守懒加载与 <200 KiB 首包预算、零圆角 Exhibition Timetable HUD、不改 StationExplorer 冻结视觉、不自动写乘车记录。涉及界面改动须在 PowerShell 实拍并逐张打开核看。每完成一里程碑绿灯 commit。
署名：每笔提交正文后空一行，只加 Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>，不加其他执行者的行；每次提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/p35-3d-web-slice.md，标注 P3.5-3D-W3-S1，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码与实拍结论。合并和推送由主控 P3.5-3D-Coord 负责。
```
