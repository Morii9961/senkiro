# Wave 0 · 站内 3D 预览性能与全屏探索

对应问题 4、图 5。可从总控公布的首批工作树立即复现。约 20 FPS 为 Morii 试用观察，需记录同机实测值。建议使用擅长 Three.js 性能分析的工程模型。

**ownedPaths**　`packages/station-3d/**`、`apps/web/src/slots/adapters/station-explorer.tsx`、`apps/web/tests/mvpr-station3d/**`、本单报告。`shell`、`slots.tsx` 和路由由 Exit 挂载；如需共享属性在报告登记。

### S0 · 固定可重放的旋转与缩放场景

以梅田全楼层分层展开为主样本，对照京都、新宿；记录浏览器、GPU、硬件/SwiftShader、DPR、画布实际物理分辨率、主题、相机姿态与可见楼层。独立预览、正式主图旁侧预览分别测：初次打开、预热后连续旋转/缩放 10 秒、停止输入闲置 10 秒、楼层切换、关闭重开。每组至少三轮，记录帧间隔 p50/p95、交互帧数、draw calls、三角面数和初始化耗时。指标仅统计主动交互期间，静止按需渲染不能列作“低帧率”。以已发布版本同机同面积为对照。

### S1 · 定位耗时

观察 StationSceneController、几何/材质构建、标签布局、事件绑定和背后地图占用；用浏览器 Performance 与 Three.js renderer.info 提交排位和证据。仅修改最显著开销，可对重复小构件作批处理、静态标签按相机变化更新、复用材质或按需绘制。交互时地板、楼梯、闸口、线路、换乘指引、选中态及命中仍要准确；车站资料、拓扑与路线求解保持原语义。

### S2 · 为全屏浏览提供独立入口

入口明确叫“全屏探索车站”，另有退出按钮；浏览器支持时可用 Fullscreen API，限制或拒绝时保持可覆盖整个应用的站内视图。普通桌面预览、新宿 Lab C 操作思路（仅 git show）、手机横竖屏均要可进入、退出和重进。保留站点、楼层、相机与已选换乘路径；Esc 与触控退出后回到触发入口并恢复焦点，屏外地图不抢操作。明确哪些包内行为已经可用，哪些壳层深链/返回逻辑交 Exit。

### S3 · 性能与生命周期门槛

同机对照记录中位一轮与最差一轮。参考硬件 Chromium 桌面要求热态主动交互 p50 ≤25ms、p95 ≤40ms；软渲染单列实测并实证可切 2D。若参考机重现约 20 FPS，必须显示同场景 p95 改善。如阈值未达，报告明示耗时及剩余瓶颈。按同 DPR 比较，交付画面质量策略的触发条件。静止后不持续跑无效主循环；连续切楼层及开关全屏五次核对重复画布、监听器、renderer 与 GPU 资源变化，关闭后不再绘制。宿主挂载需变更时给 Exit 最小接口及对照用例。

### S4 · 交互与截图

桌面 1440×900 梅田侧栏初始、同镜位全屏、全楼层展开、单层及路径高亮；新宿全屏、京都 2D 回退。390×844 窄屏全屏与退出后恢复态。各机位拍浅/深双色。逐张检查标签、遮挡、图例、全屏按钮、键盘焦点与窄屏工具栏，深色下确认结构可辨。保存性能 trace 或摘要、前后数表和操作序列，与截图分别登记。

### S5 · 交付

在 PowerShell 运行 station-3d 的 check/typecheck/test/build、Web 受影响测试、Chromium 硬件与 SwiftShader 专项，列出实际样本、控制台与复拍路径。给 Exit 说明如何由 Atlas、Route 预填入口进入同一 explorer、退出如何恢复原视图。图像、trace 与临时构建放本树忽略目录。

## 独立窗口启动词（总控定稿）

```text
你负责 SENKIRO 本轮「梅田站内 3D 帧率与全屏」。在 E:\Workteree\SENKIRO\mvpr-station3d 打开独立窗口，分支 feat/mvpr-station3d。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线。
先在生产构建固定梅田、全楼层展开、镜头路径、DPR 和硬件，侧栏连续旋转 10 秒跑三轮，记帧耗时 p50/p95、draw calls 与 GPU；20 FPS 是 Morii 的观察值，请填自己的实测。找到瓶颈再优化。补独立的「全屏探索车站」和可见退出，Esc 后回原镜位、楼层、焦点；兼容 Route 预填与无 WebGL 的 2D。以同机同镜位时间和成对截图验收，区分硬件渲染与 SwiftShader。使用 Sol。
先读本树 docs/dispatch/mvp-revision/station3d.md 全文（含 ownedPaths、S0–S5 和各验收机位）、同目录 README.md、original.md、sources.md 与 docs/dispatch/HANDOFF_PROTOCOL.md。16 张原图在 E:\Workteree\SENKIRO-evidence\2026-12-04\originals。按派单在自己的写区实施，跨区依赖列明输入输出及反例交总控。复杂页面依 p1-s3-sol-round3-guide.md 与 p2-w2-exit-gate-brief.md，在 PowerShell 按派单逐机位实拍桌面/窄屏和深浅主题，打开每张记录观察；有问题保留原图、同机位复拍。
提交前核对实际差异；每次本地 commit 末尾加完整署名：
Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>
五小时额度近 95% 时停在干净提交点并写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/mvpr-station3d.md，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、已测与未测。合并和推送由总控负责。
```
