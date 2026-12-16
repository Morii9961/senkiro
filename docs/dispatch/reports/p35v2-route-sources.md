# E3 · Route 方案出处

| 项目 | 值 |
|---|---|
| 状态 | READY_FOR_MERGE |
| 执行 | Codex Sol（gpt-6.2-sol） |
| 分支 | `feat/p35v2-route-sources` |
| 基线 | `f6caca360859ea10d4bcaeb49dfc059caf34c50a`（`integration/phase-3.5`，包含 `2860249`） |
| 交付 | 本报告随代码同笔提交 |
| 工作树 | `E:\Workteree\SENKIRO\p35v2-route-sources` |

## 复现与修复

在 Windows 的 Vite 生产预览打开 Route，使用简体中文、浅色、1440 × 900，从大阪梅田（阪急）到京都河原町（阪急），查询 2026-12-05 12:00 出发的纸质车票。方案 `itin-74ee550e16f717bc` 的出处弹层原先对五个 ID 都显示「未在来源注册表中找到」。

服务与频次产生引用 ID，路线引擎在适用日期附加节假日来源。卡片此前传入了方案的 `provenance`，共享的 `ProvenanceTag` 因缺少 `sources` 使用空注册表。现在卡片按当前方案 ID 查找真实记录，直接使用 `@senkiro/data-kansai/route` 和 `@senkiro/route-engine` 的公共导出。现有弹层继续处理未知 ID 和空列表。方案保留「推导」性质、班次频率精度和推算提示，纸票显示 410 日元。

## 同一方案的五条来源

四个阪急来源来自 [关西路线来源注册表](../../../packages/data-kansai/src/kansai/route-sources.ts)，共同记录的发布方为阪急電鉄，许可为 `Official publication; facts only`。内阁府来源来自 [路线引擎日历](../../../packages/route-engine/src/calendar.ts)。五条记录的获取日期均为 2026-11-30。

| 引用 ID | 弹层名称与链接 | 在方案中的用途 |
|---|---|---|
| `sk:source:kansai:route-hankyu-kyoto-stops` | [阪急京都線 停車駅のご案内](https://www.hankyu.co.jp/station/pdf/map_railway_kyoto.pdf) | 阪急京都线停站依据 |
| `sk:source:kansai:route-hankyu-privace` | [PRiVACE 時刻表・料金](https://www.hankyu.co.jp/privace/info/index.html) | 阪急服务模式的座席服务参考 |
| `sk:source:kansai:route-hankyu-umeda-weekday` | [大阪梅田駅 京都線 平日時刻表](https://www.hankyu.co.jp/station/html/HK-01_ky_2_w.html) | 正向频次数据的平日依据 |
| `sk:source:kansai:route-hankyu-umeda-holiday` | [大阪梅田駅 京都線 土曜・休日時刻表](https://www.hankyu.co.jp/station/html/HK-01_ky_2_h.html) | 正向频次数据的周六及休息日依据 |
| `sk:source:jp:cao-syukujitsu` | [国民の祝日について（令和8年・令和9年）](https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html) | 内阁府节假日分类依据，许可记录为公共数据利用规约第 1.0 版，兼容 CC BY 4.0 |

两条大阪梅田时刻表同时出现，因为同一频次记录引用平日和周六及休息日两张表。浏览器逐项校验弹层标题及登记链接的 `href`。

## 验证

| 检查 | 实跑结果 |
|---|---|
| `pnpm --filter @senkiro/web test tests/route-results.test.tsx` | 20 通过。现有路线夹具引用的 `sk:source:local:web-route-fixture` 确实无注册记录，以它和内阁府记录混合验证回退。保持弹层打开并依次只传未登记 ID 和空列表，确认链接被移除，并分别显示原始 ID 与「无来源记录」。 |
| `pnpm --filter @senkiro/web typecheck` | 通过 |
| `pnpm --filter @senkiro/web build` | 修前、修后生产构建均通过 |
| `pnpm exec playwright test p35v2-route.spec.ts --project=chromium --project=firefox --project=webkit --reporter=line` | 12 通过，46.8 秒，端口 27464。从正向结果用界面交换起终点，反向弹层切换为河原町时刻表并保留节假日记录、410 日元及推导提示。 |
| `pnpm exec playwright test bundle.spec.ts --project=chromium --grep 'entry chunk\|keeps route and fare' --reporter=line` | 4 通过，2.8 秒，端口 27465。入口 196.7 KiB gzip，在 200 KiB 预算内。 |
| Biome 与 `git diff --check` | 定向检查通过 |

从两次生产构建的 HTML 入口递归检查 JS 静态导入，并核对入口 source map。修前 `index-5VpsEVI5.js` 为 643,877 字节、201,437 字节 gzip，修后 `index-CwHUNCxN.js` 为 643,917 字节、201,458 字节 gzip，增量 40 字节和 21 字节。时刻、服务和来源注册数据留在按需加载的块，Worker 文件名保持 `route.worker-ucRUCUSp.js`。

## 同机位证据

证据保存在 `E:\Workteree\SENKIRO-evidence\2026-12-16\p35v2-route-sources\`。同一 Chromium 生产预览机位下的前后两张截图均已打开核看。

- 修前 `before-umeda-kawaramachi-1440x900-light.png` 显示五条未解析 ID。
- 修后 `after-umeda-kawaramachi-1440x900-light.png` 可见五条名称、链接、推导提示和 410 日元。
- `before-popover.json` 与 `after-popover.json` 保存弹层逐条记录。`before-entry.json` 与 `after-entry.json` 保存入口字节数与 source map 检查结果。

验证范围为本机生产预览、所列浏览器项目和入口检查。外部站点连通性、其他实拍机位和全量回归未测。

## 写区

- `apps/web/src/features/route/ItineraryCard.tsx`
- `apps/web/src/features/route/route-sources.ts`
- `apps/web/tests/route-results.test.tsx`
- `apps/web/tests/e2e/p35v2-route.spec.ts`
- `docs/dispatch/reports/p35v2-route-sources.md`
