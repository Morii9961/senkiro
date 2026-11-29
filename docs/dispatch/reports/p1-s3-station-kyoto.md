# Dispatch Report — P1-S3

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p1-station-kyoto`
- **Base Commit**: `e38d4a5b51513642ca9e7ed920c685e6281e5fa0`，由 `68f7a03` 并入本工作树。
- **Head Commit**: 本报告所在的 Step E 提交，包含最终实拍修正和本报告。上一个里程碑提交为 `a279aac`。
- **Model Used**: Codex (GPT-6)

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- `git diff --name-only e38d4a5...HEAD` 覆盖以下路径。

- `docs/dispatch/reports/p1-s3-station-kyoto.md`
- `packages/data-stations/package.json`
- `packages/data-stations/src/index.ts`
- `packages/data-stations/src/kyoto.ts`
- `packages/data-stations/src/kyoto/index.ts`
- `packages/data-stations/src/kyoto/jr-central.ts`
- `packages/data-stations/src/kyoto/jr-west.ts`
- `packages/data-stations/src/kyoto/kintetsu.ts`
- `packages/data-stations/src/kyoto/levels.ts`
- `packages/data-stations/src/kyoto/model.ts`
- `packages/data-stations/src/kyoto/public-bus.ts`
- `packages/data-stations/src/kyoto/sources.ts`
- `packages/data-stations/src/kyoto/subway.ts`
- `packages/data-stations/src/kyoto/unconfirmed.ts`
- `packages/data-stations/tests/kyoto.test.ts`
- `packages/fare-engine/src/pack.ts`
- `packages/fare-engine/src/route.ts`
- `packages/fare-engine/tests/pipeline.test.ts`
- `packages/local-db/src/driver.ts`
- `packages/local-db/src/index.ts`
- `packages/local-db/src/opfs-fallback.ts`
- `packages/local-db/src/sqlite.worker.ts`
- `packages/local-db/src/web-protocol.ts`
- `packages/local-db/src/web.ts`
- `packages/local-db/tests/web-persistence.test.ts`
- `packages/station-3d/package.json`
- `packages/station-3d/scripts/copy-styles.mjs`
- `packages/station-3d/src/plan2d/PlanPanel.tsx`
- `packages/station-3d/src/plan2d/StationPlan2D.tsx`
- `packages/station-3d/src/plan2d/layout.ts`
- `packages/station-3d/src/planGeometry.ts`
- `packages/station-3d/src/scene/StationSceneController.ts`
- `packages/station-3d/src/scene/camera.ts`
- `packages/station-3d/src/scene/geometry.ts`
- `packages/station-3d/src/scene/labels.ts`
- `packages/station-3d/src/scene/materials.ts`
- `packages/station-3d/src/scene/route3d.ts`
- `packages/station-3d/src/scene/shape.ts`
- `packages/station-3d/src/theme.ts`
- `packages/station-3d/src/ui/StationDetails.tsx`
- `packages/station-3d/src/ui/StationExplorer.module.css`
- `packages/station-3d/src/ui/StationExplorer.module.css.d.ts`
- `packages/station-3d/src/ui/StationExplorer.tsx`
- `packages/station-3d/tests/architecture.test.ts`
- `packages/station-3d/tests/explorer-controlled.test.tsx`
- `packages/station-3d/tests/kyoto-render.test.tsx`
- `packages/station-3d/tests/plan2d.test.tsx`
- `packages/station-3d/tests/scene.test.ts`

## 2. Milestones Completed

- [x] 初次交付 `896e414`–`32588dc`。完成 OPFS Worker 降级原因与旧版消息兼容、受控楼层清除分层展开、畸形拒绝对象在计价前终止。京都站通过包子路径和主入口导出。
- [x] Step A · `5a651dd`。京都按运营商与公共空间拆分数据。覆盖四座冻结车站、五层、五个付费域、130 个地点和 194 条连接。平面为 111 × 76 个示意单位，层高为 −8、−4、0、4、8。补齐地下东口六组楼梯、两座 JR 跨线桥、两组新干线岛式站台、近铁及地铁垂直设施、Porta 与 Kotochika、公交通行区和四社官方时刻表。
- [x] Step B · `66f506a`。3D 采用浅色和纸与深色石墨色板、三灯光棚和拼缝材质。低墙为通道和闸口留洞，独立绘制票闸、换乘闸、玻璃设施、双轨和站台门。朱红路线经实际通道口与楼梯、电梯折点连接。楼层剖切保留 `0.16` 透明度的其余楼板。
- [x] Step C · `2fc71d4`。3D 标签支持缩放分级、7% 回差、240px 同义去重、避让、线路色条与 SVG 引线。2D 按视觉列序布置，带站名与北向，支持单面板拖拽、滚轮缩放与全局缩放、重置，垂直设施标记钳制在所属轮廓内。
- [x] Step D · `a279aac`。CSS Modules 提供导视控件、深浅主题令牌回退、独立滚动侧栏、路线步骤聚焦与不透明来源弹窗。构建产物包含样式与类型声明。
- [x] Step E。逐张核阅京都、梅田、新宿的 30 张最终截图。实拍后按可见楼板紧框取景，提高深色建筑可读性，补充拼缝侧面渐变与付费站台分色。聚焦路线仅显示当前层及相接的跨层线段。3D 标签避开路线，长标签换行。2D 标签为路线和设施标记让位，京都 3F 的 11–12 与 13–14 番保持可读。

### 官方资料与建模取舍

- JR 西日本构内图将地下东口标 B2F，无障碍表标地下 1 层。示意轴将其归并在 B1F。地下中央大厅按公共区域建模，资料未证实另有 JR 地下中央票闸。 [JR 西日本构内图](https://eki.jr-odekake.net/premises?id=0610116) · [JR 西日本无障碍信息](https://eki.jr-odekake.net/barrierfree?id=0610116) · [京都站大楼出入口](https://www.kyoto-station-building.co.jp/directions/)
- 新干线八条和八条东票闸位于 1F，中央和东换乘闸位于 2F。11–12 番的八条侧电梯直连 1F 与 3F，13–14 番电梯从 2F 上站台。路线通过两处已核实的 JR 跨社换乘闸，其他跨社换乘经过公共区。 [JR 东海构内图](https://railway.jr-central.co.jp/station-guide/shinkansen/kyoto/map.html) · [JR 东海无障碍信息](https://railway.jr-central.co.jp/station-guide/shinkansen/kyoto/barrier-free.html)
- JR 西日本 34 番保留下客用途与已核实的通道连接，通道的无台阶状态为 `null`。8 番为贯通股道，9 番为头端股道，两者共用站台。当前站台级 `terminus` 用于 10 番和其他独立头端站台。近铁 1–4 番均建模为头端。 [JR 西日本番线与设施](https://eki.jr-odekake.net/premises?id=0610116) · [近铁京都站构内图](https://www.kintetsu.co.jp/soukatsu/kounai/kyoto.html)
- 站台门仅记录已核实的 JR 西日本 2–5 番、新干线 11–14 番与地铁 K11 两侧。示意范围排除了 4F–11F、大阶段与百货卖场。 [JR 西日本站台门资料](https://www.westjr.co.jp/company/action/service/barrierfree/pdf/260624_press_tetsudoubarrier-free.pdf) · [JR 东海站台门资料](https://jr-central.co.jp/news/release/_pdf/000028623.pdf) · [京都市交通局站台门资料](https://www.city.kyoto.lg.jp/kotsu/page/0000219240.html)

## 3. Verification Results (Real Runs Only)

| 实际执行 | 结果 |
| --- | --- |
| `pnpm install --offline --frozen-lockfile` | 退出 0，依赖命中离线存储 |
| `pnpm check && pnpm build && pnpm test` | 退出 0，Biome 检查 227 个文件，8 个包完成类型检查与构建，8 个包共 346 项测试通过 |
| 京都数据与 React 冒烟 | 数据包共 15 项测试通过，含京都 7 项。`station-3d` 共 59 项通过，覆盖三语和两种主题、既有枢纽几何、闸口开洞、路线折点及切层 |
| Playwright 独立 Vite 入口 | Chromium 159.0.8154.33 / ANGLE / NVIDIA GeForce RTX 4080 Laptop GPU 真实 WebGL2。三站各切换中、日、英和深、浅主题。采集并核阅 30 张 1440 × 1040 PNG。页面异常与控制台错误为零 |
| `git diff --check` | 退出 0 |

京都验证器零错误，同层矩形零重叠，地点和连接分别在中、日、英三语下无重名。17 个站台与 7 个入口共 552 个有序点对，常规模式和默认无台阶模式均 552/552 图上可达。逐边验证道路隔离、付费域边界与无台阶模式跨层只使用已核实电梯。严格筛选已核实的无台阶连接后，23 个端点之间的 506/506 点对通过。涉及 34 番的 46 个点对依赖通道上保留的 `null`。

### 三站真机观测

| 车站 | 全景 Draw Call / 三角形 | 1F 剖切 Draw Call / 三角形 | 无台阶路线 Draw Call / 三角形 | 模型像素外接框宽 × 高占画布 |
| --- | ---: | ---: | ---: | ---: |
| 京都 | 3 / 37,176 | 4 / 11,556 | 5 / 39,432 | 67.3% × 70.5% |
| 梅田 | 3 / 18,072 | 3 / 3,600 | 5 / 19,224 | 58.2% × 71.9% |
| 新宿 | 3 / 67,176 | 4 / 9,552 | 5 / 67,656 | 41.5% × 70.7% |

- 在真实 WebGL2 调用层计数，三角形数包含实例数。取景占比取浅色全景、关闭 DOM 标签后的模型像素外接框。京都分层展开为 3 次调用和 44,088 个三角形，B2F 步骤聚焦为 5 次和 4,500 个。最终全部 3D 样本的标签 DOM 边界无重叠或截断。
- 京都无台阶样本从乌丸线岛式站台到新干线 13–14 番，17 步，4 次换层，未核实边 0 条。梅田从大阪 1–2 番到御堂筋线梅田站台 1，14 步，4 次换层，未核实边 0 条。新宿从 JR 埼京线 1–2 番到小田急南改札外侧 2F，5 步，1 次换层，两条平面连接在侧栏标作未核实。
- 京都 1F、3F 均为单面板，梅田 1F/B1F 分别为 1/3 张，新宿 1F/B1F 分别为 4/2 张。核对指南针、独立滚轮缩放和京都拖拽。三站来源弹窗均有遮罩、实色背景且无横向溢出，可用 Escape 关闭。
- 原始 PNG 和 `visual-metrics.json` 位于本工作树 Git 忽略目录 `artifacts/p1-s3-shots/`。临时脚本已清理。本机独立预览继续监听回环地址。 [京都预览](http://127.0.0.1:27531/kyoto/) · [梅田预览](http://127.0.0.1:27531/umeda/) · [新宿预览](http://127.0.0.1:27531/shinjuku/)
- Web 单测输出了既有 jsdom `scrollTo()` 提示，退出 0。真机对照使用独立入口。本轮未运行 `pnpm test:e2e`，也未实地验证电梯运行、现场通行、步行距离和耗时。

## 4. Contract Requests (if any)

- 无合并所需的契约变更。若后续要在 8–9 番共用站台准确画出仅 9 番的车挡，需要股道级 `terminus`。当前使用已核实且能按站台级表达的车挡。

## 5. Open-Source & Honesty Self-Check

- [x] 交付路径内无密钥、`.env`、原始数据、运营商地图资产、截图和预览脚本。
- [x] 只从官方资料取用站内事实，由 `SourceRecord` 与 `StationExternalLink` 指向原始发布者。所有距离和步行耗时保持 `null`。
- [x] 不明连接与设施状态已记入 `unconfirmed.ts` 或保留 `null`。两块公交车道按 `roadway` 绘制，未加入寻路。
- [x] 运价异常回归验证不可计价时金额为 `null`，计价回调未执行。
