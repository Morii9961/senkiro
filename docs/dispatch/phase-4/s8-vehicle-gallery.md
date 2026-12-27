# 派单书 · P4-S8 车型图鉴页接入新车模与展示台

- **主控**：P4-Coord（Claude）
- **模型**：Opus 5.6 · High
- **署名行**：`Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`，每笔实做提交只有这一行；`--no-ff` 合并提交不加
- **报告**：`docs/dispatch/reports/p4-vehicle-gallery.md`

## 1. 现状

- 车型页在 Journey 的 `view=vehicles`，代码在 `apps/web/src/features/vehicles/`。3D 展示用 `@senkiro/rolling-stock` 的 `RollingStockStage`，画的是参数化示意车体，不是 Phase 4 的精细车模。
- 精细车模在仓外 `E:\Workteree\SENKIRO-packs\p4-fleet\`（一节约 5–25 MB，Draco 压缩），分级包在 `p4-fleet-lod\`。清单是 `packages/rail-3d-assets/src/manifests/{p4-fleet,p4-fleet-lod}.ts`，目前没有网页代码引用。
- 席位图组件 `SeatLayoutViewer` 已在 `@senkiro/rolling-stock/seat-layout`，网页还没有用上。
- 总规划要求每款车在车型页提供外观、客室、驾驶室与席位图。

已出包的车：E235-1000、E233-0、阪急 9300、225 系 100 番台、E259。E233-3000 正在做，出包后也要能用同一套办法加进来。

## 2. 开工前必读

- [设计决定](../../design-decisions.md) 与根目录 `DESIGN.md`：「展厅里的时刻表」是唯一的视觉语言，不另起一套
- [车模工艺说明](../../../packages/rail-3d-assets/blender-src/p4-fleet/common/README.md) 里节点命名与 extras 一节、[分级包报告](../reports/p4-fleet-lod.md)
- [写实标准](README.md) §7.1、[共用机器规则](lanes/README.md) §4–§6
- P4-S6-B 的写法（分支 `claude/p4-city-tiles-wiring-1f5652`，只读）：`packages/world-3d-runtime/src/glb-kit.ts` 的 Draco 加载，`apps/web/src/modules/rail-3d/pack-url.ts` 的资源包地址

## 3. 写区

- `apps/web/src/features/vehicles/**`；`apps/web/src/features/journey/WebJourneyViews.tsx` 只改车型页的接线
- `packages/rolling-stock/src/pack-stage/**`（新建）与 `package.json` 的一条导出；`src/{scene,ui}/**` 只在必须共用时小改
- `packages/rolling-stock/src/catalog.ts` 只加四条：E235-1000、E233-0、E233-3000、E259；`tests/archive-inventory.test.ts` 的总数跟着改。P4-S5-G（Gemini）也在往这两个文件加别的车，合入时两边的条目都保留、总数重算
- `apps/web/tests/journey-vehicles/**`、`apps/web/tests/e2e/p4-vehicle-gallery.spec.ts`（新建）、`packages/rolling-stock/tests/pack-stage*.test.*`
- `apps/web/src/assets/fonts/**` 只用 `pnpm --filter @senkiro/web fonts:subset` 重新生成，而且要等 P4-FIX1 合入之后
- 本单报告

`rail-3d` 模块、`world-3d-runtime`、`rail-3d-assets`、`seat-layout/**` 只读。不加新依赖，不改 `pnpm-lock.yaml`；确有需要先问主控。

## 4. 里程碑

- **M1 展示台**：`pack-stage` 读一节真车模，棚拍式布光（柔和主光、轮廓光、地面反射），能看外观、客室、驾驶室三个机位。外观可以环绕缩放；客室与驾驶室的相机留在车内，不穿墙、不穿座椅。
  - 接口只收地址和清单数据，不引用 `rail-3d-assets`，由网页把清单传进来。
  - 先显示中景分级件，原件到了再换，换的时候不闪、相机不跳。没有分级包就直接等原件，显示真实的下载进度。
  - 离开页面、换车型、换车厢时释放显存，单元测试要能证明。
- **M2 详情页**：外观、客室、驾驶室、席位图四个视图，加一条编组条：按真实编组列出车号，点哪节看哪节；没有单独建模的车厢写明「与某号车同型」，不冒充。
  - 只有参数化车体的车型，外观照旧用原来的展示，客室与驾驶室不显示入口，不做空页。
  - 每款车写明哪些是照片解算、哪些是推定（清单里的 `estimated`）。
- **M3 目录**：补四条目录，写法照现有的「非主打」条目，每条至少一个官方来源，查不到的写 `null`，不估算。225 系的车模是 100 番台，页面要写清楚，不当成 0 番台。
- **M4 取不到车模时**：网站没有配置资源包地址、断网或文件校验不过，退回参数化车体，用一句平白的话说明，不报错、不留白。手机或省流量模式下不自动下载原件，由用户点一下再取，按钮上写清大小。
- **M5 验收**：见 §6。

## 5. 先后顺序

1. M1–M4 现在就能做，与别的单没有冲突。
2. **P4-FIX1 正在跑计时**：`E:\Workteree\.full-test.lock\owner.txt` 第一行是 `P4-FIX1 timing run` 时，不要启动浏览器、vite 或 Blender；写代码、类型检查和小范围单元测试可以做。
3. 资源包地址用 P4-S6-B 的 `packModelsUrl`。它合入之前先由参数传入，合入之后同步总线再接上，不另写一份。
4. 字体与浏览器用例等 P4-FIX1 合入之后再做。

## 6. 验收

- `pnpm check`、`pnpm build`、`pnpm --filter @senkiro/web test`、`pnpm --filter @senkiro/rolling-stock test`、`fonts:check` 退出 0。
- Chromium **全部** e2e 0 失败，先取 `E:\Workteree\.full-test.lock`。
- 入口首包仍小于 200 KiB，车模代码与 three.js 只在打开展示台时才下载，用 `bundle.spec.ts` 的办法量。
- 键盘能操作全部按钮；三种语言、浅色深色、1440 px 与 390 px 都截图，自己逐张看过没有重叠和裁切。
- 五款车各看外观、客室、驾驶室，与该车报告里的审片结论对照；看出车模本身的问题只记进报告，不在本单改车模。
- 帧率与显存没有实测就写「未测」。
- 给 Morii 终审的代表图最多 6 张，写明路径，放 `E:\Workteree\SENKIRO-evidence\<日期>\P4-S8\`，不进 Git。
- 自己检查后 `--no-ff` 合入 `integration/phase-4`，不碰 `main`，不推送，再用 `SendMessage` 向主控汇报。
