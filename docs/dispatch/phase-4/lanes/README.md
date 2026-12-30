# Phase 4 · 三主控并行规则

2026-12-28 起，**总控由 Codex 担任**。12 月 29 日 Morii 授权 [Gemini 临时主控](gemini/HANDOFF.md)独立管理本线，做完队列后自主续单。Claude 仍按派单施工。本文定分工、写区、分支与汇合办法；[Phase 4 README](../README.md) §3、§4、§7 的共同规则照旧有效，与本文冲突时以本文为准。下文写「Claude 主控」「总汇合」的地方，自交接起都指 Codex 总控；交接的分界点见[交接说明](../COORD-HANDOFF-CODEX.md) §1。

## 1. 分工

| 主控 | 负责 | 单号 | 集成分支与工作树 |
|---|---|---|---|
| **Codex**（P4-Coord，全权总控）<br>**维持两条独立施工线，先交先审，空位即补。非调研单用 6.3 Astra 高档** | 规划、派单、复核、合并、登记、推送；N700S、大阪与山手线全环、横滨水面、实景接车、E5/H5、神户与函馆 | `P4-S5-C2`、`P4-S6-I`、`P4-S14`、`P4-S15`、`P4-S5-E1`、`P4-S6-H`、`P4-EXIT` | `integration/phase-4`<br>`E:\SENKIRO\worktrees\integration-phase-4` |
| **Claude**（施工） | 车型图鉴、近铁 80000 与小田急 70000、车票规则、九张样票、实票资料、时刻表网页 | `P4-S8`、`P4-S5-E2`、`P4-S12-A/B/C`、`P4-S13` | `claude/p4-<短名>`，只在本机提交，交总控复核合并 |
| **Gemini 临时主控** | 先返修 E353、Y500、阪神 1000，再做九款新车、性能实测、浏览器回归与交叉审片 | [本线队列和自主选单](gemini/HANDOFF.md) | `integration/phase-4-gemini`<br>`E:\SENKIRO\worktrees\integration-phase-4-gemini` |

车系归属，一款车只属于一条线：

| 线 | 车系 |
|---|---|
| Claude | 225 系 100 番台、E259、E233-0 与 E233-3000（已收工）；近铁 80000、小田急 70000 |
| Gemini D1 | 323、Y500、315、东京地铁 17000、18000、东急 2020 |
| Claude S5-H | E233-3000（2026-12-26 18:25 从 D1 转来） |
| Gemini D2 | 阪急 2300（含 9300 的 PRiVACE 车 2359）、京阪 8000、阪神 1000、281、名铁 2000 |
| Gemini D3 | E353、大阪地铁 400、丸之内 2000、733-3000、函馆 9600 |
| Codex | N700S（2026-12-28 转回）、E5/H5；E235-1000 的转向架与车底设备已收工 |

## 2. 施工与复核

1. 自己写或补派单书，自己开施工会话，每单一个独立会话和一棵独立工作树。
2. 施工会话完工后，由它主动向**自己的**主控汇报，不等人来问，也不经 Morii 转贴。
3. 总控收到汇报后复核。合格用 `--no-ff` 合入，不合格发回原会话。
4. 前置、额度和内存都满足时，立刻放行下一单，不逐单请示。
5. 主控不写业务代码，只写文档、处理机械冲突、管理工作树、跑验证。
6. 只有四类事请示 Morii：外观终审、重大契约决定、要花钱或要账号的事、额度将尽。

## 3. 分支与汇合

- 只有 Codex 总控能合入和推送 `integration/phase-4`。施工分支只在本机提交。任何人不碰 `main` 和 `integration/phase-3.5*`。
- Gemini 临时主控只合入、推送 `integration/phase-4-gemini`，在本线 `lanes/gemini/STATUS.md` 逐批交付。Codex 核对远端本线的提交和实物对照，复核后合入总线。
- 施工分支从本线的集成分支切出：Gemini 用 `gm/p4-<短名>`，Codex 用 `cx/p4-<短名>`；工作树一律建在 `E:\Workteree\SENKIRO\`，建好就 `git worktree lock`。**不要**让应用把工作树自动建到 C 盘，C 盘空间不够。
- 开新单前，先把 `origin/integration/phase-4` 用 `--no-ff` 合进本线，拿到别人已汇合的成果。
- Claude 的图鉴页交付记录在本机分支的 `lanes/claude/STATUS.md`。实票资料直接交文件，其余各交分支内的报告。总控复核后统一合入、登记和推送。
- 纯合并提交不带署名。每笔实做提交只带一行实际执行者的署名，见[交接总规程](../../HANDOFF_PROTOCOL.md) §2 第 5 条。

## 4. 写区

| 路径 | 谁能改 |
|---|---|
| `packages/world-3d-*`、`packages/city-3d-*`、`packages/station-3d`、`packages/data-*`、`packages/contracts`、`packages/route-engine`、`packages/fare-engine`、`apps/**` | Claude。例外只有 Codex 的计算各单，范围以[派单书](../codex-compute.md)写的「写区」为准 |
| `packages/rail-3d-assets/blender-src/p4-fleet/<车系>/**` | 拥有该车系的那条线；`hankyu-9300/` 归 D2，`e235-1000/` 归 Codex |
| `…/p4-fleet/common/` **已有文件** | 冻结。例外两处，都只能加默认关闭的参数：Codex 的 `P4-S5-E3` 改 `underframe.py`；`P4-S5-C2` 为逐门宽度改 `doors.py`、`audit.py`、`trim.py` 与 `README.md` 的 `doors` 一行 |
| `…/p4-fleet/common/` **新文件** | 都可以加；取名前先看另两条线有没有同名文件 |
| `packages/rail-3d-assets/src/manifests/p4-fleet.ts` | Claude。另两条线各写自己的清单文件（Gemini 用 `p4-fleet-d1.ts`、`-d2.ts`、`-d3.ts`，Codex 用 `p4-fleet-cx.ts`），在 `p4-fleet.ts` 里只加导入与展开各一行；Codex 另可改 `jr-east-e235-1000` 一段 |
| `packages/rail-3d-assets/tests/p4-fleet-{spec,glb}.test.ts` | 只有 `P4-S5-C3`。别的单要加检查，新建 `p4-fleet-<车系>.test.ts` |
| `packages/rolling-stock/src/seat-layout/**`、`packages/rolling-stock/tests/seat-layout-*`、`packages/rolling-stock/src/catalog.ts`（只加条目）与 `tests/archive-inventory.test.ts` 的总数 | Gemini 的 `P4-S5-G`；目录里 E235-1000、E233-0、E233-3000、E259 四条由 Claude 的 `P4-S8` 加，两边各加各的，合入时总数重算 |
| `apps/web/src/assets/fonts/**` | Claude。别的线缺字写进 `STATUS.md`，汇合时统一生成 |
| `packages/rail-3d-assets/tools/fleet-lod/**`、`src/manifests/p4-fleet-lod.ts` | 工具归原维护线。分级清单允许 Gemini 与 Codex 分别登记自己车系的条目，不改他车 |
| `docs/dispatch/phase-4/lanes/<本线>/STATUS.md`、本线各单的报告与派单书 | 本线主控与施工会话 |
| Phase 4 的 `README.md`、`board.json`、`BOARD.md`、`ROADMAP.md`、`lanes/README.md`、`lanes/*/INBOX.md`、指令盘 | 只有总控 |
| `pnpm-lock.yaml`、根目录配置、`v3-*`、`docs/dispatch/phase-3.5/**` | 谁都不改；确有需要写进 `STATUS.md` 的「请求」。`P4-S5-F` 获准加派单书列出的三个依赖并更新锁文件 |

`p4-fleet/` 下的每个车系目录，提交时必须带完整的 `spec.json`，否则遍历目录的测试会失败。

## 5. 共用一台机器

1. **显卡只有一块**。只有 Cycles 渲染要取 `E:\Workteree\.blender-render.lock`（目录锁），写 `owner.txt`：线名、单号、开始时间。建模、导出、审计不用取锁，直接开。一次占锁不超过 15 分钟，渲完就删；要连续渲染的，中间放一次锁让别人进来。不改别人的锁；锁还在而连续 10 分钟没有 `blender` 进程的，可以接管并在报告里记一笔。
2. **内存用到 95% 为止**（Morii，2026-12-26）。不再预留余量，也不限制每条线开几个 Blender 或几个会话。启动大程序前跑下面这句，两个数都不小于自己的峰值就开；不够就先做不吃内存的单，不要停工等待。

   ```powershell
   $o = Get-CimInstance Win32_OperatingSystem; $pf = (Get-CimInstance Win32_PageFileUsage | Measure-Object AllocatedBaseSize -Sum).Sum / 1024; $grow = [math]::Max(0, [math]::Min(24 - $pf, (Get-PSDrive C).Free / 1GB - 8)); '{0:N1} GB commit, {1:N1} GB physical' -f (($o.FreeVirtualMemory - 0.05 * $o.TotalVirtualMemorySize) / 1MB + $grow), (($o.FreePhysicalMemory - 0.05 * $o.TotalVisibleMemorySize) / 1MB)
   ```

   实测峰值（提交 / 物理）：Blender 建一款车 4.0 / 2.3 GB，城市编译 1.8 / 1.7 GB。全量 `pnpm test` 14.5 / 10.2 GB（2026-12-27 实测，55 个任务里 43 个命中缓存，同时可能有别的程序占内存，不是干净的峰值），开跑前至少留 15 GB 提交内存。2026-12-26 18:18 起，虚拟内存改为只放 C 盘、由系统管理，会按需变大，最多约 24 GB。检查句已把还能变大的部分算进提交量，并给 C 盘留 8 GB。文件变大的那一瞬间，新进程或内存申请可能失败（bash 报 `Resource temporarily unavailable`，git 报 `Out of memory`），这不算测试失败，重跑即可。
3. **全量测试**一次只跑一份，先取 `E:\Workteree\.full-test.lock`，跑完就删。`owner.txt` 第一行带 `timing run` 时，60 分钟内不要接管，也不启动新的 Blender、浏览器、批量转换、城市编译，也不启动占多个核的计算（Python 解算、批量截图、全量测试）；开跑前先单独读一次锁，看到结果再决定，已经在跑的让它跑完；这个标记只写在 3D 用例组和测速那一段，跑完就改掉第一行。这是为了不让计时用例互相拖到超时，与内存无关。
4. **不占 C 盘**。临时渲染、贴图和下载放 `E:\Workteree\SENKIRO-evidence\<日期>\<单号>\`，GLB 放 `E:\Workteree\SENKIRO-packs\`，都不进 Git。
5. 只停自己启动的程序。不删别人的文件、分支、工作树或会话，不用裸 `git stash`。
6. Morii 说「安静点」时，立刻停掉渲染、编译和全量测试，只做资料与文档。

## 6. 验收底线

一单要合入本线，这些都要实跑，报告写真实退出码：

- `pnpm check`、`pnpm build`。
- 设好 `SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs`，在 `packages/rail-3d-assets` 里直接跑 `npx vitest run`。经 `turbo` 或根目录 `pnpm test` 跑时读不到这个变量，GLB 用例会全部**跳过**，不能算通过。
- 改到 `apps/web`、`station-3d` 或 `world-3d-*` 的，跑 Chromium **全部** e2e，不能只跑相关的几条。
- 车模：`audit.py`、`gltf-validator` 0 错 0 警；四角度审片图对照实拍逐条写「实拍 / 模型 / 结论」。
- 车模汇合前必须交一张**实车与模型并排的拼图**：正面、四分之三、侧面、灯组、客室各一对，左实车、右模型，机位尽量一致。轮廓、面罩形状、下裙、灯组、车窗形状有一眼能看出的差别就不算完成。只有模型图的不验收。
- 没跑的写「未运行」，看不出来的写「未核实」，不写「全绿」。

## 7. 汇报格式

每条线只维护一份 `lanes/<本线>/STATUS.md`，每次合入、受阻或额度将尽时更新。施工分支不推送：

```md
# <线名> 状态 · <YYYY-MM-DD HH:mm>
本线 HEAD：<sha>；已并入 integration/phase-4：<sha>
| 单号 | 状态 | 会话 | 分支 HEAD | 合入本线 | 检查结果 | 未核实 |
## 待汇合
<本批合并提交、要点、代表图路径（每款最多 4 张）>
## 请求
<契约、共用文件、需要 Morii 决定的事>
## 下一步
```

## 8. 队列与续工

12 月 29 日起，Gemini 依[临时主控手册](gemini/HANDOFF.md)自主派单、复核、续单，最多两个施工会话。Codex 按[滚动队列](codex/INBOX.md)保持两条长线施工并行。两条线夜间都不自动续跑。下方旧排期中关于 Codex 和 Gemini 的安排由本段及各自最新派单取代。

### 原有排期

1. **两条轨道同时走**。用 Blender 的单和不用 Blender 的单各保持至少一单在做。显卡或内存轮不到时，去做不用 Blender 的单，不算停工理由。

   | 主控 | 用 Blender | 不用 Blender |
   |---|---|---|
   | Claude | E2 | S8、S12-A/B/C、S13 |
   | Gemini | D1、D2、D3 | S5-G |
   | Codex（单线程，两边轮着来） | C2、E1 | S6-I、S14 |

2. **额度窗口用尽不等于收工**。5 小时窗口用到约 90% 时，让各会话提交并写好 `STATUS.md`；窗口一重置就在原会话续工，不等第二天。应用有定时或自动化工具的，给自己排一次续工；没有的，在 `STATUS.md` 第一行写明几点重置，由 Morii 叫一声。
3. **省额度**：主控用中档推理，施工会话只在自由曲面和难算法上用最高档。同时开的会话数按剩余额度定。
4. **队列剩不到两单时**（只对 Gemini；Codex 已定收线，不用提），在 `STATUS.md` 的「请求」里提议三个候选，写清范围、写区和好处。等答复期间，可以直接认领下面的待领项，认领时在 `STATUS.md` 写一行：
   - Firefox 与 WebKit 跑一遍全量 e2e，只查明原因，不改产品代码。
   - 在真实浏览器里测各城走廊与各车模的帧率和显存，出一份数据表。
   - 互相审片：拿实拍核对另一条线已合入的车，只写意见，不改文件。
   - [README](../README.md) §6 遗留事项里没有归属的条目。
