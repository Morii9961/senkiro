# P3-S3 · 车辆、Journey 与 Atlas 点亮层

**开闸条件**　W0 已合入 475cb2b，Wave 1 放行。基准 `integration/phase-3`，目标 `feat/p3-journey-vehicles`，目录 `E:\Workteree\SENKIRO\p3-journey-vehicles`。建议 Gemini 独立窗口。

## 一键复制启动提示词

```text
你是 SENKIRO P3-S3，在独立 Gemini 窗口执行。用简体中文与 Morii 交流。
工作树：E:\Workteree\SENKIRO\p3-journey-vehicles
分支：feat/p3-journey-vehicles
先在 PowerShell 进入上述目录，核对 git status --short --branch 和 HEAD。W0 已合入 475cb2b，依赖已离线安装。读本树 docs/dispatch/phase-3/p3-journey-vehicles-brief.md、docs/04-phase3-journey-ticket-spec.md、docs/dispatch/reports/p3-w0-contracts.md 的 Wave 1 对接表及 docs/dispatch/HANDOFF_PROTOCOL.md。

你负责车辆图鉴、Journey 时间轴和手动录入，以及 Atlas 个人点亮层。写区为 packages/rolling-stock/**、apps/web/src/features/{journey,vehicles}/**、apps/web/src/features/atlas/journey/**、apps/web/tests/journey-vehicles/** 和本单报告。两处数据包例外见 S3。

S0 只用 git show 对照 Lab A/B/C 的 13 款先行资产，逐项登记归档路径、系列 ID、来源、许可及可复用范围。S1 用命令式 Three.js 覆盖 JR 223、225、281、京阪 8000、近铁 80000、新干线 N700S 六系，验证三档 LOD、GLB 缓存、资源释放和无 WebGL 回退。
S2 接入 W0 的 JourneySnapshot 和写入回调，完成手选连续区段、反向录入、缺段补录、编辑撤销删除及双完成率。车型由用户确认，预览不产生乘车记录。
S3 按真实区段 ID 点亮 Atlas。行政区按乘车日查证据，歧义或过期保留 null。仅在 packages/data-kansai/src/municipalities/index.ts 和 packages/data-kansai/tests/municipalities.test.ts 补京都两区 2022-08-20 截止日的统计局直接来源与断言。
S4 用 PowerShell 跑 Playwright。桌面拍六系同角度、单系三档 LOD、部分点亮、行政区证据、时间轴；手机拍手选段和车型详情。14 个机位各拍深浅色，共 28 张。S5 报告逐图写观察，列已测渲染后端、回退结果和 W2 挂载入口。

每个绿灯里程碑提交，末尾附：
Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>
仅提交本单范围；锁文件只接受 pnpm 自动生成的本单依赖差异。保护根检出、其他树、Lab 与 raw，不删树或 node_modules。缺跨包契约写 Contract Requests。5 小时窗口近 95% 时在干净提交点写 PAUSED_QUOTA 和恢复步骤。完成后交回本地分支、最终 SHA 及 docs/dispatch/reports/p3-journey-vehicles.md（READY_FOR_MERGE），由总控核验合入。
```

## 实施与验收

### S0

通过 git show <lab-ref>:<path> 对三条只读归档逐项登记 13 款先行资产。B 的入口为 labs/b-umeda-3d/src/trains/vehicleGeometry.ts；C 查 labs/c-shinjuku-3d/src/trains/，A 查 labs/a-tokyo-atlas-fare/src/three/rollingstock/（builders 有 E235、Metro 1000、Metro 17000，assets 有各自先头车、中间车、编组 GLB）；B 的系列登记在 data/manual/vehicles.ts。车体部件、目录卡与系列分别清点，差异逐项解释。列模型/纹理来源、几何复用范围、不同来源的同系去重、与指定六系的交集。逐系核实运营商公开资料与许可；配属、编组和年代不能凭外观认定。

### S1

参照 station-3d/src/scene/StationSceneController.ts 做命令式渲染、按需绘制、释放与 WebGL 回退。223、225、281、京阪 8000、近铁 80000、N700S 各有明确系列 ID、代表性特征、数据置信度；交付三档 LOD、GLB 缓存生成/读取证据，避免初始页面加载全目录。实乘车型由用户明确选择。

### S2

Journey 实现可键盘操作的日期时间轴、空库、手动连续区段/反向、多腿审阅、缺段提示、编辑撤销删除与失败反馈。四维指标绑定 W0 接口，显示区段与已知公里两套分子/分母及漏计说明。分项测日期、0 日元与未知、双击、取消和长名。

### S3

京都两区的 2022-08-20 截止日以统计局《市区町村の変更情報一覧及び境界変更による組替人口の増減一覧》京都府行为依据。S3 在数据来源列表补该一手记录，令两区的 provenance.sourceIds 指向它，保留其他已核实来源，不改变有效期和归属。 新增断言覆盖两区引用及公开出处，并在 Atlas 的来源说明中可达。[统计局原表](https://www.stat.go.jp/data/kokusei/2025/kekka/zuhyou/ap_munis_2025.xlsx)

Atlas 可挂载点亮层按已乘 segment ID 着色；点选查看证据，线路/公司/行政区切换、未知边界留空且可解释。完成车型详情、选择/清除与已乘徽记，显示真实/示意状态。用本单组件入口检验跨视图一致性；将模块挂载参数、状态刷新回调与事件记录给 W2。

### S4

固定桌面 1440×900、窄屏 390×844。桌面拍六系同一前侧视角各一套、选一系远中近三档各一套、Atlas 部分区段、行政区证据、时间轴各一套；手机拍手选段、车辆详情各一套。每套 light/dark，共 28 张；另逐款检查归档迁入资产与 WebGL 回退。记录 LOD、相机、渲染后端、是否裁切/丢涂装、点亮与未乘可读性，同机位复拍失格项。

### S5

运行 rolling-stock 与相关 Web 组件 test/typecheck/build，核对 geometry/material/texture 释放及缓存重开；给 W2 提供源数据对照清单、图层和表单入口、逐图记录、GPU/软件/未实测范围及最终 SHA。

## 截图复核

遵循 [第三轮视觉指南](../phase-1/p1-s3-sol-round3-guide.md) 的同机位复拍与 [Gate 2 指南](../phase-2/p2-w2-exit-gate-brief.md) 的 PowerShell 流程。截图置于本树已忽略的 `apps/web/playwright-report/p3-journey-vehicles/`，每张命名含场景、视口和主题，失败图与复拍图分目录。报告每张一行列路径、操作、语言、期望、真实观察、问题/复拍结论。桌面与手机截图检查文字/水印、焦点与按钮、布局边界、亮暗对比及渲染错误。截图无实际观察或有未修复遮挡不得标 READY_FOR_MERGE。组件验收可用明确标注的本地测试入口；只有 W2 正式构建实测可计入 Web MVP。

**交接物**　`docs/dispatch/reports/p3-journey-vehicles.md`，按 [HANDOFF_PROTOCOL](../HANDOFF_PROTOCOL.md) 六节填写。提交报告后在回复给出最终 HEAD，避免报告自引用。

## R1 · 总控退回（候选 4980bbc）

回原 Gemini 窗口、原分支 feat/p3-journey-vehicles，工作树 `E:\Workteree\SENKIRO\p3-journey-vehicles`。从已交付 HEAD 追加修复。原 ownedPaths、署名和报告规程继续适用。

1. **保留实乘证据。** draftsToReviewLegs 丢失草稿上下车站及 provenance，submitReviewedRouteLegs 经 buildManualRideLeg 一律写自述 unknown。主控用已有阪急岚山线单段反向草稿实测：请求 006010 → 005967，生成 005967 → 006010；synthetic 同时变成 unknown。正常草稿应按旅客起终站定向，逐段按拓扑赋方向。保留来源和已有证据；合成方案不得自动进入个人统计。独立手动补录仍允许。编辑仅改备注时应保留未经用户修改的来源、有效期、车次、方向和实访事实。
2. **重试与原子提交。** 同一确认键与同一 ride ID 重建载荷时审计时间戳会变化。缓存同一次未改内容的完整确认输入；内容改变按契约区分新提交。用户勾选的任一腿无法构造时应点明该腿并禁止整批写入。当前 submitReviewedRouteLegs 会跳过构造失败的选中腿，存在只保存部分行程的路径。
3. 在真正的组件确认/编辑回调上补反例，覆盖逆向单腿、混合拓扑方向、多腿、合成草稿、原记录只改备注、写入成功但未收到回执后重试，以及某一选中腿非法。报告记录实际输入、回调结果与截图；重拍涉及变化的交互机位。按原署名交回新的完整 SHA。
