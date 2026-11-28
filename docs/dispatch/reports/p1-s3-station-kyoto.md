# Dispatch Report — P1-S3

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p1-station-kyoto`
- **Base Commit**: `734aa5acd77e492840f637b44b2087bc9594f0f4` (`integration/phase-1`)
- **Head Commit**: `0ebb5deae41ab51033a7fe4c5562634193952552`（通过验证的代码与测试提交，其后的提交只增加本报告）
- **Model Used**: Codex (GPT-6)

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- `git diff --name-only 734aa5a...HEAD` 的交付文件

  - `docs/dispatch/reports/p1-s3-station-kyoto.md`
  - `packages/data-stations/package.json`
  - `packages/data-stations/src/index.ts`
  - `packages/data-stations/src/kyoto-sources.ts`
  - `packages/data-stations/src/kyoto-topology.ts`
  - `packages/data-stations/src/kyoto.ts`
  - `packages/data-stations/tests/kyoto.test.ts`
  - `packages/fare-engine/src/pack.ts`
  - `packages/fare-engine/src/route.ts`
  - `packages/fare-engine/tests/pipeline.test.ts`
  - `packages/local-db/src/driver.ts`
  - `packages/local-db/src/index.ts`
  - `packages/local-db/src/opfs-fallback.ts`
  - `packages/local-db/src/sqlite.worker.ts`
  - `packages/local-db/src/web-protocol.ts`
  - `packages/local-db/src/web.ts`
  - `packages/local-db/tests/web-persistence.test.ts`
  - `packages/station-3d/src/ui/StationExplorer.tsx`
  - `packages/station-3d/tests/explorer-controlled.test.tsx`
  - `packages/station-3d/tests/kyoto-render.test.tsx`

## 2. Milestones Completed

- [x] M1 · `896e414`。Worker 回传可选 OPFS 降级原因，旧版 open 消息的 `value` 仍是持久化模式字符串。受控楼层切到具体楼层时清除分层展开状态。运价规则包带 `status` 的畸形拒绝在计价前转为 `ERROR`，合法拒绝原样处理，更新旧路线计划别名的注释。
- [x] M2 · `351c68a`。导出 `@senkiro/data-stations/kyoto` 和主入口的 `kyotoHub`、`kyotoHubDataset`。四座冻结车站、五个排除项、五层、五个闸区，含 38 个地点、51 个连接和 8 条官方外链。两处 JR 闸内跨社连接均为已核实的换乘闸。
- [x] M3 · `0ebb5de`。京都包测试从公开子路径验证结构和寻路。React 冒烟测试位于持有 React、Three.js 与 jsdom 测试依赖的 `station-3d`。另用 Chromium 真机 WebGL 复核绘制和视图切换。

### 建模取舍

- 1F 建模新干线八条口和八条东口的票闸，2F 建模新干线中央口、中央换乘口、东换乘口与闸内站厅。派单把八条口也列在 2F，官方资料区分了 1F 票闸与 2F 闸内站厅。[JR 东海京都站构内图](https://railway.jr-central.co.jp/station-guide/shinkansen/kyoto/map.html) · [JR 西日本京都站无障碍信息](https://eki.jr-odekake.net/barrierfree?id=0610116)
- 示意模型的 B1F 归并地铁闸层、八条口地下通道和 JR 地下东口。JR 西日本无障碍表将地下东口标作地下 1 层，构内图则标 B2F，已在来源与楼层说明记录差异。[JR 西日本京都站构内图](https://eki.jr-odekake.net/premises?id=0610116) · [京都市交通局京都站构内图](https://www2.city.kyoto.lg.jp/kotsu/tikadia/hyperdia/menu0221.htm)
- JR 西日本将 34 番列为下客专用，数据保留该站台，发车服务列表为空。Haruka 按官方指南列在 6、7、30 番。近铁使用 2F 头端站台，经付费区外的南北通道换乘。[JR 西日本番线指南](https://eki.jr-odekake.net/premises?id=0610116) · [近铁京都站构内图](https://www.kintetsu.co.jp/soukatsu/kounai/kyoto.html)

## 3. Verification Results (Real Runs Only)

| 实际执行 | 结果 |
| --- | --- |
| `pnpm install --offline --frozen-lockfile` | 退出 0，全部依赖命中离线存储 |
| `pnpm --filter @senkiro/local-db --filter @senkiro/station-3d --filter @senkiro/fare-engine -r run <check/typecheck/test>` | 三次均退出 0，M1 共 124 项测试通过 |
| `pnpm --filter @senkiro/data-stations typecheck`、`pnpm --filter @senkiro/data-stations test` | 均退出 0，M2 原有两站的 8 项回归通过，另从京都公开子路径验证拓扑零错误 |
| `pnpm exec vitest run kyoto` | 退出 0，京都专项 6 项通过 |
| `pnpm check && pnpm build && pnpm test` | 退出 0，Biome 检查 208 个文件，8 个包类型检查与构建通过，8 个包共 336 项测试通过 |
| `pnpm --filter @senkiro/web exec node --input-type=module`（临时内存 Vite 入口与 Playwright） | 退出 0，Chromium 159 + NVIDIA RTX 4080 Laptop GPU 实际发出 20 次 WebGL2 实例绘制，六组三语／主题组合均能切换至 2D 并显示 11–14 番及北向。真实双标签页分别返回 `opfs-sahpool` 与 `memory-fallback` / `pool-busy` |
| `git diff --check` | 退出 0 |

17 个站台和 4 个主要入口共 420 个有序点对，常规和无台阶模式各 420/420 图上可达。每条无台阶路线的跨层连接均为已核实的电梯。默认无台阶结果中，62 个点对含未核实的平面连接。将图限制为已核实的无台阶连接后，其他 20 个节点间的 380/380 点对仍可达。涉及 34 番的 40 个点对依赖一条无台阶状态为 `null` 的推断通道。

全仓 Web 单测输出了 jsdom `scrollTo()` 未实现提示，测试进程退出 0。现场通行、电梯运行和步行实测未验收。未运行 `pnpm test:e2e`，上面的浏览器验证通过独立入口直接加载京都包。

## 4. Contract Requests (if any)

- None. Worker 的降级原因可由 Web 槽位消费。京都 Atlas 槽位接线以及三语降级文案按派单由下游集成任务完成。

## 5. Open-Source & Honesty Self-Check

- [x] 提交只含源码、测试、包导出和本报告。无密钥、`.env`、原始数据或运营商构内图资产。
- [x] 官方资料用于核对楼层、番线、闸口和越层设备，保留 `SourceRecord` 和 `StationExternalLink`。平面轮廓与层高采用原创示意值，步行距离和耗时恒为 `null`。
- [x] 无障碍未核实处保留 `null`。所有返回路径均检查道路隔离和闸区边界，跨付费域仅通过已核实的 JR 换乘闸。
- [x] 涉及票价的异常回归验证了不可计价状态的金额为 `null`，计价回调未执行。
