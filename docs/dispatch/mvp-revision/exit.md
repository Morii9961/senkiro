# Wave 2 · 正式导航接线与已发布入口回归

对应反馈 #3、#8、#11、#13，接收 Wave 0/1 已合入单元。以总控公布的 Wave 2 放行 SHA 开工，先核对各报告和未结 Contract Requests。

**ownedPaths**　`apps/web/src/app/**`、`apps/web/src/shell/**`、`apps/web/src/modules/**`、`apps/web/src/slots/{slots.tsx,registry.ts}`、`apps/web/src/i18n/**`、`apps/web/src/features/journey/{WebJourneyViews.tsx,WebJourneyStorage.tsx,web-journey-session.ts,web-journey-state.ts}`、`apps/web/src/features/atlas/journey/**`、`apps/web/tests/e2e/**`、`apps/web/tests/mvpr-exit/**`、`docs/dispatch/reports/mvpr-exit.md`。其他单元的业务改动及共享契约/SQLite 必须经总控确认写区和契约，完成旧数据面向的回归。

| 步骤 | 动作和验收证据 |
| --- | --- |
| S0 清点 | 从 router/search、现有模块和 Gate 3 建立当前与目标页面、URL 参数、浏览器前进/后退对照表。旧票价、票册、步入 3D、个人足迹与车型深链均从实测 URL 取样。 |
| S1 信息架构 | 票价查询归 Route，票册和个人足迹归 Journey；Route、Journey 的录入、收藏与足迹以整页承载，常驻 Atlas 底图不挂载、不抢输入、不在后面绘制。地图选起终、足迹主动打开地图与站内 3D 明确作为按需视图。三语导航、页面标题、暗色、窄屏、焦点和返回位置一并验收。 |
| S2 URL 与接线 | 接 route/map 选站回调、Journey 报价与确认、Museum 票册、Vehicles 详情和 3D 全屏；旧 URL 可直达新语义页面并保留有效参数，旧别名、失效记录、刷新、前进/后退、关闭按需地图及 Esc 均实测。保留日期、区域、主题、语言和用户未提交选择。 |
| S3 数据闭环 | 用正式 Web 入口完成路线/报价→录入往返→重启恢复→个人足迹/票册→纪念票与海报下载，复测原 ID、旧票、空金额、错误回执安全重试、备份恢复与本地资料隔离。保留真实 SQLite/OPFS 实测与禁用 WebGL、存储失败的边界记录。 |
| S4 四配置 | 沿用 Gate 3 的 Chromium、Chromium SwiftShader、Firefox、WebKit 项目。各配置跑实际可支持的桌面与手机视口闭环，记录专属功能回退或失败。跑受影响包检查、Web 生产构建及正式端口交互；区分旧基线和本次 SHA 证据。 |
| S5 逐图放行 | 1440×900 与 390×844，各取 Route 全页、起终地图与返回、Journey 录入、足迹、票册、车型详情、3D 或 2D 回退；每机位浅深成对。逐张核查全页底图缺席、内容遮挡、键盘焦点、源注、横溢、布局及宽窄返回行为。对照 references 主表抽查 Route、Atlas、Journey、Vehicles 各入口的官方素材复用、署名、许可适用、失效后的替代和深浅主题可辨性。失败保留原图并同机位复拍，逐浏览器记录实际命令与未测边界。 |

## 独立窗口启动词（总控定稿）

```text
你负责 SENKIRO 本轮「整合导航与全页体验」。在 E:\Workteree\SENKIRO\mvpr-exit 打开独立窗口，分支 feat/mvpr-exit。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线。
先对上游各报告列清可挂载入口。正式导航定为 Atlas 探索、Route 规划和票价、Journey 记录/足迹/收藏。用户在站详情只见有上下文的动作；查看足迹、收藏、记录和车型详情进入可独立使用的全页，返回时保留地图与输入状态。旧 /tickets 深链分流到相应功能，旧票与 v1 备份逐项恢复；接上 Map 双端点与 Route/Journey 的共同报价。逐条从正式页面复现 Morii 的 13 条反馈，做四配置回归、原图同机位对照、GPU 帧耗时复核及资产许可查验，给总控 13 行验收判定。
先读本树 docs/dispatch/mvp-revision/exit.md 全文（含 ownedPaths、S0–S5 和各验收机位）、同目录 README.md、original.md、sources.md 与 docs/dispatch/HANDOFF_PROTOCOL.md。16 张原图在 E:\Workteree\SENKIRO-evidence\2026-12-04\originals。按派单在自己的写区实施，跨区依赖列明输入输出及反例交总控。复杂页面依 p1-s3-sol-round3-guide.md 与 p2-w2-exit-gate-brief.md，在 PowerShell 按派单逐机位实拍桌面/窄屏和深浅主题，打开每张记录观察；有问题保留原图、同机位复拍。
提交前核对实际差异；每次本地 commit 末尾加完整署名：
Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>
五小时额度近 95% 时停在干净提交点并写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/mvpr-exit.md，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、已测与未测。合并和推送由总控负责。
```
