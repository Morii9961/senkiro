# P3-S2 · 纪念票、收藏册与高清海报

**开闸条件**　W0 已合入 475cb2b，Wave 1 放行。基准 `integration/phase-3`，目标 `feat/p3-ticket-museum`，目录 `E:\Workteree\SENKIRO\p3-ticket-museum`。建议 Gemini 独立窗口。

## 一键复制启动提示词

```text
你是 SENKIRO P3-S2，在独立 Gemini 窗口执行。用简体中文与 Morii 交流。
工作树：E:\Workteree\SENKIRO\p3-ticket-museum
分支：feat/p3-ticket-museum
先在 PowerShell 进入上述目录，核对 git status --short --branch 和 HEAD。W0 已合入 475cb2b，依赖已离线安装。读本树 docs/dispatch/phase-3/p3-ticket-museum-brief.md、docs/04-phase3-journey-ticket-spec.md、docs/dispatch/reports/p3-w0-contracts.md 的 Wave 1 对接表及 docs/dispatch/HANDOFF_PROTOCOL.md。

你负责三套原创纪念票、三语收藏册和可下载的高清旅程海报。写区为 packages/ticket-museum/**、apps/web/src/features/tickets-museum/**、apps/web/tests/tickets-museum/** 和本单报告。通过 W0 的票面候选、收藏及海报接口注入数据，正式导航接线交 W2。

S0 读品牌规范，先定长站名、日期与水印的排版。S1 分别制作青磁纹、带剪票钳口的昭和 B 型硬券、关西私铁栗色卡。每个预览和下载文件都在票面本身永久绘制 SAMPLE · 記念用 · 乗車不可。
S2 完成空收藏、收藏重开、脱离原记录的票面快照，以及用合格实乘记录和点亮区段生成的海报。S3 对三种模板验证伪造水印、允许条码和标记注入均不能绕过守卫；覆盖 QR、Aztec、Code128、PDF417，检查实际下载物。
S4 用 PowerShell 跑 Playwright，桌面 1440×900 拍三款长名详情、收藏册、海报预览，手机 390×844 拍昭和票和海报下载入口。每个机位拍深浅两色，共 14 张。另打开三张导出票和高清海报，逐件核对水印、裁切与可读性。S5 报告逐图给路径和观察，列单测与导出验证结果。

每个绿灯里程碑提交，末尾附：
Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>
仅提交本单范围；锁文件只接受 pnpm 自动生成的本单依赖差异。保护根检出、其他树、Lab 与 raw，不删树或 node_modules。缺跨包契约写 Contract Requests。5 小时窗口近 95% 时在干净提交点写 PAUSED_QUOTA 和恢复步骤。完成后交回本地分支、最终 SHA 及 docs/dispatch/reports/p3-ticket-museum.md（READY_FOR_MERGE），由总控核验合入。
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

## R1 · 总控退回（候选 07d1f2f）

回原 Gemini 窗口、原分支 feat/p3-ticket-museum，工作树 `E:\Workteree\SENKIRO\p3-ticket-museum`。从已交付 HEAD 追加修复。原 ownedPaths、署名和报告规程继续适用。

1. **导出层硬水印。** `src/index.ts` 公开的 SVG/PNG 导出函数接收结构化对象中的任意 SVG 文本。`guard.ts` 的 inspectRenderedSvgSafety 以字符串包含和少量模式检查判定可导出，未证明可见水印由受控渲染器生成。把实际导出绑定到经校验的票/海报输入与固定模板，或仅接受库内生成且内容不可篡改的产物。两个出口都要有负例：来源未验证、内容改动、无可见水印的成品均不得导出。保留三套合法票和海报的实际下载与四码制校准。
2. **票面区域名。** TicketMuseum 用所选记录的区段公里总和以及用户所选运营商范围调用 city-zone；这不足以判定中心站营业公里和区外折返例外。京都/大阪/神户的项号应分别为第 4/5/6 号。仅在有合格路线证据时应用，证据不足回退实际站名。测试覆盖 200 km 边界、实际乘距与中心站判定不同、再入同区、未知或非有限输入，并提供可以核验的正例。报告中“新大阪到姬路 245 km”的夹具数值不能作为实线事实。[JR 旅客营业规则第 86 条](https://www.jreast.co.jp/ryokaku/02_hen/03_syo/02_setsu/13.html)
3. 更新本单报告，列修改与实跑回归，复跑三浏览器流程、14 张界面图及四件导出物。按原提交署名交回新的完整 SHA。
