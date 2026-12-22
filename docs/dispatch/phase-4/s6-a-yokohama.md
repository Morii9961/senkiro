# 派单书 · P4-S6-A（横滨六社复合体站内 3D 数据包）

- **模型**：Claude Opus 5.6 · XHigh
- **署名行**：`Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`
- **分支 / 工作树**：`feat/p4-hub-yokohama` · `E:\Workteree\SENKIRO\p4-hub-yokohama`
- **报告**：`docs/dispatch/reports/p4-hub-yokohama.md`
- **先读**：[README](README.md) §3；技能 `transit-station-3d`；`packages/data-stations/src/kyoto/**`（结构样板）与 `tests/{kyoto,hubs,platform-names}.test.ts`；`packages/contracts/src/station.ts`；`packages/station-3d` 的公开接口

## 1. 目标

交付横滨站的站内数据包，让现有 `StationExplorer` 不改代码就能显示和导航。范围是六家运营商：JR 东日本、东急、横滨高速铁道、京急、相铁、横滨市营地下铁，以及连接它们的公共通道和主要出入口。

这是全国枢纽的第一座，后面六处枢纽会照它的做法来。

## 2. 交付内容

1. **来源记录**：六社官方构内图、无障碍设施页与使用条款。官方图只用来核对事实，不描摹、不入库。
2. **数据包 `src/yokohama/`**：按运营商拆文件，与京都同构。包含楼层、站台与番线、改札、楼梯、自动扶梯、电梯、公共通道、出入口，以及站内外换乘连接。
3. **站台事实**：番线、线路与方向，中日英名称。没有核实的译名回退日语原文。
4. **不确定的内容**：放进 `unconfirmed.ts`，写明缺什么、查过哪里。没有实测站门数据，`doorSyncAllowed` 保持 `false`。平面坐标是示意，不是测绘，要在数据里标明。
5. **登记**：`src/index.ts` 与 `package.json` 加入 `./yokohama`，形式与京都一致。

京都的数据只读，不为迁就横滨改动现有三座枢纽的内容或公共模型；公共能力不够时写进 `Contract Requests`。

## 3. ownedPaths

- `packages/data-stations/src/yokohama/**`、`packages/data-stations/src/yokohama.ts`
- `packages/data-stations/src/index.ts`、`packages/data-stations/package.json`（只加横滨）
- `packages/data-stations/tests/yokohama.test.ts`
- `docs/dispatch/reports/p4-hub-yokohama.md`

## 4. 里程碑

- **M1 · 来源、楼层与六社站台**
- **M2 · 改札、垂直移动、通道与全部换乘**
- **M3 · 全对寻路、无台阶路线与三维核看**

## 5. 验收

- 任意两社站台之间都能算出路线，穷举检查；无台阶模式走不通的，逐条说明是现实如此还是资料不足。
- 改札内换乘与出站换乘判定正确，附官方依据。
- 用现有预览打开 3D 与 2D 平面，亲自核看层次、遮挡和标签，截图放 `E:\Workteree\SENKIRO-evidence\2026-12-22\p4-hub-yokohama\`。
- `pnpm check`、`pnpm --filter @senkiro/data-stations test`、`pnpm build` 退出 0。
- 报告里总结做下一座枢纽的步骤和容易出错的地方。
