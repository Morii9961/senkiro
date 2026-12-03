# P3-S3 · 车辆、Journey 与 Atlas 点亮层

**开闸条件**　W0 已合入 475cb2b，Wave 1 放行。基准 `integration/phase-3`，目标 `feat/p3-journey-vehicles`，目录 `E:\Workteree\SENKIRO\p3-journey-vehicles`。建议 Gemini 独立窗口。

## 一键复制启动提示词

```text
你是 SENKIRO P3-S3，负责车辆、Journey 与 Atlas 点亮层。请用简体中文，直接实施并验证。仅在 E:\Workteree\SENKIRO\p3-journey-vehicles 的 feat/p3-journey-vehicles 工作；这棵树由总控从 integration/phase-3 创建并离线安装。先核对路径、分支、HEAD 与干净状态，记录 base。开闸条件：W0 已合入 475cb2b，Wave 1 放行。
先读本树 docs/dispatch/reports/p3-w0-contracts.md 的 Wave 1 对接表，再读 docs/dispatch/phase-3/p3-journey-vehicles-brief.md 全文、docs/04-phase3-journey-ticket-spec.md、docs/dispatch/phase-3/README.md、docs/dispatch/HANDOFF_PROTOCOL.md。以本单 S0–S5、反例与验收证据为完成条件。ownedPaths 为 packages/rolling-stock/**、apps/web/src/features/journey/**、apps/web/src/features/vehicles/**、apps/web/src/features/atlas/journey/**、apps/web/tests/journey-vehicles/**、packages/data-kansai/src/municipalities/index.ts、packages/data-kansai/tests/municipalities.test.ts（仅京都截止日直接来源及断言），另限本单报告 docs/dispatch/reports/p3-journey-vehicles.md；仅允许 pnpm 自动生成与本单依赖直接相关的锁文件差异。按本单逐机位实拍深浅色、打开实际产物、逐张记观察。
禁止改根检出、其它工作树、集成分支、历史 Claude 会话、Lab、raw 备份，禁止删工作树/node_modules。Lab 只读 git show。缺跨包契约写 Contract Requests。每个绿灯里程碑提交并在末尾加下面这一整行：
Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>
5 小时窗口接近 95% 时在干净提交点写 PAUSED_QUOTA，列 SHA、已测/未测、下一步，提醒 Morii 切换或 /compact。完成时报告 READY_FOR_MERGE，返回本地分支与实际最终 SHA，由 Morii 转交总控。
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
