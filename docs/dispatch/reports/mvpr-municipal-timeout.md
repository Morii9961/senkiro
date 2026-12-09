# Dispatch Report — P3.5-R6 · 行政区几何单测冷启动超时（mvpr-municipal-timeout）

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/mvpr-municipal-timeout`
- **Base Commit**: `07cf51850bdcab4758a4a078c60bbf0f80d410f1`（派单提交）
- **Code Commit**: `22914a7e79c0df5eab351125acd5962b6876f565`
- **Head Commit**: 见本报告提交后的完整 `HEAD`（与回执一致）
- **Integration Target**: `integration/phase-3.5`
- **Model Used**: `Claude Opus 5.5`。两笔提交只署 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`，提交后已用 `git log -1 --format=%(trailers)` 核对。

---

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- `git diff --name-only 07cf518...HEAD`：
  - `packages/data-kansai/tests/municipalities.test.ts`
  - `docs/dispatch/reports/mvpr-municipal-timeout.md`（本报告）
- 没有改 `src/municipalities/**`（含 `generated/**`）、生成脚本、`vitest.config.ts`（包级和根级）、`package.json`、锁文件或其他包。没有改任何断言，没有改全局超时。

## 2. 结论

1. **以前说“偶发”，实际是冷启动必挂。** 清掉 Vitest 模块缓存后，根目录 `pnpm test --force` 连跑 4 次，4 次都在这个用例上超时（5171–5316 ms）。以前复跑能过，是因为 `turbo --force` 只跳过 Turborepo 的缓存，不清 Vitest 5 默认开启的磁盘模块缓存 `node_modules/.vitest-cache`。发布前那三轮里多数轮次几何模块已经转换过，等于热缓存。
2. **主要耗时在加载，不在断言。** 全并发冷启动下，`loadKansaiMunicipalityBoundaries()` 要 7.5–10.2 s，断言循环 2.5–2.9 s。加载的时间花在主进程里 Vite 对 8 个生成模块（约 5.3 MB TS）的转换上：解析 AST、TS 转换、合成 source map。
3. **修法：派单第 2 种。** 几何加载挪进这个 `describe` 的 `beforeAll`，钩子单独设 30 s 上限，约为最差读数 10.2 s 的 3 倍。用例本身保留默认 5 s，只剩断言。修后连跑 5 次全过，全部 27 个任务成功；用例本身在全并发下约 2.56 s。

## 3. 测法

- 机器：Windows 11，Intel i9-13900HX（8 个性能核 + 16 个能效核，32 个逻辑处理器），Node 24.15.0，pnpm 10.33.0，Vitest 5.1.2，Vite 8.4.0。
- **“清缓存”的定义**：每轮开跑前删掉 `node_modules/.vitest-cache`（Vitest 5 的 `fsModuleCache`，默认开启，目录取工作区根）以及 `node_modules/.vite`、`packages/*/node_modules/.vite`、`apps/*/node_modules/.vite`，并检查 `.vitest-cache` 确实不存在才开跑。脚本放在会话临时目录，没有进仓库。
- **单跑**：在 `packages/data-kansai` 下执行 `pnpm exec vitest run tests/municipalities.test.ts --reporter=verbose`。
- **全并发**：在根目录执行 `pnpm test --force`（Turborepo 扇出，27 个任务：各包 `test` 加上游 `typecheck`）。拆分读数的那几轮在后面加 `-- --testTimeout=60000`，让超时的用例也能跑完、打出读数（这个参数会传给所有包，只用于量测）。
- **加载/断言拆分**：临时在用例里 `await loadKansaiMunicipalityBoundaries()` 前后和断言末尾各取一次 `performance.now()`，用 `console.log` 打出 `load=` 和 `assert=`。量完已还原，没有提交。
- **profile**：在测试进程里用 `node:inspector` 的 Profiler 采断言阶段；主进程用 `NODE_OPTIONS=--cpu-prof` 采。同样只是临时插桩，已还原。

## 4. 修前读数

### 4.1 单跑 `tests/municipalities.test.ts`

| 场景 | 读数 |
|---|---|
| 冷启动，默认 5 s（4 次） | 用例 5067 ✗、5364 ✗、3875、4523 ms，**2/4 超时** |
| 冷启动，拆分（5 次） | 加载 2345 / 2124 / 2795 / 2670 / 2013 ms；断言 2536 / 2498 / 2577 / 2602 / 2518 ms |
| 热缓存（2 次） | 用例 799 / 799 ms；加载 270 / 272 ms，断言 589 / 619 ms |

### 4.2 根目录 `pnpm test --force` 全并发（冷启动）

| 场景 | 读数 |
|---|---|
| 默认 5 s（4 次） | 4 次都挂在这个用例，`TestTimeoutError: Test timed out in 5000ms`；文件耗时 5204 / 5316 / 5171 / 5237 ms |
| `--testTimeout=60000`（4 次） | 加载 8923 / 10163 / 7512 / 8842 ms；断言 2491 / 2780 / 2938 / 2586 ms；文件 11590 / 13215 / 10593 / 11570 ms |

默认上限那 4 次里 Turborepo 在失败后取消其余任务，所以只有 23–24 个任务成功、整轮约 26 s；跑满的轮次约 46–49 s。

### 4.3 加载慢在哪里

单跑冷启动时主进程的 CPU profile（自身耗时）：Rolldown 解析 AST（`jsonParseAst`）约 553 ms，oxc `transformSync` 约 223 ms，source map 追踪和编解码（`traceMappings`、`traceSegment`、`encode`、`decode` 等）合计约 600 ms，GC 约 603 ms。热缓存时直接读 `.vitest-cache` 里的转换结果，这些开销都没有，加载降到约 0.27 s。全并发下 27 个任务的主进程同时在做转换，加载拉长到 7.5–10.2 s。

### 4.4 断言为什么冷启动也慢（附带发现）

冷启动时断言要 2.5 s，热缓存只要 0.6 s，而两边断言阶段的 profile 函数分布完全一样，只是整体慢约 4 倍。继续排查：

- 加载完先等 3 s 再断言，断言仍是 2.5 s。所以不是和转换争 CPU。
- 用例里加一个纯计算循环（3×10⁷ 次取模累加）：冷启动 323 ms，热缓存 123 ms。连不涉及断言的代码也慢。堆内存两边相近（约 131–158 MB），GC 只占几十毫秒。
- 用 `start /affinity` 固定 CPU：

| 亲和性 | 纯计算 | 加载 | 断言 |
|---|---|---|---|
| 只用性能核（`FFFF`），冷启动 ×3 | 183–248 ms | 1727–1789 ms | 1004–1095 ms |
| 只用能效核（`FFFF0000`），冷启动 ×2 | 309–323 ms | 5391–5639 ms | 2512–2516 ms |
| 只用能效核，**热缓存** ×1 | 321 ms | 778 ms | 2450 ms |
| 不限制，冷启动 ×2 | 318–322 ms | 2263–2711 ms | 2457–2475 ms |
| 不限制，热缓存 ×2 | 104–110 ms | 244–247 ms | 559–561 ms |

不限制亲和性时，冷启动的读数和“只用能效核”几乎一样。可以确定：冷启动时测试线程按能效核的速度在跑。Windows 为什么这样调度（推测与线程在等待转换时被判为低优先级有关）没有再深究，这只是推断，没有证据。这一点也解释了：用例里的断言循环在本机最慢就是能效核速度，约 2.5–2.9 s。

## 5. 修法与理由

### 5.1 为什么不选“让加载变快”

- 加载慢在 Vite 对生成 TS 的转换。要省掉这一步，只能改生成格式（比如改成 JSON 或预编译 JS）、改生成脚本，或改 Vitest 配置（`server.deps`、外部化等）。这些都在写区外，前两项派单要求先请示。写区内的 `src/municipalities/index.ts` 只有一行 `import()`，没有可省的工作，而且它的懒加载分包是 Web 端依赖的对外行为，不能动。
- 即使加载降到 0，修前的断言在全并发下也要 2.5–2.9 s，单靠提速并不能让这个用例有足够余量。

所以本单没有走第 1 种，也没有提出改生成格式的请示。如果总控想进一步缩短冷启动时间，可以另开一单评估“生成 JSON + 运行时组装”，那需要改生成脚本。

### 5.2 为什么选 `beforeAll` 而不是给用例单独加超时

- 加载是 I/O 加转换的成本，随并发和缓存状态变化，和断言要验证的内容无关。放进钩子、单独设上限，两种成本各有各的上限：钩子 30 s，用例保留默认 5 s。断言部分如果将来变慢，仍会按 5 s 报出来。
- 给这一个用例单独加超时的话，上限要覆盖“加载 + 断言”（修前全并发最差 10163 + 2780 ≈ 12.9 s）再留余量，得 40 s 左右，断言部分的退化就藏住了。

### 5.3 上限的依据

- **钩子 30 s**：修前全并发冷启动加载最差 10.2 s（4 次），约 2.9 倍余量。修后 5 次验收里文件耗时 11.0–12.0 s，减去用例约 2.6 s 和其余 5 个用例约 0.1 s，钩子约 8.3–9.3 s，仍在 30 s 内。
- **用例保留 5 s**：只剩断言。修前全并发最差 2.94 s，修后全并发实测 2556–2566 ms，单跑冷启动 490–786 ms。全部固定在能效核上（本机最慢的情况）时断言约 2.5 s。离 5 s 约 1.7–2 倍。

### 5.4 改动

`packages/data-kansai/tests/municipalities.test.ts`（+16 / −3）：

- 新增常量 `BOUNDARY_LOAD_TIMEOUT_MS = 30_000`，注释写明读数依据。
- `describe` 内新增 `let geometries` 和 `beforeAll(async () => { geometries = await loadKansaiMunicipalityBoundaries(); }, BOUNDARY_LOAD_TIMEOUT_MS)`。
- 用例去掉 `async` 和原来那行 `await`，其余断言一行未动，用例名称不变。
- `expect(atlas).not.toHaveProperty('loadKansaiMunicipalityBoundaries')` 仍在用例里，懒加载子路径的检查不变。

## 6. Verification Results (Real Runs Only)

### 6.1 修后单跑（冷启动 ×3）

`pnpm exec vitest run tests/municipalities.test.ts --reporter=verbose` → 退出 `0` ×3。几何用例 786 / 490 / 527 ms；文件总耗时 3.45 / 3.06 / 3.01 s。

### 6.2 验收：清缓存后根目录 `pnpm test --force` 连跑五次

| 轮次 | 退出码 | Tasks | `municipalities.test.ts` 耗时 | 整轮 |
|---|---|---|---|---|
| 1 | 0 | 27 successful, 27 total | 11776 ms | 45 s |
| 2 | 0 | 27 successful, 27 total | 11209 ms | 46 s |
| 3 | 0 | 27 successful, 27 total | 10987 ms | 47 s |
| 4 | 0 | 27 successful, 27 total | 11995 ms | 48 s |
| 5 | 0 | 27 successful, 27 total | 11661 ms | 47 s |

文件耗时含 `beforeAll` 加载。

### 6.3 补充：全并发下用例本身的耗时

清缓存后 `pnpm test --force -- --reporter=verbose` ×2 → 退出 `0` ×2，27/27。几何用例 2566 / 2556 ms，`@senkiro/data-kansai` 整包 Duration 16.13 / 15.02 s。

### 6.4 检查与构建

- `pnpm check` → 退出 `0`（Biome 全仓检查通过；`turbo run typecheck` 14/14，其中 13 个命中缓存）
- `pnpm build` → 退出 `0`（14/14，全部命中缓存，因为 `build` 的 inputs 排除了 `tests/**`）
- 为排除缓存影响补跑：`pnpm typecheck --force` → 退出 `0`（14/14，0 cached）；`pnpm build --force` → 退出 `0`（14/14，0 cached）
- `pnpm exec biome check --error-on-warnings packages/data-kansai/tests/municipalities.test.ts` → 退出 `0`
- `pnpm install --frozen-lockfile` → 退出 `0`

### 6.5 未测

- 全量 E2E：按派单不跑（本单不动 Web 代码），总控合入后在集成线统一跑。
- 只在这一台机器（混合架构 CPU、Windows 11）上测过。没有在只有同构核心的机器或 CI 上测。

## 7. 后续事项（本单未处理，写区外）

1. **`apps/web/tests/tiles-plugin.test.ts` 的 “bad port” 偶发。** 修前量测的 split-1 那轮（带 `--testTimeout=60000`）里，这个文件 3 项失败：`TypeError: fetch failed`，`Caused by: Error: bad port`。原因：测试用 `server.listen(0, '127.0.0.1')` 取随机端口，本机 `netsh int ipv4 show dynamicport tcp` 显示动态端口从 **1024** 开始（共 13977 个，到 15000），范围里有 fetch 规范禁止的端口（如 6000、6665–6669、10080 等）。拿到这些端口时，undici 的 `fetch` 直接拒绝。和本单无关，修后 7 轮全并发都没再出现，但概率不为零。建议另开一单：取到端口后若在禁用表里就换端口重试，或固定一个安全端口段。
2. **发布前“冷启动”核验的做法。** `turbo --force` 不清 Vitest 的 `node_modules/.vitest-cache`。要复现真正的冷启动，需要先删掉这个目录（以及各包 `node_modules/.vite`）。建议在发布前检查清单里写明。
3. **可选的进一步提速。** 如需缩短冷启动加载本身（全并发约 8–10 s），可以评估把边界数据改成 JSON 生成物、运行时组装，避免 Vite 转换 5.3 MB 的 TS。要改生成脚本和生成格式，需 Morii/总控决定。

## 8. Contract Requests

- None

## 9. Open-Source & Honesty Self-Check

- [x] No API keys, tokens, `.env` or `data/raw/` committed
- [x] No fabricated station/fare/schedule facts; unknowns use `null`（本单不涉及数据，生成数据未动）
- [x] Synthetic data / non-valid tickets explicitly guarded（不涉及）
- [x] 所有读数来自本会话实际运行；第 4.4 节对 Windows 调度原因的说明是推断，已注明

## 10. Resume Instructions

- 不适用（`READY_FOR_MERGE`）。
