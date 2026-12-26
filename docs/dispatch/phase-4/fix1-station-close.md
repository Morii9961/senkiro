# 派单书 · P4-FIX1 站内 3D 关闭按钮与缺字

- **模型**：Claude Opus 5.6 · High
- **署名行**：`Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`
- **分支 / 工作树**：以会话实际目录为准，从 `integration/phase-4` 切出
- **先读**：[README](README.md) §3、[三主控并行规则](lanes/README.md) §4–§6
- **报告**：`docs/dispatch/reports/p4-fix1-station-close.md`

## 1. 问题

2026-12-26 在 `f3d10f4` 上跑 Chromium 全量 183 条：172 过、4 跳过、**7 条失败**。

1. **关不掉站内 3D**（6 条）。站内 3D 改为默认全屏后，新宿对话框右上角的「关闭」被「收起指引」（`guideCollapse`，在 `StationExplorer` 里）盖住，点击一直被拦截。
   - `p35-3d-corridor.spec.ts` 第 106 行四组往返、第 154 行
   - `p35-3d-v2-cockpit.spec.ts` 第 51 行
2. **缺字**（1 条）。京都市营发车标的「せんぱつ」用到「ぱ」（U+3071），字体子集里没有；`bundle.spec.ts` 第 473 行失败，`fonts:check` 退出 1。

## 2. 要做的

- 修好遮挡。两个按钮在 1440×900、1280×720、768×1024、375×812 下都不重叠、都点得到，键盘焦点顺序合理，`Esc` 行为不变。只有新宿有这个问题还是十三座都有，要查清楚。
- 不许用强制点击、改用例等待或放宽超时来绕过。补一条用例：打开站内 3D 后，直接检查「关闭」中心点的最上层元素就是它自己。
- 运行 `pnpm --filter @senkiro/web fonts:subset`，生成的字体文件单独一笔提交。
- 顺带查 `p35-3d-*` 以外还有没有同类遮挡，有就一并修。

## 3. ownedPaths

- `packages/station-3d/src/ui/**`、`packages/station-3d/tests/**`
- `apps/web/src/shell/HubPanel*`、`apps/web/src/assets/fonts/**`、`apps/web/tests/e2e/**`

## 4. 完成标准

`pnpm check`、`pnpm build`、`fonts:check` 退出 0，入口首包小于 200 KiB gzip，Chromium **全部**用例 0 失败。按 README §3 第 11、12 条自己合入并向主控汇报。报告附修改前后各一张截图的路径。
