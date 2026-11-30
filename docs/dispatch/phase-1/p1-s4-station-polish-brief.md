# Dispatch Brief · `P1-S4`（Wave 2 并行 · 三枢纽站内数据事实核查、乘客命名统一与 3D/2D 收尾打磨 `[REP-01]`）

> **执行轮次**：Wave 2（与 `P1-W2` 并行，基于 `integration/phase-1@8d94f82` 或更新）  
> **推荐订阅模型**：Claude（事实核查需要大范围检索与视觉判断）。若 Claude 周额度紧张，可交给 Codex（GPT-6.2 Sol），但必须严格执行下方截图硬门槛。  
> **基准分支**：`integration/phase-1`  
> **新建分支**：`feat/p1-station-polish`  
> **建议工作树路径**：`E:\Workteree\SENKIRO\p1-station-polish`  
> **独占路径 `ownedPaths`**：
> - `packages/data-stations/**`
> - `packages/station-3d/**`
> - `docs/dispatch/reports/p1-s4-station-polish.md`
>
> **与 `P1-W2` 的并行约束**：`P1-W2` 同时在改 `apps/web/**`，并用 E2E 驱动 `<StationExplorer />`、核对 `data-stations` 的 ID。本任务**不得改动任何 `SkId`**，也不得改动 `@senkiro/station-3d` 与 `@senkiro/data-stations` 的公开导出名、`<StationExplorer />` 的 props，以及 `apps/web` 测试依赖的 `data-*` 属性与 ARIA 角色 / 名称。

---

## 📋 一键复制启动提示词（直接粘贴给新工作树内的 Agent）

````markdown
你正在独立 Git Worktree 中执行 SENKIRO Phase 1 Wave 2 并行任务 `P1-S4`（`[REP-01]` 梅田 / 京都 / 新宿三枢纽站内数据事实核查、乘客命名统一与 3D/2D 收尾打磨）。

请先完整阅读：
1. `docs/design/station-style-v1.md`（统一建筑与 UI 风格定稿，**视觉的唯一标准**）与 `docs/02-phase1-atlas-spec.md` §6
2. `docs/dispatch/phase-1/p1-s3-sol-round3-guide.md`：R1 站台命名模板、截图矩阵与验收清单（C1–C*）
3. `docs/dispatch/reports/p1-s3-station-kyoto.md`：尤其 §3「假设与取舍」「未做事项」和 §6「取舍与未做事项」
4. `docs/01-domain-contract-v1.0.md` §1 诚实性铁律、§5.2 `StationGraph`
5. `docs/dispatch/HANDOFF_PROTOCOL.md`
6. 如可用，调用 `transit-station-3d` 技能（或读 `E:\transit-station-3d\transit-station-3d\SKILL.md` 与 `references/honesty-contract.md`、`references/data-model.md`）

### 你的边界与工具链铁律
- **分支与工作树**：确认在基于 `integration/phase-1` 切出的 `feat/p1-station-polish` 分支上作业；开干前先跑 `pnpm install --offline --frozen-lockfile`。
- **独占路径**：只允许修改 `packages/data-stations/**`、`packages/station-3d/**` 与 `docs/dispatch/reports/p1-s4-station-polish.md`。**严禁**修改 `apps/web/**`、`packages/contracts/**`、`packages/data-kansai/**`、其他包、根 `package.json`、`pnpm-lock.yaml`。
- **与 P1-W2 并行**：不改任何 `SkId`；不改两个包的公开导出名、`<StationExplorer />` 的 props、`apps/web` 测试用到的 `data-*` 属性与 ARIA 角色 / 名称。需要改这些时，写进报告 `## 4. Contract Requests` 并停下。
- **诚实性与版权**：官方构内图只核对事实（楼层、番线、付费区、检票口、垂直设施是否存在及连通），**严禁描图、严禁复制官方图片或大段原文**。官方页面查不到时，**要大范围检索**（各社官网、无障碍页面、车站大楼官网、可信的新闻和铁道资料站），不要因为一个来源打不开就把事实标成未知；但不得绕过网站的访问限制。每条事实记下来源 URL 与核对深度；找不到可靠来源的，降级为 `null` / `connection: 'inferred'` / `existence: 'unverified'`，绝不编造。`distanceMeters`、`durationMinutes` 保持 `null`。
- **TypeScript 7.0.2 & Biome 2.6.9**：禁 `any`、禁 `!` 非空断言、禁 `console.*`、禁 `.forEach`，相对导入带扩展名，遵守 `exactOptionalPropertyTypes`。
- **截图**：只放在 gitignored 的 `artifacts/p1-s4-shots/`，仓库内不得留存未跟踪的 `.png`；Playwright 在 PowerShell 中运行。
- **Git 提交署名**：每次 `git commit` 末尾必须包含：
  `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`

### 分里程碑任务拆解

#### M1：京都站铁路事实逐条核查（`packages/data-stations/src/kyoto/**`）
1. 列出京都数据中的全部可核对事实：4 家运营商各番线号与停靠线路 / 方向、`terminus`（头端方向）、`platformDoors`、每个检票口（位置、`gateKind`、所属付费区）、每座楼梯 / 扶梯 / 电梯的存在与上下端楼层、`stepFree` 标记、各出口与地下街连通。
2. 逐条对照来源核对。核对结果写成报告中的表格：`事实 | 数据中的值 | 来源 URL | 结论（一致 / 已修正 / 降级为未核实）`。
3. 修正有来源的错误；没有来源的降级，不删地点、不改 ID。修正后既有的全对寻路穷举（常规 / 无台阶）必须仍然通过；如因降级导致无台阶不可达，如实保留不可达并在报告中说明，**不得为了测试通过而补造连接**。
4. `pnpm --filter @senkiro/data-stations check && build && test` 绿灯后提交（M1）。

#### M2：梅田、新宿站台命名套用 R1 模板（`packages/data-stations/src/{umeda,shinjuku*}.ts`）
1. 按第三轮指南 R1 的原则（番线照印；连续 3 个及以上写「1–4」、两个写「1·2」；线路信息不写进站台名；不用「在来线」「conventional」等行业用语；楼层名本地化，例如英文界面不出现「中2F」），为梅田、新宿全部 `kind === 'platform'` 的地点写出三语名称。各运营商前缀按其乘客案内的惯用叫法（例如 `JR`、`阪急`、`阪神`、`御堂筋线`、`小田急`、`京王`、`东京地铁丸之内线`），无法核实的译名保留日文原名。
2. 新增测试：三站所有站台三语名称都匹配模板正则；既有三语唯一性测试保持通过；`git diff` 中没有 ID 变化。
3. 绿灯后提交（M2）。

#### M3：枢纽专用逻辑收进 `presentation.ts`（`packages/station-3d`）
1. 把 `src/ui/StationExplorer.tsx` 中按 `dataset.complex.id === 'sk:complex:kansai:kyoto'` 分支的 `isKyoto` 逻辑（楼层名、详情页签行为、`compactFloors`）迁入 `src/scene/presentation.ts` 的按枢纽配置，`StationExplorer.tsx` 中不再出现任何具体枢纽 ID。
2. 补单测证明三站行为与迁移前一致（快照或断言楼层名、页签、`compactFloors`）。
3. 新宿「分层展开」层距保持现值（`explode.step: 6`，见 `presentation.ts` 注释与 S3 报告 §6），本任务不改。
4. 绿灯后提交（M3）。

#### M4：3D/2D 收尾打磨与三站截图复验
1. 修复主控在合入审片中发现的问题（每条修复前后都要同机位截图对比）：
   - 新宿首屏与展开态的楼层胶囊引线很长，横穿整个模型（`shinjuku-dark-3d-home.png`、`shinjuku-dark-3d-exploded.png`）。改为引线不穿过模型主体（例如把胶囊锚到该层楼板最近的外缘，或按层把胶囊列分段放置），不能靠删掉引线解决；
   - 新宿顶部楼层按钮有 `B5F`、`B7F`，首屏左侧楼层胶囊只到 `B4F`。查明原因：若是这两层被上层遮挡，胶囊仍应列出；若是有意省略，在报告中写明依据；
   - 京都首屏「京都站（东海道新干线）」站名标签与其下方线路胶囊轻微重叠（`kyoto-dark-3d-home.png`）；
   - 京都首屏左侧 `1F` 与 `B1F` 两个胶囊靠得很近，引线几乎重合，要拉开到一眼能分清。
2. 按第三轮指南的截图矩阵，为三站重拍深色 / 浅色、3D 首屏、选路线、单层、2D 各层与来源弹窗。**每一张都要亲自用视觉读取**，并按指南验收清单逐项打勾；发现文字压线、模型偏小、悬空线、弹窗穿底时就地修复并重拍。
3. 运行全仓 `pnpm check && pnpm build && pnpm test`，确认 `git status` 无截图污染，提交（M4）。

#### M5：交接报告
按 `docs/dispatch/HANDOFF_PROTOCOL.md` 撰写并提交 `docs/dispatch/reports/p1-s4-station-polish.md`（`READY_FOR_MERGE`）：包含 M1 事实核查表、M2 命名对照、M3 迁移说明、M4 前后截图清单与验收清单结果、真实运行的命令与测试数，以及所有未能核实的事实。
````

---

## 交接提醒

- 若发现 `@senkiro/contracts` 缺少字段，**严禁自行修改**，写进报告 `## 4. Contract Requests` 并停下。
- 若 5 小时窗口配额接近 95%，在当前绿灯提交点停下并写入 `PAUSED_QUOTA` 交接报告。
- 合入顺序：`P1-W2` 与 `P1-S4` 谁先交付谁先合入；后合入的一方由主控在合入点重跑全仓检查与 E2E。
