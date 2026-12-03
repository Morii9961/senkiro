# P3-S2 · 纪念票、收藏册与高清海报

**开闸条件**　W0 已合入 475cb2b，Wave 1 放行。基准 `integration/phase-3`，目标 `feat/p3-ticket-museum`，目录 `E:\Workteree\SENKIRO\p3-ticket-museum`。建议 Claude 独立窗口。

## 一键复制启动提示词

```text
你是 SENKIRO P3-S2，负责纪念票、收藏册与高清海报。请用简体中文，直接实施并验证。仅在 E:\Workteree\SENKIRO\p3-ticket-museum 的 feat/p3-ticket-museum 工作；这棵树由总控从 integration/phase-3 创建并离线安装。先核对路径、分支、HEAD 与干净状态，记录 base。开闸条件：W0 已合入 475cb2b，Wave 1 放行。
先读本树 docs/dispatch/reports/p3-w0-contracts.md 的 Wave 1 对接表，再读 docs/dispatch/phase-3/p3-ticket-museum-brief.md 全文、docs/04-phase3-journey-ticket-spec.md、docs/dispatch/phase-3/README.md、docs/dispatch/HANDOFF_PROTOCOL.md。以本单 S0–S5、反例与验收证据为完成条件。ownedPaths 为 packages/ticket-museum/**、apps/web/src/features/tickets-museum/**、apps/web/tests/tickets-museum/**，另限本单报告 docs/dispatch/reports/p3-ticket-museum.md；仅允许 pnpm 自动生成与本单依赖直接相关的锁文件差异。按本单逐机位实拍深浅色、打开实际产物、逐张记观察。
禁止改根检出、其它工作树、集成分支、历史 Claude 会话、Lab、raw 备份，禁止删工作树/node_modules。Lab 只读 git show。缺跨包契约写 Contract Requests。每个绿灯里程碑提交并在末尾加下面这一整行：
Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>
5 小时窗口接近 95% 时在干净提交点写 PAUSED_QUOTA，列 SHA、已测/未测、下一步，提醒 Morii 切换或 /compact。完成时报告 READY_FOR_MERGE，返回本地分支与实际最终 SHA，由 Morii 转交总控。
```

## 实施与验收

### S0

对齐 W0 报告与 04 §5；制作三个主题的字级、票幅、留白与水印草图，借鉴和纸与石墨令牌。准备三语长站名、空席别与真实站名/适用都区市内规则的测试输入。确定正式票面与海报共用的安全渲染入口。

### S1

实现青磁纹、昭和 B 型含剪口、栗色卡三套原创几何与排印；每套均把精确水印画入最终像素或 SVG 图元，保留字号和可读对比。单测逐模板传入伪造 watermark、allowsBarcode、注入标记与四种码型请求，验证拒绝/恒定安全输出。逐个审查可发出的图元和导出参数。

### S2

完成三语收藏册、空状态、已保存车票详情和本地高清旅程海报。显示来源为用户实乘的行程与实际点亮，长站名换行，日期与图章互不遮挡。由参数接收真实数据/存取回调；保留失去关联的票面快照。实现一键下载并打开下载文件，核对原始尺寸和永久水印。

### S3

在本单测试入口挂载组件，明确标记测试数据。模拟实际操作收藏、重开详情、切换模板、切换三语、导出、取消。逐模板比较界面和下载物；从渲染结构断言无机读图元/外部图片载荷，并对下载图做支持相应码制的独立识别负例，测试识别器用既有测试正对照校准。不得在产品渲染器生成码。报告写明识别手段和覆盖的码制。

### S4

必拍 7 个机位各 light/dark：桌面 1440×900 三款分别打开长名票详情、收藏册、海报预览；窄屏 390×844 昭和剪口票详情、海报下载入口。共 14 张 UI 图，另保存三款实际下载物与高清海报，每件逐张打开。日/英/中长名分别至少一个机位，记录视口、语言、图像尺寸、水印是否被遮/裁。

### S5

运行 ticket-museum 包和组件相关单测、类型检查与导出验证。用交接协议报告每张图及实际观察、三款反例、票面站名依据、输出物、已测浏览器及正式接线入口；仓内不提交截图。

## 截图复核

遵循 [第三轮视觉指南](../phase-1/p1-s3-sol-round3-guide.md) 的同机位复拍与 [Gate 2 指南](../phase-2/p2-w2-exit-gate-brief.md) 的 PowerShell 流程。截图置于本树已忽略的 `apps/web/playwright-report/p3-ticket-museum/`，每张命名含场景、视口和主题，失败图与复拍图分目录。报告每张一行列路径、操作、语言、期望、真实观察、问题/复拍结论。桌面与手机截图检查文字/水印、焦点与按钮、布局边界、亮暗对比及渲染错误。截图无实际观察或有未修复遮挡不得标 READY_FOR_MERGE。组件验收可用明确标注的本地测试入口；只有 W2 正式构建实测可计入 Web MVP。

**交接物**　`docs/dispatch/reports/p3-ticket-museum.md`，按 [HANDOFF_PROTOCOL](../HANDOFF_PROTOCOL.md) 六节填写。提交报告后在回复给出最终 HEAD，避免报告自引用。
