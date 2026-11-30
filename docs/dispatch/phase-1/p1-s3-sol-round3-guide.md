# `P1-S3` 第三轮返工指南（京都站 3D / 2D 与三站视觉统一）

> **日期**：2026-11-29
> **编写**：P1-S3 返工指导专员（Claude，只写文档）。依据：对第二轮交付的亲自审查（30 张交付截图逐张查看，加实机预览）、OpenAI 官方资料、Lab B 与 Lab C 的代码和实拍，以及用户的两项拍板。
> **执行者**：Codex 上的 GPT-6.2 Sol。分支 `feat/p1-station-kyoto`，工作树 `E:\Workteree\SENKIRO\p1-station-kyoto`。
> **审查对象**：`f2511dc`（第二轮最终提交，自报 `READY_FOR_MERGE`，用户评价「惨不忍睹」，主控不合并）。
> **风格定稿**：[docs/design/station-style-v1.md](../../design/station-style-v1.md)。所有视觉数值以它为准；摘要见 [02-phase1-atlas-spec.md §6](../../02-phase1-atlas-spec.md#6-枢纽室内-3d2d-统一建筑与导视视觉规范lab-b--lab-c--senkiroui-kit-定案)。
> **取代**：[p1-s3-sol-master-guide.md](./p1-s3-sol-master-guide.md)（第二轮手册，仅保留作历史）。
> **`ownedPaths`（不变）**：`packages/data-stations/**`、`packages/station-3d/**`、`packages/local-db/**`、`packages/fare-engine/**`、`docs/dispatch/reports/p1-s3-station-kyoto.md`。

---

## 0. 给用户直接粘贴给 Sol 的启动提示词

> 主控把本指南合入 `integration/phase-1` 之后再粘贴。建议在 Codex 中把推理强度设为 **High** 或 **Extra High**（依据见 §3）。

````markdown
你在 SENKIRO 仓库的工作树 E:\Workteree\SENKIRO\p1-station-kyoto（分支 feat/p1-station-kyoto）里继续 P1-S3。这是第三轮返工。第二轮（f2511dc）的数据与室内寻路大体可用，但用户实机查看后判定 3D、2D 画面和界面不合格，主控不会合并。

第一步，同步集成线：

    git status --short
    git fetch origin
    git merge origin/integration/phase-1 --no-edit
    pnpm install --offline --frozen-lockfile

- 如果 git status 不干净，先停下，在报告里说明有哪些未提交改动。
- 集成线已合入 P1-S1、P1-S2、契约 §7.2 和本轮指南。
- 合并冲突：ownedPaths 以外的文件一律取 origin 版本；ownedPaths 以内出现冲突就停下，按 BLOCKED 写报告。

第二步，完整读完以下三份文件再动手：
1. docs/dispatch/phase-1/p1-s3-sol-round3-guide.md：第三轮指南，就是你的任务书。§1–§2 讲第二轮为什么不合格，§6 是十个步骤 R0–R9，§7 是截图验收门槛。
2. docs/design/station-style-v1.md：风格定稿。所有颜色、尺寸、相机、标签、界面数值以它为准。
3. docs/02-phase1-atlas-spec.md §6：定稿摘要。

目标：京都、梅田、新宿三站的 3D、2D 与界面达到风格定稿。每一步都用提交入库的截图工装同机位拍改前、改后；指标 M1–M13 全部通过；每张截图都与 Lab 参考图逐张对照。

做法：
- 按 R0 → R9 的顺序做，每一步绿灯后提交一次。每一步都写明了：要改的文件和函数、要参考的 Lab 源文件路径（只用 git show 读，不切分支）、具体数值、验收标准和必拍截图。
- 视觉以参考图为准。比较的是做出来的画面和参考截图，而不只是「能构建、测试通过」。一张图不对，就修好后同机位重拍。
- 不要停在分析或计划上。只有四种情况可以停：真的被卡住、需要用户决定、要做不可逆操作、额度接近 95%。其余时候一直做到 R9 完成。遇到小的不确定，做一个合理、可回退的假设，写进报告的「假设与取舍」，然后继续。
- 计划里的每一项最后都要落到「完成」「受阻（附问题）」或「取消（附理由）」之一，不留「进行中」。

边界：
- 只改 packages/data-stations/**、packages/station-3d/**、packages/local-db/**、packages/fare-engine/** 和 docs/dispatch/reports/p1-s3-station-kyoto.md。
- 不改 apps/web/**、根 package.json、pnpm-lock.yaml，不新增任何依赖。截图只放在 git 忽略的 artifacts/。
- 不编造铁路事实，未核实的写 null。官方构内图只用来核对事实，不描图、不复制。
- 每次提交的说明末尾带：
  Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>
- 额度接近 95% 时：把手上这一小步做到绿灯，或回退到上一个绿灯提交；在报告里写 Status: PAUSED_QUOTA 和恢复指令，提交后停下。不交半成品。

完成标准：R9 的全部条件满足，报告写 Status: READY_FOR_MERGE。你的最终答复要能单独读懂：分支名、每一步的提交 SHA、实际运行的命令与数字、指标表，以及没做到的事。
````

---

## 1. 第二轮为什么不合格（审查结论与证据）

### 1.1 审查范围与方法

- 30 张交付截图（`E:\Workteree\SENKIRO\p1-station-kyoto\artifacts\p1-s3-shots\*.png`）逐张查看，并读了 `visual-metrics.json`。
- 实机预览 `http://127.0.0.1:27531/{kyoto,umeda,shinjuku}/` 在线可用。我用内置浏览器，加只读 Playwright（1440 × 900，真实 GPU）补拍了深色、浅色、低角度、旋转、分层展开、放大、单层、选中、路线、2D 与 820 px 窄宽度。补拍图在 `E:\Workteree\SENKIRO\p1-s3-guide-r3-7e11d1\artifacts\style-refs\sol-r2-live\`。
- 代码只通过 `git show f2511dc:<path>` 和 `git diff e38d4a5...feat/p1-station-kyoto` 阅读，没有切分支，也没有改 Sol 的工作树。
- **本次没有审查京都数据中铁路事实的正确性**，只审查了呈现与验收方式。

### 1.2 应当保留的部分（本轮不要重做）

- 京都数据包的模块拆分、130 个地点、194 条连接、三语唯一命名、同层零重叠、552/552 双模式可达、来源记录与 `unconfirmed.ts`。
- `buildRoutePoints()` 沿共用边中点走、不穿墙的折线逻辑，以及对应的测试。
- 墙体开口算法（`planGeometry.ts` 的 `deckWalls()`、`openingsFor()`）：保留算法，只改尺寸。
- 2D 分栏算法（`plan2d/layout.ts`），以及来源弹窗（遮罩、不透明背景、`Esc` 关闭）。
- `local-db` OPFS 降级原因、`fare-engine` 的 fail-closed、受控楼层修复，以及相应测试。

### 1.3 问题清单

| # | 现象 | 证据（截图或实拍） | 代码根因 | 对应步骤 |
| --- | --- | --- | --- | --- |
| 1 | **五层压成一张薄饼**：稍微压低视角，整站就是一块薄板，楼层分不清 | 实拍 `r2-kyoto-zh-dark-low-angle.png`、`r2-kyoto-zh-dark-low-angle-rotated.png`；交付图 `kyoto-dark-3d-overview.png` 也看不出任何上下层 | `scene/camera.ts` 的 `VIEW = (0.45, 1.17, 1)`，仰角约 47°；层高 4 单位，对 111 单位宽的平面只占 3.6%。两个 Lab 都是 27–28° | R2 |
| 2 | **「分层展开」几乎无效，而且会重置镜头** | `kyoto-dark-3d-exploded.png` 与 `kyoto-dark-3d-overview.png` 几乎一样；实拍中低角度点「分层展开」后，镜头被拉回默认视角（`r2-kyoto-zh-dark-low-angle-exploded.png`） | `shape.ts` 的 `EXPLODE_GAP = 5` 在 47° 下被 1F 遮住；`StationSceneController.setExploded()` 与 `setActiveLevel()` 都会调用 `resetView()` | R2 |
| 3 | **深色主题下模型发黑，与背景糊成一片** | `kyoto-dark-3d-overview.png`、`umeda-dark-3d-overview.png`、`shinjuku-dark-3d-overview.png` | `theme.ts` 深色材质：`unpaid #383f4a`、`platform #434d59`、JR 东海 `#61584c` 等。这正是旧 §6 规定的数值。Lab B、Lab C 深色主题下模型仍是浅色（`lab-b/b-dark-home.png`、`lab-c/c-dark-overview.png`） | R3 |
| 4 | **模型偏小**：梅田、新宿只占画面中间一小块，旋转后不重新取景 | `visual-metrics.json`：新宿宽占比 41.5%、梅田 58.2%、京都 67.3%；实拍 `r2-umeda-light-low-angle.png`、`r2-shinjuku-light-low-angle.png` | `fitStationCamera()` 的 `SCREEN_WIDTH = 0.71`；旧 §6 要求「65–75%」 | R2 |
| 5 | **单层视图被灰色幽灵板盖住** | 实拍 `r2-kyoto-zh-dark-3d-3F.png`、`-2F.png`、`-B1F.png`；交付图 `umeda-dark-3d-1f-cutaway.png`、`kyoto-dark-3d-route-focused.png` | `ghost` 材质 `opacity 0.16, depthWrite false`，整块楼板都画；旧 §6 与第二轮提示词都明确要求「opacity: 0.16 幽灵轮廓」。用户在新宿项目里否决过半透明大面片（`transit-station-3d/references/scene-3d.md` §3） | R4 |
| 6 | **材质单一、没有描边，体块边界不清** | 各 3D 截图；对比 `lab-c/c-light-overview.png` | `materials.ts` 只有一种地板接缝着色；没有边线 | R3 |
| 7 | **选中时整条站台涂成纯琥珀色** | 实拍 `r2-kyoto-zh-dark-select.png` | `paint()` 直接用 `palette.selection` 替换实例颜色 | R5 |
| 8 | **首屏就是一面标签墙**：京都首屏 24 个标签；放大后约 60 个，几乎盖满模型；新宿 1F 有 34 个「Stairs」「Escalator」「Elevator A」之类的泛称 | `kyoto-dark-3d-overview.png`；实拍 `r2-kyoto-zh-dark-zoomed.png`；`shinjuku-dark-3d-1f-cutaway.png` | `labels.ts` 按绝对「像素/单位」分级（`MID = 3.25`、`NEAR = 8.6`）。京都尺度小，首屏就进入中景。Lab B 按相对首屏的缩放倍数分级（`config.ts`） | R6 |
| 9 | **名称不像给乘客看的**：「JR在来线 0 番站台」「JR conventional tracks 4-5」「Track 34 alighting platform」；英文界面里出现「中2F」 | `kyoto-dark-3d-overview.png`；实拍 `r2-kyoto-zh-dark-overview.png`；`umeda-dark-3d-overview.png` | 数据名称没有统一模板；楼层按钮直接用 `label` | R1、R8 |
| 10 | **全部楼层下的路线是一团平面折线**，看不出上下楼；逐步聚焦时斜线穿出站台，背景压着深色幽灵板 | `kyoto-dark-3d-route-stepfree.png`、`kyoto-dark-3d-route-focused.png` | 问题 1、5 的连锁后果；路线没有描边和箭头 | R2、R5 |
| 11 | **2D 设施符号是字母** `S / E / L / SE / SL / SEL`，没有图例 | `kyoto-dark-2d-1f.png`、`shinjuku-dark-2d-b1f.png` | `StationPlan2D.tsx` 的 `GLYPHS = { stairs: 'S', escalator: 'E', elevator: 'L' }`；第二轮提示词就写着「竖向符号（S/E/L）」 | R7 |
| 12 | **2D 地名大面积截断**：「Karasuma cent…」「Hachijo Wes…」「Cent…」「Saku…」「Nort…」「Whity Um…」 | `kyoto-dark-2d-1f.png`、`umeda-dark-2d-1f.png`、`umeda-light-2d-b1f.png` | 放不下就加省略号 | R7 |
| 13 | **新宿 2D**：1F 只有 1–2、3–4、5–6 番有标签，其余 JR 站台（7–16 番）和底部的小田急站台都没有标签；同一层出现两张同名「Seibu-Shinjuku Station」卡片；B1F 面板标题是 4 行、9 个站名 | `shinjuku-dark-2d-1f.png`、`shinjuku-dark-2d-b1f.png` | 标题规则只做了去重拼接 | R7 |
| 14 | **2D 页脚混入调试串**：「· Passage · Karasuma Line island platform → …」「· 未知」 | `kyoto-dark-2d-1f.png`；实拍 `r2-kyoto-zh-dark-2d-2F.png` | 页脚拼接了当前步骤文字 | R7 |
| 15 | **梅田 2D**：路线端点和电梯标记悬在所有区域之外；B1F 卡片里是一堆孤立小方块 | `umeda-dark-2d-1f.png`（右侧悬空的 `L`）、`umeda-dark-2d-b1f.png` | 竖向设施钳制只对部分标记生效 | R7 |
| 16 | **起终点下拉框有 128 项平铺**，混有「在来线 0 番西桥梯道 · 下端」之类的梯道端点 | 实拍时读取京都页面 `<select>` 的选项：共 128 项（不含占位项）；前 40 项中有 23 项是「…梯道 · 下端 / 上端」 | 下拉框把所有 `place` 都列出，包括 `landing` | R8 |
| 17 | **控件过响**：楼层按钮是整颗朱红药丸；无台阶模式用复选框；官方链接 12 条平铺占满侧栏 | 各截图右栏与工具条 | `StationExplorer.module.css`；旧 §6 要求「高对比朱红」 | R8 |
| 18 | **从没在真实嵌入宽度下验证过** | 所有交付图都是 1440 px 独立页 | Web 中 `<StationExplorer />` 嵌在 `HubPanel` 抽屉里，宽度 `min(56rem, …)` 或 `min(32rem, …)`，也就是 896 或 512 px（`apps/web/src/shell/HubPanel.module.css`） | R0、R8 |

## 2. 为什么测试全绿，画面却很差

### 2.1 第二轮基本是照章执行的

把第二轮提示词与交付结果对照：130 个地点（要求 95–130）；111 × 76 示意单位（要求约 112 × 76）；层高 −8 … 8；幽灵楼板 0.16；绘制调用 3–5 次（要求 ≤ 6）；京都占画布 67%（要求 65–75%）；闸内色低饱和；矮墙 0.85；`S/E/L` 符号；朱红按下态。这些都做到了，画面还是不合格。**主因在规范和提示词本身**：它们规定了会把画面做坏的数值，却从没规定「好」应该是什么样子。

| 第二轮的要求 | 后果 | 第三轮改为 |
| --- | --- | --- |
| 深色背景对齐 `#181c22`，加 §6 v1 的深灰模型材质 | 模型和背景糊成一片 | 模型材质两种主题相同，只换桌面（`#262b33`）和灯 |
| 透视取景，占画布 65–75%；没有规定俯角 | Sol 自选约 47°，楼层压成薄饼；梅田、新宿偏小 | 正交轴测（用户拍板），仰角 27.7°，占比 80–92% |
| 单层视图其余楼层用 `opacity: 0.16` | 灰雾盖住当前层 | 隐藏，或只留极淡轮廓（填充 α ≤ 0.06） |
| 闸内色饱和度 ≤ 22% | 各社分不出来 | 粉彩，同站两两 ΔE ≥ 12 |
| 绘制调用 ≤ 6 次 | 为了合批砍掉了描边和接地阴影 | ≤ 12 次 |
| 矮墙 0.85 | 轴测下挡住地面 | 0.6 |
| 竖向符号 `S/E/L` | 字母谜语 | 图形符号加图例 |
| 地点 95–130、连接 160–220 的数量目标 | 梯道端点也算地点，混进了起终点下拉框 | 本轮不设数量目标 |
| `[aria-pressed]` 用朱红 | 工具条过响 | 墨色反白；朱红只给路线和焦点环 |
| 「亲自读取检视每一张截图」 | 自报看过，问题照旧 | 指标自动计算，与参考图逐张并排对照，主控用同一工装复跑 |
| 「清理任何临时未跟踪脚本」 | 预览页（`/__p1_s3_preview.js`）和截图脚本都没入库，主控无法复现 | 预览与截图工装提交到 `packages/station-3d/` |
| 大量「严禁」「禁止敷衍」，却没有目标画面 | 模型按常见做法补全，结果泛泛 | 给出参考图、数值和对照方法（§3 官方资料第 4 条） |

### 2.2 测试测的是结构，不是画面

- `tests/architecture.test.ts` 甚至断言「存在 `layer === 'ghost' && role === 'deck'` 的实例」，等于把幽灵楼板写成了必须项。
- `tests/kyoto-render.test.tsx` 只断言 `instanced.count > 0`、背景色等于调色板。
- `visual-metrics.json` 只检查：标签之间是否重叠、是否被裁切、面板数、标题是否存在、北针是否存在、弹窗背景和溢出。占比算了，但没有门槛，所以新宿 41.5% 也算通过。
- 没有低角度、放大、旋转后、嵌入宽度下的截图，也没有任何参考图对照。
- 第二轮没有运行 `pnpm test:e2e`（报告 §3 自述）。

## 3. 本指南的写法依据：OpenAI 官方资料（查到了什么，没查到什么）

### 3.1 查到的官方资料

| 资料 | 地址 | 读取深度 | 与本任务相关的要点（转述） |
| --- | --- | --- | --- |
| GPT-6.2 最新模型指南（Astra 与 Sol 共用一页） | https://developers.openai.com/api/docs/guides/latest-model/gpt-6.2-astra（`?model=gpt-6.2-astra` 与 `/api/docs/guides/prompt-guidance` 返回同一正文） | 全文，约 1.5 万字符 | 最苛刻的任务用 Astra，Sol 用于「以更低成本做复杂工作」。这一代模型默认更简洁直接；意图不清时可能提出下一步后等待确认。给出了「任务完成」提示：任务未完成时不要结束本轮；只在范围变化、确实受阻、需要用户决定或破坏性操作前停下；做合理、可回退的假设并说明；结束前核对是否覆盖了请求的每一部分。更高推理强度有助于坚持做完最后的检查。最终答复要能单独读懂。页面没有 Sol 专属的默认行为说明，也没有关于全大写、强调语气的建议 |
| Codex 最佳实践 | https://developers.openai.com/codex/learn/best-practices（308 跳转到 https://learn.chatgpt.com/guides/best-practices） | 部分：前约 4 万字符逐字读到，其余只拿到摘要 | 任务描述含目标、上下文、约束，以及摘要所称的「完成条件」；复杂任务先计划；用工作树隔离并行任务；验证要跑测试、lint、类型检查并审查差异。摘要还提到：长时间、重推理的代理任务用 Extra High；跨多个包的改动可选 Astra。**这几条只读到摘要，原文未核实** |
| Codex AGENTS.md 指南 | https://developers.openai.com/codex/guides/agents-md（跳转到 https://learn.chatgpt.com/docs/agent-configuration/agents-md） | 全文 | Codex 开工前读 AGENTS.md；写明构建、测试命令和约定；越靠近工作目录的文件优先 |
| Codex 前端设计用例 | https://developers.openai.com/codex/use-cases/frontend-designs（跳转到 https://learn.chatgpt.com/use-cases/frontend-designs） | 全文 | 把截图当作视觉目标，但要换成仓库已有的组件和令牌来实现；模型容易落回常见的高频样式，所以风格要写明；用 Playwright 在多个尺寸下检查；拿成品与参考截图比，而不只看能否构建；复杂布局要预期多轮调整 |
| Codex 工作流 / 提示 | https://developers.openai.com/codex/workflows（跳转到 https://learn.chatgpt.com/docs/prompting） | 部分，后段只有摘要 | 写清想要的结果，不必规定每一步；边界只写最要紧的一两条；界面修复要说明在界面里怎么验证 |
| Codex Prompting Guide（cookbook） | https://developers.openai.com/cookbook/examples/gpt-5/codex_prompting_guide | 全文 | **针对 gpt-5.3-codex 及更早模型**，不是 6.2。可参考的部分：坚持端到端做完，不停在分析或局部修复；计划不能以「进行中」收尾，每项都要标完成、受阻或取消；构建和类型检查必须通过 |

另有第三方页面（Vercel、OpenRouter 等）记载 GPT-6.2 Sol 于 2026-11-17 发布、定位为低于 Astra 的高效模型，这些不是官方使用指南。

### 3.2 没查到的

- **没有找到 OpenAI 发布的 Sol 专属提示指南**。
- 上一轮手册说「依据 OpenAI 官方 6.2 指南」，并把初稿问题归因于 Sol「极简快速收工、遇歧义保守简化」的倾向。我没有找到任何支持这些说法的官方出处。官方能对得上的只有两点：这一代模型默认更简洁；意图不清时可能停下等确认。

### 3.3 据此采用的写法

1. 每一步都写明目标、上下文（文件与函数）、约束和「完成条件」（Codex 最佳实践）。
2. 启动提示词里写入「任务完成」的停止条件和「做合理可回退的假设并记录」（GPT-6.2 指南）。
3. 写明计划各项的收尾状态，不留「进行中」（Codex Prompting Guide）。
4. 给出参考截图和具体数值，要求翻译成仓库现有的令牌与组件，并用成品对照参考图（前端设计用例）。
5. 截图在多个容器宽度下拍（前端设计用例：多尺寸检查）。
6. 建议用户把推理强度设为 High 或 Extra High：官方页说更高推理强度有助于坚持做完检查；Extra High 一句只读到摘要。如果 Astra 可用，也可以考虑，但最终由用户决定。
7. 语气平实，少用全大写和惊叹号。官方没有明确规定，这是我的选择：要求越清楚，越不需要靠语气。

## 4. 风格定稿要点（详见 [station-style-v1.md](../../design/station-style-v1.md)）

- **用户拍板**：3D 默认正交轴测；「全部楼层」默认分层展开，三站统一。
- **相机**：仰角 27.7°，相对规划南偏东 24.6°；主体横放决定北朝上还是朝左；占比 80–92%；切楼层、切展开不重置角度。
- **材质**：Lab C 浅色调色板，深色主题不调暗模型；Lab B 的 `finish` 质感着色器；描边；接地软阴影；不用阴影贴图。
- **颜色语义**：闸外为沙色；各社闸内为粉彩；站台为冷灰；路线为朱红，加白描边和箭头；选中为蓝色混色加描边。
- **标签**：相对缩放分级；首屏只显示站名、线路胶囊、楼层胶囊和主出入口；面积 ≤ 18%。
- **2D**：图形符号加图例；番线胶囊；不截断；标题最多 2 个站名。
- **界面**：容器查询（1200 / 896 / 512）；墨色按下态；Lab C 路线面板；Lab B 详情卡。

## 5. 工作方式与边界

- **分支**：只在 `feat/p1-station-kyoto` 上工作。不切分支，不 rebase。保留第二轮的提交历史，在其上继续提交。
- **Lab**：只用 `git show lab/b-umeda-3d:<path>` 和 `git show lab/c-shinjuku-3d:<path>` 读取，严禁切分支，严禁修改 `labs/` 或 `labs/_worktrees/*`。可以派只读子代理并行读 Lab 源码，但只有主代理写文件。
- **不暂存**：不用裸 `git stash`（暂存栈是共享的）。需要放一边时，做一个 `(WIP)` 提交。
- **依赖**：不新增依赖，不改 lockfile。预览和截图工装从 `apps/web` 已装的包里解析 `vite`、`@vitejs/plugin-react`、`@playwright/test`（见 R0）。
- **诚实**：按规则生成的造型在代码注释和报告里写明「不代表实际」；未核实的事实写 `null`；数据改动需要来源。
- **提交**：英文说明，一句话讲清做了什么；末尾带项目要求的 `Co-authored-by: gemini-code-assist[bot] …` 行。
- **安全停下（每一步通用）**：
  1. 当前小步若测试是绿的，就提交；若不是，用 `git restore <ownedPaths 内的文件>` 回退到上一个绿灯提交；
  2. 在 `docs/dispatch/reports/p1-s3-station-kyoto.md` 写 `Status: PAUSED_QUOTA`（被卡住或需要用户决定时写 `BLOCKED`），模板见 §8.2；
  3. 提交报告，然后停下。

## 6. 步骤 R0–R9

> 每一步结束都运行：`pnpm --filter <改动的包> check`、`build`、`test`。涉及画面的步骤还要运行截图工装，产出改前、改后两组图。
> 截图标签约定：`r3-<步骤号>-before` 与 `r3-<步骤号>-after`。某一步的 `after` 可以作为下一步的 `before`。

### R0 · 同步、基线与可复现的截图工装（不改画面）

- **目标**：建立提交入库、主控可以复跑的预览页和截图脚本，拍下改前基线，准备参考图。
- **操作**：
  1. 按启动提示词同步集成线，然后运行 `pnpm check && pnpm build && pnpm test`，记下实际数字。
  2. 新建预览页 `packages/station-3d/preview/index.html` 与 `preview/main.tsx`：
     - 读取 URL 参数 `hub`（kyoto / umeda / shinjuku）、`theme`、`locale`、`width`（容器宽 px，默认 1200）、`view`（3d / 2d）、`level`；
     - 在一个宽为 `width` 的 `<div>` 中渲染 `<StationExplorer />`；
     - 数据通过 Vite alias 直接导入 `packages/data-stations/src/{kyoto,umeda,shinjuku}.ts`，**不在 station-3d 的 `package.json` 里加依赖**；
     - 在 `window.__stationPreview` 上暴露截图脚本需要的只读信息：就绪 Promise、隐藏或显示标签、标签矩形、画布矩形、`calls / triangles`。`calls / triangles` 可以用 data 属性或已有的调试钩子；如果必须为此给组件加可选回调，在报告中说明。
  3. 新建 `packages/station-3d/scripts/preview.mjs`：
     - 用 `createRequire('<仓库根>/apps/web/package.json')` 解析 `vite` 和 `@vitejs/plugin-react`；
     - 以 `packages/station-3d/preview` 为 root 启动 Vite，端口 27531，`strictPort`。
  4. 新建 `packages/station-3d/scripts/shots.mjs`：
     - 同样从 `apps/web` 解析 `@playwright/test`；优先 `channel: 'chrome'`，失败时回退到 Playwright 自带的 Chromium；参数 `--use-angle=d3d11`；
     - 按 §7.1 的矩阵逐张截图，输出到 `artifacts/p1-s3-shots/<tag>/`；
     - 计算风格定稿 §13 中的 M1、M2、M4–M7、M9–M13，写入 `<tag>/metrics.json`；
     - 任一门槛不通过时以非 0 退出，并列出未通过项。`--no-fail` 参数只在拍基线时使用；
     - 输出用 `process.stdout.write`，因为 Biome 禁止 `console`。
  5. `packages/station-3d/package.json` **只加 `scripts`**：`"preview:hubs": "node scripts/preview.mjs"`、`"shots": "node scripts/shots.mjs"`，不改 `dependencies` 或 `devDependencies`。
  6. 参考图：把 `E:\Workteree\SENKIRO\p1-s3-guide-r3-7e11d1\artifacts\style-refs\` 整个复制到本工作树的 `artifacts/p1-s3-shots/ref/`。源目录不在时，按风格定稿 §12.2 重新生成。
  7. 拍基线：启动预览后运行 `pnpm --filter @senkiro/station-3d shots -- --tag r3-00-before --no-fail`。
  8. 亲自查看基线中京都的全部 3D 与 2D 图，确认与 §1.3 描述一致；不一致之处写进报告的「与指南的事实出入」。
- **完成条件**：
  - 工装已提交，并通过 Biome（`preview/`、`scripts/` 也在检查范围内）；
  - 基线目录里的文件数与 §7.1 矩阵一致，且有 `metrics.json`；
  - `git status --short` 中没有任何 `.png`。
- **提交**：`chore(station-3d): add reproducible hub preview and screenshot harness`
- **做不到时**：如果无法从 `apps/web` 解析 Vite 或 Playwright，写 `BLOCKED` 并说明原因。不要用未入库的临时脚本凑合，那正是第二轮无法复现的原因。

### R1 · 数据：站台命名模板与楼层名（`packages/data-stations`）

- **目标**：站台、楼层的三语名称统一成乘客能读懂的模板。**不增加地点数量，不改任何 ID**。
- **改动文件**：`src/kyoto/{jr-west,jr-central,kintetsu,subway}.ts`（以及名称实际所在的 `model.ts` 或 `public-bus.ts`）。另外，如果梅田「中2F」楼层的 `names.en` 是「中2F」，在 `src/umeda.ts` 中改为「M2F」。
- **站台模板**（番线照印；连续 3 个及以上写「1–4」，两个写「1·2」，与 Lab C `trackRange` 一致）：

  | 对象 | zh-CN | ja | en |
  | --- | --- | --- | --- |
  | JR 西日本在来线 | `JR 0 号站台`、`JR 2·3 号站台` | `JR 0番のりば`、`JR 2・3番のりば` | `JR Platform 0`、`JR Platforms 2·3` |
  | 嵯峨野线所在站台 | `JR 32·33 号站台` | `JR 32・33番のりば` | `JR Platforms 32·33` |
  | 34 番（仅下车） | `JR 34 号站台（仅下车）` | `JR 34番のりば（降車専用）` | `JR Platform 34 (arrivals only)` |
  | 东海道新干线 | `新干线 11·12 号站台` | `新幹線 11・12番のりば` | `Shinkansen Platforms 11·12` |
  | 近铁 | `近铁 1 号站台` | `近鉄 1番のりば` | `Kintetsu Platform 1` |
  | 乌丸线 | `乌丸线 1·2 号站台` | `烏丸線 1・2番のりば` | `Karasuma Line Platforms 1·2` |

  - 线路信息不写进站台名，由标签的线路胶囊和详情卡表达。
  - 「在来线」「conventional」等行业用语不进名称。
  - 34 番「仅下车」沿用第二轮已核实的事实。若来源不足以支持，写回 `null` 状态并去掉括注。
- **完成条件**：
  - `tests/kyoto.test.ts` 新增一项：所有 `kind === 'platform'` 的三语名称都匹配上表模板（正则）；
  - 既有的三语唯一性测试和 552/552 可达测试保持通过；
  - `git diff` 中没有 ID 变化。
- **提交**：`fix(data-stations): passenger-readable platform and floor names`
- **备注**：本步不需要截图，效果在 R6 的截图中检查。如果发现其他事实错误，按来源修正，并逐条写进报告；没有来源的，一律不改。

### R2 · 正交轴测相机、默认视角、默认分层展开

- **目标**：风格定稿 §3 全部条目。
- **改动文件与函数**：
  - `src/scene/camera.ts`：重写，导出纯函数：
    - `displayScale(dataset)`、`displayY(level, dataset, exploded)`；
    - `homeDirection(dataset)`：主体横放判定，返回北朝上或北朝左；
    - `homePose(dataset, { exploded, activeLevel }, aspect)`；
    - `refitPose(current, box, aspect)`：保持方位角和俯仰角，只调目标点与缩放；
    - `focusPose(box, aspect, current)`；
    - `projectedShare(pose, box, aspect)`；
    - `storeySeparation(pose, dataset, aspect)`。
  - `src/scene/shape.ts`：删除 `storeyHeight()` 与 `EXPLODE_GAP`，改用 `displayY()`。
  - `src/scene/StationSceneController.ts`：
    - `PerspectiveCamera(42, …)` 换成 `OrthographicCamera`；
    - `OrbitControls` 的限制改为 `minZoom 0.55`、`maxZoom 5`、`minPolarAngle 0.15`、`maxPolarAngle 1.44`，中键、右键平移；
    - `resetView()` 改用 `homePose`；
    - `setActiveLevel()`、`setExploded()` 改调 `refitPose`，**删掉其中的 `resetView()`**；
    - `focusPlace()` 改用 `focusPose`；加键盘 `+ / −` 和方向键。
  - `src/scene/labels.ts`：`update()` 改为接收 `zoomFactor = camera.zoom / homeZoom`（为 R6 做准备）。
  - `src/ui/StationExplorer.tsx`：
    - 「全部楼层」时 `exploded` 默认为 `true`；工具条开关「分层展开」用 `aria-pressed`，单层时禁用；
    - 保留 P0-W2 小项 #3 的语义：外部 `level` 切到具体楼层时清掉用户的展开选择，回到「全部楼层」时恢复默认（展开）；
    - 同步更新 `tests/explorer-controlled.test.tsx`。
- **迁移来源**：
  - Lab B `labs/b-umeda-3d/src/Scene.tsx`：约 L82–110（渲染器、正交相机、控制器限制）、L193–245（`view` 向量、`fit()`、`reset()`）、L560–580 与 L730–770（聚焦时的缩放与目标插值）、L1282–1295（缩放按钮）、L1500–1515（键盘）。
  - Lab C `labs/c-shinjuku-3d/src/ui/scene/camera.ts`：`homePose` 的 fit 比例、`focusPose`、`targetLimits`、`easeInOut`。
- **数值**：仰角 27.7°，偏转 24.6°；取景宽 ≤ 0.88、高 ≤ 0.84、至少一边 ≥ 0.80；叠放层距归一为 5，展开时加 `ordinal × 7.5`；动画 320 ms。
- **单元测试**（新建 `tests/camera.test.ts`）：
  - 三站 × 长宽比 {1.6, 1.0, 0.75}：`projectedShare` 满足取景门槛（M1 的数学版）；
  - 三站默认视角、展开态：`storeySeparation ≥ 0.09`（M3）；
  - `refitPose` 前后极角、方位角不变；
  - `homeDirection`：京都为北朝上，新宿为北朝左（与 Lab C 首屏一致）；梅田按规则输出，结果写进报告。
- **必拍截图**（同机位，改前 `r3-02-before`，改后 `r3-02-after`）：三站的 `*-dark-3d-home`、`kyoto-dark-3d-stacked`、`kyoto-dark-3d-orbit`、`kyoto-dark-embed-512`。分别对照 `ref/lab-b/b-dark-home.png` 和 `ref/lab-c/c-dark-overview.png`。
- **完成条件**：
  - 三站 M1 通过，M3 测试通过；
  - `*-3d-orbit` 截图中，旋转后两次切换「分层展开」，镜头方向不变；
  - 京都展开态能看到五层各自的楼板边缘。
- **提交**：`feat(station-3d): orthographic axonometric camera with exploded default`

### R3 · 主题、材质与灯光

- **目标**：风格定稿 §4、§5。
- **改动文件与函数**：
  - `src/theme.ts`：
    - 调色板键与数值换成风格定稿 §5.1；
    - `OPERATOR_TINTS` 换成 §5.2；
    - `zoneFill()` 对站台一律返回 `platform`（Lab C 做法）；
    - 删掉所有深灰材质。
  - `src/scene/materials.ts`：用 Lab B `architecturalMaterial()` 替换 `deckMaterial()`，每个实例带一个 `finish` 属性（`InstancedBufferAttribute`）；接地软阴影改为贴花合批。
  - `src/scene/geometry.ts`：为每个实例分配 `finish`：楼板用瓷砖，站台用混凝土，道床用道砟，盲道用盲道，电梯用玻璃，闸机用金属。
  - 新建 `src/scene/edges.ts`：从实例矩阵生成所有不透明构件的 12 条边，合成一个 `LineSegments`；边线颜色为构件色向 `outline` 混 30%。
  - `src/scene/StationSceneController.ts`：灯光、tone mapping 和背景按 §4 设置，并确认 `shadowMap` 关闭。
- **迁移来源**：
  - Lab B `labs/b-umeda-3d/src/surfaces.ts`（整份）、`src/Scene.tsx` L104–107（灯光）；
  - Lab C `labs/c-shinjuku-3d/src/ui/theme.ts`（`PALETTES`、`zoneColor`、`mix`）、`src/ui/sceneTheme.ts`、`src/ui/scene/geometry.ts`（边线合批、`mergeDecals`）。
- **单元测试**（新建 `tests/theme.test.ts`）：
  1. 两种主题的键完全一致；
  2. 每个材质的深色值与浅色值相比，色相差 ≤ 6°，明度降低 3–7%；
  3. 三站各自用到的闸内色两两 CIE76 ΔE ≥ 12，与 `floorUnpaid` 的 ΔE ≥ 12；
  4. 除钢轨、扶手、扶梯梯级、描边、阴影外，没有任何场景材质的 L* < 30。
- **必拍截图**：三站 `*-{light,dark}-3d-home`、`kyoto-dark-3d-floor`。对照 `ref/lab-b/b-light-home.png`、`b-dark-home.png`，以及 `ref/lab-c/c-*-overview.png`。
- **完成条件**：M2、M12、M9 通过；深色截图中，模型与 Lab 参考图一样是浅色材质；描边清晰。
- **提交**：`feat(station-3d): washi maquette palette, finishes, outlines and contact shadows`

### R4 · 建筑构件

- **目标**：风格定稿 §6.1、§6.2，以及 §6.3 的禁令。
- **改动文件**：把 `src/scene/geometry.ts` 拆成 `src/scene/arch/{slabs,walls,gates,platforms,vertical,fittings,context}.ts`，`geometry.ts` 只做汇总。`planGeometry.ts` 的开口算法保留。删除 `ghost` 楼板填充；`context.ts` 负责可见性：完全显示、极淡轮廓（填充 α ≤ 0.06）或隐藏。
- **迁移来源**：
  - Lab C `labs/c-shinjuku-3d/src/ui/scene/arch/{slabs,gates,platforms,vertical,context}.ts`，以及 `src/ui/scene/prims.ts` 中的常量（`SLAB_TOP`、`PLATFORM_TOP`、`WALL_HEIGHT`）；
  - Lab B `labs/b-umeda-3d/src/architecture.ts` 中的 `platformFittings()`、`stairs()`、`lift()`、`gate()`、`deck()`、`hallRails()`，以及 `src/buildings.ts` 中的 `passageEdges()`；
  - **不要迁移** `osakaShed()`、`terminalRoof()`、`concourseWalls()`、`passengerCeiling()`。
- **数值**：
  - 楼板顶 +0.14，站台顶 +0.30，矮墙高 0.6、厚 0.12；
  - 壁柱间距 ≤ 5；门洞梁只在 0.4–3.2 的开口上；
  - 闸机 4 通道 5 机身；站台设施约每 6 单位一组；
  - 楼板侧面 AO 0.62 → 1，墙 0.8 → 1。
- **单元测试**（更新 `tests/architecture.test.ts`）：
  - **删除**「必须存在 ghost deck」的断言；
  - 新增：单层视图中，其他楼层实例的填充 α ≤ 0.06（M8）；
  - 每个检票口连接正好生成 5 个机身、4 条通道；
  - 壁柱都在墙线上；柱子都在站台 `footprint` 内；
  - 没有实例超出数据包围盒 1.5 单位以上；
  - 楼梯由两段踏步加平台组成；电梯每个停靠层有一扇门；只有 `installed` 的站台门被绘制。
- **必拍截图**：`kyoto-dark-3d-near`、三站 `*-dark-3d-floor`、`kyoto-dark-3d-orbit`。对照 `ref/lab-b/b-light-floor-b1f.png`、`b-light-floor-2f.png`、`ref/lab-c/c-dark-b1f.png`。
- **完成条件**：单层截图中没有灰雾，当前层清楚，检票口、楼梯、电梯造型可辨；M9 ≤ 12。
- **提交**：`feat(station-3d): rule-based station architecture from Lab B and Lab C`

### R5 · 路线与选中

- **目标**：风格定稿 §7。
- **改动文件与函数**：
  - `src/scene/route3d.ts`：`routeMeshes()` 改为生成核心带、白色描边、白色箭头、起终点圆盘，带宽与抬高按 §7。
  - `StationSceneController.ts`：
    - `paint()` 改为选中混色 55% 加背面描边（放大 1.03）；
    - 路线激活时，非路线构件向背景混 30%；
    - 新增 `focusStep(index)`：只显示该步起止两层，镜头调用 `focusPose`。
  - `src/ui/StationExplorer.tsx`：新建 `src/ui/StepBar.tsx`，作为画布底部居中的步骤条。
- **迁移来源**：
  - Lab C `labs/c-shinjuku-3d/src/ui/scene/routeLine.ts`（`ROUTE_LIFT`、带宽与箭头）、`src/ui/scene/arch/context.ts`（颜色逻辑）、`src/ui/scene/camera.ts`（`focusPose`）；
  - Lab B `labs/b-umeda-3d/src/scene/route3d.ts`、`src/scene/view.ts`（`scenePlaceFilter`）、`src/Scene.tsx` 中的 `outlineMaterial`。
- **单元测试**：
  - 每段路线大约每 4 单位有一个箭头；描边比核心宽 0.14；首尾各有一个圆盘；
  - `focusStep` 的可见楼层集合正好是两层（同层步骤为一层）；
  - 选中色不等于纯 `selected`，而是混色结果。
- **必拍截图**：`kyoto-{light,dark}-3d-route`、`kyoto-dark-3d-route-step`、`kyoto-dark-3d-select`、`umeda-dark-3d-route`、`shinjuku-dark-3d-route`。对照 `ref/lab-c/c-dark-route.png`、`ref/lab-b/b-light-select-detail.png`。
- **完成条件**：在展开态下能看出路线从 B2F 一路上到 3F；路线连续、不穿墙；逐步聚焦时没有灰雾；选中是混色加描边，不是整块纯色。
- **提交**：`feat(station-3d): haloed route ribbon, step focus and blended selection`

### R6 · 3D 标签

- **目标**：风格定稿 §8。
- **改动文件与函数**：
  - 新建 `src/scene/labelModel.ts`：纯函数 `buildLabelCandidates(dataset, view, locale)`，返回候选标签的层级、优先级、类型、线路胶囊、锚点和「永远显示」标记；
  - `src/scene/labels.ts`：
    - 分级改为相对首屏缩放（1.12 / 1.8，回差 ×1.12 / ×0.88，单层降一级）；
    - 贪心避让，引线 12–48 px，同义标签 240 px 去重；
    - 每种标签类型各有样式类；
  - `src/ui/StationExplorer.module.css`：加入 `.label*` 样式。
- **迁移来源**：
  - Lab B `labs/b-umeda-3d/src/scene/labels/{config,build,layout,occlusion}.ts`；
  - Lab C `labs/c-shinjuku-3d/src/ui/scene/labels.ts`（`isMainExitName`、`sameMeaningKey`、`SAME_MEANING_PX`、`trackRange`，站名的 `maxZoom`）。
- **单元测试**（新建 `tests/labels.test.ts`）：
  - 分级函数在阈值附近有回差；
  - 京都首屏候选中，站名正好 4 个（四座车站实体），不含检票口、楼梯类；
  - 番线胶囊文本格式正确（`1·2`、`1–4`）；
  - 任何标签文本不以省略号结尾。
- **必拍截图**：三站 `*-{light,dark}-3d-home`、三站 `*-dark-3d-near`、`kyoto-ja-3d-home`、`kyoto-en-3d-home`（加上默认的 `zh-CN`）。对照 `ref/lab-c/c-*-overview.png`、`ref/lab-b/b-*-home.png`。
- **完成条件**：M4、M5、M6 通过；首屏看得到模型本身，标签没有压住主要体块；三语名称都符合 R1 模板。
- **提交**：`feat(station-3d): zoom-relative label tiers with station, line and floor chips`

### R7 · 2D 平面图

- **目标**：风格定稿 §9。
- **改动文件与函数**：
  - `src/plan2d/StationPlan2D.tsx`：
    - 删除 `GLYPHS` 字母，改用新建的 `src/plan2d/symbols.tsx`；
    - 标签按「完整画 → 11 px 两行 → 不画并收入清单」处理；
    - 页脚只留两句；路线按新样式；画番线胶囊和线路色轨道细线；加图例和罗盘。
  - `src/plan2d/layout.ts`：标题规则改为最多 2 个站名，超过写「等 n 站」；同一车站有多块时追加区段名。
  - `src/plan2d/PlanPanel.tsx`：双击回到全图。
  - 新建 `src/plan2d/PlacesList.tsx`：「本层地点」折叠清单。
  - 修正竖向设施标记与路线端点的钳制：任何标记都必须落在所属区域内（§1.3 #15）。
- **迁移来源**：
  - Lab C `labs/c-shinjuku-3d/src/ui/Plan2D.tsx`（符号、罗盘、轨道着色、标签规则）、`src/ui/planLayout.ts`；
  - Lab B `labs/b-umeda-3d/src/FloorPlan.tsx`（番线徽章、「Places on this plan」）、`src/ui/planLayout.ts`。
- **单元测试**（更新 `tests/plan2d.test.tsx`）：
  - 三站每一层渲染后，M6、M7 都为 0；
  - 有图例；每个站台都有番线胶囊；
  - 每个面板标题不超过 2 个站名，或为「等 n 站」格式；同层没有重名标题；
  - 页脚文本与 i18n 的两句完全相同；
  - 所有竖向标记都在所属区域内。
- **必拍截图**：三站 `*-{light,dark}-2d-1f`、`*-dark-2d-b1f`、`*-dark-2d-route`，以及 `kyoto-light-2d-2f`、`kyoto-dark-2d-3f`。对照 `ref/lab-c/c-dark-2d.png`、`c-light-2d.png`、`ref/lab-b/b-light-2d-route-panel.png`。
- **完成条件**：M6、M7 通过；梅田 2D 不再满屏「…」；新宿 1F 的 JR 站台都有番线胶囊。
- **提交**：`feat(station-3d): readable split floor plans with pictograms and platform chips`

### R8 · 界面外壳

- **目标**：风格定稿 §10。
- **改动文件**：
  - `src/ui/StationExplorer.tsx`：容器查询布局、工具条、画布浮层；
  - `src/ui/StationExplorer.module.css`：按 §10 重写；`--sk-*` 回退值与 ui-kit 一致；
  - 新建 `src/ui/{Toolbar,FloorBar,RoutePanel,RoutePicker,DetailCard,CanvasOverlay,Legend}.tsx`（名称可调整，职责不变）；
  - `src/ui/StationDetails.tsx` 改为 `DetailCard`；
  - `src/i18n.ts`：新增三语文案。
- **要点**：
  - 起终点下拉框用 `<optgroup>` 按车站分组，排除 `landing`；
  - 模式改为「标准 / 只走电梯」分段控件；
  - 四格概要，加「距离 · 步行时间：未知（无实测数据）」；
  - 逐段列表带图标、楼层变化和「未核实」徽章；
  - 官方页面链接折叠为「官方页面（n）」；
  - 按下态墨色反白；控件高 32 px、圆角 4 px。
- **迁移来源**：
  - Lab C `labs/c-shinjuku-3d/src/styles.css`（分段控件、楼层列表、面板）、`src/ui/panels/RoutePanel.tsx`、`src/ui/FloorPicker.tsx`、`src/ui/atoms.tsx`；
  - Lab B `labs/b-umeda-3d/src/ui/panels/DetailSheet.tsx`、`src/ui/atoms/{LineBadge,FieldRow,UnknownValue}.tsx`、`src/ui/controls/FloorControls.tsx`、`src/style.css`。
- **单元测试**：
  - 下拉框不含 `landing` 选项，每个车站一个 `optgroup`；
  - 分段控件切换时会触发 `onStepFreeChange`；
  - CSS Module 中每个 `--sk-*` 回退值与 `packages/ui-kit/src/styles/tokens.css` 相同（测试里读两个文件对比）；
  - 既有受控 props 测试全部通过（`apps/web` 依赖这些接口）。
- **必拍截图**：三站 `*-dark-embed-896`、`*-dark-embed-512`，以及 `kyoto-light-embed-512`、`kyoto-dark-sources-dialog`、`kyoto-dark-3d-select`（含详情卡）。对照 `ref/lab-c/c-dark-route.png`（侧栏结构）、`ref/lab-b/b-light-select-detail.png`（详情卡）、`ref/lab-b/b-light-narrow-390.png`（窄宽度）。
- **完成条件**：M10、M11 通过；512 px 下侧栏堆叠在画布下方，没有横向滚动条；按下态不是朱红。
- **提交**：`feat(station-3d): container-responsive explorer chrome, route panel and detail card`

### R9 · 收尾：全矩阵截图门槛、全仓验证与报告

1. 运行 `pnpm --filter @senkiro/station-3d shots -- --tag r3-final`，必须以 0 退出（M1–M13 全部通过）。
2. **亲自查看 `r3-final` 的每一张图**。逐张与对应的改前图、参考图并排对照，填写 §8.1 的自查表。有问题就修，然后同机位重拍；报告中写明「第 n 次拍摄通过」。
3. 运行 `pnpm check && pnpm build && pnpm test`，再运行 `pnpm test:e2e`（`apps/web` 的端到端测试，验证梅田、新宿的嵌入没有被破坏）。
   - 失败时按 `transit-station-3d/references/verification.md` §3 处理：单独重跑；在基准提交上对照；查是否有别的服务器占用端口。
   - 结论照实写进报告。
4. `git status --short` 干净；仓库里没有任何 `.png`。`git diff --name-only origin/integration/phase-1...HEAD` 中的路径全部落在 `ownedPaths` 内。
5. 按 §8 写完报告，状态为 `READY_FOR_MERGE`，然后提交。

## 7. 截图硬门槛（防敷衍）

### 7.1 截图矩阵（每次 `shots` 运行都必须全部产出，共 54 张）

> - 视口 1440 × 1000，`deviceScaleFactor` 为 1。
> - 默认容器宽 1200，`locale = zh-CN`。
> - 「首屏」指打开页面后不做任何操作：全部楼层、分层展开、默认视角。
> - `H` 代表 `kyoto`、`umeda`、`shinjuku` 三站，每站拍以下 16 张。
> - 固定路线：
>   - 京都：`sk:place:kyoto:subway-platform` → `sk:place:kyoto:shinkansen-platform-13-14`，只走电梯；
>   - 梅田：`sk:place:umeda:jr-1-2` → `sk:place:umeda:metro-1`，只走电梯；
>   - 新宿：`sk:place:shinjuku:jr-east-shinjuku-1-2` → `sk:place:shinjuku:odakyu-2f-south-gate-unpaid`，标准模式。
>   - 若 ID 已变，改用新 ID，并在报告中注明。

| # | 文件名 | 主题 | 状态与操作 | 检查项 | 参考图 |
| --- | --- | --- | --- | --- | --- |
| 1 | `H-light-3d-home.png` | 浅 | 首屏 | C1 C2 C3 C4 C5 C6 | `lab-b/b-light-home.png`、`lab-c/c-light-overview.png` |
| 2 | `H-dark-3d-home.png` | 深 | 首屏 | C1 C2 C3 C4 C5 C6 C10 | `lab-b/b-dark-home.png`、`lab-c/c-dark-overview.png` |
| 3 | `H-dark-3d-stacked.png` | 深 | 首屏后松开「分层展开」 | C1 C2 C6 | — |
| 4 | `H-dark-3d-orbit.png` | 深 | 首屏后在画布中心拖动 (+260, −120) px，再切换「分层展开」两次 | C3 C6，镜头方向保持不变 | — |
| 5 | `H-dark-3d-near.png` | 深 | 首屏后在画布中心滚轮 6 次 × (−240) | C4 C5 C6 | `lab-b/b-light-floor-2f.png` |
| 6 | `H-dark-3d-floor.png` | 深 | 单层：三站都选 B1F | C1 C4 C6 | `lab-b/b-light-floor-b1f.png`、`lab-c/c-dark-b1f.png` |
| 7 | `H-light-3d-route.png` | 浅 | 固定路线 | C4 C7 | `lab-c/c-dark-route.png` |
| 8 | `H-dark-3d-route.png` | 深 | 固定路线 | C7 C10 | `lab-c/c-dark-route.png` |
| 9 | `H-dark-3d-route-step.png` | 深 | 固定路线，点第 3 步 | C6 C7 | — |
| 10 | `H-dark-3d-select.png` | 深 | 选中一个站台：京都 JR 8·9，梅田 大阪 1·2，新宿 JR 1·2 | C6 C9 | `lab-b/b-light-select-detail.png` |
| 11 | `H-light-2d-1f.png` | 浅 | 平面 1F | C8 | `lab-c/c-light-2d.png` |
| 12 | `H-dark-2d-1f.png` | 深 | 平面 1F | C8 C10 | `lab-c/c-dark-2d.png` |
| 13 | `H-dark-2d-b1f.png` | 深 | 平面 B1F | C8 | `lab-c/c-dark-2d.png` |
| 14 | `H-dark-2d-route.png` | 深 | 平面，固定路线，显示起点所在层 | C7 C8 | `lab-c/c-dark-2d.png` |
| 15 | `H-dark-embed-896.png` | 深 | 容器宽 896，首屏 | C1 C9 | — |
| 16 | `H-dark-embed-512.png` | 深 | 容器宽 512，首屏，侧栏堆叠 | C1 C9 | `lab-b/b-light-narrow-390.png` |
| K1 | `kyoto-light-2d-2f.png` | 浅 | 平面 2F | C8 | `lab-c/c-light-2d.png` |
| K2 | `kyoto-dark-2d-3f.png` | 深 | 平面 3F | C8 | `lab-c/c-dark-2d.png` |
| K3 | `kyoto-ja-3d-home.png` | 深 | 首屏，`locale = ja` | C4 C5 | — |
| K4 | `kyoto-en-3d-home.png` | 深 | 首屏，`locale = en` | C4 C5 | — |
| K5 | `kyoto-dark-sources-dialog.png` | 深 | 打开来源弹窗 | C9 | — |
| K6 | `kyoto-light-embed-512.png` | 浅 | 容器宽 512，首屏 | C1 C9 | `lab-b/b-light-narrow-390.png` |

### 7.2 检查项定义（逐张目视，加指标）

| 编号 | 名称 | 逐项检查 |
| --- | --- | --- |
| C1 | 构图 | M1 通过；模型没有被裁切；画布里没有大块无意义空白 |
| C2 | 材质与亮度 | M2 通过；浅暖材质；侧面比顶面暗；描边清楚；没有一片死白或死黑 |
| C3 | 楼层可读 | 展开态下每一层的楼板边缘都看得见；楼层胶囊齐全，且与楼层对齐 |
| C4 | 标签 | M4、M5 通过；没有重叠；引线不交叉、不穿过别的标签；首屏只有站名、线路胶囊、楼层胶囊和主出入口 |
| C5 | 命名 | 符合 R1 模板；三语正确；没有「在来线」「conventional」等行业用语；楼层名已本地化 |
| C6 | 禁令 | 风格定稿 §11 逐条检查：没有幽灵实心板、悬空连线、整块涂色、扶梯箭头、屋盖、模型外轨道、开阔地面柱网 |
| C7 | 路线 | 连续、不穿墙；有白色描边与箭头；有「出发 / 到达」；非路线部分已淡化；逐步聚焦时只显示两层；底部有步骤条 |
| C8 | 2D | M6、M7 通过；有图例和罗盘；面板标题符合规则；站台有番线胶囊；页脚只有两句；所有标记都在区域内 |
| C9 | 界面 | M10、M11 通过；按下态为墨色反白；侧栏结构符合 §10.4、§10.5；弹窗不透明、可滚动 |
| C10 | 主题一致 | M12 通过；与同机位的浅色图相比，模型材质的色相一致，只有桌面变化 |

### 7.3 规则

- **同机位**：改前、改后用同一个脚本、同一组参数拍摄，文件名相同，只是目录不同。
- **全部亲自看**：报告的自查表要逐张填写。只写「已核阅 54 张」不算数。
- **参考图并排**：每张有参考图的截图，都要说明和参考图相比还差什么。可以有差距，但要写明，并说明为什么可以接受。
- **不合格就修**：C1–C10 中任何一项不通过，都不能写 `READY_FOR_MERGE`。确实做不到的，写 `BLOCKED` 并说明需要谁做什么决定。
- **截图不入库**：只放在 `artifacts/p1-s3-shots/`。

## 8. 交接报告要求（`docs/dispatch/reports/p1-s3-station-kyoto.md`）

在 `HANDOFF_PROTOCOL.md` §4 的标准格式之上，第三轮报告必须新增以下各节。

### 8.1 新增小节

1. **Round 3 步骤表**：R0–R9 每一步的状态（完成 / 受阻 / 取消）、提交 SHA、实际运行的命令与结果。
2. **指标表**：`r3-00-before` 与 `r3-final` 两列，逐项列出 M1–M13 的数值（每站一行）。
3. **截图自查表**（54 行）：

   | 截图 | 改前图 | 参考图 | C1–C10 结论 | 与参考图的差距与理由 | 第几次拍摄通过 |
   | --- | --- | --- | --- | --- | --- |

4. **假设与取舍**：每条假设写一行，并注明可以怎么回退。
5. **与指南的事实出入**：指南中有哪些描述与你看到的不符，以及依据。
6. **未做到的事**：如实列出。

### 8.2 `PAUSED_QUOTA` / `BLOCKED` 报告模板

```markdown
- **Status**: `PAUSED_QUOTA`
- **Branch**: `feat/p1-station-kyoto`
- **Last green commit**: `<sha>`（R<n> 完成）
- **Completed steps**: R0 … R<n>
- **Checks passed at last green commit**: `<命令>` → `<结果>`
- **Not started / partially reverted**: R<n+1> …（回退了哪些文件）
- **Resume instructions**: 从 R<n+1> 第 <k> 小步开始；先运行 `pnpm --filter @senkiro/station-3d preview:hubs` 与 `shots -- --tag r3-<n+1>-before --no-fail`
```

## 9. 主控验收清单（主控合并前会逐项复跑）

1. `git diff --name-only origin/integration/phase-1...feat/p1-station-kyoto` 全部落在 `ownedPaths` 内；`package.json` 只新增了 `scripts`；`pnpm-lock.yaml` 没有变化。
2. 在合并点清缓存后运行 `pnpm check && pnpm build && pnpm test` 与 `pnpm test:e2e`。
3. 主控用 R0 的工装运行 `pnpm --filter @senkiro/station-3d shots -- --tag coord-check`：必须以 0 退出，`metrics.json` 与报告一致。
4. 主控抽看至少 12 张截图，必须包括：三站 `dark-3d-home`、`kyoto-dark-3d-orbit`、`kyoto-dark-3d-floor`、`kyoto-dark-3d-route`、`umeda-dark-2d-1f`、`shinjuku-dark-2d-1f`、`kyoto-dark-embed-512`。逐张与参考图对照。
5. 抽查风格定稿 §11 的禁令，并逐条核对报告的「假设与取舍」。
6. 交给用户在实机预览中做最终判断。
