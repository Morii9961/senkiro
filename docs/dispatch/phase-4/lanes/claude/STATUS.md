# Claude 线状态 · 2026-12-28

| 单号 | 状态 | 会话 | 分支 | 说明 |
|---|---|---|---|---|
| P4-S8 图鉴页 | 待 Codex 总控合并 | `local_02cc4571` | `claude/p4-vehicle-gallery-cb8a99`，代码到 `e43bc2ab` | 已同步 `542a208d`；走廊往返一条用例未过，总线同样不过，见下 |
| P4-S5-E2 近铁 80000、小田急 GSE | 额度中断 | `local_31503e64` | `claude/p4-panorama-20856b` `24686f7f` | 7 个文件没提交；近铁在做内装 |

其余 Claude 会话都已完工。P4-S5-E2 工作树里没提交的文件是半成品，别人不要动。

## P4-S8 图鉴页 · 交接（2026-12-28 13:20）

- **代码最终提交**：`e43bc2ab`，之后的提交只有文档。基于总线 `542a208d`，没有合并，没有推送。合并时用 `--no-ff`。
- **内容**：清单里的十四款车都能看外观、客室、驾驶室和席位图；模型地址走 `packModelsUrl`；E233-3000 的车种例外已去掉。

| 检查 | 退出码 | 结果 |
|---|---|---|
| `pnpm check`、`pnpm build`、`fonts:check` | 0、0、0 | |
| rolling-stock 单元测试 | 0 | 132 过 |
| web 单元测试（两份） | 0、0 | 258 + 224 过 |
| 首包 gzip | 0 | 191,657 字节（187.2 KiB），不含 three.js |
| Chromium 3D 组 31 条 | 1 | 30 过，走廊往返 11–15 超时 |
| Chromium 其余 201 条 | 1 | 196 过，4 跳过，1 条失败已在 `e43bc2ab` 改好 |
| `p35v2-vehicles` 重跑 9 条 | 0 | 9 过 |

- **失败来源**：走廊往返超时是总线原有的，用不含本单代码的 `542a208d` 构建与本分支构建各跑两次都超时，其中总线第一次有约 30 秒撞上 P4-S5-E2 的 Blender，后三次没有已知干扰。13:00 那次重跑里 16–20 也超时，但当时 P4-S13 在跑构建与用例，不采用；它在 12:34 那次通过。京阪那条是本单带来的，已改，断言没动。改完后没有再跑整套 232 条。
- **没核实**：机器满速时走廊往返能否通过；帧率与显存；返修后的新包没有与实车照片比对；323 系 3–5 号车、E353 的 6、11 号车、京阪 8000 的 5 号车没有查到真实车号。
- **做不到**：阪神 1000 不能切橙色，资源包里只有朱红。N700S 没有分级包，手机上要点了才下载车模。
- **合并时留意**：字体子集若冲突，取任一边再跑 `fonts:subset`。以后新包换了车模名或增减车厢，要同步改 `fleet-models.ts`。
- **改动文件**：`apps/web/src/features/vehicles/**`、`features/journey/WebJourneyViews.tsx`、`src/assets/fonts/**`；`packages/rolling-stock` 的 `pack-stage/**`、`seat-layout/`（滚动提示）、`catalog.ts`、`package.json`、`scripts/copy-styles.mjs`；测试 `journey-vehicles/`、`p4-vehicle-gallery.spec.ts`、`pack-models.ts`、`p35v2-vehicles.spec.ts`、`exit-gate-3.spec.ts`、`pack-stage*`、`seat-layout-viewer`、`archive-inventory`；报告 `docs/dispatch/reports/p4-vehicle-gallery.md`。
