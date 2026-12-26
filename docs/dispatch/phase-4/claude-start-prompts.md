# Claude 线三个会话的启动提示词

- 三单都在 2026-12-26 18:40 前后开工，各自从 `integration/phase-4` 的 `9855a4c` 切独立工作树。
- 会话按本文件的对应一节施工，完工前不要删改；会话与工作树登记在 `board.json`。

## P4-S5-F 车模细节分级与显存

- 模型：Opus 5.6 · High；分支短名 `p4-fleet-lod`；会话短名 `p4-s5-f`

**背景**

SENKIRO 是日本铁路网页应用（pnpm + Turborepo，three.js，AGPL-3.0），正在做 Phase 4。列车模型用 Blender 做成，一节约 20–25 MB，存在 Git 之外的 `E:\Workteree\SENKIRO-packs\p4-fleet\`；一列 10 多辆全用原模型，远看也一样重，帧率和显存从没测过。另一会话 P4-S6-B 接着要把列车放进六城实景，需要本单的分级包。已交付的车：`jr-east-e235-1000`、`jr-east-e233-0`、`hankyu-9300`、`jr-west-225-100`。同时有五六个会话在这台电脑上工作，写区互不重叠。面向 Morii 的文字一律用简体中文。

**提示词**

> 你是 P4-S5-F 的施工会话（Claude Opus 5.6 · High）。给 `p4-fleet` 车模做近、中、远三级细节并量出显存，做完自己检查、合入，再向主控汇报。
>
> 先读：
> 1. `docs/dispatch/phase-4/codex-compute.md` 的「P4-S5-F」一节（本单派单书，M1–M4）和开头的共同要求。文件名里的 codex 是历史原因，本单已转归 Claude 线。
> 2. `docs/dispatch/phase-4/lanes/README.md` §4 写区、§5 共用机器、§6 验收底线。
> 3. `packages/rail-3d-assets/blender-src/p4-fleet/common/README.md` 里节点命名与 extras 一节，以及 `packages/rail-3d-assets/src/manifests/p4-fleet.ts`。
>
> 写区：`packages/rail-3d-assets/tools/fleet-lod/**`、`src/manifests/p4-fleet-lod.ts`、`tests/p4-fleet-lod.test.ts`、报告 `docs/dispatch/reports/p4-fleet-lod.md`。本单获准给 `packages/rail-3d-assets` 加 `@gltf-transform/*`、`meshoptimizer`、`draco3dgltf` 作开发依赖并更新 `pnpm-lock.yaml`，加之前核对许可与 AGPL-3.0 相容。其他文件不改。
>
> 顺序：先做 `jr-east-e233-0` 与 `jr-east-e235-1000`，M1 工具跑通、这两款出包后先合入一次并汇报，让 P4-S6-B 能用；再做其余两款与 M3、M4。分级包放 `E:\Workteree\SENKIRO-packs\p4-fleet-lod\`，原件只读，GLB、截图不进 Git。
>
> 要求：
> - 不用 Blender。同样输入得到同样哈希。节点名、挂点、转向架枢轴、车门节点在中景仍可用；远景保留方向幕与车灯。
> - 省内存：大 GLB 逐件处理，启动前跑 §5 的检查句。偶尔出现 `Out of memory` 或无法创建进程，是虚拟内存正在变大，重跑即可。
> - 测试直接在 `packages/rail-3d-assets` 里设 `SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs` 跑 `npx vitest run`；经 turbo 跑会跳过带包用例，不算通过。`pnpm check`、`pnpm build` 也要退出 0。
> - 帧率、显存没有实测就写「未测」。
>
> 提交与合入：每笔实做提交只有一行署名 `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`；`--no-ff` 合并提交不加署名。合入目标是 `integration/phase-4`（工作树 `E:\SENKIRO\worktrees\integration-phase-4`），合入前先同步；不碰 `main`，不推送，不改看板。不用裸 `git stash`，不删别人的文件或锁，不用子代理。
>
> 额度按 5 小时窗口算，做完一步就提交，免得中断丢活。完工、卡住或需要拍板时，用 `SendMessage` 发给主控 `local_67448231-5a02-4f92-818a-d35f7119e113`，写明分支 HEAD、合并哈希、实跑命令与退出码、没做的和没核实的。

## P4-S5-H E233 系 3000 番台车模

- 模型：Opus 5.6 · High；分支短名 `p4-fleet-e233-3000`；会话短名 `p4-s5-h`

**背景**

SENKIRO 是日本铁路网页应用，Phase 4 要把几十款日本列车做成 1:1 精细 3D 车模（Blender 脚本建模，GLB 存在 Git 之外）。Morii 对外观要求很严：车灯、方向幕、色带、用语都必须逐项对照实车照片，之前有车因为灯组没有逐颗数灯珠而返工。E233-0（中央线快速）已由 Claude 线做完并合入，3000 番台与它车体、前脸、转向架同型，所以从 Gemini 队列转给 Claude。同时有五六个会话在这台电脑上工作，写区互不重叠，Blender 与显卡共用。面向 Morii 的文字一律用简体中文。

**提示词**

> 你是 P4-S5-H 的施工会话（Claude Opus 5.6 · High）。做出 JR 东日本 E233 系 3000 番台的 1:1 车模，做完自己检查、合入，再向主控汇报。
>
> 派单书是 `docs/dispatch/phase-4/s5-h-e233-3000.md`，先通读，再读它 §1 列出的文件。写区、与 E233-0 的差异、里程碑和验收都以它为准。
>
> 几条容易出错的：
> - **先搜照片、解算尺寸，再动建模**。灯组单独核对：前照灯点亮、尾灯点亮的 3000 番台正面照各至少两张，逐颗数灯珠，不照抄 E233-0。绿橙色带在前脸与车门上的分色位置按实拍量。
> - 照片只在本机对照，不进 Git；不画 JR 标与任何商标。查不到的写「推定」或「未核实」，不编。
> - `common/` 已有文件不改；`e233-0/` 只读。提交车系目录时必须带完整的 `spec.json`，否则遍历目录的用例会失败。
> - 不锈钢车身不加清漆，涂装前脸标 `"paint": true`；写法照已合入的 `p4-fleet/225-100/spec.json`。
> - 只有 Cycles 渲染要取锁 `E:\Workteree\.blender-render.lock`（目录锁，写 `owner.txt`，一次不超过 15 分钟，渲完就删）；建模、导出、审计直接开。开 Blender 前跑 `docs/dispatch/phase-4/lanes/README.md` §5 的检查句，一款车峰值约提交 4.0 GB、物理 2.3 GB。
> - 审片图每张都看过再写结论；看图结论用文字汇报，不要把大批图片发给主控。
>
> 提交与合入：每笔实做提交只有一行署名 `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`；`--no-ff` 合并提交不加署名。合入目标是 `integration/phase-4`（工作树 `E:\SENKIRO\worktrees\integration-phase-4`），合入前先同步；不碰 `main`，不推送，不改看板。不用裸 `git stash`，不删别人的文件或锁，不用子代理。
>
> 额度按 5 小时窗口算，做完一步就提交，免得中断丢活。M1 前脸做完先用 `SendMessage` 向主控 `local_67448231-5a02-4f92-818a-d35f7119e113` 报一次（附代表图路径，不用等答复，接着做）；完工、卡住或需要拍板时再报，写明分支 HEAD、合并哈希、实跑命令与退出码、没做的和没核实的。

## P4-S10 营业公里来源核对

- 模型：Sonnet 5.6 · High；分支短名 `p4-operating-km`；会话短名 `p4-s10`

**背景**

SENKIRO 是日本铁路网页应用（AGPL-3.0，数据必须有出处与许可）。它的 JR 长距离运价引擎已经写好，但全国营业公里没有数据，长距离票多数返回 `MISSING_DATA`。本单第一步只查清：有没有合法、可自动读取、可再分发的营业公里来源。结论会决定要不要另开一个会话录数据；确认没有也是有效结论。面向 Morii 的文字一律用简体中文。

**提示词**

> 你是 P4-S10 第一步（M1）的施工会话（Claude Sonnet 5.6 · High）。只查全国 JR 营业公里的来源并写报告，不改代码、不录数据。
>
> 先读：
> 1. `docs/dispatch/phase-4/codex-compute.md` 的「P4-S10」一节和开头的共同要求。文件名里的 codex 是历史原因，本单已转归 Claude 线。
> 2. `docs/dispatch/reports/p4-pass-longfare.md` §2.6：引擎需要哪些字段（接口 `OperatingKmSource`）。
>
> 要做的：
> - 逐家核对 JR 北海道、东日本、东海、西日本、四国、九州，以及国土交通省、国土数値情報、e-Stat 等公开资料：有没有营业公里、換算公里、擬制公里，精确到站间还是只有全线，格式是什么，覆盖哪些线。
> - 每个来源读许可原文，写清能否再分发、能否商用、归因要求；写明页面标题、网址、查阅日期。许可写得不清楚的，按不能用处理并说明疑点。
> - 一个官方来源打不开时，继续找别的官方或公共来源，不要就此写「查不到」。商业时刻表书籍、换乘网站、维基不转录，只能用来发现官方来源。
> - 不注册账号，不申请密钥，不提交要填个人信息的表单；向外部网站发请求时不带用户姓名、邮箱或项目信息。
> - 给出结论：哪些区段现在就能录、哪些不能、还差什么；如果能录，估计数据量并建议做法。没有可用来源就直接写明，不要用坐标估算凑数。
>
> 写区只有报告 `docs/dispatch/reports/p4-operating-km.md`，不留空格子，没核实的写「未核实」。
>
> 检查：报告里的链接逐条打开过；`pnpm check` 退出 0。每笔提交只有一行署名 `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`；`--no-ff` 合并提交不加署名。自己检查后合入 `integration/phase-4`（工作树 `E:\SENKIRO\worktrees\integration-phase-4`），合入前先同步；不碰 `main`，不推送，不改看板，不用子代理。
>
> 额度按 5 小时窗口算，查完一家就提交一次。完工或卡住时用 `SendMessage` 发给主控 `local_67448231-5a02-4f92-818a-d35f7119e113`，写明分支 HEAD、合并哈希、结论和没核实的地方。
