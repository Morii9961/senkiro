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
| W1 | [P4-S1](s1-japan-tiles.md) | 全国车站、市区町村与线路属性，PMTiles 管线，时刻表适配器 | Opus 5.6 · High | 无 |
| W1 | [P4-S2](s2-sync-backend.md) | Hono + Drizzle + Better Auth 后端与 HLC 幂等同步 | Opus 5.6 · XHigh | W0-S1 |
| W1 | [P4-S3](s3-pass-longfare.md) | 都区市内、途中下车、分割票核验与 8 款通票回本引擎 | Opus 5.6 · XHigh | W0-S1、W0-R2 |
| W1 | [P4-S5-A](s5-a-e235-1000.md) | 抽取 R2 工艺模板，交付 E235-1000 | Opus 5.6 · High | 无 |
| W1 | [P4-S5-B](s5-b-seat-layout.md) | 2D 席位布局数据与 SVG | Opus 5.6 · High | 无 |
| W1 | [P4-S6-A](s6-a-yokohama.md) | 横滨六社复合体站内 3D 数据包 | Opus 5.6 · XHigh | 无 |
| W1 | P4-S6-C | 京都、横滨、神户、名古屋、函馆等城市的 `CityPackConfig` | Opus 5.6 · High | W0-R3 |
| W2 | P4-S4 | 通票地图、回本工作台、账户同步界面，行李与通票优先路线 | Opus 5.6 · High | S2、S3、3D V3 合流 |
| W2 | P4-S6-B | 重点城市 3D 瓦片编译与实景接入 | Opus 5.6 · High | S6-C、3D V3 合流 |
| W2 | P4-S6-D | 名古屋、三宫、札幌、函馆、大手町、难波站内 3D | Opus 5.6 · XHigh / High | S6-A |
| W2 | P4-S5-C | 各类车系首款标杆（225 系、N700S 等）与同族批产 | Opus 5.6 · XHigh / High | S5-A、W0-R1 |
| W2 | P4-S7 | 各社风格的站台 LED 与动态设施（总规划 Phase 4 任务 6） | Opus 5.6 · High | 3D V3 合流 |
| W3 | P4-S5-D | 剩余车系批产 | Opus 5.6 · High | S5-C |
| W3 | P4-EXIT | 全国制霸统计、全栈联调与 Exit Gate 4 | Opus 5.6 · XHigh | W2 全部 |

**并发不设上限**（Morii，2026-12-22）。前置已满足的单立即开工；没有派单书链接的单，由主控在前置落定后补写。

## 2. 2026-12-22 开工决定

1. **模型**：只有明确的轻量活（调研、补测试、只读审片、文档整理）用 Sonnet 5.6 · High，其余一律 Opus 5.6。
2. **重置卡**：只由 Morii 使用，主控与施工会话都不得操作。
3. **P4-S1 是增量**：`packages/data-japan/tiles/japan-national.pmtiles`（Phase 3.5 产物，足迹地图正在使用）保留原样；新瓦片全部放仓外。
4. **车模 GLB**：先放仓外 `SENKIRO-packs\p4-fleet\`，Git 只收 Blender 源码、清单和 SHA-256。估算依据：E235-000 三节合计 58.5 MiB，其余 24 款按此约 1.4 GiB。Morii 若改回入库，再由主控补提交。
5. **数据库验证**：本机没有 Docker 与 PostGIS，单元与集成测试用 PGlite 及其 PostGIS 扩展。`docker compose up` 须等 Docker 装好后实跑，此前一律标记「未验证」。
6. **派单形式**：每单开一个独立会话，直接在该单的工作树里施工，不用子代理。主控按派单书设定模型与推理档，会话编号记在 `board.json` 的 `session` 字段；返修发回原会话。首批八单曾短暂以子代理启动，Morii 要求后改为独立会话，工作树里的草稿已保留。

## 3. 施工会话共同规则

每份派单书都默认包含本节。

1. **只在自己的工作树里工作**。所有命令用绝对路径或 `git -C <工作树>`；不推送、不动其他工作树（合入时例外，见第 11 条），不使用 `git stash`。工作树由主控加 `git worktree lock`；写完一段就提交，不攒未提交的内容。
2. **只改派单书列出的 `ownedPaths`**。需要改别处时写进报告的 `## Contract Requests`，由主控处理。
3. **禁改区**（3D V3 收口期间）：
   - `packages/world-3d-runtime/**`、`apps/web/src/modules/rail-3d/**`、`apps/web/vite.config.ts`、`apps/web/package.json`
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

`integration/phase-3.5-3d` 封板后，主控执行一次 `git merge --no-ff integration/phase-3.5-3d`，再放行依赖它的 S4、S6-B 与 S7。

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

以下均在 `d59355d` 上实跑：

- `biome check --error-on-warnings .`：退出 0，1,178 个文件。
- `turbo run check typecheck test build --continue`（无缓存，另有四个会话同时施工）：**退出 1**，105 个任务通过 104 个。失败的是 `apps/web` 的三处测试：`slots-integration` 的预加载钩子超过 10 秒，`p35v2-footprint` 与 `shell` 各一条。
- 三个文件单独重跑：退出 0，45 条通过。
- `turbo run typecheck test build --continue`（热缓存）：退出 0，75 个任务，共 2,220 条测试；网页测试 358 条为实跑，其余取自上一轮缓存。
- 仓外瓦片包：索引、字节数与 SHA-256 全部相符；`scripts/tiles/verify.ts` 首次以原生崩溃码 `0xC0000409` 退出且无输出，随后三次均退出 0，读回 9,515 站与 1,898 个市区町村。

未跑：`pnpm test:e2e`、真实 PostgreSQL、R2 部署。

**留待处理**

1. 冷缓存加高并发时，上述网页测试会偶发超时；`shell` 那条在基线 `c21d4c8` 上也能复现。由下一个改动 `apps/web` 的单（P4-S4）给它们加显式超时，不改断言。
2. 网页端 `nodeId` 写死为 `web_journey`。P4-S2 提供安装标识与旧操作换号，P4-S4 接线；接好之前不开放同步。
3. JR 武藏小杉的南武线站台在 N02 中是另一站组，目前有自己的 ID。是否与既有 ID 合并待定。
4. 契约 `ServiceGraph` 没有运行日历字段，适配器另行返回；接真实时刻表前补契约。
5. 三个调研工作树在 2026-12-22 16:36 前后被清空并从 Git 注销，已提交内容没有丢失，来源未查明。施工中的工作树此后一律加锁。
