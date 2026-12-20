# 可复制启动词 · Phase 3.5 Wave 6 收尾三单（Gemini 4 Neon）

[Wave 6 派单与写区](remaining-work.md) · [状态看板](../../../status/PROJECT_STATUS.md) · [统一总控交接](COORD-HANDOFF.md)

三单写区完全互斥，可同时开 3 个 **Gemini 4 Neon** 独立窗口并行执行（零 Codex / Claude 额度消耗）；工作树均已由总控预先挂出。

---

## 1. `P3.5-W6-S5` · 单段票详情优先显示站名（原 E6）

- 模型：**Gemini 4 Neon**
- 工作树 / 分支：`E:\Workteree\SENKIRO\p35-w6-s5-ticket-names` / `feat/p35-w6-s5-ticket-names`

```text
你负责 SENKIRO Phase 3.5 第二轮收尾单 P3.5-W6-S5「单段票详情优先显示站名」（原 E6），执行模型 Gemini 4 Neon。在 E:\Workteree\SENKIRO\p35-w6-s5-ticket-names 打开独立窗口，分支 feat/p35-w6-s5-ticket-names。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile --ignore-scripts。主检出 E:\SENKIRO 与 3D 集成树只读，严禁写入。本线集成目标为 integration/phase-3.5。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5 下 docs/dispatch/phase-3.5/round-2/remaining-work.md 的「每个窗口的共同约定」与「W6-S5 单段票详情先显示站名」全节，以及 docs/dispatch/HANDOFF_PROTOCOL.md。
按 M1–M3 推进，只改 ownedPaths 内文件（TicketMuseum.tsx、face-messages.ts、museum.module.css、ticket-museum.test.tsx、p35v2-tickets.spec.ts 及交接报告）：将单段票详情从直列原始 sk:station ID 改为优先复用既有 stationLabel 显示可读站名，原站 ID 放进可键盘展开的核对区，缺名时给三语说明不编名；保护 W6-S4（原 E1）连络票覆盖快照、导出与海报语义不变。写区外或字体重建需求先停下报总控。
验证时设置本树独立 $env:TURBO_CACHE_DIR，跑根目录 pnpm check、定点单测（ticket-museum.test.tsx）、apps/web 生产构建及独立端口（27810–27814）的 p35v2-tickets.spec.ts，并在 1440×900 与 390×844 明暗主题同机位复拍（证据放仓库外 E:\Workteree\SENKIRO-evidence\<日期>\p35-w6-s5-ticket-names\，绝不入库），逐张打开核看。
署名：每笔提交正文后空一行，只加 Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>，每次提交后用 git log -1 --format='%(trailers)' 核对。完成后提交 docs/dispatch/reports/p35-w6-s5-ticket-names.md，回交 READY_FOR_MERGE、完整 HEAD、命令与退出码、截图索引及未测边界。不合并、不推送，交主控 P3.5-Coord（Gemini 4 Neon）验收。
```

---

## 2. `P3.5-W6-S6` · 车辆筛选范围三语说明（原 E11）

- 模型：**Gemini 4 Neon**
- 工作树 / 分支：`E:\Workteree\SENKIRO\p35-w6-s6-vehicle-filter` / `feat/p35-w6-s6-vehicle-filter`

```text
你负责 SENKIRO Phase 3.5 第二轮收尾单 P3.5-W6-S6「车辆筛选范围说明」（原 E11），执行模型 Gemini 4 Neon。在 E:\Workteree\SENKIRO\p35-w6-s6-vehicle-filter 打开独立窗口，分支 feat/p35-w6-s6-vehicle-filter。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile --ignore-scripts。主检出 E:\SENKIRO 与 3D 集成树只读，严禁写入。本线集成目标为 integration/phase-3.5。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5 下 docs/dispatch/phase-3.5/round-2/remaining-work.md 的「每个窗口的共同约定」与「W6-S6 车辆筛选范围说明」全节，以及 docs/dispatch/HANDOFF_PROTOCOL.md。
按 M1–M3 推进，只改 ownedPaths 内文件（VehicleGallery.tsx、vehicles-messages.ts、vehicles-mvpr.test.tsx、p35v2-vehicles.spec.ts 及交接报告）：用三语短标签与可访问提示明确说明现有服务筛选仅覆盖实际可用的服务范围（核实关西机场线范围，不写死错误结论），空行程与非机场线行程均不暗示已选乘车，不改变筛选逻辑或确认写入，完整保留 W6-S3（原 E7）的空选、无关 JR 排除与三语许可展示。写区外或字体重建需求先停下报总控。
验证时设置本树独立 $env:TURBO_CACHE_DIR，跑根目录 pnpm check、定点单测（vehicles-mvpr.test.tsx）、apps/web 生产构建及独立端口（27815–27819）的 p35v2-vehicles.spec.ts，并在 1440×900 与 390×844 明暗主题（含中日英三语）同机位复拍（证据放仓库外 E:\Workteree\SENKIRO-evidence\<日期>\p35-w6-s6-vehicle-filter\，绝不入库），逐张打开核看。
署名：每笔提交正文后空一行，只加 Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>，每次提交后用 git log -1 --format='%(trailers)' 核对。完成后提交 docs/dispatch/reports/p35-w6-s6-vehicle-filter.md，回交 READY_FOR_MERGE、完整 HEAD、命令与退出码、截图索引及未测边界。不合并、不推送，交主控 P3.5-Coord（Gemini 4 Neon）验收。
```

---

## 3. `P3.5-W6-S7` · 英日文控件裁切与服务名修正（原 E8）

- 模型：**Gemini 4 Neon**
- 工作树 / 分支：`E:\Workteree\SENKIRO\p35-w6-s7-locale-fit` / `feat/p35-w6-s7-locale-fit`

```text
你负责 SENKIRO Phase 3.5 第二轮收尾单 P3.5-W6-S7「英日文控件与服务名」（原 E8），执行模型 Gemini 4 Neon。在 E:\Workteree\SENKIRO\p35-w6-s7-locale-fit 打开独立窗口，分支 feat/p35-w6-s7-locale-fit。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile --ignore-scripts。主检出 E:\SENKIRO 与 3D 集成树只读，严禁写入。本线集成目标为 integration/phase-3.5。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5 下 docs/dispatch/phase-3.5/round-2/remaining-work.md 的「每个窗口的共同约定」与「W6-S7 英日文控件与服务名」全节，以及 docs/dispatch/HANDOFF_PROTOCOL.md。
按 M1–M3 推进，只改 ownedPaths 内文件（footprint.module.css、atlas-journey.module.css、atlas-journey-messages.ts、journey.module.css、ride-entry-copy.ts、CommandDock.module.css、p35v2-footprint.spec.ts、p35v2-entry.spec.ts 及交接报告）：先修英文 By line 下拉箭头溢出与英日文经由站占位裁切（保留完整无障碍名、焦点与 200% 缩放，不用隐藏溢出掩盖）；区分可译 UI 文案与缺译站名原名回退（禁止臆译站名），若涉及写区外 UI 服务名路径先停下报总控。
验证时设置本树独立 $env:TURBO_CACHE_DIR，跑根目录 pnpm check、相关单测、apps/web 生产构建及独立端口（27820–27824）的 p35v2-footprint.spec.ts 与 p35v2-entry.spec.ts，在中日英三语 × 半屏/整页 × 1440×900 & 390×844 明暗主题复拍（证据放仓库外 E:\Workteree\SENKIRO-evidence\<日期>\p35-w6-s7-locale-fit\，绝不入库），逐张打开核看。
署名：每笔提交正文后空一行，只加 Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>，每次提交后用 git log -1 --format='%(trailers)' 核对。完成后提交 docs/dispatch/reports/p35-w6-s7-locale-fit.md，回交 READY_FOR_MERGE、完整 HEAD、命令与退出码、截图索引及未测边界。不合并、不推送，交主控 P3.5-Coord（Gemini 4 Neon）验收。
```
