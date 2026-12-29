# Dispatch Report — P4-S13

- **Status** 完成，待总控复核。关东换乘规划另立一单（见 §4）。
- **Branch** claude/p4-s13-timetables-cc8d49
- **Base Commit** 3d39ccf9
- **Head Commit** 本报告所在提交，代码到 84be222e。字体子集为 b2810c13 和 e2f84e43，合并时要重新生成
- **Model Used** Claude Opus 5.6

## 1. Owned Paths Check

YES。只改了 `apps/web/src/features/route/**`、`apps/web/src/features/atlas/**`、新建的 `apps/web/src/modules/timetables/**`、`packages/route-engine/**`、对应测试、字体子集和本报告。没有改 `packages/contracts/**`、锁文件，没有新依赖，没有合并或推送。

**派单后追加，由派单人同意**：`apps/web/vite.config.ts` 加一行 import 和 `plugins` 里的一项，见 ce08db97。这一笔同时含插件本体、取包地址和对应测试。测试夹具里漏改的一处路径在 84be222e 补上。`route.worker.ts` 和 `slots/registry.ts` 按派单人答复没有改。

## 2. 做了什么

**路线页** 多了「真实时刻表」一栏。

- 都营（关东）和神户市营地下鉄（关西）按车站和日期查直达车，显示下一班、末班、之后几班和当天全部班次，点开一班能看逐站时刻。界面写明「目前只查直达车，不含换乘」。
- 平日、周六、假日和年末年始按资源包里的日历走。凌晨 4 点前算前一个运行日，0 点以后的车标「次日」。
- 神户原表每站只有一个时刻，界面照实说明，不分到达和发车。
- 起讫站是神户地下鉄车站时自动切到这一栏。关东的路线引擎还没接，原来的提示保留，旁边多一个打开时刻表的按钮。
- 路线方案卡片加了标记。真实班次是实底「真实班次」，按间隔估的是虚线框「按间隔估算」，两者一眼能分开。

**站点页** 能搜福冈、名古屋的车站，按方向和运行日看发车时刻。

- 没有新增 `AppRegion`，直接按车站 ID 取时刻表，页面写明「这座车站还不在地图上」。
- 福冈多数站没有到达时刻，留空并说明，不推算。
- 名古屋只有分站分方向的发车时刻，不串成一趟车，不当到站时间用，界面有说明。

**资源包** 按需加载并校验 SHA-256。没有包、离线、加载失败时给出提示和重试，路线页仍可用原来的估算方案。每处都显示来源、许可署名、核对日期和包版本。核对超过 90 天提示可能过期，日历用完时提示已失效。

**本地预览** `pnpm dev` 和 `pnpm preview` 在 `/timetable-packs/<公司>/<版本>/service.json` 提供时刻表包，只读 `SENKIRO_PACKS_DIR` 下的 `timetables`。只认这一种文件名，带 `..`、`%2e%2e`、反斜杠的路径和其他文件都返回 404。构建产物不含资源包，已在 `dist` 里查过。

**引擎** `timetableSearch` 的结果多了 `calendarId`、`validFrom`、`terminal`，新增 `timetableCalendars`，都是只加不改。大江户线这类同站停两次的车，改为从离目的地最近的那次停站上车。

中、日、英界面文字已补齐。

## 3. Verification Results (Real Runs Only)

|命令|退出码|结果|
|---|---|---|
|`pnpm --filter @senkiro/route-engine test`|0|8 文件 55 项|
|`pnpm --filter @senkiro/data-japan test`|0|6 文件 94 项|
|`pnpm --filter @senkiro/web test`|0|49 文件 502 项。首次与整仓检查、构建同时跑时失败 12 项：11 项是测试夹具没跟着改包路径，已修；另 1 项是 `shell.test.tsx` 打开路线面板时等满 10 秒超时，单独连跑三次和重跑全部都通过|
|`pnpm check`|0|28 项|
|`pnpm build`|0|28 项，入口首包 193.77 kB（gzip），改前 193.44。之后只改过测试文件|
|`pnpm --filter @senkiro/web fonts:check`|0|9 个子集，2518 字全覆盖|
|Chromium：`p4-timetables`、`route`、`p35v2-route`、`bundle`、`p35-3d-isolation`|0|34 项。`p4-timetables` 用真实资源包，经 `vite preview` 的插件取包|
|Chromium：`atlas`、`p35v2-atlas`、`p35v2-layout`、`atlas-camera`、`atlas-camera-reselect`|0|28 项|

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
- 13:00 到 13:05 我的浏览器用例与 P4-S8 的 3D 计时重叠，已通知对方那段数字不宜采用。后面的用例都等计时结束再跑。
- 同一工作树同时只能开一个 `vite preview`，两组浏览器用例要先后跑，不能并行。

## 4. 留给总控排期

**一、正式站点放资源包。** 把四个包放到对象存储，构建时用 `VITE_SENKIRO_PACKS_BASE_URL` 指过去。路径是 `<根>/timetables/<公司>/<版本>/service.json`，与 `SENKIRO_PACKS_DIR` 的目录一致。没有设置时，正式站点会显示「读不到」的提示和重试。

**二、关东换乘规划，另立一单。** 派单人已定本单不做。

缺的数据：

- 关东线网。`@senkiro/data-kansai/kanto-preview` 只有预览用的轨道图，没有关西 `route.ts` 那样的运行系统、区间时分、发车间隔和车站复合体。
- 其他公司的估算班次。只有都营有真实班次，都营和东京地下铁、JR、私铁换乘都要靠估算。
- 枢纽换乘步行时间，要核对关东的枢纽是否都有。
- 票价。`fare-engine` 的关东普通运价只有 `kanto-jr`，没有都营和东京地下铁的普通运价（只有通票资料），也没有都营与东京地下铁的联络折扣。

要改的文件：

- `packages/route-engine/src/worker.ts`：现在非关西一律拒绝。
- `apps/web/src/workers/route.worker.ts`：按区域加载关东线网，用 `timetableGraph` 把都营班次并进去，再接票价。
- `apps/web/src/slots/registry.ts`：`regions` 加 `kanto`，`loadAreas` 按区域分开。
- `packages/data-kansai/**` 或新的关东数据包：线网数据。
- `apps/web/tests/e2e/p35-3d-isolation.spec.ts`：「关东没有路线引擎」的断言要改。

工作量是我的粗估，没有试做：引擎和网页接线较小，约一单；线网、估算班次和票价数据较大，约两到三单，要逐家核对来源。只做「都营内部换乘、不算票价」会小得多，约一单，因为都营班次和轨道图都已经有了。S9 的核对脚本已经用关东实图跑通过都营班次。

## 5. 已知限制

- 都营和神户都只查直达车，不含换乘。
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
$env:SENKIRO_PACKS_DIR='E:\Workteree\SENKIRO-packs'; $env:SENKIRO_E2E_PORT='27533'; pnpm --filter @senkiro/web build; pnpm --filter @senkiro/web exec playwright test --project=chromium tests/e2e/p4-timetables.spec.ts
```

时刻表包换版本后，要重新生成目录：`node apps/web/src/modules/timetables/build-catalog.mjs`。加 `--check` 只检查不写。
