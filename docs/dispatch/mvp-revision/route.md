# Wave 1 · Route 地图选站与可核实票价

对应反馈 #7、#13，承接 #3 的票价查询入口。按 Wave 0 放行点开工。

**ownedPaths**　`apps/web/src/features/route/**`、`apps/web/src/features/tickets-calc/**`、`apps/web/src/workers/route.worker.ts`、`packages/{route-engine,fare-engine}/**`、`packages/data-kansai/src/kansai/route-{services,frequencies,sources}.ts`、`apps/web/tests/route-*.test.*`、`apps/web/tests/mvpr-route/**`、`docs/dispatch/reports/mvpr-route.md`。地图命中归 Map，正式壳和 URL 归 Exit。共享契约及数据请求写入 Contract Requests，列出字段、类型、空值和调用者。

| 步骤 | 动作和验收证据 |
| --- | --- |
| S0 重现 | 在正式 Route 复现选站折返和按下展开后界面无反馈。记录焦点、滚动位置、规划请求和明细布局。梳理票价引擎来源、时效和覆盖边界。 |
| S1 选站 | 起点和终点均有明确的「从地图选站」动作。地图单击站或复合体可明确选择起点/终点；复合体有多个网络站时先消歧。选中、取消和 Esc 能恢复输入项、焦点、未提交表单和已选条件；重复点选、交换起终和迟到结果须有回归。给 Map/Exit 交付选择模式、确认与取消回调。站名、站号与线路标复用 facts 的规范值和 references 中允许发布的官方素材，保留必要署名；缺授权或缺图时使用可读文字或自有通用图标，深浅主题都实测。 |
| S2 展开 | 候选方案保留明确展开状态、可见的详情定位及键盘可达焦点顺序。验证按钮确实露出区段、换乘与计价条目，收起后焦点有归处。异步加载和计算失败均在所选方案内反馈。 |
| S3 分解 | 同源展示基础运价、适用的自由席/指定席特急附加券、Green 和 Gran Class 费用与合计，注明服务、日期、付款方式与官方依据。有据席别才出现；仅有已算分项时说明缺项，绝不输出估算金额。IC/纸票同价合为一条并标明方式，异价分别报价。覆盖普通、同价、异价、附加券、跨社、规则不支持及有效期边界。 |
| S4 接口与回归 | 正式 Route 与迁入的独立票价查询复用同一受支持计价能力，向 Journey/Museum 发布可追溯的报价与券种语义。跑相关引擎与 Web 定向测试、类型检查和浏览器实际交互，保留无报价、资料不足与旧链接输入恢复的证据。 |
| S5 逐图交接 | 桌面 1440×900 拍地图选端点、展开前后、同价合并、异价双报、附加券；手机 390×844 拍选站、展开及无报价。机位深浅成对，逐张打开核对焦点、遮挡、横溢、金额与标签，失败同机位复拍。给 Exit 交付正式挂载和旧查询参数输入样例。 |

## 独立窗口启动词（总控定稿）

```text
你负责 SENKIRO 本轮「从地图选两端与展开票价」。在 E:\Workteree\SENKIRO\mvpr-route 打开独立窗口，分支 feat/mvpr-route。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线。
先按图10在普通窗口用鼠标、键盘复现「展开详情」；记录哪个方案、展开后内容在哪里、焦点落在哪里。随后打通选起点/终点、取消和换端点；Map 负责返回候选，本单消费精确 ID。比较 IC/纸票的适用性与报价：同价简写、异价可选、未知不报总价。用有来源的普通/自由席/指定席/Green 等样例列基本运价、已含附加费、另付费用；Gran Class 仅在对应列车确实提供时出现。对合并计价与重复加价分别留反例，把同一报价入口交 Journey。
先读本树 docs/dispatch/mvp-revision/route.md 全文（含 ownedPaths、S0–S5 和各验收机位）、同目录 README.md、original.md、sources.md 与 docs/dispatch/HANDOFF_PROTOCOL.md。16 张原图在 E:\Workteree\SENKIRO-evidence\2026-12-04\originals。按派单在自己的写区实施，跨区依赖列明输入输出及反例交总控。复杂页面依 p1-s3-sol-round3-guide.md 与 p2-w2-exit-gate-brief.md，在 PowerShell 按派单逐机位实拍桌面/窄屏和深浅主题，打开每张记录观察；有问题保留原图、同机位复拍。
提交前核对实际差异；每次本地 commit 末尾加完整署名：
Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>
五小时额度近 95% 时停在干净提交点并写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/mvpr-route.md，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、已测与未测。合并和推送由总控负责。
```
