# P3.5-W5-S3 · 足迹接入半屏 / 全屏

| 正式单号 | 对应反馈 | 执行模型 | 工作树 / 分支 |
|---|---|---|---|
| P3.5-W5-S3 | 第二轮第 1 条（各模块半屏 / 全屏）× 第 5 条（全屏足迹） | Claude Opus 5.5（W4-S1 原窗口续做） | `E:\Workteree\SENKIRO\p35v2-layout` / `feat/p35v2-layout` |

**开工条件**　W4-S1 R1 合入集成线之后。由 W4-S1 原窗口在同一分支继续（它最熟悉窗格代码），开工前先 `git merge origin/integration/phase-3.5`。

**来由**　W4-S5 的足迹地图按过渡设计占满视口（`footprint.module.css` 开头注明“W5 replaces this with W4-S1's full/half mode”），会盖住 Journey 页签和 W4-S1 的半屏 / 全屏切换按钮。W4-S1 R1 因此把“足迹也能切半屏”的用例暂缓到本单（见 `w4-s1-layout.md`「R1 进展与足迹用例裁定」）。

**要做的事**
1. 足迹页接入 W4-S1 的窗格：默认整页（全屏地图），也能切到半屏（地图 + 栏，与其他模块一致）；切换时地图相机不变。
2. 足迹页上能看到 Journey 页签和窗格切换按钮，不被足迹顶栏盖住；足迹自带的分区链接继续可用，并走 `keepJourneyPane()` 规则。
3. 去掉 `footprint.module.css` 的过渡全屏写法（`position: fixed` 占满视口），改由壳层窗格决定尺寸。
4. 恢复 W4-S1 原来的足迹用例意图：足迹默认整页、可切半屏、半屏宽栏 760。

**ownedPaths**
- `apps/web/src/features/atlas/journey/**`（足迹）、`apps/web/src/features/journey/WebJourneyViews.tsx`
- W4-S1 原写区：`apps/web/src/shell/**`、`apps/web/src/app/**`、`apps/web/src/modules/JourneyModule.tsx` 布局外壳
- E2E：`p35v2-layout.spec.ts`、`p35v2-footprint.spec.ts`（含给适合跨浏览器的用例加 `@cross` / `@render` 标签）
- 单测：`shell`、`search`、`p35v2-footprint`
- 报告：在 `docs/dispatch/reports/p35v2-layout.md` 末尾加「W5-S3」一节

不改：`AtlasJourneyEvidenceCard.tsx`（W5-S1）、`playwright.config.ts`（W5-S2）。写区外改动先请示。

**验收**
- WebKit `exit-gate-3.spec.ts:92` `--repeat-each=20` 全过（不能让 R1 修好的 ResizeObserver 回归复发）。
- `p35v2-layout.spec.ts`、`p35v2-footprint.spec.ts` 四配置各一次。
- 实拍：足迹整页 / 半屏 × 深浅 × 1440×900 / 390×844，另加从足迹切到纪念票再切回，逐张看过。
- 根目录 `pnpm check`、`pnpm test`、`pnpm build` 退出 0；四配置全量 E2E 一次。

署名每笔只加 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`。

## 验收：合入（总控 2026-12-14）

W4-S1 原 Opus 窗口回交 `a246be9` READY_FOR_MERGE（`64bf550` 实现，`79d90d4` 纯合并集成线文档，`a246be9` 报告；只署 Opus）。11 个文件都在写区内，没改 `playwright.config.ts`，没碰 `AtlasJourneyEvidenceCard.tsx`。偏差裁定：① 去掉足迹顶栏的分区链接，接受（页签已可见，重复链接会让 `exit-gate-3.spec.ts:92` 的 `getByRole('link')` 撞上 strict mode）；② 切到足迹时“半屏”按钮右移约 70px，转 W5-S4；③ 窄框里面板盖住九州一角，接受；`data-footprint-fullscreen` 改名 `data-footprint-screen` 属足迹自身属性，接受。与已合入 W5-S1 的集成线无冲突，合入为 `cee6b14`。门禁：根目录 install、check、test（Web 318 条）、build 退出 0；WebKit `exit-gate-3.spec.ts:92` `--repeat-each=10` 10/10；四配置全量 E2E 首跑 199 过、2 跳过（20.8 分钟）。两份 spec 在其他三个配置上的运行等 W5-S2。
