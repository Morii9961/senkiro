# P3.5-W0-S1 · 关西车站与服务事实交接报告

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/mvpr-facts`
- **Base Commit**: `2168ab48d7e0751b732c22e29a4a9779a6d8e9ee`
- **Head Commit**: 本报告所在提交。完整 SHA 由本地 `git rev-parse HEAD` 与交接回执给出。
- **Model Used**: Terra 独立复核 T-L01、T-S02，主执行整理、查证与提交。
- **集成目标**: `integration/phase-3.5`，查阅时 `7b0fd93a1920b8036079df5ee4711b0559e08507`
- **开工基线**: `E:\Workteree\SENKIRO\mvpr-facts` 已附加到当前聊天，Git 实测分支及 HEAD 与派单相符，`git status --porcelain=v1 --branch` 仅输出分支行。已读取集成树正式派单、Phase 3.5 README、原反馈、来源表及 Handoff Protocol。

## 1. Owned Paths Check

YES。候选变更覆盖以下五份 Markdown。

- `docs/mvp-revision-data/facts/README.md`
- `docs/mvp-revision-data/facts/tennoji.md`
- `docs/mvp-revision-data/facts/complexes.md`
- `docs/mvp-revision-data/facts/airport.md`
- `docs/dispatch/reports/mvpr-facts.md`

生产数据、源码和依赖未变更。截图、官方原图及时刻表 HTML 留在仓库外。合并与推送交总控。

## 2. S0–S5 验收记录

| 机位 | 结果 |
| --- | --- |
| S0 基线辨识 | [台账总览](../../mvp-revision-data/facts/README.md) 记载核查命题、产品原读数、消费单元、优先级与基线字段。 |
| S1 天王寺 | [三张清单](../../mvp-revision-data/facts/tennoji.md) 对应 JR 实属三线、指定日停靠样例、其他设施。Terra 独立按原页核对大阪环状线内外回站台及下行关空快速 5101M 05:25 排定发车。 |
| S2 复合体 | [四张成员表](../../mvp-revision-data/facts/complexes.md) 对照九段下三线共闸、神保町和饭田桥跨社出闸、难波共址直通与外部步行成员，记录跨社 S16/S-16 重号反例。 |
| S3 车系 | [机场服务和车系台账](../../mvp-revision-data/facts/airport.md) 按日期分别取关空快速、HARUKA、普通和直通快速样例。临空城通过反例可直接使用，班次实配车组保持未知。 |
| S4 数据交界 | [未知前后计数与接收单元](../../mvp-revision-data/facts/README.md#基线和统计口径) 在 16 站、8 条换乘边、2 段里程范围，28 个既有待查字段有 12 个补到证据，台账剩 16。另有生产服务覆盖、实际运用和内部 ID 待补。 |
| S5 原图与现有产品 | [原图索引和读数](../../mvp-revision-data/facts/README.md#原图审阅和修正) 覆盖图 2、3、6–9、11、16。Chromium 查看天王寺、九段下、神保町、饭田桥、难波和机场线详情，并补拍机场线表单和图鉴。 |

## 3. Verification Results

| 命令或操作 | 退出码／实测 |
| --- | --- |
| `git rev-parse --show-toplevel`、`git branch --show-current`、`git rev-parse HEAD`、`git status --porcelain=v1 --branch` | 0，使用获准的独立工作树访问，路径、分支、起始 SHA 与干净状态一致。初次沙箱直读因目录权限返回 128，附加后获准重读。 |
| `git show 2168ab4:<path>`、`git grep`、Python 字段计数 | 0，对照关西和关东站、线路、复合体、连接、机场里程、生产服务和车型目录。 |
| `curl.exe --fail ...`、Python 日期表抽样、`pdftoppm -png -singlefile` | 0，获准后获取官方日期页与站号图，本地核对日本服务日、列车到发、通过符号、站台及图中 JR 号。初次沙箱网络 DNS 请求退出 6，改用获准调用。 |
| `pnpm --dir E:/Workteree/SENKIRO/mvpr-facts/apps/web dev --host 127.0.0.1 --port 27432 --strictPort` | Vite 就绪。Chromium/Playwright 局部捕捉三次 `node -` 均退出 0。详情核到指定 ID，机场录入查到两段未知里程，图鉴已打开。 |
| `git diff --cached --check`、`git diff --cached --name-only`、定向 Markdown 链接及 ID 核对 | 0，五份台账及报告均在 ownedPaths。核对 61 个稳定 ID、17 个相对链接。 |

未运行全仓构建、单元测试、E2E、触屏/键盘以及平台间步行实测。缺日本服务日的运营实绩和逐趟编组记录。站台样例只证明排定停靠。番台剩余缺口、未入产品成员及不可直接消费的服务见 U06–U12。天气和临时变更仍需相应服务日原始记录。

## 4. Contract Requests

W1-S1 如需公用多线站号字段，请由总控冻结 `stationCodes[]` 与 `stationCode` 旧值的兼容、查找键和空值语义。W1-S2 消费机场证据时须覆盖每向停站、实际经路和适用票务，当前 HARUKA pattern 仅覆盖京都—新大阪。W1-S3 与 W1-S5 消费服务适配车系与外部 271 系证据，保留实际编组的未知。外部站 ID 和按线路对细化闸口关系由总控决定共享方式。[下游输入、输出与反例](../../mvp-revision-data/facts/README.md#下游输入输出与反例)

## 5. Open-Source & Honesty Self-Check

- [x] 五份 Markdown 只保留引用、定位、必要样例和数据边界。
- [x] 未知保留 `null` 或 `unknown`，区分线路图、排定时刻与实绩。
- [x] 无密钥、原始图表、受限素材或生产数据进入提交。官方图标及照片复用交 W0-S2 权利记录。
