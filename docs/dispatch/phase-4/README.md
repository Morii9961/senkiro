# Phase 4 · 全国化、通票回本、多端同步与全车系精模（Public Beta）

| 项目 | 内容 |
|---|---|
| 主控 | **P4-Coord**，Claude Opus 5.6 · XHigh，Claude 完全自托管编排 |
| 集成线 | `integration/phase-4`，工作树 `E:\SENKIRO\worktrees\integration-phase-4` |
| 分叉基线 | `38ba910`（自 `integration/phase-3.5-3d`，含 Phase 3.5 Round 2、3D V3 Wave 0/1 与 R2 车模标杆） |
| 上位规范 | [总规划 Phase 4](../../plan-v1.0.md) · [主控交接总纲](COORD-HANDOFF.md) · [交接总规程](../HANDOFF_PROTOCOL.md) |
| 看板 | [BOARD.md](BOARD.md) · [board.json](board.json) |

---

## 1. 波次总表

| 波次 | 单号 | 内容 | 模型 | 前置 |
|---|---|---|---|---|
| W0 | [P4-W0-S1](w0-s1-contracts.md) | 冻结同步、通票与长距离运价、仓外资源包三组契约；复核两条计时脆弱用例 | Opus 5.6 · XHigh | 无 |
| W0 | [P4-W0-R1](w0-r1-fleet-research.md) | 首批六款车型的实车照片、尺寸与席位来源 | Sonnet 5.6 · High | 无 |
| W0 | [P4-W0-R2](w0-r2-fare-research.md) | 都区市内、途中下车、分割票条文与 8 款通票官方条款 | Sonnet 5.6 · High | 无 |
| W0 | [P4-W0-R3](w0-r3-city-research.md) | 重点城市的 PLATEAU、GTFS/ODPT 许可与站内图来源 | Sonnet 5.6 · High | 无 |
| W0 | [P4-W0-R4](w0-r4-r5-fleet-research.md) | 首批三款车的照片缺口，关东与新干线车系实车资料 | Sonnet 5.6 · High | 无 |
| W0 | [P4-W0-R5](w0-r4-r5-fleet-research.md) | 关西、中京与北海道车系实车资料 | Sonnet 5.6 · High | 无 |
| W0 | [P4-W0-R6](w0-r6-hub-research.md) | 涩谷、池袋、品川、博多站内图来源 | Sonnet 5.6 · High | 无 |
| W1 | [P4-S1](s1-japan-tiles.md) | 全国车站、市区町村与线路属性，PMTiles 管线，时刻表适配器 | Opus 5.6 · High | 无 |
| W1 | [P4-S2](s2-sync-backend.md) | Hono + Drizzle + Better Auth 后端与 HLC 幂等同步 | Opus 5.6 · XHigh | W0-S1 |
| W1 | [P4-S3](s3-pass-longfare.md) | 都区市内、途中下车、分割票核验与 8 款通票回本引擎 | Opus 5.6 · XHigh | W0-S1、W0-R2 |
| W1 | [P4-S5-A](s5-a-e235-1000.md) | 抽取 R2 工艺模板，交付 E235-1000 | Opus 5.6 · High | 无 |
| W1 | [P4-S5-B](s5-b-seat-layout.md) | 2D 席位布局数据与 SVG | Opus 5.6 · High | 无 |
| W1 | [P4-S6-A](s6-a-yokohama.md) | 横滨六社复合体站内 3D 数据包 | Opus 5.6 · XHigh | 无 |
| W1 | [P4-S6-C](s6-c-city-packs.md) | 京都、横滨、名古屋与大阪难波的 `CityPackConfig`（神户、函馆无 PLATEAU，合流后另开） | Opus 5.6 · High | W0-R3 |
| W2 | [P4-S6-D1](s6-d-hubs.md) | 名古屋、札幌（含大通）站内 3D | Opus 5.6 · High | S6-A |
| W2 | [P4-S6-D2](s6-d-hubs.md) | 难波、三宫站内 3D | Opus 5.6 · High | S6-A |
| W2 | [P4-S6-D3](s6-d-hubs.md) | 东京・大手町站内 3D | Opus 5.6 · XHigh | S6-A |
| W2 | [P4-S5-A-R1](s5-a-r1-displays.md) | E235-1000 方向幕与车内屏按实车重做 | Opus 5.6 · High | S5-A |
| W2 | [P4-S5-C](s5-c-fleet-batch-1.md) | E233-0 与阪急 9300：不锈钢通勤车与涂装车两类标杆 | Opus 5.6 · XHigh | S5-A、W0-R1 |
| W2 | [P4-S4](s4-pass-profile-ui.md) | 通票地图、回本工作台、账户同步界面，行李与通票优先路线 | Opus 5.6 · High | S2、S3 |
| W3 | [P4-S6-B1](s6-b1-city-tiles.md) | 城市编译器加固，京都、横滨、名古屋、难波、梅田、札幌六城走廊瓦片 | Opus 5.6 · High | S6-C、3D V3 合流 |
| W3 | P4-S6-B | 重点城市实景接入：瓦片、地下站台、列车与案内板 | Opus 5.6 · High | S6-B1、S6-E、S7 |
| W3 | [P4-S6-F](s6-f-hubs-wiring.md) | 横滨、名古屋、札幌、难波、三宫、东京、博多、品川、池袋、涩谷接入网页，站内 3D 与实景站台互跳 | Opus 5.6 · High | S6-A、D1–D3、G1–G4、3D V3 合流 |
| W3 | [P4-S6-E](s6-e-underground-platform.md) | 日本地下站台通用高精套件 | Opus 5.6 · High | S5-A、3D V3 合流 |
| W3 | [P4-S5-C2](s5-c2-c3-fleet-batch-2.md) | N700S | Opus 5.6 · XHigh | S5-C、S5-A-R1、W0-R4 首次合入 |
| W3 | [P4-S5-C3](s5-c2-c3-fleet-batch-2.md) | 225 系 100 番台、E259 | Opus 5.6 · High | S5-C、S5-A-R1、W0-R4 首次合入 |
| W3 | [P4-S7](s7-station-systems.md) | 各社风格的三段式站台案内板与动态设施 | Opus 5.6 · High | 3D V3 合流 |
| W4 | [P4-S6-G1](s6-g-hubs.md) | 博多站内 3D | Opus 5.6 · High | S6-D1、W0-R6 |
| W4 | [P4-S6-G2](s6-g-hubs.md) | 品川站内 3D | Opus 5.6 · High | S6-D1、W0-R6 |
| W4 | [P4-S6-G3](s6-g-hubs.md) | 池袋站内 3D | Opus 5.6 · High | S6-D1、W0-R6 |
| W4 | [P4-S6-G4](s6-g-hubs.md) | 涩谷站内 3D | Opus 5.6 · XHigh | S6-D1、W0-R6 |
| W4 | P4-S5-D | 剩余车系批产（含 C-Tier 1 需要的 323 系与 Y500 系） | Opus 5.6 · High | S5-C2、S5-C3、W0-R4、W0-R5 |
| W4 | P4-EXIT | 全国制霸统计、全栈联调与 Exit Gate 4 | Opus 5.6 · XHigh | 其余全部 |

**并发不设上限**（Morii，2026-12-22）。前置已满足的单立即开工；没有派单书链接的单，由主控在前置落定后补写。

## 2. 2026-12-22 开工决定

1. **模型**：只有明确的轻量活（调研、补测试、只读审片、文档整理）用 Sonnet 5.6 · High，其余一律 Opus 5.6。
2. **重置卡**：只由 Morii 使用，主控与施工会话都不得操作。
3. **P4-S1 是增量**：`packages/data-japan/tiles/japan-national.pmtiles`（Phase 3.5 产物，足迹地图正在使用）保留原样；新瓦片全部放仓外。
4. **车模 GLB**：先放仓外 `SENKIRO-packs\p4-fleet\`，Git 只收 Blender 源码、清单和 SHA-256。估算依据：E235-000 三节合计 58.5 MiB，其余 24 款按此约 1.4 GiB。Morii 若改回入库，再由主控补提交。
5. **数据库验证**：本机没有 Docker 与 PostGIS，单元与集成测试用 PGlite 及其 PostGIS 扩展。`docker compose up` 须等 Docker 装好后实跑，此前一律标记「未验证」。
6. **派单形式**：每单开一个独立会话，直接在该单的工作树里施工，不用子代理。主控按派单书设定模型与推理档，会话编号记在 `board.json` 的 `session` 字段；返修发回原会话。首批八单曾短暂以子代理启动，Morii 要求后改为独立会话，工作树里的草稿已保留。
   - **由桌面版建工作树**（Morii 2026-12-22 同意，目的是不必每单手动点「信任工作区」；P4-S6-C 试行时 Morii 不在电脑前，会话照常开工，此后各单照用）：`start_session` 的 `cwd` 填 `E:\SENKIRO`，`use_worktree: true`，`source_branch: integration/phase-4`，`branch_name` 填该单短名。主控不再预先 `git worktree add`。
   - 桌面版把工作树建在 `E:\Workteree` 下，分支名会加 `claude/` 前缀和后缀。看板里未开工各单的分支与路径只是预定值，开工后按实际填写。
   - 开工后主控核对工作树路径、分支、基线提交和模型，再 `git worktree lock`，并更新 `board.json`。派单书写「以会话实际目录为准」。
   - 应用只在 Morii 本人发话的那一轮允许开会话；由会话通知触发的轮次会拒绝，而提案卡片不能指定基线分支。所以新单都要等 Morii 说一声再开。
   - 不改 `.claude.json` 预写信任。

## 3. 施工会话共同规则

每份派单书都默认包含本节。

1. **只在自己的工作树里工作**。所有命令用绝对路径或 `git -C <工作树>`；不推送、不动其他工作树（合入时例外，见第 11 条），不使用 `git stash`。工作树由主控加 `git worktree lock`；写完一段就提交，不攒未提交的内容。
2. **只改派单书列出的 `ownedPaths`**。需要改别处时写进报告的 `## Contract Requests`，由主控处理。
3. **禁改区**（3D V3 已在 `d128265` 合流；下列路径只有派单书 `ownedPaths` 写明的单可以改，`v3-*` 与 `docs/dispatch/phase-3.5/**` 任何单都不改）：
   - `packages/world-3d-runtime/**`、`packages/world-3d-renderer/**`、`apps/web/src/modules/rail-3d/**`、`apps/web/vite.config.ts`、`apps/web/package.json`（P4-S4 例外：只加派单书写明的两行依赖）
   - `packages/rail-3d-assets/` 下的 `assets/glb/v3-*`、`blender-src/v3-fleet-station/**`、`src/manifests/v3-fleet-station.ts`、`tests/v3-fleet-station.test.ts`
   - `docs/dispatch/phase-3.5/**`、根目录配置与 `pnpm-lock.yaml`
4. **依赖安装**：不新增依赖时用 `pnpm install --frozen-lockfile --prefer-offline --ignore-scripts`；新增包或依赖时用 `pnpm install --no-lockfile --prefer-offline --ignore-scripts`，锁文件由主控统一重锁。提交前确认 `pnpm-lock.yaml` 没有改动。
5. **Turbo 缓存**：设 `$env:TURBO_CACHE_DIR = '<工作树>\.turbo\cache'`。
6. **诚实数据**：
   - 查不到的值写 `null`，并说明查过哪里；不推测，不拿相近车型或车站顶替。
   - 每条事实带来源网址、查阅日期与许可。
   - 照片只用来观察，不入库；禁止商业商标 Logo。
7. **大文件不进 Git**：`.pmtiles`、`.senk3d`、P4 车模 `.glb`、渲染图和原始下载。渲染与证据图放 `E:\Workteree\SENKIRO-evidence\2026-12-22\<单号>\`。
8. **提交**：每完成一个里程碑，本包测试通过后提交一次。正文空一行后只写一行署名，按实际模型二选一：
   - `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`
   - `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`

   提交后用 `git log -1 --format="%(trailers:unfold)"` 核对只有这一行。
9. **报告**：按交接总规程 §4 写到派单书指定路径，只写真实跑过的命令与退出码，没跑的单独列出。
10. **回交**：最后一条消息用中文，写明状态、分支 HEAD、每条验证命令的结果、偏离派单的地方和未解决的问题。不贴图片，不贴大段日志。
11. **自己合入**（Morii，2026-12-22：「以后所有的都是，检查合并也是你的工作之一」）。做完的会话自己检查并合入 `integration/phase-4`，不碰 `main`，不推送。此条取代早先派单书里的「不合并」。步骤：
    1. 在 `E:\SENKIRO\worktrees\integration-phase-4` 确认没有进行中的合并、暂存区为空；主控未提交的文件不动。
    2. 用 `git merge-tree --write-tree` 预演，无冲突再 `git merge --no-ff`；合并提交不带署名。有冲突就停下，交主控处理。
    3. 改过依赖的，合入后运行 `pnpm install --lockfile-only --prefer-offline --ignore-scripts`，单独提交锁文件，带一行署名。
    4. 在集成树跑 `pnpm check`、`pnpm test`、`pnpm build`。失败先判断是不是本单引起；是就在自己分支修好再合一次。
    5. 回交时写明合并提交号和三条命令的退出码。看板、指令盘与推送由主控处理。
12. **完工后主动汇报**（Morii，2026-12-23）。合入并检查完，用 `SendMessage` 发给主控会话 `local_67448231-5a02-4f92-818a-d35f7119e113`，不要只在自己的会话里写总结。
    - 第一行写「<单号> 已完工并合入，合并提交 <SHA>」；正文写三条命令的真实退出码、偏离派单之处和未核实的部分。
    - 卡住时第一行写「<单号> 受阻」和原因。只是等后台任务时不发。
    - 主控收到后即复核、登记、推送；下一单的前置与额度都满足时直接开新会话，不再逐单请示。外观终审、重大契约决定和额度到 90% 仍要请示。
13. **渲染锁**。本机只有一块显卡，Cycles 渲染一次一个进程。渲染前用 `New-Item -ItemType Directory E:\Workteree\.blender-render.lock` 取锁（目录已存在即为别人在用），在里面写 `owner.txt`：单号与开始时间。一批渲染完立即删除自己的锁，不占着锁改模型。
    - 只删自己建的锁。锁还在但连续 10 分钟没有 `blender` 进程的，可以接管，并在报告里记一笔。
    - 构建、审计和本包测试不用取锁；全量测试另取第 14 条的锁。
14. **全量测试锁**（2026-12-23 起）。几个会话同时跑全量 `pnpm test` 会占满内存，让大批用例超时。跑全量测试前，在自己的工作树和集成树都一样，先用 `New-Item -ItemType Directory E:\Workteree\.full-test.lock` 取锁，写 `owner.txt`（单号与开始时间），跑完立即删除。
    - 取不到锁就先做别的，稍后再试。只删自己建的锁；锁超过 20 分钟且没有 `vitest` 进程的可以接管，并在报告里记一笔。
    - 只跑自己包的测试、`pnpm check` 和 `pnpm build` 不用取锁。
    - 仍有用例超时的，等空闲后单独重跑该文件，两次结果都写进汇报；断言失败不能当超时处理。

## 4. 仓外资源包协议

根目录 `E:\Workteree\SENKIRO-packs\`，线上对应 Cloudflare R2 或任意支持 HTTP Range 的静态服务。

| 目录 | 内容 |
|---|---|
| `<cityId>\` | 城市 3D 瓦片，沿用编译器的 `pack-manifest.json` |
| `tiles\japan\<version>\` | 全国 PMTiles |
| `p4-fleet\<series>\<version>\` | 车模 GLB |

每个包根目录都有 `pack-index.json`，形状冻结如下，由 P4-W0-S1 实现校验器：

```json
{
  "schemaVersion": 1,
  "packId": "p4-fleet/jr-east-e235-1000",
  "kind": "fleet-glb",
  "version": "2026.12.22-1",
  "files": [
    { "path": "lead.glb", "bytes": 0, "sha256": "<64 位小写十六进制>", "mediaType": "model/gltf-binary" }
  ],
  "attributions": [{ "text": "", "url": null, "license": "" }],
  "builtFrom": { "commit": "<sha>", "command": "" }
}
```

`kind` 取 `pmtiles`、`city-3d` 或 `fleet-glb`。文件缺失或校验不符时必须报错，不得静默换成别的内容。

## 5. 与 3D V3 的合流点

**已合流**（2026-12-24）：3D 线封板提交 `f209c38` 以 `d128265` 合入。冲突只有字体子集、指令盘两个生成文件与 `COORD-HANDOFF.md`；字体在 `92740a2` 重新生成，交接文档取 3D 线版本（内容多一节 §7），锁文件无需改动。3D 线写区与对方逐字节一致。

3D 线转来的四项延续工作：

| 项目 | 归属 |
|---|---|
| 站内 3D 全屏时显示「进入该站台 3D 实景」 | P4-S6-F |
| 编译器解析跳转的请求补重试 | P4-S6-B1 |
| 外部瓦片包的主机上线前配置跨域读取（CORS） | P4-EXIT；开通 R2 需 Morii 操作 |
| 代々木走廊边两栋约 38 m 的楼（`6677/-47_-137` 的 #64、#7）因估算走廊伸进 2.5 m 没有画 | P4-S6-B 视情况处理，不阻塞 |

## 6. 合入点

每次合入后由主控在此记录 SHA 与实测结果。

### 6.1 第一批（2026-12-22）

| 单号 | 分支头 | 合并提交 |
|---|---|---|
| P4-W0-S1 契约 | `0ed9f6e` | `3e02cf8` |
| P4-W0-R1 首批车型资料 | `b460acd` | `aeb6308` |
| P4-W0-R2 运价与通票条款 | `06ab8bb` | `c238932` |
| P4-S1 全国车站与瓦片 | `8b28884` | `fe71cff` |

重锁提交 `d59355d`。随后又合入两单：

| 单号 | 分支头 | 合并提交 | 合入者 |
|---|---|---|---|
| P4-S6-A 横滨站内 3D | `b562c73` | `c893d31` | 施工会话。`pnpm check`、`build`、`test` 均退出 0，2,232 条测试 |
| P4-S5-B 席位布局 | `db10ee9` | `7cd30ca` | 主控。Biome 与 `turbo run typecheck test build` 均退出 0，2,275 条测试 |
| P4-W0-R3 城市数据与许可 | `e1de95b` | `108c3c2` | 施工会话。只改文档，`pnpm check` 退出 0 |
| P4-S5-A 车模模板与 E235-1000 | `690cb1e` | `7ce67e9` | 施工会话 |
| P4-S2 同步后端与客户端 | `736d47a` | `7884756`，重锁 `9e3e6f2` | 施工会话 |
| P4-S3 长距离运价与通票 | `d7360c1` | `b0e98b2`，重锁 `7365498` | 施工会话 |
| P4-S6-C 城市包配置 | `3539a2f` | `fd4f517` | 施工会话 |
| P4-S6-D2 难波、三宫站内 3D | `41a929e` | `22ea288` | 施工会话 |
| P4-S5-A-R1 E235-1000 方向幕返修 | `12d08ac` | `b747d20` | 施工会话 |
| P4-S6-D1 名古屋、札幌站内 3D | `4605afc`；时限返修 `95f692c` | `edbf821`、`e18cfdc` | 施工会话 |
| P4-W0-R6 涩谷、池袋、品川、博多资料 | `4e00f5f` | `bf1d822` | 施工会话。只改文档，集成树 `pnpm check` 退出 0 |
| P4-S6-D3 东京・大手町站内 3D | `8af0ee5` | `d31ab5c` | 施工会话 |
| P4-W0-R4 首批三款车资料缺口 | `e7e9c27` | `9463714` | 施工会话。只改文档；其余车型做完再合一次 |
| P4-S6-G2 品川站内 3D | `08961d0` | `88c8361` | 施工会话 |
| P4-S6-G1 博多站内 3D 与公共录入工具 | `cc73f11` | `41c94f9` | 施工会话 |
| P4-S5-C E233-0（M2） | `bb199d8` | `f038945` | 施工会话；阪急 9300 做完再合一次 |
| P4-W0-R4 关东与新干线其余车型 | `461d70a` | `0b2f8dd` | 施工会话。只改文档；缺的视角补查后再合一次 |
| P4-S4 通票工作台、覆盖地图与账户同步界面 | `96558f3` | `e34aba2` | 施工会话；依赖由它在 `ed2e165` 重锁 |
| 3D V3 整体合流（`integration/phase-3.5-3d`） | `f209c38` | `d128265` | 主控；字体子集在 `92740a2` 重新生成 |
| P4-S6-G3 池袋站内 3D | `161b93e` | `0766178` | 施工会话 |
| P4-S6-G4 涩谷站内 3D | `6d6cf1f` | `69dd2a1` | 施工会话 |
| P4-W0-R5 关西、中京与北海道车系资料 | `34f6ed6` | `1a9c913` | 施工会话 |
| P4-S6-B1 编译器加固（M1、M2；六城瓦片待续） | `b47333c` | `b47333c` | 施工会话 |

后三单由主控在 `7365498` 上复核（2026-12-23 04:41）：28 个提交署名逐笔合规，没有瓦片、模型或图片进 Git；Biome 退出 0（1,307 个文件）；`turbo run typecheck test build` 退出 0，81 个任务全部取自施工会话刚跑完的缓存，共 2,752 条测试通过、22 条跳过；设了 `SENKIRO_PACKS_DIR` 的车模包测试实跑 14 条全过；网页入口包 602.42 kB，没有变大。

S6-C 由主控在 `fd4f517` 上复核（2026-12-23 11:00）：Biome 与 `turbo run typecheck test build` 退出 0，2,789 条测试通过（结果取自施工会话刚跑完的缓存）；四城试编瓦片用 `verify` 重新校验，全部退出 0。

S6-D2 由主控在 `22ea288` 上复核（2026-12-23 12:19）：四笔实做提交署名合规；Biome 退出 0（1,333 个文件）；`turbo run typecheck test build` 退出 0（81 个任务，全部取自施工会话的缓存）；`data-stations` 61 条测试不走缓存重跑通过。

S5-A-R1 与 S6-D1 由主控在 `edbf821` 上复核（2026-12-23 17:10）：九笔实做提交署名合规，三笔合并无署名；改动只在各自的 `ownedPaths` 内，没有二进制文件；Biome 退出 0（1,357 个文件）；设了 `SENKIRO_PACKS_DIR` 的 `p4-fleet` 测试实跑 17 条通过。`turbo run typecheck test build --continue` **退出 1**：81 个任务通过 77 个，当时八个会话同时在跑，内存只剩约 1.7 GB。没过的四个包两单都没有改动：

- 单独重跑后，`rail-3d-scene` 13 条与 `data-japan` 5 条全部通过。
- `fare-engine` 的 `pass-comparison.test.ts` 属性测试仍有 2 条超过 5 秒：「never gets cheaper through a supplement」与「never loses advantage through one more covered ride」。
- `apps/web` 仍有 4 条超过 5 秒：`p35v2-footprint`「lights by line only…」、`ride-entry`「rolls back a mixed-date SQLite batch…」、`atlas-camera`「restores saved camera…」与「centers on the returning station…」。
- `data-stations` 不走缓存重跑，85 条中 2 条超时：`sapporo`「checks all 3782 ordered platform and exit pairs in standard mode」与 `hubs` 里新宿的「checks all ordered node pairs in step_free mode」。S6-D1 已加 60 秒时限并合入 `e18cfdc`；难波的同类用例在繁忙时也会超过 5 秒，由 P4-S6-G1 补。

第一轮里网页另有两条是找不到或重复找到元素（`p35v2-footprint`「greys out the six regions…」与 `shell`「opens the Route panel…」），单独重跑没有再出现，其余全部是超时。电脑空闲后要在同一提交或之后的提交上补一次全量测试。

两单施工会话随后的回执（没有由主控重跑）：

- 集成树 `pnpm check` 与 `pnpm build` 退出 0；整套 `pnpm test` 跑了多次，没有一次退出 0。最后一次在 `0c7e62a` 上逐包串行，49 个任务过 48 个，只有 `apps/web` 失败 3 条：2 条超时，1 条是 `shell`「opens the Route panel…」等不到「出发」框（`findByRole` 默认只等 1 秒）。
- 限制并行数后单独跑，`web` 358 条、`fare-engine` 569 条、`rail-3d-scene` 115 条、`data-japan` 94 条、`data-kansai` 82 条、`route-engine` 47 条，均退出 0。
- `local-db` 的 `sync-merge`「ends where the whole log does…」单独跑也要约 5 秒，正好卡在上限。已转 P4-S4 放宽。

S6-D3 由主控在 `d31ab5c` 上复核（2026-12-23 17:35）：六笔实做提交署名合规，三笔合并无署名；没有二进制文件；Biome 退出 0（1,369 个文件）；`data-stations` 不走缓存限 3 个并行，97 条全部通过。施工会话随后回执（主控没有重跑）：同一提交上 `pnpm check`、`pnpm build` 退出 0；`pnpm test` 第一次退出 1，只有 `fare-engine` 的 `pass-comparison`「never loses advantage through one more covered ride」超过 5 秒；随后 `turbo run test --continue --concurrency=2` 退出 0，49 个任务全过，其中 45 个取自缓存，2,854 条通过、11 条跳过。这是集成线上第一次整套全绿，但大部分来自缓存，不走缓存的全量测试仍欠一次。

W0-R4 首次合入由主控复核（2026-12-23 22:00）：三笔实做提交为 Sonnet 署名，合并无署名，只改两份文档。施工会话自报集成树 `pnpm check`、`pnpm build` 退出 0；`pnpm test` 两次、逐包串行一次都退出 1，失败的是 `data-kansai` 的 municipalities（5 秒）、`rail-3d-scene` 两条反复挂载释放（20 秒）、`fare-engine` 的 pass-comparison（5 秒），三个文件单独跑全过。`data-kansai` 一条已转 P4-S4 放宽；`rail-3d-scene` 等 3D 合流后再看。

S6-G2、S6-G1、S5-C（E233-0）与 W0-R4 第二批由主控在 `88c8361` 至 `0b2f8dd` 上复核（2026-12-23 22:50）：实做提交各有一行署名，合并无署名；没有二进制文件，没有碰 3D 线的写区；Biome 退出 0（1,396 个文件）；类型检查 27 个任务通过（取自缓存）；`data-stations` 不走缓存 123 条、设了 `SENKIRO_PACKS_DIR` 的 `rail-3d-assets` 139 条全部通过。

S6-G2 自报集成树 `pnpm check`、`pnpm build` 退出 0，`pnpm test` 两次都退出 1，停在 `route-engine`；拆开单独跑，除 `fare-engine` 那条已知超时外都能通过。`route-engine` 的 benchmark 是断言失败：p95 为 106–145 毫秒，上限 100，机器空闲时 9–104 毫秒。先不放宽这个上限，等电脑空闲后重测。

S6-G1 与 W0-R4 第二批的回执（主控没有重跑）：集成树 `pnpm check`、`pnpm build` 都退出 0，`pnpm test` 都退出 1，起因都是 `fare-engine` 的 `pass-comparison` 超过 5 秒。R4 逐包串行全跑，49 个任务只有它失败；S6-G1 把时限放到 60 秒后 569 条全过，那一条繁忙时用了 10.9 秒，已请 P4-S4 改为 60 秒。S6-G1 另跑 `apps/web`，有 6 个文件超时或等不到界面元素，单进程重跑 75 条全过。

S4 由主控在 `ed2e165` 上复核（2026-12-24 09:25）：十一笔实做提交与一笔锁文件提交署名合规，合并无署名；六个时限文件只改时限与等待时间，没有改断言；锁文件只多派单书允许的两行依赖；没有密钥；Biome 退出 0（1,444 个文件）；新增的网页测试 46 条、路线偏好测试 2 条实跑通过。分支自报 `pnpm check`、`pnpm test`（50 个任务，43 个取自缓存）、`pnpm build` 退出 0，入口首包 191.57 kB gzip，真实 PostgreSQL 联调与浏览器用例通过。集成树的全量测试因 04:34 关机中断，施工会话早上在 `ed2e165` 上补跑（主控没有重跑）：`pnpm check`、`pnpm test`、`pnpm build` 都退出 0，50 个测试任务中 14 个实跑、36 个取自缓存，没有失败用例。不走缓存的全量测试仍欠一次。浏览器用例只在分支上跑过；`p35v2-entry`「station entry placeholders fit…」失败过一次，之后 7 次都通过，原因没有查明。

3D V3 合流由主控在 `92740a2` 上验证（2026-12-24 09:55）：3D 线全部提交署名合规；Biome 退出 0（1,515 个文件）；类型检查与构建 56 个任务退出 0（41 个取自缓存）；`fonts:check` 退出 0（9 个子集，2,480 个汉字）；入口首包 188,845 字节（184.4 KiB）gzip，低于 200 KiB。**不走缓存的全量测试**（`turbo run test --force`，带 `SENKIRO_PACKS_DIR`）55 个任务全部实跑通过，用时 62 秒，此前欠的一次已补上。 随后在 Chromium 上跑受影响的 12 个浏览器用例文件：89 条通过，1 条失败（`p4-passes` 回本对比，第三程选站时候选没有出现）；单独重跑三遍仍失败两遍，不是机器负载，已退回 P4-S4 原会话修。

S6-G3 由主控在 `0766178` 上复核（2026-12-24 10:05）：六笔实做提交署名合规，两笔同步合并与合入提交无署名；只改池袋数据包、导出与报告；Biome 退出 0（1,528 个文件）；`data-stations` 类型检查退出 0、137 条测试实跑通过。施工会话自报集成树 `pnpm check`、`pnpm test`（55 个任务，45 个取自缓存）、`pnpm build` 退出 0。

S6-B1 的 M1、M2 由主控在 `b47333c` 上复核（14:30）：两笔提交署名合规，只改编译器；Biome 与类型检查退出 0；编译器 186 条测试实跑通过。

S6-G4 由主控在 `619dc2d` 上复核（14:38）：八笔实做提交署名合规，两笔同步合并与合入提交无署名；只改涩谷数据包、导出、报告，并删除两个转出文件，没有残留引用；Biome 退出 0（1,541 个文件）；`data-stations` 类型检查退出 0、152 条测试实跑通过。施工会话的全量测试第一次退出 1（`route-engine` 基准 116 毫秒，上限 100，机器负载），重跑 55 个任务全部通过；主控单独重跑该基准通过。

W0-R5 由主控在 `1a9c913` 上复核（14:45）：十八笔提交都是一行 Sonnet 5.6 署名，合并无署名；只新增资料单与报告。施工会话自报 240 个来源网址全部可访问，`pnpm check` 退出 0。

以下均在 `d59355d` 上实跑：

- `biome check --error-on-warnings .`：退出 0，1,178 个文件。
- `turbo run check typecheck test build --continue`（无缓存，另有四个会话同时施工）：**退出 1**，105 个任务通过 104 个。失败的是 `apps/web` 的三处测试：`slots-integration` 的预加载钩子超过 10 秒，`p35v2-footprint` 与 `shell` 各一条。
- 三个文件单独重跑：退出 0，45 条通过。
- `turbo run typecheck test build --continue`（热缓存）：退出 0，75 个任务，共 2,220 条测试；网页测试 358 条为实跑，其余取自上一轮缓存。
- 仓外瓦片包：索引、字节数与 SHA-256 全部相符；`scripts/tiles/verify.ts` 首次以原生崩溃码 `0xC0000409` 退出且无输出，随后三次均退出 0，读回 9,515 站与 1,898 个市区町村。

未跑：`pnpm test:e2e`、真实 PostgreSQL、R2 部署。

**留待处理**

1. 冷缓存加高并发时，上述网页测试会偶发超时；`shell` 那条在基线 `c21d4c8` 上也能复现。由下一个改动 `apps/web` 的单（P4-S4）给它们加显式超时，不改断言。2026-12-23 17:05 又有同类超时，用例名见 §6.1 的 R1 与 D1 复核记录，已转 P4-S4。
2. 网页端 `nodeId` 写死为 `web_journey`。P4-S2 提供安装标识与旧操作换号，P4-S4 接线；接好之前不开放同步。
3. JR 武藏小杉的南武线站台在 N02 中是另一站组，目前有自己的 ID。是否与既有 ID 合并待定。
4. 契约 `ServiceGraph` 没有运行日历字段，适配器另行返回；接真实时刻表前补契约。
5. 三个调研工作树在 2026-12-22 16:36 前后被清空并从 Git 注销，已提交内容没有丢失，来源未查明。施工中的工作树此后一律加锁。
6. 神户、函馆没有 PLATEAU 数据，现行 `plateauDatasets` 至少要一项。3D V3 合流后另开一单，决定是否放宽格式并改用 OSM 轮廓加 DSM 高度；神户 DSM 的许可写法前后不一致，用之前先核实。
7. 调研列出的账号与密钥（ODPT、G 空間情報センター）都没有注册，要用时由 Morii 决定。京都市营地铁时刻表的下载要提交表单，本单没有提交；函馆市电数据按 ODPT 基本许可不得再分发，不能进仓库。
8. 站内图条款普遍不允许转载。站内 3D 只取图上的事实并自行绘制示意，不收录原图；P4-S6-A 已按此执行。
9. **同步（S2）**：`docker compose up`、`pg_dump` 备份恢复、GitHub 与 Google 真实登录、真实浏览器通行密钥都没有验证。没有邮件服务，忘记密码无法找回，界面要说明。换账户必须先得到用户同意。
10. **运价（S3）**：全国营业公里没有数据，缺公里数的长距离票一律返回 `MISSING_DATA`。Tokyo Subway Ticket 的购买资格只读到搜索引擎收录的文字，上线前要人工打开官网核对。
11. **下一版契约**：S2 报告 §6 四条，S3 报告 §4 十二条。S4 开工前先挑出界面必需的（购买日、限流错误码、集团发行者），其余再议。
12. **车模（S5-A）**：还没有在浏览器里加载过，帧率与显存未测。默认的 `pnpm test` 会跳过 GLB 测试，验收时要设 `SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs`。现行包是 `jr-east-e235-1000\2026.12.23-2`，两个旧包没有删除。
13. **城市包（S6-C）**：编译器读不了解压后超过 512 MB 的 GML，横滨因此不能用 `--scope bbox`，默认走廊范围不受影响；合流后改成分段解析。难波北纬 34.6667° 以南没有 LOD2 建筑。四城都只试编过一块瓦片，全量编译、接缝与画面未验证。走廊折线只用来选瓦片，不能当轨道。
14. 编译器的默认客户端标识已是通用名（`9738959`），合流后仍有效。
15. **站内 3D（S6-D2）**：JR 三ノ宮取不到现行官方图，用的是 2018 年以前的无障碍图加新闻，车站仍在施工；JR 难波改札内的楼梯扶梯没有资料。拿到新图后复查。契约缺口五条见该报告 §4，其中「列车接入时一条轨道两侧站台」要在 P4-S6-F 之前定。
16. 站内数据包的公共录入工具已由 P4-S6-G1 移到 `packages/data-stations/src/hub-kit/`，移动前后十座枢纽的数据逐字节相同。`nagoya/hub-builder.ts` 与 `namba/hub-model.ts` 各留一行转出，涩谷已在 `481a62d` 删除。
17. `fare-engine` 的 `pass-comparison.test.ts` 有一条属性测试单独跑约 2 秒，全量并行时会超过 5 秒上限。由 P4-S4 放宽超时，不改断言。
18. **方向幕运行时**：`displays.json` 已写明每帧内容和号车的位置，但各帧停留时间与切换顺序没有查到，都是 `null`。把车模接进网页实景的单要先定轮换规则，并由运行时补号车。E235-1000 前面屏的默认帧由两张实拍合成，已在数据里注明。
19. **站内 3D（S6-D1）**：札幌站在施工，图是 2026-10-21 的，新干线工程推进后要复查。名古屋 7 处、さっぽろ 13 处、大通 22 处出入口在「只走电梯」时到不了，原因是出口本身没有电梯，出口之间的地面道路也没有图。名铁与札幌的部分无台阶路线标为「未核实」。契约请求六条见[报告](../reports/p4-hubs-nagoya-sapporo.md) §4。
20. **时刻表来源（W0-R6 顺带查到）**：福冈市交通局公开空港线与七隈线时刻表，许可为 CC BY 2.1 JP，不含站内结构。留给接真实时刻表的单，出处见[四站资料](research/hubs-tier0.md) §4.8。
21. **站内 3D（S6-D3）**，P4-S6-F 之前要定三件事：寻路器不限制穿过第三家公司的付费区，目前只靠数据保证，关掉推定连接又只走电梯时会穿过東京メトロ付费区；东京与大手町是两个独立枢纽登记，数据包合成一个，要定大手町从哪里打开；契约没有「同层坡道或半层台阶」这种连接。都营三田线、大手町三条 Metro 线与 JR 之间有一段路不知道有没有台阶，不能当作已确认的无障碍路线。
22. **站内 3D（S6-G2 品川）**：两座新干线站台与京急 1 番线之间的路线会经过 JR 东日本改札内。JR 官方图把这条无障碍路线连续画出，主控接受照实建模，这是「不穿过第三家付费区」的第一个例外（池袋见第 27 条）；两道换乘闸机连续使用要什么车票没有核实，界面不能承诺能直接换乘。京急仮駅舎在建，出新图后重核。`packages/data-kansai/src/kanto-preview/generated/kanto-meta.ts` 把 JR 东日本与京急的品川换乘登记成出站换乘，与两家构内图不符，由 P4-S6-F 从生成源改正。
23. **站内 3D（S6-G1 博多）**：JR 九州网站拒绝了这次访问，没有绕过，事实取自同一天的资料单；「7・8 番线直通 IC 检票口」没有写在哪一层，没有建。契约不能给单条番线标尽头，品川、博多都遇到，与第 21 条一起在 P4-S6-F 之前定。
24. **车模（S5-C E233-0）**：2 号车实车多一台折叠的备用受电弓，已请 S5-C 在阪急 9300 之后补一件；12 号车的车底设备排布与 1 号车不同，目前用 1 号车掉头代替。前面屏的列车番号由四趟车的字形拼成，已在数据里注明。
25. **通票与账户界面（S4）**：停在地图页时打开应用不会自动同步，要在 `main.tsx` 调用一次 `requestSync('open')`，3D 合流后由下一个改 `apps/web` 的单接上。回本对比只算关西，关东没有路线票价。通行密钥只能添加和登录，不能在界面里查看或删除。没有验证：GitHub 与 Google 真实登录、实体通行密钥、真实 429、Firefox 与 WebKit、网页与 API 分处两个子域。契约请求四条见[报告](../reports/p4-pass-profile-ui.md) §5。
26. **慢用例**：时限清单已由 S4 合入。`world-3d-motion` 与 `city-3d-compiler` 在机器繁忙时仍会超时，3D 已合流，由 P4-S6-B1 放宽 `city-3d-compiler` 的，由 P4-S7 放宽 `world-3d-motion` 的；`route-engine` 的基准上限 100 毫秒受负载影响，不放宽。
27. **站内 3D（S6-G3 池袋）**：只走电梯时，東口（中央）、東口（南）要经过西武付费区，西口（南）要经过东武付费区。两家官方图都把这条无障碍路线画出，主控接受照实建模，测试逐个点名；能否只为借道进站、要不要买票没有查到，界面按 P4-S6-F §2 第 3 条提示。东武构内图没有日期，メトロポリタンプラザ 中央电梯位置不明（没有建模），6 个限时出口没有时间。契约请求七条见[报告](../reports/p4-hub-ikebukuro.md) §4。
28. **全环配置（S6-B1）**：山手线全环与大阪环状线全环的配置只放在 `city-packs/`，没有登记为内置，网页和运行时都看不到。决定编全环时再登记，并先让 `world-3d-motion` 的用例改用真实线形，不拿站间直线当轨道；不得靠跳过环线或放宽阈值通过。
29. **站内 3D（S6-G4 涩谷）**：B2F 与 B3F 之间的坡道和动く歩道没有契约类型，没有建模，路线会绕走 B1F 或地面，由 P4-S6-F 补契约后补建。京王到其他各家的无台阶路线要走地面街道，是否平坦未核实。13 个没有电梯的出口在「只走电梯」时到不了。未确认事项 25 条，见 `src/shibuya/unconfirmed.ts`；契约请求见[报告](../reports/p4-hub-shibuya.md) §4。至此 S-Tier 0 的站内 3D 数据包全部完成（十处新建加新宿、梅田、京都）。
30. **车系资料（W0-R5）**，都由 P4-S5-D 的派单书处理：`rolling-stock` 的近铁 80000 席位数据，6、8 辆编组缺 サ80300（41 席）一节；阪神 1000 系实车有橙色与 Re Vermilion 两种涂装，默认用哪种开工前定；281 系、733 系、函馆 9600 的驾驶室没有找到照片，没有新资料就不做驾驶室。手册差异见[资料单](research/fleet-west.md) §12，与 §7.5 一并转 3D 线。

## 7. 写实质感标准

来源：3D 线 `001e9c5`，全文见 [COORD-HANDOFF.md](COORD-HANDOFF.md) §5，2026-12-22 由 3D 线主控同步。P4-S5、P4-S6、P4-S7 的派单书默认包含本节。

### 7.1 车辆（P4-S5）

1. **不锈钢车系**（E235、E233、225、315 等）沿用 W1-S4 R2 的 2048² 拉丝与喷砂不锈钢材质，不加清漆。
2. **涂装与金属漆车系**（京阪 8000、阪急 9300 / 2300、近铁 80000、E261、名铁、N700S、E5、H5 等）使用金属底漆加清漆层：`clearcoat` 0.85–1.0，`clearcoatRoughness` 0.05–0.10。在范围内按实车照片取值；照片明显不符时写进报告，由主控决定。
3. 清漆随 GLB 以 `KHR_materials_clearcoat` 导出，验收时读回核对。渲染端的支持由 V3-W3 提供，合流前只看 Blender 审片图与 GLB 内容。
4. **内外光比**：车内顶灯要明显亮于深绿或熏黑的 UV 玻璃。色温以该车的实车照片为准，不把冷白灯的通勤车做成暖光。
5. **近景道具**：特急与包厢车补足折叠桌、木纹或金属扶手、暗槽灯带等，照片里有才做。

### 7.2 地下站台套件（P4-S6-E 制作，P4-S6-B 使用）

- 深色斑点半光花岗岩或水磨石地坪，`roughness` 0.22–0.42，随斑点与接缝微起伏。
- 哑光黄色盲道；原创的彩色乘车位置贴花。
- 嵌入式连续线形天花灯槽；玻璃斜桁架扶梯围护；彩色楼梯与电梯壁龛；隧道壁横向电缆管架。
- 用于东京、涩谷、梅田、京都乌丸、三宫、名古屋、札幌等地下站场。各站是否使用某个部件，以该站照片为准。
- 站内导览数据包（P4-S6-A、S6-D）是示意模型，不套用本节材质。

### 7.3 三段式发车案内板（V3-W3 首版，P4-S7 换肤）

- 自上而下：番线与方面灯箱、窄框高密度 LED 発車標、安全警示横条，三段连成一体吊挂。
- LED 含红绿方向箭头、琥珀色时刻、彩色反白种别、行先与编成数。
- 结构与点阵着色器由 V3-W3 完成；P4-S7 只做各运营者的版式与配色，不另起一套。

### 7.4 归 3D 线的部分

站台彩色反弹光、清漆渲染支持与高画质动态模糊由 V3-W3 在 `@senkiro/world-3d-renderer` 实现。已随 `d128265` 合入，此后按派单书的写区修改。

以上各项都不得出现真实商业商标。

### 7.5 电子屏按实拍复刻（Morii，2026-12-23）

来源：3D 线 `2f82be2`，全文见 [分级标准](../../architecture/3d-tiering-standard.md) §4。适用于 Phase 4 的全部车型、站台与城市。

1. 站台发车案内板、列车前面与侧面方向幕、车内门上屏，开工前先找该公司、该线路、该车型的高清实拍，壳体、点阵颜色、字号、排版和用语都照实物做，不自己编版式和文字。
2. 同一列车的所有屏幕显示同一趟真实存在的车。
3. 车辆的画面写成 `displays.json`，GLB 只内嵌默认帧，运行时按区段和下一站轮换。做法由 P4-S5-A-R1 写进 `blender-src/p4-fleet/common/README.md`。
4. 查不到实拍的画面不做，报告里写明缺哪几张。
5. **必读**：[电子屏手册](../../3d-research/jp-led-signage-reference.md)（3D 线 `061be7a`，2026-12-23）。凡是含车型、站台或电子屏的派单书，「先读」一栏都要列它。它用来了解各社版式、用语和 8 条常见错误。
6. 手册只有 E235-000 一节写明了所据的 Commons 实拍（该车的方向幕由 3D 线 V3-W3 改，P4 不碰）；其余各节没有附照片或来源，不能当作出处。`displays.json` 的来源仍要填实拍；手册与实拍不一致时按实拍做，并在报告里记一条，由主控转给 3D 线。

目前已知的差异：

| 手册 | 核对结果 |
|---|---|
| §1.2 E235-1000 前面屏「路线名 + JO + 种别 + 目的地」同屏，侧面屏带 JO 并滚动停车站 | P4-S5-A-R1 按实拍核对：前面屏固定显示种别与 JO，其后线路名和目的地分两页交替；侧面屏没有 JO，只见「次は」加一个站名，没有滚动的停车站一览。出处见[报告](../reports/p4-fleet-e235-1000.md) §8.3、§8.4 |
| §2.2 225 系 100 番台「新快速」为红或白字 | 调研单 §2 的 100 番台种别屏照片是蓝字「新快速」与蓝底白字英文。红色是站台发车案内板的种别色（手册 §2.1），不要直接套到车身方向幕 |
| §3 阪急种别表没有「準特急」 | 京都线「快速急行」已在 2022-12-17 改称「準特急」，代表色与特急同为红色（[乘りものニュース](https://trafficnews.jp/post/122378)）；本仓库 `data-kansai` 的京都线、神户线也有这一种别 |
| §2.1 大阪环状线 ○ / △ 的区分，§3 近铁急行与快速急行的颜色 | 简单检索没有找到能证实或否定的资料。用到时先找实拍 |
| §4.2 名铁名古屋 2・3 番线是「特别车专用上下车站台」 | P4-S6-D1 按名铁官方图核对：所有乘客都在这里下车，只有特别车乘客在这里上车 |

### 7.6 分级标准（Morii，2026-12-23）

车站分 S-Tier 0–3，线路分 C-Tier 1–3，定义见 [分级标准](../../architecture/3d-tiering-standard.md)。对 Phase 4 的影响：

| 项目 | 调整 |
|---|---|
| 站内 3D | 只做 S-Tier 0。函馆是 S-Tier 1，从 P4-S6-D 去掉；补上原计划没有的涩谷、池袋、品川、博多（P4-S6-G） |
| 车系顺序 | 先 C-Tier 1 主力（E233-0），再 C-Tier 2（阪急 9300、N700S、225 系等），E259 等图鉴车最后 |
| 城市瓦片（P4-S6-B） | C-Tier 1 走廊全线编译；C-Tier 2 只编枢纽周边 1–2 km |
| 站内 3D 与实景 | 默认显示全部楼层，选中站台可跳到实景站台；接口由 V3-W3 定，P4-S6-F 接线 |

## 8. 接手要点（2026-12-23）

供换主控时使用，启动提示词见 [COORD-START-PROMPT.md](COORD-START-PROMPT.md)。单元状态以 `board.json` 为准。

截至 2026-12-24 14:45：33 单里已合入 22 单，3 单施工中，另有 P4-S4 返修一条（04:34 因关机全部停过一次，早上已恢复）；E235-1000 外观通过，方向幕返修也已由 Morii 通过。Morii 已用重置卡，周额度从零开始。3D 线 V3 七张工单全部封板并已合流；`main` 的最终合并由 Morii 看过 3D 线预览后决定。

P4-S4 原定等 3D 合流。核对后，3D 线的写区不含通票、账户与路线页面，所以提前开工，写区限制见派单书 §4。

**正在施工**：P4-S5-C（阪急 9300）、P4-W0-R4（补查）、P4-S6-B1；P4-S4 返修选站候选。会话编号见 `board.json`。

**下一步**

| 单号 | 条件 | 派单书 |
|---|---|---|
| P4-S5-C2、P4-S5-C3 | 只差 S5-C 的阪急 9300 合入 | [已写](s5-c2-c3-fleet-batch-2.md)，两单并行 |
| P4-S6-E、S6-F、S7 | 前置都已满足；2026-12-24 14:25 试开被应用拒绝（Morii 正在远程操作），等 Morii 在电脑前发话时开 | 已写，写区互不重叠，可并行 |
| P4-S6-B | S6-B1、S6-E、S7 合入 | 未写 |

3D V3 已合流，见 §5。

**等 Morii 决定**：是否注册 ODPT 与 G 空間情報センター 账号；是否安装 Docker 以验收同步后端。
