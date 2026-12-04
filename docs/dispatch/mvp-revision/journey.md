# Wave 1 · Journey 乘车录入与往返

反馈 #9，图 11。承接 #3、#8、#11 的全页按钮与导航由 Exit 接线。前置为 facts 的线路、服务、车型关系台账；报价消费 Route 的同一计价入口。总控在放行时建树。

**用户走法**　输入线路或服务、输入上车和下车站、看路径与可用席别、确认记录。以关西机场线为验收场景，用户只需输入「関西空港」「日根野」，无需逐段打勾。环线两径、支线分岔和直通换社应展示经由站、运营商、段数供选择。手动往返生成去程和回程两张可复核的记录，各自允许修改日期、服务、席别与付款，再一次确认。纯录入、预览和查车型均无写入。

**ownedPaths**　`apps/web/src/features/journey/{JourneyWorkspace.tsx,ManualRideComposer.tsx,manual-segment-builder.ts,journey-messages.ts,journey.module.css}`，同目录以 `ride-entry-` 开头的新文件，`apps/web/tests/journey-vehicles/journey-flow.test.tsx`、`apps/web/tests/mvpr-journey/**`、`docs/dispatch/reports/mvpr-journey.md`。共享测试夹具只读。WebJourneyViews、session、壳、正式 URL、共享契约与 i18n 归 Exit。复用 `JourneyAccess` 和现有查询索引。向 facts/route/vehicles 读取各自发布的结果，版本未到时用显式注入和已标注夹具；跨包改动列 Contract Requests，写出字段、空值、旧记录兼容与实际调用点。

| 步骤 | 动作和验收证据 |
| --- | --- |
| S0 重现 | 从正式应用录制图 11 的操作步数、候选车型和落库载荷。在现有 10 项以上 journey-flow 用例旁建立受影响回归清单，记录正确的逆向段和幂等行为。 |
| S1 输入 | 三语可搜索的线路、上下车站与可选经由，支持键盘、触屏、重名站按公司/线路区分。无匹配、起终相同且无明确环线经由、不连续路径均给出可恢复选择。换端点重新计算方向和途经序列；核对回显站、经由、逐段方向与来源。 |
| S2 往返与支付 | 从端点推得正反方向。往返可独立复核两腿与日期，保留派生后各腿的用户修改；单程与独立二次乘车语义清楚。先显示引用日期、服务、席别和附加券的已核实报价。提供一键「按此金额记录」与可选实际支付覆盖；优惠、通票、未知及多腿无法分摊均可保存为空，明确输入 0 仍为 0。跨社合计不自动复制进每腿。 |
| S3 车型与持久化 | 先由日期、线路、服务和已证直通关系筛候选。同线快速/HARUKA 分开，跨社直通不以运营商简单一刀切。另设「搜索其他车型」输入框，选择目录 ID 后由用户确认；无结果保留未记录。有证据的推荐也不能自动确认。编辑旧记录保留原 ID 与原始事实。沿用 confirmRides 的整批回滚、原载荷安全重试和 synthetic 隔离。 |
| S4 实交互 | 必测：机场线两站正反与往返、环线歧义、同名车站、跨社、无报价、非候选手输、旧记录只改备注、写入失败保留输入、回执丢失重试、改动后新键。检查输入到回调再到真实 SQLite 的端点/方向/车型/金额；用两条成功记录验证区段去重和到访。 |
| S5 逐图交接 | 桌面 1440×900 拍起终联想、多路径选择、双腿复核、附加券与付款四景；手机 390×844 拍日文输入候选、手动查车型、失败后保留输入三景。每景浅/深各一张，共 14 张；实看软键盘可达性或注明模拟限制，查焦点、长站名、横溢、错误及单手确认。交给 Exit 深链、回调签名、三语文案和真实记录样例。 |

## 独立窗口启动词（总控定稿）

```text
你负责 SENKIRO 本轮「从上下车站录入乘车」。在 E:\Workteree\SENKIRO\mvpr-journey 打开独立窗口，分支 feat/mvpr-journey。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线。
按图11先实录一次関西空港至日根野，记录旧操作步数。改为搜索线路/服务及上下车站，自动推导段序与方向，多径让乘客选经由；往返生成两条可分别改日期与席别、一次确认的记录。关空快速与 HARUKA 的可选车型按日期和服务筛选，另设主动搜索目录车型。展示 Route 的报价，用户确认后才记实付；通票、0、未知和多腿分别举例。保住已有记录、草稿、重试幂等和实访口径。
先读本树 docs/dispatch/mvp-revision/journey.md 全文（含 ownedPaths、S0–S5 和各验收机位）、同目录 README.md、original.md、sources.md 与 docs/dispatch/HANDOFF_PROTOCOL.md。16 张原图在 E:\Workteree\SENKIRO-evidence\2026-12-04\originals。按派单在自己的写区实施，跨区依赖列明输入输出及反例交总控。复杂页面依 p1-s3-sol-round3-guide.md 与 p2-w2-exit-gate-brief.md，在 PowerShell 按派单逐机位实拍桌面/窄屏和深浅主题，打开每张记录观察；有问题保留原图、同机位复拍。
提交前核对实际差异；每次本地 commit 末尾加完整署名：
Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>
五小时额度近 95% 时停在干净提交点并写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/mvpr-journey.md，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、已测与未测。合并和推送由总控负责。
```
