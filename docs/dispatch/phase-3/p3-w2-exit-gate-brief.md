# P3-W2 · 全链路接线与 Web MVP 验收

**开闸条件**　S1（8a8341d）、S2（7c1718e）、S3（1155a52）均已合入，W2 已放行。基准 `integration/phase-3`，目标 `feat/p3-w2-exit-gate`，目录 `E:\Workteree\SENKIRO\p3-w2-exit-gate`。建议 Codex 独立窗口。

## 一键复制启动提示词

```text
你是 SENKIRO P3-W2，负责全链路接线与 Web MVP 验收。请用简体中文，直接实施并验证。仅在 E:\Workteree\SENKIRO\p3-w2-exit-gate 的 feat/p3-w2-exit-gate 工作；这棵树由总控从 integration/phase-3 创建并离线安装。先核对路径、分支、HEAD 与干净状态，记录 base。开闸条件：S1（8a8341d）、S2（7c1718e）、S3（1155a52）均已合入，W2 已放行。
先读本树 docs/dispatch/phase-3/p3-w2-exit-gate-brief.md 全文、docs/04-phase3-journey-ticket-spec.md、docs/dispatch/phase-3/README.md、docs/dispatch/HANDOFF_PROTOCOL.md。以本单 S0–S5、反例与验收证据为完成条件。ownedPaths 为 apps/web/**（正式路由、模块、槽位、三语、构建与 E2E 接线），另限本单报告 docs/dispatch/reports/p3-w2-exit-gate.md；仅允许 pnpm 自动生成与本单依赖直接相关的锁文件差异。按本单逐机位实拍深浅色、打开实际产物、逐张记观察。
禁止改根检出、其它工作树、集成分支、历史 Claude 会话、Lab、raw 备份，禁止删工作树/node_modules。Lab 只读 git show。缺跨包契约写 Contract Requests。每个绿灯里程碑提交并在末尾加下面这一整行：
Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>
5 小时窗口接近 95% 时在干净提交点写 PAUSED_QUOTA，列 SHA、已测/未测、下一步，提醒 Morii 切换或 /compact。完成时报告 READY_FOR_MERGE，返回本地分支与实际最终 SHA，由 Morii 转交总控。
```

## 实施与验收

### S0

从 S1、S2、S3 三份交接报告 §2–§4 核对调用入口、已测范围和待接线事项。确认三单交付 SHA 已入集成树，按报告实际出口接入，不从未合分支复制。建正式生产构建和干净浏览器 profile。登记旧 Gate 测试数、入口 gzip、四个 Playwright 项目及 testMatch；各项目必须确实选中 Gate 3 对应用例。选择空闲端口，不结束其它会话进程。

### S1

复用 S1 的 `openJourneyStore(driver, { nodeId, catalogs })`，将同一 `JourneyAccess` 注入 Journey、Atlas 与 Ticket Museum。关西轨道目录在 Web 装配处绑定一个可复现的 `trackVersion`，查询和装配共用该值；行政区使用 `KANSAI_MUNICIPALITY_VERSION` 和按乘车日取证的接口。报告记录两个版本，保留无映射历史段的原 ID。旧 v1 记录如与当地目录无可证关联，维持地区查询边界。接口、备份预检及替换确认见 [S1 报告 §4、§6](../reports/p3-sqlite-journey.md)。

在 apps/web/package.json 声明应用实际消费的 @senkiro/journey-store、@senkiro/ticket-museum、@senkiro/rolling-stock 工作区依赖，票册适配改走正式包入口，按需加载。传给 TicketMuseum 的第 86 条证据须针对具体乘车核验；证据不足保持实站名。保留固定导出入口。Journey 的模板复核及回执丢失重试使用 S3 已验收的原载荷。

在 Atlas、Route、Journey、Tickets、车辆图鉴的正式导航和深链上挂载，采用共享连接生命周期，避免同页自触发 sahpool 占用。Route 详情调用 itineraryToRideDrafts：单腿报价可确认、多腿实付留空、跳过腿列原因并能转手选。无注册完成保存并回到地图点亮，再打开收藏；刷新和返回保持真实状态。Preview/fixture 不进入生产路径。

### S2

正式 Web 用例覆盖 SQLite 真实四维读数、探针写入后统计不变、部分线路/往返/直通、未知营业公里与行政映射。实际第二标签页触发回退，保留提示、可导出且无意外 console.error；关闭原连接重开验证持久数据。用三种实际下载各自恢复，比较同一批记录、足迹与票；坏备份验证原库完整。三种票逐款测试禁码和水印，包括导出成品及海报，不允许仅检查 DOM 字符串。

### S3

编制四配置矩阵。chromium 跑全链路、真实下载与 OPFS；chromium-software 真用 SwiftShader 检点亮与模型且跑闭环；firefox、webkit 跑桌面/手机入口与收藏闭环，分别按实际能力断言 OPFS 或明确回退。持久能力须至少一项 OPFS 实证；记录每项执行数/跳过原因、renderer 与控制台，任一项目零用例、错用演示夹具或把 fallback 当持久均退回。

### S4

生产数据无注入，1440×900 桌面拍 Route 确认、Atlas 部分完乘、两种完成率、行政区实访、车辆 3D、三款纪念票详情、收藏册、旅程长图；390×844 手机拍手动补段、点亮图、票面、存储回退提示。14 个机位均 light/dark，共 28 张，并保存实际下载文件逐张检查。固定区域、站/路线、日期、车型、语言、主题与渲染后端；报告保留操作序列。JS 错误、丢标识、文字裁切、深色黑车、假点亮或移动端横溢均需修复复拍。

### S5

PowerShell 设置 TURBO_FORCE=true、VITEST_MAX_WORKERS=1，实跑 pnpm check、pnpm build、pnpm exec turbo run test --concurrency=2、pnpm --filter @senkiro/web test:e2e。列表核对四项目均执行 Gate 3，保留旧 Gate、入口静态依赖 ≤200 kB gzip。报告逐条对应规范 §8 八项，附命令退出码、截图及真实观察、二次导入校验、已知限制；交回本地分支与最终 SHA，交由总控独立复跑。

## 截图复核

遵循 [第三轮视觉指南](../phase-1/p1-s3-sol-round3-guide.md) 的同机位复拍与 [Gate 2 指南](../phase-2/p2-w2-exit-gate-brief.md) 的 PowerShell 流程。截图置于本树已忽略的 `apps/web/playwright-report/p3-w2-exit-gate/`，每张命名含场景、视口和主题，失败图与复拍图分目录。报告每张一行列路径、操作、语言、期望、真实观察、问题/复拍结论。桌面与手机截图检查文字/水印、焦点与按钮、布局边界、亮暗对比及渲染错误。截图无实际观察或有未修复遮挡不得标 READY_FOR_MERGE。

**交接物**　`docs/dispatch/reports/p3-w2-exit-gate.md`，按 [HANDOFF_PROTOCOL](../HANDOFF_PROTOCOL.md) 六节填写。提交报告后在回复给出最终 HEAD，避免报告自引用。
