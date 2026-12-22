# Dispatch Report — P4-W0-R3（重点城市数据源与许可）

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p4-w0-city-research`
- **Base Commit**: `c21d4c8`
- **Head Commit**: `006865a`（研究文档的最后一笔；本报告是它之后的一笔）
- **Model Used**: `Claude Sonnet 5.6`

研究正文在 `docs/dispatch/phase-4/research/cities.md`。查阅日期 2026-12-22。

## 1. Owned Paths Check

- 改动严格在 `ownedPaths` 内：`YES`
- `git diff --name-only c21d4c8...HEAD`（提交本报告之前的输出）：
  - `docs/dispatch/phase-4/research/cities.md`
  - 本报告提交后另增 `docs/dispatch/reports/p4-w0-city-research.md`

## 2. Milestones Completed

- [x] M1：五城 3D 数据字段（`53b3d7b`）
- [x] M2：公开时刻表数据许可表（`524369d`）
- [x] M3：六处枢纽的站内图来源（`006865a`）

## 3. Verification Results（只列实际跑过的）

| 命令 | 退出码 | 摘要 |
|---|---|---|
| `pnpm install --frozen-lockfile --prefer-offline --ignore-scripts` | 0 | 锁文件未改 |
| `node <scratchpad>/tools/val.mjs`（调用 `packages/city-3d-core/src/city-pack-config.ts` 的 `parseCityPackConfig`） | 0 | 京都 165、横滨 182、名古屋 128 瓦片通过；神户、函馆因 `plateauDatasets` 为空被拒 |
| `python -I <scratchpad>/tools/sweep.py docs/dispatch/phase-4/research/cities.md` | 0 | 96 个网址：86 个 200/206，10 个 403/404（下述） |
| `git diff --quiet c21d4c8 -- pnpm-lock.yaml` | 0 | 无改动 |
| `git diff --check c21d4c8..HEAD` | 0 | 无空白错误 |
| `git log --format='%h %(trailers:unfold,separator=;)' c21d4c8..HEAD` | 0 | 三笔都只有 `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>` |

10 个未返回 200/206 的网址：

- 3 个是 JR 西日本（`premises` 403 两个，`barrierfree` 404），文档里按“未取得”记录。
- 7 个是东京地铁和 JR 东日本页面。它们拒绝上述脚本的请求头；另用带 `Accept-Language: ja`、不带 `Range` 的请求复查，均为 200（见 cities.md §3.9）。

**没有跑的**：`pnpm check`、`pnpm build`、`pnpm test`（本单只改文档）；城市包编译器；任何几何解码；地理院瓦片和大压缩包的完整下载。

## 4. Contract Requests

1. **`plateauDatasets` 的 `min(1)` 挡住神户和函馆。** 两城没有 PLATEAU 数据。需要决定：允许空数组并给建筑另设来源字段，或这两城暂不出城市包。
2. **配置里没有替代建筑来源的位置。** `OSM_LAYERS` 没有 `buildings`，也没有 DSM 类来源。改用 OSM 轮廓或兵库县 DSM 要改 schema 和编译器。
3. **现有札幌配置的 bbox 覆盖了东区却没有列 `01103_bldg`。** 本单没有改它，见 cities.md §1.8。

## 5. Open-Source & Honesty Self-Check

- [x] 没有提交 API 密钥、令牌、`.env` 或 `data/raw/`。没有注册账号，没有申请密钥。
- [x] 没有虚构车站、运价或时刻表事实；未知写 `null` 并注明查过哪里。
- [x] 运营商站内图只下载到会话临时目录或在浏览器里查看，没有入库。
- [ ] 合成数据／无效车票防护：不适用。

## 偏离派单与需要知道的事

- **工作树中途被外部移除过一次**（2026-12-22 约 16:43，`E:\Workteree\SENKIRO\p4-w0-city-research` 变空）。移除不是本单所为，原因未知。当时没有未提交内容，分支完好。本单用 `git -C E:/SENKIRO worktree add` 在原路径恢复。主控清理工作树时请留意。
- ODPT 许可页在内置浏览器里显示空白，条文是从该站脚本文件里解出的。**签字决定前请 Morii 打开原页面核对。**
- 东京地铁和 JR 东日本的站内图文件直接请求返回 403，本单在内置浏览器里打开官方页面查看。东京地铁页面的 Cookie 弹窗只从页面上移除，没有点同意。
- JR 西日本（403）和都营地铁页面（机器人验证）没有绕过。
- 搜索引擎摘要里的内容在文档中都标了“未核实”。

## 需要 Morii 决定

1. 只读取站内图上的事实、自绘示意图，是否可以接受（cities.md §3.0）。
2. 札幌市：开放数据目录的 CC BY 4.0 是否覆盖交通局网页上的现行时刻表 PDF（§2.3）。
3. ODPT 数据：是否注册取密钥；其基本许可禁止再分发，函馆市电数据受此限制（§2.4～§2.6）。
4. 兵库县 DSM／DEM：许可字段写“独自利用規約”，说明末尾却挂 CC BY 4.0 徽章（§1.6）。
5. JPGEO2024：是否需要按测量法办理复制／使用承认（三份配置草案的署名里保留了该提示）。
6. 是否注册 G空間情報センター账号下载东京站室内地图（§3.8）。
