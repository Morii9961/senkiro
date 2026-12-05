# Dispatch Report — P3.5-W1-S5 · 车型识别与实拍图鉴（mvpr-vehicles）

- **Status**: `PAUSED_QUOTA`
- **Branch**: `feat/mvpr-vehicles`
- **Base Commit**: `626cc8505ac93e03fa978de44809d1ac46c9f85b`（W0-S1、W0-S2 合入后的 W1 放行提交）
- **Head Commit**: 本报告提交（只新增本文件，无代码改动）
- **Model Used**: Claude Opus 5.5

## 1. Owned Paths Check

- 改动只有 `docs/dispatch/reports/mvpr-vehicles.md`，在 ownedPaths 内：`YES`
- 开工时 `git status --porcelain` 为空，工作树干净。
- 集成线 `integration/phase-3.5` 已前进到 `5ca629e`，新增的三次提交均为总控文档（`961f637`、`63efaea`、`5ca629e`），不影响本单写区。

## 2. Milestones Completed

- [x] 开工核对：路径、分支、HEAD、干净状态。
- [x] 已读：派单 `p3.5-w1-s5-vehicles.md`、同目录 `README.md`、`mvp-revision/{original,sources}.md`、`HANDOFF_PROTOCOL.md`、`p1-s3-sol-round3-guide.md`、`p2-w2-exit-gate-brief.md`；W0 台账 `references/vehicles.md`、`facts/airport.md`；原图 16。
- [x] S0 阅读（未写入）：`catalog.ts` 的六个 featured ID 与派单一致，依次为 `sk:vehicle:jp:jr-west-223`、`-225`、`-281`、`keihan-8000`、`kintetsu-80000`、`shinkansen-n700s`。`builders/index.ts` 中 223 和 225 共用 `buildCommuterOrSubwayBody`，只差 `cabSlopeM`（0.32 / 0.58）和 `highHeadlight`，这是两系难以区分的根因。
- [ ] S0 基线截图与六系判别表
- [ ] S1 首页轻量预览（同模型预渲染缩略图，首屏不开六个 WebGL 场景）
- [ ] S2 详情实拍、署名与许可（素材取 W0-S2 的 VEH-*-01 六条）
- [ ] S3 特征比例修正（223/225 必须有一对明显差异）
- [ ] S4 交互回归、离屏释放、无 WebGL 回退
- [ ] S5 1440×900 与 390×844 深浅成对实拍，交 Exit 清单

## 3. Verification Results (Real Runs Only)

- `git rev-parse HEAD` → `626cc8505ac93e03fa978de44809d1ac46c9f85b`，退出 0
- `git status --porcelain` → 空，退出 0
- 未运行构建、单测、E2E 或截图，因为还没有代码改动。

## 4. Contract Requests

- 暂无。预计 W1-S3 需要「服务 → 车系候选」输出，先按台账 A-V01–A-V05 在本包内提供，不改共享契约。

## 5. Open-Source & Honesty Self-Check

- [x] 未提交密钥、`.env` 或 raw 数据
- [x] 未写入任何事实
- [x] 无合成票样

## 6. Resume Instructions

1. 在 `E:\Workteree\SENKIRO\mvpr-vehicles` 运行 `git status --short`，然后运行 `pnpm install --offline --frozen-lockfile`。
2. 尚未读完的文件：`packages/rolling-stock/src/{glb-cache.ts,scene/RollingStockSceneController.ts,ui/RollingStockStage.tsx}`、`apps/web/src/features/vehicles/*`、`apps/web/tests/journey-vehicles/vehicles-catalog.test.tsx`。
3. 从 S0 继续：先拍改前基线（桌面、窄屏、深浅主题），再按照片观察（`references/vehicles.md`）写六系判别表，覆盖头型、驾驶窗、灯、色带、门窗和比例。
4. 223/225 的差异依据：223 是近平直三片前窗、两侧水平成对灯；225 是风挡下方深色轮廓向中部收、斜三角灯罩。
5. 关西机场边界：关空快速的候选是 223/225（A-V01、A-V02）；HARUKA 的候选是 281（A-V04），271 的 series ID 为 `null`（A-V05）。不得把 281 列为关空快速候选（A-X05）。
