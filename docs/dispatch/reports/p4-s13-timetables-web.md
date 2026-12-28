# Dispatch Report — P4-S13

- **Status** 网页接线完成，待总控复核。有两处需要总控放行（见 §4）。
- **Branch** claude/p4-s13-timetables-cc8d49
- **Base Commit** 3d39ccf9
- **Head Commit** 本报告所在提交，代码到 1e0fdf7c，字体子集为 b2810c13
- **Model Used** Claude Opus 5.6

## 1. Owned Paths Check

YES。只改了 `apps/web/src/features/route/**`、`apps/web/src/features/atlas/**`、新建的 `apps/web/src/modules/timetables/**`、`packages/route-engine/**`、对应测试、字体子集和本报告。没有改 `packages/contracts/**`、`vite.config.ts`、锁文件，没有新依赖，没有合并或推送。

## 2. 做了什么

**路线页** 多了「真实时刻表」一栏。

- 都营（关东）和神户市营地下鉄（关西）按车站和日期查直达车，显示下一班、末班、之后几班和当天全部班次，点开一班能看逐站时刻。
- 平日、周六、假日和年末年始按资源包里的日历走。凌晨 4 点前算前一个运行日，0 点以后的车标「次日」。
- 神户原表每站只有一个时刻，界面照实说明，不分到达和发车。
- 起讫站是神户地下鉄车站时自动切到这一栏。关东的路线引擎还没接，原来的提示保留，旁边多一个打开时刻表的按钮。
- 路线方案卡片加了标记。真实班次是实底「真实班次」，按间隔估的是虚线框「按间隔估算」，两者一眼能分开。

**站点页** 能搜福冈、名古屋的车站，按方向和运行日看发车时刻。

- 没有新增 `AppRegion`，直接按车站 ID 取时刻表，页面写明「这座车站还不在地图上」。
- 福冈多数站没有到达时刻，留空并说明，不推算。
- 名古屋只有分站分方向的发车时刻，不串成一趟车，不当到站时间用，界面有说明。

**资源包** 按需加载并校验 SHA-256。没有包、离线、加载失败时给出提示和重试，路线页仍可用原来的估算方案。每处都显示来源、许可署名、核对日期和包版本。核对超过 90 天提示可能过期，日历用完时提示已失效。

**引擎** `timetableSearch` 的结果多了 `calendarId`、`validFrom`、`terminal`，新增 `timetableCalendars`，都是只加不改。大江户线这类同站停两次的车，改为从离目的地最近的那次停站上车。

中、日、英界面文字已补齐。

## 3. Verification Results (Real Runs Only)

|命令|退出码|结果|
|---|---|---|
|`pnpm --filter @senkiro/route-engine test`|0|8 文件 55 项|
|`pnpm --filter @senkiro/data-japan test`|0|6 文件 94 项|
|`pnpm --filter @senkiro/web test`|0|48 文件 491 项|
|`pnpm check`|0|28 项|
|`pnpm build`|0|28 项，入口首包 193.78 kB（gzip），改前 193.44|
|`pnpm --filter @senkiro/web fonts:check`|0|9 个子集，2518 字全覆盖|
|Chromium：`p4-timetables`、`route`、`p35v2-route`、`bundle`、`p35-3d-isolation`|0|34 项通过，`p4-timetables` 用真实资源包|
|Chromium：`atlas`、`p35v2-atlas`、`p35v2-layout`、`atlas-camera`、`atlas-camera-reselect`|未跑完|跑到第 9 项都通过，为让出 P4-S8 的计时主动停掉，待补跑|
|本地资源包服务单独测试|0|四包返回 200 且 SHA-256 与索引一致，不存在的版本返回 404|

375 px 和 1440 px、浅色和深色的截图在仓外 `E:\Workteree\SENKIRO-evidence\2026-12-28\P4-S13\shots`，`p4-timetables` 同时断言没有横向溢出。

### 与时刻表页面核对（2026-12-28）

要求每家抽三趟，实际多数是整张表逐班比对。

|公司|对照来源|结果|
|---|---|---|
|名古屋|[交通局官网](https://www.kotsu.city.nagoya.jp/rp/subway/timetable.html)栄、名古屋、金山三站|平日与土休日共 20 张表逐班一致。只有发车时刻，没有可对的单趟车|
|福冈|[交通局官网 PDF](https://subway.city.fukuoka.lg.jp/pdf/daiya/hakata.pdf)，令和 8 年 4 月 1 日改正|博多往机场的平日、周六、休日，博多、天神、西新往姪浜的平日，共 6 张表一致。三趟车（博多 5:30、12:28、23:38）在天神和西新的时刻也一致|
|都营|[駅探](https://ekitan.com/timetable/railway/line-station/222-9/d1)，**不是官网**|新桥往西马込平日 252 班一致。三趟车（7:37、13:47、24:04）从新桥起的 10 站一致|
|神户|[駅探](https://ekitan.com/timetable/railway/line-station/331-0/d1)，**不是官网**|新神户往西神中央平日 174 班一致。三趟车（8:20、12:05、24:32）16 站一致|

神户的单点时刻，在这三趟车上中途站对应的是发车时刻，终点站是到达时刻。只核对了三趟且来源是第三方，界面没有据此改写。

### 未核实、未跑

- 都营、神户没能和官网核对。都营官网有防爬验证，神户交通局官网对本地所在国家返回 403，两处都没有绕过。
- 都营、神户的周六和假日班次没有和网页核对。福冈的箱崎线、七隈线没有核对。
- 整仓 `pnpm test` 未跑，锁在别的会话手里。Firefox、WebKit 未跑。没有用真机看过。
- 13:00 到 13:05 我的浏览器用例与 P4-S8 的 3D 计时重叠，已通知对方那段数字不宜采用。

## 4. Contract Requests

**一、`apps/web/vite.config.ts` 加两行。** 不加的话 `pnpm dev` 和 `pnpm preview` 取不到时刻表包，页面会显示「读不到」的提示。插件已写好并单独测过，浏览器用例是自己拦截请求喂包的，没有经过它。

```ts
import { timetablePacks } from './src/modules/timetables/vite/timetable-packs.ts';
plugins: [react(), senkiroTiles(), world3dAssets(), timetablePacks()],
```

正式站点要把四个包放到对象存储，用 `VITE_SENKIRO_PACKS_BASE_URL` 指过去，路径是 `<根>/timetables/<公司>/<版本>/service.json`。

**二、关东的换乘规划。** 要改 `apps/web/src/workers/route.worker.ts` 和 `apps/web/src/slots/registry.ts`，都不在本单写区。现在都营只能查不换乘的直达车。接上以后 `p35-3d-isolation.spec.ts` 里「关东没有路线引擎」的断言也要跟着改。

## 5. 已知限制

- 都营和神户都只查直达车，不排换乘。
- 神户、福冈、名古屋的站名只有日文，资源包里没有中英文站名。
- 方向按资料里该车的最后一站显示，直通别家公司的车实际会开得更远，界面有说明。
- 顶栏的出发、到达框认不出神户地下鉄车站，会显示占位文字，时刻表本身正常。

## 6. Open-Source & Honesty Self-Check

没有账号、密钥、个人信息，没有把资源包或下载的网页提交进仓库。查网页用普通浏览器标识，没有注册任何账号。

## 7. Resume Instructions

代码和测试都已提交。合并后字体子集要重新生成：

```powershell
pnpm --filter @senkiro/web fonts:subset
```

重跑浏览器用例前先看 `E:\Workteree\.full-test.lock\owner.txt`，再从 PowerShell 启动：

```powershell
$env:SENKIRO_PACKS_DIR='E:\Workteree\SENKIRO-packs'; $env:SENKIRO_E2E_PORT='27533'; pnpm --filter @senkiro/web exec playwright test --project=chromium tests/e2e/p4-timetables.spec.ts
```

时刻表包换版本后，要重新生成目录：`node apps/web/src/modules/timetables/build-catalog.mjs`。加 `--check` 只检查不写。
