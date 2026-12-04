# Wave 1 · Vehicles 六系车型首页与详情

对应反馈 #12、#13。使用 Wave 0 references 的照片许可与可查车型资料；与 Journey 只共享现有车型目录 ID。

**ownedPaths**　`packages/rolling-stock/**`、`apps/web/src/features/vehicles/**`、`apps/web/tests/journey-vehicles/vehicles-catalog.test.tsx`、`apps/web/tests/mvpr-vehicles/**`、`docs/dispatch/reports/mvpr-vehicles.md`。以本单包内或车型目录自有资源入口承载素材；共享公共路径与正式路由向 Exit 登记 Contract Request。

| 步骤 | 动作和验收证据 |
| --- | --- |
| S0 基线 | 核对 catalog.ts 的六个 featured 目录项和当前首页、加载与模型视角。以现有目录 ID 记录 JR 西日本 223、225、281，京阪 8000、近铁 80000、N700S。 |
| S1 首页 | 首页明确展示六系模型，标题与对应模型一致。避免同时占用六个持续渲染的 WebGL 场景；用模型生成图或按需加载，核查首屏和手机滚动，不支持 WebGL 时仍可选车型。 |
| S2 详情图与许可 | 详情显示与车型、番台及涂装匹配的已许可实拍、署名、来源和许可证。逐张核对 references 记录的再分发、改图与署名条件；证据不足时保留明确的无实拍状态，专业资料照片可作为仅外链参考。区分模型与实拍的图像说明。按 references 主表优先复用适用的官方素材，登记原作者/运营商、许可及署名；权限或主题适配不满足时选许可允许的替代资源或无图状态。深浅主题均验证原标识和署名可辨。 |
| S3 特征比例 | 对照工程尺寸或可核实的侧面及前脸参考，修正车头、鼻锥、车窗/门、车顶件、转向架位置及车身长宽高比例中最容易混淆的差异。每系列依据、可确认范围和近似项目；在同视角截图上保留差异点。 |
| S4 交互回归 | 桌面/手机可从首页进入详情、切车、旋转、返回原位置；检查连续切换后的画布和资源释放、关闭不再绘制、浅深主题、键盘、SwiftShader 或 WebGL 不可用回退。运行车型包与 Web 相关检查。 |
| S5 逐图交接 | 1440×900 拍首页和六系各同机位详情，390×844 拍首页、一个详情及回退，所有机位深浅成对。逐张核对模型切换、比例、图像署名、返回焦点与横溢，失败同机位复拍。向 Exit 交付挂载、车型深链与实际许可清单。 |

## 独立窗口启动词（总控定稿）

```text
你负责 SENKIRO 本轮「让六种车在图鉴首页就能辨认」。在 E:\Workteree\SENKIRO\mvpr-vehicles 打开独立窗口，分支 feat/mvpr-vehicles。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线。
以图16为基线。先为六系各做判别表，记头型、驾驶窗、灯、色带、门窗与车身比例，223/225 要有一对明显差异。首页先展示各系模型的轻量预览，可用同模型预渲染缩略图；进详情再启动可交互 3D，附匹配番台和涂装的真实照片、出处及署名。保留无 WebGL 回退、GLB 缓存与释放。浏览全图鉴不写实乘，关联具体记录才写入。
先读本树 docs/dispatch/mvp-revision/vehicles.md 全文（含 ownedPaths、S0–S5 和各验收机位）、同目录 README.md、original.md、sources.md 与 docs/dispatch/HANDOFF_PROTOCOL.md。16 张原图在 E:\Workteree\SENKIRO-evidence\2026-12-04\originals。按派单在自己的写区实施，跨区依赖列明输入输出及反例交总控。复杂页面依 p1-s3-sol-round3-guide.md 与 p2-w2-exit-gate-brief.md，在 PowerShell 按派单逐机位实拍桌面/窄屏和深浅主题，打开每张记录观察；有问题保留原图、同机位复拍。
提交前核对实际差异；每次本地 commit 末尾加完整署名：
Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>
五小时额度近 95% 时停在干净提交点并写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/mvpr-vehicles.md，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、已测与未测。合并和推送由总控负责。
```
